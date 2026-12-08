# Database Architecture & PostGIS Spatial Design
## Integrated Safety & Fishing Advisory System

### 1. Database Overview
The database layer uses **PostgreSQL 15** with **PostGIS 3.3** extensions for spatial data processing.
For development or offline environments without an active PostgreSQL service, the backend automatically transitions to an embedded in-memory spatial engine with zero operational downtime.

### 2. Entity-Relationship Schema & Table Specifications

```mermaid
erDiagram
    USERS ||--o{ AUDIT_LOGS : performs
    BOATS ||--o{ POSITIONS : emits
    BOATS ||--o{ BOAT_DEVICES : equipped_with
    BOATS ||--o{ SAFETY_EVENTS : triggers
    BOATS ||--o{ SOS_EVENTS : transmits
    BOATS ||--o{ COMMUNICATION_LOGS : logs
    BOUNDARIES ||--o{ SAFETY_EVENTS : evaluated_against

    BOATS {
        uuid id PK
        varchar boat_id UK
        varchar name
        varchar registration_number
        varchar category
        varchar owner_name
        varchar owner_phone
        numeric length_meters
        int crew_capacity
        varchar base_port
        varchar device_id
        boolean is_active
        timestamp created_at
    }

    POSITIONS {
        bigserial id PK
        varchar boat_id FK
        numeric latitude
        numeric longitude
        geometry geom
        numeric speed_knots
        numeric heading_deg
        numeric altitude_m
        int satellites
        boolean gps_valid
        numeric battery_pct
        varchar comm_mode
        varchar boundary_status
        numeric distance_to_boundary_m
        timestamp recorded_at
    }

    BOUNDARIES {
        uuid id PK
        varchar boundary_code UK
        varchar name
        varchar zone_type
        jsonb coordinates_json
        geometry geom_polygon
        numeric warning_buffer_meters
        boolean is_active
    }

    SOS_EVENTS {
        uuid id PK
        varchar event_id UK
        varchar boat_id FK
        numeric latitude
        numeric longitude
        varchar emergency_category
        varchar transmission_status
        varchar incident_status
        varchar delivery_channel
        timestamp recorded_at
        timestamp acknowledged_at
        varchar acknowledged_by
        timestamp resolved_at
        varchar resolved_by
        text resolution_notes
    }

    PFZ_ADVISORIES {
        uuid id PK
        varchar advisory_id UK
        varchar source
        varchar sector
        timestamp publication_date
        timestamp valid_until
        varchar category
        varchar depth_contour_range_m
        jsonb coordinates_json
        numeric data_freshness_hrs
        text disclaimer
    }
```

### 3. Spatial Indexing & Query Strategy
- Spatial columns use **GIST (Generalized Search Tree)** indexes:
  ```sql
  CREATE INDEX idx_positions_geom ON positions USING GIST (geom);
  CREATE INDEX idx_boundaries_geom ON boundaries USING GIST (geom_polygon);
  CREATE INDEX idx_pfz_geom ON pfz_advisories USING GIST (geom_polygon);
  ```
- PostGIS boundary evaluation query:
  ```sql
  SELECT b.boundary_code, b.name, b.zone_type,
         ST_Contains(b.geom_polygon, ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)) AS inside_zone,
         ST_Distance(b.geom_polygon::geography, ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)::geography) AS distance_meters
  FROM boundaries b
  WHERE b.is_active = true;
  ```
