"""Tests for Monitored Area CRUD operations."""


def test_create_and_get_area(client):
    """Test creating a new monitored area and retrieving it by ID."""
    payload = {
        "id": "AREA-TEST-01",
        "name": "North Gate Perimeter",
        "description": "Outer fence boundary check point",
        "type": "Perimeter Access",
        "is_active": True,
        "is_restricted": True,
        "security_policy": "Restricted Access 24/7",
    }
    create_res = client.post("/api/areas", json=payload)
    assert create_res.status_code == 201
    created_data = create_res.json()
    assert created_data["id"] == "AREA-TEST-01"
    assert created_data["name"] == "North Gate Perimeter"
    assert created_data["is_restricted"] is True

    # Retrieve by ID
    get_res = client.get("/api/areas/AREA-TEST-01")
    assert get_res.status_code == 200
    assert get_res.json()["name"] == "North Gate Perimeter"


def test_update_area(client):
    """Test updating monitored area properties."""
    update_res = client.patch(
        "/api/areas/AREA-TEST-01",
        json={"name": "North Gate — Extended Perimeter", "security_policy": "Staff Only (08:00 - 18:00)"},
    )
    assert update_res.status_code == 200
    updated_data = update_res.json()
    assert updated_data["name"] == "North Gate — Extended Perimeter"
    assert updated_data["security_policy"] == "Staff Only (08:00 - 18:00)"


def test_delete_area(client):
    """Test deleting a monitored area."""
    # Create temporary area
    client.post(
        "/api/areas",
        json={"id": "AREA-TEMP-DEL", "name": "Temporary Area", "type": "General"},
    )
    # Delete it
    del_res = client.delete("/api/areas/AREA-TEMP-DEL")
    assert del_res.status_code == 204

    # Verify 404 on subsequent get
    get_res = client.get("/api/areas/AREA-TEMP-DEL")
    assert get_res.status_code == 404


def test_area_not_found(client):
    """Test nonexistent area ID returns 404."""
    res = client.get("/api/areas/NONEXISTENT-AREA-999")
    assert res.status_code == 404
    assert "not found" in res.json()["detail"].lower()


def test_duplicate_area_id_rejected(client):
    """Test creating an area with an already existing ID returns 409 Conflict."""
    payload = {"id": "AREA-TEST-01", "name": "Duplicate Entry", "type": "General"}
    res = client.post("/api/areas", json=payload)
    assert res.status_code == 409
