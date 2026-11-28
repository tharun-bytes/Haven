"""Pydantic schemas for Dashboard Summary and Health endpoints."""
from datetime import datetime
from typing import List, Dict, Any
from pydantic import BaseModel, ConfigDict
from app.schemas.event import EventResponse


class PlannedHardwareItem(BaseModel):
    id: str
    name: str
    category: str
    hardware_tier: str
    status: str
    connection_state: str
    interface: str


class SystemStatusInfo(BaseModel):
    state: str  # 'standby' | 'nominal' | 'alert'
    label: str  # e.g. 'Hardware Not Connected'
    desc: str


class DashboardSummaryResponse(BaseModel):
    configured_areas_count: int
    registered_sensors_count: int
    connected_sensors_count: int
    sensors_unavailable_count: int
    open_alerts_count: int
    total_alerts_count: int
    recent_events: List[EventResponse]
    system_status: SystemStatusInfo
    planned_hardware: List[PlannedHardwareItem]

    model_config = ConfigDict(from_attributes=True)


class HealthResponse(BaseModel):
    status: str
    database: str
    timestamp: datetime
    version: str
