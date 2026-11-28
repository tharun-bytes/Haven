"""Read-only Event Intelligence & Advanced Analytics service (Phase 6)."""
import statistics
from collections import Counter, defaultdict
from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple
from sqlalchemy.orm import Session

from app.config import settings
from app.models.alert import Alert
from app.models.area import MonitoredArea
from app.models.event import Event
from app.models.sensor import Sensor
from app.schemas.intelligence import (
    ActivityEpisode,
    AutomatedReportSummary,
    CorrelatedAlertGroup,
    IntelligenceOverviewResponse,
    MultiSensorCorrelationSummary,
    PredictiveSensorHealthItem,
    SpatialHeatmapCell,
    StatisticalAnomalyItem,
)
from app.services.analytics_service import _ensure_utc, _parse_event_metrics

SEVERITY_RANK = {"Low": 1, "Medium": 2, "High": 3, "Critical": 4}


def _group_activity_episodes(
    events: List[Event],
    area_names: Dict[str, str],
    episode_gap_seconds: int = 120,
) -> List[ActivityEpisode]:
    """Group consecutive events in the same area into activity episodes."""
    ordered = sorted(events, key=lambda e: (_ensure_utc(e.timestamp), e.id))
    episodes: List[ActivityEpisode] = []
    current_by_area: Dict[str, List[Event]] = {}

    def _flush_area(area_key: str, grp: List[Event], idx: int):
        start_ts = _ensure_utc(grp[0].timestamp)
        end_ts = _ensure_utc(grp[-1].timestamp)
        csi_vals = []
        rssi_vals = []
        sources = []
        max_sev = "Low"
        for ev in grp:
            csi, _, rssi, _, _, _ = _parse_event_metrics(ev.description)
            if csi is not None:
                csi_vals.append(csi)
            if rssi is not None:
                rssi_vals.append(float(rssi))
            sources.append(ev.source or "Unknown")
            if SEVERITY_RANK.get(ev.severity, 0) > SEVERITY_RANK.get(max_sev, 0):
                max_sev = ev.severity

        dom_source = Counter(sources).most_common(1)[0][0]
        aid = None if area_key == "__NONE__" else area_key
        aname = area_names.get(aid, aid) if aid else "Unassigned"
        dur = round((end_ts - start_ts).total_seconds(), 1)
        episodes.append(
            ActivityEpisode(
                episode_id=f"EP-{idx:04d}",
                area_id=aid,
                area_name=aname,
                start_time=start_ts,
                end_time=end_ts,
                duration_seconds=dur,
                event_count=len(grp),
                peak_csi=round(max(csi_vals), 2) if csi_vals else None,
                avg_rssi=round(statistics.mean(rssi_vals), 2) if rssi_vals else None,
                max_severity=max_sev,
                dominant_source=dom_source,
                sources=sorted(set(sources)),
                event_ids=[e.id for e in grp],
                summary=f"{len(grp)} events over {dur}s in {aname} (peak CSI: {round(max(csi_vals), 2) if csi_vals else 'N/A'})",
            )
        )

    ep_counter = 1
    for ev in ordered:
        key = ev.area_id or "__NONE__"
        ts = _ensure_utc(ev.timestamp)
        grp = current_by_area.get(key)
        if grp is None:
            current_by_area[key] = [ev]
        else:
            last_ts = _ensure_utc(grp[-1].timestamp)
            if (ts - last_ts).total_seconds() <= episode_gap_seconds:
                grp.append(ev)
            else:
                _flush_area(key, grp, ep_counter)
                ep_counter += 1
                current_by_area[key] = [ev]

    for key, grp in current_by_area.items():
        _flush_area(key, grp, ep_counter)
        ep_counter += 1

    episodes.sort(key=lambda ep: ep.start_time, reverse=True)
    return episodes


