"""Activity and Security Events router endpoints."""
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.analysis import EventAnalysis
from app.schemas.event import EventCreate, EventResponse, EventListResponse
from app.schemas.analysis import EventAnalysisResponse
from app.services import event_service, area_service

router = APIRouter(prefix="/api/events", tags=["Events"])


@router.get("", response_model=EventListResponse)
def list_events(
    area_id: Optional[str] = Query(None, description="Filter by monitored area ID"),
    category: Optional[str] = Query(None, description="Filter by event category"),
    severity: Optional[str] = Query(None, description="Filter by severity level"),
    review_status: Optional[str] = Query(None, description="Filter by review status"),
    search: Optional[str] = Query(None, description="Free text search in description, ID, or source"),
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(10, ge=1, le=100, description="Items per page"),
    db: Session = Depends(get_db),
):
    """Retrieve chronological event history and audit trails."""
    return event_service.get_events(
        db,
        area_id=area_id,
        category=category,
        severity=severity,
        review_status=review_status,
        search=search,
        page=page,
        page_size=page_size,
    )


@router.get("/{event_id}", response_model=EventResponse)
def get_event(event_id: str, db: Session = Depends(get_db)):
    """Retrieve details for a single recorded event."""
    event = event_service.get_event_by_id(db, event_id)
    if not event:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Event '{event_id}' not found.",
        )
    area = area_service.get_area_by_id(db, event.area_id) if event.area_id else None
    return EventResponse(
        id=event.id,
        category=event.category,
        description=event.description,
        area_id=event.area_id,
        area_name=area.name if area else None,
        source=event.source,
        timestamp=event.timestamp,
        severity=event.severity,
        review_status=event.review_status,
        confidence=event.confidence,
        uncertainty=event.uncertainty,
        created_at=event.created_at,
    )


@router.get("/{event_id}/analysis", response_model=EventAnalysisResponse)
def get_event_latest_analysis(event_id: str, db: Session = Depends(get_db)):
    """Retrieve the most recent analysis record for an event."""
    event = event_service.get_event_by_id(db, event_id)
    if not event:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Event '{event_id}' not found.",
        )

    analysis = (
        db.query(EventAnalysis)
        .filter(EventAnalysis.event_id == event_id)
        .order_by(EventAnalysis.processed_at.desc())
        .first()
    )
    if not analysis:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No analysis has been performed for event '{event_id}'.",
        )

    area = area_service.get_area_by_id(db, analysis.area_id) if analysis.area_id else None
    return EventAnalysisResponse(
        id=analysis.id,
        event_id=analysis.event_id,
        area_id=analysis.area_id,
        area_name=area.name if area else None,
        classification=analysis.classification,
        confidence=analysis.confidence,
        data_quality_status=analysis.data_quality_status,
        evidence=analysis.evidence,
        reasoning=analysis.reasoning,
        limitations=analysis.limitations,
        rule_id=analysis.rule_id,
        rule_name=analysis.rule_name,
        ai_assisted=analysis.ai_assisted,
        ai_provider=analysis.ai_provider,
        ai_summary=analysis.ai_summary,
        ai_interpretation=analysis.ai_interpretation,
        human_review_required=analysis.human_review_required,
        human_review_status=analysis.human_review_status,
        human_review_notes=analysis.human_review_notes,
        recommended_action=analysis.recommended_action,
        recommended_alert=analysis.recommended_alert,
        alert_id=analysis.alert_id,
        processed_at=analysis.processed_at,
        created_at=analysis.created_at,
    )


@router.post("", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
def create_event(event_in: EventCreate, db: Session = Depends(get_db)):
    """Record an operational or security event."""
    if event_in.id:
        existing = event_service.get_event_by_id(db, event_in.id)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Event '{event_in.id}' already exists.",
            )

    if event_in.area_id:
        area = area_service.get_area_by_id(db, event_in.area_id)
        if not area:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Associated monitored area '{event_in.area_id}' does not exist.",
            )

    event = event_service.create_event(db, event_in)
    area = area_service.get_area_by_id(db, event.area_id) if event.area_id else None
    return EventResponse(
        id=event.id,
        category=event.category,
        description=event.description,
        area_id=event.area_id,
        area_name=area.name if area else None,
        source=event.source,
        timestamp=event.timestamp,
        severity=event.severity,
        review_status=event.review_status,
        confidence=event.confidence,
        uncertainty=event.uncertainty,
        created_at=event.created_at,
    )
