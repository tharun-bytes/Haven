"""REST & WebSocket endpoints for Real-Time Hardware Ingestion and Live Streaming."""
from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.live import LivePacketBroadcast, LivePacketIn, LiveStreamStatusResponse
from app.services.live_stream_manager import live_manager

router = APIRouter(prefix="/api/live", tags=["Live Hardware Stream"])


@router.post("/ingest", response_model=LivePacketBroadcast)
async def ingest_live_packet(
    payload: LivePacketIn,
    db: Session = Depends(get_db),
):
    """Ingest a validated hardware telemetry packet, update sensors, and broadcast via WebSocket."""
    try:
        broadcast, _ = live_manager.ingest_packet(db, payload)
    except ValueError as exc:
        live_manager.record_error(payload.sensor_id, str(exc))
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc

    await live_manager.broadcast_json(broadcast.model_dump(mode="json"))
    return broadcast


@router.get("/status", response_model=LiveStreamStatusResponse)
def get_live_status(db: Session = Depends(get_db)):
    """Return real-time stream status, packet counts, and measurable sensor intelligence."""
    return live_manager.get_status(db)


@router.websocket("/ws")
async def live_telemetry_websocket(websocket: WebSocket):
    """WebSocket stream delivering real-time hardware telemetry to dashboard clients."""
    await live_manager.connect(websocket)
    try:
        while True:
            # Keep connection open and handle optional client pings
            msg = await websocket.receive_text()
            if msg == "ping":
                await websocket.send_json({"type": "pong"})
    except WebSocketDisconnect:
        live_manager.disconnect(websocket)
    except Exception:
        live_manager.disconnect(websocket)
