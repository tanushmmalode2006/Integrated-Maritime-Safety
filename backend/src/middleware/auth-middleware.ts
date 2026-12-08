/**
 * Authentication Middleware: JWT verification and Role-Based Access Control
 * Integrated Safety & Fishing Advisory System
 * NIE Mysuru - Dept of ECE
 */

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';

export interface AuthenticatedUser {
  id: string;
  username: string;
  role: 'ADMIN' | 'OPERATOR' | 'BOAT_OWNER';
  name: string;
}

export interface AuthRequest extends Request {
  user?: AuthenticatedUser;
}

export function authenticateJwt(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    // In local development or demonstration mode, allow fallback guest operator
    if (config.env === 'development' || process.env.DEMO_MODE === 'true') {
      req.user = {
        id: 'a0000000-0000-0000-0000-000000000002',
        username: 'operator_mangalore',
        role: 'OPERATOR',
        name: 'Dhakka Port Operations Officer',
      };
      return next();
    }
    return res.status(401).json({ error: 'Authorization header required' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, config.jwtSecret) as AuthenticatedUser;
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(403).json({ error: 'Invalid or expired authentication token' });
  }
}

export function requireRole(...roles: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthenticated request' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Insufficient permissions. Required: [${roles.join(', ')}], Current: ${req.user.role}`,
      });
    }
    next();
  };
}
