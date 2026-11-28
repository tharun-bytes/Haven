"""Read-only signal analytics, statistical filtering, and time-window aggregation service."""
import re
import statistics
from collections import defaultdict
from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple
from sqlalchemy.orm import Session

from app.models.event import Event
from app.models.sensor import Sensor
from app.schemas.analytics import (
    AggregationBucket,
    MetricBaselineStats,
    SignalAnalyticsResponse,
    SignalMeasurementPoint,
    SpatialLiveState,
    ZoneActivitySummary,
)

CSI_RE = re.compile(r"(?:Peak CSI Disturbance|CSI Disturbance|Signal)\s*=\s*([-+]?\d+(?:\.\d+)?)", re.IGNORECASE)
MEAN_AMP_RE = re.compile(r"MeanAmp\s*=\s*([-+]?\d+(?:\.\d+)?)", re.IGNORECASE)
RSSI_RE = re.compile(r"RSSI\s*=\s*(-?\d+)\s*dBm", re.IGNORECASE)
PIR_RE = re.compile(r"PIR\s*=\s*([01])", re.IGNORECASE)
RADAR_RE = re.compile(r"Radar\s*=\s*([01])", re.IGNORECASE)
ZONE_RE = re.compile(r"in\s+(Zone\s+[A-Za-z0-9_:-]+(?:\s+[^(]+)?)", re.IGNORECASE)

META_POSX_RE = re.compile(r"PosX\s*:\s*([-+]?\d+(?:\.\d+)?)", re.IGNORECASE)
META_POSY_RE = re.compile(r"PosY\s*:\s*([-+]?\d+(?:\.\d+)?)", re.IGNORECASE)
META_ZONE_RE = re.compile(r"Zone\s*:\s*([^|]+)", re.IGNORECASE)
META_VECTOR_RE = re.compile(r"Vector\s*:\s*([^|]+)", re.IGNORECASE)


def _ensure_utc(dt: Optional[datetime]) -> datetime:
    if dt is None:
        return datetime.now(timezone.utc)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _parse_event_metrics(
    description: str,
) -> Tuple[Optional[float], Optional[float], Optional[int], Optional[int], Optional[int], Optional[str]]:
    desc = description or ""
    csi_m = CSI_RE.search(desc)
    amp_m = MEAN_AMP_RE.search(desc)
    rssi_m = RSSI_RE.search(desc)
    pir_m = PIR_RE.search(desc)
    radar_m = RADAR_RE.search(desc)
    zone_m = ZONE_RE.search(desc)

    csi_val = float(csi_m.group(1)) if csi_m else None
    amp_val = float(amp_m.group(1)) if amp_m else None
    rssi_val = int(rssi_m.group(1)) if rssi_m else None
    pir_val = int(pir_m.group(1)) if pir_m else None
    radar_val = int(radar_m.group(1)) if radar_m else None
    zone_val = zone_m.group(1).strip() if zone_m else None
    return csi_val, amp_val, rssi_val, pir_val, radar_val, zone_val


def _compute_baseline_stats(values: List[float]) -> MetricBaselineStats:
    if not values:
        return MetricBaselineStats(count=0)
    return MetricBaselineStats(
        count=len(values),
        mean=round(statistics.mean(values), 3),
        median=round(statistics.median(values), 3),
        std_dev=round(statistics.stdev(values), 3) if len(values) > 1 else 0.0,
        min_val=round(min(values), 3),
        max_val=round(max(values), 3),
    )


def _aggregate_buckets(
    parsed_rows: List[dict],
    key_fn,
) -> List[AggregationBucket]:
    grouped: Dict[str, List[dict]] = defaultdict(list)
    for row in parsed_rows:
        grouped[key_fn(row["ts"])].append(row)

    buckets: List[AggregationBucket] = []
    for bucket_key in sorted(grouped.keys()):
        items = grouped[bucket_key]
        csi_vals = [r["csi"] for r in items if r["csi"] is not None]
        amp_vals = [r["amp"] for r in items if r["amp"] is not None]
        rssi_vals = [float(r["rssi"]) for r in items if r["rssi"] is not None]
        valid_count = sum(1 for r in items if not r["missing"])
        motion_count = sum(
            1
            for r in items
            if r["csi"] is not None and (r["csi"] >= 2.0 or r["pir"] == 1 or r["radar"] == 1)
        )
        anomaly_count = sum(
            1 for r in items if r["severity"] in ("High", "Critical")
        )
        buckets.append(
            AggregationBucket(
                bucket=bucket_key,
                event_count=len(items),
                valid_measurement_count=valid_count,
                missing_measurement_count=len(items) - valid_count,
                avg_csi=round(statistics.mean(csi_vals), 3) if csi_vals else None,
                median_csi=round(statistics.median(csi_vals), 3) if csi_vals else None,
                std_csi=round(statistics.stdev(csi_vals), 3) if len(csi_vals) > 1 else (0.0 if csi_vals else None),
                max_csi=round(max(csi_vals), 3) if csi_vals else None,
                avg_rssi=round(statistics.mean(rssi_vals), 2) if rssi_vals else None,
                avg_mean_amp=round(statistics.mean(amp_vals), 3) if amp_vals else None,
                motion_events=motion_count,
                anomaly_events=anomaly_count,
            )
        )
    return buckets


