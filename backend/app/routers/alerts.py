"""Alerts and Incidents router endpoints."""
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.schemas.alert import AlertCreate, AlertUpdate, AlertResponse, AlertListResponse
from app.services import alert_service, area_service

router = APIRouter(prefix="/api/alerts", tags=["Alerts & Incidents"])


@router.get("", response_model=AlertListResponse)
def list_alerts(
    status: Optional[str] = Query(None, description="Filter by status (New, Under Review, Resolved, All)"),
    severity: Optional[str] = Query(None, description="Filter by severity level"),
    area_id: Optional[str] = Query(None, description="Filter by monitored area ID"),
    search: Optional[str] = Query(None, description="Free text search in title, description, or ID"),
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(10, ge=1, le=100, description="Items per page"),
    db: Session = Depends(get_db),
):
    """Retrieve filtered alerts and actionable incidents."""
    return alert_service.get_alerts(
        db,
        status=status,
        severity=severity,
        area_id=area_id,
        search=search,
        page=page,
        page_size=page_size,
    )


@router.get("/{alert_id}", response_model=AlertResponse)
def get_alert(alert_id: str, db: Session = Depends(get_db)):
    """Retrieve details for a single alert."""
    alert = alert_service.get_alert_by_id(db, alert_id)
    if not alert:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Alert '{alert_id}' not found.",
        )
    area = area_service.get_area_by_id(db, alert.area_id) if alert.area_id else None
    return AlertResponse(
        id=alert.id,
        event_id=alert.event_id,
        title=alert.title,
        description=alert.description,
        severity=alert.severity,
        status=alert.status,
        area_id=alert.area_id,
        area_name=area.name if area else None,
        assigned_to=alert.assigned_to,
        evidence=alert.evidence,
        resolution_notes=alert.resolution_notes,
        created_at=alert.created_at,
        updated_at=alert.updated_at,
    )


@router.post("", response_model=AlertResponse, status_code=status.HTTP_201_CREATED)
def create_alert(alert_in: AlertCreate, db: Session = Depends(get_db)):
    """Create a new actionable alert."""
    if alert_in.id:
        existing = alert_service.get_alert_by_id(db, alert_in.id)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Alert '{alert_in.id}' already exists.",
            )

    if alert_in.area_id:
        area = area_service.get_area_by_id(db, alert_in.area_id)
        if not area:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Associated monitored area '{alert_in.area_id}' does not exist.",
            )

    alert = alert_service.create_alert(db, alert_in)
    area = area_service.get_area_by_id(db, alert.area_id) if alert.area_id else None
    return AlertResponse(
        id=alert.id,
        event_id=alert.event_id,
        title=alert.title,
        description=alert.description,
        severity=alert.severity,
        status=alert.status,
        area_id=alert.area_id,
        area_name=area.name if area else None,
        assigned_to=alert.assigned_to,
        evidence=alert.evidence,
        resolution_notes=alert.resolution_notes,
        created_at=alert.created_at,
        updated_at=alert.updated_at,
    )


@router.patch("/{alert_id}", response_model=AlertResponse)
def update_alert(alert_id: str, alert_in: AlertUpdate, db: Session = Depends(get_db)):
    """Update triage review status, assigned personnel, or resolution notes."""
    alert = alert_service.get_alert_by_id(db, alert_id)
    if not alert:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Alert '{alert_id}' not found.",
        )
    updated = alert_service.update_alert(db, alert, alert_in)
    area = area_service.get_area_by_id(db, updated.area_id) if updated.area_id else None
    return AlertResponse(
        id=updated.id,
        event_id=updated.event_id,
        title=updated.title,
        description=updated.description,
        severity=updated.severity,
        status=updated.status,
        area_id=updated.area_id,
        area_name=area.name if area else None,
        assigned_to=updated.assigned_to,
        evidence=updated.evidence,
        resolution_notes=updated.resolution_notes,
        created_at=updated.created_at,
        updated_at=updated.updated_at,
    )
