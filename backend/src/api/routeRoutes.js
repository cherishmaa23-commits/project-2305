import { Router } from 'express';
import { z } from 'zod';
import { dbState } from '../services/database.js';
import { calculateAlternativeRoute } from '../services/routingService.js';
import { broadcast } from '../services/websocket.js';
import { requireAuth, requireRole } from '../utilities/auth.js';
import { validateBody } from '../utilities/validation.js';

const router = Router();

const calcSchema = z.object({
  origin_name: z.string().min(2),
  origin_lat: z.number().min(-90).max(90),
  origin_lng: z.number().min(-180).max(180),
  destination_name: z.string().min(2),
  destination_lat: z.number().min(-90).max(90),
  destination_lng: z.number().min(-180).max(180),
  avoid_cutoff_zones: z.boolean().default(true),
});

const verifySchema = z.object({
  verification_status: z.enum(['Verified Clear', 'Unverified - Field Caution', 'Officially Closed', 'Restricted']),
  authority_source: z.string().min(3),
  restrictions: z.string().optional(),
});

router.get('/', (_req, res) => {
  res.json({
    safetyPolicy: 'Routes are never marked Verified Clear without authoritative civil/DOT verification and human sign-off.',
    routes: dbState.route_information,
  });
});

router.post('/calculate', requireAuth, requireRole('admin', 'coordinator'), validateBody(calcSchema), async (req, res) => {
  const route = await calculateAlternativeRoute({
    originName: req.validated.origin_name,
    originLat: req.validated.origin_lat,
    originLng: req.validated.origin_lng,
    destinationName: req.validated.destination_name,
    destinationLat: req.validated.destination_lat,
    destinationLng: req.validated.destination_lng,
    avoidCutOffZones: req.validated.avoid_cutoff_zones,
  });
  dbState.route_information.unshift(route);
  broadcast('ROUTE_CALCULATED', route);
  res.status(201).json(route);
});

router.patch('/:id/verify', requireAuth, requireRole('admin', 'coordinator'), validateBody(verifySchema), (req, res) => {
  const route = dbState.route_information.find((r) => r.id === req.params.id);
  if (!route) {
    return res.status(404).json({ error: 'Route not found.' });
  }
  route.verification_status = req.validated.verification_status;
  route.authority_source = req.validated.authority_source;
  if (req.validated.restrictions !== undefined) {
    route.restrictions = req.validated.restrictions;
  }
  route.requires_human_approval = req.validated.verification_status !== 'Verified Clear';
  route.approved_by = req.user.name || req.user.email;
  route.approved_at = new Date().toISOString();

  broadcast('ROUTE_VERIFIED', route);
  return res.json(route);
});

export default router;
