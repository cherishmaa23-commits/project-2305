import { Router } from 'express';
import { z } from 'zod';
import { config, getIntegrationStatus } from '../configuration/env.js';
import { dbState, resetDemoState } from '../services/database.js';
import { requireAuth, requireRole } from '../utilities/auth.js';
import { validateBody } from '../utilities/validation.js';

const router = Router();

const settingsSchema = z.object({
  demoSimulationEnabled: z.boolean().optional(),
  autoWeatherPollMinutes: z.number().int().min(1).max(60).optional(),
  requireHumanApprovalForDispatch: z.boolean().optional(),
  requireHumanApprovalForUnverifiedRoutes: z.boolean().optional(),
  lowStockAlertMultiplier: z.number().min(0.5).max(3).optional(),
});

router.get('/reports/overview', (_req, res) => {
  const deliveriesByDay = [
    { day: 'Day -5', completed: 4, pending: 2, volumeUnits: 620 },
    { day: 'Day -4', completed: 7, pending: 1, volumeUnits: 980 },
    { day: 'Day -3', completed: 5, pending: 3, volumeUnits: 740 },
    { day: 'Day -2', completed: 9, pending: 2, volumeUnits: 1320 },
    { day: 'Yesterday', completed: 11, pending: 2, volumeUnits: 1640 },
    {
      day: 'Today',
      completed: dbState.relief_orders.filter((o) => o.status === 'Delivered').length,
      pending: dbState.relief_orders.filter((o) => o.status !== 'Delivered' && o.status !== 'Cancelled').length,
      volumeUnits: dbState.relief_orders.reduce((s, o) => s + o.total_quantity, 0),
    },
  ];

  const categoryDistribution = Object.values(
    dbState.inventory.reduce((acc, item) => {
      if (!acc[item.category]) {
        acc[item.category] = { name: item.category, totalStock: 0, reserved: 0 };
      }
      acc[item.category].totalStock += item.quantity;
      acc[item.category].reserved += item.reserved_quantity;
      return acc;
    }, {})
  );

  const agentActivitySummary = dbState.ai_agents.map((a) => ({
    name: a.name.replace(' Agent', ''),
    tasksCompleted: a.tasks_completed,
    logsCount: dbState.agent_logs.filter((l) => l.agent_id === a.id).length,
  }));

  res.json({
    isDemoData: true,
    deliveriesByDay,
    categoryDistribution,
    agentActivitySummary,
    totals: {
      suppliers: dbState.suppliers.length,
      inventoryItems: dbState.inventory.length,
      vehicles: dbState.vehicles.length,
      affectedPopulation: dbState.affected_areas.reduce((s, a) => s + a.affected_population, 0),
      ordersTotal: dbState.relief_orders.length,
    },
  });
});

router.get('/settings', (_req, res) => {
  res.json({
    settings: dbState.settings,
    integrations: getIntegrationStatus(),
    serverInfo: {
      nodeVersion: process.version,
      environment: config.nodeEnv,
    },
  });
});

router.patch('/settings', requireAuth, requireRole('admin'), validateBody(settingsSchema), (req, res) => {
  Object.assign(dbState.settings, req.validated);
  res.json({ settings: dbState.settings });
});

router.post('/settings/reset-demo', requireAuth, requireRole('admin'), (_req, res) => {
  resetDemoState();
  res.json({ message: 'Demonstration data restored to initial snapshot.' });
});

export default router;
