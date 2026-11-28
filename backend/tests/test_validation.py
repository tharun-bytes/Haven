"""Tests for validation errors and nonexistent record IDs."""


def test_invalid_area_payload_rejected(client):
    """Test empty area name is rejected with 422."""
    res = client.post("/api/areas", json={"name": "", "type": "General"})
    assert res.status_code == 422


def test_invalid_event_payload_rejected(client):
    """Test missing description or invalid category is rejected with 422."""
    res = client.post(
        "/api/events",
        json={"category": "InvalidCategoryName", "description": ""},
    )
    assert res.status_code == 422


def test_invalid_alert_status_rejected(client):
    """Test updating alert with invalid status is rejected with 422."""
    res = client.patch(
        "/api/alerts/ALT-TEST-500",
        json={"status": "CompletelyFakeStatus"},
    )
    assert res.status_code == 422


def test_nonexistent_ids_return_404(client):
    """Requirement 9: Nonexistent record IDs return 404."""
    assert client.get("/api/areas/FAKE-ID-000").status_code == 404
    assert client.get("/api/sensors/FAKE-ID-000").status_code == 404
    assert client.get("/api/events/FAKE-ID-000").status_code == 404
    assert client.get("/api/alerts/FAKE-ID-000").status_code == 404
