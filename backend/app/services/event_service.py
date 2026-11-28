"""Service layer for Activity and Security Event management."""
import uuid
from datetime import datetime, timezone, timedelta
from typing import Optional, Tuple, List
from sqlalchemy.orm import Session
from sqlalchemy import or_
from app.models.event import Event
from app.models.area import MonitoredArea
from app.schemas.event import EventCreate, EventResponse, EventListResponse


def get_events(
    db: Session,
    area_id: Optional[str] = None,
    category: Optional[str] = None,
    severity: Optional[str] = None,
    review_status: Optional[str] = None,
    search: Optional[str] = None,
    page: int = 1,
    page_size: int = 10,
) -> EventListResponse:
    """Retrieve paginated events with comprehensive filtering."""
    query = db.query(Event)

    if area_id:
        query = query.filter(Event.area_id == area_id)
    if category and category.lower() != "all":
        query = query.filter(Event.category.ilike(category))
    if severity and severity.lower() != "all":
        query = query.filter(Event.severity.ilike(severity))
    if review_status and review_status.lower() != "all":
        query = query.filter(Event.review_status.ilike(review_status))
    if search:
        search_filter = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Event.description.ilike(search_filter),
                Event.id.ilike(search_filter),
                Event.source.ilike(search_filter),
            )
        )

    total = query.count()
    pages = (total + page_size - 1) // page_size if total > 0 else 1

    events = (
        query.order_by(Event.timestamp.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    area_map = dict(db.query(MonitoredArea.id, MonitoredArea.name).all())

    items = [
        EventResponse(
            id=e.id,
            category=e.category,
            description=e.description,
            area_id=e.area_id,
            area_name=area_map.get(e.area_id) if e.area_id else None,
            source=e.source,
            timestamp=e.timestamp,
            severity=e.severity,
            review_status=e.review_status,
            confidence=e.confidence,
            uncertainty=e.uncertainty,
            created_at=e.created_at,
        )
        for e in events
    ]

    return EventListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        pages=pages,
    )


def get_event_by_id(db: Session, event_id: str) -> Optional[Event]:
    """Retrieve a single event by ID."""
    return db.query(Event).filter(Event.id == event_id).first()


def create_event(db: Session, event_in: EventCreate) -> Event:
    """Record a new event."""
    event_id = event_in.id or f"EVT-{uuid.uuid4().hex[:8].upper()}"
    timestamp = event_in.timestamp or datetime.now(timezone.utc)
    event = Event(
        id=event_id,
        category=event_in.category,
        description=event_in.description,
        area_id=event_in.area_id,
        source=event_in.source,
        timestamp=timestamp,
        severity=event_in.severity,
        review_status=event_in.review_status,
        confidence=event_in.confidence,
        uncertainty=event_in.uncertainty,
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


def seed_default_events_if_empty(db: Session) -> None:
    """Initialize representative operational event logs if empty."""
    if db.query(Event).count() > 0:
        return

    now = datetime.now(timezone.utc)
    sample_events = [
        {
            "id": "EVT-20261024-001",
            "category": "Security",
            "description": "After-hours perimeter access sensor state transition logged at loading dock exterior gate.",
            "area_id": "AREA-04",
            "source": "System Audit Trail",
            "severity": "High",
            "review_status": "New",
            "timestamp": now - timedelta(minutes=45),
        },
        {
            "id": "EVT-20261024-002",
            "category": "Security",
            "description": "Restricted equipment vault keypad tamper switch check routine completed.",
            "area_id": "AREA-03",
            "source": "System Audit Trail",
            "severity": "Medium",
            "review_status": "Under Review",
            "timestamp": now - timedelta(hours=2),
        },
        {
            "id": "EVT-20261024-003",
            "category": "Access",
            "description": "Main entrance badge reader daily synchronization executed successfully.",
            "area_id": "AREA-01",
            "source": "Manual Operator Entry",
            "severity": "Low",
            "review_status": "Normal",
            "timestamp": now - timedelta(hours=4),
        },
        {
            "id": "EVT-20261024-004",
            "category": "System",
            "description": "Haven backend service started in local-first development mode. Database initialized.",
            "area_id": None,
            "source": "System Audit Trail",
            "severity": "Low",
            "review_status": "Normal",
            "timestamp": now - timedelta(hours=6),
        },
    ]

    for item in sample_events:
        event = Event(
            id=item["id"],
            category=item["category"],
            description=item["description"],
            area_id=item["area_id"],
            source=item["source"],
            timestamp=item["timestamp"],
            severity=item["severity"],
            review_status=item["review_status"],
        )
        db.add(event)
    db.commit()
