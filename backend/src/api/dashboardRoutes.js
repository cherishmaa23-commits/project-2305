import { Router } from 'express';
import { getIntegrationStatus } from '../configuration/env.js';
import { checkDatabaseHealth, dbState } from '../services/database.js';
import { fetchWeatherSnapshot, getWeatherRiskSummary } from '../services/weatherService.js';
import { getConnectedClientsCount } from '../services/websocket.js';

const router = Router();

router.get('/health', async (_req, res) => {
  const dbHealth = await checkDatabaseHealth();
  res.json({
    status: 'ok',
    service: 'AEGIS-GRID Emergency Coordination API',
    timestamp: new Date().toISOString(),
    integrations: getIntegrationStatus(),
    database: dbHealth,
    websocketClients: getConnectedClientsCount(),
  });
});

router.get('/dashboard/summary', async (_req, res) => {
  const weather = await fetchWeatherSnapshot();
  const weatherRisk = getWeatherRiskSummary(weather.stations);

  const totalSupplies = dbState.inventory.reduce((sum, item) => sum + item.quantity, 0);
  const lowStockCount = dbState.inventory.filter((i) => i.quantity - i.reserved_quantity < i.min_threshold).length;
  const activeVehicles = dbState.vehicles.filter((v) => v.status === 'In Transit' || v.status === 'Assigned' || v.status === 'Delayed').length;
  const completedDeliveries = dbState.relief_orders.filter((o) => o.status === 'Delivered').length;
  const pendingOrders = dbState.relief_orders.filter((o) => o.status === 'Pending').length;
  const criticalAlerts = dbState.emergency_alerts.filter((a) => !a.acknowledged && (a.severity === 'Critical' || a.severity === 'High')).length;

  const supplyByCategory = Object.values(
    dbState.inventory.reduce((acc, item) => {
      if (!acc[item.category]) {
        acc[item.category] = { category: item.category, available: 0, reserved: 0 };
      }
      acc[item.category].available += item.quantity - item.reserved_quantity;
      acc[item.category].reserved += item.reserved_quantity;
      return acc;
    }, {})
  );

  const orderStatusCounts = ['Pending', 'Approved', 'Processing', 'Dispatched', 'In Transit', 'Delivered', 'Cancelled'].map(
    (status) => ({
      status,
      count: dbState.relief_orders.filter((o) => o.status === status).length,
    })
  );

  res.json({
    isDemoData: weather.isDemoData || dbState.settings.demoSimulationEnabled,
    kpis: {
      totalEmergencyRequests: dbState.relief_requests.length + dbState.relief_orders.length,
      availableSupplies: totalSupplies,
      lowStockCount,
      activeDeliveryVehicles: activeVehicles,
      totalVehicles: dbState.vehicles.length,
      completedDeliveries,
      pendingReliefOrders: pendingOrders,
      criticalWeatherAlerts: criticalAlerts + weatherRisk.criticalCount,
      affectedLocations: dbState.affected_areas.length,
    },
    supplyByCategory,
    orderStatusCounts,
    weatherSummary: {
      isDemoData: weather.isDemoData,
      source: weather.source,
      stations: weather.stations,
    },
    affectedAreas: dbState.affected_areas,
    suppliers: dbState.suppliers,
    vehicles: dbState.vehicles,
    routes: dbState.route_information,
    recentAlerts: dbState.emergency_alerts.slice(0, 6),
    recentAgentLogs: dbState.agent_logs.slice(0, 8),
    agents: dbState.ai_agents,
  });
});

export default router;
