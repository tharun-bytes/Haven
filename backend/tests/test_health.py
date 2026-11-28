"""Tests for health endpoint and clean startup verification."""


def test_root_index(client):
    """Test the root index endpoint returns platform metadata."""
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "operational"
    assert "Haven" in data["platform"]
    assert data["documentation"] == "/docs"


def test_health_endpoint(client):
    """Test GET /api/health reports database connectivity and ok status."""
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["database"] == "connected"
    assert "version" in data
    assert "timestamp" in data


def test_no_fabricated_sensors_on_startup(client):
    """Requirement 13: Confirm that default startup creates no fabricated sensor records."""
    response = client.get("/api/sensors")
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)
    # The sensor registry must start empty!
    assert len(data) == 0, "Sensor registry must not contain fabricated default sensors!"
