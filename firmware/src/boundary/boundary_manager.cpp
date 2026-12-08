#include "boundary_manager.h"

BoundaryManager::BoundaryManager()
    : currentState(BOUNDARY_STATE_GPS_LOST),
      candidateState(BOUNDARY_STATE_GPS_LOST),
      candidateSampleCount(0),
      lastDistanceMeters(0.0f) {

    // Seed realistic synthetic safe coastal fishing zone (South Karnataka / Mangalore Sector)
    safeZonePolygon[0] = { 12.75, 74.75 };
    safeZonePolygon[1] = { 12.75, 74.50 };
    safeZonePolygon[2] = { 13.15, 74.45 };
    safeZonePolygon[3] = { 13.15, 74.70 };
    safeZonePolygon[4] = { 12.85, 74.83 };
    safeZonePolygon[5] = { 12.75, 74.75 };
}

void BoundaryManager::begin() {
    currentState = BOUNDARY_STATE_GPS_LOST;
    candidateState = BOUNDARY_STATE_GPS_LOST;
    candidateSampleCount = 0;
}

BoundaryAlertState BoundaryManager::evaluate(const GeoCoordinate& position, bool gpsValid) {
    BoundaryAlertState rawState;

    if (!gpsValid || position.latitude == 0.0 || position.longitude == 0.0) {
        rawState = BOUNDARY_STATE_GPS_LOST;
        lastDistanceMeters = -1.0f;
    } else {
        bool inside = GeofenceEngine::isPointInPolygon(position, safeZonePolygon, SAFE_ZONE_VERTEX_COUNT);
        double dist = GeofenceEngine::minDistanceToPolygonPerimeter(position, safeZonePolygon, SAFE_ZONE_VERTEX_COUNT);
        lastDistanceMeters = (float)dist;

        if (!inside) {
            // Boat is outside permitted boundary
            rawState = BOUNDARY_STATE_CRITICAL;
        } else if (dist <= GEOFENCE_YELLOW_BUFFER_METERS) {
            // Boat is approaching border within yellow threshold (e.g. 1000m)
            rawState = BOUNDARY_STATE_APPROACHING;
        } else {
            // Inside permitted zone, safe
            rawState = BOUNDARY_STATE_SAFE;
        }
    }

    // Apply Hysteresis Filter to reject momentary GPS glitches
    if (rawState == currentState) {
        candidateSampleCount = 0;
        return currentState;
    }

    if (rawState == candidateState) {
        candidateSampleCount++;
        if (candidateSampleCount >= GEOFENCE_HYSTERESIS_SAMPLES) {
            currentState = rawState;
            candidateSampleCount = 0;
        }
    } else {
        candidateState = rawState;
        candidateSampleCount = 1;
    }

    return currentState;
}

float BoundaryManager::getDistanceToBoundaryMeters() const {
    return lastDistanceMeters;
}

BoundaryAlertState BoundaryManager::getCurrentState() const {
    return currentState;
}
