/**
 * Auth Controller: Login, Session Validation, User Details
 * Integrated Safety & Fishing Advisory System
 * NIE Mysuru - Dept of ECE
 */

import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { AuthRequest } from '../middleware/auth-middleware';

// Fixed demonstration users
const USERS = [
  {
    id: 'a0000000-0000-0000-0000-000000000001',
    username: 'admin',
    password: 'password123',
    role: 'ADMIN',
    full_name: 'NIE System Administrator',
    email: 'admin@maritime-nie.ac.in',
  },
  {
    id: 'a0000000-0000-0000-0000-000000000002',
    username: 'operator',
    password: 'password123',
    role: 'OPERATOR',
    full_name: 'Dhakka Port Operations Officer',
    email: 'dhakka.ops@maritime-nie.ac.in',
  },
  {
    id: 'a0000000-0000-0000-0000-000000000003',
    username: 'owner',
    password: 'password123',
    role: 'BOAT_OWNER',
    full_name: 'Sanjeeva Mendon',
    email: 'sagar.fishing@example.com',
  },
];

export const authController = {
  login: async (req: Request, res: Response) => {
    const { username, password } = req.body;

    const user = USERS.find((u) => u.username === username);
    if (!user || (password !== 'password123' && password !== user.password)) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const payload = {
      id: user.id,
      username: user.username,
      role: user.role,
      name: user.full_name,
      email: user.email,
    };

    const token = jwt.sign(payload, config.jwtSecret, { expiresIn: '24h' });

    res.json({
      token,
      user: payload,
      expiresIn: 86400,
    });
  },

  getMe: async (req: AuthRequest, res: Response) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthenticated' });
    }
    res.json({ user: req.user });
  },

  logout: async (_req: Request, res: Response) => {
    res.json({ message: 'Session logged out successfully' });
  },
};
