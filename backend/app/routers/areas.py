"""Monitored Areas router endpoints."""
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.schemas.area import AreaCreate, AreaUpdate, AreaResponse
from app.services import area_service

router = APIRouter(prefix="/api/areas", tags=["Monitored Areas"])


@router.get("", response_model=List[AreaResponse])
def list_areas(active_only: bool = False, db: Session = Depends(get_db)):
    """Retrieve all configured monitored areas."""
    return area_service.get_areas(db, active_only=active_only)


@router.get("/{area_id}", response_model=AreaResponse)
def get_area(area_id: str, db: Session = Depends(get_db)):
    """Retrieve a single monitored area by its identifier."""
    area = area_service.get_area_by_id(db, area_id)
    if not area:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Monitored area '{area_id}' not found.",
        )
    return AreaResponse(
        id=area.id,
        name=area.name,
        description=area.description,
        type=area.type,
        is_active=area.is_active,
        is_restricted=area.is_restricted,
        security_policy=area.security_policy,
        sensors_count=len(area.sensors),
        created_at=area.created_at,
        updated_at=area.updated_at,
    )


@router.post("", response_model=AreaResponse, status_code=status.HTTP_201_CREATED)
def create_area(area_in: AreaCreate, db: Session = Depends(get_db)):
    """Register a new physical monitored area or zone."""
    if area_in.id:
        existing = area_service.get_area_by_id(db, area_in.id)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Monitored area with ID '{area_in.id}' already exists.",
            )
    area = area_service.create_area(db, area_in)
    return AreaResponse(
        id=area.id,
        name=area.name,
        description=area.description,
        type=area.type,
        is_active=area.is_active,
        is_restricted=area.is_restricted,
        security_policy=area.security_policy,
        sensors_count=0,
        created_at=area.created_at,
        updated_at=area.updated_at,
    )


@router.patch("/{area_id}", response_model=AreaResponse)
def update_area(area_id: str, area_in: AreaUpdate, db: Session = Depends(get_db)):
    """Update settings or policy for a monitored area."""
    area = area_service.get_area_by_id(db, area_id)
    if not area:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Monitored area '{area_id}' not found.",
        )
    updated = area_service.update_area(db, area, area_in)
    return AreaResponse(
        id=updated.id,
        name=updated.name,
        description=updated.description,
        type=updated.type,
        is_active=updated.is_active,
        is_restricted=updated.is_restricted,
        security_policy=updated.security_policy,
        sensors_count=len(updated.sensors),
        created_at=updated.created_at,
        updated_at=updated.updated_at,
    )


@router.delete("/{area_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_area(area_id: str, db: Session = Depends(get_db)):
    """Delete a monitored area record."""
    area = area_service.get_area_by_id(db, area_id)
    if not area:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Monitored area '{area_id}' not found.",
        )
    area_service.delete_area(db, area)
    return None
