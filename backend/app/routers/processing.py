"""Event Processing and AI Analysis router endpoints."""
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.database import get_db
from app.models.analysis import EventAnalysis
from app.models.area import MonitoredArea
from app.models.event import Event
from app.schemas.analysis import (
    EventEvaluationRequest,
    EventAnalysisResponse,
    AnalysisReviewUpdate,
    AnalysisListResponse,
    ProcessingStatusResponse,
)
from app.processing import processing_engine

router = APIRouter(prefix="/api/processing", tags=["Event Processing & AI"])


def _to_response(analysis: EventAnalysis, area_name: Optional[str] = None) -> EventAnalysisResponse:
    """Helper to convert model to response schema with area_name."""
    return EventAnalysisResponse(
        id=analysis.id,
        event_id=analysis.event_id,
        area_id=analysis.area_id,
        area_name=area_name,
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


@router.get("/status", response_model=ProcessingStatusResponse)
def get_processing_status(db: Session = Depends(get_db)):
    """Retrieve operational and data-quality status of the event processing engine."""
    return processing_engine.get_status(db)


@router.post("/evaluate/{event_id}", response_model=EventAnalysisResponse, status_code=status.HTTP_200_OK)
async def evaluate_existing_event(
    event_id: str,
    use_ai: bool = Query(False, description="Request optional AI-assisted interpretation"),
    db: Session = Depends(get_db),
):
    """Evaluate an existing recorded event using the rule engine and optional AI."""
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Event '{event_id}' not found.",
        )

    try:
        analysis = await processing_engine.evaluate_event(
            db=db,
            event_id=event_id,
            use_ai=use_ai,
            persist=True,
        )
        area = db.query(MonitoredArea).filter(MonitoredArea.id == analysis.area_id).first() if analysis.area_id else None
        return _to_response(analysis, area.name if area else None)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error processing event: {str(exc)}",
        )


@router.post("/evaluate", response_model=EventAnalysisResponse, status_code=status.HTTP_200_OK)
async def evaluate_event_payload(
    request: EventEvaluationRequest,
    db: Session = Depends(get_db),
):
    """Evaluate a candidate or transient event payload against rules and optional AI."""
    if request.event_id:
        existing = db.query(Event).filter(Event.id == request.event_id).first()
        if existing:
            # If event exists and request has no override description, evaluate existing
            analysis = await processing_engine.evaluate_event(
                db=db,
                event_id=request.event_id,
                use_ai=request.use_ai,
                persist=request.persist,
                measurements=request.measurements,
            )
            area = db.query(MonitoredArea).filter(MonitoredArea.id == analysis.area_id).first() if analysis.area_id else None
            return _to_response(analysis, area.name if area else None)

    analysis = await processing_engine.evaluate_transient(
        db=db,
        request=request,
        persist=request.persist,
    )
    area = db.query(MonitoredArea).filter(MonitoredArea.id == analysis.area_id).first() if analysis.area_id else None
    return _to_response(analysis, area.name if area else None)


@router.get("/analyses", response_model=AnalysisListResponse)
def list_analyses(
    classification: Optional[str] = Query(None, description="Filter by classification label"),
    human_review_required: Optional[bool] = Query(None, description="Filter by review requirement"),
    data_quality_status: Optional[str] = Query(None, description="Filter by telemetry quality status"),
    area_id: Optional[str] = Query(None, description="Filter by monitored area ID"),
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(10, ge=1, le=100, description="Items per page"),
    db: Session = Depends(get_db),
):
    """Retrieve chronological history of event analyses and audit assessments."""
    query = db.query(EventAnalysis)

    if classification and classification.lower() != "all":
        query = query.filter(EventAnalysis.classification.ilike(classification))
    if human_review_required is not None:
        query = query.filter(EventAnalysis.human_review_required == human_review_required)
    if data_quality_status and data_quality_status.lower() != "all":
        query = query.filter(EventAnalysis.data_quality_status.ilike(data_quality_status))
    if area_id and area_id.lower() != "all":
        query = query.filter(EventAnalysis.area_id == area_id)

    total = query.count()
    pages = (total + page_size - 1) // page_size if total > 0 else 1

    records = (
        query.order_by(EventAnalysis.processed_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    area_map = dict(db.query(MonitoredArea.id, MonitoredArea.name).all())
    items = [_to_response(r, area_map.get(r.area_id)) for r in records]

    return AnalysisListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        pages=pages,
    )


@router.get("/analyses/{analysis_id}", response_model=EventAnalysisResponse)
def get_analysis_by_id(analysis_id: str, db: Session = Depends(get_db)):
    """Retrieve details for a single persisted analysis record."""
    analysis = db.query(EventAnalysis).filter(EventAnalysis.id == analysis_id).first()
    if not analysis:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Analysis '{analysis_id}' not found.",
        )
    area = db.query(MonitoredArea).filter(MonitoredArea.id == analysis.area_id).first() if analysis.area_id else None
    return _to_response(analysis, area.name if area else None)


@router.get("/events/{event_id}/analyses", response_model=List[EventAnalysisResponse])
def get_analyses_for_event(event_id: str, db: Session = Depends(get_db)):
    """Retrieve all analysis records generated for a specific event."""
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Event '{event_id}' not found.",
        )

    records = (
        db.query(EventAnalysis)
        .filter(EventAnalysis.event_id == event_id)
        .order_by(EventAnalysis.processed_at.desc())
        .all()
    )

    area_map = dict(db.query(MonitoredArea.id, MonitoredArea.name).all())
    return [_to_response(r, area_map.get(r.area_id)) for r in records]


@router.patch("/analyses/{analysis_id}/review", response_model=EventAnalysisResponse)
def review_analysis_record(
    analysis_id: str,
    update_in: AnalysisReviewUpdate,
    db: Session = Depends(get_db),
):
    """Update human review status and operator notes on an analysis record."""
    analysis = db.query(EventAnalysis).filter(EventAnalysis.id == analysis_id).first()
    if not analysis:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Analysis '{analysis_id}' not found.",
        )

    try:
        updated = processing_engine.review_analysis(
            db=db,
            analysis_id=analysis_id,
            status=update_in.status,
            notes=update_in.notes,
            reviewed_by=update_in.reviewed_by,
        )
        area = db.query(MonitoredArea).filter(MonitoredArea.id == updated.area_id).first() if updated.area_id else None
        return _to_response(updated, area.name if area else None)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to update analysis review: {str(exc)}",
        )
