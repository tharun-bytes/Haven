"""Pydantic schemas for Real-Time Hardware Ingestion, WebSocket Streaming, and Sensor Intelligence."""
from datetime import datetime
from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class LivePacketIn(BaseModel):
    """Validated incoming hardware telemetry packet."""

    sensor_id: str = Field(default="SEN-CSI-01", min_length=1, max_length=50)
    area_id: Optional[str] = Field(default="AREA-01", max_length=50)
    timestamp: Optional[datetime] = None
    rssi: int = Field(..., ge=-110, le=0)
    mean_amp: float = Field(..., ge=0.0, le=500.0)
    csi_disturbance: float = Field(..., ge=0.0, le=500.0)
    pir: Optional[int] = Field(default=None, ge=0, le=1)
    radar: Optional[int] = Field(default=None, ge=0, le=1)
    spatial_std: Optional[float] = Field(default=None, ge=0.0, le=500.0)
    sequence: Optional[int] = Field(default=None, ge=0)
    motion_class: Optional[str] = None
    zone: Optional[str] = None
    pos_x: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    pos_y: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    source: str = Field(default="ESP32_CSI_LIVE_STREAM", max_length=120)
    serial_port: Optional[str] = Field(default=None, max_length=40)
    baud_rate: Optional[int] = Field(default=None, ge=1200, le=4000000)
    raw_packet: Optional[str] = Field(default=None, max_length=250)
    invalid_packet_count: Optional[int] = Field(default=None, ge=0)
    last_parse_error: Optional[str] = Field(default=None, max_length=250)


class LivePacketBroadcast(BaseModel):
    """Real-time packet payload broadcast over WebSocket to dashboard clients."""

    type: str = "telemetry"
    sensor_id: str
    area_id: Optional[str] = None
    timestamp: datetime
    label: str
    rssi: int
    mean_amp: float
    csi_disturbance: float
    pir: Optional[int] = None
    radar: Optional[int] = None
    spatial_std: Optional[float] = None
    sequence: Optional[int] = None
    motion_class: str
    zone: Optional[str] = None
    pos_x: Optional[float] = None
    pos_y: Optional[float] = None
    connection_status: str
    persisted_event_id: Optional[str] = None
    ingest_latency_ms: Optional[float] = None


class SensorStreamHealth(BaseModel):
    """Measurable real-time sensor intelligence metrics."""

    sensor_id: str
    sensor_role: Optional[str] = None
    connection_status: str
    freshness_status: str  # LIVE, STALE, DISCONNECTED, ERROR
    hardware_status_label: str = "SENSOR DISCONNECTED"  # SENSOR ONLINE, SENSOR STALE, SENSOR DISCONNECTED
    motion_status: str = "UNAVAILABLE"  # MOTION DETECTED, NO MOTION, UNAVAILABLE
    position_status: str = "POSITION DATA UNAVAILABLE"
    diagnostic_message: Optional[str] = None
    last_successful_reading: Optional[str] = None
    last_packet_at: Optional[datetime] = None
    last_heartbeat_at: Optional[datetime] = None
    packets_received: int = 0
    packet_rate_hz: Optional[float] = None
    missing_packets: Optional[int] = None
    packet_loss_pct: Optional[float] = None
    avg_latency_ms: Optional[float] = None
    rssi_current: Optional[int] = None
    rssi_std_dev: Optional[float] = None
    error_count: int = 0
    last_error: Optional[str] = None


class LiveStreamStatusResponse(BaseModel):
    """Overall live hardware stream status and per-sensor intelligence."""

    status: str  # LIVE, STALE, DISCONNECTED, ERROR
    position_status: str = "POSITION DATA UNAVAILABLE"
    serial_connected: bool = False
    serial_port: Optional[str] = None
    baud_rate: Optional[int] = None
    invalid_packet_count: int = 0
    active_ws_clients: int
    total_packets_received: int
    total_events_persisted: int
    last_packet_at: Optional[datetime] = None
    packet_rate_hz: Optional[float] = None
    sensors: Dict[str, SensorStreamHealth] = Field(default_factory=dict)
    recent_packets: List[dict] = Field(default_factory=list)
    recent_errors: List[str] = Field(default_factory=list)
