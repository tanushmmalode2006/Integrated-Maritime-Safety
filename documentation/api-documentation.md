# REST API Reference
## Integrated Safety & Fishing Advisory System

Base URL: `http://localhost:5000/api`

### 1. Fleet & Telemetry Endpoints

#### `GET /api/boats`
Returns list of registered vessels with their latest calculated telemetry.
- **Response `200 OK`**:
```json
{
  "boats": [
    {
      "boat_id": "BOAT_001",
      "name": "Sagar Kanya",
      "registration_number": "IND-KA-01-MM-1024",
      "category": "TRADITIONAL_MOTORIZED",
      "owner_name": "Sanjeeva Mendon",
      "owner_phone": "+91-9845012345",
      "latest_position": {
        "latitude": 12.895000,
        "longitude": 74.685000,
        "speed_knots": 5.2,
        "heading_deg": 285.0,
        "boundary_status": "SAFE",
        "battery_pct": 84.5
      }
    }
  ],
  "count": 1
}
```

#### `GET /api/boats/:id/track`
Returns historical breadcrumb GPS points for time playback.
- **Query Params**: `limit` (default: 200)
- **Response `200 OK`**:
```json
{
  "boat_id": "BOAT_001",
  "track": [
    {
      "latitude": 12.895,
      "longitude": 74.685,
      "speed_knots": 5.2,
      "heading_deg": 285.0,
      "recorded_at": "2026-11-24T12:00:00Z"
    }
  ],
  "point_count": 1
}
```

---

### 2. SOS Emergency Endpoints

#### `POST /api/sos/trigger`
Simulates or logs an incoming emergency distress event.
- **Request Body**:
```json
{
  "boat_id": "BOAT_001",
  "latitude": 12.8950,
  "longitude": 74.6850,
  "emergency_category": "ENGINE_FAILURE"
}
```
- **Response `201 Created`**:
```json
{
  "sos_event": {
    "event_id": "SOS_1732450000",
    "boat_id": "BOAT_001",
    "incident_status": "ACTIVE",
    "transmission_status": "ACKNOWLEDGED"
  },
  "message": "SOS event registered and broadcasted"
}
```

#### `PATCH /api/sos/:id/status`
Updates operator incident status with full audit trail.
- **Request Body**:
```json
{
  "status": "ACKNOWLEDGED",
  "resolution_notes": "Coast Guard Station Mangalore informed. Patrol boat diverted."
}
```
- **Response `200 OK`**: Updated incident record.

---

### 3. Weather & PFZ Intelligence

#### `GET /api/weather`
Returns active coastal marine weather forecasts and sea state severity.

#### `GET /api/pfz`
Returns current INCOIS Potential Fishing Zone polygons and depth contours.

#### `GET /api/dashboard/summary`
Returns top fleet statistics (total boats, live count, stale count, active SOS, caution/critical boundary alerts).