def _get_verified_spatial_live_state(db: Session) -> SpatialLiveState:
    csi_sensor = (
        db.query(Sensor)
        .filter(Sensor.sensor_type == "esp32_csi", Sensor.connection_status == "connected")
        .first()
    )
    if not csi_sensor:
        return SpatialLiveState(
            available=False,
            reason="No connected esp32_csi sensor; X/Y coordinates are not fabricated.",
        )

    meta = csi_sensor.device_metadata or ""
    last_rx = _ensure_utc(csi_sensor.last_data_received_at) if csi_sensor.last_data_received_at else None
    if last_rx is not None:
        from app.config import settings
        age_sec = (datetime.now(timezone.utc) - last_rx).total_seconds()
        if age_sec > settings.haven_stale_threshold_seconds:
            return SpatialLiveState(
                available=False,
                sensor_id=csi_sensor.id,
                last_data_received_at=last_rx,
                reason=f"Sensor telemetry is stale ({int(age_sec)}s old > {settings.haven_stale_threshold_seconds}s); not live.",
            )

    px_m = META_POSX_RE.search(meta)
    py_m = META_POSY_RE.search(meta)
    if not px_m or not py_m:
        return SpatialLiveState(
            available=False,
            sensor_id=csi_sensor.id,
            last_data_received_at=_ensure_utc(csi_sensor.last_data_received_at) if csi_sensor.last_data_received_at else None,
            reason="Connected sensor metadata does not include PosX/PosY coordinates.",
        )

    zone_m = META_ZONE_RE.search(meta)
    vec_m = META_VECTOR_RE.search(meta)
    return SpatialLiveState(
        available=True,
        sensor_id=csi_sensor.id,
        pos_x=float(px_m.group(1)),
        pos_y=float(py_m.group(1)),
        zone=zone_m.group(1).strip() if zone_m else None,
        vector=vec_m.group(1).strip() if vec_m else None,
        last_data_received_at=_ensure_utc(csi_sensor.last_data_received_at) if csi_sensor.last_data_received_at else None,
    )


