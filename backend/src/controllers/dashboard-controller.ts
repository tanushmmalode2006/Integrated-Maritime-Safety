/**
 * Dashboard & Audit Controller: Summary Metrics and Activity Feed
 * Integrated Safety & Fishing Advisory System
 * NIE Mysuru - Dept of ECE
 */

import { Request, Response } from 'express';
import { db } from '../database/db';

export const dashboardController = {
  getSummary: async (_req: Request, res: Response) => {
    try {
      const summary = await db.getDashboardSummary();
      res.json(summary);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  getActivity: async (_req: Request, res: Response) => {
    try {
      const auditLogs = await db.getAuditLogs(50);
      const sosEvents = await db.getSosEvents('ALL');
      res.json({
        recent_activity: auditLogs,
        recent_sos: sosEvents.slice(0, 10),
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  getAuditLogs: async (req: Request, res: Response) => {
    try {
      const limit = parseInt(req.query.limit as string, 10) || 100;
      const logs = await db.getAuditLogs(limit);
      res.json({ audit_logs: logs, count: logs.length });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },
};
