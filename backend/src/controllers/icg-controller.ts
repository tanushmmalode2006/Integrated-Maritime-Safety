/**
 * ICG Command Controller: Multi-Station Auth, Patrol Asset Management, Tactical Dispatches
 * Integrated Safety & Fishing Advisory System
 * Developed for Indian Coast Guard Maritime Command & NIE Mysuru
 */

import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { db } from '../database/db';
import { config } from '../config';
import { wsService } from '../websocket/ws-service';

export const icgController = {
  /**
   * Official Indian Coast Guard Multi-Station Login
   */
  login: async (req: Request, res: Response) => {
    try {
      const { username, password, station_code } = req.body;

      if (!username) {
        return res.status(400).json({ error: 'Username or Service Number is required' });
      }

      // Check officer in database
      const officer = await db.getOfficerByUsername(username);
      const stations = await db.getIcgStations();
      const station = stations.find((s) => s.station_code === (station_code || officer?.station_code));

      // Validate credentials (default demo password is password123 or matches officer)
      if (officer && password && password !== 'password123' && password !== officer.password_hash) {
        return res.status(401).json({ error: 'Invalid officer credentials or PIN' });
      }

      // Use officer profile or construct from valid station login
      const selectedStation = station || stations[0];
      const officerData = officer || {
        service_number: req.body.service_number || 'ICG-04812-M',
        username: username,
        full_name: req.body.full_name || 'Duty Operations Officer',
        rank: req.body.rank || 'Commandant (JG)',
        station_code: selectedStation.station_code,
        role: 'OPERATIONS_OFFICER',
      };

      const payload = {
        service_number: officerData.service_number,
        username: officerData.username,
        rank: officerData.rank,
        full_name: officerData.full_name,
        station_code: selectedStation.station_code,
        station_name: selectedStation.name,
        role: officerData.role,
      };

      const token = jwt.sign(payload, config.jwtSecret, { expiresIn: '24h' });

      await db.recordAuditLog({
        service_number: officerData.service_number,
        username: officerData.username,
        station_code: selectedStation.station_code,
        action: 'ICG_OFFICER_LOGIN',
        target_entity: 'ICG_STATION',
        target_id: selectedStation.station_code,
        details_json: {
          rank: officerData.rank,
          ip: req.ip,
          userAgent: req.headers['user-agent'],
        },
      });

      return res.json({
        token,
        officer: officerData,
        station: selectedStation,
        expiresIn: 86400,
      });
    } catch (err: any) {
      console.error(' [ICG] Login error:', err.message);
      return res.status(500).json({ error: 'Internal Coast Guard auth error' });
    }
  },

  /**
   * List all Coast Guard Ground Stations & Headquarters
   */
  getStations: async (_req: Request, res: Response) => {
    try {
      const stations = await db.getIcgStations();
      return res.json({ stations });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  },

  /**
   * List active Coast Guard Patrol Assets (Ships, Interceptor Boats, Aircraft)
   */
  getAssets: async (_req: Request, res: Response) => {
    try {
      const assets = await db.getIcgAssets();
      return res.json({ assets });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  },

  /**
   * Get specific ICG Asset status
   */
  getAssetById: async (req: Request, res: Response) => {
    try {
      const asset = await db.getIcgAssetById(req.params.id as string);
      if (!asset) {
        return res.status(404).json({ error: 'ICG Asset not found' });
      }
      return res.json({ asset });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  },

  /**
   * Forward Alert & Dispatch/Task an ICG Vessel/Boat for Intercept
   */
  dispatchAsset: async (req: Request, res: Response) => {
    try {
      const { asset_id, target_boat_id, incident_id, tasking_order, officer_name } = req.body;

      if (!asset_id || !target_boat_id) {
        return res.status(400).json({ error: 'asset_id and target_boat_id are required for tasking' });
      }

      const assignedOfficer = officer_name || 'DHQ-3 Duty Ops Officer';
      const orderText =
        tasking_order ||
        `Immediate SAR/Security Intercept Order: Steer intercept vector towards distressed vessel ${target_boat_id}. Establish VHF Ch 16 communications and render immediate maritime assistance.`;

      const updatedAsset = await db.dispatchIcgAsset(
        asset_id,
        target_boat_id,
        incident_id || '',
        orderText,
        assignedOfficer
      );

      if (!updatedAsset) {
        return res.status(404).json({ error: `ICG Asset ${asset_id} not found` });
      }

      // Record in Coast Guard audit trail
      await db.recordAuditLog({
        username: assignedOfficer,
        action: 'ICG_ASSET_TASKED_INTERCEPT',
        target_entity: 'ICG_PATROL_ASSET',
        target_id: asset_id,
        details_json: {
          target_boat_id,
          incident_id,
          tasking_order: orderText,
          mission: updatedAsset.current_mission,
        },
      });

      // Broadcast real-time tactical alert to all connected dashboards
      wsService.broadcast('ACK_UPDATE', {
        action: 'ICG_DISPATCH',
        asset: updatedAsset,
        target_boat_id,
        incident_id,
      });

      return res.json({
        success: true,
        message: `Action Order successfully transmitted to ${updatedAsset.name} (${updatedAsset.pennant_number}). Intercept course plotted.`,
        asset: updatedAsset,
      });
    } catch (err: any) {
      console.error(' [ICG] Dispatch error:', err.message);
      return res.status(500).json({ error: err.message });
    }
  },

  /**
   * Update ICG Asset Operational State (STANDBY_READY, ON_PATROL, ON_SCENE, RESCUE_COMPLETED)
   */
  updateAssetStatus: async (req: Request, res: Response) => {
    try {
      const { status } = req.body;
      const assetId = req.params.id as string;

      const validStatuses = [
        'STANDBY_READY',
        'ON_PATROL',
        'TASKED_INTERCEPT',
        'ON_SCENE',
        'RESCUE_COMPLETED',
        'MAINTENANCE',
      ];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
      }

      const updatedAsset = await db.updateIcgAssetStatus(assetId, status);
      if (!updatedAsset) {
        return res.status(404).json({ error: 'ICG Asset not found' });
      }

      wsService.broadcast('ACK_UPDATE', {
        action: 'ICG_ASSET_STATUS_CHANGE',
        asset: updatedAsset,
      });

      return res.json({
        success: true,
        message: `Status of ${updatedAsset.name} updated to ${status}`,
        asset: updatedAsset,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  },
};
