#ifndef DISPLAY_MANAGER_H
#define DISPLAY_MANAGER_H

#include <Arduino.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include "../../include/system_types.h"
#include "../config/device_config.h"

class DisplayManager {
public:
    DisplayManager();
    void begin();
    void renderDashboard(
        BoundaryAlertState boundaryStatus,
        float distanceMeters,
        float speedKnots,
        uint8_t satellites,
        bool gpsValid,
        bool sosActive,
        float batteryPct,
        const char* timeIso
    );
    void renderEmergencyScreen(const char* categoryText, const char* statusText);

private:
    Adafruit_SSD1306 display;
    bool oledAvailable;
};

#endif // DISPLAY_MANAGER_H
