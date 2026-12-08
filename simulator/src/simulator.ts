/**
 * Maritime Fleet & GPS Scenario Simulator
 * Integrated Safety & Fishing Advisory System
 * The National Institute of Engineering (NIE), Mysuru
 */

import mqtt, { MqttClient } from 'mqtt';

export interface SimulatedBoat {
  boatId: string;
  name: string;
  lat: number;
  lon: number;
  heading: number;
  speed: number;
  gpsValid: boolean;
  battery: number;
  scenario: 'NORMAL_FISHING' | 'APPROACHING_BORDER' | 'CROSSING_BORDER' | 'GPS_LOSS' | 'SOS_EMERGENCY';
  step: number;
}

export class FleetSimulator {
  private client: MqttClient | null = null;
  private timer: NodeJS.Timeout | null = null;
  private boats: SimulatedBoat[] = [];
  private brokerUrl: string;

  constructor(brokerUrl = 'mqtt://localhost:1883') {
    this.brokerUrl = brokerUrl;
    this.initFleet();
  }

  private initFleet() {
    this.boats = [
      {
        boatId: 'BOAT_001',
        name: 'Sagar Kanya',
        lat: 12.895,
        lon: 74.685,
        heading: 285.0,
        speed: 5.2,
        gpsValid: true,
        battery: 88.0,
        scenario: 'NORMAL_FISHING',
        step: 0,
      },
      {
        boatId: 'BOAT_002',
        name: 'Matsya Ganga',
        lat: 12.942,
        lon: 74.620,
        heading: 290.0,
        speed: 4.8,
        gpsValid: true,
        battery: 76.5,
        scenario: 'APPROACHING_BORDER', // moves westward towards warning buffer
        step: 0,
      },
      {
        boatId: 'BOAT_003',
        name: 'Vikramaditya',
        lat: 13.021,
        lon: 74.485,
        heading: 270.0,
        speed: 7.0,
        gpsValid: true,
        battery: 91.0,
        scenario: 'CROSSING_BORDER', // moves directly across synthetic border
        step: 0,
      },
      {
        boatId: 'BOAT_004',
        name: 'Samudra Ratna',
        lat: 13.185,
        lon: 74.520,
        heading: 210.0,
        speed: 3.4,
        gpsValid: true,
        battery: 64.0,
        scenario: 'GPS_LOSS', // toggles satellite loss
        step: 0,
      },
      {
        boatId: 'BOAT_005',
        name: 'Karavali Pragati',
        lat: 12.852,
        lon: 74.821,
        heading: 0.0,
        speed: 0.0,
        gpsValid: true,
        battery: 98.0,
        scenario: 'NORMAL_FISHING', // docked / near shore at Dhakka port
        step: 0,
      },
    ];
  }

  public async start(): Promise<void> {
    return new Promise((resolve) => {
      console.log(` [SIM] Connecting to MQTT broker at ${this.brokerUrl}...`);
      this.client = mqtt.connect(this.brokerUrl, {
        clientId: `simulator_engine_${Date.now()}`,
        reconnectPeriod: 3000,
      });

      this.client.on('connect', () => {
        console.log(' [SIM] Connected to MQTT broker. Fleet simulation running.');

        // Subscribe to server acks
        this.client?.subscribe('maritime/boats/+/ack', (err) => {
          if (!err) console.log(' [SIM] Subscribed to shore station ACK channels.');
        });

        // Start 3-second simulation step loop
        this.timer = setInterval(() => this.tick(), 3000);
        resolve();
      });

      this.client.on('message', (topic, payload) => {
        try {
          const ack = JSON.parse(payload.toString());
          console.log(` [SIM-ACK] Received Shore ACK on ${topic}:`, ack);
        } catch {}
      });

      this.client.on('error', (err) => {
        console.warn(' [SIM] Broker connection warning:', err.message);
      });
    });
  }

  public stop() {
    if (this.timer) clearInterval(this.timer);
    this.client?.end();
    console.log(' [SIM] Fleet simulation stopped.');
  }

  private tick() {
    for (const boat of this.boats) {
      this.updateBoatPhysics(boat);
      this.publishBoatTelemetry(boat);
    }
  }