def _correlate_alerts(alerts: List[Alert], events_by_id: Dict[str, Event]) -> List[CorrelatedAlertGroup]:
    """Group repetitive alerts and generate explainable alert factors."""
    grouped: Dict[Tuple[str, Optional[str], str], List[Alert]] = defaultdict(list)
    for alt in sorted(alerts, key=lambda a: (_ensure_utc(a.created_at), a.id)):
        grouped[(alt.title or "", alt.area_id, alt.status or "")].append(alt)

    result: List[CorrelatedAlertGroup] = []
    for idx, ((title, area_id, status), grp) in enumerate(grouped.items(), start=1):
        canonical = grp[0]
        factors: List[str] = [
            f"Grouped {len(grp)} alert(s) with identical title and status '{status}'."
        ]
        if len(grp) > 1:
            factors.append(f"Duplicate suppression recommends keeping {canonical.id} and suppressing {len(grp) - 1} repeats.")
        linked_ev = events_by_id.get(canonical.event_id) if canonical.event_id else None
        if linked_ev:
            csi, amp, rssi, pir, radar, _ = _parse_event_metrics(linked_ev.description)
            if csi is not None:
                factors.append(f"Trigger CSI disturbance={csi}, MeanAmp={amp}, RSSI={rssi} dBm.")
            if pir == 1 and radar == 1:
                factors.append("Corroborated by both PIR (GPIO18) and 24GHz mmWave Radar.")
        result.append(
            CorrelatedAlertGroup(
                group_id=f"CORR-{idx:03d}",
                canonical_alert_id=canonical.id,
                title=title,
                area_id=area_id,
                status=status,
                severity=canonical.severity,
                total_occurrences=len(grp),
                suppressed_duplicates=max(0, len(grp) - 1),
                first_seen=_ensure_utc(grp[0].created_at),
                last_seen=_ensure_utc(grp[-1].created_at),
                explanation_factors=factors,
            )
        )
    result.sort(key=lambda g: g.total_occurrences, reverse=True)
    return result


