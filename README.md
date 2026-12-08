# Integrated Safety & Fishing Advisory System
## Complete Hardware-Integrated Software Ecosystem

**Developed by:**  
The National Institute of Engineering (NIE), Mysuru  
Department of Electronics and Communication Engineering  

**Project Team:**
- Tanush M Malode (4NI25EC166)
- Skanda Bharadwaj H A (4NI25EC146)
- Shivani K G (4NI25EC142)
- Soundarya M S (4NI25EC150)

**Faculty Guide:**  
Mr. Nitesh K A, Assistant Professor, Department of ECE

---

### Core Philosophy
> **"Critical safety decisions must execute locally on the boat. Internet connectivity must never be a prerequisite for GPS-based boundary checking and local warnings."**

### Ground Realities & Design Context
Based on field visits to **Indian Coast Guard Headquarters District No. 3 (Karnataka)**, **ICGS Vikram**, and **Dhakka Fishing Port, Mangalore**:
- Focus on smaller, motorized and traditional vessels (5–6 crew members) who lack expensive satellite transponders (quoted at ₹50,000+ for large vessels).
- Provides offline local boundary protection against inadvertent crossing of maritime boundaries (such as the IMBL / Sir Creek / restricted zones).
- Multi-channel warnings: Onboard 128x64 OLED display, high-visibility RGB LEDs, audible tone buzzer, plus shore-side reporting over cellular (A7670C) and experimental LoRa (SX1262).
- Potential Fishing Zone (PFZ) data treated strictly as **advisory intelligence** (chlorophyll/SST oceanic thermal fronts from INCOIS), **not fish detection or a guarantee of catch**.

---

### Monorepo Structure
```
integrated-maritime-safety/
├── firmware/          # PlatformIO C++ firmware for ESP32 DevKit V1
├── backend/           # Node.js + TypeScript + Express + MQTT + WebSocket + PostGIS
├── frontend/          # React + Vite + Tailwind CSS + Leaflet Ops Center
├── database/          # PostgreSQL migrations, schema, and synthetic Arabian Sea seeds
├── simulator/         # Fleet simulator, GPS generator & SOS tester
├── infrastructure/    # Mosquitto configs, Dockerfiles, docker-compose
└── documentation/     # Complete architectural & operational guides
```

### Quick Start
1. Install dependencies:
   ```bash
   npm run install:all
   ```
2. Start the Backend (includes embedded MQTT & PostGIS fallback engine if DB is offline):
   ```bash
   npm run dev:backend
   ```
3. Start the Operations Dashboard:
   ```bash
   npm run dev:frontend
   ```
4. Start the Virtual Fleet Simulator:
   ```bash
   npm run dev:simulator
   ```
