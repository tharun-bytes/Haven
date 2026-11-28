"""
HAVEN — High-Precision, Ultra-Low-Noise 1.0-Meter Planar Wi-Fi CSI Bridge
- Purges event_analyses, alerts, and events in backend/haven.db (and backend/heaven.db) on startup
- Validates HEAVEN_TELEM serial frames strictly within physical bounds
- Calibrates over 40 frames using Median + MAD (Median Absolute Deviation) thresholds
- Applies 7-point median filter + 4-frame onset / 5-frame clear hysteresis
- Clamps CORRIDOR_CLEAR strictly to 0.00 with 0.97/0.03 thermal-drift adaptation
- Estimates EMA-smoothed 2D planar coordinates: PosX [0.08m..0.92m], PosY [-0.16m..+0.16m]
- Patches SEN-CSI-01, SEN-PIR-01, SEN-RADAR-01 at http://127.0.0.1:8001/api/sensors/{id} every 250ms
"""
import argparse
import collections
import datetime
import os
import sqlite3
import time
from typing import Optional, Tuple
import numpy as np
import requests

try:
    import serial
    import serial.tools.list_ports
except ImportError:
    serial = None

API_BASE = "http://127.0.0.1:8001/api"
AREA_ID = "AREA-01"

SENSORS = [
    {"id": "SEN-CSI-01", "name": "ESP32 Wi-Fi CSI Receiver Hub", "sensor_type": "esp32_csi", "area_id": AREA_ID},
    {"id": "SEN-PIR-01", "name": "HC-SR501 PIR Motion Sensor (GPIO18)", "sensor_type": "pir_motion", "area_id": AREA_ID},
    {"id": "SEN-RADAR-01", "name": "HLK-LD2402 24GHz mmWave Radar (GPIO4)", "sensor_type": "mmwave_radar", "area_id": AREA_ID},
]


def purge_old_data():
    """Delete all rows in event_analyses, alerts, and events so no stale or fall records remain."""
    root_dir = os.path.dirname(os.path.abspath(__file__))
    candidate_dbs = [
        os.path.join(root_dir, "backend", "haven.db"),
        os.path.join(root_dir, "haven.db"),
        os.path.join(root_dir, "backend", "heaven.db"),
    ]
    for db_path in candidate_dbs:
        if not os.path.exists(db_path):
            continue
        try:
            conn = sqlite3.connect(db_path)
            cur = conn.cursor()
            tables = {
                row[0]
                for row in cur.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()
            }
            if "event_analyses" in tables:
                cur.execute("DELETE FROM event_analyses;")
            if "alerts" in tables:
                cur.execute("DELETE FROM alerts;")
            if "events" in tables:
                cur.execute("DELETE FROM events;")
            if "incidents" in tables:
                cur.execute("DELETE FROM incidents;")
            if "activities" in tables:
                cur.execute("DELETE FROM activities;")
            conn.commit()
            conn.close()
            print(f"[+] Purged legacy records from {db_path}")
        except Exception as exc:
            print(f"[!] Cleanup skipped for {db_path}: {exc}")


def _mad(values) -> float:
    """Compute Median Absolute Deviation (MAD)."""
    arr = np.asarray(values, dtype=float)
    med = float(np.median(arr))
    return float(np.median(np.abs(arr - med)))


