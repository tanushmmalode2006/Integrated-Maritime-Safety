#ifndef SYSTEM_TYPES_H
#define SYSTEM_TYPES_H

#include <Arduino.h>

// Boundary Classification States
enum BoundaryAlertState {
    BOUNDARY_STATE_SAFE = 0,         // Inside permitted fishing zone
    BOUNDARY_STATE_APPROACHING = 1,   // In warning buffer zone (Yellow)
    BOUNDARY_STATE_CRITICAL = 2,     // Boundary crossed or critical exclusion (Red)
    BOUNDARY_STATE_GPS_LOST = 3      // GPS fix unavailable
};

// Emergency Categories for SOS Events
enum EmergencyCategory {
    EMERGENCY_MEDICAL = 0,
    EMERGENCY_ENGINE_FAILURE = 1,
    EMERGENCY_VESSEL_DISTRESS = 2,
    EMERGENCY_MAN_OVERBOARD = 3,
    EMERGENCY_OTHER = 4
};

// Transmission Delivery Status
enum DeliveryStatus {
    STATUS_PENDING = 0,
    STATUS_SENT = 1,
    STATUS_ACKNOWLEDGED = 2,
    STATUS_FAILED = 3
};

// Communication Channel Active Mode
enum CommChannelMode {
    COMM_MODE_CELLULAR_MQTT = 0,
    COMM_MODE_SMS = 1,
    COMM_MODE_LORA_EXPERIMENTAL = 2,
    COMM_MODE_OFFLINE_STORE = 3
};

// 2D Geodetic Coordinate Point
struct GeoCoordinate {
    double latitude;
    double longitude;
};

// Telemetry Snapshot
struct VesselTelemetry {
    char boat_id[24];
    char event_id[36];
    char timestamp_iso[30];
    double latitude;
    double longitude;
    float speed_knots;
    float heading_deg;
    float altitude_m;
    uint8_t satellites;
    float hdop;
    bool gps_valid;
    BoundaryAlertState boundary_status;
    float distance_to_boundary_m;
    float battery_percentage;
    CommChannelMode comm_status;
};

// SOS Incident Packet
struct SosIncidentPacket {
    char event_id[36];
    char boat_id[24];
    double latitude;
    double longitude;
    char timestamp_iso[30];
    EmergencyCategory category;
    bool gps_valid;
    DeliveryStatus status;
    uint8_t retry_count;
    uint32_t last_transmission_ms;
};

#endif // SYSTEM_TYPES_H
