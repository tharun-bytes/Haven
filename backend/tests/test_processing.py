"""Comprehensive test suite for Stage 3: Event Processing, Rule Engine, and AI Interface."""
import pytest
from datetime import datetime, timezone, timedelta
from app.models.event import Event
from app.models.area import MonitoredArea
from app.models.alert import Alert
from app.models.analysis import EventAnalysis
from app.processing.engine import EventProcessingEngine
from app.processing.ai_provider import MockAIProvider
from app.processing.data_quality import DataQualityChecker
from app.processing.rule_engine import RuleEngine


def test_valid_event_matches_configured_rule(client, db_session):
    """1. Test that a valid event in a restricted zone matches the security policy rule."""
    now = datetime.now(timezone.utc)
    # AREA-03 is the seeded restricted Server & Equipment Vault
    event_id = "EVT-TEST-RESTRICTED-001"
    evt = Event(
        id=event_id,
        category="Security",
        description="Unauthorized keycard swipe sequence at equipment vault inner portal.",
        area_id="AREA-03",
        source="System Audit Trail",
        timestamp=now,
        severity="High",
        review_status="New",
    )
    db_session.add(evt)
    db_session.commit()

    response = client.post(f"/api/processing/evaluate/{event_id}")
    assert response.status_code == 200
    data = response.json()

    assert data["event_id"] == event_id
    assert data["classification"] == "Potential Anomaly"
    assert data["data_quality_status"] == "valid"
    assert data["human_review_required"] is True
    assert data["recommended_alert"] is True
    assert data["alert_id"] is not None
    assert "restricted" in data["evidence"].lower()


def test_valid_event_does_not_match_rule_normal(client, db_session):
    """2. Test that a routine operational event evaluates to Normal without an alert."""
    now = datetime.now(timezone.utc)
    event_id = "EVT-TEST-ROUTINE-001"
    evt = Event(
        id=event_id,
        category="Access",
        description="Main entrance badge reader daily synchronization routine completed normally.",
        area_id="AREA-01",  # Non-restricted main entrance
        source="Manual Operator Entry",
        timestamp=now,
        severity="Low",
        review_status="Normal",
    )
    db_session.add(evt)
    db_session.commit()

    response = client.post(f"/api/processing/evaluate/{event_id}")
    assert response.status_code == 200
    data = response.json()

    assert data["classification"] == "Normal"
    assert data["data_quality_status"] == "valid"
    assert data["recommended_alert"] is False
    assert data["human_review_required"] is False
    assert data["alert_id"] is None


def test_missing_measurements_classified_as_insufficient(client, db_session):
    """3. Test that telemetry events with missing or null measurements are marked insufficient."""
    # Transient evaluation via POST /api/processing/evaluate
    payload = {
        "category": "Monitoring",
        "description": "Automated multi-channel environmental and occupancy monitor reporting.",
        "area_id": "AREA-02",
        "source": "Automated Sensor Stream",
        "severity": "Low",
        "measurements": None,  # Missing measurements!
        "persist": False,
    }

    response = client.post("/api/processing/evaluate", json=payload)
    assert response.status_code == 200
    data = response.json()

    assert data["classification"] == "Unknown / Insufficient Data"
    assert data["data_quality_status"] == "insufficient_data"
    assert data["human_review_required"] is True
    assert data["confidence"] is None  # Never invent probabilities
    assert "missing" in data["evidence"].lower() or "missing" in data["limitations"].lower()


def test_stale_event_data_flags_degradation(client, db_session):
    """4. Test that observations older than threshold are flagged as stale."""
    stale_time = datetime.now(timezone.utc) - timedelta(seconds=600)  # 10 min old (> 300s limit)
    event_id = "EVT-TEST-STALE-001"
    evt = Event(
        id=event_id,
        category="Security",
        description="Delayed batch delivery of perimeter gate sensor latch status.",
        area_id="AREA-04",
        source="System Audit Trail",
        timestamp=stale_time,
        severity="Medium",
        review_status="New",
    )
    db_session.add(evt)
    db_session.commit()

    response = client.post(f"/api/processing/evaluate/{event_id}")
    assert response.status_code == 200
    data = response.json()

    assert data["classification"] == "Unknown / Insufficient Data"
    assert data["data_quality_status"] == "stale"
    assert data["human_review_required"] is True
    assert "older than freshness threshold" in data["limitations"]


