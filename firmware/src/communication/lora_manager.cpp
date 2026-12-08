#include "lora_manager.h"

LoraManager::LoraManager()
    : radioModule(PIN_LORA_NSS, PIN_LORA_DIO1, PIN_LORA_NRST, PIN_LORA_BUSY),
      radio(&radioModule),
      radioInitialized(false),
      lastRssi(-120),
      lastSnr(0.0f) {}

void LoraManager::begin() {
    SPI.begin(PIN_LORA_SCK, PIN_LORA_MISO, PIN_LORA_MOSI, PIN_LORA_NSS);

    int state = radio.begin(LORA_FREQUENCY_MHZ, 125.0, 9, 7, 0x12, LORA_TX_POWER_DBM, 8);
    if (state == RADIOLIB_ERR_NONE) {
        radioInitialized = true;
        Serial.println(F("[LoRa] SX1262 Core1262 Radio Initialized Successfully."));
    } else {
        Serial.printf("[LoRa] Warning: SX1262 Init Failed with code %d (Optional Experimental Adapter)\n", state);
    }
}

bool LoraManager::transmitExperimentalPacket(const VesselTelemetry& telemetry) {
    if (!radioInitialized) return false;

    // Pack binary compact frame for experimental telemetry relay
    uint8_t buffer[32];
    buffer[0] = 0xAA; // Preamble
    buffer[1] = 0x01; // Telemetry Type
    memcpy(&buffer[2], &telemetry.latitude, sizeof(double));
    memcpy(&buffer[10], &telemetry.longitude, sizeof(double));
    memcpy(&buffer[18], &telemetry.speed_knots, sizeof(float));
    buffer[22] = (uint8_t)telemetry.boundary_status;
    buffer[23] = telemetry.gps_valid ? 1 : 0;

    int state = radio.transmit(buffer, 24);
    return (state == RADIOLIB_ERR_NONE);
}

bool LoraManager::transmitSosPacket(const SosIncidentPacket& sos) {
    if (!radioInitialized) return false;

    char loraMsg[64];
    snprintf(loraMsg, sizeof(loraMsg), "SOS|%s|%.6f,%.6f|%s",
             sos.boat_id, sos.latitude, sos.longitude, sos.event_id);

    int state = radio.transmit((uint8_t*)loraMsg, strlen(loraMsg));
    return (state == RADIOLIB_ERR_NONE);
}

int LoraManager::getLastRssi() const {
    return lastRssi;
}

float LoraManager::getLastSnr() const {
    return lastSnr;
}
