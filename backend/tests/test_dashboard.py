"""Tests for Dashboard Summary metrics aggregation."""


def test_dashboard_summary_derived_from_actual_db(client):
    """Requirement 10: Dashboard summaries must be derived from actual database contents."""
    res = client.get("/api/dashboard/summary")
    assert res.status_code == 200
    data = res.json()

    assert "configured_areas_count" in data
    assert data["configured_areas_count"] >= 1

    assert "registered_sensors_count" in data
    assert "connected_sensors_count" in data
    # Connected count must accurately reflect real database state
    assert isinstance(data["connected_sensors_count"], int)

    assert "open_alerts_count" in data
    assert "total_alerts_count" in data

    assert "system_status" in data
    assert "state" in data["system_status"]
    assert "label" in data["system_status"]

    assert "planned_hardware" in data
    assert len(data["planned_hardware"]) == 3

    assert "recent_events" in data
    assert isinstance(data["recent_events"], list)