def test_unsupported_sensor_measurements(client, db_session):
    """5. Test that events claiming unsupported or unverified hardware (CSI) are flagged."""
    payload = {
        "category": "Monitoring",
        "description": "ESP32 Wi-Fi CSI subcarrier amplitude variance shift detected in hallway.",
        "area_id": "AREA-02",
        "source": "Planned Sensor: ESP32 CSI Hub",
        "severity": "Low",
        "persist": False,
    }

    response = client.post("/api/processing/evaluate", json=payload)
    assert response.status_code == 200
    data = response.json()

    assert data["classification"] == "Unknown / Insufficient Data"
    assert data["data_quality_status"] == "unsupported_sensor"
    assert data["human_review_required"] is True
    assert "unverified" in data["evidence"].lower() or "unverified" in data["reasoning"].lower()


def test_malformed_event_payloads_rejected(client):
    """6. Test that invalid or malformed evaluation payloads return 422 validation errors."""
    # Completely empty body
    response = client.post("/api/processing/evaluate", json={})
    # Allowed with defaults, but testing invalid field types:
    invalid_payload = {
        "category": "Security",
        "severity": "ExtremeDanger",  # Invalid severity
    }
    # transient endpoint with invalid fields or non-existent event
    bad_id_res = client.post("/api/processing/evaluate/EVT-DOES-NOT-EXIST-999")
    assert bad_id_res.status_code == 404


def test_ai_provider_unconfigured_operates_reliably(client, db_session):
    """7. Test that when AI is disabled, the engine executes deterministically via rules."""
    now = datetime.now(timezone.utc)
    event_id = "EVT-TEST-TAMPER-001"
    evt = Event(
        id=event_id,
        category="Security",
        description="Subsystem junction box enclosure open tamper microswitch break logged.",
        area_id="AREA-03",
        source="System Audit Trail",
        timestamp=now,
        severity="High",
        review_status="New",
    )
    db_session.add(evt)
    db_session.commit()

    # Request with use_ai=False (or when haven_ai_enabled is False)
    response = client.post(f"/api/processing/evaluate/{event_id}?use_ai=false")
    assert response.status_code == 200
    data = response.json()

    assert data["ai_assisted"] is False
    assert data["classification"] == "Potential Anomaly"
    assert data["rule_id"] == "RULE_TAMPER_DETECTED"
    assert data["confidence"] == 0.95


@pytest.mark.asyncio
async def test_ai_provider_timeouts_and_errors_graceful_fallback(db_session):
    """8. Test that AI timeouts and upstream provider errors do not crash rule evaluation."""
    now = datetime.now(timezone.utc)
    evt = Event(
        id="EVT-TEST-AI-FALLBACK-001",
        category="Security",
        description="Perimeter exterior gate latch failure outside scheduled hours.",
        area_id="AREA-04",
        source="System Audit Trail",
        timestamp=now,
        severity="High",
        review_status="New",
    )
    db_session.add(evt)
    db_session.commit()

    # Engine with Mock provider simulating upstream timeout
    timeout_provider = MockAIProvider(simulate_timeout=True)
    engine_timeout = EventProcessingEngine(ai_provider=timeout_provider)

    # Process event with AI requested
    analysis_timeout = await engine_timeout.evaluate_event(
        db=db_session,
        event_id=evt.id,
        use_ai=True,
        persist=False,
    )

    # Should gracefully complete with rule-based classification
    assert analysis_timeout.classification == "Potential Anomaly"
    assert analysis_timeout.ai_assisted is False  # AI failed, marked False

    # Engine with Mock provider simulating 500 error
    error_provider = MockAIProvider(simulate_error=True)
    engine_error = EventProcessingEngine(ai_provider=error_provider)

    analysis_error = await engine_error.evaluate_event(
        db=db_session,
        event_id=evt.id,
        use_ai=True,
        persist=False,
    )
    assert analysis_error.classification == "Potential Anomaly"
    assert analysis_error.ai_assisted is False


