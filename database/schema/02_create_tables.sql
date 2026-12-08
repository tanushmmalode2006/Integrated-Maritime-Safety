-- Phase 2: Complete Relational & Spatial Database Schema
-- Integrated Safety & Fishing Advisory System
-- NIE Mysuru - Dept of ECE

-- 1. USERS TABLE
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('ADMIN', 'OPERATOR', 'BOAT_OWNER')),
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE,
    phone VARCHAR(20),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. BOATS TABLE
CREATE TABLE IF NOT EXISTS boats (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    boat_id VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    registration_number VARCHAR(50),
    category VARCHAR(30) NOT NULL CHECK (category IN ('TRADITIONAL_MOTORIZED', 'MECHANIZED_TRAWLER', 'GILLNETTER', 'FIBER_BOAT', 'PURSE_SEINER')),
    owner_name VARCHAR(100) NOT NULL,
    owner_phone VARCHAR(20) NOT NULL,
    length_meters NUMERIC(5, 2),
    crew_capacity INT DEFAULT 6,
    base_port VARCHAR(100) DEFAULT 'Dhakka Fishing Port, Mangalore',
    device_id VARCHAR(50) UNIQUE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. BOAT DEVICES TABLE
CREATE TABLE IF NOT EXISTS boat_devices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    device_id VARCHAR(50) UNIQUE NOT NULL,
    boat_id VARCHAR(50) REFERENCES boats(boat_id) ON DELETE SET NULL,
    hardware_version VARCHAR(50) DEFAULT 'ESP32_V1_A7670C_SX1262',
    esp32_mac VARCHAR(30),
    modem_imei VARCHAR(30),
    lora_dev_eui VARCHAR(30),
    fw_version VARCHAR(20) DEFAULT 'v1.0.0',
    battery_support BOOLEAN DEFAULT TRUE,
    is_active BOOLEAN DEFAULT TRUE,
    last_heartbeat TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. POSITIONS TABLE (Time-series GPS coordinates with Spatial Index)
CREATE TABLE IF NOT EXISTS positions (
    id BIGSERIAL PRIMARY KEY,
    boat_id VARCHAR(50) NOT NULL REFERENCES boats(boat_id) ON DELETE CASCADE,
    latitude NUMERIC(10, 7) NOT NULL,
    longitude NUMERIC(10, 7) NOT NULL,
    geom GEOMETRY(Point, 4326),
    speed_knots NUMERIC(5, 2) DEFAULT 0.0,
    heading_deg NUMERIC(5, 2) DEFAULT 0.0,
    altitude_m NUMERIC(6, 2) DEFAULT 0.0,
    hdop NUMERIC(4, 2) DEFAULT 1.0,
    satellites INT DEFAULT 0,
    gps_valid BOOLEAN NOT NULL DEFAULT TRUE,
    battery_pct NUMERIC(5, 2),
    comm_mode VARCHAR(20) DEFAULT 'CELLULAR_MQTT' CHECK (comm_mode IN ('CELLULAR_MQTT', 'LORA_SX1262', 'SMS_FALLBACK', 'OFFLINE_STORE_FORWARD')),
    boundary_status VARCHAR(20) DEFAULT 'SAFE' CHECK (boundary_status IN ('SAFE', 'APPROACHING_YELLOW', 'CRITICAL_RED', 'GPS_LOST')),
    distance_to_boundary_m NUMERIC(10, 2),
    recorded_at TIMESTAMP WITH TIME ZONE NOT NULL,
    received_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_positions_boat_recorded ON positions (boat_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_positions_geom ON positions USING GIST (geom);

-- 5. BOUNDARIES TABLE (Geofence definition polygons)
CREATE TABLE IF NOT EXISTS boundaries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    boundary_code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    region VARCHAR(100) DEFAULT 'Karnataka Coastal Waters',
    zone_type VARCHAR(30) NOT NULL CHECK (zone_type IN ('SAFE_FISHING_ZONE', 'WARNING_BUFFER_ZONE', 'RESTRICTED_BORDER_ZONE', 'SYNTHETIC_TEST_BOUNDARY')),
    coordinates_json JSONB NOT NULL,
    geom_polygon GEOMETRY(Polygon, 4326),
    warning_buffer_meters NUMERIC(8, 2) DEFAULT 1000.0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_boundaries_geom ON boundaries USING GIST (geom_polygon);

-- 6. SAFETY EVENTS TABLE
CREATE TABLE IF NOT EXISTS safety_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    boat_id VARCHAR(50) NOT NULL REFERENCES boats(boat_id) ON DELETE CASCADE,
    event_type VARCHAR(30) NOT NULL CHECK (event_type IN ('BOUNDARY_YELLOW', 'BOUNDARY_RED', 'BOUNDARY_SAFE_RESTORED', 'GPS_SIGNAL_LOST', 'SEVERE_WEATHER_ALERT', 'BATTERY_LOW')),
    severity VARCHAR(20) NOT NULL CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    latitude NUMERIC(10, 7),
    longitude NUMERIC(10, 7),
    distance_to_boundary_m NUMERIC(10, 2),
    description TEXT NOT NULL,
    recorded_at TIMESTAMP WITH TIME ZONE NOT NULL,
    acknowledged BOOLEAN DEFAULT FALSE,
    acknowledged_by VARCHAR(100),
    acknowledged_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_safety_events_boat ON safety_events (boat_id, recorded_at DESC);

-- 7. SOS EVENTS TABLE
CREATE TABLE IF NOT EXISTS sos_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id VARCHAR(50) UNIQUE NOT NULL,
    boat_id VARCHAR(50) NOT NULL REFERENCES boats(boat_id) ON DELETE CASCADE,
    latitude NUMERIC(10, 7) NOT NULL,
    longitude NUMERIC(10, 7) NOT NULL,
    geom GEOMETRY(Point, 4326),
    emergency_category VARCHAR(30) NOT NULL CHECK (emergency_category IN ('MEDICAL_EMERGENCY', 'ENGINE_FAILURE', 'VESSEL_DISTRESS', 'MAN_OVERBOARD', 'COLLISION_DAMAGE', 'OTHER')),
    transmission_status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (transmission_status IN ('PENDING', 'SENT', 'ACKNOWLEDGED', 'FAILED')),
    incident_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (incident_status IN ('ACTIVE', 'ACKNOWLEDGED', 'UNDER_INVESTIGATION', 'RESOLVED')),
    delivery_channel VARCHAR(30) DEFAULT 'CELLULAR_MQTT' CHECK (delivery_channel IN ('CELLULAR_MQTT', 'SMS_A7670C', 'LORA_SX1262', 'SIMULATED')),
    gps_valid BOOLEAN DEFAULT TRUE,
    battery_pct NUMERIC(5, 2),
    recorded_at TIMESTAMP WITH TIME ZONE NOT NULL,
    acknowledged_at TIMESTAMP WITH TIME ZONE,
    acknowledged_by VARCHAR(100),
    resolved_at TIMESTAMP WITH TIME ZONE,
    resolved_by VARCHAR(100),
    resolution_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_sos_events_status ON sos_events (incident_status, recorded_at DESC);

-- 8. POTENTIAL FISHING ZONE (PFZ) ADVISORIES TABLE
CREATE TABLE IF NOT EXISTS pfz_advisories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    advisory_id VARCHAR(50) UNIQUE NOT NULL,
    source VARCHAR(50) DEFAULT 'INCOIS_SIMULATED_FEED',
    sector VARCHAR(100) DEFAULT 'Karnataka Coast (Mangalore to Karwar)',
    publication_date TIMESTAMP WITH TIME ZONE NOT NULL,
    valid_until TIMESTAMP WITH TIME ZONE NOT NULL,
    category VARCHAR(50) DEFAULT 'CHLOROPHYLL_SST_FRONT',
    depth_contour_range_m VARCHAR(50) DEFAULT '30m - 75m',
    bearing_from_port_deg NUMERIC(5, 1),
    distance_from_port_km NUMERIC(6, 1),
    coordinates_json JSONB NOT NULL,
    geom_polygon GEOMETRY(Polygon, 4326),
    data_freshness_hrs NUMERIC(5, 1),
    disclaimer TEXT DEFAULT 'PFZ advisory provides oceanic convergence front locations and does NOT detect fish or guarantee catch.',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_pfz_geom ON pfz_advisories USING GIST (geom_polygon);

-- 9. WEATHER FORECASTS TABLE
CREATE TABLE IF NOT EXISTS weather_forecasts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    forecast_id VARCHAR(50) UNIQUE NOT NULL,
    region VARCHAR(100) DEFAULT 'South Karnataka Maritime Sector',
    source VARCHAR(50) DEFAULT 'IMD_INCOIS_SIMULATED',
    severity VARCHAR(20) NOT NULL CHECK (severity IN ('LOW', 'MODERATE', 'HIGH', 'CRITICAL')),
    wind_speed_knots NUMERIC(5, 2),
    wind_direction_deg NUMERIC(5, 2),
    wave_height_m NUMERIC(4, 2),
    sea_condition VARCHAR(50),
    advisory_text TEXT NOT NULL,
    published_at TIMESTAMP WITH TIME ZONE NOT NULL,
    valid_from TIMESTAMP WITH TIME ZONE NOT NULL,
    valid_until TIMESTAMP WITH TIME ZONE NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 10. DEVICE HEALTH TABLE
CREATE TABLE IF NOT EXISTS device_health (
    id BIGSERIAL PRIMARY KEY,
    device_id VARCHAR(50) NOT NULL,
    boat_id VARCHAR(50) REFERENCES boats(boat_id) ON DELETE CASCADE,
    battery_voltage NUMERIC(4, 2),
    battery_percentage NUMERIC(5, 2),
    cpu_temp_c NUMERIC(4, 1),
    free_heap_bytes INT,
    uptime_sec BIGINT,
    mqtt_reconnects INT DEFAULT 0,
    lora_rssi INT,
    lora_snr NUMERIC(4, 1),
    cellular_csq INT,
    recorded_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_device_health_device ON device_health (device_id, recorded_at DESC);

-- 11. COMMUNICATION LOGS TABLE
CREATE TABLE IF NOT EXISTS communication_logs (
    id BIGSERIAL PRIMARY KEY,
    boat_id VARCHAR(50),
    channel VARCHAR(20) NOT NULL CHECK (channel IN ('MQTT', 'SMS', 'LORA', 'WEBSOCKET')),
    direction VARCHAR(10) NOT NULL CHECK (direction IN ('INBOUND', 'OUTBOUND')),
    topic_or_destination VARCHAR(255),
    payload_json JSONB,
    qos INT DEFAULT 0,
    status VARCHAR(20) DEFAULT 'SUCCESS' CHECK (status IN ('SUCCESS', 'RETRY', 'FAILED')),
    recorded_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_comm_logs_boat ON communication_logs (boat_id, recorded_at DESC);

-- 12. AUDIT LOGS TABLE
CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    username VARCHAR(50),
    action VARCHAR(100) NOT NULL,
    target_entity VARCHAR(50) NOT NULL,
    target_id VARCHAR(100),
    details_json JSONB,
    ip_address VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs (created_at DESC);
