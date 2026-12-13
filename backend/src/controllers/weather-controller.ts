/**
 * Weather & PFZ Advisory Controllers
 * Integrated Safety & Fishing Advisory System
 * NIE Mysuru - Dept of ECE
 */

import { Request, Response } from 'express';
import { db } from '../database/db';
import { haversineDistanceMeters } from '../utils/gis';
import { generateBoatPfzGuidance } from '../utils/pfz-advisor';
import { mqttService } from '../mqtt/mqtt-service';
import { wsService } from '../websocket/ws-service';
import { queueBoatPfzDelivery } from './hardware-controller';
import { sendPfzSmsToFisherman, PfzSmsResult } from '../services/sms-service';

export const weatherController = {
  getWeather: async (_req: Request, res: Response) => {
    try {
      const forecasts = await db.getWeatherForecasts();
      res.json({
        forecasts,
        source: 'IMD/INCOIS Simulated Coastal Marine Forecast',
        freshness: 'Updated 2 hours ago',
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  getAlerts: async (_req: Request, res: Response) => {
    try {
      const forecasts = await db.getWeatherForecasts();
      const activeAlerts = forecasts.filter((f) => f.severity === 'HIGH' || f.severity === 'CRITICAL');
      res.json({ alerts: activeAlerts, count: activeAlerts.length });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },
};

export const pfzController = {
  getAdvisories: async (_req: Request, res: Response) => {
    try {
      const advisories = await db.getPfzAdvisories();
      res.json({
        advisories,
        count: advisories.length,
        disclaimer:
          'NOTICE: PFZ advisory represents oceanic thermal fronts and chlorophyll-a concentrations. It provides guidance on prospective fishing areas and does NOT detect fish or guarantee catch.',
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  getNearbyPfz: async (req: Request, res: Response) => {
    try {
      const { lat, lon } = req.query;
      if (!lat || !lon) {
        return res.status(400).json({ error: 'lat and lon query params required' });
      }

      const pLat = parseFloat(lat as string);
      const pLon = parseFloat(lon as string);

      const advisories = await db.getPfzAdvisories();
      const withDistance = advisories.map((pfz) => {
        // Compute centroid
        const coords = pfz.coordinates_json;
        const cLon = coords.reduce((acc, c) => acc + c[0], 0) / coords.length;
        const cLat = coords.reduce((acc, c) => acc + c[1], 0) / coords.length;
        const distMeters = haversineDistanceMeters(
          { latitude: pLat, longitude: pLon },
          { latitude: cLat, longitude: cLon }
        );
        return {
          ...pfz,
          distance_to_vessel_km: parseFloat((distMeters / 1000).toFixed(1)),
          distance_to_vessel_nm: parseFloat((distMeters / 1852).toFixed(1)),
        };
      });

      withDistance.sort((a, b) => a.distance_to_vessel_km - b.distance_to_vessel_km);

      res.json({
        nearby_advisories: withDistance,
        nearest_zone_km: withDistance[0]?.distance_to_vessel_km ?? null,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  /**
   * GET /api/pfz/boat-guidance/:boatId
   * Computes localized layman PFZ directional & weather guidance from a boat's live GPS
   */
  getBoatGuidance: async (req: Request, res: Response) => {
    try {
      const boatId = (req.params.boatId as string) || 'BOAT_001';
      const boat = await db.getBoatById(boatId);
      if (!boat) {
        return res.status(404).json({ error: `Boat '${boatId}' not found` });
      }
      const [advisories, forecasts] = await Promise.all([
        db.getPfzAdvisories(),
        db.getWeatherForecasts(),
      ]);
      const guidance = generateBoatPfzGuidance(boat, advisories, forecasts);
      res.json({ guidance });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  /**
   * GET /api/pfz/fleet-guidance
   * Computes live layman PFZ guidance for all boats with valid GPS fixes
   */
  getFleetGuidance: async (_req: Request, res: Response) => {
    try {
      const [boats, advisories, forecasts] = await Promise.all([
        db.getBoats(),
        db.getPfzAdvisories(),
        db.getWeatherForecasts(),
      ]);
      const guidances = boats.map((b) => generateBoatPfzGuidance(b, advisories, forecasts));
      res.json({ guidances, count: guidances.length });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  /**
   * POST /api/pfz/import
   * Imports official or custom PFZ polygon coordinates / GeoJSON into the system
   */
  importPfz: async (req: Request, res: Response) => {
    try {
      const body = req.body || {};
      const coords = body.coordinates_json;
      if (!Array.isArray(coords) || coords.length < 3) {
        return res.status(400).json({
          error: 'coordinates_json must be an array of at least 3 [lon, lat] points',
        });
      }

      const advisoryId = body.advisory_id || `PFZ_IMP_${Date.now()}`;
      const saved = await db.addPfzAdvisory({
        advisory_id: advisoryId,
        source: body.source || 'INCOIS_IMPORTED_BULLETIN',
        sector: body.sector || 'Custom Coastal PFZ Sector',
        publication_date: body.publication_date || new Date().toISOString(),
        valid_until: body.valid_until || new Date(Date.now() + 86400000).toISOString(),
        category: body.category || 'CHLOROPHYLL_SST_FRONT',
        depth_contour_range_m: body.depth_contour_range_m || '30m - 55m',
        bearing_from_port_deg: Number(body.bearing_from_port_deg) || 270,
        distance_from_port_km: Number(body.distance_from_port_km) || 15,
        coordinates_json: coords,
        data_freshness_hrs: Number(body.data_freshness_hrs) || 1.0,
        disclaimer:
          'PFZ advisory provides oceanic convergence front locations and does NOT detect fish or guarantee catch.',
      });

      wsService.broadcast('PFZ_UPDATE', saved);
      res.status(201).json({ advisory: saved, message: 'PFZ advisory imported successfully' });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  /**
   * POST /api/pfz/broadcast/:boatId
   * Dispatches layman PFZ guidance to Boat OLED queue, MQTT advisory channel, WebSocket Wheelhouse View & Fisherman SMS
   */
  broadcastGuidance: async (req: Request, res: Response) => {
    try {
      const boatId = (req.params.boatId as string) || 'LIVE_HW_01';
      const lang = (req.body?.language as string) || 'kn';
      const officerName = (req.body?.officer_name as string) || 'ICG_OPERATOR';
      const deliverSms = Boolean(req.body?.deliver_sms);
      const boat = await db.getBoatById(boatId);
      if (!boat) {
        return res.status(404).json({ error: `Boat '${boatId}' not found` });
      }

      const [advisories, forecasts] = await Promise.all([
        db.getPfzAdvisories(),
        db.getWeatherForecasts(),
      ]);
      const guidance = generateBoatPfzGuidance(boat, advisories, forecasts);
      const targetPhone = (req.body?.phone_number as string) || boat.owner_phone;

      // 1. Queue immediate popup + chime on physical ESP32 SH1106 OLED for next Wi-Fi/USB heartbeat
      queueBoatPfzDelivery(boatId, {
        officerName,
        language: lang,
        alertNow: true,
      });

      // 2. Publish over MQTT vessel advisory channel
      mqttService.publishTelemetry(`maritime/boats/${boatId}/advisory`, {
        boat_id: boatId,
        language: lang,
        oled_compact: guidance.oled_compact,
        message: (guidance.messages as any)[lang] || guidance.messages.en,
        nearest_pfz: guidance.nearest_pfz,
        timestamp: new Date().toISOString(),
      });

      // 3. Real-time push to Fisherman Wheelhouse screens & dashboard operators
      wsService.broadcast('PFZ_GUIDANCE', {
        boat_id: boatId,
        language: lang,
        delivered_by: officerName,
        timestamp: new Date().toISOString(),
        guidance,
      });

      // 4. Optional SMS dispatch to fisherman mobile phone via CircuitDigest Cloud SMS
      let smsResult: PfzSmsResult | null = null;
      if (deliverSms && guidance.nearest_pfz && guidance.direction) {
        smsResult = await sendPfzSmsToFisherman({
          recipientPhone: targetPhone,
          boatId,
          directionName: guidance.direction.labels.en,
          distanceNm: guidance.nearest_pfz.distance_nm,
          bearingDeg: guidance.nearest_pfz.bearing_deg,
          apiKeyOverride: typeof req.body?.sms_api_key === 'string' ? req.body.sms_api_key : undefined,
        });
      }

      await db.recordAuditLog({
        username: officerName,
        action: 'PFZ_GUIDANCE_BROADCAST',
        target_entity: 'BOAT',
        target_id: boatId,
        details_json: {
          language: lang,
          oled_compact: guidance.oled_compact,
          nearest_sector: guidance.nearest_pfz?.sector || null,
          distance_nm: guidance.nearest_pfz?.distance_nm || null,
          sms_status: smsResult?.status_text || 'NOT_REQUESTED',
        },
        created_at: new Date().toISOString(),
      });

      res.json({
        success: true,
        boat_id: boatId,
        language: lang,
        oled_compact: guidance.oled_compact,
        delivery_channels: {
          mqtt_advisory: true,
          websocket_wheelhouse: true,
          esp32_oled_queued: true,
          sms: smsResult,
        },
        guidance,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },
};
