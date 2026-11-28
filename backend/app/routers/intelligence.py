"""REST API endpoints for Phase 6 Event Intelligence & Advanced Analytics."""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.intelligence import IntelligenceOverviewResponse
from app.services.event_intelligence_service import compute_intelligence_overview

router = APIRouter(prefix="/api/intelligence", tags=["Event Intelligence & Advanced Analytics"])


@router.get("/overview", response_model=IntelligenceOverviewResponse)
def get_intelligence_overview(
    episode_gap_seconds: int = Query(default=120, ge=10, le=3600),
    z_threshold: float = Query(default=2.0, ge=1.0, le=5.0),
    db: Session = Depends(get_db),
):
    """Return activity episodes, correlated alerts, multi-sensor agreement, anomalies, and reports."""
    return compute_intelligence_overview(
        db=db,
        episode_gap_seconds=episode_gap_seconds,
        z_threshold=z_threshold,
    )
