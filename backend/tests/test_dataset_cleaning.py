"""Tests for Dataset Inspection, Quality, Backup, and Dry-Run Cleaning."""
from datetime import datetime, timedelta, timezone
from app.models.alert import Alert
from app.models.event import Event
from app.models.sensor import Sensor
from app.services.dataset_cleaning_service import create_verified_backup


def test_dataset_inspect_and_dry_run_preview(client, db_session):
    """Inspection detects duplicates/repetitive alerts and dry-run never deletes records."""
    now = datetime.now(timezone.utc)

    # Add a connected sensor
    sensor = Sensor(
        id="SEN-TEST-CSI",
        name="Test CSI Sensor",
        sensor_type="esp32_csi",
        area_id="AREA-01",
        connection_status="connected",
        data_freshness="live",
        last_data_received_at=now,
    )
    db_session.add(sensor)

    # Add exact duplicate events + rapid-fire near-duplicate motion event + incomplete event
    ev1 = Event(
        id="EVT-DUP-1",
        category="Monitoring",
        description="Wi-Fi CSI Motion: ACTIVE_MOTION (Signal=2.60, MeanAmp=21.50, RSSI=-50dBm)",
        area_id="AREA-01",
        source="WIFI_CSI_POSITION_TRACKER",
        timestamp=now - timedelta(seconds=30),
        severity="Low",
    )
    ev2 = Event(
        id="EVT-DUP-2",
        category="Monitoring",
        description="Wi-Fi CSI Motion: ACTIVE_MOTION (Signal=2.60, MeanAmp=21.50, RSSI=-50dBm)",
        area_id="AREA-01",
        source="WIFI_CSI_POSITION_TRACKER",
        timestamp=now - timedelta(seconds=25),
        severity="Low",
    )
    ev3 = Event(
        id="EVT-NEAR-3",
        category="Monitoring",
        description="Wi-Fi CSI Motion: ACTIVE_MOTION (Signal=2.65, MeanAmp=21.80, RSSI=-51dBm)",
        area_id="AREA-01",
        source="WIFI_CSI_POSITION_TRACKER",
        timestamp=now - timedelta(seconds=27),
        severity="Low",
    )
    ev4 = Event(
        id="EVT-INC-4",
        category="Monitoring",
        description="ESP32 raw packet without metrics",
        area_id=None,
        source="ESP32_CSI_AI_CLASSIFIER",
        timestamp=now - timedelta(seconds=10),
        severity="Low",
    )
    db_session.add_all([ev1, ev2, ev3, ev4])

    # Add repetitive open alerts
    alt1 = Alert(
        id="ALT-REP-1",
        event_id="EVT-DUP-1",
        title="Repetitive Fall Alert",
        description="Test fall",
        severity="Critical",
        status="New",
        area_id="AREA-01",
    )
    alt2 = Alert(
        id="ALT-REP-2",
        event_id="EVT-DUP-2",
        title="Repetitive Fall Alert",
        description="Test fall",
        severity="Critical",
        status="New",
        area_id="AREA-01",
    )
    try:
        db_session.add_all([alt1, alt2])
        db_session.commit()

        events_before = db_session.query(Event).count()
        alerts_before = db_session.query(Alert).count()

        inspect_res = client.get("/api/dataset/inspect")
        assert inspect_res.status_code == 200
        report = inspect_res.json()
        assert report["summary"]["duplicate_events"] >= 1
        assert report["summary"]["near_duplicate_motion_events"] >= 1
        assert report["summary"]["repetitive_alerts"] >= 1
        assert report["summary"]["missing_measurements"] >= 1
        assert len(report["sensor_quality"]) >= 1

        preview_res = client.post("/api/dataset/cleanup/preview", json={})
        assert preview_res.status_code == 200
        preview = preview_res.json()
        assert preview["dry_run"] is True
        assert preview["events_to_remove"] >= 2
        assert preview["alerts_to_remove"] >= 1

        # Verify dry-run was strictly non-destructive
        assert db_session.query(Event).count() == events_before
        assert db_session.query(Alert).count() == alerts_before
    finally:
        db_session.query(Alert).filter(Alert.id.in_(["ALT-REP-1", "ALT-REP-2"])).delete(synchronize_session=False)
        db_session.query(Event).filter(
            Event.id.in_(["EVT-DUP-1", "EVT-DUP-2", "EVT-NEAR-3", "EVT-INC-4"])
        ).delete(synchronize_session=False)
        db_session.query(Sensor).filter(Sensor.id == "SEN-TEST-CSI").delete(synchronize_session=False)
        db_session.commit()


def test_cleanup_execute_blocked_without_confirmation(client):
    """Cleanup execution must be rejected unless confirm_execute=true."""
    res = client.post("/api/dataset/cleanup/execute", json={"confirm_execute": False})
    assert res.status_code == 400
    assert "confirm_execute=true" in res.json()["detail"]


def test_sqlite_backup_verification(tmp_path):
    """create_verified_backup produces a valid SQLite copy with matching table counts."""
    import sqlite3

    db_file = tmp_path / "sample.db"
    conn = sqlite3.connect(str(db_file))
    conn.execute("CREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT)")
    conn.execute("INSERT INTO items (name) VALUES ('ok')")
    conn.commit()
    conn.close()

    backup = create_verified_backup(
        backup_dir=str(tmp_path / "backups"),
        database_url=f"sqlite:///{db_file}",
    )
    assert backup.integrity_check == "ok"
    assert backup.table_counts["items"] == 1
