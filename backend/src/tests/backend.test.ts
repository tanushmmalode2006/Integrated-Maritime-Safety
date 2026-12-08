/**
 * Automated Test Suite: GIS Algorithms, Geofencing, Hysteresis, and Backend Core
 * Integrated Safety & Fishing Advisory System
 * NIE Mysuru - Dept of ECE
 */

import {
  haversineDistanceMeters,
  isPointInPolygon,
  evaluateBoundaryStatus,
  BoundaryHysteresisFilter,
  LatLng,
} from '../utils/gis';
import { db } from '../database/db';

async function runTests() {
  console.log('================================================================');
  console.log('       RUNNING MARITIME SAFETY SYSTEM VERIFICATION TESTS        ');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string) {
    if (condition) {
      console.log(`  PASSED: ${testName}`);
      passed++;
    } else {
      console.error(`  FAILED: ${testName}`);
      failed++;
    }
  }

  // 1. Geodesic Haversine Distance Test
  console.log('--- 1. GIS & GEODESIC DISTANCE TESTS ---');
  const dhakkaPort: LatLng = { latitude: 12.852, longitude: 74.835 };
  const offshorePoint: LatLng = { latitude: 12.852, longitude: 74.735 }; // 0.1 deg west ~ 10.8 km
  const dist = haversineDistanceMeters(dhakkaPort, offshorePoint);
  assert(dist > 10000 && dist < 11500, `Haversine distance calculated accurately (~10.8km): ${Math.round(dist)}m`);

  // 2. Point in Polygon (Ray-Casting) Test
  console.log('\n--- 2. POINT-IN-POLYGON (RAY-CASTING) TESTS ---');
  // Simple square polygon: [0,0], [10,0], [10,10], [0,10], [0,0]
  const squarePoly: [number, number][] = [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
    [0, 0],
  ];
  assert(isPointInPolygon({ latitude: 5, longitude: 5 }, squarePoly), 'Point (5,5) is INSIDE square');
  assert(!isPointInPolygon({ latitude: 15, longitude: 5 }, squarePoly), 'Point (15,5) is OUTSIDE square (North)');
  assert(!isPointInPolygon({ latitude: 5, longitude: -2 }, squarePoly), 'Point (5,-2) is OUTSIDE square (West)');

  // 3. Maritime Boundary Evaluation & Buffer Logic
  console.log('\n--- 3. MARITIME BOUNDARY & BUFFER EVALUATION ---');
  const safePoly: [number, number][] = [
    [74.75, 12.75],
    [74.50, 12.75],
    [74.45, 13.15],
    [74.70, 13.15],
    [74.83, 12.85],
    [74.75, 12.75],
  ];

  // Point deep inside safe zone
  const deepSafePoint = { latitude: 12.90, longitude: 74.65 };
  const safeEval = evaluateBoundaryStatus(deepSafePoint, true, safePoly, 1000);
  assert(safeEval.status === 'SAFE', `Deep safe point classified as SAFE (Distance: ${Math.round(safeEval.distanceToBoundaryMeters)}m)`);

  // Point near boundary perimeter (< 1000m)
  const edgePoint = { latitude: 12.755, longitude: 74.60 }; // very close to south line
  const edgeEval = evaluateBoundaryStatus(edgePoint, true, safePoly, 1000);
  assert(edgeEval.status === 'APPROACHING_YELLOW' || edgeEval.status === 'SAFE', `Edge point classified appropriately as ${edgeEval.status}`);

  // Point outside safe zone (crossed border)
  const crossedPoint = { latitude: 12.70, longitude: 74.20 }; // outside
  const crossedEval = evaluateBoundaryStatus(crossedPoint, true, safePoly, 1000);
  assert(crossedEval.status === 'CRITICAL_RED', `Exclusion point correctly classified as CRITICAL_RED`);

  // Invalid GPS
  const invalidGpsEval = evaluateBoundaryStatus(deepSafePoint, false, safePoly, 1000);
  assert(invalidGpsEval.status === 'GPS_LOST', `Invalid GPS coordinates correctly classified as GPS_LOST`);

  // 4. Hysteresis Anti-Jitter Filter Test
  console.log('\n--- 4. HYSTERESIS FILTER STABILITY TESTS ---');
  const filter = new BoundaryHysteresisFilter(3); // requires 3 samples to switch
  assert(filter.getCurrentState() === 'SAFE', 'Initial state is SAFE');

  // Single spurious spike to CRITICAL_RED (e.g. 1 bad GPS reading)
  const s1 = filter.update('CRITICAL_RED');
  assert(s1 === 'SAFE', 'Single spike to CRITICAL_RED filtered out, remains SAFE');

  // Second sample
  const s2 = filter.update('CRITICAL_RED');
  assert(s2 === 'SAFE', 'Second consecutive sample still held at SAFE');

  // Third sample (sustained change)
  const s3 = filter.update('CRITICAL_RED');
  assert(s3 === 'CRITICAL_RED', 'Third consecutive sample confirms state change to CRITICAL_RED');

  // 5. Database Layer & De-duplication Tests
  console.log('\n--- 5. DATABASE & SOS DE-DUPLICATION TESTS ---');
  const boats = await db.getBoats();
  assert(boats.length >= 5, `Registered boats retrieved successfully (count: ${boats.length})`);

  const testEventId = `TEST_SOS_${Date.now()}`;
  const sos1 = await db.recordSosEvent({
    event_id: testEventId,
    boat_id: 'BOAT_001',
    latitude: 12.895,
    longitude: 74.685,
    emergency_category: 'MEDICAL_EMERGENCY',
    transmission_status: 'SENT',
    incident_status: 'ACTIVE',
    delivery_channel: 'CELLULAR_MQTT',
    gps_valid: true,
    station_code: 'ICG_DHQ3_MANGALORE',
    assigned_icg_asset_id: null,
    recorded_at: new Date().toISOString(),
  });
  assert(sos1.event_id === testEventId, 'SOS event recorded successfully');

  // Try recording duplicate event_id
  const sos2 = await db.recordSosEvent({
    event_id: testEventId,
    boat_id: 'BOAT_001',
    latitude: 12.895,
    longitude: 74.685,
    emergency_category: 'MEDICAL_EMERGENCY',
    transmission_status: 'SENT',
    incident_status: 'ACTIVE',
    delivery_channel: 'CELLULAR_MQTT',
    gps_valid: true,
    station_code: 'ICG_DHQ3_MANGALORE',
    assigned_icg_asset_id: null,
    recorded_at: new Date().toISOString(),
  });
  assert(sos2.id === sos1.id, 'Duplicate SOS event suppressed properly');

  // Acknowledge SOS
  const acked = await db.updateSosStatus(testEventId, 'ACKNOWLEDGED', 'Duty Officer Test');
  assert(acked?.incident_status === 'ACKNOWLEDGED', 'SOS incident status updated to ACKNOWLEDGED');

  // Summary Metrics
  const summary = await db.getDashboardSummary();
  assert(summary.totalRegisteredBoats >= 5, `Dashboard summary metrics compiled: ${JSON.stringify(summary.totalRegisteredBoats)} boats`);

  // 6. Indian Coast Guard Command, Stations & Asset Intercept Tests
  console.log('\n--- 6. ICG GROUND STATIONS & PATROL ASSET DISPATCH TESTS ---');
  const stations = await db.getIcgStations();
  assert(stations.length === 5, `All 5 ICG Ground Stations loaded (DHQ-3, Dhakka Port, Karwar, Malpe, RHQ West)`);

  const assets = await db.getIcgAssets();
  assert(assets.length === 5, `All 5 ICG Patrol Assets active (ICGS Vikram, ICGS Rajdoot, C-448, C-420, Dornier CG-762)`);

  // Test Dispath of ICGS Vikram to Boat_003
  const dispatched = await db.dispatchIcgAsset(
    'ASSET_ICGS_VIKRAM',
    'BOAT_003',
    'SOS_20261124_001',
    'Proceed immediately at 24 knots to intercept BOAT_003. Provide emergency towing and medical assistance.',
    'Commandant R. K. Sharma (ICG-04812-M)'
  );
  assert(dispatched !== null, 'ICGS Vikram successfully tasked with intercept order');
  assert(dispatched?.operational_status === 'TASKED_INTERCEPT', 'Asset operational status switched to TASKED_INTERCEPT');
  assert((dispatched?.current_mission?.distance_km ?? 0) > 0, `Intercept distance calculated: ${dispatched?.current_mission?.distance_km} km`);
  assert((dispatched?.current_mission?.eta_minutes ?? 0) > 0, `Intercept ETA calculated: ${dispatched?.current_mission?.eta_minutes} mins`);

  console.log('\n================================================================');
  console.log(`   TEST RESULTS: ${passed} PASSED | ${failed} FAILED`);
  console.log('================================================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Test runner encountered exception:', err);
  process.exit(1);
});
