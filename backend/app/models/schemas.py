from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from datetime import datetime

class CsiPacketIn(BaseModel):
    device_id: str = "ESP32_HEAVEN_01"
    sequence: int = 0
    timestamp: float = Field(default_factory=lambda: datetime.utcnow().timestamp())
    rssi: int = -58
    channel: int = 6
    subcarriers_count: int = 52
    amplitudes: List[float] = []
    source: str = "simulated"  # 'esp32_csi' | 'simulated' | 'dataset_replay' | 'manual_test'

class DeviceStatusOut(BaseModel):
    device_id: str
    connected: bool
    source: str
    heartbeat_stale: bool
    last_heartbeat: Optional[str]
    reception_rate_fps: float
    mqtt_connected: bool
    signal_quality: str
    rssi: int
    channel: int
    subcarriers_count: int

class ActivityRecord(BaseModel):
    id: str
    timestamp: str
    activity: str
    confidence: float
    context: str = "Living Area"
    variance: float = 0.0
    source: str = "simulated"

class IncidentRecord(BaseModel):
    id: str
    category: str
    status: str  # 'suspected' | 'alerted' | 'acknowledged' | 'resolved' | 'dismissed'
    evidence_summary: str
    source: str
    room_id: str = "Living Area"
    confidence: float = 0.85
    created_at: str
    acknowledged_at: Optional[str] = None
    resolved_at: Optional[str] = None
    notes: Optional[str] = None
    watch_window_seconds: int = 60
    notification_status: str = "not_configured"  # 'not_configured' | 'queued' | 'sent' | 'delivered' | 'failed'

class IncidentUpdateIn(BaseModel):
    status: str
    notes: Optional[str] = None

class IncidentCreateIn(BaseModel):
    category: str = "fall_disturbance"
    evidence_summary: str = "Manual test incident injected."
    source: str = "manual_test"
    room_id: str = "Living Area"
    confidence: float = 0.95

class SimulatorConfigIn(BaseModel):
    scenario: str = "walking"
    fps: int = 50
    noise: float = 0.25
    seed: Optional[int] = 42

class VoiceCheckResponse(BaseModel):
    status: str  # 'NOT CONFIGURED' | 'SIMULATED' | 'PLAYBACK CONFIRMED'
    phrase: str
    timestamp: str
    detail: str

class DailySummaryOut(BaseModel):
    date: str
    summary: str
    hours_monitored: float
    active_hours: float
    stillness_hours: float
    incident_count: int
    provenance: str
    grounded_facts: List[str]
