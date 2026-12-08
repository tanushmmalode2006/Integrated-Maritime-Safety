/**
 * GIS Math Engine: Spatial Geofencing, Point-in-Polygon (PIP),
 * Haversine Geodesic Distance, and Hysteresis State Machine.
 * Integrated Safety & Fishing Advisory System
 * NIE Mysuru - Dept of ECE
 */

export interface LatLng {
  latitude: number;
  longitude: number;
}

export type BoundaryStatus = 'SAFE' | 'APPROACHING_YELLOW' | 'CRITICAL_RED' | 'GPS_LOST';

const EARTH_RADIUS_METERS = 6371000.0;

/**
 * Calculates geodesic distance between two points in meters using Haversine formula
 */
export function haversineDistanceMeters(p1: LatLng, p2: LatLng): number {
  const dLat = ((p2.latitude - p1.latitude) * Math.PI) / 180.0;
  const dLon = ((p2.longitude - p1.longitude) * Math.PI) / 180.0;

  const lat1Rad = (p1.latitude * Math.PI) / 180.0;
  const lat2Rad = (p2.latitude * Math.PI) / 180.0;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1Rad) * Math.cos(lat2Rad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

/**
 * Converts meters to nautical miles
 */
export function metersToNauticalMiles(meters: number): number {
  return meters / 1852.0;
}

/**
 * Point in Polygon (Ray-Casting Algorithm)
 * Coordinates in polygon are [longitude, latitude] or [lat, lon] tuples
 * Returns true if point is inside the polygon.
 */
export function isPointInPolygon(
  point: LatLng,
  polygonCoords: [number, number][]
): boolean {
  if (!polygonCoords || polygonCoords.length < 3) return false;

  const x = point.longitude;
  const y = point.latitude;
  let inside = false;

  for (let i = 0, j = polygonCoords.length - 1; i < polygonCoords.length; j = i++) {
    const xi = polygonCoords[i][0];
    const yi = polygonCoords[i][1];
    const xj = polygonCoords[j][0];
    const yj = polygonCoords[j][1];

    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;

    if (intersect) {
      inside = !inside;
    }
  }

  return inside;
}

/**
 * Calculates perpendicular or closest distance from a point to a line segment in meters
 */
export function distanceToSegmentMeters(p: LatLng, v: LatLng, w: LatLng): number {
  const l2 = haversineDistanceMeters(v, w);
  if (l2 === 0) return haversineDistanceMeters(p, v);

  // Approximate projection in Cartesian locally
  const dLat = w.latitude - v.latitude;
  const dLon = w.longitude - v.longitude;
  const t = Math.max(
    0,
    Math.min(
      1,
      ((p.latitude - v.latitude) * dLat + (p.longitude - v.longitude) * dLon) /
        (dLat * dLat + dLon * dLon)
    )
  );

  const projection: LatLng = {
    latitude: v.latitude + t * dLat,
    longitude: v.longitude + t * dLon,
  };

  return haversineDistanceMeters(p, projection);
}

/**
 * Calculates minimum distance from a point to the perimeter of a polygon
 */
export function minDistanceToPolygonPerimeter(
  point: LatLng,
  polygonCoords: [number, number][]
): number {
  if (!polygonCoords || polygonCoords.length < 2) return Infinity;

  let minDistance = Infinity;

  for (let i = 0, j = polygonCoords.length - 1; i < polygonCoords.length; j = i++) {
    const v: LatLng = { longitude: polygonCoords[i][0], latitude: polygonCoords[i][1] };
    const w: LatLng = { longitude: polygonCoords[j][0], latitude: polygonCoords[j][1] };
    const dist = distanceToSegmentMeters(point, v, w);
    if (dist < minDistance) {
      minDistance = dist;
    }
  }

  return minDistance;
}

/**
 * Evaluates vessel position against a boundary definition
 * If inside safe zone: returns SAFE or APPROACHING_YELLOW if near perimeter.
 * If outside safe zone: returns CRITICAL_RED.
 */
export function evaluateBoundaryStatus(
  position: LatLng,
  gpsValid: boolean,
  safeZoneCoords: [number, number][],
  yellowBufferMeters = 1000
): { status: BoundaryStatus; distanceToBoundaryMeters: number; insideSafeZone: boolean } {
  if (!gpsValid || isNaN(position.latitude) || isNaN(position.longitude)) {
    return { status: 'GPS_LOST', distanceToBoundaryMeters: -1, insideSafeZone: false };
  }

  const inside = isPointInPolygon(position, safeZoneCoords);
  const distance = minDistanceToPolygonPerimeter(position, safeZoneCoords);

  if (!inside) {
    // Outside safe zone => Boundary breached
    return {
      status: 'CRITICAL_RED',
      distanceToBoundaryMeters: distance,
      insideSafeZone: false,
    };
  }

  // Inside safe zone: check buffer
  if (distance <= yellowBufferMeters) {
    return {
      status: 'APPROACHING_YELLOW',
      distanceToBoundaryMeters: distance,
      insideSafeZone: true,
    };
  }

  return {
    status: 'SAFE',
    distanceToBoundaryMeters: distance,
    insideSafeZone: true,
  };
}

/**
 * Hysteresis Filter: Prevents fluctuating alarms caused by GPS signal jitter
 * Requires consecutive matching state counts before confirming transition.
 */
export class BoundaryHysteresisFilter {
  private currentState: BoundaryStatus = 'SAFE';
  private candidateState: BoundaryStatus = 'SAFE';
  private candidateCount = 0;
  private readonly thresholdSamples: number;

  constructor(thresholdSamples = 3) {
    this.thresholdSamples = thresholdSamples;
  }

  public update(rawStatus: BoundaryStatus): BoundaryStatus {
    if (rawStatus === this.currentState) {
      this.candidateCount = 0;
      return this.currentState;
    }

    if (rawStatus === this.candidateState) {
      this.candidateCount++;
      if (this.candidateCount >= this.thresholdSamples) {
        this.currentState = rawStatus;
        this.candidateCount = 0;
      }
    } else {
      this.candidateState = rawStatus;
      this.candidateCount = 1;
    }

    return this.currentState;
  }

  public getCurrentState(): BoundaryStatus {
    return this.currentState;
  }
}
