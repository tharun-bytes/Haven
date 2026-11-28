"""Tests for Activity and Security Event logging and filtering."""


def test_create_and_list_events(client):
    """Requirement 7: Test event creation and event-history retrieval."""
    payload = {
        "id": "EVT-TEST-100",
        "category": "Security",
        "description": "Restricted door contact transition recorded during scheduled night patrol.",
        "area_id": "AREA-01",
        "source": "Manual Operator Entry",
        "severity": "High",
        "review_status": "New",
    }
    create_res = client.post("/api/events", json=payload)
    assert create_res.status_code == 201
    created = create_res.json()
    assert created["id"] == "EVT-TEST-100"
    assert created["category"] == "Security"
    assert created["source"] == "Manual Operator Entry"

    # List events
    list_res = client.get("/api/events")
    assert list_res.status_code == 200
    data = list_res.json()
    assert "items" in data
    assert data["total"] >= 1
    ids = [e["id"] for e in data["items"]]
    assert "EVT-TEST-100" in ids


def test_filter_events_by_category_and_search(client):
    """Test filtering events by category and full text search."""
    # Create a known test event
    client.post(
        "/api/events",
        json={
            "id": "EVT-SEARCH-TEST",
            "category": "Security",
            "description": "Unique keyphrase alpha beta gamma patrol incident.",
            "area_id": "AREA-01",
            "source": "Manual Operator Entry",
        },
    )

    # Filter by category
    sec_res = client.get("/api/events?category=Security")
    assert sec_res.status_code == 200
    for item in sec_res.json()["items"]:
        assert item["category"] == "Security"

    # Search filter
    search_res = client.get("/api/events?search=alpha%20beta%20gamma")
    assert search_res.status_code == 200
    assert search_res.json()["total"] >= 1


def test_event_pagination(client):
    """Test event pagination parameters."""
    res = client.get("/api/events?page=1&page_size=2")
    assert res.status_code == 200
    data = res.json()
    assert len(data["items"]) <= 2
    assert data["page"] == 1
    assert data["page_size"] == 2
