"""Sensor Registry router endpoints."""
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.schemas.sensor import SensorCreate, SensorUpdate, SensorResponse
from app.schemas.dashboard import PlannedHardwareItem
from app.services import sensor_service, area_service

router = APIRouter(prefix="/api/sensors", tags=["Sensors"])


@router.get("", response_model=List[SensorResponse])
def list_sensors(
    area_id: Optional[str] = None,
    sensor_type: Optional[str] = None,
    connection_status: Optional[str] = None,
    db: Session = Depends(get_db),
):
    """Retrieve registered physical sensors. Returns empty list when no hardware is registered."""
    return sensor_service.get_sensors(
        db,
        area_id=area_id,
        sensor_type=sensor_type,
        connection_status=connection_status,
    )


@router.get("/planned", response_model=List[PlannedHardwareItem])
def list_planned_hardware():
    """Retrieve intended hardware sensing architecture specifications."""
    return sensor_service.get_planned_hardware()


@router.get("/{sensor_id}", response_model=SensorResponse)
def get_sensor(sensor_id: str, db: Session = Depends(get_db)):
    """Retrieve details for a single registered sensor."""
    sensor = sensor_service.get_sensor_by_id(db, sensor_id)
    if not sensor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Sensor '{sensor_id}' not found in registry.",
        )
    area = area_service.get_area_by_id(db, sensor.area_id) if sensor.area_id else None
    return SensorResponse(
        id=sensor.id,
        name=sensor.name,
        sensor_type=sensor.sensor_type,
        area_id=sensor.area_id,
        area_name=area.name if area else None,
        registration_status=sensor.registration_status,
        connection_status=sensor.connection_status,
        data_freshness=sensor.data_freshness,
        last_communication_at=sensor.last_communication_at,
        last_data_received_at=sensor.last_data_received_at,
        device_metadata=sensor.device_metadata,
        created_at=sensor.created_at,
        updated_at=sensor.updated_at,
    )


@router.post("", response_model=SensorResponse, status_code=status.HTTP_201_CREATED)
def register_sensor(sensor_in: SensorCreate, db: Session = Depends(get_db)):
    """Register a new sensor in the registry."""
    if sensor_in.id:
        existing = sensor_service.get_sensor_by_id(db, sensor_in.id)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Sensor '{sensor_in.id}' is already registered.",
            )

    if sensor_in.area_id:
        area = area_service.get_area_by_id(db, sensor_in.area_id)
        if not area:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Associated monitored area '{sensor_in.area_id}' does not exist.",
            )

    sensor = sensor_service.register_sensor(db, sensor_in)
    area = area_service.get_area_by_id(db, sensor.area_id) if sensor.area_id else None
    return SensorResponse(
        id=sensor.id,
        name=sensor.name,
        sensor_type=sensor.sensor_type,
        area_id=sensor.area_id,
        area_name=area.name if area else None,
        registration_status=sensor.registration_status,
        connection_status=sensor.connection_status,
        data_freshness=sensor.data_freshness,
        last_communication_at=sensor.last_communication_at,
        last_data_received_at=sensor.last_data_received_at,
        device_metadata=sensor.device_metadata,
        created_at=sensor.created_at,
        updated_at=sensor.updated_at,
    )


@router.patch("/{sensor_id}", response_model=SensorResponse)
def update_sensor(sensor_id: str, sensor_in: SensorUpdate, db: Session = Depends(get_db)):
    """Update sensor metadata or lifecycle status."""
    sensor = sensor_service.get_sensor_by_id(db, sensor_id)
    if not sensor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Sensor '{sensor_id}' not found in registry.",
        )

    if sensor_in.area_id:
        area = area_service.get_area_by_id(db, sensor_in.area_id)
        if not area:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Associated monitored area '{sensor_in.area_id}' does not exist.",
            )

    updated = sensor_service.update_sensor(db, sensor, sensor_in)
    area = area_service.get_area_by_id(db, updated.area_id) if updated.area_id else None
    return SensorResponse(
        id=updated.id,
        name=updated.name,
        sensor_type=updated.sensor_type,
        area_id=updated.area_id,
        area_name=area.name if area else None,
        registration_status=updated.registration_status,
        connection_status=updated.connection_status,
        data_freshness=updated.data_freshness,
        last_communication_at=updated.last_communication_at,
        last_data_received_at=updated.last_data_received_at,
        device_metadata=updated.device_metadata,
        created_at=updated.created_at,
        updated_at=updated.updated_at,
    )
