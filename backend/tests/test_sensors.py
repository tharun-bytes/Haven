"""Tests for Sensor Registry, honest lifecycle states, and planned architecture."""


def test_empty_sensor_registry(client):
    """Requirement 5: Test empty sensor registry responses when no hardware is registered."""
    res = client.get("/api/sensors")
    assert res.status_code == 200
    assert res.json() == []


def test_planned_hardware_specifications(client):
    """Test retrieving intended sensing architecture (3 intended types)."""
    res = client.get("/api/sensors/planned")
    assert res.status_code == 200
    data = res.json()
    assert len(data) == 3
    tiers = [item["hardware_tier"] for item in data]
    assert "Primary Input" in tiers
    assert "Supplementary Input" in tiers
    names = [item["name"] for item in data]
    assert "ESP32 Wi-Fi CSI Hub" in names
    assert "Passive Infrared (PIR) Sensor" in names
    assert "mmWave Micro-Doppler Radar" in names


def test_sensor_registration_not_falsely_connected(client):
    """Requirement 4: Sensor registration must not falsely mark it as connected."""
    payload = {
        "id": "SEN-TEST-CSI-01",
        "name": "Lab CSI Hub Prototype",
        "sensor_type": "esp32_csi",
        "area_id": "AREA-01",
    }
    res = client.post("/api/sensors", json=payload)
    assert res.status_code == 201
    data = res.json()
    assert data["id"] == "SEN-TEST-CSI-01"
    # By default, connection_status must be 'not_configured' and data_freshness 'data_unavailable'
    assert data["connection_status"] == "not_configured"
    assert data["data_freshness"] == "data_unavailable"


def test_null_timestamps_and_unavailable_readings(client):
    """Requirement 6: Timestamps must be null when no verified telemetry exists."""
    client.post(
        "/api/sensors",
        json={
            "id": "SEN-TEST-NULL-01",
            "name": "Null Timestamp Node",
            "sensor_type": "esp32_csi",
            "area_id": "AREA-01",
        },
    )
    res = client.get("/api/sensors/SEN-TEST-NULL-01")
    assert res.status_code == 200
    data = res.json()
    # Must strictly be null rather than an invented recent timestamp
    assert data["last_communication_at"] is None
    assert data["last_data_received_at"] is None


def test_invalid_sensor_type_rejected(client):
    """Test that unsupported sensor types (e.g. environmental) are rejected."""
    payload = {
        "name": "Environmental Sensor Node",
        "sensor_type": "environmental_bme680",
    }
    res = client.post("/api/sensors", json=payload)
    assert res.status_code == 422
    assert "Invalid sensor_type" in res.text


def test_invalid_connection_status_rejected(client):
    """Test that fabricated or non-standard connection statuses are rejected."""
    payload = {
        "name": "Radar Node",
        "sensor_type": "mmwave_radar",
        "connection_status": "semi-connected",
    }
    res = client.post("/api/sensors", json=payload)
    assert res.status_code == 422
