import { Router } from 'express';
import { z } from 'zod';
import { dbState } from '../services/database.js';
import { broadcast } from '../services/websocket.js';
import { requireAuth, requireRole } from '../utilities/auth.js';
import { validateBody } from '../utilities/validation.js';

const router = Router();

const statusSchema = z.object({
  status: z.enum(['Available', 'Assigned', 'In Transit', 'Delayed', 'Delivered']),
});

router.get('/', (_req, res) => {
  res.json({
    gpsMode: 'SIMULATED_DEMO',
    notice: 'Vehicle GPS coordinates are simulated for demonstration mode and must not be treated as live field telemetry.',
    vehicles: dbState.vehicles.map((v) => {
      const delivery = dbState.deliveries.find((d) => d.order_id === v.assigned_order_id);
      return {
        ...v,
        delivery_progress: delivery?.progress_percent ?? 0,
        delay_reason: delivery?.delay_reason ?? null,
      };
    }),
  });
});

router.patch('/:id/status', requireAuth, requireRole('admin', 'coordinator'), validateBody(statusSchema), (req, res) => {
  const vehicle = dbState.vehicles.find((v) => v.id === req.params.id);
  if (!vehicle) {
    return res.status(404).json({ error: 'Vehicle not found.' });
  }
  vehicle.status = req.validated.status;
  vehicle.last_ping = new Date().toISOString();
  if (req.validated.status === 'Available') {
    vehicle.assigned_order_id = null;
    vehicle.speed_kmh = 0;
  }
  broadcast('VEHICLE_UPDATED', vehicle);
  return res.json(vehicle);
});

router.post('/simulate-tick', requireAuth, requireRole('admin', 'coordinator'), (_req, res) => {
  if (!dbState.settings.demoSimulationEnabled) {
    return res.status(400).json({ error: 'Demo simulation mode is disabled in Settings.' });
  }

  const updated = [];
  for (const vehicle of dbState.vehicles) {
    if (vehicle.status === 'In Transit' || vehicle.status === 'Delayed') {
      const order = dbState.relief_orders.find((o) => o.id === vehicle.assigned_order_id);
      if (order) {
        const dLat = order.destination_lat - vehicle.current_lat;
        const dLng = order.destination_lng - vehicle.current_lng;
        const step = vehicle.status === 'Delayed' ? 0.08 : 0.22;
        vehicle.current_lat = Number((vehicle.current_lat + dLat * step).toFixed(5));
        vehicle.current_lng = Number((vehicle.current_lng + dLng * step).toFixed(5));
        vehicle.speed_kmh = vehicle.status === 'Delayed' ? 14 : 54;
        vehicle.last_ping = new Date().toISOString();
        vehicle.gps_source = 'SIMULATED_DEMO';

        const delivery = dbState.deliveries.find((d) => d.order_id === order.id);
        if (delivery) {
          delivery.progress_percent = Math.min(98, delivery.progress_percent + (vehicle.status === 'Delayed' ? 6 : 14));
        }
        updated.push(vehicle);
      }
    }
  }

  broadcast('VEHICLES_TICK', updated);
  return res.json({ gpsMode: 'SIMULATED_DEMO', updatedCount: updated.length, vehicles: dbState.vehicles });
});

export default router;
