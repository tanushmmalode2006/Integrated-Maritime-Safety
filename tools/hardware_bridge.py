#!/usr/bin/env python3
"""
USB-Serial Live Hardware Bridge for Integrated Safety & Fishing Advisory System
Connects physical ESP32 DevKit (CP2102) + NEO-6M + SIM800L over USB COM Port
directly to the Shore-Side Backend Server (http://localhost:5000).

Usage:
  python tools/hardware_bridge.py            # Auto-detects ESP32 COM port
  python tools/hardware_bridge.py COM5       # Connects to specific COM port
"""

import json
import sys
import time
import urllib.request
import urllib.error

try:
    import serial
    import serial.tools.list_ports
except ImportError:
    print("[ERROR] pyserial is not installed. Run: pip install pyserial")
    sys.exit(1)

BACKEND_BASE = "http://localhost:5000/api/hardware"
BAUD_RATE = 115200


def post_json(endpoint: str, payload: dict) -> dict | None:
    url = f"{BACKEND_BASE}/{endpoint}"
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=3) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.URLError as e:
        print(f" [HTTP ERR] Could not reach {url}: {e}")
        return None


def find_esp32_port() -> str | None:
    ports = list(serial.tools.list_ports.comports())
    if not ports:
        return None
    for p in ports:
        desc = (p.description or "").lower()
        if "cp210" in desc or "ch340" in desc or "uart" in desc or "usb" in desc:
            return p.device
    return ports[0].device


def main():
    print("================================================================")
    print("  ESP32 LIVE HARDWARE USB-SERIAL BRIDGE -> SHORE SERVER (5000)")
    print("  NIE Mysuru - Integrated Safety & Fishing Advisory System")
    print("================================================================")

    port = sys.argv[1] if len(sys.argv) > 1 else None

    while not port:
        port = find_esp32_port()
        if not port:
            print("[WAIT] No ESP32 USB COM port detected. Plug in your ESP32 via USB...")
            time.sleep(3)

    print(f"[SERIAL] Connecting to {port} at {BAUD_RATE} baud...")
    try:
        ser = serial.Serial(port, BAUD_RATE, timeout=1)
    except Exception as exc:
        print(f"[ERROR] Failed to open {port}: {exc}")
        print("Tip: Close Arduino Serial Monitor if it is currently open on this port.")
        sys.exit(1)

    print(f"[CONNECTED] Listening for HW_TELEMETRY / HW_SOS frames from {port}...\n")

    try:
        while True:
            raw = ser.readline().decode("utf-8", errors="ignore").strip()
            if not raw:
                continue

            if raw.startswith("HW_TELEMETRY:"):
                json_str = raw[len("HW_TELEMETRY:"):].strip()
                try:
                    payload = json.loads(json_str)
                    payload["comm_mode"] = "USB_SERIAL_BRIDGE"
                    res = post_json("telemetry", payload)
                    fix = "LOCKED" if payload.get("gps_valid") else "NO_FIX"
                    sats = payload.get("satellites", 0)
                    csq = payload.get("sim800l_csq", 99)
                    state = res.get("server_boundary_status", "?") if res else "OFFLINE"
                    print(
                        f"[LIVE] Boat={payload.get('boat_id')} | GPS={fix} "
                        f"({payload.get('latitude', 0):.5f}, {payload.get('longitude', 0):.5f}) "
                        f"Sats={sats} | SIM800L CSQ={csq} | State={state}"
                    )
                except json.JSONDecodeError as e:
                    print(f"[PARSE ERR] Invalid telemetry JSON: {e}")

            elif raw.startswith("HW_SOS:"):
                json_str = raw[len("HW_SOS:"):].strip()
                try:
                    payload = json.loads(json_str)
                    res = post_json("sos", payload)
                    print(f"🚨 [SOS FORWARDED] Event={res.get('event_id') if res else 'FAILED'}")
                except json.JSONDecodeError as e:
                    print(f"[PARSE ERR] Invalid SOS JSON: {e}")

            else:
                print(f"[ESP32] {raw}")

    except KeyboardInterrupt:
        print("\n[BRIDGE] Stopping USB-Serial bridge...")
    finally:
        ser.close()


if __name__ == "__main__":
    main()
