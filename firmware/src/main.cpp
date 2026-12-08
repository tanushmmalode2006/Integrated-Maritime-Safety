/**
 * Main ESP32 Embedded System Architecture
 * Integrated Safety & Fishing Advisory System
 * 
 * Developed by: The National Institute of Engineering (NIE), Mysuru
 * Department of Electronics & Communication Engineering
 * Project Team: Tanush M Malode, Skanda Bharadwaj H A, Shivani K G, Soundarya M S
 * Faculty Guide: Mr. Nitesh K A, Assistant Professor, ECE
 * 
 * CORE DESIGN PRINCIPLE:
 * "Critical safety decisions must execute locally on the boat.
 *  Internet connectivity must never be a prerequisite for GPS-based
 *  boundary checking and local warnings."
 */

#include <Arduino.h>
#include "config/device_config.h"
#include "include/system_types.h"
#include "gps/gps_manager.h"
#include "boundary/boundary_manager.h"
#include "alerts/alert_manager.h"
#include "display/display_manager.h"
#include "safety/safety_manager.h"
#include "communication/mqtt_manager.h"
#include "communication/sms_manager.h"
#include "communication/lora_manager.h"
#include "storage/local_storage.h"
#include "power/power_manager.h"

// System Subsystem Managers
GpsManager       gpsManager;
BoundaryManager  boundaryManager;
AlertManager     alertManager;
DisplayManager   displayManager;
SafetyManager    safetyManager;
MqttManager      mqttManager;
SmsManager       smsManager;
LoraManager      loraManager;
LocalStorage     localStorage;
PowerManager     powerManager;

// Timers and State Flags
uint32_t lastTelemetryPublishMs = 0;
uint32_t lastDisplayUpdateMs = 0;
bool pendingSmsSent = false;

// Shore Server Acknowledgement Callback
void onServerAck(const char* eventId) {
    Serial.printf("[SYSTEM] Server ACK verified for Event ID: %s\n", eventId);
    safetyManager.handleServerAck(eventId);
    localStorage.clearQueuedSos();
}

void setup() {
    Serial.begin(115200);
    delay(500);

    Serial.println(F("\n========================================================"));
    Serial.println(F("    INTEGRATED SAFETY & FISHING ADVISORY SYSTEM        "));
    Serial.println(F("    The National Institute of Engineering, Mysuru      "));
    Serial.println(F("    Department of Electronics & Communication Engg     "));
    Serial.println(F("========================================================"));
    Serial.printf("Device Booting: %s | Vessel: %s\n", HARDWARE_SERIAL_NO, VESSEL_NAME);

    // Initialize all hardware peripherals
    alertManager.begin();
    displayManager.begin();
    gpsManager.begin();
    boundaryManager.begin();
    safetyManager.begin();
    localStorage.begin();
    powerManager.begin();

    // Initialize cellular modem (A7670C) & LoRa (SX1262)
    smsManager.begin();
    loraManager.begin();

    // Initialize MQTT telemetry gateway with ACK callback
    mqttManager.begin(onServerAck);

    Serial.println(F("[SYSTEM] Local safety engine active. Boundary monitoring engaged."));
}

void loop() {
    uint32_t now = millis();

    // 1. Service GPS Sentence Stream
    gpsManager.update();
    bool gpsValid = gpsManager.hasValidFix();
    GeoCoordinate currentPos = gpsManager.getCurrentPosition();

    // 2. Local Independent Geofence Evaluation
    BoundaryAlertState boundaryState = boundaryManager.evaluate(currentPos, gpsValid);
    float distToBoundary = boundaryManager.getDistanceToBoundaryMeters();

    // 3. Timestamping
    char isoTimestamp[32];
    gpsManager.getIsoTimestamp(isoTimestamp, sizeof(isoTimestamp));

    // 4. Physical SOS Emergency Button & State Machine
    safetyManager.update(currentPos, gpsValid, isoTimestamp);
    bool sosActive = safetyManager.isSosActive();

    // 5. Local Acoustic & Visual Alert Actuators (Independent of Internet/Modem)
    alertManager.update(boundaryState, sosActive, false);

    // 6. Local High-Contrast OLED Dashboard Rendering (10Hz)
    if (now - lastDisplayUpdateMs >= 100) {
        lastDisplayUpdateMs = now;
        float batPct = powerManager.getBatteryPercentage();
        float speed = gpsManager.getSpeedKnots();
        uint8_t sats = gpsManager.getSatelliteCount();

        displayManager.renderDashboard(
            boundaryState,
            distToBoundary,
            speed,
            sats,
            gpsValid,
            sosActive,
            batPct,
            isoTimestamp
        );
    }

    // 7. Communication Gateway & Cloud Telemetry Publishing
    mqttManager.update();

    // Handle Active SOS Distress Transmission
    if (sosActive) {
        SosIncidentPacket sosPacket = safetyManager.getActiveSosPacket();

        if (sosPacket.status == STATUS_PENDING) {
            // Store locally in non-volatile flash first
            localStorage.queueSosIncident(sosPacket);

            // Channel A: MQTT over Cellular
            bool mqttDelivered = mqttManager.publishSos(sosPacket);

            // Channel B: Fallback direct SMS via A7670C if MQTT fails or on initial trigger
            if (!pendingSmsSent) {
                smsManager.sendEmergencySms(sosPacket);
                pendingSmsSent = true;
            }

            // Channel C: Experimental SX1262 LoRa transmission
            loraManager.transmitSosPacket(sosPacket);

            if (mqttDelivered) {
                Serial.println(F("[SOS] Transmission delivered to MQTT shore topic."));
            }
        }
    } else {
        pendingSmsSent = false;
    }

    // Normal Routine Telemetry Reporting (every 5 seconds)
    if (now - lastTelemetryPublishMs >= TELEMETRY_PUBLISH_INTERVAL_MS) {
        lastTelemetryPublishMs = now;

        VesselTelemetry telemetry;
        strncpy(telemetry.boat_id, VESSEL_BOAT_ID, sizeof(telemetry.boat_id) - 1);
        snprintf(telemetry.event_id, sizeof(telemetry.event_id), "TEL_%lu", now);
        strncpy(telemetry.timestamp_iso, isoTimestamp, sizeof(telemetry.timestamp_iso) - 1);
        telemetry.latitude = currentPos.latitude;
        telemetry.longitude = currentPos.longitude;
        telemetry.speed_knots = gpsManager.getSpeedKnots();
        telemetry.heading_deg = gpsManager.getHeadingDeg();
        telemetry.altitude_m = gpsManager.getAltitudeMeters();
        telemetry.satellites = gpsManager.getSatelliteCount();
        telemetry.hdop = gpsManager.getHdop();
        telemetry.gps_valid = gpsValid;
        telemetry.boundary_status = boundaryState;
        telemetry.distance_to_boundary_m = distToBoundary;
        telemetry.battery_percentage = powerManager.getBatteryPercentage();
        telemetry.comm_status = COMM_MODE_CELLULAR_MQTT;

        if (mqttManager.isConnected()) {
            mqttManager.publishTelemetry(telemetry);
        }

        // Experimental LoRa telemetry beacon
        loraManager.transmitExperimentalPacket(telemetry);
    }
}
