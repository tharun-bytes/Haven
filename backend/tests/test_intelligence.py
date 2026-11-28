"""Tests for Phase 6 Event Intelligence & Advanced Analytics."""
from datetime import datetime, timedelta, timezone
from app.models.alert import Alert
from app.models.event import Event


def test_intelligence_episodes_correlation_and_anomalies(client, db_session):
    """Verify activity episode grouping, alert correlation, multi-sensor fusion, and z-score anomalies."""
    base = datetime(2026, 10, 25, 6, 0, 0, tzinfo=timezone.utc)
    ev_ids = ["EVT-INT-1", "EVT-INT-2", "EVT-INT-3", "EVT-INT-3B", "EVT-INT-3C", "EVT-INT-4"]
    alt_ids = ["ALT-INT-1", "ALT-INT-2"]

    events = [
        Event(
            id="EVT-INT-1",
            category="Monitoring",
            description="Motion (CSI Disturbance=2.10, MeanAmp=18.0, RSSI=-60dBm, PIR=1, Radar=0)",
            area_id="AREA-01",
            source="ESP32_CSI_AI_CLASSIFIER",
            timestamp=base,
            severity="Low",
        ),
        Event(
            id="EVT-INT-2",
            category="Monitoring",
            description="Motion (CSI Disturbance=2.40, MeanAmp=18.5, RSSI=-59dBm, PIR=1, Radar=1)",
            area_id="AREA-01",
            source="ESP32_CSI_AI_CLASSIFIER",
            timestamp=base + timedelta(seconds=20),
            severity="Low",
        ),
        Event(
            id="EVT-INT-3",
            category="Monitoring",
            description="Motion (CSI Disturbance=2.20, MeanAmp=18.2, RSSI=-61dBm, PIR=0, Radar=1)",
            area_id="AREA-01",
            source="ESP32_CSI_AI_CLASSIFIER",
            timestamp=base + timedelta(seconds=40),
            severity="Low",
        ),
        Event(
            id="EVT-INT-3B",
            category="Monitoring",
            description="Motion (CSI Disturbance=2.05, MeanAmp=18.1, RSSI=-60dBm, PIR=1, Radar=1)",
            area_id="AREA-01",
            source="ESP32_CSI_AI_CLASSIFIER",
            timestamp=base + timedelta(seconds=50),
            severity="Low",
        ),
        Event(
            id="EVT-INT-3C",
            category="Monitoring",
            description="Motion (CSI Disturbance=2.15, MeanAmp=18.3, RSSI=-60dBm, PIR=0, Radar=0)",
            area_id="AREA-01",
            source="ESP32_CSI_AI_CLASSIFIER",
            timestamp=base + timedelta(seconds=60),
            severity="Low",
        ),
        # 10 minutes later -> new episode + high CSI spike (z-score anomaly)
        Event(
            id="EVT-INT-4",
            category="Security",
            description="Fall Spike (Peak CSI Disturbance=25.00, MeanAmp=14.0, PIR=1, Radar=1, RSSI=-68dBm)",
            area_id="AREA-01",
            source="ESP32_CSI_RADAR_AI_FUSION",
            timestamp=base + timedelta(minutes=10),
            severity="Critical",
        ),
    ]
    alerts = [
        Alert(
            id="ALT-INT-1",
            event_id="EVT-INT-4",
            title="Test Correlated Fall Alert",
            description="Fall detected",
            severity="Critical",
            status="New",
            area_id="AREA-01",
        ),
        Alert(
            id="ALT-INT-2",
            event_id="EVT-INT-4",
            title="Test Correlated Fall Alert",
            description="Fall detected",
            severity="Critical",
            status="New",
            area_id="AREA-01",
        ),
    ]
    db_session.add_all(events + alerts)
    db_session.commit()

    try:
        res = client.get("/api/intelligence/overview?episode_gap_seconds=120&z_threshold=1.5")
        assert res.status_code == 200
        data = res.json()

        assert len(data["episodes"]) >= 2
        assert data["multi_sensor_correlation"]["triple_fusion_events"] >= 2
        assert data["multi_sensor_correlation"]["multi_sensor_agreement_rate"] is not None

        corr = next(g for g in data["correlated_alerts"] if g["title"] == "Test Correlated Fall Alert")
        assert corr["total_occurrences"] == 2
        assert corr["suppressed_duplicates"] == 1
        assert len(corr["explanation_factors"]) >= 2

        assert len(data["statistical_anomalies"]) >= 1
        assert data["statistical_anomalies"][0]["is_ai_prediction"] is False
        assert len(data["daily_reports"]) >= 1
        assert len(data["weekly_reports"]) >= 1
    finally:
        db_session.query(Alert).filter(Alert.id.in_(alt_ids)).delete(synchronize_session=False)
        db_session.query(Event).filter(Event.id.in_(ev_ids)).delete(synchronize_session=False)
        db_session.commit()
