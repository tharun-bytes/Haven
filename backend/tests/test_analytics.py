"""Tests for Signal Analytics, Statistical Filtering, Gap Handling, and Aggregations."""
from datetime import datetime, timedelta, timezone
from app.models.event import Event


def test_signal_analytics_statistics_gaps_and_aggregations(client, db_session):
    """Analytics extracts real DB metrics, computes stats, marks gaps, and never fabricates X/Y."""
    base = datetime(2026, 10, 25, 4, 0, 0, tzinfo=timezone.utc)
    created_ids = [
        "EVT-ANA-1",
        "EVT-ANA-2",
        "EVT-ANA-3",
        "EVT-ANA-4",
        "EVT-ANA-5",
    ]
    events = [
        Event(
            id="EVT-ANA-1",
            category="Monitoring",
            description="AI RandomForest classified active movement in monitored zone (CSI Disturbance=2.00, MeanAmp=18.00, RSSI=-60dBm, PIR=1, Radar=1)",
            area_id="AREA-01",
            source="ESP32_CSI_AI_CLASSIFIER",
            timestamp=base,
            severity="Low",
        ),
        Event(
            id="EVT-ANA-2",
            category="Monitoring",
            description="Wi-Fi CSI Motion & Position Tracker: ACTIVE_MOTION in Zone A: Near Receiver (<1.2m) (Active | Signal=4.00, MeanAmp=20.00, RSSI=-56dBm)",
            area_id="AREA-01",
            source="WIFI_CSI_POSITION_TRACKER",
            timestamp=base + timedelta(seconds=30),
            severity="Low",
        ),
        Event(
            id="EVT-ANA-3",
            category="Security",
            description="AI Fall/Immobility Alert (Peak CSI Disturbance=25.00, MeanAmp=14.00, PIR=1, Radar=1, RSSI=-68dBm)",
            area_id="AREA-01",
            source="ESP32_CSI_RADAR_AI_FUSION",
            timestamp=base + timedelta(seconds=60),
            severity="Critical",
        ),
        # Irregular 10-minute gap before EVT-ANA-4 + missing numeric metrics
        Event(
            id="EVT-ANA-4",
            category="System",
            description="Routine heartbeat check without numeric RF telemetry",
            area_id="AREA-01",
            source="System Audit Trail",
            timestamp=base + timedelta(minutes=11),
            severity="Low",
        ),
        Event(
            id="EVT-ANA-5",
            category="Monitoring",
            description="Wi-Fi CSI Motion & Position Tracker: ACTIVE_MOTION in Zone A: Near Receiver (<1.2m) (Active | Signal=3.00, MeanAmp=19.00, RSSI=-58dBm)",
            area_id="AREA-01",
            source="WIFI_CSI_POSITION_TRACKER",
            timestamp=base + timedelta(days=1, minutes=12),
            severity="Low",
        ),
    ]
    db_session.add_all(events)
    db_session.commit()

    try:
        res = client.get("/api/analytics/signals?area_id=AREA-01&window_size=3&gap_threshold_seconds=180")
        assert res.status_code == 200
        data = res.json()

        assert data["valid_measurement_events"] >= 4
        assert data["missing_measurement_events"] >= 1
        assert data["csi_baseline"]["mean"] is not None
        assert data["rssi_baseline"]["mean"] is not None

        # Verify gap markers exist for >180s gaps
        gap_points = [pt for pt in data["series"] if pt["is_gap_marker"]]
        assert len(gap_points) >= 1
        assert gap_points[0]["raw_csi_signal"] is None

        # Verify raw values preserved alongside rolling avg and median filter
        ev3_pt = next(pt for pt in data["series"] if pt["event_id"] == "EVT-ANA-3")
        assert ev3_pt["raw_csi_signal"] == 25.0
        assert ev3_pt["median_filtered_csi"] == 4.0  # median([2.0, 4.0, 25.0]) == 4.0!
        assert ev3_pt["rolling_avg_csi"] == 10.333

        # Verify hourly, daily, weekly aggregations
        assert len(data["hourly_aggregation"]) >= 2
        assert len(data["daily_aggregation"]) >= 2
        assert len(data["weekly_aggregation"]) >= 1

        # Verify no fabricated X/Y coordinates when no esp32_csi sensor is connected
        assert data["spatial_live_state"]["available"] is False
        assert data["spatial_live_state"]["pos_x"] is None
    finally:
        db_session.query(Event).filter(Event.id.in_(created_ids)).delete(synchronize_session=False)
        db_session.commit()
