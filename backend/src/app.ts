/**
 * Express Application Setup
 * Integrated Safety & Fishing Advisory System
 * NIE Mysuru - Dept of ECE
 */

import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { config } from './config';
import { apiRouter } from './routes/api-routes';

export const app = express();

// Middlewares
app.use(cors({ origin: config.corsOrigin, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logger
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    if (req.path.startsWith('/api') && req.path !== '/api/dashboard/summary') {
      console.log(` [HTTP] ${req.method} ${req.path} -> ${res.statusCode} (${duration}ms)`);
    }
  });
  next();
});

// Healthcheck endpoint
app.get('/api/health', (_req, res) => {
  res.json({
    project: 'Integrated Safety & Fishing Advisory System',
    institution: 'The National Institute of Engineering, Mysuru',
    department: 'Department of Electronics & Communication Engineering',
    status: 'OPERATIONAL',
    timestamp: new Date().toISOString(),
  });
});

// API Routes
app.use('/api', apiRouter);

// Serve built React Frontend in Production / Single-Server Cloud Deployment
const frontendDistPath = path.resolve(__dirname, '../../frontend/dist');
const frontendIndexHtml = path.join(frontendDistPath, 'index.html');

if (fs.existsSync(frontendIndexHtml)) {
  app.use(express.static(frontendDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/ws')) {
      return next();
    }
    return res.sendFile(frontendIndexHtml);
  });
} else {
  app.get('/', (_req, res) => {
    res.json({
      project: 'Integrated Safety & Fishing Advisory System',
      institution: 'The National Institute of Engineering, Mysuru',
      department: 'Department of Electronics & Communication Engineering',
      status: 'OPERATIONAL',
      apiDocs: '/api/health',
      timestamp: new Date().toISOString(),
    });
  });
}

// Global Error Handler
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(' [ERROR] Unhandled API Exception:', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal Server Error',
    timestamp: new Date().toISOString(),
  });
});
