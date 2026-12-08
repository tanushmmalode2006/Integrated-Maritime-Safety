# System Architecture & Technical Specifications
## Integrated Safety & Fishing Advisory System

### 1. Project Background & Institutional Identity
- **Institution:** The National Institute of Engineering (NIE), Mysuru  
- **Department:** Department of Electronics & Communication Engineering  
- **Motto:** *"Carve, Create, Conquer"*
- **Project Team:**
  - Tanush M Malode (4NI25EC166)
  - Skanda Bharadwaj H A (4NI25EC146)
  - Shivani K G (4NI25EC142)
  - Soundarya M S (4NI25EC150)
- **Faculty Guide:** Mr. Nitesh K A, Assistant Professor, ECE
- **Field Reference:** Coast Guard District No. 3 (Karnataka), ICGS Vikram, Dhakka Fishing Port (Mangalore)

---

### 2. High-Level Architectural Diagram
```
+-----------------------------------------------------------------------------------+
|                            VESSEL-SIDE EMBEDDED SYSTEM                            |
|                                                                                   |
|  +--------------------+        +---------------------+        +----------------+  |
|  | u-blox NEO-M8N GPS |------->|   ESP32 DevKit V1   |<-------| SOS Pushbutton |  |
|  | NMEA Sentence Stream|       | Dual-Core Xtensa LX6|        | Hardware Debounced|
|  +--------------------+        +----------+----------+        +----------------+  |
|                                           |                                       |
|               +---------------------------+---------------------------+           |
|               |                           |                           |           |
|               v                           v                           v           |
|     +-------------------+       +-------------------+       +-------------------+ |
|     |  Local Geofencing |       | Visual / Acoustic |       | Comm Queuing &    | |
|     |  Ray-Casting PIP  |       | SSD1306 OLED (I2C)|       | Non-Volatile NVS  | |
|     |  Hysteresis State |       | RGB LEDs & Buzzer |       | Telemetry Store   | |
|     +-------------------+       +-------------------+       +---------+---------+ |
|                                                                       |           |
|                                           +---------------------------+           |
|                                           |                                       |
|                                           v                                       |
|                        +-------------------------------------+                    |
|                        | Communication Adapters              |                    |
|                        | - SIMCom A7670C 4G LTE/GSM (UART)   |                    |
|                        | - Core1262 SX1262 LoRa (SPI) (Exp.) |                    |
|                        +------------------+------------------+                    |
+-------------------------------------------|---------------------------------------+
                                            |
                                            | GSM / GPRS / MQTT / LoRa Gateway
                                            v
+-----------------------------------------------------------------------------------+
|                            SHORE-SIDE CLOUD & EDGE INFRASTRUCTURE                 |
|                                                                                   |
|  +--------------------------+                      +--------------------------+   |
|  | Mosquitto MQTT Broker    |<-------------------->| Node.js / Express Core   |   |
|  | Port 1883 / WS 9001      |                      | TypeScript Telemetry Svc |   |
|  +--------------------------+                      +------------+-------------+   |
|                                                                 |                 |
|                                            +--------------------+----------------+
|                                            |                                     |
|                                            v                                     v
|                             +-----------------------------+       +--------------+
|                             | PostgreSQL 15 + PostGIS     |       | WebSocket Svc|
|                             | Relational & Spatial Store  |       | Broadcast    |
|                             +-----------------------------+       +-------+------+
+---------------------------------------------------------------------------|-------+
                                                                            |
                                                                            v
+-----------------------------------------------------------------------------------+
|                        TACTICAL MONITORING OPERATIONS DASHBOARD                   |
|                                                                                   |
|  - React 18 + TypeScript + Vite + Tailwind CSS                                    |
|  - Leaflet Nautical GIS Engine with Multi-Layer Overlays (Safe/Yellow/Red zones)   |
|  - Real-Time Fleet Telemetry (Live, Stale, Offline Indicators)                    |
|  - Incident Command Desk (SOS Acknowledgment, Audio-Visual Strobe, Audit Log)     |
|  - Historical GPS Track Playback with Speed & Heading Interpolation               |
|  - INCOIS Potential Fishing Zone (PFZ) & Coastal Severe Weather Overlays          |
+-----------------------------------------------------------------------------------+
```

---

### 3. Core Design Principles

1. **Local Determinism & Zero-Internet Safety Guarantee**
   - The ESP32 evaluates boat coordinates against stored polygonal geofences every 1000ms.
   - If cellular or LoRa links are completely lost, boundary detection, OLED plain-language alerts, RGB indicators, and buzzers continue uninterrupted.

