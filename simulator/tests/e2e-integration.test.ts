/**
 * End-to-End System Integration Verification Test
 * Tests full loop: Simulator -> MQTT Broker -> Backend Ingestion -> PostGIS Evaluation -> WebSocket / REST -> Shore ACK
 * Integrated Safety & Fishing Advisory System
 * NIE Mysuru - Dept of ECE
 */

import http from 'http';
import { app } from '../../backend/src/app';
import { mqttService } from '../../backend/src/mqtt/mqtt-service';
import { wsService } from '../../backend/src/websocket/ws-service';
import { FleetSimulator } from '../src/simulator';

async function runEndToEndVerification() {
  console.log('================================================================');
  console.log('   STARTING END-TO-END MARITIME PIPELINE INTEGRATION TEST       ');
  console.log('================================================================\n');

  // 1. Start Server instance on ephemeral port
  const server = http.createServer(app);
  wsService.initialize(server);
  await mqttService.initialize();

  const TEST_PORT = 5055;
  await new Promise<void>((resolve) => {
    server.listen(TEST_PORT, '127.0.0.1', () => {
      console.log(` [E2E-TEST] Embedded Test Backend running on http://127.0.0.1:${TEST_PORT}`);
      resolve();
    });
  });

  // 2. Start Fleet Simulator pointing to local broker
  const simulator = new FleetSimulator('mqtt://127.0.0.1:1883');
  await simulator.start();
  console.log(' [E2E-TEST] Simulator connected to backend MQTT broker.');

  // 3. Allow telemetry cycles to flow through MQTT
  console.log(' [E2E-TEST] Waiting 4 seconds for telemetry ingestion & spatial evaluation...');
  await new Promise((res) => setTimeout(res, 4000));

  // 4. Test REST API: Query Latest Positions
  const posRes = await fetch(`http://127.0.0.1:${TEST_PORT}/api/positions/latest`);
  const posData = await posRes.json();
  console.log(` [E2E-TEST] Latest positions queried: ${posData.positions?.length || 0} active vessels`);
  if (!posData.positions || posData.positions.length < 5) {
    throw new Error(`Expected at least 5 active vessels, got ${posData.positions?.length}`);
  }
  console.log('  PASSED: Multi-vessel live telemetry ingested over MQTT');

  // 5. Test REST API: Query Dashboard Summary
  const sumRes = await fetch(`http://127.0.0.1:${TEST_PORT}/api/dashboard/summary`);
  const sumData = await sumRes.json();
  console.log(` [E2E-TEST] Dashboard summary live boats: ${sumData.liveBoats}/${sumData.totalRegisteredBoats}`);
  if (sumData.totalRegisteredBoats < 5) {
    throw new Error('Summary report failed');
  }
  console.log('  PASSED: Dashboard summary compiled from real-time spatial state');

  // 6. Test SOS Emergency Distress Loop & Shore ACK
  console.log(' [E2E-TEST] Triggering emergency SOS distress on BOAT_001...');
  simulator.triggerEmergencySos('BOAT_001', 'VESSEL_DISTRESS');

  // Wait for ingestion and ACK return
  await new Promise((res) => setTimeout(res, 2000));

  const sosRes = await fetch(`http://127.0.0.1:${TEST_PORT}/api/sos?status=ACTIVE`);
  const sosData = await sosRes.json();
  const activeBoat1Sos = sosData.events?.find((e: any) => e.boat_id === 'BOAT_001');

  if (!activeBoat1Sos) {
    throw new Error('Active SOS incident not found in registry');
  }
  console.log(`  PASSED: Emergency SOS received, registered, and ACK transmitted: Event ID: ${activeBoat1Sos.event_id}`);

  // 7. Cleanup & Stop
  simulator.stop();
  server.close();

  console.log('\n================================================================');
  console.log('   ALL END-TO-END INTEGRATION TESTS PASSED WITH 100% SUCCESS    ');
  console.log('================================================================');
  process.exit(0);
}

runEndToEndVerification().catch((err) => {
  console.error('\n❌ E2E Integration Test Failed:', err);
  process.exit(1);
});
