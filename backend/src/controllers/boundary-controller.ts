/**
 * Boundary Controller: Geofence polygons, evaluations, and boundary events
 * Integrated Safety & Fishing Advisory System
 * NIE Mysuru - Dept of ECE
 */

import { Request, Response } from 'express';
import { db } from '../database/db';
import { evaluateBoundaryStatus } from '../utils/gis';

export const boundaryController = {
  getBoundaries: async (_req: Request, res: Response) => {
    try {
      const boundaries = await db.getBoundaries();
      res.json({ boundaries, count: boundaries.length });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  evaluatePosition: async (req: Request, res: Response) => {
    try {
      const { latitude, longitude, boundary_code } = req.body;
      const code = boundary_code || 'ZONE_SAFE_MANGALORE';
      const boundary = await db.getBoundaryByCode(code);

      if (!boundary) {
        return res.status(404).json({ error: `Boundary zone '${code}' not found` });
      }

      const evalResult = evaluateBoundaryStatus(
        { latitude: parseFloat(latitude), longitude: parseFloat(longitude) },
        true,
        boundary.coordinates_json,
        boundary.warning_buffer_meters
      );

      res.json({
        boundary_code: code,
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        ...evalResult,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },
};
