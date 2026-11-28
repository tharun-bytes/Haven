"""Real-time WebSocket connection manager, packet ingestion, and sensor intelligence."""
import collections
import statistics
import uuid
from datetime import datetime, timezone
from typing import Deque, Dict, List, Optional, Set, Tuple
from fastapi import WebSocket
from sqlalchemy.orm import Session

from app.models.event import Event
from app.models.sensor import Sensor
from app.schemas.live import (
    LivePacketBroadcast,
    LivePacketIn,
    LiveStreamStatusResponse,
    SensorStreamHealth,
)

STALE_SECONDS = 5.0
PERSIST_INTERVAL_SECONDS = 5.0


class LiveStreamManager:
    """Manages WebSocket subscribers, live telemetry metrics, and throttled DB persistence."""

    def __init__(self):
        self.active_connections: Set[WebSocket] = set()
        self.total_packets: int = 0
        self.total_persisted: int = 0
        self.last_packet_at: Optional[datetime] = None
        self.packet_timestamps: Deque[float] = collections.deque(maxlen=100)
        self.rssi_window: Deque[float] = collections.deque(maxlen=50)
        self.latency_window: Deque[float] = collections.deque(maxlen=50)
        self.last_sequence_by_sensor: Dict[str, int] = {}
        self.missing_packets_by_sensor: Dict[str, int] = collections.defaultdict(int)
        self.expected_packets_by_sensor: Dict[str, int] = collections.defaultdict(int)
        self.packets_by_sensor: Dict[str, int] = collections.defaultdict(int)
        self.last_packet_by_sensor: Dict[str, datetime] = {}
        self.last_heartbeat_by_sensor: Dict[str, datetime] = {}
        self.last_rssi_by_sensor: Dict[str, int] = {}
        self.motion_state_by_sensor: Dict[str, str] = {}
        self.disconnected_sensors: Set[str] = set()
        self.position_available: bool = False
        self.serial_port: Optional[str] = None
        self.baud_rate: Optional[int] = None
        self.invalid_packet_count: int = 0
        self.last_reading_by_sensor: Dict[str, str] = {}
        self.recent_packets: Deque[dict] = collections.deque(maxlen=10)
        self.last_persist_ts: float = 0.0
        self.last_motion_state: Optional[bool] = None
        self.recent_dedup_keys: Deque[Tuple[str, Optional[int], str]] = collections.deque(maxlen=200)
        self.error_count_by_sensor: Dict[str, int] = collections.defaultdict(int)
        self.last_error_by_sensor: Dict[str, str] = {}
        self.recent_errors: Deque[str] = collections.deque(maxlen=20)
        self.last_sensor_sync_ts: float = 0.0

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.add(websocket)

    def disconnect(self, websocket: WebSocket):
        self.active_connections.discard(websocket)

    async def broadcast_json(self, payload: dict):
        dead: List[WebSocket] = []
        for ws in list(self.active_connections):
            try:
                await ws.send_json(payload)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.active_connections.discard(ws)

    def record_error(self, sensor_id: str, message: str):
        self.error_count_by_sensor[sensor_id] += 1
        self.last_error_by_sensor[sensor_id] = message
        self.recent_errors.append(f"[{datetime.now(timezone.utc).strftime('%H:%M:%S')}] {sensor_id}: {message}")

    def _compute_rate_hz(self) -> Optional[float]:
        if len(self.packet_timestamps) < 2:
            return None
        span = self.packet_timestamps[-1] - self.packet_timestamps[0]
        if span <= 0:
            return None
        return round((len(self.packet_timestamps) - 1) / span, 2)

    def _current_freshness(self, ts: Optional[datetime]) -> str:
        if ts is None:
            return "DISCONNECTED"
        age = (datetime.now(timezone.utc) - ts).total_seconds()
        if age <= STALE_SECONDS:
            return "LIVE"
        if age <= 60.0:
            return "STALE"
        return "DISCONNECTED"

    def ingest_packet(self, db: Session, pkt: LivePacketIn) -> Tuple[LivePacketBroadcast, bool]:
        """Validate, track measurable sensor metrics, update sensors, and throttle DB event writes."""
        now = datetime.now(timezone.utc)
        pkt_ts = pkt.timestamp.astimezone(timezone.utc) if (pkt.timestamp and pkt.timestamp.tzinfo) else (
            pkt.timestamp.replace(tzinfo=timezone.utc) if pkt.timestamp else now
        )
        latency_ms = max(0.0, round((now - pkt_ts).total_seconds() * 1000.0, 2)) if pkt.timestamp else None

        # Duplicate guard for reconnect replays
        dedup_key = (pkt.sensor_id, pkt.sequence, pkt_ts.isoformat())
        if pkt.sequence is not None and dedup_key in self.recent_dedup_keys:
            raise ValueError("Duplicate packet sequence/timestamp ignored.")
        self.recent_dedup_keys.append(dedup_key)

        now_epoch = now.timestamp()
        self.total_packets += 1
        self.last_packet_at = now
        self.packet_timestamps.append(now_epoch)
        self.rssi_window.append(float(pkt.rssi))
        if latency_ms is not None:
            self.latency_window.append(latency_ms)

        self.packets_by_sensor[pkt.sensor_id] += 1
        self.last_packet_by_sensor[pkt.sensor_id] = now
        self.last_heartbeat_by_sensor[pkt.sensor_id] = now
        self.last_rssi_by_sensor[pkt.sensor_id] = pkt.rssi

        is_csi_moving = pkt.csi_disturbance >= 2.0
        self.motion_state_by_sensor[pkt.sensor_id] = "MOTION DETECTED" if is_csi_moving else "NO MOTION"
        self.position_available = (pkt.pos_x is not None and pkt.pos_y is not None)
        if pkt.serial_port:
            self.serial_port = pkt.serial_port
        if pkt.baud_rate:
            self.baud_rate = pkt.baud_rate
        if pkt.invalid_packet_count is not None:
            self.invalid_packet_count = pkt.invalid_packet_count
        if pkt.last_parse_error:
            self.record_error(pkt.sensor_id, pkt.last_parse_error)

        self.last_reading_by_sensor[pkt.sensor_id] = (
            f"CSI={pkt.csi_disturbance:.3f}, SpatialStd={pkt.spatial_std if pkt.spatial_std is not None else 'N/A'}, "
            f"MeanAmp={pkt.mean_amp:.2f}, RSSI={pkt.rssi} dBm"
        )
        self.recent_packets.appendleft({
            "timestamp": now.isoformat(),
            "sensor_id": pkt.sensor_id,
            "raw_packet": pkt.raw_packet or f"RSSI={pkt.rssi}, MeanAmp={pkt.mean_amp}, CSI={pkt.csi_disturbance}, PIR={pkt.pir}, Radar={pkt.radar}",
            "rssi": pkt.rssi,
            "mean_amp": pkt.mean_amp,
            "csi_disturbance": pkt.csi_disturbance,
            "spatial_std": pkt.spatial_std,
            "pir": pkt.pir,
            "radar": pkt.radar,
        })

        # Independent tracking for ESP32 #1 Transmitter (inferred via live Wi-Fi CSI carrier)
        if pkt.mean_amp > 0.0:
            self.disconnected_sensors.discard("ESP32-TX-01")
            self.packets_by_sensor["ESP32-TX-01"] += 1
            self.last_packet_by_sensor["ESP32-TX-01"] = now
            self.last_heartbeat_by_sensor["ESP32-TX-01"] = now
            self.motion_state_by_sensor["ESP32-TX-01"] = "NO MOTION"
            self.last_reading_by_sensor["ESP32-TX-01"] = f"Carrier MeanAmp={pkt.mean_amp:.2f}, RSSI={pkt.rssi} dBm"
        else:
            self.disconnected_sensors.add("ESP32-TX-01")

        # Independent tracking for PIR (GPIO18) only when present in packet
        if pkt.pir is not None:
            self.disconnected_sensors.discard("SEN-PIR-01")
            self.packets_by_sensor["SEN-PIR-01"] += 1
            self.last_packet_by_sensor["SEN-PIR-01"] = now
            self.last_heartbeat_by_sensor["SEN-PIR-01"] = now
            self.motion_state_by_sensor["SEN-PIR-01"] = "MOTION DETECTED" if pkt.pir == 1 else "NO MOTION"
            self.last_reading_by_sensor["SEN-PIR-01"] = f"GPIO18={'HIGH (1)' if pkt.pir == 1 else 'LOW (0)'}"
        else:
            self.disconnected_sensors.add("SEN-PIR-01")
            self.motion_state_by_sensor["SEN-PIR-01"] = "UNAVAILABLE"

        # Independent tracking for mmWave Radar (GPIO4) only when present in packet
        if pkt.radar is not None:
            self.disconnected_sensors.discard("SEN-RADAR-01")
            self.packets_by_sensor["SEN-RADAR-01"] += 1
            self.last_packet_by_sensor["SEN-RADAR-01"] = now
            self.last_heartbeat_by_sensor["SEN-RADAR-01"] = now
            self.motion_state_by_sensor["SEN-RADAR-01"] = "MOTION DETECTED" if pkt.radar == 1 else "NO MOTION"
            self.last_reading_by_sensor["SEN-RADAR-01"] = f"GPIO4={'PRESENCE (1)' if pkt.radar == 1 else 'CLEAR (0)'}"
        else:
            self.disconnected_sensors.add("SEN-RADAR-01")
            self.motion_state_by_sensor["SEN-RADAR-01"] = "UNAVAILABLE"

        # Measurable packet loss only when sequence numbers are provided
        if pkt.sequence is not None:
            prev_seq = self.last_sequence_by_sensor.get(pkt.sensor_id)
            if prev_seq is not None and pkt.sequence > prev_seq:
                delta = pkt.sequence - prev_seq
                self.expected_packets_by_sensor[pkt.sensor_id] += delta
                if delta > 1:
                    self.missing_packets_by_sensor[pkt.sensor_id] += (delta - 1)
            else:
                self.expected_packets_by_sensor[pkt.sensor_id] += 1
            self.last_sequence_by_sensor[pkt.sensor_id] = pkt.sequence

        is_moving = (pkt.csi_disturbance >= 2.0) or (pkt.pir == 1) or (pkt.radar == 1)
        motion_class = pkt.motion_class or ("ACTIVE_MOTION" if is_moving else "CALM_FIELD")

        # Update Sensor rows at most once per 0.5s to avoid SQLite lock contention
        if now_epoch - self.last_sensor_sync_ts >= 0.5:
            self._sync_sensors(db, pkt, now, is_moving, motion_class)
            self.last_sensor_sync_ts = now_epoch

        # Persist Event row on state change or every PERSIST_INTERVAL_SECONDS
        persisted_event_id: Optional[str] = None
        state_changed = self.last_motion_state is not None and self.last_motion_state != is_moving
        if state_changed or (now_epoch - self.last_persist_ts >= PERSIST_INTERVAL_SECONDS):
            persisted_event_id = f"EVT-{uuid.uuid4().hex[:8].upper()}"
            zone_part = f" in {pkt.zone}" if pkt.zone else ""
            desc = (
                f"Live Hardware Stream ({motion_class}){zone_part}: "
                f"CSI Disturbance={pkt.csi_disturbance:.2f}, MeanAmp={pkt.mean_amp:.2f}, "
                f"RSSI={pkt.rssi}dBm, PIR={pkt.pir}, Radar={pkt.radar}"
            )
            ev = Event(
                id=persisted_event_id,
                category="Monitoring",
                description=desc[:500],
                area_id=pkt.area_id,
                source=pkt.source,
                timestamp=now,
                severity="Medium" if (pkt.csi_disturbance >= 10.0) else "Low",
                review_status="Normal",
            )
            db.add(ev)
            db.commit()
            self.total_persisted += 1
            self.last_persist_ts = now_epoch
        elif self.last_sensor_sync_ts == now_epoch:
            db.commit()

        self.last_motion_state = is_moving

        broadcast = LivePacketBroadcast(
            sensor_id=pkt.sensor_id,
            area_id=pkt.area_id,
            timestamp=now,
            label=now.strftime("%H:%M:%S"),
            rssi=pkt.rssi,
            mean_amp=pkt.mean_amp,
            csi_disturbance=pkt.csi_disturbance,
            pir=pkt.pir,
            radar=pkt.radar,
            spatial_std=pkt.spatial_std,
            sequence=pkt.sequence,
            motion_class=motion_class,
            zone=pkt.zone,
            pos_x=pkt.pos_x,
            pos_y=pkt.pos_y,
            connection_status="connected",
            persisted_event_id=persisted_event_id,
            ingest_latency_ms=latency_ms,
        )
        return broadcast, persisted_event_id is not None

    def _sync_sensors(self, db: Session, pkt: LivePacketIn, now: datetime, is_moving: bool, motion_class: str):
        meta_csi = (
            f"RSSI: {pkt.rssi} dBm | Mean Amp: {pkt.mean_amp:.2f} | "
            f"Std: {pkt.csi_disturbance:.2f} | Moving: {'1' if is_moving else '0'}"
        )
        if pkt.pos_x is not None and pkt.pos_y is not None:
            meta_csi += f" | PosX: {pkt.pos_x} | PosY: {pkt.pos_y}"
        if pkt.zone:
            meta_csi += f" | Zone: {pkt.zone}"
        meta_csi += f" | Vector: {motion_class}"

        updates = {
            "SEN-CSI-01": ("esp32_csi", "ESP32 Wi-Fi CSI Receiver Hub", meta_csi, True),
            "SEN-PIR-01": (
                "pir_motion",
                "HC-SR501 PIR Motion Sensor (GPIO18)",
                f"PIR Sensor (GPIO18): {'MOTION (HIGH)' if pkt.pir == 1 else 'QUIET (LOW)'}" if pkt.pir is not None else "PIR signal unavailable",
                pkt.pir is not None,
            ),
            "SEN-RADAR-01": (
                "mmwave_radar",
                "HLK-LD2402 24GHz mmWave Radar (GPIO4)",
                f"24GHz Radar (GPIO4): {'PRESENCE (HIGH)' if pkt.radar == 1 else 'CLEAR (LOW)'}" if pkt.radar is not None else "Radar signal unavailable",
                pkt.radar is not None,
            ),
        }
        for sid, (stype, sname, meta, is_online) in updates.items():
            sensor = db.query(Sensor).filter(Sensor.id == sid).first()
            conn_val = "connected" if is_online else "disconnected"
            fresh_val = "live" if is_online else "data_unavailable"
            if sensor is None:
                sensor = Sensor(
                    id=sid,
                    name=sname,
                    sensor_type=stype,
                    area_id=pkt.area_id,
                    registration_status="registered",
                    connection_status=conn_val,
                    data_freshness=fresh_val,
                    last_communication_at=now if is_online else None,
                    last_data_received_at=now if is_online else None,
                    device_metadata=meta,
                )
                db.add(sensor)
            else:
                sensor.connection_status = conn_val
                sensor.data_freshness = fresh_val
                if is_online:
                    sensor.last_communication_at = now
                    sensor.last_data_received_at = now
                sensor.device_metadata = meta

    def get_status(self, db: Session) -> LiveStreamStatusResponse:
        sensors = db.query(Sensor).all()
        rate = self._compute_rate_hz()
        rssi_std = round(statistics.stdev(self.rssi_window), 2) if len(self.rssi_window) > 1 else None
        avg_lat = round(statistics.mean(self.latency_window), 2) if self.latency_window else None

        sensor_map: Dict[str, SensorStreamHealth] = {}
        pos_label = "POSITION TRACKING ACTIVE" if self.position_available else "POSITION DATA UNAVAILABLE"

        def _label_from_fresh(f: str) -> str:
            if f == "LIVE":
                return "SENSOR ONLINE"
            if f == "STALE":
                return "SENSOR STALE"
            return "SENSOR DISCONNECTED"

        for s in sensors:
            last_rx = self.last_packet_by_sensor.get(s.id) or (
                s.last_data_received_at.replace(tzinfo=timezone.utc)
                if (s.last_data_received_at and s.last_data_received_at.tzinfo is None)
                else s.last_data_received_at
            )
            last_hb = self.last_heartbeat_by_sensor.get(s.id) or last_rx
            is_explicitly_disconnected = s.id in self.disconnected_sensors
            fresh = (
                "DISCONNECTED"
                if (is_explicitly_disconnected or s.connection_status != "connected")
                else self._current_freshness(last_rx)
            )
            if self.error_count_by_sensor.get(s.id, 0) > 0 and fresh != "LIVE":
                fresh = "ERROR"

            exp = self.expected_packets_by_sensor.get(s.id, 0)
            miss = self.missing_packets_by_sensor.get(s.id, 0)
            loss_pct = round((miss / exp) * 100.0, 2) if exp > 0 else None

            if s.sensor_type == "esp32_csi":
                role = "ESP32 #2 CSI Receiver Hub (USB COM)"
                diag = (
                    f"Streaming CSI over USB serial ({pos_label.lower()})."
                    if fresh == "LIVE"
                    else "No recent CSI packets on serial bridge."
                )
            elif s.sensor_type == "pir_motion":
                role = "HC-SR501 PIR Motion (GPIO18 via ESP32 #2)"
                diag = (
                    f"GPIO18 telemetry active ({self.motion_state_by_sensor.get(s.id, 'UNAVAILABLE')})."
                    if fresh == "LIVE"
                    else "No recent PIR GPIO18 state."
                )
            else:
                role = "HLK-LD2402 24GHz mmWave Radar (GPIO4 via ESP32 #2)"
                diag = (
                    "GPIO4 digital presence active (binary IO only; no X/Y coordinates)."
                    if fresh == "LIVE"
                    else "No recent mmWave Radar GPIO4 state."
                )

            sensor_map[s.id] = SensorStreamHealth(
                sensor_id=s.id,
                sensor_role=role,
                connection_status=s.connection_status,
                freshness_status=fresh,
                hardware_status_label=_label_from_fresh(fresh),
                motion_status=self.motion_state_by_sensor.get(s.id, "UNAVAILABLE") if fresh == "LIVE" else "UNAVAILABLE",
                position_status=pos_label if s.sensor_type in ("esp32_csi", "mmwave_radar") else "POSITION DATA UNAVAILABLE",
                diagnostic_message=diag,
                last_successful_reading=self.last_reading_by_sensor.get(s.id),
                last_packet_at=last_rx,
                last_heartbeat_at=last_hb,
                packets_received=self.packets_by_sensor.get(s.id, 0),
                packet_rate_hz=rate if s.sensor_type == "esp32_csi" and fresh == "LIVE" else None,
                missing_packets=miss if exp > 0 else None,
                packet_loss_pct=loss_pct,
                avg_latency_ms=avg_lat if s.sensor_type == "esp32_csi" else None,
                rssi_current=self.last_rssi_by_sensor.get(s.id),
                rssi_std_dev=rssi_std if s.sensor_type == "esp32_csi" else None,
                error_count=self.error_count_by_sensor.get(s.id, 0),
                last_error=self.last_error_by_sensor.get(s.id),
            )

        # Include ESP32 #1 Transmitter AP (inferred from active CSI carrier reception)
        tx_rx = self.last_packet_by_sensor.get("ESP32-TX-01")
        tx_fresh = self._current_freshness(tx_rx)
        sensor_map["ESP32-TX-01"] = SensorStreamHealth(
            sensor_id="ESP32-TX-01",
            sensor_role="ESP32 #1 Wi-Fi CSI Transmitter AP (Over-the-Air)",
            connection_status="connected" if tx_fresh == "LIVE" else "disconnected",
            freshness_status=tx_fresh,
            hardware_status_label=_label_from_fresh(tx_fresh),
            motion_status="NO MOTION",
            position_status="POSITION DATA UNAVAILABLE",
            diagnostic_message=(
                "Active Wi-Fi CSI carrier detected by ESP32 #2 (no direct USB serial)."
                if tx_fresh == "LIVE"
                else "No Wi-Fi CSI carrier detected from ESP32 #1 AP."
            ),
            last_packet_at=tx_rx,
            last_successful_reading=self.last_reading_by_sensor.get("ESP32-TX-01"),
            last_heartbeat_at=self.last_heartbeat_by_sensor.get("ESP32-TX-01"),
            packets_received=self.packets_by_sensor.get("ESP32-TX-01", 0),
            packet_rate_hz=rate if tx_fresh == "LIVE" else None,
        )

        overall = self._current_freshness(self.last_packet_at)
        if self.recent_errors and overall == "DISCONNECTED":
            overall = "ERROR"

        return LiveStreamStatusResponse(
            status=overall,
            position_status=pos_label,
            serial_connected=(overall == "LIVE" and self.serial_port is not None),
            serial_port=self.serial_port,
            baud_rate=self.baud_rate,
            invalid_packet_count=self.invalid_packet_count,
            active_ws_clients=len(self.active_connections),
            total_packets_received=self.total_packets,
            total_events_persisted=self.total_persisted,
            last_packet_at=self.last_packet_at,
            packet_rate_hz=rate if overall == "LIVE" else None,
            sensors=sensor_map,
            recent_packets=list(self.recent_packets),
            recent_errors=list(self.recent_errors),
        )


live_manager = LiveStreamManager()
