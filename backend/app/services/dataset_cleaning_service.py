"""Dataset inspection, backup, quality analysis, and safe cleanup service."""
import os
import re
import sqlite3
from collections import defaultdict
from datetime import datetime, timezone
from typing import Dict, List, Optional, Set, Tuple
from sqlalchemy.orm import Session

from app.config import settings
from app.models.alert import Alert
from app.models.analysis import EventAnalysis
from app.models.area import MonitoredArea
from app.models.event import Event
from app.models.sensor import Sensor
from app.schemas.dataset import (
    BackupResponse,
    CleanupExecuteRequest,
    CleanupExecuteResponse,
    CleanupPreviewRequest,
    CleanupPreviewResponse,
    DatasetInspectionReport,
    DatasetQualitySummary,
    DuplicateGroupSummary,
    HistoricalCoverageSummary,
    QualityTrendPoint,
    SensorQualityItem,
)

DEMO_TEST_PATTERN = re.compile(
    r"\b(test|demo|simulat(?:ed|ion|or)?|mock|sample|manual_test|synthetic)\b",
    re.IGNORECASE,
)
TELEMETRY_METRIC_PATTERN = re.compile(
    r"(Signal\s*=|MeanAmp\s*=|RSSI\s*=|Std\s*:|PosX\s*:|PIR\s*=|Radar\s*=)",
    re.IGNORECASE,
)
NUMERIC_STRIP_PATTERN = re.compile(r"[-+]?\d+(?:\.\d+)?")


def _ensure_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _resolve_sqlite_path(database_url: Optional[str] = None) -> str:
    """Resolve filesystem path from a SQLite SQLAlchemy URL."""
    url = database_url or settings.haven_database_url
    if not url.startswith("sqlite:///"):
        raise ValueError(f"Backup only supports file-backed SQLite databases, got: {url}")
    raw_path = url.replace("sqlite:///", "", 1)
    if raw_path == ":memory:":
        raise ValueError("Cannot create file backup of an in-memory SQLite database.")
    return os.path.abspath(raw_path)


def create_verified_backup(
    backup_dir: Optional[str] = None,
    database_url: Optional[str] = None,
) -> BackupResponse:
    """Create a consistent SQLite online backup and verify integrity + row counts."""
    db_path = _resolve_sqlite_path(database_url)
    if not os.path.exists(db_path):
        raise FileNotFoundError(f"Database file not found: {db_path}")

    target_dir = backup_dir or os.path.join(os.path.dirname(db_path), "backups")
    os.makedirs(target_dir, exist_ok=True)
    ts = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    backup_path = os.path.join(target_dir, f"{os.path.basename(db_path)}.bak.{ts}")

    src_conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    dst_conn = sqlite3.connect(backup_path)
    try:
        src_conn.backup(dst_conn)
        dst_conn.commit()
    finally:
        dst_conn.close()
        src_conn.close()

    verify_conn = sqlite3.connect(f"file:{backup_path}?mode=ro", uri=True)
    try:
        integrity = verify_conn.execute("PRAGMA integrity_check").fetchone()[0]
        tables = [
            row[0]
            for row in verify_conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
            ).fetchall()
        ]
        table_counts = {
            t: verify_conn.execute(f'SELECT COUNT(*) FROM "{t}"').fetchone()[0]
            for t in tables
        }
    finally:
        verify_conn.close()

    return BackupResponse(
        backup_path=backup_path,
        database_path=db_path,
        size_bytes=os.path.getsize(backup_path),
        integrity_check=integrity,
        table_counts=table_counts,
        created_at=datetime.now(timezone.utc),
    )


def _is_hardware_source(source: str) -> bool:
    src = (source or "").upper()
    return any(tok in src for tok in ("ESP32", "CSI", "PIR", "RADAR", "MMWAVE"))


def _is_demo_or_test_event(event: Event) -> bool:
    return bool(
        DEMO_TEST_PATTERN.search(event.source or "")
        or DEMO_TEST_PATTERN.search(event.description or "")
    )


def _is_incomplete_event(event: Event) -> bool:
    desc = (event.description or "").strip()
    if not desc or not event.area_id:
        return True
    if _is_hardware_source(event.source) and not TELEMETRY_METRIC_PATTERN.search(desc):
        return True
    return False


