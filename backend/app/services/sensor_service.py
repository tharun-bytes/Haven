"""Service layer for Sensor Registry and Planned Hardware specifications."""
import uuid
from typing import List, Optional, Dict, Any
from sqlalchemy.orm import Session
from app.models.sensor import Sensor
from app.models.area import MonitoredArea
from app.schemas.sensor import SensorCreate, SensorUpdate, SensorResponse
from app.schemas.dashboard import PlannedHardwareItem

# Static Planned Hardware specification (Architectural design, not connected hardware)
PLANNED_HARDWARE: List[Dict[str, Any]] = [
    {
        "id": "PLAN-CSI",
        "name": "ESP32 Wi-Fi CSI Hub",
        "category": "Wi-Fi CSI Hub",
        "hardware_tier": "Primary Input",
        "status": "Not configured",
        "connection_state": "Disconnected",
        "interface": "Serial UART / USB / Wi-Fi UDP (Phase 5)",
    },
    {
        "id": "PLAN-PIR",
        "name": "Passive Infrared (PIR) Sensor",
        "category": "PIR Motion Sensor",
        "hardware_tier": "Supplementary Input",
        "status": "Not configured",
        "connection_state": "Disconnected",
        "interface": "GPIO Digital Interrupt (Phase 5)",
    },
    {
        "id": "PLAN-RADAR",
        "name": "mmWave Micro-Doppler Radar",
        "category": "mmWave Radar Module",
        "hardware_tier": "Supplementary Input",
        "status": "Not configured",
        "connection_state": "Disconnected",
        "interface": "UART / I2C (Phase 5)",
    },
]


def get_planned_hardware() -> List[PlannedHardwareItem]:
    """Return planned hardware specifications."""
    return [PlannedHardwareItem(**item) for item in PLANNED_HARDWARE]


def get_sensors(
    db: Session,
    area_id: Optional[str] = None,
    sensor_type: Optional[str] = None,
    connection_status: Optional[str] = None,
) -> List[SensorResponse]:
    """Retrieve registered sensors with optional filtering."""
    query = db.query(Sensor)
    if area_id:
        query = query.filter(Sensor.area_id == area_id)
    if sensor_type:
        query = query.filter(Sensor.sensor_type == sensor_type)
    if connection_status:
        query = query.filter(Sensor.connection_status == connection_status)

    sensors = query.order_by(Sensor.id.asc()).all()

    # Pre-fetch area names
    area_map = dict(db.query(MonitoredArea.id, MonitoredArea.name).all())

    return [
        SensorResponse(
            id=s.id,
            name=s.name,
            sensor_type=s.sensor_type,
            area_id=s.area_id,
            area_name=area_map.get(s.area_id) if s.area_id else None,
            registration_status=s.registration_status,
            connection_status=s.connection_status,
            data_freshness=s.data_freshness,
            last_communication_at=s.last_communication_at,
            last_data_received_at=s.last_data_received_at,
            device_metadata=s.device_metadata,
            created_at=s.created_at,
            updated_at=s.updated_at,
        )
        for s in sensors
    ]


def get_sensor_by_id(db: Session, sensor_id: str) -> Optional[Sensor]:
    """Retrieve a single sensor by ID."""
    return db.query(Sensor).filter(Sensor.id == sensor_id).first()


def register_sensor(db: Session, sensor_in: SensorCreate) -> Sensor:
    """Register a new sensor in the registry."""
    sensor_id = sensor_in.id or f"SEN-{uuid.uuid4().hex[:6].upper()}"
    sensor = Sensor(
        id=sensor_id,
        name=sensor_in.name,
        sensor_type=sensor_in.sensor_type,
        area_id=sensor_in.area_id,
        registration_status=sensor_in.registration_status,
        connection_status=sensor_in.connection_status,
        data_freshness=sensor_in.data_freshness,
        device_metadata=sensor_in.device_metadata,
    )
    db.add(sensor)
    db.commit()
    db.refresh(sensor)
    return sensor


def update_sensor(db: Session, sensor: Sensor, sensor_in: SensorUpdate) -> Sensor:
    """Update sensor metadata or lifecycle status."""
    update_data = sensor_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(sensor, field, value)
    db.commit()
    db.refresh(sensor)
    return sensor
