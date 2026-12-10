import { Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { dbState } from '../services/database.js';
import { broadcast } from '../services/websocket.js';
import { requireAuth, requireRole } from '../utilities/auth.js';
import { validateBody } from '../utilities/validation.js';

const router = Router();

const supplierSchema = z.object({
  name: z.string().min(2),
  region: z.string().min(2),
  address: z.string().min(4),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  contact_name: z.string().min(2),
  contact_phone: z.string().min(5),
  contact_email: z.string().email(),
  status: z.enum(['Active', 'Limited', 'Offline']).default('Active'),
});

const inventorySchema = z.object({
  supplier_id: z.string().min(2),
  item_name: z.string().min(2),
  category: z.enum(['Food', 'Drinking Water', 'Medicines', 'Blankets', 'Emergency Kits', 'Fuel & Power']),
  unit: z.string().min(1),
  quantity: z.number().int().nonnegative(),
  min_threshold: z.number().int().nonnegative().default(50),
});

const updateInventorySchema = z.object({
  quantity: z.number().int().nonnegative(),
  min_threshold: z.number().int().nonnegative().optional(),
});

// Suppliers
router.get('/suppliers', (req, res) => {
  const search = (req.query.q || '').toString().toLowerCase();
  const suppliers = dbState.suppliers
    .filter((s) => !search || s.name.toLowerCase().includes(search) || s.region.toLowerCase().includes(search))
    .map((s) => ({
      ...s,
      inventoryItems: dbState.inventory.filter((i) => i.supplier_id === s.id),
    }));
  res.json({ isDemoData: true, suppliers });
});

router.post('/suppliers', requireAuth, requireRole('admin', 'coordinator'), validateBody(supplierSchema), (req, res) => {
  const supplier = {
    id: `SUP-${Math.floor(110 + Math.random() * 880)}`,
    ...req.validated,
    is_demo_data: false,
    last_updated: new Date().toISOString(),
  };
  dbState.suppliers.unshift(supplier);
  broadcast('SUPPLIER_UPDATED', supplier);
  res.status(201).json(supplier);
});

router.delete('/suppliers/:id', requireAuth, requireRole('admin'), (req, res) => {
  const idx = dbState.suppliers.findIndex((s) => s.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Supplier not found.' });
  }
  const [removed] = dbState.suppliers.splice(idx, 1);
  dbState.inventory = dbState.inventory.filter((i) => i.supplier_id !== req.params.id);
  broadcast('SUPPLIER_REMOVED', { id: removed.id });
  return res.json({ deleted: removed.id });
});

// Inventory
router.get('/inventory', (req, res) => {
  const search = (req.query.q || '').toString().toLowerCase();
  const category = (req.query.category || '').toString();
  const items = dbState.inventory
    .filter((item) => {
      const matchesQ =
        !search ||
        item.item_name.toLowerCase().includes(search) ||
        item.category.toLowerCase().includes(search);
      const matchesCat = !category || category === 'All' || item.category === category;
      return matchesQ && matchesCat;
    })
    .map((item) => {
      const supplier = dbState.suppliers.find((s) => s.id === item.supplier_id);
      return {
        ...item,
        supplier_name: supplier?.name || 'Unknown Supplier',
        supplier_region: supplier?.region || '',
        available_quantity: Math.max(0, item.quantity - item.reserved_quantity),
        low_stock: item.quantity - item.reserved_quantity < item.min_threshold,
      };
    });
  res.json({ isDemoData: true, items });
});

router.post('/inventory', requireAuth, requireRole('admin', 'coordinator'), validateBody(inventorySchema), (req, res) => {
  const supplierExists = dbState.suppliers.some((s) => s.id === req.validated.supplier_id);
  if (!supplierExists) {
    return res.status(404).json({ error: 'Supplier ID does not exist.' });
  }
  const newItem = {
    id: `INV-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
    ...req.validated,
    reserved_quantity: 0,
    is_demo_data: false,
    last_updated: new Date().toISOString(),
  };
  dbState.inventory.unshift(newItem);
  broadcast('INVENTORY_UPDATED', newItem);
  return res.status(201).json(newItem);
});

router.patch('/inventory/:id', requireAuth, requireRole('admin', 'coordinator'), validateBody(updateInventorySchema), (req, res) => {
  const item = dbState.inventory.find((i) => i.id === req.params.id);
  if (!item) {
    return res.status(404).json({ error: 'Inventory item not found.' });
  }
  item.quantity = req.validated.quantity;
  if (req.validated.min_threshold !== undefined) {
    item.min_threshold = req.validated.min_threshold;
  }
  item.last_updated = new Date().toISOString();
  broadcast('INVENTORY_UPDATED', item);
  return res.json(item);
});

export default router;
