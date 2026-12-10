import crypto from 'crypto';
import { config } from '../configuration/env.js';
import { dbState } from '../services/database.js';
import { fetchWeatherSnapshot } from '../services/weatherService.js';
import { calculateAlternativeRoute, haversineKm } from '../services/routingService.js';
import { broadcast } from '../services/websocket.js';
import { logger } from '../utilities/logger.js';

function appendAgentLog({ correlationId, agentId, targetAgentId = null, eventType, severity = 'Info', message, payload = {} }) {
  const entry = {
    id: `LOG-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    correlation_id: correlationId,
    agent_id: agentId,
    target_agent_id: targetAgentId,
    event_type: eventType,
    severity,
    message,
    payload,
    created_at: new Date().toISOString(),
  };
  dbState.agent_logs.unshift(entry);
  if (dbState.agent_logs.length > 200) {
    dbState.agent_logs.length = 200;
  }
  broadcast('AGENT_LOG', entry);
  return entry;
}

function updateAgentState(agentId, patch) {
  const agent = dbState.ai_agents.find((a) => a.id === agentId);
  if (!agent) return null;
  Object.assign(agent, patch, { last_run_at: new Date().toISOString() });
  broadcast('AGENT_STATUS', agent);
  return agent;
}

async function generateOptionalLlmSummary(context) {
  if (!config.llmApiKey) {
    return {
      mode: 'Rule-Based Fallback',
      summary: `Rule-based synthesis: ${context.weatherRiskCount} high/critical weather zones evaluated; matched supplier ${context.supplierName || 'none'} and vehicle ${context.vehicleCallsign || 'unassigned'}; route status "${context.routeStatus}" requires human commander sign-off prior to dispatch.`,
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(`${config.llmBaseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.llmApiKey}`,
        },
        body: JSON.stringify({
          model: config.llmModel,
          temperature: 0.2,
          max_tokens: 180,
          messages: [
            {
              role: 'system',
              content:
                'You are the AEGIS-GRID Emergency Delivery Coordination AI. Summarize operational recommendations concisely in 2 sentences. Never claim an unverified route is safe.',
            },
            {
              role: 'user',
              content: JSON.stringify(context),
            },
          ],
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`LLM HTTP ${response.status}`);
      }
      const data = await response.json();
      const text = data.choices?.[0]?.message?.content?.trim();
      if (!text) throw new Error('Empty LLM response');
      return { mode: 'LLM + Rules', summary: text };
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    logger.warn('LLM API failed; using rule-based fallback', { error: err.message });
    return {
      mode: 'Rule-Based Fallback',
      summary: `Rule-based synthesis (LLM unavailable): ${context.weatherRiskCount} high/critical weather zones evaluated; matched supplier ${context.supplierName || 'none'} and vehicle ${context.vehicleCallsign || 'unassigned'}; human dispatch approval enforced.`,
    };
  }
}

export async function runWeatherAgent(correlationId) {
  updateAgentState('weather-agent', { status: 'Running', current_task: 'Polling weather & risk indicators' });
  const weather = await fetchWeatherSnapshot();
  const severeStations = weather.stations.filter((s) => s.riskLevel === 'Critical' || s.riskLevel === 'High');

  const generatedAlerts = [];
  for (const station of severeStations) {
    const exists = dbState.emergency_alerts.some(
      (a) => a.area_id === station.areaId && !a.acknowledged && a.category === 'Weather'
    );
    if (!exists && station.riskLevel === 'Critical') {
      const alert = {
        id: `ALT-${Math.floor(910 + Math.random() * 89)}`,
        area_id: station.areaId,
        source: `Weather Monitoring Agent (${weather.isDemoData ? 'DEMO' : 'LIVE'})`,
        category: 'Weather',
        severity: 'Critical',
        title: `Severe Weather Risk at ${station.stationName}`,
        message: `${station.condition} — Rain ${station.rainfallMm1h} mm/h, Wind ${station.windSpeedKmh} km/h. ${weather.isDemoData ? '[DEMO DATA]' : ''}`,
        acknowledged: false,
        is_demo_data: weather.isDemoData,
        created_at: new Date().toISOString(),
      };
      dbState.emergency_alerts.unshift(alert);
      generatedAlerts.push(alert);
      broadcast('NEW_ALERT', alert);
    }
  }

  const log = appendAgentLog({
    correlationId,
    agentId: 'weather-agent',
    targetAgentId: 'delivery-agent',
    eventType: 'WEATHER_ASSESSMENT',
    severity: severeStations.length > 0 ? 'Alert' : 'Info',
    message: `Evaluated ${weather.stations.length} stations (${weather.isDemoData ? 'DEMO DATA' : 'Live API'}). Found ${severeStations.length} High/Critical risk zones.`,
    payload: { isDemoData: weather.isDemoData, severeCount: severeStations.length },
  });

  updateAgentState('weather-agent', {
    status: 'Active',
    tasks_completed: (dbState.ai_agents.find((a) => a.id === 'weather-agent')?.tasks_completed || 0) + 1,
    current_task: `Monitoring ${weather.stations.length} stations (${severeStations.length} elevated risk)`,
  });

  return { weather, severeStations, generatedAlerts, log };
}

export function runInventoryAgent(correlationId, { itemName, category, quantity, targetLat, targetLng }) {
  updateAgentState('inventory-agent', { status: 'Running', current_task: `Matching stock for ${itemName || category}` });

  // Audit low stock across all items
  const shortages = dbState.inventory.filter((inv) => inv.quantity - inv.reserved_quantity < inv.min_threshold);

  // Match suitable suppliers
  const candidates = dbState.inventory
    .filter((inv) => {
      const avail = inv.quantity - inv.reserved_quantity;
      const matchesItem = itemName ? inv.item_name.toLowerCase().includes(itemName.toLowerCase()) : true;
      const matchesCat = category ? inv.category.toLowerCase() === category.toLowerCase() : true;
      return avail >= (quantity || 1) && (matchesItem || matchesCat);
    })
    .map((inv) => {
      const supplier = dbState.suppliers.find((s) => s.id === inv.supplier_id);
      if (!supplier || supplier.status === 'Offline') return null;
      const distanceKm =
        targetLat != null && targetLng != null
          ? Number(haversineKm(supplier.latitude, supplier.longitude, targetLat, targetLng).toFixed(1))
          : 0;
      return {
        inventory: inv,
        supplier,
        availableQuantity: inv.quantity - inv.reserved_quantity,
        distanceKm,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.distanceKm - b.distanceKm);

  const selected = candidates[0] || null;
  const log = appendAgentLog({
    correlationId,
    agentId: 'inventory-agent',
    targetAgentId: 'delivery-agent',
    eventType: selected ? 'SUPPLIER_MATCHED' : 'STOCK_SHORTAGE',
    severity: selected ? 'Decision' : 'Warning',
    message: selected
      ? `Recommended ${selected.supplier.name} (${selected.supplier.id}) — ${selected.availableQuantity} ${selected.inventory.unit} available (${selected.distanceKm} km away). ${shortages.length} system-wide low-stock items flagged.`
      : `No single supplier holds ${quantity} units of ${itemName || category}. ${shortages.length} low-stock alerts active.`,
    payload: { selectedSupplierId: selected?.supplier.id || null, shortageCount: shortages.length },
  });

  updateAgentState('inventory-agent', {
    status: 'Active',
    tasks_completed: (dbState.ai_agents.find((a) => a.id === 'inventory-agent')?.tasks_completed || 0) + 1,
    current_task: `Monitoring ${dbState.inventory.length} stock lines (${shortages.length} below threshold)`,
  });

  return { selected, candidates, shortages, log };
}

export function runVehicleAgent(correlationId, { targetLat, targetLng, preferredType } = {}) {
  updateAgentState('vehicle-agent', { status: 'Running', current_task: 'Scanning fleet availability & GPS telemetry' });

  const available = dbState.vehicles
    .filter((v) => v.status === 'Available')
    .map((v) => ({
      vehicle: v,
      distanceKm:
        targetLat != null && targetLng != null
          ? Number(haversineKm(v.current_lat, v.current_lng, targetLat, targetLng).toFixed(1))
          : 0,
      typeMatch: preferredType ? v.vehicle_type === preferredType : false,
    }))
    .sort((a, b) => Number(b.typeMatch) - Number(a.typeMatch) || a.distanceKm - b.distanceKm);

  const delayed = dbState.vehicles.filter((v) => v.status === 'Delayed');
  const selectedVehicle = available[0]?.vehicle || null;

  const log = appendAgentLog({
    correlationId,
    agentId: 'vehicle-agent',
    targetAgentId: 'delivery-agent',
    eventType: selectedVehicle ? 'VEHICLE_CANDIDATE_FOUND' : 'NO_IDLE_VEHICLES',
    severity: selectedVehicle ? 'Decision' : 'Warning',
    message: selectedVehicle
      ? `Selected ${selectedVehicle.callsign} (${selectedVehicle.vehicle_type}, DEMO GPS) — ${available.length} available, ${delayed.length} delayed.`
      : `All fleet units are currently assigned or in transit (${delayed.length} delayed).`,
    payload: { vehicleId: selectedVehicle?.id || null, availableCount: available.length },
  });

  updateAgentState('vehicle-agent', {
    status: 'Active',
    tasks_completed: (dbState.ai_agents.find((a) => a.id === 'vehicle-agent')?.tasks_completed || 0) + 1,
    current_task: `${available.length} idle / ${dbState.vehicles.length} total vehicles tracked`,
  });

  return { selectedVehicle, availableCount: available.length, delayedCount: delayed.length, log };
}

export async function runRouteAgent(correlationId, { supplier, area }) {
  updateAgentState('route-agent', { status: 'Running', current_task: `Evaluating safe corridor to ${area.name}` });

  const originLat = supplier?.latitude ?? 37.7955;
  const originLng = supplier?.longitude ?? -122.2792;
  const originName = supplier ? `${supplier.name} (${supplier.id})` : 'Central Staging Depot';

  const route = await calculateAlternativeRoute({
    originName,
    originLat,
    originLng,
    destinationName: area.name,
    destinationLat: area.latitude,
    destinationLng: area.longitude,
    avoidCutOffZones: true,
  });

  dbState.route_information.unshift(route);
  broadcast('ROUTE_CALCULATED', route);

  const log = appendAgentLog({
    correlationId,
    agentId: 'route-agent',
    targetAgentId: 'delivery-agent',
    eventType: 'ROUTE_PROPOSED',
    severity: route.verification_status === 'Verified Clear' ? 'Info' : 'Warning',
    message: `Calculated ${route.distance_km} km detour (${route.estimated_minutes} min) for ${area.name}. Status: ${route.verification_status}. Human verification required before marking safe.`,
    payload: { routeId: route.id, verificationStatus: route.verification_status },
  });

  updateAgentState('route-agent', {
    status: 'Active',
    tasks_completed: (dbState.ai_agents.find((a) => a.id === 'route-agent')?.tasks_completed || 0) + 1,
    current_task: `Proposed route ${route.id} (${route.verification_status})`,
  });

  return { route, log };
}

export async function runCollaborativeWorkflow({ areaId, itemName, category, quantity, priority = 'High', notes = '' }) {
  const correlationId = `CORR-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
  const area = dbState.affected_areas.find((a) => a.id === areaId) || dbState.affected_areas[0];
  if (!area) {
    throw new Error('No affected area found to coordinate relief order.');
  }

  updateAgentState('delivery-agent', {
    status: 'Running',
    current_task: `Orchestrating multi-agent relief response for ${area.name}`,
  });

  // 1. Weather Agent
  const weatherRes = await runWeatherAgent(correlationId);

  // 2. Inventory Agent
  const inventoryRes = runInventoryAgent(correlationId, {
    itemName,
    category,
    quantity: Number(quantity) || 50,
    targetLat: area.latitude,
    targetLng: area.longitude,
  });

  const matchedSupplier = inventoryRes.selected?.supplier || dbState.suppliers[0];
  const matchedItem = inventoryRes.selected?.inventory;

  // 3. Vehicle Agent
  const vehicleRes = runVehicleAgent(correlationId, {
    targetLat: matchedSupplier?.latitude,
    targetLng: matchedSupplier?.longitude,
  });

  // 4. Route Agent
  const routeRes = await runRouteAgent(correlationId, {
    supplier: matchedSupplier,
    area,
  });

  // 5. Delivery Coordination Agent synthesis
  const llmSummary = await generateOptionalLlmSummary({
    area: area.name,
    disasterType: area.disaster_type,
    weatherRiskCount: weatherRes.severeStations.length,
    supplierName: matchedSupplier?.name,
    vehicleCallsign: vehicleRes.selectedVehicle?.callsign,
    routeStatus: routeRes.route.verification_status,
  });

  const orderNumber = String(dbState.relief_orders.length + 1).padStart(3, '0');
  const newOrder = {
    id: `ORD-2026-${orderNumber}`,
    request_id: null,
    area_id: area.id,
    emergency_location: area.name,
    destination_lat: area.latitude,
    destination_lng: area.longitude,
    required_supplies: [
      {
        item_name: matchedItem?.item_name || itemName || 'Emergency Relief Kit',
        category: matchedItem?.category || category || 'Emergency Kits',
        quantity: Number(quantity) || 50,
        unit: matchedItem?.unit || 'units',
      },
    ],
    total_quantity: Number(quantity) || 50,
    assigned_supplier_id: matchedSupplier?.id || null,
    assigned_vehicle_id: vehicleRes.selectedVehicle?.id || null,
    route_id: routeRes.route.id,
    priority,
    status: 'Pending', // Always requires human review/approval before dispatch
    recommended_by_agent: true,
    approval_required: true,
    approved_by: null,
    approved_at: null,
    notes: `${llmSummary.summary}${notes ? ` | Operator note: ${notes}` : ''}`,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  dbState.relief_orders.unshift(newOrder);
  broadcast('ORDER_CREATED', newOrder);

  appendAgentLog({
    correlationId,
    agentId: 'delivery-agent',
    targetAgentId: 'human-commander',
    eventType: 'RELIEF_ORDER_PROPOSED',
    severity: 'Decision',
    message: `Created relief order ${newOrder.id} (${newOrder.status}) for ${area.name}. Assigned ${matchedSupplier?.name || 'TBD'} + ${vehicleRes.selectedVehicle?.callsign || 'TBD'}. Awaiting human approval.`,
    payload: { orderId: newOrder.id, mode: llmSummary.mode },
  });

  updateAgentState('delivery-agent', {
    status: 'Active',
    mode: llmSummary.mode,
    tasks_completed: (dbState.ai_agents.find((a) => a.id === 'delivery-agent')?.tasks_completed || 0) + 1,
    current_task: `Generated ${newOrder.id} — awaiting commander approval`,
  });

  return {
    correlationId,
    mode: llmSummary.mode,
    summary: llmSummary.summary,
    order: newOrder,
    route: routeRes.route,
    supplier: matchedSupplier,
    vehicle: vehicleRes.selectedVehicle,
    weatherSummary: {
      isDemoData: weatherRes.weather.isDemoData,
      severeCount: weatherRes.severeStations.length,
    },
  };
}
