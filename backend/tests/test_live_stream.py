"""Tests for Phase 2-3 Live Hardware Ingestion, WebSocket Streaming, and Sensor Intelligence."""
from datetime import datetime, timezone
from app.models.event import Event
from app.models.sensor import Sensor
from app.services.live_stream_manager import live_manager


def test_live_ingest_status_and_websocket(client, db_session):
    """Verify POST /api/live/ingest validates packets, broadcasts via WS, and tracks metrics."""
    # Reset manager counters for deterministic test
    live_manager.total_packets = 0
    live_manager.total_persisted = 0
    live_manager.last_sequence_by_sensor.clear()
    live_manager.missing_packets_by_sensor.clear()
    live_manager.expected_packets_by_sensor.clear()
    live_manager.recent_dedup_keys.clear()
    live_manager.last_persist_ts = 0.0

    now_iso = datetime.now(timezone.utc).isoformat()
    created_event_ids = []

    try:
        with client.websocket_connect("/api/live/ws") as ws:
            res1 = client.post(
                "/api/live/ingest",
                json={
                    "sensor_id": "SEN-CSI-01",
                    "area_id": "AREA-01",
                    "timestamp": now_iso,
                    "rssi": -65,
                    "mean_amp": 16.72,
                    "csi_disturbance": 4.25,
                    "pir": 1,
                    "radar": 1,
                    "spatial_std": 4.25,
                    "sequence": 1,
                    "zone": "Zone A: Near Receiver",
                },
            )
            assert res1.status_code == 200
            b1 = res1.json()
            assert b1["rssi"] == -65
            assert b1["csi_disturbance"] == 4.25
            if b1.get("persisted_event_id"):
                created_event_ids.append(b1["persisted_event_id"])

            ws_msg = ws.receive_json()
            assert ws_msg["type"] == "telemetry"
            assert ws_msg["sensor_id"] == "SEN-CSI-01"
            assert ws_msg["rssi"] == -65

            # Sequence gap (1 -> 4) should measure 2 missing packets
            res2 = client.post(
                "/api/live/ingest",
                json={
                    "sensor_id": "SEN-CSI-01",
                    "area_id": "AREA-01",
                    "rssi": -67,
                    "mean_amp": 16.50,
                    "csi_disturbance": 1.10,
                    "pir": 0,
                    "radar": 0,
                    "sequence": 4,
                },
            )
            assert res2.status_code == 200
            b2 = res2.json()
            if b2.get("persisted_event_id"):
                created_event_ids.append(b2["persisted_event_id"])

            status_res = client.get("/api/live/status")
            assert status_res.status_code == 200
            st = status_res.json()
            assert st["status"] == "LIVE"
            assert st["position_status"] == "POSITION DATA UNAVAILABLE"
            assert st["total_packets_received"] == 2
            assert st["sensors"]["SEN-CSI-01"]["missing_packets"] == 2
            assert st["sensors"]["SEN-CSI-01"]["hardware_status_label"] == "SENSOR ONLINE"
            assert st["sensors"]["ESP32-TX-01"]["hardware_status_label"] == "SENSOR ONLINE"
            assert st["sensors"]["SEN-PIR-01"]["packets_received"] >= 2
            assert st["sensors"]["SEN-RADAR-01"]["packets_received"] >= 2

            # Disconnect PIR only (pir=None) -> SEN-PIR-01 becomes DISCONNECTED while CSI & Radar stay ONLINE
            res3 = client.post(
                "/api/live/ingest",
                json={
                    "sensor_id": "SEN-CSI-01",
                    "area_id": "AREA-01",
                    "rssi": -66,
                    "mean_amp": 16.40,
                    "csi_disturbance": 1.20,
                    "pir": None,
                    "radar": 1,
                    "sequence": 5,
                },
            )
            assert res3.status_code == 200
            if res3.json().get("persisted_event_id"):
                created_event_ids.append(res3.json()["persisted_event_id"])

            st2 = client.get("/api/live/status").json()
            assert st2["sensors"]["SEN-CSI-01"]["hardware_status_label"] == "SENSOR ONLINE"
            assert st2["sensors"]["SEN-RADAR-01"]["hardware_status_label"] == "SENSOR ONLINE"
            assert st2["sensors"]["SEN-PIR-01"]["hardware_status_label"] == "SENSOR DISCONNECTED"
    finally:
        if created_event_ids:
            db_session.query(Event).filter(Event.id.in_(created_event_ids)).delete(synchronize_session=False)
        db_session.query(Sensor).filter(
            Sensor.id.in_(["SEN-CSI-01", "SEN-PIR-01", "SEN-RADAR-01"])
        ).delete(synchronize_session=False)
        db_session.commit()
