/**
 * Hardware Ingestion & Diagnostics Controller
 * Receives live telemetry & SOS events from physical ESP32 + NEO-6M + SIM800L hardware
 * via Wi-Fi HTTP, SIM800L GPRS HTTP, or USB-Serial Bridge.
 * Integrated Safety & Fishing Advisory System
 * The National Institute of Engineering, Mysuru - Dept of ECE
 */

import { Request, Response } from 'express';
import { db, PositionRecord } from '../database/db';
import { wsService } from '../websocket/ws-service';
import { mqttService } from '../mqtt/mqtt-service';
import { generateBoatPfzGuidance } from '../utils/pfz-advisor';

export interface HardwareNodeStatus {
  boat_id: string;
  device_id: string;
  hardware_profile: string;
  transport_mode: 'WIFI_HTTP' | 'SIM800L_GPRS' | 'USB_SERIAL_BRIDGE' | 'CELLULAR_MQTT' | string;
  gps: {
    module: string;
    fix_valid: boolean;
    latitude: number;
    longitude: number;
    speed_knots: number;
    heading_deg: number;
    altitude_m: number;
    satellites: number;
    hdop: number;
    utc_time: string;
  };
  cellular: {
    module: string;
    at_ready: boolean;
    sim_inserted: boolean;
    network_registered: boolean;
    registration_text: string;
    csq: number;
    rssi_dbm: number | null;
    operator_name: string;
  };
  boundary: {
    local_state: 'SAFE' | 'APPROACHING_YELLOW' | 'CRITICAL_RED' | 'GPS_LOST';
    server_state: string;
    distance_to_boundary_m: number;
    zone_name: string;
  };
  sensors: {
    temperature_c: number | null;
    humidity_pct: number | null;
    dht11_ok: boolean;
    ultrasonic_cm: number | null;
    obstacle_alert: boolean;
    buzzer_active: boolean;
    sos_switch_on: boolean;
  };
  battery_percentage: number | null;
  sos_active: boolean;
  packet_count: number;
  last_seen_at: string;
  raw_nmea?: string;
}

const hardwareNodes = new Map<string, HardwareNodeStatus>();

interface PendingPfzPush {
  requestedAt: string;
  officerName: string;
  language: string;
  alertNow: boolean;
}

const pendingPfzDeliveries = new Map<string, PendingPfzPush>();
const pendingHardwareCommands = new Map<string, string[]>();

export function queueBoatPfzDelivery(boatId: string, opts: Omit<PendingPfzPush, 'requestedAt'>): void {
  pendingPfzDeliveries.set(boatId, {
    ...opts,
    requestedAt: new Date().toISOString(),
  });
}

function csqToDbm(csq: number): number | null {
  if (isNaN(csq) || csq < 0 || csq > 31 || csq === 99) return null;
  return -113 + csq * 2;
}

