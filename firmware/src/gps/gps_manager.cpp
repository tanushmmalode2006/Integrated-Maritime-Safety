#include "gps_manager.h"

GpsManager::GpsManager() 
    : gpsSerial(2), lastValidSentenceMs(0), validFix(false) {}

void GpsManager::begin() {
    gpsSerial.begin(GPS_BAUD_RATE, SERIAL_8N1, PIN_GPS_RX, PIN_GPS_TX);
}

void GpsManager::update() {
    while (gpsSerial.available() > 0) {
        char c = gpsSerial.read();
        tinyGps.encode(c);
    }

    if (tinyGps.location.isValid() && tinyGps.location.age() < 5000) {
        validFix = true;
        lastValidSentenceMs = millis();
    } else {
        if (millis() - lastValidSentenceMs > GPS_FIX_TIMEOUT_MS) {
            validFix = false;
        }
    }
}

bool GpsManager::hasValidFix() const {
    return validFix;
}

GeoCoordinate GpsManager::getCurrentPosition() const {
    GeoCoordinate coord;
    if (validFix && tinyGps.location.isValid()) {
        coord.latitude = tinyGps.location.lat();
        coord.longitude = tinyGps.location.lng();
    } else {
        coord.latitude = 0.0;
        coord.longitude = 0.0;
    }
    return coord;
}

float GpsManager::getSpeedKnots() const {
    return tinyGps.speed.isValid() ? (float)tinyGps.speed.knots() : 0.0f;
}

float GpsManager::getHeadingDeg() const {
    return tinyGps.course.isValid() ? (float)tinyGps.course.deg() : 0.0f;
}

float GpsManager::getAltitudeMeters() const {
    return tinyGps.altitude.isValid() ? (float)tinyGps.altitude.meters() : 0.0f;
}

uint8_t GpsManager::getSatelliteCount() const {
    return tinyGps.satellites.isValid() ? (uint8_t)tinyGps.satellites.value() : 0;
}

float GpsManager::getHdop() const {
    return tinyGps.hdop.isValid() ? (float)tinyGps.hdop.hdop() : 99.9f;
}

uint32_t GpsManager::getLastFixAgeMs() const {
    return tinyGps.location.isValid() ? tinyGps.location.age() : 0xFFFFFFFF;
}

void GpsManager::getIsoTimestamp(char* buffer, size_t maxLen) const {
    if (tinyGps.date.isValid() && tinyGps.time.isValid()) {
        snprintf(buffer, maxLen, "%04d-%02d-%02dT%02d:%02d:%02dZ",
                 tinyGps.date.year(), tinyGps.date.month(), tinyGps.date.day(),
                 tinyGps.time.hour(), tinyGps.time.minute(), tinyGps.time.second());
    } else {
        snprintf(buffer, maxLen, "1970-01-01T00:00:00Z");
    }
}