def _motion_signature(event: Event) -> str:
    """Normalize motion event descriptions by masking numeric readings."""
    desc = NUMERIC_STRIP_PATTERN.sub("#", (event.description or "").strip())
    return f"{event.source}|{event.area_id or 'NONE'}|{desc}"


def _classify_events(
    events: List[Event],
    motion_window_seconds: int = 10,
) -> Tuple[Set[str], Set[str], Set[str], Set[str], List[DuplicateGroupSummary]]:
    """Classify event IDs into exact duplicates, near-motion duplicates, demo/test, and incomplete."""
    ordered = sorted(
        events,
        key=lambda e: (_ensure_utc(e.timestamp) or datetime.min.replace(tzinfo=timezone.utc), e.id),
    )

    exact_seen: Dict[Tuple[str, Optional[str], str], List[Event]] = defaultdict(list)
    exact_dup_ids: Set[str] = set()
    for ev in ordered:
        key = (ev.description or "", ev.area_id, ev.source or "")
        exact_seen[key].append(ev)
        if len(exact_seen[key]) > 1:
            exact_dup_ids.add(ev.id)

    duplicate_groups: List[DuplicateGroupSummary] = []
    for (desc, area_id, source), grp in exact_seen.items():
        if len(grp) > 1:
            duplicate_groups.append(
                DuplicateGroupSummary(
                    signature=desc[:120],
                    count=len(grp),
                    excess_count=len(grp) - 1,
                    sample_id=grp[0].id,
                    area_id=area_id,
                    source_or_status=source,
                    first_seen=_ensure_utc(grp[0].timestamp),
                    last_seen=_ensure_utc(grp[-1].timestamp),
                )
            )
    duplicate_groups.sort(key=lambda g: g.count, reverse=True)

    # Near-duplicate rapid-fire motion events (excluding already-exact duplicates)
    last_motion_ts: Dict[str, datetime] = {}
    near_dup_ids: Set[str] = set()
    for ev in ordered:
        if ev.id in exact_dup_ids or not _is_hardware_source(ev.source):
            continue
        ts = _ensure_utc(ev.timestamp)
        if ts is None:
            continue
        sig = _motion_signature(ev)
        prev_ts = last_motion_ts.get(sig)
        if prev_ts is not None and (ts - prev_ts).total_seconds() <= motion_window_seconds:
            near_dup_ids.add(ev.id)
        else:
            last_motion_ts[sig] = ts

    demo_ids: Set[str] = {ev.id for ev in ordered if _is_demo_or_test_event(ev)}
    incomplete_ids: Set[str] = {ev.id for ev in ordered if _is_incomplete_event(ev)}

    return exact_dup_ids, near_dup_ids, demo_ids, incomplete_ids, duplicate_groups


def _classify_alerts(alerts: List[Alert]) -> Tuple[Set[str], List[DuplicateGroupSummary]]:
    """Identify repetitive open alerts with identical (title, area_id, status)."""
    ordered = sorted(
        alerts,
        key=lambda a: (_ensure_utc(a.created_at) or datetime.min.replace(tzinfo=timezone.utc), a.id),
    )
    groups: Dict[Tuple[str, Optional[str], str], List[Alert]] = defaultdict(list)
    repetitive_ids: Set[str] = set()

    for alt in ordered:
        key = (alt.title or "", alt.area_id, alt.status or "")
        groups[key].append(alt)
        if len(groups[key]) > 1 and (alt.status or "") in ("New", "Under Review"):
            repetitive_ids.add(alt.id)

    summaries: List[DuplicateGroupSummary] = []
    for (title, area_id, status), grp in groups.items():
        if len(grp) > 1:
            summaries.append(
                DuplicateGroupSummary(
                    signature=title[:120],
                    count=len(grp),
                    excess_count=len(grp) - 1,
                    sample_id=grp[0].id,
                    area_id=area_id,
                    source_or_status=status,
                    first_seen=_ensure_utc(grp[0].created_at),
                    last_seen=_ensure_utc(grp[-1].created_at),
                )
            )
    summaries.sort(key=lambda g: g.count, reverse=True)
    return repetitive_ids, summaries