export const hardwareController = {
  /**
   * POST /api/hardware/telemetry
   * Ingest live packet from physical ESP32 hardware
   */
  ingestTelemetry: async (req: Request, res: Response) => {
    try {
      const body = req.body || {};
      const boatId: string = (body.boat_id || 'LIVE_HW_01').toString().trim();
      const deviceId: string = (body.device_id || 'ESP32-SH1106-NEO6M-SIM800L').toString().trim();

      const lat = Number(body.latitude ?? 0);
      const lon = Number(body.longitude ?? 0);
      const gpsValid = Boolean(body.gps_valid) && !isNaN(lat) && !isNaN(lon) && (lat !== 0 || lon !== 0);
      const speedKnots = Number(body.speed_knots ?? body.speed ?? 0) || 0;
      const headingDeg = Number(body.heading_deg ?? body.heading ?? 0) || 0;
      const altitudeM = Number(body.altitude_m ?? body.altitude ?? 0) || 0;
      const satellites = Number(body.satellites ?? 0) || 0;
      const hdop = Number(body.hdop ?? 99.9) || 99.9;
      const csq = body.sim800l_csq !== undefined ? Number(body.sim800l_csq) : 99;

      // Ensure boat exists in DB (auto-create if user configured a custom boat_id)
      const existingBoat = await db.getBoatById(boatId);
      if (!existingBoat) {
        await db.createBoat({
          boat_id: boatId,
          name: body.vessel_name || `Hardware Node (${boatId})`,
          registration_number: body.registration_number || 'IND-KA-HW-PROTO',
          category: 'TRADITIONAL_MOTORIZED',
          owner_name: 'NIE ECE Field Prototype',
          owner_phone: '+91-9845012345',
          length_meters: 10.5,
          crew_capacity: 5,
          base_port: 'Dhakka Fishing Port, Mangalore',
          device_id: deviceId,
          is_active: true,
        });
      }

      const transportMode: string = body.comm_mode || body.transport_mode || 'WIFI_HTTP';
      const nowIso = new Date().toISOString();

      const posRecord: PositionRecord = {
        boat_id: boatId,
        latitude: gpsValid ? lat : 0,
        longitude: gpsValid ? lon : 0,
        speed_knots: speedKnots,
        heading_deg: headingDeg,
        altitude_m: altitudeM,
        hdop,
        satellites,
        gps_valid: gpsValid,
        battery_pct: body.battery_percentage !== undefined ? Number(body.battery_percentage) : null,
        comm_mode: transportMode,
        boundary_status: body.boundary_status || (gpsValid ? 'SAFE' : 'GPS_LOST'),
        recorded_at: body.timestamp && body.timestamp !== '1970-01-01T00:00:00Z' ? body.timestamp : nowIso,
      };

      const savedPos = await db.recordPosition(posRecord);
      const prev = hardwareNodes.get(boatId);

      const snapshot: HardwareNodeStatus = {
        boat_id: boatId,
        device_id: deviceId,
        hardware_profile: body.hardware_profile || 'ESP32-38PIN + NEO-6M + SIM800L',
        transport_mode: transportMode,
        gps: {
          module: 'u-blox NEO-6M',
          fix_valid: gpsValid,
          latitude: gpsValid ? lat : 0,
          longitude: gpsValid ? lon : 0,
          speed_knots: speedKnots,
          heading_deg: headingDeg,
          altitude_m: altitudeM,
          satellites,
          hdop,
          utc_time: posRecord.recorded_at,
        },
        cellular: {
          module: 'SIMCom SIM800L (2G GSM/GPRS)',
          at_ready: Boolean(body.sim800l_ready),
          sim_inserted: Boolean(body.sim_inserted),
          network_registered: Boolean(body.sim800l_registered),
          registration_text: body.sim800l_reg_text || (body.sim800l_registered ? 'REGISTERED' : 'SEARCHING / NO_SIM'),
          csq,
          rssi_dbm: csqToDbm(csq),
          operator_name: body.sim800l_operator || 'N/A',
        },
        boundary: {
          local_state: body.boundary_status || savedPos.boundary_status,
          server_state: savedPos.boundary_status,
          distance_to_boundary_m: savedPos.distance_to_boundary_m ?? -1,
          zone_name: savedPos.current_zone_name || 'UNKNOWN',
        },
        sensors: {
          temperature_c:
            body.temperature_c !== undefined && body.temperature_c !== null && !isNaN(Number(body.temperature_c))
              ? Number(body.temperature_c)
              : null,
          humidity_pct:
            body.humidity_pct !== undefined && body.humidity_pct !== null && !isNaN(Number(body.humidity_pct))
              ? Number(body.humidity_pct)
              : null,
          dht11_ok: Boolean(body.dht11_ok),
          ultrasonic_cm:
            body.ultrasonic_cm !== undefined && body.ultrasonic_cm !== null && !isNaN(Number(body.ultrasonic_cm))
              ? Number(body.ultrasonic_cm)
              : null,
          obstacle_alert: Boolean(body.obstacle_alert),
          buzzer_active: Boolean(body.buzzer_active),
          sos_switch_on: Boolean(body.sos_switch_on),
        },
        battery_percentage: posRecord.battery_pct ?? null,
        sos_active: Boolean(body.sos_active),
        packet_count: (prev?.packet_count || 0) + 1,
        last_seen_at: nowIso,
        raw_nmea: body.raw_nmea,
      };

      hardwareNodes.set(boatId, snapshot);

      // Push live updates via WebSocket to dashboard
      wsService.broadcast('POSITION_UPDATE', savedPos);
      wsService.broadcast('HARDWARE_TELEMETRY', snapshot);

      // Compute compact live PFZ directional hint & exact offline target coordinates for ESP32 NVS cache
      let pfzShort = 'PFZ:WAIT GPS';
      let pfzTarget: {
        valid: boolean;
        lat: number;
        lon: number;
        sector: string;
        dist_nm: number;
        dir: string;
        bearing_deg: number;
        eta_min: number;
        safe: boolean;
        alert_now: boolean;
      } = {
        valid: false,
        lat: 0,
        lon: 0,
        sector: 'N/A',
        dist_nm: 0,
        dir: 'N/A',
        bearing_deg: 0,
        eta_min: 0,
        safe: true,
        alert_now: false,
      };

      const pendingPush = pendingPfzDeliveries.get(boatId);
      if (pendingPush) {
        pendingPfzDeliveries.delete(boatId);
      }

      try {
        const boatRec = await db.getBoatById(boatId);
        if (boatRec) {
          const [advisories, forecasts] = await Promise.all([
            db.getPfzAdvisories(),
            db.getWeatherForecasts(),
          ]);
          const g = generateBoatPfzGuidance({ ...boatRec, latest_position: savedPos }, advisories, forecasts);
          pfzShort = g.oled_compact;
          if (g.nearest_pfz && g.direction) {
            pfzTarget = {
              valid: true,
              lat: Number(g.nearest_pfz.centroid.latitude.toFixed(5)),
              lon: Number(g.nearest_pfz.centroid.longitude.toFixed(5)),
              sector: g.nearest_pfz.sector.slice(0, 22),
              dist_nm: g.nearest_pfz.distance_nm,
              dir: g.direction.code,
              bearing_deg: g.nearest_pfz.bearing_deg,
              eta_min: g.nearest_pfz.eta_minutes,
              safe: g.weather_status.safe_to_proceed,
              alert_now: Boolean(pendingPush?.alertNow),
            };
          }
        }
      } catch {
        // Keep telemetry response resilient
      }

      const nextCmdQueue = pendingHardwareCommands.get(boatId);
      const nextCmd = nextCmdQueue && nextCmdQueue.length > 0 ? nextCmdQueue.shift()! : '';
      if (nextCmdQueue && nextCmdQueue.length === 0) {
        pendingHardwareCommands.delete(boatId);
      }

      res.status(200).json({
        status: 'OK',
        boat_id: boatId,
        gps_valid: gpsValid,
        server_boundary_status: savedPos.boundary_status,
        zone_name: savedPos.current_zone_name,
        pfz_short: pfzShort,
        pfz_target: pfzTarget,
        hw_cmd: nextCmd,
        packet_count: snapshot.packet_count,
        server_time: nowIso,
      });
    } catch (err: any) {
      console.error(' [HARDWARE] Telemetry ingestion error:', err);
      res.status(500).json({ error: err.message });
    }
  },

  /**
   * POST /api/hardware/sos
   * Triggered directly by ESP32 hardware button or SIM800L SOS command
   */
  ingestSos: async (req: Request, res: Response) => {
    try {
      const body = req.body || {};
      const boatId: string = (body.boat_id || 'LIVE_HW_01').toString().trim();
      const lat = Number(body.latitude ?? 0);
      const lon = Number(body.longitude ?? 0);
      const gpsValid = Boolean(body.gps_valid) && !isNaN(lat) && !isNaN(lon) && (lat !== 0 || lon !== 0);

      // Fallback to last known boat position if SOS pressed indoors before GPS lock
      const boat = await db.getBoatById(boatId);
      const fallbackLat = boat?.latest_position?.latitude || 12.895;
      const fallbackLon = boat?.latest_position?.longitude || 74.685;

      const eventId = body.event_id || `HW_SOS_${Date.now()}`;
      const saved = await db.recordSosEvent({
        event_id: eventId,
        boat_id: boatId,
        latitude: gpsValid ? lat : fallbackLat,
        longitude: gpsValid ? lon : fallbackLon,
        emergency_category: body.emergency_category || 'VESSEL_DISTRESS',
        transmission_status: 'ACKNOWLEDGED',
        incident_status: 'ACTIVE',
        delivery_channel: body.delivery_channel || body.comm_mode || 'HARDWARE_ESP32',
        gps_valid: gpsValid,
        battery_pct: body.battery_percentage !== undefined ? Number(body.battery_percentage) : null,
        station_code: 'ICG_DHQ3_MANGALORE',
        recorded_at: new Date().toISOString(),
      });

      mqttService.publishAck(saved.boat_id, saved.event_id);
      wsService.broadcast('SOS_ALERT', saved);

      await db.recordAuditLog({
        username: 'HARDWARE_ESP32',
        action: 'HARDWARE_SOS_TRIGGER',
        target_entity: 'SOS_EVENT',
        target_id: saved.event_id,
        details_json: { boat_id: boatId, gps_valid: gpsValid, channel: saved.delivery_channel },
        created_at: new Date().toISOString(),
      });

      console.log(`🚨 [HARDWARE SOS] Distress received from ${boatId} (${saved.delivery_channel})`);

      res.status(201).json({
        status: 'SOS_ACKNOWLEDGED',
        event_id: saved.event_id,
        sos_event: saved,
      });
    } catch (err: any) {
      console.error(' [HARDWARE] SOS ingestion error:', err);
      res.status(500).json({ error: err.message });
    }
  },

  /**
   * POST /api/hardware/command
   * Queues a two-way control command for delivery to the ESP32 on its next Wi-Fi heartbeat
   */
  sendCommand: async (req: Request, res: Response) => {
    try {
      const boatId = (req.body?.boat_id || 'LIVE_HW_01').toString().trim();
      const command = (req.body?.command || '').toString().trim().toUpperCase();
      const allowed = [
        'PING',
        'SOS',
        'CLEAR_SOS',
        'BUZZER_OFF',
        'BUZZER_ON',
        'BUZZER_INV',
        'BUZZER_HIGH',
        'BUZZER_LOW',
        'OBSTACLE_OFF',
        'OBSTACLE_ON',
        'PFZ',
        'SIM_TEST',
      ];
      if (!command || !allowed.includes(command)) {
        return res.status(400).json({ error: `Unsupported command '${command}'` });
      }
      const list = pendingHardwareCommands.get(boatId) || [];
      list.push(command);
      pendingHardwareCommands.set(boatId, list.slice(-5));

      res.json({
        queued: true,
        boat_id: boatId,
        command,
        queue_length: pendingHardwareCommands.get(boatId)?.length || 0,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  /**
   * GET /api/hardware/status
   * Returns live diagnostics of all connected physical ESP32 nodes
   */
  getStatus: async (_req: Request, res: Response) => {
    try {
      const nodes = Array.from(hardwareNodes.values()).sort(
        (a, b) => new Date(b.last_seen_at).getTime() - new Date(a.last_seen_at).getTime()
      );
      res.json({ nodes, count: nodes.length, server_time: new Date().toISOString() });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },
};