def compute_intelligence_overview(
    db: Session,
    episode_gap_seconds: int = 120,
    z_threshold: float = 2.0,
) -> IntelligenceOverviewResponse:
    """Compute Phase 6 event intelligence & advanced analytics (strictly read-only)."""
    now = datetime.now(timezone.utc)
    events = db.query(Event).order_by(Event.timestamp.asc(), Event.id.asc()).all()
    alerts = db.query(Alert).all()
    sensors = db.query(Sensor).all()
    areas = db.query(MonitoredArea).all()

    area_names = {a.id: a.name for a in areas}
    events_by_id = {e.id: e for e in events}

    episodes = _group_activity_episodes(events, area_names, episode_gap_seconds=episode_gap_seconds)
    correlated_alerts = _correlate_alerts(alerts, events_by_id)

    # Multi-sensor correlation & statistical anomaly detection
    hw_events = 0
    csi_only = 0
    csi_pir = 0
    csi_radar = 0
    triple = 0
    csi_records: List[Tuple[Event, float]] = []
    heatmap_groups: Dict[Tuple[str, str], List[Optional[float]]] = defaultdict(list)
    daily_groups: Dict[str, List[Event]] = defaultdict(list)
    weekly_groups: Dict[str, List[Event]] = defaultdict(list)
    all_rssi: List[float] = []

    for ev in events:
        ts = _ensure_utc(ev.timestamp)
        csi, _, rssi, pir, radar, zone = _parse_event_metrics(ev.description)
        if csi is not None:
            csi_records.append((ev, csi))
        if rssi is not None:
            all_rssi.append(float(rssi))

        if csi is not None or pir is not None or radar is not None:
            hw_events += 1
            if pir == 1 and radar == 1:
                triple += 1
            elif pir == 1:
                csi_pir += 1
            elif radar == 1:
                csi_radar += 1
            else:
                csi_only += 1

        z_label = zone or (f"Area {ev.area_id}" if ev.area_id else "Unassigned")
        heatmap_groups[(z_label, ts.strftime("%Y-%m-%d %H:00"))].append(csi)
        daily_groups[ts.strftime("%Y-%m-%d")].append(ev)
        weekly_groups[f"{ts.isocalendar().year}-W{ts.isocalendar().week:02d}"].append(ev)

    agreement_rate = (
        round(((csi_pir + csi_radar + triple) / hw_events) * 100.0, 2)
        if hw_events > 0
        else None
    )
    multi_sensor = MultiSensorCorrelationSummary(
        total_hardware_events=hw_events,
        csi_only_events=csi_only,
        csi_plus_pir_events=csi_pir,
        csi_plus_radar_events=csi_radar,
        triple_fusion_events=triple,
        multi_sensor_agreement_rate=agreement_rate,
    )

    # Statistical Z-score anomaly detection
    anomalies: List[StatisticalAnomalyItem] = []
    if len(csi_records) >= 3:
        vals = [v for _, v in csi_records]
        mean_v = statistics.mean(vals)
        std_v = statistics.stdev(vals)
        if std_v > 0:
            for ev, val in csi_records:
                z = (val - mean_v) / std_v
                if abs(z) >= z_threshold:
                    anomalies.append(
                        StatisticalAnomalyItem(
                            event_id=ev.id,
                            timestamp=_ensure_utc(ev.timestamp),
                            area_id=ev.area_id,
                            raw_csi=val,
                            z_score=round(z, 2),
                            baseline_mean=round(mean_v, 3),
                            baseline_std=round(std_v, 3),
                            severity=ev.severity,
                            explanation=f"CSI={val} deviates {round(z, 2)}σ from baseline mean {round(mean_v, 2)} (threshold ≥ {z_threshold}σ).",
                        )
                    )
    anomalies.sort(key=lambda a: abs(a.z_score), reverse=True)

    # Predictive sensor health
    rssi_std = round(statistics.stdev(all_rssi), 2) if len(all_rssi) > 1 else None
    pred_health: List[PredictiveSensorHealthItem] = []
    for s in sensors:
        last_rx = _ensure_utc(s.last_data_received_at) if s.last_data_received_at else None
        age_sec = round((now - last_rx).total_seconds(), 1) if last_rx else None
        risks: List[str] = []
        status = "Healthy"
        if s.connection_status != "connected":
            status = "Stale / Attention Needed"
            risks.append(f"Connection state is '{s.connection_status}'.")
        elif age_sec is not None and age_sec > settings.haven_stale_threshold_seconds:
            status = "Stale / Attention Needed"
            risks.append(f"No packets received for {int(age_sec)}s (threshold {settings.haven_stale_threshold_seconds}s).")
        if s.sensor_type == "esp32_csi" and rssi_std is not None and rssi_std > 10.0:
            if status == "Healthy":
                status = "Degrading"
            risks.append(f"High RSSI variance ({rssi_std} dBm std dev) suggests RF interference.")
        if not risks:
            risks.append("Telemetry cadence and signal stability within nominal bounds.")
        pred_health.append(
            PredictiveSensorHealthItem(
                sensor_id=s.id,
                sensor_name=s.name,
                sensor_type=s.sensor_type,
                health_status=status,
                age_seconds=age_sec,
                rssi_std_dev=rssi_std if s.sensor_type == "esp32_csi" else None,
                risk_factors=risks,
            )
        )

    # Spatial heatmap (zone x hour)
    heatmap: List[SpatialHeatmapCell] = []
    for (zone, h_bucket), csi_list in sorted(heatmap_groups.items()):
        valid_c = [c for c in csi_list if c is not None]
        heatmap.append(
            SpatialHeatmapCell(
                zone=zone,
                hour_bucket=h_bucket,
                event_count=len(csi_list),
                avg_csi=round(statistics.mean(valid_c), 2) if valid_c else None,
            )
        )

    open_alerts_count = sum(1 for a in alerts if a.status in ("New", "Under Review"))

    def _build_reports(period: str, groups: Dict[str, List[Event]]) -> List[AutomatedReportSummary]:
        out: List[AutomatedReportSummary] = []
        for b_key in sorted(groups.keys(), reverse=True):
            items = groups[b_key]
            motion_cnt = sum(1 for e in items if (_parse_event_metrics(e.description)[0] or 0) >= 2.0)
            anom_cnt = sum(1 for e in items if e.severity in ("High", "Critical"))
            out.append(
                AutomatedReportSummary(
                    period=period,
                    bucket=b_key,
                    total_events=len(items),
                    motion_events=motion_cnt,
                    anomaly_events=anom_cnt,
                    open_alerts=open_alerts_count,
                    narrative=f"{b_key}: {len(items)} recorded events ({motion_cnt} motion, {anom_cnt} High/Critical); {open_alerts_count} open alerts currently in queue.",
                )
            )
        return out

    return IntelligenceOverviewResponse(
        generated_at=now,
        episodes=episodes[:50],
        correlated_alerts=correlated_alerts,
        multi_sensor_correlation=multi_sensor,
        statistical_anomalies=anomalies[:30],
        predictive_sensor_health=pred_health,
        spatial_heatmap=heatmap,
        daily_reports=_build_reports("daily", daily_groups),
        weekly_reports=_build_reports("weekly", weekly_groups),
    )
