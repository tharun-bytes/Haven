"""Service layer for Dashboard Summary aggregation."""
from sqlalchemy.orm import Session
from app.models.area import MonitoredArea
from app.models.sensor import Sensor
from app.models.alert import Alert
from app.models.event import Event
from app.schemas.dashboard import (
    DashboardSummaryResponse,
    SystemStatusInfo,
)
from app.schemas.event import EventResponse
from app.services.sensor_service import get_planned_hardware


def get_dashboard_summary(db: Session) -> DashboardSummaryResponse:
    """Calculate dashboard summary strictly from persistent database records."""
    areas_count = db.query(MonitoredArea).filter(MonitoredArea.is_active == True).count()
    registered_sensors_count = db.query(Sensor).count()

    # Strictly verified connected count - NEVER fabricated
    connected_sensors_count = (
        db.query(Sensor)
        .filter(Sensor.connection_status == "connected")
        .count()
    )

    unavailable_sensors_count = (
        db.query(Sensor)
        .filter(
            (Sensor.data_freshness == "data_unavailable")
            | (Sensor.connection_status != "connected")
        )
        .count()
    )

    open_alerts_count = (
        db.query(Alert)
        .filter(Alert.status.in_(["New", "Under Review"]))
        .count()
    )
    total_alerts_count = db.query(Alert).count()

    # Retrieve latest 5 events
    recent_events_raw = (
        db.query(Event)
        .order_by(Event.timestamp.desc())
        .limit(5)
        .all()
    )
    area_map = dict(db.query(MonitoredArea.id, MonitoredArea.name).all())

    recent_events = [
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
        for e in recent_events_raw
    ]

    # Honest system state representation
    if connected_sensors_count == 0:
        system_status = SystemStatusInfo(
            state="standby",
            label="Hardware Not Connected",
            desc="Sensor integration not configured. Connect compatible hardware in Phase 5.",
        )
    elif open_alerts_count > 0:
        system_status = SystemStatusInfo(
            state="alert",
            label="Action Required",
            desc=f"{open_alerts_count} active security alert(s) pending operator triage.",
        )
    else:
        system_status = SystemStatusInfo(
            state="nominal",
            label="Nominal",
            desc="All configured sensor nodes operational and verified.",
        )

    return DashboardSummaryResponse(
        configured_areas_count=areas_count,
        registered_sensors_count=registered_sensors_count,
        connected_sensors_count=connected_sensors_count,
        sensors_unavailable_count=unavailable_sensors_count,
        open_alerts_count=open_alerts_count,
        total_alerts_count=total_alerts_count,
        recent_events=recent_events,
        system_status=system_status,
        planned_hardware=get_planned_hardware(),
    )
