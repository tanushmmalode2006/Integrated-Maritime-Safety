#ifndef SAFETY_MANAGER_H
#define SAFETY_MANAGER_H

#include <Arduino.h>
#include "../../include/system_types.h"
#include "../config/device_config.h"

class SafetyManager {
public:
    SafetyManager();
    void begin();
    void update(const GeoCoordinate& pos, bool gpsValid, const char* timestampIso);

    bool isSosActive() const;
    SosIncidentPacket getActiveSosPacket() const;
    void triggerManualSos(EmergencyCategory category, const GeoCoordinate& pos, bool gpsValid, const char* timestampIso);
    void handleServerAck(const char* eventId);
    void clearSos();

private:
    bool sosActive;
    SosIncidentPacket activeIncident;
    uint32_t lastButtonPressMs;
    uint32_t lastRetryAttemptMs;
    bool lastButtonState;
    uint32_t eventCounter;
};

#endif // SAFETY_MANAGER_H