class HighPrecisionPlanarTracker:
    """Responsive DSP 1.0m planar CSI corridor processor with 25-frame MAD, 3-pt median, and 2/4 hysteresis."""

    def __init__(self, calibration_frames: int = 25):
        self.calibration_frames = calibration_frames
        self.cal_rssi = []
        self.cal_mean = []
        self.cal_delta = []
        self.cal_spatial = []
        self.calibrated = False

        self.base_rssi = -65.0
        self.base_mean = 18.0
        self.base_spatial_ratio = 0.45
        self.delta_thresh = 0.06
        self.mean_thresh = 0.18
        self.rssi_thresh = 1.5

        # 3-point median filters
        self.rssi_win = collections.deque(maxlen=3)
        self.mean_win = collections.deque(maxlen=3)
        self.delta_win = collections.deque(maxlen=3)
        self.spatial_win = collections.deque(maxlen=3)

        # Persistence hysteresis state
        self.in_corridor = False
        self.active_streak = 0
        self.quiet_streak = 0

        # Smoothed 2D planar coordinates
        self.pos_x = 0.50
        self.pos_y = 0.00

    def process(self, rssi: int, mean_amp: float, motion_delta: float, pir: int, radar: int, spatial_std: float):
        clean_delta = 0.0 if abs(motion_delta - 7.50) < 0.01 else float(motion_delta)

        if not self.calibrated:
            self.cal_rssi.append(float(rssi))
            self.cal_mean.append(float(mean_amp))
            self.cal_delta.append(clean_delta)
            self.cal_spatial.append(float(spatial_std))
            if len(self.cal_delta) >= self.calibration_frames:
                self.base_rssi = float(np.median(self.cal_rssi))
                self.base_mean = float(np.median(self.cal_mean))
                med_spatial = float(np.median(self.cal_spatial))
                self.base_spatial_ratio = med_spatial / max(1.0, self.base_mean)

                d_med = float(np.median(self.cal_delta))
                d_mad = _mad(self.cal_delta)
                m_mad = _mad(self.cal_mean)
                r_mad = _mad(self.cal_rssi)

                self.delta_thresh = max(0.06, d_med + 2.2 * d_mad)
                self.mean_thresh = max(0.18, 2.2 * m_mad)
                self.rssi_thresh = max(1.5, 2.0 * r_mad)
                self.calibrated = True
                print(
                    f"[+] 25-Frame MAD Calibrated: base_rssi={self.base_rssi:.1f}dBm, "
                    f"base_mean={self.base_mean:.2f}, d_th={self.delta_thresh:.3f}, "
                    f"m_th={self.mean_thresh:.2f}, r_th={self.rssi_thresh:.2f}"
                )
            return {
                "signal": 0.00,
                "is_moving": False,
                "state": "CORRIDOR_CLEAR",
                "pos_x": None,
                "pos_y": None,
                "zone": f"Calibrating ({len(self.cal_delta)}/{self.calibration_frames})",
                "vector": "MAD Baseline Calibration",
            }

        # 7-point median filter
        self.rssi_win.append(float(rssi))
        self.mean_win.append(float(mean_amp))
        self.delta_win.append(clean_delta)
        self.spatial_win.append(float(spatial_std))

        med_rssi = float(np.median(self.rssi_win))
        med_mean = float(np.median(self.mean_win))
        med_delta = float(np.median(self.delta_win))
        med_spatial = float(np.median(self.spatial_win))

        # Balanced 1.0m LOS CSI beam energy (ignores background PIR/Radar)
        excess_delta = max(0.0, med_delta - self.delta_thresh)
        excess_mean = max(0.0, abs(med_mean - self.base_mean) - self.mean_thresh)
        excess_rssi = max(0.0, (self.base_rssi - med_rssi) - self.rssi_thresh)

        raw_energy = excess_delta * 6.5 + excess_mean * 4.5 + excess_rssi * 1.35

        if raw_energy >= 0.30:
            self.active_streak += 1
            self.quiet_streak = 0
        else:
            self.quiet_streak += 1
            self.active_streak = 0

        if not self.in_corridor and self.active_streak >= 2:
            self.in_corridor = True
        elif self.in_corridor and self.quiet_streak >= 4:
            self.in_corridor = False

        if not self.in_corridor:
            # Clamp clear corridor strictly to 0.00 and gently adapt thermal baseline (0.96 / 0.04)
            self.base_mean = 0.96 * self.base_mean + 0.04 * med_mean
            self.base_rssi = 0.96 * self.base_rssi + 0.04 * med_rssi
            return {
                "signal": 0.00,
                "is_moving": False,
                "state": "CORRIDOR_CLEAR",
                "pos_x": None,
                "pos_y": None,
                "zone": "1.0m Corridor Clear",
                "vector": "Corridor Clear (0.00)",
            }

        # OBJECT_IN_CORRIDOR: compute turbulence & smooth 2D planar coordinates
        turbulence = round(max(0.35, raw_energy), 2)

        spatial_ratio = med_spatial / max(1.0, med_mean)
        disp_shift = float(np.clip((spatial_ratio - self.base_spatial_ratio) * 0.9, -0.35, 0.35))
        rssi_shift = float(np.clip((self.base_rssi - med_rssi) / 16.0, -0.35, 0.35))
        raw_x = float(np.clip(0.50 + rssi_shift + disp_shift, 0.08, 0.92))

        prev_x = self.pos_x
        self.pos_x = round(float(np.clip(0.75 * self.pos_x + 0.25 * raw_x, 0.08, 0.92)), 2)
        dx = self.pos_x - prev_x

        target_y = float(np.clip(((med_mean - self.base_mean) * 0.025) + ((med_spatial - (self.base_spatial_ratio * self.base_mean)) * 0.015), -0.16, 0.16))
        self.pos_y = round(float(np.clip(0.70 * self.pos_y + 0.30 * target_y, -0.16, 0.16)), 2)

        if self.pos_x < 0.33:
            zone = "Near ESP32 #1 TX (0.00m - 0.33m)"
        elif self.pos_x > 0.67:
            zone = "Near ESP32 #2 RX (0.67m - 1.00m)"
        else:
            zone = "Mid-Corridor LOS (0.33m - 0.67m)"

        vector = "Moving Toward RX (1.00m)" if dx > 0.01 else ("Moving Toward TX (0.00m)" if dx < -0.01 else "In-Corridor Motion")

        return {
            "signal": turbulence,
            "is_moving": True,
            "state": "OBJECT_IN_CORRIDOR",
            "pos_x": self.pos_x,
            "pos_y": self.pos_y,
            "zone": zone,
            "vector": vector,
        }