def _sensor_matches_event(sensor: Sensor, event: Event) -> bool:
    if sensor.area_id and event.area_id and sensor.area_id != event.area_id:
        return False
    src = (event.source or "").lower()
    stype = (sensor.sensor_type or "").lower()
    if stype == "esp32_csi":
        return "csi" in src or "esp32" in src
    if stype == "pir_motion":
        return "pir" in src
    if stype == "mmwave_radar":
        return "radar" in src or "mmwave" in src
    return False


_CSI_VAL_RE = re.compile(r"(?:Peak CSI Disturbance|CSI Disturbance|Signal)\s*=\s*([-+]?\d+(?:\.\d+)?)", re.IGNORECASE)
_AMP_VAL_RE = re.compile(r"MeanAmp\s*=\s*([-+]?\d+(?:\.\d+)?)", re.IGNORECASE)
_RSSI_VAL_RE = re.compile(r"RSSI\s*=\s*(-?\d+)\s*dBm", re.IGNORECASE)
_ZONE_VAL_RE = re.compile(r"in\s+(Zone\s+[A-Za-z0-9_:-]+(?:\s+[^(]+)?)", re.IGNORECASE)


def _inspect_event_values(event: Event) -> Tuple[bool, bool]:
    """Return (is_out_of_range, has_zero_value) for stored event telemetry."""
    desc = event.description or ""
    out_of_range = False
    has_zero = False
    csi_m = _CSI_VAL_RE.search(desc)
    amp_m = _AMP_VAL_RE.search(desc)
    rssi_m = _RSSI_VAL_RE.search(desc)
    if csi_m:
        v = float(csi_m.group(1))
        if v < 0 or v > 200:
            out_of_range = True
        if v == 0.0:
            has_zero = True
    if amp_m:
        v = float(amp_m.group(1))
        if v < 0 or v > 500:
            out_of_range = True
        if v == 0.0:
            has_zero = True
    if rssi_m:
        v = int(rssi_m.group(1))
        if v < -110 or v > 0:
            out_of_range = True
        if v == 0:
            has_zero = True
    return out_of_range, has_zero