  private updateBoatPhysics(boat: SimulatedBoat) {
    boat.step++;

    switch (boat.scenario) {
      case 'NORMAL_FISHING':
        // Gentle patrol around fishing zone
        boat.lat += (Math.random() - 0.5) * 0.001;
        boat.lon += (Math.random() - 0.5) * 0.001;
        boat.battery = Math.max(10, boat.battery - 0.01);
        break;

      case 'APPROACHING_BORDER':
        // Moving westward toward longitude 74.48 (yellow buffer)
        boat.lon -= 0.0015;
        boat.lat += 0.0003;
        boat.heading = 290;
        boat.speed = 6.2;
        break;

      case 'CROSSING_BORDER':
        // Moving westward past 74.35 (critical red zone)
        boat.lon -= 0.0025;
        boat.heading = 270;
        boat.speed = 7.5;
        break;

      case 'GPS_LOSS':
        // Periodic GPS loss simulation every 10 steps
        if (boat.step % 12 >= 6) {
          boat.gpsValid = false;
        } else {
          boat.gpsValid = true;
          boat.lat -= 0.0005;
        }
        break;

      case 'SOS_EMERGENCY':
        // Stationary or drifting slowly
        boat.speed = 0.5;
        boat.lat += (Math.random() - 0.5) * 0.0002;
        break;
    }
  }

  private publishBoatTelemetry(boat: SimulatedBoat) {
    if (!this.client || !this.client.connected) return;

    // Approximate boundary status calculation for telemetry packet
    let boundaryStatus = 'SAFE';
    if (!boat.gpsValid) {
      boundaryStatus = 'GPS_LOST';
    } else if (boat.lon < 74.35) {
      boundaryStatus = 'CRITICAL_RED';
    } else if (boat.lon < 74.52) {
      boundaryStatus = 'APPROACHING_YELLOW';
    }

    const payload = {
      boat_id: boat.boatId,
      name: boat.name,
      event_id: `EVT_SIM_${boat.boatId}_${boat.step}`,
      timestamp: new Date().toISOString(),
      latitude: parseFloat(boat.lat.toFixed(6)),
      longitude: parseFloat(boat.lon.toFixed(6)),
      speed: parseFloat(boat.speed.toFixed(1)),
      heading: parseFloat(boat.heading.toFixed(1)),
      altitude: 1.5,
      satellites: boat.gpsValid ? 10 : 0,
      hdop: boat.gpsValid ? 0.9 : 99.0,
      gps_valid: boat.gpsValid,
      boundary_status: boundaryStatus,
      battery_percentage: parseFloat(boat.battery.toFixed(1)),
      communication_status: 'CELLULAR_MQTT',
    };

    const topic = `maritime/boats/${boat.boatId}/telemetry`;
    this.client.publish(topic, JSON.stringify(payload), { qos: 1 });
  }

  public triggerEmergencySos(boatId: string, category = 'ENGINE_FAILURE') {
    const boat = this.boats.find((b) => b.boatId === boatId);
    if (!boat || !this.client || !this.client.connected) return;

    boat.scenario = 'SOS_EMERGENCY';

    const sosPayload = {
      boat_id: boat.boatId,
      event_id: `SOS_SIM_${boat.boatId}_${Date.now()}`,
      timestamp: new Date().toISOString(),
      latitude: parseFloat(boat.lat.toFixed(6)),
      longitude: parseFloat(boat.lon.toFixed(6)),
      emergency_category: category,
      gps_valid: boat.gpsValid,
      battery_percentage: boat.battery,
      delivery_channel: 'CELLULAR_MQTT',
    };

    const topic = `maritime/boats/${boat.boatId}/sos`;
    this.client.publish(topic, JSON.stringify(sosPayload), { qos: 1 });
    console.log(`🚨 [SIM] Triggered simulated emergency SOS for ${boatId}`);
  }

  public setBoatScenario(boatId: string, scenario: SimulatedBoat['scenario']) {
    const boat = this.boats.find((b) => b.boatId === boatId);
    if (boat) {
      boat.scenario = scenario;
      console.log(` [SIM] Updated scenario for ${boatId} to ${scenario}`);
    }
  }

  public getFleetState(): SimulatedBoat[] {
    return [...this.boats];
  }
}

// Standalone execution entrypoint
if (require.main === module) {
  const sim = new FleetSimulator();
  sim.start().then(() => {
    console.log('Maritime Fleet Simulation Active. Press Ctrl+C to terminate.');

    // Automatically trigger a sample SOS after 12 seconds for live demonstration
    setTimeout(() => {
      console.log('\n[SIM-DEMO] Triggering demonstration SOS on BOAT_003 (Engine Failure)...');
      sim.triggerEmergencySos('BOAT_003', 'ENGINE_FAILURE');
    }, 12000);
  });
}
