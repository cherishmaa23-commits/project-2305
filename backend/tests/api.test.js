import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.js';
import { resetDemoState } from '../src/services/database.js';

let server;
let baseUrl;
let adminToken;
let viewerToken;

async function reqJson(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await res.json();
  return { status: res.status, data };
}

before(async () => {
  resetDemoState();
  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

describe('AEGIS-GRID Backend API & Multi-Agent System', () => {
  it('returns health diagnostics and dashboard summary', async () => {
    const health = await reqJson('/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.status, 'ok');

    const dash = await reqJson('/api/dashboard/summary');
    assert.equal(dash.status, 200);
    assert.equal(dash.data.isDemoData, true);
    assert.ok(dash.data.kpis.availableSupplies > 0);
    assert.equal(dash.data.agents.length, 5);
  });

  it('returns DEMO DATA weather snapshot when OpenWeatherMap API key is absent', async () => {
    const wx = await reqJson('/api/weather');
    assert.equal(wx.status, 200);
    assert.equal(wx.data.isDemoData, true);
    assert.ok(wx.data.stations.length >= 4);
  });

  it('enforces authentication and RBAC on protected endpoints', async () => {
    const unauth = await reqJson('/api/suppliers', {
      method: 'POST',
      body: JSON.stringify({ name: 'Test' }),
    });
    assert.equal(unauth.status, 401);

    const viewerLogin = await reqJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'analyst@aegisgrid.org', password: 'RescueOps2026!' }),
    });
    assert.equal(viewerLogin.status, 200);
    viewerToken = viewerLogin.data.token;

    const viewerBlocked = await reqJson('/api/suppliers', {
      method: 'POST',
      headers: { Authorization: `Bearer ${viewerToken}` },
      body: JSON.stringify({
        name: 'Blocked Depot',
        region: 'North',
        address: '123 Road',
        latitude: 37.7,
        longitude: -122.1,
        contact_name: 'Test',
        contact_phone: '555-0100',
        contact_email: 'test@example.com',
      }),
    });
    assert.equal(viewerBlocked.status, 403);

    const adminLogin = await reqJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'commander@aegisgrid.org', password: 'RescueOps2026!' }),
    });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.data.token;
  });

  it('supports supplier and inventory management', async () => {
    const createSup = await reqJson('/api/suppliers', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        name: 'Delta Emergency Warehouse',
        region: 'Delta East',
        address: '900 River Rd, Antioch, CA',
        latitude: 38.0049,
        longitude: -121.8058,
        contact_name: 'Jordan Lee',
        contact_phone: '+1-555-0991',
        contact_email: 'delta@aegisgrid.demo',
        status: 'Active',
      }),
    });
    assert.equal(createSup.status, 201);

    const createInv = await reqJson('/api/inventory', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        supplier_id: createSup.data.id,
        item_name: 'Portable Solar Generators',
        category: 'Fuel & Power',
        unit: 'units',
        quantity: 75,
        min_threshold: 20,
      }),
    });
    assert.equal(createInv.status, 201);

    const patchInv = await reqJson(`/api/inventory/${createInv.data.id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ quantity: 110 }),
    });
    assert.equal(patchInv.status, 200);
    assert.equal(patchInv.data.quantity, 110);
  });

  it('runs multi-agent collaboration and enforces human dispatch approval', async () => {
    const collab = await reqJson('/api/agents/collaborate', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        area_id: 'AREA-01',
        item_name: 'Drinking Water (20L Jerrycans)',
        category: 'Drinking Water',
        quantity: 80,
        priority: 'Critical',
      }),
    });
    assert.equal(collab.status, 201);
    const orderId = collab.data.order.id;
    assert.equal(collab.data.order.status, 'Pending');
    assert.notEqual(collab.data.route.verification_status, 'Verified Clear');

    // Attempt dispatch without human approval -> blocked 409
    const blockedDispatch = await reqJson(`/api/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'Dispatched' }),
    });
    assert.equal(blockedDispatch.status, 409);

    // Approve first, then dispatch
    const approve = await reqJson(`/api/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'Approved' }),
    });
    assert.equal(approve.status, 200);
    assert.equal(approve.data.status, 'Approved');

    const dispatch = await reqJson(`/api/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'Dispatched' }),
    });
    assert.equal(dispatch.status, 200);
    assert.equal(dispatch.data.status, 'Dispatched');
  });

  it('simulates demo vehicle movement while preserving SIMULATED_DEMO label', async () => {
    const tick = await reqJson('/api/vehicles/simulate-tick', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(tick.status, 200);
    assert.equal(tick.data.gpsMode, 'SIMULATED_DEMO');
    assert.ok(tick.data.vehicles.every((v) => v.gps_source === 'SIMULATED_DEMO'));
  });
});
