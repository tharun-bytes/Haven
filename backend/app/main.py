"""Haven — General-Purpose Security & Monitoring Platform Backend Entry Point."""
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from app.config import settings
from app.database import engine, Base, SessionLocal
from app.routers import (
    health_router,
    areas_router,
    sensors_router,
    events_router,
    alerts_router,
    dashboard_router,
    processing_router,
    dataset_router,
    analytics_router,
    intelligence_router,
    live_router,
)
from app.services import (
    seed_default_areas_if_empty,
    seed_default_events_if_empty,
)

# Setup logging
logging.basicConfig(
    level=logging.INFO if not settings.haven_debug else logging.DEBUG,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger("haven")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifecycle manager for startup and shutdown procedures."""
    logger.info("Initializing Haven database schema...")
    Base.metadata.create_all(bind=engine)

    # Initialize default configuration records if database is fresh
    db = SessionLocal()
    try:
        seed_default_areas_if_empty(db)
        seed_default_events_if_empty(db)
        # Note: Sensors table is strictly left empty, and demo fall alerts are not seeded.
        logger.info("Database initialization completed successfully.")
    except Exception as exc:
        logger.error(f"Error initializing database contents: {exc}")
    finally:
        db.close()

    yield

    logger.info("Shutting down Haven backend service.")


app = FastAPI(
    title="HAVEN — General-Purpose Security & Monitoring API",
    description=(
        "Local-first REST API for monitored area management, honest sensor fleet status, "
        "security event auditing, and actionable incident triage."
    ),
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# Configure CORS
origins = settings.haven_cors_origins
if isinstance(origins, str):
    origins = [origins]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount API Routers
app.include_router(health_router)
app.include_router(areas_router)
app.include_router(sensors_router)
app.include_router(events_router)
app.include_router(alerts_router)
app.include_router(dashboard_router)
app.include_router(processing_router)
app.include_router(dataset_router)
app.include_router(analytics_router)
app.include_router(intelligence_router)
app.include_router(live_router)


@app.get("/", tags=["Root"])
def root_index():
    """Root metadata endpoint with documentation links."""
    return {
        "platform": "Haven — General-Purpose Security & Monitoring Platform",
        "version": "1.0.0",
        "status": "operational",
        "documentation": "/docs",
        "health_endpoint": "/api/health",
        "dashboard_summary": "/api/dashboard/summary",
    }


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """Catch unhandled exceptions and format as consistent JSON response."""
    logger.error(f"Unhandled exception at {request.method} {request.url}: {exc}", exc_info=True)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "error": "Internal Server Error",
            "message": str(exc) if settings.haven_debug else "An unexpected error occurred.",
            "path": str(request.url),
        },
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "app.main:app",
        host=settings.haven_host,
        port=settings.haven_port,
        reload=settings.haven_debug,
    )