def inspect_dataset(db: Session, motion_window_seconds: int = 10) -> DatasetInspectionReport:
    """Perform a non-destructive inspection of the database and compute quality metrics."""
    events = db.query(Event).all()
    alerts = db.query(Alert).all()
    analyses = db.query(EventAnalysis).all()
    sensors = db.query(Sensor).all()
    areas = db.query(MonitoredArea).all()

    area_ids = {a.id for a in areas}
    event_ids = {e.id for e in events}

    exact_dup_ids, near_dup_ids, demo_ids, incomplete_ids, dup_groups = _classify_events(
        events, motion_window_seconds=motion_window_seconds
    )
    rep_alert_ids, rep_alert_groups = _classify_alerts(alerts)

    stale_analysis_ids = {a.event_id for a in analyses if a.data_quality_status == "stale"}
    insufficient_analysis_ids = {
        a.event_id for a in analyses if a.data_quality_status in ("insufficient_data", "unsupported_sensor")
    }

    now = datetime.now(timezone.utc)
    stale_sensor_count = 0
    for s in sensors:
        last_rx = _ensure_utc(s.last_data_received_at)
        if s.data_freshness == "stale_data" or (
            last_rx is not None
            and (now - last_rx).total_seconds() > settings.haven_stale_threshold_seconds
        ):
            stale_sensor_count += 1

    orphaned_refs = sum(
        1 for a in alerts if (a.event_id and a.event_id not in event_ids) or (a.area_id and a.area_id not in area_ids)
    ) + sum(1 for e in events if e.area_id and e.area_id not in area_ids)

    invalid_event_ids = incomplete_ids | insufficient_analysis_ids
    flagged_event_ids = exact_dup_ids | near_dup_ids | demo_ids | invalid_event_ids | stale_analysis_ids

    total_records = len(events) + len(alerts) + len(analyses) + len(sensors) + len(areas)
    valid_events = max(0, len(events) - len(flagged_event_ids))
    valid_alerts = max(0, len(alerts) - len(rep_alert_ids))
    valid_records = valid_events + valid_alerts + len(analyses) + (len(sensors) - stale_sensor_count) + len(areas)

    quality_pct = round((valid_records / total_records) * 100.0, 2) if total_records > 0 else None
    completeness_pct = (
        round(((len(events) - len(incomplete_ids)) / len(events)) * 100.0, 2)
        if len(events) > 0
        else None
    )

    source_breakdown: Dict[str, int] = defaultdict(int)
    category_breakdown: Dict[str, int] = defaultdict(int)
    zone_counts: Dict[str, int] = defaultdict(int)
    event_timestamps: List[datetime] = []
    for ev in events:
        source_breakdown[ev.source or "Unknown"] += 1
        category_breakdown[ev.category or "Unknown"] += 1
        zm = _ZONE_VAL_RE.search(ev.description or "")
        z_label = zm.group(1).strip() if zm else (f"Area {ev.area_id}" if ev.area_id else "Unassigned")
        zone_counts[z_label] += 1
        ts = _ensure_utc(ev.timestamp)
        if ts:
            event_timestamps.append(ts)

    earliest_ts = min(event_timestamps) if event_timestamps else None
    latest_ts = max(event_timestamps) if event_timestamps else None
    coverage_hours = (
        round((latest_ts - earliest_ts).total_seconds() / 3600.0, 2)
        if earliest_ts and latest_ts
        else None
    )

    alert_status_breakdown: Dict[str, int] = defaultdict(int)
    for alt in alerts:
        alert_status_breakdown[alt.status or "Unknown"] += 1

    sensor_quality: List[SensorQualityItem] = []
    for s in sensors:
        matched = [ev for ev in events if _sensor_matches_event(s, ev)]
        total_m = len(matched)
        dup_m = sum(1 for ev in matched if ev.id in exact_dup_ids or ev.id in near_dup_ids)
        inc_m = sum(1 for ev in matched if ev.id in invalid_event_ids)
        oor_m = 0
        zero_m = 0
        for ev in matched:
            is_oor, is_zero = _inspect_event_values(ev)
            if is_oor:
                oor_m += 1
            if is_zero:
                zero_m += 1
        val_m = max(0, total_m - dup_m - inc_m - oor_m)
        q_pct = round((val_m / total_m) * 100.0, 2) if total_m > 0 else None

        last_rx = _ensure_utc(s.last_data_received_at)
        last_comm = _ensure_utc(s.last_communication_at)
        age_sec = round((now - last_rx).total_seconds(), 1) if last_rx else None
        reasons: List[str] = []
        if s.connection_status != "connected":
            reasons.append(f"Sensor is {s.connection_status}.")
        if s.data_freshness != "live":
            reasons.append(f"Freshness state is {s.data_freshness}.")
        elif age_sec is not None and age_sec > settings.haven_stale_threshold_seconds:
            reasons.append(f"Last packet was {int(age_sec)}s ago (exceeds {settings.haven_stale_threshold_seconds}s threshold).")
        if dup_m > 0:
            reasons.append(f"{dup_m} duplicate or rapid-fire motion events detected.")
        if inc_m > 0:
            reasons.append(f"{inc_m} events missing area or required RF metrics.")
        if oor_m > 0:
            reasons.append(f"{oor_m} events had out-of-range RF values.")
        if not reasons:
            reasons.append("Telemetry healthy; no quality flags.")

        sensor_quality.append(
            SensorQualityItem(
                sensor_id=s.id,
                sensor_name=s.name,
                sensor_type=s.sensor_type,
                area_id=s.area_id,
                connection_status=s.connection_status,
                data_freshness=s.data_freshness,
                last_data_received_at=last_rx,
                last_communication_at=last_comm,
                age_seconds=age_sec,
                total_related_events=total_m,
                valid_events=val_m,
                duplicate_events=dup_m,
                incomplete_events=inc_m,
                out_of_range_events=oor_m,
                zero_value_events=zero_m,
                quality_percentage=q_pct,
                flag_reasons=reasons,
            )
        )

    # Historical quality trends grouped by UTC hour bucket
    buckets: Dict[str, List[Event]] = defaultdict(list)
    for ev in events:
        ts = _ensure_utc(ev.timestamp)
        bucket_key = ts.strftime("%Y-%m-%d %H:00") if ts else "Unknown"
        buckets[bucket_key].append(ev)

    trends: List[QualityTrendPoint] = []
    for b_key in sorted(buckets.keys()):
        b_events = buckets[b_key]
        b_dups = sum(1 for ev in b_events if ev.id in exact_dup_ids or ev.id in near_dup_ids)
        b_valid = max(0, len(b_events) - b_dups - sum(1 for ev in b_events if ev.id in invalid_event_ids))
        b_pct = round((b_valid / len(b_events)) * 100.0, 2) if b_events else 100.0
        trends.append(
            QualityTrendPoint(
                bucket=b_key,
                total_events=len(b_events),
                valid_events=b_valid,
                duplicate_events=b_dups,
                quality_percentage=b_pct,
            )
        )

    recommendations: List[str] = []
    if rep_alert_ids:
        recommendations.append(
            f"Consolidate {len(rep_alert_ids)} repetitive open alerts (e.g. identical fall/immobility alerts in AREA-01)."
        )
    if exact_dup_ids or near_dup_ids:
        recommendations.append(
            f"Deduplicate {len(exact_dup_ids)} exact duplicate events and {len(near_dup_ids)} rapid-fire motion events (within {motion_window_seconds}s)."
        )
    if incomplete_ids:
        recommendations.append(
            f"Review {len(incomplete_ids)} events with missing area assignment or missing telemetry metrics."
        )
    if not recommendations:
        recommendations.append("Dataset quality is healthy; no urgent cleanup actions detected.")

    summary = DatasetQualitySummary(
        total_records=total_records,
        total_events=len(events),
        total_alerts=len(alerts),
        total_analyses=len(analyses),
        total_sensors=len(sensors),
        total_areas=len(areas),
        valid_records=valid_records,
        duplicate_events=len(exact_dup_ids),
        near_duplicate_motion_events=len(near_dup_ids),
        repetitive_alerts=len(rep_alert_ids),
        invalid_records=len(invalid_event_ids),
        missing_measurements=len(incomplete_ids),
        stale_records=len(stale_analysis_ids) + stale_sensor_count,
        demo_test_records=len(demo_ids),
        orphaned_references=orphaned_refs,
        completeness_percentage=completeness_pct,
        dataset_quality_percentage=quality_pct,
    )

    coverage = HistoricalCoverageSummary(
        earliest_event_at=earliest_ts,
        latest_event_at=latest_ts,
        coverage_hours=coverage_hours,
        zone_counts=dict(zone_counts),
    )

    return DatasetInspectionReport(
        inspected_at=now,
        database_url=settings.haven_database_url,
        summary=summary,
        coverage=coverage,
        source_breakdown=dict(source_breakdown),
        category_breakdown=dict(category_breakdown),
        alert_status_breakdown=dict(alert_status_breakdown),
        duplicate_event_groups=dup_groups[:20],
        repetitive_alert_groups=rep_alert_groups[:20],
        sensor_quality=sensor_quality,
        quality_trends=trends[-24:],
        recommendations=recommendations,
    )


