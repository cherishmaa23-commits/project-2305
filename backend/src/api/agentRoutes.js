import { Router } from 'express';
import { z } from 'zod';
import { dbState } from '../services/database.js';
import {
  runCollaborativeWorkflow,
  runInventoryAgent,
  runRouteAgent,
  runVehicleAgent,
  runWeatherAgent,
} from '../agents/orchestrator.js';
import { requireAuth, requireRole } from '../utilities/auth.js';
import { validateBody } from '../utilities/validation.js';

const router = Router();

const collaborateSchema = z.object({
  area_id: z.string().min(2),
  item_name: z.string().min(2),
  category: z.string().min(2),
  quantity: z.number().int().positive(),
  priority: z.enum(['Critical', 'High', 'Medium', 'Low']).default('High'),
  notes: z.string().optional(),
});

router.get('/', (_req, res) => {
  res.json({
    agents: dbState.ai_agents,
    logs: dbState.agent_logs,
  });
});

router.get('/logs', (req, res) => {
  const agentId = (req.query.agent_id || '').toString();
  const logs = dbState.agent_logs.filter((l) => !agentId || l.agent_id === agentId);
  res.json({ logs });
});

router.post('/collaborate', requireAuth, requireRole('admin', 'coordinator'), validateBody(collaborateSchema), async (req, res) => {
  const result = await runCollaborativeWorkflow({
    areaId: req.validated.area_id,
    itemName: req.validated.item_name,
    category: req.validated.category,
    quantity: req.validated.quantity,
    priority: req.validated.priority,
    notes: req.validated.notes,
  });
  res.status(201).json(result);
});

router.post('/:id/run', requireAuth, requireRole('admin', 'coordinator'), async (req, res) => {
  const correlationId = `MANUAL-${Date.now().toString().slice(-5)}`;
  const id = req.params.id;
  if (id === 'weather-agent') {
    const out = await runWeatherAgent(correlationId);
    return res.json({ agentId: id, correlationId, result: out.log });
  }
  if (id === 'inventory-agent') {
    const out = runInventoryAgent(correlationId, { category: 'Drinking Water', quantity: 50 });
    return res.json({ agentId: id, correlationId, result: out.log });
  }
  if (id === 'vehicle-agent') {
    const out = runVehicleAgent(correlationId, {});
    return res.json({ agentId: id, correlationId, result: out.log });
  }
  if (id === 'route-agent') {
    const out = await runRouteAgent(correlationId, {
      supplier: dbState.suppliers[0],
      area: dbState.affected_areas[0],
    });
    return res.json({ agentId: id, correlationId, result: out.log });
  }
  if (id === 'delivery-agent') {
    const out = await runCollaborativeWorkflow({
      areaId: dbState.affected_areas[0].id,
      itemName: 'Drinking Water (20L Jerrycans)',
      category: 'Drinking Water',
      quantity: 100,
      priority: 'High',
      notes: 'Manual coordination trigger',
    });
    return res.json({ agentId: id, correlationId: out.correlationId, result: out });
  }
  return res.status(404).json({ error: 'Unknown agent ID.' });
});

export default router;
