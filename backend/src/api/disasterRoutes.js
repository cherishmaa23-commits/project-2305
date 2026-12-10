import { Router } from 'express';
import { z } from 'zod';
import { dbState } from '../services/database.js';
import { broadcast } from '../services/websocket.js';
import { requireAuth, requireRole } from '../utilities/auth.js';
import { validateBody } from '../utilities/validation.js';

const router = Router();

const areaSchema = z.object({
  name: z.string().min(3),
  region: z.string().min(2),
  disaster_type: z.enum(['Flood', 'Cyclone', 'Earthquake', 'Landslide', 'Supply Disruption', 'Heatwave']),
  severity: z.enum(['Critical', 'High', 'Moderate', 'Low']),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  radius_km: z.number().positive().max(250),
  affected_population: z.number().int().nonnegative(),
  access_status: z.enum(['Open', 'Restricted', 'Cut Off']),
  summary: z.string().min(5),
});

router.get('/', (_req, res) => {
  res.json({
    isDemoData: true,
    areas: dbState.affected_areas,
    alerts: dbState.emergency_alerts,
  });
});

router.post('/', requireAuth, requireRole('admin', 'coordinator'), validateBody(areaSchema), (req, res) => {
  const newArea = {
    id: `AREA-${String(dbState.affected_areas.length + 1).padStart(2, '0')}`,
    ...req.validated,
    is_demo_data: true,
    reported_at: new Date().toISOString(),
  };
  dbState.affected_areas.unshift(newArea);
  broadcast('AREA_REPORTED', newArea);
  res.status(201).json(newArea);
});

router.get('/alerts', (_req, res) => {
  res.json({ alerts: dbState.emergency_alerts });
});

router.patch('/alerts/:id/acknowledge', requireAuth, requireRole('admin', 'coordinator'), (req, res) => {
  const alert = dbState.emergency_alerts.find((a) => a.id === req.params.id);
  if (!alert) {
    return res.status(404).json({ error: 'Emergency alert not found.' });
  }
  alert.acknowledged = true;
  alert.acknowledged_by = req.user.email;
  broadcast('ALERT_ACKNOWLEDGED', alert);
  return res.json(alert);
});

export default router;
