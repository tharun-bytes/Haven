"""Service layer for Monitored Area management."""
import uuid
from typing import List, Optional
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.models.area import MonitoredArea
from app.models.sensor import Sensor
from app.schemas.area import AreaCreate, AreaUpdate, AreaResponse


def get_areas(db: Session, active_only: bool = False) -> List[AreaResponse]:
    """Retrieve all monitored areas with current sensor counts."""
    query = db.query(MonitoredArea)
    if active_only:
        query = query.filter(MonitoredArea.is_active == True)
    areas = query.order_by(MonitoredArea.id.asc()).all()

    # Calculate sensors_count per area
    counts = dict(
        db.query(Sensor.area_id, func.count(Sensor.id))
        .filter(Sensor.area_id != None)
        .group_by(Sensor.area_id)
        .all()
    )

    result = []
    for a in areas:
        resp = AreaResponse(
            id=a.id,
            name=a.name,
            description=a.description,
            type=a.type,
            is_active=a.is_active,
            is_restricted=a.is_restricted,
            security_policy=a.security_policy,
            sensors_count=counts.get(a.id, 0),
            created_at=a.created_at,
            updated_at=a.updated_at,
        )
        result.append(resp)
    return result


def get_area_by_id(db: Session, area_id: str) -> Optional[MonitoredArea]:
    """Retrieve a single monitored area by ID."""
    return db.query(MonitoredArea).filter(MonitoredArea.id == area_id).first()


def create_area(db: Session, area_in: AreaCreate) -> MonitoredArea:
    """Create a new monitored area."""
    area_id = area_in.id or f"AREA-{uuid.uuid4().hex[:6].upper()}"
    area = MonitoredArea(
        id=area_id,
        name=area_in.name,
        description=area_in.description,
        type=area_in.type,
        is_active=area_in.is_active,
        is_restricted=area_in.is_restricted,
        security_policy=area_in.security_policy,
    )
    db.add(area)
    db.commit()
    db.refresh(area)
    return area


def update_area(db: Session, area: MonitoredArea, area_in: AreaUpdate) -> MonitoredArea:
    """Update an existing monitored area."""
    update_data = area_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(area, field, value)
    db.commit()
    db.refresh(area)
    return area


def delete_area(db: Session, area: MonitoredArea) -> None:
    """Delete a monitored area."""
    db.delete(area)
    db.commit()


def seed_default_areas_if_empty(db: Session) -> None:
    """Initialize standard configurable monitored areas if none exist."""
    if db.query(MonitoredArea).count() > 0:
        return

    default_areas = [
        {
            "id": "AREA-01",
            "name": "Main Entrance & Reception",
            "description": "Primary ingress point with turnstiles and visitor check-in.",
            "type": "Access Point",
            "is_restricted": False,
            "security_policy": "Standard Access (06:00 - 22:00)",
        },
        {
            "id": "AREA-02",
            "name": "Zone B — West Corridor",
            "description": "Central connector between public entrance and interior suites.",
            "type": "Circulation & Hallway",
            "is_restricted": False,
            "security_policy": "Continuous Monitoring Policy",
        },
        {
            "id": "AREA-03",
            "name": "Server & Equipment Vault",
            "description": "High-security zone housing core network infrastructure and power distribution.",
            "type": "Restricted Facility",
            "is_restricted": True,
            "security_policy": "Strict Access (Authorized Personnel Only)",
        },
        {
            "id": "AREA-04",
            "name": "Zone D — Loading & Service Bay",
            "description": "Exterior service door and logistics staging bay.",
            "type": "Perimeter Access",
            "is_restricted": True,
            "security_policy": "Restricted Night Hours (18:00 - 06:00)",
        },
        {
            "id": "AREA-05",
            "name": "Room 102 — Primary Workspace",
            "description": "Multi-station workspace and collaboration area.",
            "type": "Occupied Room / Suite",
            "is_restricted": False,
            "security_policy": "Standard Business Hours Policy",
        },
    ]

    for item in default_areas:
        area = MonitoredArea(
            id=item["id"],
            name=item["name"],
            description=item["description"],
            type=item["type"],
            is_active=True,
            is_restricted=item["is_restricted"],
            security_policy=item["security_policy"],
        )
        db.add(area)
    db.commit()
