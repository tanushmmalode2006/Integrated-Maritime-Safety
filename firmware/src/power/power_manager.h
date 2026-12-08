#ifndef POWER_MANAGER_H
#define POWER_MANAGER_H

#include <Arduino.h>
#include "../config/device_config.h"

class PowerManager {
public:
    PowerManager();
    void begin();
    float getBatteryVoltage();
    float getBatteryPercentage();
    bool isLowBattery();

private:
    float lastVoltage;
    float lastPercentage;
    uint32_t lastReadMs;
};

#endif // POWER_MANAGER_H
