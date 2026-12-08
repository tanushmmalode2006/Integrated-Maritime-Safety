/**
 * MQTT Gateway Service: Broker management, Telemetry Ingestion,
 * Validation, Event De-duplication, and Shore-Side Acknowledgements
 * Integrated Safety & Fishing Advisory System
 * NIE Mysuru - Dept of ECE
 */

import * as net from 'net';
import mqtt, { MqttClient } from 'mqtt';
import Aedes from 'aedes';
import { config } from '../config';
import { db, PositionRecord, SosEventRecord } from '../database/db';
import { wsService } from '../websocket/ws-service';

export interface TelemetryPayload {
  boat_id: string;
  event_id?: string;
  timestamp: string;
  latitude: number;
  longitude: number;
  speed?: number;
  heading?: number;
  altitude?: number;
  satellites?: number;
  hdop?: number;
  gps_valid: boolean;
  boundary_status?: 'SAFE' | 'APPROACHING_YELLOW' | 'CRITICAL_RED' | 'GPS_LOST';
  battery_percentage?: number | null;
  communication_status?: 'CELLULAR_MQTT' | 'LORA_SX1262' | 'SMS_FALLBACK' | 'OFFLINE_STORE_FORWARD';
}

export interface SosMqttPayload {
  boat_id: string;
  event_id: string;
  timestamp: string;
  latitude: number;
  longitude: number;
  emergency_category: 'MEDICAL_EMERGENCY' | 'ENGINE_FAILURE' | 'VESSEL_DISTRESS' | 'MAN_OVERBOARD' | 'COLLISION_DAMAGE' | 'OTHER';
  gps_valid: boolean;
  battery_percentage?: number | null;
  delivery_channel?: string;
}

class MqttService {
  private aedesServer: any = null;
  private netServer: net.Server | null = null;
  private client: MqttClient | null = null;
  private processedEventIds: Set<string> = new Set();

  public async initialize(): Promise<void> {
    if (config.mqtt.embedded) {
      await this.startEmbeddedBroker();
    }
    await this.connectClient();
  }

  private async startEmbeddedBroker(): Promise<void> {
    return new Promise((resolve) => {
      try {
        this.aedesServer = new Aedes();
        this.netServer = net.createServer(this.aedesServer.handle);

        this.netServer.listen(config.mqtt.port, () => {
          console.log(` [MQTT Broker] Embedded Aedes MQTT Broker listening on port ${config.mqtt.port}`);
          resolve();
        });

        this.netServer.on('error', (err: any) => {
          if (err.code === 'EADDRINUSE') {
            console.log(` [MQTT Broker] Port ${config.mqtt.port} is already in use (External Mosquitto active).`);
          } else {
            console.error(' [MQTT Broker] Error:', err.message);
          }
          resolve();
        });
      } catch (err: any) {
        console.warn(' [MQTT Broker] Embedded broker init failed:', err.message);
        resolve();
      }
    });
  }

  private async connectClient(): Promise<void> {
    return new Promise((resolve) => {
      try {
        this.client = mqtt.connect(config.mqtt.brokerUrl, {
          clientId: `maritime_backend_core_${Date.now()}`,
          clean: true,
          connectTimeout: 4000,
          reconnectPeriod: 5000,
        });

        this.client.on('connect', () => {
          console.log(' [MQTT Client] Connected to MQTT broker at', config.mqtt.brokerUrl);

          // Subscriptions
          const topics = [
            'maritime/boats/+/telemetry',
            'maritime/boats/+/position',
            'maritime/boats/+/boundary',
            'maritime/boats/+/sos',
            'maritime/boats/+/health',
            'maritime/boats/+/ack',
          ];

          this.client?.subscribe(topics, { qos: 1 }, (err) => {
            if (err) console.error(' [MQTT] Subscription error:', err);
            else console.log(' [MQTT] Subscribed to maritime telemetry topics.');
          });

          resolve();
        });

        this.client.on('message', async (topic, payload) => {
          await this.handleIncomingMessage(topic, payload.toString());
        });

        this.client.on('error', (err) => {
          console.warn(' [MQTT Client] Broker error:', err.message);
          resolve();
        });
      } catch (err: any) {
        console.error(' [MQTT Client] Connect exception:', err.message);
        resolve();
      }
    });
  }

