/**
 * Simulator Unit & Integration Tests
 * Integrated Safety & Fishing Advisory System
 * NIE Mysuru - Dept of ECE
 */

import { FleetSimulator } from '../src/simulator';

async function runSimulatorTests() {
  console.log('Running Fleet Simulator verification tests...');

  const sim = new FleetSimulator();
  const fleet = sim.getFleetState();

  if (fleet.length !== 5) {
    console.error(`Expected 5 simulated boats, found ${fleet.length}`);
    process.exit(1);
  }
  console.log(' PASSED: Virtual fleet initialized with 5 vessels');

  const b1 = fleet.find((b) => b.boatId === 'BOAT_001');
  if (!b1 || b1.name !== 'Sagar Kanya') {
    console.error('Failed to find BOAT_001 (Sagar Kanya)');
    process.exit(1);
  }
  console.log(' PASSED: BOAT_001 configuration verified');

  sim.setBoatScenario('BOAT_001', 'CROSSING_BORDER');
  const updatedB1 = sim.getFleetState().find((b) => b.boatId === 'BOAT_001');
  if (updatedB1?.scenario !== 'CROSSING_BORDER') {
    console.error('Failed to update boat scenario');
    process.exit(1);
  }
  console.log(' PASSED: Scenario dynamic transition verified');

  console.log('\nAll Simulator Tests Passed Successfully!');
}

runSimulatorTests().catch((err) => {
  console.error('Simulator test failure:', err);
  process.exit(1);
});
