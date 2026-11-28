"""Tests for Alert and Incident creation and persistent triage updates."""


def test_create_and_triage_alert(client):
    """Requirement 8: Test alert creation and persistent status transitions."""
    payload = {
        "id": "ALT-TEST-500",
        "title": "Perimeter Gate Magnetic Lock Disengaged",
        "description": "Magnetic lock dropped below hold tension threshold.",
        "severity": "Critical",
        "status": "New",
        "area_id": "AREA-01",
        "assigned_to": "Field Patrol Unit",
        "evidence": "Access controller dry-contact closed circuit broken at 02:14 UTC.",
    }
    create_res = client.post("/api/alerts", json=payload)
    assert create_res.status_code == 201
    created = create_res.json()
    assert created["id"] == "ALT-TEST-500"
    assert created["status"] == "New"

    # Transition status to 'Under Review'
    review_res = client.patch(
        "/api/alerts/ALT-TEST-500",
        json={"status": "Under Review", "resolution_notes": "Officer dispatched to physical gate."},
    )
    assert review_res.status_code == 200
    assert review_res.json()["status"] == "Under Review"
    assert review_res.json()["resolution_notes"] == "Officer dispatched to physical gate."

    # Transition status to 'Resolved'
    resolve_res = client.patch(
        "/api/alerts/ALT-TEST-500",
        json={"status": "Resolved", "resolution_notes": "Gate latch re-secured; hardware rebooted."},
    )
    assert resolve_res.status_code == 200
    assert resolve_res.json()["status"] == "Resolved"

    # Confirm persistence by fetching again
    fetch_res = client.get("/api/alerts/ALT-TEST-500")
    assert fetch_res.status_code == 200
    assert fetch_res.json()["status"] == "Resolved"


def test_filter_alerts_by_status_and_severity(client):
    """Test filtering alerts by status and severity."""
    new_res = client.get("/api/alerts?status=New")
    assert new_res.status_code == 200
    for item in new_res.json()["items"]:
        assert item["status"] == "New"

    crit_res = client.get("/api/alerts?severity=Critical")
    assert crit_res.status_code == 200
    for item in crit_res.json()["items"]:
        assert item["severity"] == "Critical"