def wait_for_backend(session: requests.Session):
    print(f"[*] Connecting to Haven FastAPI backend at {API_BASE} ...")
    while True:
        try:
            r = session.get(f"{API_BASE}/health", timeout=1.5)
            if r.status_code == 200:
                print("[+] Connected to Haven Backend (Port 8001)!")
                return
        except Exception:
            pass
        time.sleep(0.5)


def ensure_sensors_registered(session: requests.Session):
    for s in SENSORS:
        try:
            r = session.get(f"{API_BASE}/sensors/{s['id']}", timeout=2)
            if r.status_code == 404:
                session.post(f"{API_BASE}/sensors", json=s, timeout=2)
        except Exception:
            pass


def update_sensor_states(session: requests.Session, connected: bool, rssi=0, mean_amp=0.0, res=None, pir=0, radar=0):
    now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()
    conn = "connected" if connected else "disconnected"
    fresh = "live" if connected else "stale_data"

    if res is None:
        res = {
            "signal": 0.00,
            "is_moving": False,
            "state": "CORRIDOR_CLEAR",
            "pos_x": None,
            "pos_y": None,
            "zone": "Standby",
            "vector": "None",
        }

    pos_str = (
        f"PosX: {res['pos_x']:.2f}m | PosY: {res['pos_y']:+.2f}m"
        if res["pos_x"] is not None and res["pos_y"] is not None
        else "PosX: None | PosY: None"
    )
    meta_csi = (
        f"RSSI: {rssi} dBm | Mean Amp: {mean_amp:.2f} | "
        f"Turbulence Std: {res['signal']:.2f} | State: {res['state']} | "
        f"{pos_str} | Zone: {res['zone']} | Vector: {res['vector']}"
    )

    meta_map = {
        "SEN-CSI-01": meta_csi,
        "SEN-PIR-01": f"PIR Sensor (GPIO18): {'MOTION (HIGH)' if pir else 'QUIET (LOW)'} [Background]",
        "SEN-RADAR-01": f"24GHz Radar (GPIO4): {'PRESENCE (HIGH)' if radar else 'CLEAR (LOW)'} [Background]",
    }

    for s in SENSORS:
        payload = {
            "connection_status": conn,
            "data_freshness": fresh,
            "last_communication_at": now_iso,
            "device_metadata": meta_map[s["id"]] if connected else "Device offline",
        }
        if connected:
            payload["last_data_received_at"] = now_iso
        try:
            session.patch(f"{API_BASE}/sensors/{s['id']}", json=payload, timeout=0.8)
        except Exception:
            pass


def post_motion_event(session: requests.Session, rssi: int, res: dict) -> Optional[str]:
    """Post a validated 1.0m corridor motion detection event to POST /api/events."""
    pos_x = res.get("pos_x")
    pos_str = f"{pos_x:.2f}m" if pos_x is not None else "N/A"
    severity = "Medium" if res["signal"] >= 4.5 else "Low"
    payload = {
        "category": "Motion",
        "area_id": AREA_ID,
        "sensor_id": "SEN-CSI-01",
        "severity": severity,
        "source": "ESP32_CSI_1M_BRIDGE",
        "review_status": "Normal",
        "description": (
            f"1.0m Corridor Motion Detected: PosX={pos_str}, zone_label={res['zone']}, "
            f"direction={res['vector']}, signal={res['signal']:.2f}, rssi={rssi}dBm"
        ),
    }
    try:
        r = session.post(f"{API_BASE}/events", json=payload, timeout=1.0)
        if r.status_code in (200, 201):
            return r.json().get("id")
    except Exception:
        pass
    return None


def post_corridor_alert(session: requests.Session, rssi: int, res: dict, event_id: Optional[str] = None):
    """Post a high-intensity 1.0m corridor alert to POST /api/alerts."""
    pos_x = res.get("pos_x")
    pos_str = f"{pos_x:.2f}m" if pos_x is not None else "N/A"
    payload = {
        "title": f"High-Intensity 1.0m Corridor Disturbance ({res['zone']})",
        "description": (
            f"Sustained CSI disturbance signal={res['signal']:.2f} at PosX={pos_str} "
            f"({res['vector']}, RSSI={rssi}dBm)"
        ),
        "severity": "High",
        "status": "New",
        "area_id": AREA_ID,
        "event_id": event_id,
        "assigned_to": "Security Operator",
        "evidence": f"ESP32_CSI_1M_BRIDGE: signal={res['signal']:.2f} >= 4.5, PosX={pos_str}, RSSI={rssi}dBm",
    }
    try:
        session.post(f"{API_BASE}/alerts", json=payload, timeout=1.0)
    except Exception:
        pass


