/**
 * Weather & PFZ Advisory Controllers
 * Integrated Safety & Fishing Advisory System
 * NIE Mysuru - Dept of ECE
 */

import { Request, Response } from 'express';
import { db } from '../database/db';
import { haversineDistanceMeters } from '../utils/gis';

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
};