  private async handleIncomingMessage(topic: string, messageStr: string) {
    try {
      const data = JSON.parse(messageStr);
      const parts = topic.split('/');
      const boatId = parts[2];
      const messageType = parts[3];

      // De-duplicate if event_id is supplied
      if (data.event_id) {
        if (this.processedEventIds.has(data.event_id)) {
          // Send ACK anyway to quiet retransmission, but skip reprocessing
          this.publishAck(data.boat_id || boatId, data.event_id);
          return;
        }
        this.processedEventIds.add(data.event_id);
        if (this.processedEventIds.size > 5000) {
          const first = this.processedEventIds.values().next().value;
          if (first) this.processedEventIds.delete(first);
        }
      }

      switch (messageType) {
        case 'telemetry':
        case 'position':
          await this.processTelemetry(boatId, data);
          break;

        case 'sos':
          await this.processSosEvent(boatId, data);
          break;

        case 'boundary':
          await this.processBoundaryAlert(boatId, data);
          break;

        case 'health':
          await this.processDeviceHealth(boatId, data);
          break;
      }
    } catch (err: any) {
      console.error(` [MQTT] Failed to parse message on ${topic}:`, err.message);
    }
  }

  private async processTelemetry(boatId: string, data: TelemetryPayload) {
    const posRecord: PositionRecord = {
      boat_id: data.boat_id || boatId,
      latitude: parseFloat(data.latitude as any),
      longitude: parseFloat(data.longitude as any),
      speed_knots: data.speed || 0,
      heading_deg: data.heading || 0,
      altitude_m: data.altitude,
      hdop: data.hdop,
      satellites: data.satellites,
      gps_valid: data.gps_valid !== false,
      battery_pct: data.battery_percentage ?? null,
      comm_mode: data.communication_status || 'CELLULAR_MQTT',
      boundary_status: data.boundary_status || 'SAFE',
      recorded_at: data.timestamp || new Date().toISOString(),
    };

    const saved = await db.recordPosition(posRecord);

    // Push to WebSockets
    wsService.broadcast('POSITION_UPDATE', saved);
  }

  private async processSosEvent(boatId: string, data: SosMqttPayload) {
    const sosRecord: Omit<SosEventRecord, 'id'> = {
      event_id: data.event_id || `SOS_${Date.now()}`,
      boat_id: data.boat_id || boatId,
      latitude: parseFloat(data.latitude as any),
      longitude: parseFloat(data.longitude as any),
      emergency_category: data.emergency_category || 'VESSEL_DISTRESS',
      transmission_status: 'ACKNOWLEDGED',
      incident_status: 'ACTIVE',
      delivery_channel: data.delivery_channel || 'CELLULAR_MQTT',
      gps_valid: data.gps_valid !== false,
      battery_pct: data.battery_percentage ?? null,
      recorded_at: data.timestamp || new Date().toISOString(),
    };

    const saved = await db.recordSosEvent(sosRecord);

    // Acknowledge back via MQTT to ESP32 device
    this.publishAck(saved.boat_id, saved.event_id);

    // Push critical alert to WebSockets
    wsService.broadcast('SOS_ALERT', saved);
    console.log(`🚨 [SOS] Emergency received from ${saved.boat_id} (Category: ${saved.emergency_category})`);
  }

  private async processBoundaryAlert(boatId: string, data: any) {
    wsService.broadcast('BOUNDARY_ALERT', {
      boat_id: boatId,
      ...data,
      received_at: new Date().toISOString(),
    });
  }

  private async processDeviceHealth(boatId: string, data: any) {
    // Optionally log device telemetry
  }

  public publishAck(boatId: string, eventId: string) {
    if (!this.client || !this.client.connected) return;

    const topic = `maritime/boats/${boatId}/ack`;
    const payload = JSON.stringify({
      ack_for_event_id: eventId,
      boat_id: boatId,
      server_timestamp: new Date().toISOString(),
      status: 'RECEIVED_AND_QUEUED_BY_SHORE_STATION',
    });

    this.client.publish(topic, payload, { qos: 1 }, (err) => {
      if (err) console.error(` [MQTT ACK] Failed to send ACK to ${topic}:`, err.message);
      else console.log(` [MQTT ACK] Published shore station ACK for event ${eventId} to ${boatId}`);
    });
  }

  public publishTelemetry(topic: string, message: any) {
    if (!this.client || !this.client.connected) return;
    this.client.publish(topic, JSON.stringify(message), { qos: 1 });
  }
}

export const mqttService = new MqttService();
