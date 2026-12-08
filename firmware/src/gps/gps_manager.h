#ifndef GPS_MANAGER_H
#define GPS_MANAGER_H

#include <Arduino.h>
#include <TinyGPSPlus.h>
#include "../../include/system_types.h"
#include "../config/device_config.h"

class GpsManager {
public:
    GpsManager();
    void begin();
    void update();

    bool hasValidFix() const;
    GeoCoordinate getCurrentPosition() const;
    float getSpeedKnots() const;
    float getHeadingDeg() const;
    float getAltitudeMeters() const;
    uint8_t getSatelliteCount() const;
    float getHdop() const;
    uint32_t getLastFixAgeMs() const;
    void getIsoTimestamp(char* buffer, size_t maxLen) const;

private:
    TinyGPSPlus tinyGps;
    HardwareSerial gpsSerial;
    uint32_t lastValidSentenceMs;
    bool validFix;
};

#endif // GPS_MANAGER_H