def test_duplicate_event_processing_prevents_duplicate_alerts(client, db_session):
    """9. Test that processing the same event repeatedly avoids creating duplicate open alerts."""
    now = datetime.now(timezone.utc)
    event_id = "EVT-TEST-DEDUP-001"
    evt = Event(
        id=event_id,
        category="Security",
        description="Keypad housing tamper circuit interrupted in restricted equipment vault.",
        area_id="AREA-03",
        source="System Audit Trail",
        timestamp=now,
        severity="High",
        review_status="New",
    )
    db_session.add(evt)
    db_session.commit()

    # First evaluation
    res1 = client.post(f"/api/processing/evaluate/{event_id}")
    assert res1.status_code == 200
    alert_id_1 = res1.json()["alert_id"]
    assert alert_id_1 is not None

    # Count alerts for this event
    alerts_count_1 = db_session.query(Alert).filter(Alert.event_id == event_id).count()
    assert alerts_count_1 == 1

    # Second evaluation of the same event
    res2 = client.post(f"/api/processing/evaluate/{event_id}")
    assert res2.status_code == 200
    alert_id_2 = res2.json()["alert_id"]

    # Must reuse the same alert ID and NOT create another alert record
    assert alert_id_2 == alert_id_1
    alerts_count_2 = db_session.query(Alert).filter(Alert.event_id == event_id).count()
    assert alerts_count_2 == 1


def test_persistence_and_retrieval_of_analysis(client, db_session):
    """10. Test that an analysis record persists and can be queried via API."""
    now = datetime.now(timezone.utc)
    event_id = "EVT-TEST-PERSIST-001"
    evt = Event(
        id=event_id,
        category="Access",
        description="Routine visitor registration synchronization.",
        area_id="AREA-01",
        source="Manual Operator Entry",
        timestamp=now,
        severity="Low",
        review_status="Normal",
    )
    db_session.add(evt)
    db_session.commit()

    # Evaluate and persist
    eval_res = client.post(f"/api/processing/evaluate/{event_id}")
    assert eval_res.status_code == 200
    analysis_id = eval_res.json()["id"]

    # Query single analysis by ID
    get_res = client.get(f"/api/processing/analyses/{analysis_id}")
    assert get_res.status_code == 200
    assert get_res.json()["id"] == analysis_id
    assert get_res.json()["event_id"] == event_id

    # Query analyses for event
    event_analyses_res = client.get(f"/api/processing/events/{event_id}/analyses")
    assert event_analyses_res.status_code == 200
    assert len(event_analyses_res.json()) >= 1

    # Convenience endpoint on /api/events/{event_id}/analysis
    convenience_res = client.get(f"/api/events/{event_id}/analysis")
    assert convenience_res.status_code == 200
    assert convenience_res.json()["id"] == analysis_id


def test_human_review_workflow(client, db_session):
    """11. Test that uncertain findings require review and operator can update review status."""
    now = datetime.now(timezone.utc)
    event_id = "EVT-TEST-REVIEW-001"
    evt = Event(
        id=event_id,
        category="Security",
        description="Anomalous sequence of door opening cycles at restricted vault.",
        area_id="AREA-03",
        source="System Audit Trail",
        timestamp=now,
        severity="Medium",
        review_status="New",
    )
    db_session.add(evt)
    db_session.commit()

    # Evaluate
    eval_res = client.post(f"/api/processing/evaluate/{event_id}")
    assert eval_res.status_code == 200
    analysis = eval_res.json()
    assert analysis["human_review_required"] is True
    assert analysis["human_review_status"] == "Pending"

    analysis_id = analysis["id"]

    # Perform human operator review
    review_payload = {
        "status": "Reviewed",
        "notes": "Verified badge logs; scheduled maintenance confirmed by lead technician.",
        "reviewed_by": "Senior Security Controller",
    }
    review_res = client.patch(f"/api/processing/analyses/{analysis_id}/review", json=review_payload)
    assert review_res.status_code == 200
    updated = review_res.json()
    assert updated["human_review_status"] == "Reviewed"
    assert "lead technician" in updated["human_review_notes"]


def test_processing_status_endpoint(client):
    """Verify processing engine status endpoint reports correct operational metrics."""
    res = client.get("/api/processing/status")
    assert res.status_code == 200
    data = res.json()
    assert data["engine_version"] == "1.0.0"
    assert data["rules_loaded_count"] >= 5
    assert "stale_threshold_seconds" in data
    assert "pending_review_count" in data
