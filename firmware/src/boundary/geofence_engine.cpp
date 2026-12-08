#include "geofence_engine.h"
#include <math.h>

#define EARTH_RADIUS_M 6371000.0

double GeofenceEngine::calculateHaversineMeters(const GeoCoordinate& p1, const GeoCoordinate& p2) {
    double dLat = (p2.latitude - p1.latitude) * M_PI / 180.0;
    double dLon = (p2.longitude - p1.longitude) * M_PI / 180.0;

    double lat1Rad = p1.latitude * M_PI / 180.0;
    double lat2Rad = p2.latitude * M_PI / 180.0;

    double a = sin(dLat / 2.0) * sin(dLat / 2.0) +
               cos(lat1Rad) * cos(lat2Rad) * sin(dLon / 2.0) * sin(dLon / 2.0);

    double c = 2.0 * atan2(sqrt(a), sqrt(1.0 - a));
    return EARTH_RADIUS_M * c;
}

bool GeofenceEngine::isPointInPolygon(const GeoCoordinate& point, const GeoCoordinate* polygon, size_t vertexCount) {
    if (!polygon || vertexCount < 3) return false;

    double x = point.longitude;
    double y = point.latitude;
    bool inside = false;

    for (size_t i = 0, j = vertexCount - 1; i < vertexCount; j = i++) {
        double xi = polygon[i].longitude;
        double yi = polygon[i].latitude;
        double xj = polygon[j].longitude;
        double yj = polygon[j].latitude;

        bool intersect = ((yi > y) != (yj > y)) &&
                         (x < (xj - xi) * (y - yi) / (yj - yi) + xi);

        if (intersect) {
            inside = !inside;
        }
    }

    return inside;
}

double GeofenceEngine::distanceToSegmentMeters(const GeoCoordinate& p, const GeoCoordinate& v, const GeoCoordinate& w) {
    double l2 = calculateHaversineMeters(v, w);
    if (l2 == 0.0) return calculateHaversineMeters(p, v);

    double dLat = w.latitude - v.latitude;
    double dLon = w.longitude - v.longitude;

    double t = ((p.latitude - v.latitude) * dLat + (p.longitude - v.longitude) * dLon) /
               (dLat * dLat + dLon * dLon);

    if (t < 0.0) t = 0.0;
    else if (t > 1.0) t = 1.0;

    GeoCoordinate projection;
    projection.latitude = v.latitude + t * dLat;
    projection.longitude = v.longitude + t * dLon;

    return calculateHaversineMeters(p, projection);
}

double GeofenceEngine::minDistanceToPolygonPerimeter(const GeoCoordinate& point, const GeoCoordinate* polygon, size_t vertexCount) {
    if (!polygon || vertexCount < 2) return 9999999.0;

    double minDist = 9999999.0;
    for (size_t i = 0, j = vertexCount - 1; i < vertexCount; j = i++) {
        double d = distanceToSegmentMeters(point, polygon[i], polygon[j]);
        if (d < minDist) {
            minDist = d;
        }
    }
    return minDist;
}
