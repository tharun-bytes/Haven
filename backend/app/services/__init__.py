"""Service layer package exports."""
from app.services.area_service import (
    get_areas,
    get_area_by_id,
    create_area,
    update_area,
    delete_area,
    seed_default_areas_if_empty,
)
from app.services.sensor_service import (
    get_sensors,
    get_sensor_by_id,
    register_sensor,
    update_sensor,
    get_planned_hardware,
)
from app.services.event_service import (
    get_events,
    get_event_by_id,
    create_event,
    seed_default_events_if_empty,
)
from app.services.alert_service import (
    get_alerts,
    get_alert_by_id,
    create_alert,
    update_alert,
    seed_default_alerts_if_empty,
)
from app.services.dashboard_service import get_dashboard_summary

__all__ = [
    "get_areas",
    "get_area_by_id",
    "create_area",
    "update_area",
    "delete_area",
    "seed_default_areas_if_empty",
    "get_sensors",
    "get_sensor_by_id",
    "register_sensor",
    "update_sensor",
    "get_planned_hardware",
    "get_events",
    "get_event_by_id",
    "create_event",
    "seed_default_events_if_empty",
    "get_alerts",
    "get_alert_by_id",
    "create_alert",
    "update_alert",
    "seed_default_alerts_if_empty",
    "get_dashboard_summary",
]