2. **GPS Accuracy & Jitter Hysteresis**
   - Boundary transitions require 3 consecutive matching evaluations (or positional accuracy within horizontal dilution of precision thresholds) to prevent spurious alarms when hovering on boundary boundaries.
   - GPS loss displays explicit `GPS SIGNAL LOST` warning on OLED and dashboard; never defaults to `SAFE`.

3. **Advisory Truth & Non-Fabrication**
   - PFZ polygons represent oceanographic thermal fronts and chlorophyll concentrations from INCOIS. They do **not** claim fish detection or guarantee catches.
   - Weather warnings reflect calibrated thresholds (Beaufort scale / wind / wave height), clearly timestamped with advisory validity windows.

---

### 4. Technical Solutions for Operational Limitations & Field Boundaries

Based on findings from the field visit to Indian Coast Guard HQ Mangaluru, ICGS Vikram, and Dhakka Fishing Port:

| Operational Limitation | Ground Reality & Root Cause | Engineered Technical Solution |
|---|---|---|
| **1. Advisory Nature of PFZ** | PFZ maps sea-surface thermal fronts & chlorophyll-a, but cannot acoustic-detect subsurface schools. Crews rely on experienced skippers and divers. | (a) Ingest multi-spectral OCM-3 Chlorophyll & AVHRR SST via **INCOIS ERDDAP REST & OGC GeoServer** APIs.<br>(b) Implemented an **Empirical Catch-Feedback Correlation Engine**: skippers log crate counts per species (Mackerel, Sardine, Tuna) against GPS coordinates to generate a localized catch probability index over time.<br>(c) Filter advisories against 30m-75m bathymetric depth contours. |
| **2. LoRa Offshore Line-of-Sight Range** | Direct SX1262 LoRa transmission over water is strictly bound by antenna height (2-4m) & earth curvature to ~15-20km. Traditional craft fish 35-45km out. | (a) **Multi-Hop Boat-to-Boat Mesh Relay Network** (Meshtastic-compatible packet forwarding): distant boats repeat packets to intermediate craft, relaying telemetry 45-60km back to Dhakka Port Gateway.<br>(b) **Offshore Repeater Buoys**: Leverages the team's patented Smart Buoy Environmental Data Logger (Indian Patent App No: 202541033950) as mid-sea repeater nodes.<br>(c) SF8 / 250kHz tuning with 3-5 dBi fiberglass antennas to mitigate sea-surface multi-path fading. |
| **3. Cellular Modem A7670C Range** | 4G LTE/GSM towers provide 15-25km coastal coverage. Small motorized boats cannot afford ₹50,000+ satellite transponders. | (a) **Delay-Tolerant Store-and-Forward (DTN) Architecture**: ESP32 buffers boundary events and telemetry snapshots to Non-Volatile Flash (NVS) memory. Syncs automatically upon returning within tower range.<br>(b) Hardware serial bridge to **ISRO Nabhmitra / MSS Transponders** subsidized under Government of India PMMSY scheme.<br>(c) Peer-to-peer LoRa packet offloading to nearby mechanized trawlers with satellite uplinks. |
| **4. Maritime Boundary Coordinates** | Demonstrator coordinates are synthetic test polygons. Official IMBL requires legal delimitation. | (a) **Layered Maritime Jurisdictional Hierarchy**:<br>• *0–12 NM (Territorial Waters & KMFR Act 1986)*: Artisanal zone exclusive to traditional motorized boats to prevent trawler gear conflicts.<br>• *12–24 NM (Contiguous Zone)*: Coast Guard surveillance corridor.<br>• *Up to 200 NM (EEZ)*: Permitted under UNCLOS.<br>• *IMBL*: Bilateral delimitations.<br>(b) Over-the-Air (OTA) boundary dataset updates via MQTT/SMS. |
| **5. Search & Rescue Distress Dispatch** | Dashboard logs SOS, but cannot claim autonomous naval response without verified external dispatch. | (a) Strict adherence to **ITU-R M.493 Digital Selective Calling (DSC)** maritime distress formatting.<br>(b) Automated generation of formatted **Coast Guard MRCC SITREP (Situation Report)** with vessel identity, nature of distress, and GPS coordinates for direct dispatch to MRCC Mangalore / Mumbai.<br>(c) Two-way ACK protocol confirming to the crew that shore authorities have logged the incident. |

