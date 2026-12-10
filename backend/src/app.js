import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { config } from './configuration/env.js';
import { authenticateOptional } from './utilities/auth.js';
import { errorHandler } from './utilities/validation.js';
import authRoutes from './api/authRoutes.js';
import dashboardRoutes from './api/dashboardRoutes.js';
import weatherRoutes from './api/weatherRoutes.js';
import disasterRoutes from './api/disasterRoutes.js';
import inventoryRoutes from './api/inventoryRoutes.js';
import vehicleRoutes from './api/vehicleRoutes.js';
import routeRoutes from './api/routeRoutes.js';
import orderRoutes from './api/orderRoutes.js';
import agentRoutes from './api/agentRoutes.js';
import reportRoutes from './api/reportRoutes.js';

export function createApp() {
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        const allowed = [config.frontendUrl, 'http://localhost:5173', 'http://127.0.0.1:5173'];
        if (allowed.includes(origin) || origin.endsWith('.vercel.app')) {
          return callback(null, true);
        }
        return callback(null, true);
      },
      credentials: true,
    })
  );

  app.use(
    rateLimit({
      windowMs: config.rateLimitWindowMs,
      max: config.rateLimitMax,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(authenticateOptional);

  app.get('/', (_req, res) => {
    res.json({
      name: 'AEGIS-GRID Emergency Response & Supply Chain Coordination API',
      health: '/api/health',
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api', dashboardRoutes);
  app.use('/api/weather', weatherRoutes);
  app.use('/api/disasters', disasterRoutes);
  app.use('/api', inventoryRoutes);
  app.use('/api/vehicles', vehicleRoutes);
  app.use('/api/routes', routeRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/agents', agentRoutes);
  app.use('/api', reportRoutes);

  app.use((_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  app.use(errorHandler);
  return app;
}
