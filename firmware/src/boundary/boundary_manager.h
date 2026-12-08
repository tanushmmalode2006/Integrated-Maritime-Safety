#ifndef BOUNDARY_MANAGER_H
#define BOUNDARY_MANAGER_H

#include <Arduino.h>
#include "../../include/system_types.h"
#include "../config/device_config.h"
#include "geofence_engine.h"

class BoundaryManager {
public:
    BoundaryManager();
    void begin();
    BoundaryAlertState evaluate(const GeoCoordinate& position, bool gpsValid);
    float getDistanceToBoundaryMeters() const;
    BoundaryAlertState getCurrentState() const;

private:
    BoundaryAlertState currentState;
    BoundaryAlertState candidateState;
    uint8_t candidateSampleCount;
    float lastDistanceMeters;

    // Configured Safe Zone Polygon Vertices (stored locally on flash)
    static const size_t SAFE_ZONE_VERTEX_COUNT = 6;
    GeoCoordinate safeZonePolygon[SAFE_ZONE_VERTEX_COUNT];
};

#endif // BOUNDARY_MANAGER_H