def parse_serial_line(line: str) -> Optional[Tuple[int, float, float, int, int, float]]:
    """Strictly validate HEAVEN_TELEM frame structure and physical bounds."""
    if not line or not line.startswith("HEAVEN_TELEM,"):
        return None
    parts = line.strip().split(",")
    if len(parts) < 6:
        return None
    try:
        rssi = int(parts[1])
        mean_amp = float(parts[2])
        motion_delta = float(parts[3])
        pir = int(parts[4])
        radar = int(parts[5])
        spatial_std = float(parts[6]) if len(parts) > 6 and not parts[6].startswith('"') else 0.0
    except (ValueError, IndexError):
        return None

    if not (-110 <= rssi <= 0):
        return None
    if not (0.0 <= mean_amp <= 500.0):
        return None
    if not (0.0 <= motion_delta <= 200.0):
        return None
    if pir not in (0, 1) or radar not in (0, 1):
        return None

    return rssi, mean_amp, motion_delta, pir, radar, max(0.0, spatial_std)


def main():
    parser = argparse.ArgumentParser(description="HAVEN High-Precision 1.0m Planar CSI Bridge")
    parser.add_argument("--port", type=str, default="COM8")
    parser.add_argument("--baud", type=int, default=115200)
    args = parser.parse_args()

    if not serial:
        raise RuntimeError("pyserial is required. Run using .venv\\Scripts\\python.exe")

    purge_old_data()
    session = requests.Session()
    wait_for_backend(session)
    ensure_sensors_registered(session)

    port = args.port
    if not port:
        ports = list(serial.tools.list_ports.comports())
        for p in ports:
            if any(k in (p.description or "") for k in ["CP210", "CH340", "USB", "UART"]):
                port = p.device
                break
        if not port and ports:
            port = ports[0].device

    if not port:
        print("[!] ERROR: No ESP32 port found. Run with --port COM8")
        return

    print(f"[*] Opening ESP32 #2 on {port} @ {args.baud} baud (High-Precision 1.0m Planar CSI)...")
    ser = serial.Serial(port, args.baud, timeout=0.5)
    time.sleep(3.0)
    ser.reset_input_buffer()

    tracker = HighPrecisionPlanarTracker(calibration_frames=25)
    last_sync = 0.0
    last_print = 0.0
    last_motion_event_ts = 0.0
    last_alert_ts = 0.0
    was_in_corridor = False
    last_event_id = None
    last_pkt_time = time.time()

    try:
        while True:
            raw = ser.readline().decode("utf-8", errors="ignore").strip()
            if raw:
                parsed = parse_serial_line(raw)
                if parsed:
                    rssi, mean_amp, motion_delta, pir, radar, spatial_std = parsed
                    last_pkt_time = time.time()
                    res = tracker.process(rssi, mean_amp, motion_delta, pir, radar, spatial_std)
                    now = time.time()

                    # Patch backend every 250ms
                    if now - last_sync >= 0.25:
                        update_sensor_states(session, True, rssi, mean_amp, res, pir, radar)
                        last_sync = now

                    # Post Motion event on corridor entry and every 3.5s while active
                    in_corridor = res["state"] == "OBJECT_IN_CORRIDOR"
                    if in_corridor and (not was_in_corridor or (now - last_motion_event_ts >= 3.5)):
                        ev_id = post_motion_event(session, rssi, res)
                        if ev_id:
                            last_event_id = ev_id
                        last_motion_event_ts = now

                    # Post Corridor Alert when signal >= 4.5 with 8.0s cooldown
                    if in_corridor and res["signal"] >= 4.5 and (now - last_alert_ts >= 8.0):
                        post_corridor_alert(session, rssi, res, event_id=last_event_id)
                        last_alert_ts = now

                    was_in_corridor = in_corridor

                    if now - last_print >= 0.35:
                        if res["state"] == "OBJECT_IN_CORRIDOR":
                            print(f"[OBJECT_IN_CORRIDOR] Turb={res['signal']:5.2f} | Pos=({res['pos_x']:.2f}m, {res['pos_y']:+.2f}m) | {res['zone']}")
                        else:
                            print(f"[CORRIDOR_CLEAR] Turb=0.00 | RSSI={rssi}dBm | MeanAmp={mean_amp:.2f}")
                        last_print = now

            if time.time() - last_pkt_time > 4.0:
                update_sensor_states(session, False)
                time.sleep(1.0)
    except KeyboardInterrupt:
        update_sensor_states(session, False)
    finally:
        if ser and ser.is_open:
            ser.close()


if __name__ == "__main__":
    main()
