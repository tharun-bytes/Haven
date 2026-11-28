"""Service layer for Alert and Incident triage."""
import uuid
from datetime import datetime, timezone, timedelta
from typing import Optional, List
from sqlalchemy.orm import Session
from sqlalchemy import or_
from app.models.alert import Alert
from app.models.area import MonitoredArea
from app.schemas.alert import AlertCreate, AlertUpdate, AlertResponse, AlertListResponse


def get_alerts(
    db: Session,
    status: Optional[str] = None,
    severity: Optional[str] = None,
    area_id: Optional[str] = None,
    search: Optional[str] = None,
    page: int = 1,
    page_size: int = 10,
) -> AlertListResponse:
    """Retrieve paginated alerts with status and severity filters."""
    query = db.query(Alert)

    if status and status.lower() != "all":
        query = query.filter(Alert.status.ilike(status))
    if severity and severity.lower() != "all":
        query = query.filter(Alert.severity.ilike(severity))
    if area_id and area_id.lower() != "all":
        query = query.filter(Alert.area_id == area_id)
    if search:
        search_filter = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Alert.title.ilike(search_filter),
                Alert.description.ilike(search_filter),
                Alert.id.ilike(search_filter),
            )
        )

    total = query.count()
    pages = (total + page_size - 1) // page_size if total > 0 else 1

    alerts = (
        query.order_by(Alert.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    area_map = dict(db.query(MonitoredArea.id, MonitoredArea.name).all())

    items = [
        AlertResponse(
            id=a.id,
            event_id=a.event_id,
            title=a.title,
            description=a.description,
            severity=a.severity,
            status=a.status,
            area_id=a.area_id,
            area_name=area_map.get(a.area_id) if a.area_id else None,
            assigned_to=a.assigned_to,
            evidence=a.evidence,
            resolution_notes=a.resolution_notes,
            created_at=a.created_at,
            updated_at=a.updated_at,
        )
        for a in alerts
    ]

    return AlertListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        pages=pages,
    )


def get_alert_by_id(db: Session, alert_id: str) -> Optional[Alert]:
    """Retrieve a single alert by ID."""
    return db.query(Alert).filter(Alert.id == alert_id).first()


def create_alert(db: Session, alert_in: AlertCreate) -> Alert:
    """Create a new alert record."""
    alert_id = alert_in.id or f"ALT-{uuid.uuid4().hex[:6].upper()}"
    alert = Alert(
        id=alert_id,
        event_id=alert_in.event_id,
        title=alert_in.title,
        description=alert_in.description,
        severity=alert_in.severity,
        status=alert_in.status,
        area_id=alert_in.area_id,
        assigned_to=alert_in.assigned_to,
        evidence=alert_in.evidence,
        resolution_notes=alert_in.resolution_notes,
    )
    db.add(alert)
    db.commit()
    db.refresh(alert)
    return alert


def update_alert(db: Session, alert: Alert, alert_in: AlertUpdate) -> Alert:
    """Update alert triage status or resolution notes."""
    update_data = alert_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(alert, field, value)
    alert.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(alert)
    return alert


def seed_default_alerts_if_empty(db: Session) -> None:
    """Initialize representative actionable alerts for testing."""
    if db.query(Alert).count() > 0:
        return

    now = datetime.now(timezone.utc)
    sample_alerts = [
        {
            "id": "ALT-101",
            "event_id": "EVT-20261024-001",
            "title": "Perimeter Gate Unsecured Outside Operating Hours",
            "description": "Zone D loading bay exterior gate remained unlatched after 18:00 scheduled curfew.",
            "severity": "High",
            "status": "New",
            "area_id": "AREA-04",
            "assigned_to": "Duty Security Officer",
            "evidence": "Access control door contact reported open state at 18:05 without valid supervisor badge override.",
            "resolution_notes": None,
        },
        {
            "id": "ALT-102",
            "event_id": "EVT-20261024-002",
            "title": "Server Vault Keypad Routine Tamper Verification",
            "description": "Enclosure tamper switch reported momentary circuit break during weekly maintenance pass.",
            "severity": "Medium",
            "status": "Under Review",
            "area_id": "AREA-03",
            "assigned_to": "IT Infrastructure Lead",
            "evidence": "Microswitch resistance change logged during scheduled corridor audit.",
            "resolution_notes": "Facility engineer notified; physical inspection in progress.",
        },
    ]

    for item in sample_alerts:
        alert = Alert(
            id=item["id"],
            event_id=item["event_id"],
            title=item["title"],
            description=item["description"],
            severity=item["severity"],
            status=item["status"],
            area_id=item["area_id"],
            assigned_to=item["assigned_to"],
            evidence=item["evidence"],
            resolution_notes=item["resolution_notes"],
        )
        db.add(alert)
    db.commit()
