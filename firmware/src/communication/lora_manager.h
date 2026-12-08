#ifndef LORA_MANAGER_H
#define LORA_MANAGER_H

#include <Arduino.h>
#include <SPI.h>
#include <RadioLib.h>
#include "../../include/system_types.h"
#include "../config/device_config.h"

class LoraManager {
public:
    LoraManager();
    void begin();
    bool transmitExperimentalPacket(const VesselTelemetry& telemetry);
    bool transmitSosPacket(const SosIncidentPacket& sos);
    int getLastRssi() const;
    float getLastSnr() const;

private:
    Module radioModule;
    SX1262 radio;
    bool radioInitialized;
    int lastRssi;
    float lastSnr;
};

#endif // LORA_MANAGER_H
