"""Routers package exports."""
from app.routers.health import router as health_router
from app.routers.areas import router as areas_router
from app.routers.sensors import router as sensors_router
from app.routers.events import router as events_router
from app.routers.alerts import router as alerts_router
from app.routers.dashboard import router as dashboard_router
from app.routers.processing import router as processing_router
from app.routers.dataset import router as dataset_router
from app.routers.analytics import router as analytics_router
from app.routers.intelligence import router as intelligence_router
from app.routers.live import router as live_router

__all__ = [
    "health_router",
    "areas_router",
    "sensors_router",
    "events_router",
    "alerts_router",
    "dashboard_router",
    "processing_router",
    "dataset_router",
    "analytics_router",
    "intelligence_router",
    "live_router",
]
