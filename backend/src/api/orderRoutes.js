import { Router } from 'express';
import { z } from 'zod';
import { dbState } from '../services/database.js';
import { broadcast } from '../services/websocket.js';
import { requireAuth, requireRole } from '../utilities/auth.js';
import { validateBody } from '../utilities/validation.js';

const router = Router();

const createOrderSchema = z.object({
  area_id: z.string().min(2),
  emergency_location: z.string().min(2),
  destination_lat: z.number().min(-90).max(90),
  destination_lng: z.number().min(-180).max(180),
  item_name: z.string().min(2),
  category: z.string().min(2),
  quantity: z.number().int().positive(),
  unit: z.string().default('units'),
  assigned_supplier_id: z.string().nullable().optional(),
  assigned_vehicle_id: z.string().nullable().optional(),
  route_id: z.string().nullable().optional(),
  priority: z.enum(['Critical', 'High', 'Medium', 'Low']).default('High'),
  notes: z.string().optional(),
});

const statusUpdateSchema = z.object({
  status: z.enum(['Pending', 'Approved', 'Processing', 'Dispatched', 'In Transit', 'Delivered', 'Cancelled']),
  assigned_vehicle_id: z.string().nullable().optional(),
  assigned_supplier_id: z.string().nullable().optional(),
  notes: z.string().optional(),
});

router.get('/', (req, res) => {
  const statusFilter = (req.query.status || '').toString();
  const orders = dbState.relief_orders
    .filter((o) => !statusFilter || statusFilter === 'All' || o.status === statusFilter)
    .map((o) => {
      const supplier = dbState.suppliers.find((s) => s.id === o.assigned_supplier_id);
      const vehicle = dbState.vehicles.find((v) => v.id === o.assigned_vehicle_id);
      const route = dbState.route_information.find((r) => r.id === o.route_id);
      const delivery = dbState.deliveries.find((d) => d.order_id === o.id);
      return {
        ...o,
        supplier_name: supplier?.name || null,
        vehicle_callsign: vehicle?.callsign || null,
        route_status: route?.verification_status || null,
        delivery_progress: delivery?.progress_percent ?? 0,
      };
    });
  res.json({ orders, requests: dbState.relief_requests });
});

router.post('/', requireAuth, requireRole('admin', 'coordinator'), validateBody(createOrderSchema), (req, res) => {
  const data = req.validated;
  const orderNum = String(dbState.relief_orders.length + 1).padStart(3, '0');
  const order = {
    id: `ORD-2026-${orderNum}`,
    request_id: null,
    area_id: data.area_id,
    emergency_location: data.emergency_location,
    destination_lat: data.destination_lat,
    destination_lng: data.destination_lng,
    required_supplies: [
      { item_name: data.item_name, category: data.category, quantity: data.quantity, unit: data.unit },
    ],
    total_quantity: data.quantity,
    assigned_supplier_id: data.assigned_supplier_id || null,
    assigned_vehicle_id: data.assigned_vehicle_id || null,
    route_id: data.route_id || null,
    priority: data.priority,
    status: 'Pending',
    recommended_by_agent: false,
    approval_required: true,
    approved_by: null,
    approved_at: null,
    notes: data.notes || '',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  dbState.relief_orders.unshift(order);
  broadcast('ORDER_CREATED', order);
  res.status(201).json(order);
});

router.patch('/:id/status', requireAuth, requireRole('admin', 'coordinator'), validateBody(statusUpdateSchema), (req, res) => {
  const order = dbState.relief_orders.find((o) => o.id === req.params.id);
  if (!order) {
    return res.status(404).json({ error: 'Relief order not found.' });
  }

  const nextStatus = req.validated.status;

  // Enforce human approval gate before Dispatch / In Transit
  if (
    dbState.settings.requireHumanApprovalForDispatch &&
    (nextStatus === 'Dispatched' || nextStatus === 'In Transit') &&
    !order.approved_by
  ) {
    return res.status(409).json({
      error: 'Human administrator approval is required before dispatching this relief order. Approve the order first.',
    });
  }

  // Prevent dispatch on an Officially Closed route
  if (nextStatus === 'Dispatched' || nextStatus === 'In Transit') {
    const route = dbState.route_information.find((r) => r.id === order.route_id);
    if (route && route.verification_status === 'Officially Closed') {
      return res.status(409).json({
        error: `Cannot dispatch order on officially closed route ${route.id}. Select or calculate an alternative route.`,
      });
    }
  }

  if (req.validated.assigned_supplier_id !== undefined) {
    order.assigned_supplier_id = req.validated.assigned_supplier_id;
  }
  if (req.validated.assigned_vehicle_id !== undefined) {
    order.assigned_vehicle_id = req.validated.assigned_vehicle_id;
  }
  if (req.validated.notes !== undefined) {
    order.notes = req.validated.notes;
  }

  if (nextStatus === 'Approved') {
    order.approved_by = req.user.name || req.user.email;
    order.approved_at = new Date().toISOString();
  }

  order.status = nextStatus;
  order.updated_at = new Date().toISOString();

  // Sync vehicle & delivery state
  const vehicle = dbState.vehicles.find((v) => v.id === order.assigned_vehicle_id);
  if (vehicle) {
    if (nextStatus === 'Approved' || nextStatus === 'Processing') {
      vehicle.status = 'Assigned';
      vehicle.assigned_order_id = order.id;
    } else if (nextStatus === 'Dispatched' || nextStatus === 'In Transit') {
      vehicle.status = 'In Transit';
      vehicle.assigned_order_id = order.id;
      vehicle.speed_kmh = 52;
    } else if (nextStatus === 'Delivered') {
      vehicle.status = 'Delivered';
      vehicle.speed_kmh = 0;
    } else if (nextStatus === 'Cancelled') {
      vehicle.status = 'Available';
      vehicle.assigned_order_id = null;
      vehicle.speed_kmh = 0;
    }
    vehicle.last_ping = new Date().toISOString();
    broadcast('VEHICLE_UPDATED', vehicle);
  }

  let delivery = dbState.deliveries.find((d) => d.order_id === order.id);
  if (!delivery && (nextStatus === 'Dispatched' || nextStatus === 'In Transit')) {
    delivery = {
      id: `DEL-${Math.floor(100 + Math.random() * 899)}`,
      order_id: order.id,
      vehicle_id: order.assigned_vehicle_id,
      dispatched_at: new Date().toISOString(),
      eta: new Date(Date.now() + 45 * 60000).toISOString(),
      delivered_at: null,
      progress_percent: 10,
      delay_reason: null,
      proof_note: null,
    };
    dbState.deliveries.unshift(delivery);
  } else if (delivery && nextStatus === 'Delivered') {
    delivery.progress_percent = 100;
    delivery.delivered_at = new Date().toISOString();
    delivery.proof_note = `Confirmed by ${req.user.name || req.user.email}`;
  }

  broadcast('ORDER_UPDATED', order);
  return res.json(order);
});

export default router;
