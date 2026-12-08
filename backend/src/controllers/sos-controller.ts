/**
 * SOS Incident Controller: Emergency lifecycle management, acknowledgements, resolution
 * Integrated Safety & Fishing Advisory System
 * NIE Mysuru - Dept of ECE
 */

import { Request, Response } from 'express';
import { db } from '../database/db';
import { wsService } from '../websocket/ws-service';
import { mqttService } from '../mqtt/mqtt-service';
import { AuthRequest } from '../middleware/auth-middleware';

export const sosController = {
  getSosEvents: async (req: Request, res: Response) => {
    try {
      const statusFilter = req.query.status as string;
      const events = await db.getSosEvents(statusFilter);
      res.json({ events, count: events.length });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  triggerSos: async (req: AuthRequest, res: Response) => {
    try {
      const { boat_id, latitude, longitude, emergency_category, delivery_channel } = req.body;
      if (!boat_id || latitude === undefined || longitude === undefined) {
        return res.status(400).json({ error: 'Missing mandatory SOS fields (boat_id, latitude, longitude)' });
      }

      const eventId = `SOS_${Date.now()}`;
      const saved = await db.recordSosEvent({
        event_id: eventId,
        boat_id,
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        emergency_category: emergency_category || 'VESSEL_DISTRESS',
        transmission_status: 'ACKNOWLEDGED',
        incident_status: 'ACTIVE',
        delivery_channel: delivery_channel || 'CELLULAR_MQTT',
        gps_valid: true,
        station_code: (req.body.station_code as string) || 'ICG_DHQ3_MANGALORE',
        recorded_at: new Date().toISOString(),
      });

      // Send ACK back over MQTT
      mqttService.publishAck(saved.boat_id, saved.event_id);

      // Realtime push
      wsService.broadcast('SOS_ALERT', saved);

      await db.recordAuditLog({
        username: req.user?.username || 'SYSTEM_SIMULATOR',
        action: 'TRIGGER_SOS',
        target_entity: 'SOS_EVENT',
        target_id: saved.event_id,
        details_json: saved,
        created_at: new Date().toISOString(),
      });

      res.status(201).json({ sos_event: saved, message: 'SOS event registered and broadcasted' });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  updateIncidentStatus: async (req: AuthRequest, res: Response) => {
    try {
      const id = req.params.id as string;
      const { status, resolution_notes } = req.body;

      if (!status || !['ACKNOWLEDGED', 'UNDER_INVESTIGATION', 'RESOLVED'].includes(status)) {
        return res.status(400).json({
          error: 'Valid incident status required: ACKNOWLEDGED | UNDER_INVESTIGATION | RESOLVED',
        });
      }

      const operatorName = req.user?.name || req.user?.username || 'Tactical Operator';
      const updated = await db.updateSosStatus(id, status, operatorName, resolution_notes);

      if (!updated) {
        return res.status(404).json({ error: `SOS event '${id}' not found` });
      }

      // Broadcast update
      wsService.broadcast('ACK_UPDATE', updated);

      await db.recordAuditLog({
        username: req.user?.username || 'OPERATOR',
        action: `SOS_${status}`,
        target_entity: 'SOS_EVENT',
        target_id: id,
        details_json: { status, resolution_notes, operator: operatorName },
        created_at: new Date().toISOString(),
      });

      res.json({ sos_event: updated });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },
};