def _compute_cleanup_targets(
    db: Session,
    options: CleanupPreviewRequest,
) -> Tuple[Set[str], Set[str], Set[str], int, int, int, int, List[str]]:
    events = db.query(Event).all()
    alerts = db.query(Alert).all()
    analyses = db.query(EventAnalysis).all()

    exact_dup_ids, near_dup_ids, demo_ids, incomplete_ids, _ = _classify_events(
        events, motion_window_seconds=options.motion_window_seconds
    )
    rep_alert_ids, _ = _classify_alerts(alerts)

    events_to_remove: Set[str] = set()
    if options.deduplicate_exact_events:
        events_to_remove |= exact_dup_ids
    if options.deduplicate_near_motion_events:
        events_to_remove |= near_dup_ids
    if options.remove_demo_test_records:
        events_to_remove |= demo_ids
    if options.remove_invalid_records:
        events_to_remove |= incomplete_ids

    if options.preserve_genuine_observations:
        genuine_protected = {
            ev.id
            for ev in events
            if ev.source in ("System Audit Trail", "Manual Operator Entry") and ev.id not in exact_dup_ids
        }
        events_to_remove -= genuine_protected

    alerts_to_remove: Set[str] = set()
    if options.deduplicate_repetitive_alerts:
        alerts_to_remove |= rep_alert_ids

    analyses_to_remove: Set[str] = {
        a.id for a in analyses if a.event_id in events_to_remove
    }

    preserved_genuine = len(events) - len(events_to_remove)
    warnings: List[str] = []
    if events_to_remove:
        warnings.append(
            "Removing duplicate events will cascade-delete their linked EventAnalysis rows and set Alert.event_id to NULL for any remaining alerts."
        )
    if not events_to_remove and not alerts_to_remove:
        warnings.append("No records match the selected cleanup criteria.")

    return (
        events_to_remove,
        alerts_to_remove,
        analyses_to_remove,
        len(events),
        len(alerts),
        len(analyses),
        preserved_genuine,
        warnings,
    )


