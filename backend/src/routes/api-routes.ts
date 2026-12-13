/**
 * Express API Routes Definition
 * Integrated Safety & Fishing Advisory System
 * NIE Mysuru - Dept of ECE
 */

import { Router } from 'express';
import { authController } from '../controllers/auth-controller';
import { boatController } from '../controllers/boat-controller';
import { boundaryController } from '../controllers/boundary-controller';
import { sosController } from '../controllers/sos-controller';
import { weatherController, pfzController } from '../controllers/weather-controller';
import { dashboardController } from '../controllers/dashboard-controller';
import { icgController } from '../controllers/icg-controller';
import { hardwareController } from '../controllers/hardware-controller';
import { authenticateJwt } from '../middleware/auth-middleware';

export const apiRouter = Router();

// Authentication & ICG Command Portal Login
apiRouter.post('/auth/login', authController.login);
apiRouter.post('/auth/icg-login', icgController.login);
apiRouter.post('/auth/logout', authController.logout);
apiRouter.get('/auth/me', authenticateJwt, authController.getMe);

// Indian Coast Guard Stations & Patrol Assets
apiRouter.get('/icg/stations', icgController.getStations);
apiRouter.get('/icg/assets', icgController.getAssets);
apiRouter.get('/icg/assets/:id', icgController.getAssetById);
apiRouter.post('/icg/dispatch', icgController.dispatchAsset);
apiRouter.patch('/icg/assets/:id/status', icgController.updateAssetStatus);

// Fleet & Telemetry
apiRouter.get('/boats', boatController.getBoats);
apiRouter.post('/boats', authenticateJwt, boatController.createBoat);
apiRouter.get('/boats/:id', boatController.getBoatById);
apiRouter.put('/boats/:id', authenticateJwt, boatController.updateBoat);
apiRouter.get('/boats/:id/track', boatController.getBoatTrack);
apiRouter.get('/boats/:id/positions', boatController.getBoatTrack);
apiRouter.get('/positions/latest', boatController.getLatestPositions);

// Boundaries & Geofence
apiRouter.get('/boundaries', boundaryController.getBoundaries);
apiRouter.post('/boundaries/evaluate', boundaryController.evaluatePosition);

// SOS Incidents
apiRouter.get('/sos', sosController.getSosEvents);
apiRouter.post('/sos', authenticateJwt, sosController.triggerSos);
apiRouter.post('/sos/trigger', sosController.triggerSos);
apiRouter.patch('/sos/:id/status', authenticateJwt, sosController.updateIncidentStatus);

// Weather & Advisories
apiRouter.get('/weather', weatherController.getWeather);
apiRouter.get('/weather/alerts', weatherController.getAlerts);

// Potential Fishing Zone (PFZ)
apiRouter.get('/pfz', pfzController.getAdvisories);
apiRouter.get('/pfz/nearby', pfzController.getNearbyPfz);
apiRouter.get('/pfz/boat-guidance/:boatId', pfzController.getBoatGuidance);
apiRouter.get('/pfz/fleet-guidance', pfzController.getFleetGuidance);
apiRouter.post('/pfz/import', pfzController.importPfz);
apiRouter.post('/pfz/broadcast/:boatId', pfzController.broadcastGuidance);

// Dashboard Summary & Activity
apiRouter.get('/dashboard/summary', dashboardController.getSummary);
apiRouter.get('/dashboard/activity', dashboardController.getActivity);
apiRouter.get('/audit-logs', dashboardController.getAuditLogs);

// Physical ESP32 Hardware Ingestion & Diagnostics
apiRouter.post('/hardware/telemetry', hardwareController.ingestTelemetry);
apiRouter.post('/hardware/sos', hardwareController.ingestSos);
apiRouter.post('/hardware/command', hardwareController.sendCommand);
apiRouter.get('/hardware/status', hardwareController.getStatus);
