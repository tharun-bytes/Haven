"""
HAVEN Real-Time Serial Hardware Bridge (Non-Destructive)
- Continuously reads HEAVEN_TELEM packets from ESP32 over USB UART
- Validates packet structure and preserves original measurements
- Handles serial disconnections and automatic recovery
- Posts packets to POST /api/live/ingest (never deletes or purges historical DB records)
"""
import argparse
import datetime
import time
from typing import Optional, Tuple
import requests

try:
    import serial
    import serial.tools.list_ports
except ImportError:
    serial = None

API_BASE = "http://127.0.0.1:8000/api"


def parse_heaven_telem(line: str) -> Optional[Tuple[int, float, float, int, int, Optional[float]]]:
    """Parse and validate a HEAVEN_TELEM serial line without altering raw values."""
    if not line or not line.startswith("HEAVEN_TELEM,"):
        return None
    parts = line.strip().split(",")
    if len(parts) < 6:
        return None
    try:
        rssi = int(parts[1])
        mean_amp = float(parts[2])
        csi_delta = float(parts[3])
        pir = int(parts[4])
        radar = int(parts[5])
        spatial_std = None
        if len(parts) >= 7 and not parts[6].startswith('"'):
            spatial_std = float(parts[6])
    except (ValueError, IndexError):
        return None

    if not (-110 <= rssi <= 0):
        return None
    if mean_amp < 0.0 or csi_delta < 0.0:
        return None
    if pir not in (0, 1) or radar not in (0, 1):
        return None

    return rssi, mean_amp, csi_delta, pir, radar, spatial_std


def detect_esp32_port() -> Optional[str]:
    if not serial:
        return None
    ports = list(serial.tools.list_ports.comports())
    for p in ports:
        if any(k in (p.description or "") for k in ("CP210", "CH340", "USB", "UART")):
            return p.device
    return ports[0].device if ports else None


def main():
    parser = argparse.ArgumentParser(description="HAVEN Live Serial Bridge")
    parser.add_argument("--port", type=str, default=None)
    parser.add_argument("--baud", type=int, default=115200)
    parser.add_argument("--min-interval", type=float, default=0.2, help="Max ingest rate (~5 Hz)")
    parser.add_argument("--max-packets", type=int, default=0, help="Stop after N packets (0=infinite)")
    args = parser.parse_args()

    if not serial:
        raise RuntimeError("pyserial is required. Run with d:\\Haven\\.venv\\Scripts\\python.exe")

    session = requests.Session()
    seq = 1
    sent_count = 0
    invalid_count = 0
    last_parse_err = None
    backoff = 1.0

    while True:
        port = args.port or detect_esp32_port()
        if not port:
            print(f"[!] No ESP32 serial port detected. Retrying in {backoff:.1f}s...")
            time.sleep(backoff)
            backoff = min(backoff * 2.0, 10.0)
            continue

        ser = None
        try:
            print(f"[*] Opening {port} @ {args.baud} baud...")
            ser = serial.Serial(port, args.baud, timeout=1.0)
            time.sleep(3.5)  # Allow ESP32 boot + Wi-Fi CSI init
            ser.reset_input_buffer()
            backoff = 1.0
            last_push = 0.0
            print(f"[+] Streaming live hardware packets from {port} -> {API_BASE}/live/ingest")

            while True:
                raw = ser.readline().decode("utf-8", errors="ignore").strip()
                if not raw:
                    continue
                parsed = parse_heaven_telem(raw)
                if not parsed:
                    if raw.startswith("HEAVEN_TELEM"):
                        invalid_count += 1
                        last_parse_err = f"Malformed HEAVEN_TELEM packet: {raw[:80]}"
                    continue

                now = time.time()
                if now - last_push < args.min_interval:
                    continue

                rssi, mean_amp, csi_delta, pir, radar, spatial_std = parsed
                # Preserve genuine temporal csi_delta instead of overwriting with static spatial_std
                csi_val = round(csi_delta, 3)
                is_moving = (csi_val >= 2.0) or (pir == 1) or (radar == 1)

                payload = {
                    "sensor_id": "SEN-CSI-01",
                    "area_id": "AREA-01",
                    "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat(),
                    "rssi": rssi,
                    "mean_amp": round(mean_amp, 3),
                    "csi_disturbance": csi_val,
                    "pir": pir,
                    "radar": radar,
                    "spatial_std": spatial_std,
                    "sequence": seq,
                    "motion_class": "ACTIVE_MOTION" if is_moving else "CALM_FIELD",
                    "zone": "Zone A: Near Receiver" if rssi >= -70 else "Zone B: Perimeter",
                    "source": "ESP32_CSI_LIVE_STREAM",
                    "serial_port": port,
                    "baud_rate": args.baud,
                    "raw_packet": raw[:200],
                    "invalid_packet_count": invalid_count,
                    "last_parse_error": last_parse_err,
                }
                try:
                    resp = session.post(f"{API_BASE}/live/ingest", json=payload, timeout=1.5)
                    if resp.status_code == 200:
                        seq += 1
                        sent_count += 1
                        last_push = now
                        if sent_count % 10 == 1:
                            print(f"[LIVE #{sent_count}] RSSI={rssi}dBm MeanAmp={mean_amp:.2f} CSI={csi_val:.2f} PIR={pir} Radar={radar}")
                except Exception as exc:
                    print(f"[!] Backend post error: {exc}")

                if args.max_packets > 0 and sent_count >= args.max_packets:
                    print(f"[+] Reached --max-packets={args.max_packets}. Stopping cleanly.")
                    return

        except KeyboardInterrupt:
            print("\n[*] Bridge stopped by operator.")
            return
        except Exception as exc:
            print(f"[!] Serial connection error on {port}: {exc}. Reconnecting in {backoff:.1f}s...")
            time.sleep(backoff)
            backoff = min(backoff * 2.0, 10.0)
        finally:
            if ser and ser.is_open:
                try:
                    ser.close()
                except Exception:
                    pass


if __name__ == "__main__":
    main()
