import { Router } from 'express';
import { fetchWeatherSnapshot } from '../services/weatherService.js';
import { runWeatherAgent } from '../agents/orchestrator.js';
import { requireAuth, requireRole } from '../utilities/auth.js';

const router = Router();

router.get('/', async (_req, res) => {
  const snapshot = await fetchWeatherSnapshot();
  res.json(snapshot);
});

router.post('/refresh', requireAuth, requireRole('admin', 'coordinator'), async (_req, res) => {
  const result = await runWeatherAgent(`WX-POLL-${Date.now()}`);
  res.json(result.weather);
});

export default router;
