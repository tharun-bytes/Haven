"""Health status endpoint."""
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import text
from app.database import get_db
from app.schemas.dashboard import HealthResponse

router = APIRouter(prefix="/api/health", tags=["Health"])


@router.get("", response_model=HealthResponse)
def get_health(db: Session = Depends(get_db)):
    """Check backend operational health and database connectivity."""
    db_status = "disconnected"
    try:
        db.execute(text("SELECT 1"))
        db_status = "connected"
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail=f"Database connectivity check failed: {str(exc)}",
        )

    return HealthResponse(
        status="ok",
        database=db_status,
        timestamp=datetime.now(timezone.utc),
        version="1.0.0",
    )
