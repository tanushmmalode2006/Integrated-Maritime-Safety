#include "power_manager.h"

PowerManager::PowerManager()
    : lastVoltage(4.1f), lastPercentage(95.0f), lastReadMs(0) {}

void PowerManager::begin() {
    pinMode(PIN_BATTERY_ADC, INPUT);
}

float PowerManager::getBatteryVoltage() {
    uint32_t now = millis();
    if (now - lastReadMs > 3000 || lastReadMs == 0) {
        lastReadMs = now;
        int raw = analogRead(PIN_BATTERY_ADC);
        // ESP32 ADC: 0-4095 corresponds to ~0-3.3V
        float pinVoltage = (raw / 4095.0f) * 3.3f;
        lastVoltage = pinVoltage * BATTERY_VOLTAGE_DIVIDER;

        // Clamp realistic 1S Li-Ion or 12V marine auxiliary range (mapped to 3.2V - 4.2V scale)
        if (lastVoltage < 3.0f) lastPercentage = 5.0f;
        else if (lastVoltage > 4.2f) lastPercentage = 100.0f;
        else lastPercentage = ((lastVoltage - 3.2f) / 1.0f) * 100.0f;
    }
    return lastVoltage;
}

float PowerManager::getBatteryPercentage() {
    getBatteryVoltage();
    return lastPercentage;
}

bool PowerManager::isLowBattery() {
    return getBatteryPercentage() < 20.0f;
}
