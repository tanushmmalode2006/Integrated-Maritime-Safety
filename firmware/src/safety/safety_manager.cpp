#include "safety_manager.h"

SafetyManager::SafetyManager()
    : sosActive(false),
      lastButtonPressMs(0),
      lastRetryAttemptMs(0),
      lastButtonState(HIGH),
      eventCounter(1) {
    memset(&activeIncident, 0, sizeof(SosIncidentPacket));
}

void SafetyManager::begin() {
    pinMode(PIN_SOS_BUTTON, INPUT_PULLUP);
}

void SafetyManager::update(const GeoCoordinate& pos, bool gpsValid, const char* timestampIso) {
    // Read debounced physical SOS button
    bool reading = digitalRead(PIN_SOS_BUTTON);

    if (reading == LOW && lastButtonState == HIGH) {
        if (millis() - lastButtonPressMs > SOS_DEBOUNCE_MS) {
            lastButtonPressMs = millis();
            if (!sosActive) {
                triggerManualSos(EMERGENCY_VESSEL_DISTRESS, pos, gpsValid, timestampIso);
            }
        }
    }
    lastButtonState = reading;

    // Retry handling if pending or sent without acknowledgement
    if (sosActive && activeIncident.status != STATUS_ACKNOWLEDGED) {
        if (millis() - lastRetryAttemptMs > SOS_RETRY_INTERVAL_MS) {
            lastRetryAttemptMs = millis();
            activeIncident.retry_count++;
            if (activeIncident.retry_count > MAX_SOS_RETRY_COUNT) {
                activeIncident.status = STATUS_FAILED;
            }
        }
    }
}

bool SafetyManager::isSosActive() const {
    return sosActive;
}

SosIncidentPacket SafetyManager::getActiveSosPacket() const {
    return activeIncident;
}

void SafetyManager::triggerManualSos(
    EmergencyCategory category,
    const GeoCoordinate& pos,
    bool gpsValid,
    const char* timestampIso
) {
    sosActive = true;
    snprintf(activeIncident.event_id, sizeof(activeIncident.event_id), "EVT_%s_%04lu", VESSEL_BOAT_ID, eventCounter++);
    strncpy(activeIncident.boat_id, VESSEL_BOAT_ID, sizeof(activeIncident.boat_id) - 1);
    activeIncident.latitude = pos.latitude;
    activeIncident.longitude = pos.longitude;
    strncpy(activeIncident.timestamp_iso, timestampIso, sizeof(activeIncident.timestamp_iso) - 1);
    activeIncident.category = category;
    activeIncident.gps_valid = gpsValid;
    activeIncident.status = STATUS_PENDING;
    activeIncident.retry_count = 0;
    activeIncident.last_transmission_ms = millis();
    lastRetryAttemptMs = millis();

    Serial.printf("[SOS] EMERGENCY INITIATED! Event ID: %s at Lat: %f, Lon: %f\n",
                  activeIncident.event_id, activeIncident.latitude, activeIncident.longitude);
}

void SafetyManager::handleServerAck(const char* eventId) {
    if (sosActive && strcmp(activeIncident.event_id, eventId) == 0) {
        activeIncident.status = STATUS_ACKNOWLEDGED;
        Serial.printf("[SOS] ACKNOWLEDGED BY SHORE STATION: %s\n", eventId);
    }
}

void SafetyManager::clearSos() {
    sosActive = false;
    activeIncident.status = STATUS_ACKNOWLEDGED;
}
