from fastapi import APIRouter, WebSocket, WebSocketDisconnect, HTTPException
from typing import List, Optional
from datetime import datetime
import uuid

from ..models.schemas import (
    DeviceStatusOut, ActivityRecord, IncidentRecord, IncidentUpdateIn,
    IncidentCreateIn, SimulatorConfigIn, VoiceCheckResponse, DailySummaryOut
)
from ..core.csi_processor import csi_processor
from ..core.database import (
    get_recent_activities, get_all_incidents, update_incident, insert_incident
)
from ..core.routine_analyzer import routine_analyzer
from ..core.summary_generator import summary_generator
from ..ml.classifier import classifier
from ..services.voice_check_service import voice_check_service
from backend.simulator.csi_simulator import simulator
from ..transport.websocket_manager import ws_manager

router = APIRouter()

@router.get("/health")
def get_health():
    return {
        "status": "healthy",
        "service": "Heaven CSI Intelligence Backend",
        "timestamp": datetime.utcnow().isoformat()
    }

@router.get("/device/status", response_model=DeviceStatusOut)
def get_device_status():
    status = csi_processor.get_status()
    return status

@router.get("/monitoring/latest")
def get_latest_monitoring():
    return {
        "device": csi_processor.get_status(),
        "inference": csi_processor.latest_inference,
        "recent_amplitudes": csi_processor.window_buffer[-1] if csi_processor.window_buffer else []
    }

@router.get("/activities", response_model=List[ActivityRecord])
def get_activities(limit: int = 50):
    records = get_recent_activities(limit=limit)
    return records

@router.get("/incidents", response_model=List[IncidentRecord])
def get_incidents():
    incidents = get_all_incidents()
    return incidents

@router.post("/incidents")
def create_incident(payload: IncidentCreateIn):
    inc_id = f"inc_{uuid.uuid4().hex[:8]}"
    incident = {
        "id": inc_id,
        "category": payload.category,
        "status": "suspected",
        "evidence_summary": payload.evidence_summary,
        "source": payload.source,
        "room_id": payload.room_id,
        "confidence": payload.confidence,
        "created_at": datetime.utcnow().isoformat(),
        "watch_window_seconds": 60,
        "notification_status": "queued"
    }
    insert_incident(incident)
    return {"success": True, "incident": incident}

@router.patch("/incidents/{incident_id}")
def update_incident_status(incident_id: str, payload: IncidentUpdateIn):
    updates = {"status": payload.status}
    if payload.notes:
        updates["notes"] = payload.notes
    if payload.status == "acknowledged":
        updates["acknowledged_at"] = datetime.utcnow().isoformat()
    elif payload.status in ["resolved", "dismissed"]:
        updates["resolved_at"] = datetime.utcnow().isoformat()

    updated = update_incident(incident_id, updates)
    if not updated:
        raise HTTPException(status_code=404, detail="Incident not found")
    return {"success": True, "incident": updated}

@router.get("/routines")
def get_routines():
    return routine_analyzer.analyze_routine()

@router.get("/summaries", response_model=DailySummaryOut)
def get_daily_summary():
    return summary_generator.generate_daily_summary()

@router.post("/summaries/generate", response_model=DailySummaryOut)
def trigger_summary_generation():
    return summary_generator.generate_daily_summary()

@router.post("/simulator/start")
def start_simulator(config: SimulatorConfigIn):
    simulator.set_scenario(config.scenario, config.fps, config.noise)
    simulator.is_running = True
    return {"success": True, "scenario": config.scenario, "fps": config.fps}

@router.post("/simulator/stop")
def stop_simulator():
    simulator.is_running = False
    return {"success": True, "message": "Simulator stopped"}

@router.post("/voice-check", response_model=VoiceCheckResponse)
def trigger_voice_check():
    return voice_check_service.trigger_check()

@router.get("/evaluation")
def get_evaluation_metrics():
    return classifier.metrics

@router.websocket("/ws/monitoring")
async def websocket_endpoint(websocket: WebSocket):
    await ws_manager.connect(websocket)
    try:
        while True:
            # Keep socket open and receive any client messages (ping)
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
