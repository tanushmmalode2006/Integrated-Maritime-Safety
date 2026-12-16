# Integrated Safety & Fishing Advisory System
### Complete Hardware-Integrated Maritime IoT & GIS Platform

**Developed by:**  
The National Institute of Engineering (NIE), Mysuru — Department of Electronics and Communication Engineering

**Project Team:**
- **Tanush M Malode** (`4NI25EC166`)
- **Sarabjot Singh** (`4NI25EC137`)
- **Shivani K G** (`4NI25EC142`)
- **Soundarya M S** (`4NI25EC150`)
- **Skanda Bharadwaj H A** (`4NI25EC146`)

**Faculty Guide:**  
Mr. Nitesh K A, Assistant Professor, Department of ECE

---

## Core Engineering Principle
> **"Critical maritime safety decisions must execute locally onboard the boat. Internet connectivity must never be a prerequisite for GPS boundary checking, audible warnings, or emergency preparation."**

Designed after field visits to **Indian Coast Guard Headquarters District No. 3 (Mangalore)**, **ICGS Vikram**, and **Dhakka Fishing Port**, this prototype targets smaller motorized and artisanal vessels (`5–6` crew) with affordable hardware (`ESP32`, `NEO-6M GPS`, `SH1106 OLED`, `SIM800L`, `DHT11`, `HC-SR04`, `Buzzer`, `KCD1-104 SOS Switch`) integrated with a full-stack coastal operations dashboard.

---

## Key Features Implemented

### 1. Boat-Side Embedded Node (`firmware/`)
- **Offline Geofencing & Hysteresis:** Ray-casting Point-in-Polygon + Haversine perimeter distance calculation executes 100% offline on ESP32 (`SAFE`, `APPROACHING_YELLOW`, `CRITICAL_RED`, `GPS_LOST`) with 3-sample hysteresis filtering.
- **Dual-Screen `SH1106` OLED:** Alternates between live safety/sensor telemetry and a dedicated **`FISH ZONE (INCOIS PFZ)`** navigation screen showing live compass direction, distance (`NM`), ETA, and relative steer cues.
- **Offline PFZ NVS Flash Cache (`Preferences`):** Stores the last received PFZ coordinates locally in ESP32 flash so the boat keeps calculating live distance and direction toward the zone even when sailing offline offshore.
- **Multi-Sensor Integration & Two-Way Control:** Reads `DHT11` cabin temperature/humidity, `HC-SR04` collision proximity (`< 25 cm` debounced), `KCD1-104` SOS switch / `BOOT` button, smart Active-HIGH/LOW buzzer polarity control (`BUZZER_INV`), and `GPS_DIAG` / automatic UART RX/TX recovery.
- **Dual Emergency SMS & Telemetry Paths:** Wi-Fi HTTPS (`POST /api/hardware/telemetry` & `/api/hardware/sos`), Chrome **Web Serial USB Bridge (`115200 bps`)**, optional **CircuitDigest Cloud SMS**, and **SIM800L 2G GSM** backup.

### 2. Multilingual Fisherman PFZ Guidance & Voice Alerts
- Translates nearest INCOIS PFZ thermal/chlorophyll front polygons into **simple fisherman guidance** from live GPS coordinates and sea-weather clearance.
- Supports **English, ಕನ್ನಡ (Kannada), ತುಳು (Tulu), हिन्दी (Hindi), and മലയാളം (Malayalam)** with interactive Web Speech audio readout (**Auto-Voice** in **Fisherman View**), live map guidance vector, and instant push to the vessel's OLED screen.

### 3. Shore-Side Command Dashboard & Backend (`backend/`, `frontend/`)
- **Satellite & Coastal Map:** Leaflet Esri satellite imagery, OpenSeaMap nautical seamarks, maritime zones, PFZ polygons, ICG patrol asset intercept vectors, and `LIVE / RECENT / STALE / OFFLINE` freshness classification.
- **Two-Way Live Hardware Link:** Monitor USB Serial + Wi-Fi ESP32 telemetry cards in real time and send remote commands (`Mute/Unmute Buzzer`, `Flip Buzzer Polarity`, `Desk Mode`, `Show PFZ on OLED`, `Clear SOS`) over USB or Wi-Fi queue.
- **ICG Operations & Audit Trails:** Station-based view (`DHQ-3 Mangalore`, `Dhakka Port`, `Karwar`, `Malpe`, `RHQ West`), SOS Incident Desk with acoustic alerts, historical GPS track playback, WebSocket (`ws`), embedded Aedes MQTT broker (`1883`), and PostGIS / embedded GIS fallback.

---

## Repository Structure
```text
integrated-maritime-safety/
├── firmware/
│   ├── arduino_sh1106_tracker/  # Complete Arduino IDE ESP32 firmware (+ secrets.example.h)
│   ├── arduino_live_tracker/    # Lightweight ESP32 + NEO-6M + SIM800L tracker sketch
│   └── src/, include/, test/    # Modular PlatformIO C++ firmware architecture
├── backend/                     # Node.js, TypeScript, Express, MQTT (Aedes), WebSocket, GIS tests
├── frontend/                    # React, TypeScript, Vite, Tailwind CSS, Leaflet, Recharts
├── database/                    # PostgreSQL + PostGIS schemas and synthetic coastal seeds
├── simulator/                   # Virtual vessel, GPS jitter, boundary & E2E test suite
├── infrastructure/              # Mosquitto config & container definitions
├── tools/                       # Python USB-Serial to REST bridge (hardware_bridge.py)
├── documentation/               # Architecture, API, MQTT, database & deployment docs
├── .env.example                 # Safe environment variable template
└── render.yaml                  # Single-service Render deployment blueprint
```

---

## Confidential Configuration & Security Notice

Personal credentials are excluded from Git tracking via `.gitignore`:
- **Firmware Secrets (`firmware/arduino_sh1106_tracker/secrets.h`):** Copy `secrets.example.h` to `secrets.h` and fill in your Wi-Fi credentials, server URL, CircuitDigest API key, and phone number. *(If `secrets.h` is omitted, the sketch compiles cleanly against `secrets.example.h`.)*
- **Server Secrets (`.env`):** Copy `.env.example` to `.env` before configuring `JWT_SECRET`, `DATABASE_URL`, or `CIRCUITDIGEST_API_KEY`.

---

## Quick Start (Local Development)

```bash
# 1. Install dependencies across backend, frontend & simulator
npm run install:all

# 2. Run automated unit & integration tests
npm test

# 3. Start backend + frontend in separate terminals (or run start-all.ps1 on Windows)
npm run dev:backend
npm run dev:frontend
```

- Dashboard: `http://localhost:5173`
- Backend REST & Embedded MQTT Broker: `http://localhost:5000` (`mqtt://localhost:1883`)

---

## Operational Limitations & Research Boundaries
- **PFZ Advisory Nature:** PFZ polygons represent satellite thermal/chlorophyll convergence fronts and provide navigation guidance only; they do not perform sonar fish detection or guarantee catch.
- **Offshore Communications:** `SIM800L` relies on 2G cellular coverage (not satellite), and `SX1262 LoRa` is modeled for controlled range experiments.
- **Synthetic Demonstration Boundaries:** Seeded maritime zones are synthetic test polygons for the Karnataka coastline and do not claim legal authority over official International Maritime Boundary Lines (IMBL) or direct Coast Guard dispatch.
