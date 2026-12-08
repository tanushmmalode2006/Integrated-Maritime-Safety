/**
 * Boat Controller: Fleet management, Telemetry retrieval, and Track history
 * Integrated Safety & Fishing Advisory System
 * NIE Mysuru - Dept of ECE
 */

import { Request, Response } from 'express';
import { db } from '../database/db';
import { AuthRequest } from '../middleware/auth-middleware';

export const boatController = {
  getBoats: async (_req: Request, res: Response) => {
    try {
      const boats = await db.getBoats();
      res.json({ boats, count: boats.length });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  getBoatById: async (req: Request, res: Response) => {
    try {
      const id = req.params.id as string;
      const boat = await db.getBoatById(id);
      if (!boat) {
        return res.status(404).json({ error: `Boat '${id}' not found` });
      }
      res.json({ boat });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  createBoat: async (req: AuthRequest, res: Response) => {
    try {
      const {
        boat_id,
        name,
        registration_number,
        category,
        owner_name,
        owner_phone,
        length_meters,
        crew_capacity,
        base_port,
        device_id,
      } = req.body;

      if (!boat_id || !name || !owner_name || !owner_phone) {
        return res.status(400).json({ error: 'Missing mandatory boat registration fields' });
      }

      const created = await db.createBoat({
        boat_id,
        name,
        registration_number: registration_number || '',
        category: category || 'TRADITIONAL_MOTORIZED',
        owner_name,
        owner_phone,
        length_meters: parseFloat(length_meters) || 10.0,
        crew_capacity: parseInt(crew_capacity, 10) || 6,
        base_port: base_port || 'Dhakka Fishing Port, Mangalore',
        device_id: device_id || `DEV_ESP32_${Date.now()}`,
        is_active: true,
      });

      await db.recordAuditLog({
        username: req.user?.username || 'SYSTEM',
        action: 'CREATE_BOAT',
        target_entity: 'BOAT',
        target_id: created.boat_id,
        details_json: created,
        created_at: new Date().toISOString(),
      });

      res.status(201).json({ boat: created });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  updateBoat: async (req: AuthRequest, res: Response) => {
    try {
      const id = req.params.id as string;
      const updated = await db.updateBoat(id, req.body);
      if (!updated) {
        return res.status(404).json({ error: `Boat '${id}' not found` });
      }

      await db.recordAuditLog({
        username: req.user?.username || 'SYSTEM',
        action: 'UPDATE_BOAT',
        target_entity: 'BOAT',
        target_id: id,
        details_json: req.body,
        created_at: new Date().toISOString(),
      });

      res.json({ boat: updated });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  getBoatTrack: async (req: Request, res: Response) => {
    try {
      const id = req.params.id as string;
      const limit = parseInt(req.query.limit as string, 10) || 200;
      const track = await db.getBoatTrack(id, limit);
      res.json({ boat_id: id, track, point_count: track.length });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  getLatestPositions: async (_req: Request, res: Response) => {
    try {
      const positions = await db.getLatestPositions();
      res.json({ positions, count: positions.length });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },
};
