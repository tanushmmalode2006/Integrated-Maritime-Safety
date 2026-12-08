# MQTT Protocol & Telemetry Specification
## Integrated Safety & Fishing Advisory System

### 1. Topic Hierarchy
```
maritime/
├── boats/
│   └── {boatId}/
│       ├── telemetry     (QoS 1) - Vessel GPS, speed, course & battery
│       ├── position      (QoS 0) - High-frequency coordinate stream
│       ├── boundary      (QoS 1) - Geofence transition alerts
│       ├── sos           (QoS 2) - Critical emergency distress alert
│       ├── health        (QoS 0) - Diagnostics & modem signal stats
│       └── ack           (QoS 1) - Shore station delivery receipt
└── advisories/
    ├── weather           (QoS 1) - Marine squall & wave alerts
    └── pfz               (QoS 1) - INCOIS potential fishing zone updates
```

### 2. Message Schemas

#### A. Vessel Routine Telemetry
**Topic:** `maritime/boats/{boatId}/telemetry`  
**Payload Format:**
```json
{
  "boat_id": "BOAT_001",
  "event_id": "TEL_100234",
  "timestamp": "2026-11-24T12:00:00Z",
  "latitude": 12.895000,
  "longitude": 74.685000,
  "speed": 5.2,
  "heading": 285.0,
  "altitude": 1.5,
  "satellites": 10,
  "hdop": 0.9,
  "gps_valid": true,
  "boundary_status": "SAFE",
  "distance_to_boundary_m": 3200,
  "battery_percentage": 84.5,
  "communication_status": "CELLULAR_MQTT"
}
```

#### B. Emergency SOS Incident Alert
**Topic:** `maritime/boats/{boatId}/sos`  
**Payload Format:**
```json
{
  "boat_id": "BOAT_001",
  "event_id": "EVT_BOAT_001_0001",
  "timestamp": "2026-11-24T12:05:00Z",
  "latitude": 12.895000,
  "longitude": 74.685000,
  "emergency_category": "VESSEL_DISTRESS",
  "gps_valid": true,
  "battery_percentage": 84.5,
  "delivery_channel": "CELLULAR_MQTT"
}
```

#### C. Shore Station Acknowledgement (ACK)
**Topic:** `maritime/boats/{boatId}/ack`  
**Payload Format:**
```json
{
  "ack_for_event_id": "EVT_BOAT_001_0001",
  "boat_id": "BOAT_001",
  "server_timestamp": "2026-11-24T12:05:01Z",
  "status": "RECEIVED_AND_QUEUED_BY_SHORE_STATION"
}
```
*When received by the ESP32, the local safety state switches from `STATUS_PENDING` to `STATUS_ACKNOWLEDGED`, and the non-volatile queue entry is cleared.*