def preview_cleanup(db: Session, options: CleanupPreviewRequest) -> CleanupPreviewResponse:
    """Generate a non-destructive dry-run cleanup preview."""
    (
        events_to_remove,
        alerts_to_remove,
        analyses_to_remove,
        events_before,
        alerts_before,
        analyses_before,
        preserved_genuine,
        warnings,
    ) = _compute_cleanup_targets(db, options)

    return CleanupPreviewResponse(
        dry_run=True,
        generated_at=datetime.now(timezone.utc),
        options=options,
        events_before=events_before,
        events_to_remove=len(events_to_remove),
        events_after=events_before - len(events_to_remove),
        alerts_before=alerts_before,
        alerts_to_remove=len(alerts_to_remove),
        alerts_after=alerts_before - len(alerts_to_remove),
        analyses_before=analyses_before,
        analyses_to_remove=len(analyses_to_remove),
        analyses_after=analyses_before - len(analyses_to_remove),
        preserved_genuine_events=preserved_genuine,
        sample_event_ids_to_remove=sorted(events_to_remove)[:15],
        sample_alert_ids_to_remove=sorted(alerts_to_remove)[:15],
        warnings=warnings,
    )


def execute_cleanup(db: Session, request: CleanupExecuteRequest) -> CleanupExecuteResponse:
    """Execute cleanup only when explicitly confirmed with confirm_execute=True."""
    if not request.confirm_execute:
        raise PermissionError(
            "Cleanup execution blocked: confirm_execute must be explicitly set to true."
        )

    backup_result: Optional[BackupResponse] = None
    if request.create_backup_first and settings.haven_database_url.startswith("sqlite:///") and ":memory:" not in settings.haven_database_url:
        backup_result = create_verified_backup()

    (
        events_to_remove,
        alerts_to_remove,
        analyses_to_remove,
        events_before,
        alerts_before,
        analyses_before,
        _,
        _,
    ) = _compute_cleanup_targets(db, request)

    if analyses_to_remove:
        db.query(EventAnalysis).filter(EventAnalysis.id.in_(analyses_to_remove)).delete(
            synchronize_session=False
        )
    if alerts_to_remove:
        db.query(Alert).filter(Alert.id.in_(alerts_to_remove)).delete(
            synchronize_session=False
        )
    if events_to_remove:
        db.query(Alert).filter(Alert.event_id.in_(events_to_remove)).update(
            {Alert.event_id: None}, synchronize_session=False
        )
        db.query(Event).filter(Event.id.in_(events_to_remove)).delete(
            synchronize_session=False
        )
    db.commit()

    return CleanupExecuteResponse(
        executed=True,
        backup=backup_result,
        events_removed=len(events_to_remove),
        alerts_removed=len(alerts_to_remove),
        analyses_removed=len(analyses_to_remove),
        events_remaining=events_before - len(events_to_remove),
        alerts_remaining=alerts_before - len(alerts_to_remove),
        analyses_remaining=analyses_before - len(analyses_to_remove),
        executed_at=datetime.now(timezone.utc),
        message="Approved dataset cleanup completed successfully.",
    )