def compute_signal_analytics(
    db: Session,
    area_id: Optional[str] = None,
    limit: int = 200,
    window_size: int = 5,
    gap_threshold_seconds: int = 180,
) -> SignalAnalyticsResponse:
    """Compute validated signal, RSSI, statistical filtering, and time-windowed analytics."""
    query = db.query(Event)
    if area_id:
        query = query.filter(Event.area_id == area_id)

    events = query.order_by(Event.timestamp.asc(), Event.id.asc()).all()

    parsed_rows: List[dict] = []
    for ev in events:
        ts = _ensure_utc(ev.timestamp)
        csi, amp, rssi, pir, radar, zone = _parse_event_metrics(ev.description)
        missing = csi is None and amp is None and rssi is None
        parsed_rows.append(
            {
                "id": ev.id,
                "ts": ts,
                "source": ev.source,
                "area_id": ev.area_id,
                "severity": ev.severity,
                "csi": csi,
                "amp": amp,
                "rssi": rssi,
                "pir": pir,
                "radar": radar,
                "zone": zone or (f"Area {ev.area_id}" if ev.area_id else "Unassigned"),
                "missing": missing,
            }
        )

    all_csi = [r["csi"] for r in parsed_rows if r["csi"] is not None]
    all_amp = [r["amp"] for r in parsed_rows if r["amp"] is not None]
    all_rssi = [float(r["rssi"]) for r in parsed_rows if r["rssi"] is not None]

    csi_baseline = _compute_baseline_stats(all_csi)
    amp_baseline = _compute_baseline_stats(all_amp)
    rssi_baseline = _compute_baseline_stats(all_rssi)

    # Build time-series with rolling statistics and explicit gap markers
    series: List[SignalMeasurementPoint] = []
    csi_window: List[float] = []
    amp_window: List[float] = []
    rssi_window: List[float] = []
    prev_ts: Optional[datetime] = None

    for r in parsed_rows:
        ts = r["ts"]
        gap_sec: Optional[float] = None
        if prev_ts is not None:
            gap_sec = round((ts - prev_ts).total_seconds(), 2)
            if gap_sec > gap_threshold_seconds:
                # Insert explicit null gap marker so charts do not interpolate across missing intervals
                series.append(
                    SignalMeasurementPoint(
                        event_id=f"GAP-{r['id']}",
                        timestamp=ts,
                        label=ts.strftime("%m-%d %H:%M"),
                        source="GAP_MARKER",
                        area_id=r["area_id"],
                        has_missing_metrics=True,
                        gap_seconds=gap_sec,
                        is_gap_marker=True,
                    )
                )
        prev_ts = ts

        if r["csi"] is not None:
            csi_window = (csi_window + [r["csi"]])[-window_size:]
        if r["amp"] is not None:
            amp_window = (amp_window + [r["amp"]])[-window_size:]
        if r["rssi"] is not None:
            rssi_window = (rssi_window + [float(r["rssi"])])[-window_size:]

        roll_avg_csi = round(statistics.mean(csi_window), 3) if (r["csi"] is not None and csi_window) else None
        med_csi = round(statistics.median(csi_window), 3) if (r["csi"] is not None and csi_window) else None
        roll_std_csi = (
            round(statistics.stdev(csi_window), 3)
            if (r["csi"] is not None and len(csi_window) > 1)
            else (0.0 if r["csi"] is not None else None)
        )
        baseline_delta = (
            round(r["csi"] - csi_baseline.mean, 3)
            if (r["csi"] is not None and csi_baseline.mean is not None)
            else None
        )
        roll_avg_amp = round(statistics.mean(amp_window), 3) if (r["amp"] is not None and amp_window) else None
        roll_avg_rssi = round(statistics.mean(rssi_window), 2) if (r["rssi"] is not None and rssi_window) else None

        series.append(
            SignalMeasurementPoint(
                event_id=r["id"],
                timestamp=ts,
                label=ts.strftime("%H:%M:%S"),
                source=r["source"],
                area_id=r["area_id"],
                raw_csi_signal=r["csi"],
                rolling_avg_csi=roll_avg_csi,
                median_filtered_csi=med_csi,
                rolling_std_csi=roll_std_csi,
                baseline_delta=baseline_delta,
                raw_mean_amp=r["amp"],
                rolling_avg_mean_amp=roll_avg_amp,
                raw_rssi=r["rssi"],
                rolling_avg_rssi=roll_avg_rssi,
                pir_active=r["pir"],
                radar_active=r["radar"],
                zone_label=r["zone"],
                has_missing_metrics=r["missing"],
                gap_seconds=gap_sec,
                is_gap_marker=False,
            )
        )

    hourly = _aggregate_buckets(parsed_rows, lambda t: t.strftime("%Y-%m-%d %H:00"))
    daily = _aggregate_buckets(parsed_rows, lambda t: t.strftime("%Y-%m-%d"))
    weekly = _aggregate_buckets(parsed_rows, lambda t: f"{t.isocalendar().year}-W{t.isocalendar().week:02d}")

    zone_groups: Dict[str, List[dict]] = defaultdict(list)
    for r in parsed_rows:
        zone_groups[r["zone"]].append(r)

    zone_distribution: List[ZoneActivitySummary] = []
    for z_name, z_items in sorted(zone_groups.items(), key=lambda kv: len(kv[1]), reverse=True):
        z_csi = [x["csi"] for x in z_items if x["csi"] is not None]
        z_rssi = [float(x["rssi"]) for x in z_items if x["rssi"] is not None]
        zone_distribution.append(
            ZoneActivitySummary(
                zone=z_name,
                event_count=len(z_items),
                avg_csi=round(statistics.mean(z_csi), 3) if z_csi else None,
                avg_rssi=round(statistics.mean(z_rssi), 2) if z_rssi else None,
            )
        )

    valid_events = sum(1 for r in parsed_rows if not r["missing"])
    missing_events = len(parsed_rows) - valid_events

    series_out = series[-limit:] if (limit > 0 and len(series) > limit) else series

    return SignalAnalyticsResponse(
        generated_at=datetime.now(timezone.utc),
        total_events_inspected=len(parsed_rows),
        valid_measurement_events=valid_events,
        missing_measurement_events=missing_events,
        window_size=window_size,
        gap_threshold_seconds=gap_threshold_seconds,
        csi_baseline=csi_baseline,
        mean_amp_baseline=amp_baseline,
        rssi_baseline=rssi_baseline,
        series=series_out,
        hourly_aggregation=hourly,
        daily_aggregation=daily,
        weekly_aggregation=weekly,
        zone_distribution=zone_distribution,
        spatial_live_state=_get_verified_spatial_live_state(db),
    )
