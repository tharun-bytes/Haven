"""REST API endpoints for Signal Analytics, Statistical Graphs, and Time-Windowed Timelines."""
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.analytics import SignalAnalyticsResponse
from app.services.analytics_service import compute_signal_analytics

router = APIRouter(prefix="/api/analytics", tags=["Signal Analytics"])


@router.get("/signals", response_model=SignalAnalyticsResponse)
@router.get("/timelines", response_model=SignalAnalyticsResponse)
def get_signal_analytics(
    area_id: Optional[str] = Query(default=None),
    limit: int = Query(default=200, ge=10, le=1000),
    window_size: int = Query(default=5, ge=2, le=30),
    gap_threshold_seconds: int = Query(default=180, ge=10, le=86400),
    db: Session = Depends(get_db),
):
    """Compute database-backed CSI, RSSI, MeanAmp, statistical filtering, and timeline aggregations."""
    return compute_signal_analytics(
        db=db,
        area_id=area_id,
        limit=limit,
        window_size=window_size,
        gap_threshold_seconds=gap_threshold_seconds,
    )
