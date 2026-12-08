#ifndef GEOFENCE_ENGINE_H
#define GEOFENCE_ENGINE_H

#include <Arduino.h>
#include "../../include/system_types.h"

class GeofenceEngine {
public:
    static double calculateHaversineMeters(const GeoCoordinate& p1, const GeoCoordinate& p2);
    static bool isPointInPolygon(const GeoCoordinate& point, const GeoCoordinate* polygon, size_t vertexCount);
    static double distanceToSegmentMeters(const GeoCoordinate& p, const GeoCoordinate& v, const GeoCoordinate& w);
    static double minDistanceToPolygonPerimeter(const GeoCoordinate& point, const GeoCoordinate* polygon, size_t vertexCount);
};

#endif // GEOFENCE_ENGINE_H
