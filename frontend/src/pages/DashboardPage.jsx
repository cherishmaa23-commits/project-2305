import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertOctagon,
  Bot,
  CheckCircle2,
  ClipboardList,
  Clock,
  CloudLightning,
  MapPin,
  Package,
  RefreshCw,
  Truck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../services/api.js';
import { useWebSocket } from '../services/WebSocketContext.jsx';
import { formatRelativeTime } from '../utilities/formatters.js';
import { DemoNoticeBanner, ErrorBanner, LoadingSpinner } from '../components/FeedbackStates.jsx';
import { EmergencyMap } from '../components/EmergencyMap.jsx';
import { StatCard } from '../components/StatCard.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';

export function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { subscribe } = useWebSocket();

  const loadDashboard = useCallback(async () => {
    try {
      setError('');
      const res = await apiRequest('/dashboard/summary');
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
    const unsub = subscribe(() => {
      loadDashboard();
    });
    return unsub;
  }, [loadDashboard, subscribe]);

  if (loading) return <LoadingSpinner label="Loading command dashboard..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Command Overview</h2>
          <p className="text-xs text-slate-500">Real-time disaster coordination, supply readiness, and AI agent operations</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/agents"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold transition-colors shadow-sm"
          >
            <Bot className="w-4 h-4" /> Launch AI Coordination
          </Link>
          <button
            onClick={loadDashboard}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      {data?.isDemoData && <DemoNoticeBanner />}
      <ErrorBanner message={error} onRetry={loadDashboard} />

      {data && (
        <>
          {/* KPI Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              title="Emergency Requests"
              value={data.kpis.totalEmergencyRequests}
              subtitle={`${data.kpis.affectedLocations} affected zones monitored`}
              icon={ClipboardList}
              accent="navy"
            />
            <StatCard
              title="Available Supplies"
              value={data.kpis.availableSupplies.toLocaleString()}
              subtitle={`${data.kpis.lowStockCount} low-stock alerts`}
              icon={Package}
              accent="emerald"
            />
            <StatCard
              title="Active Delivery Vehicles"
              value={`${data.kpis.activeDeliveryVehicles} / ${data.kpis.totalVehicles}`}
              subtitle="Simulated GPS in demo mode"
              icon={Truck}
              accent="sky"
            />
            <StatCard
              title="Completed Deliveries"
              value={data.kpis.completedDeliveries}
              subtitle={`${data.kpis.pendingReliefOrders} pending human approval`}
              icon={CheckCircle2}
              accent="orange"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard
              title="Pending Relief Orders"
              value={data.kpis.pendingReliefOrders}
              subtitle="Awaiting commander review"
              icon={Clock}
              accent="orange"
            />
            <StatCard
              title="Critical Weather Alerts"
              value={data.kpis.criticalWeatherAlerts}
              subtitle={data.weatherSummary.isDemoData ? 'DEMO Weather Feed' : 'OpenWeatherMap Live'}
              icon={CloudLightning}
              accent="red"
            />
            <StatCard
              title="Affected Locations"
              value={data.kpis.affectedLocations}
              subtitle="Active incident polygons"
              icon={MapPin}
              accent="navy"
            />
          </div>

          {/* Map & Charts */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="xl:col-span-2 bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Live Situational &amp; Vehicle Tracking Map</h3>
                  <p className="text-xs text-slate-500">
                    Affected zones, regional warehouses, simulated vehicle GPS, and verified/caution routes
                  </p>
                </div>
                <Link to="/vehicles" className="text-xs font-semibold text-orange-600 hover:text-orange-700">
                  Full Fleet View &rarr;
                </Link>
              </div>
              <EmergencyMap
                affectedAreas={data.affectedAreas}
                suppliers={data.suppliers}
                vehicles={data.vehicles}
                routes={data.routes}
                heightClass="h-[400px]"
              />
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Supply Distribution</h3>
                  <p className="text-xs text-slate-500">Available vs reserved stock by category</p>
                </div>
                <Link to="/inventory" className="text-xs font-semibold text-orange-600 hover:text-orange-700">
                  Manage &rarr;
                </Link>
              </div>
              <div className="flex-1 min-h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.supplyByCategory} margin={{ top: 8, right: 8, left: -16, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="category" tick={{ fontSize: 10 }} angle={-18} textAnchor="end" interval={0} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="available" name="Available" fill="#0F172A" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="reserved" name="Reserved" fill="#F97316" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Alerts + Recent AI Agent Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <AlertOctagon className="w-4 h-4 text-red-600" /> Active Emergency &amp; Weather Alerts
                </h3>
                <Link to="/disasters" className="text-xs font-semibold text-orange-600 hover:text-orange-700">
                  View All &rarr;
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                {data.recentAlerts.map((alert) => (
                  <div key={alert.id} className="py-2.5 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <StatusBadge value={alert.severity} size="xs" />
                        <span className="text-xs font-semibold text-slate-900 truncate">{alert.title}</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2">{alert.message}</p>
                    </div>
                    <span className="text-[11px] text-slate-400 whitespace-nowrap">{formatRelativeTime(alert.created_at)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-orange-500" /> Recent AI Agent Activities
                </h3>
                <Link to="/agents" className="text-xs font-semibold text-orange-600 hover:text-orange-700">
                  Agent Console &rarr;
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                {data.recentAgentLogs.map((log) => (
                  <div key={log.id} className="py-2.5 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[11px] font-semibold text-navy-900 bg-slate-100 px-1.5 py-0.5 rounded">
                          {log.agent_id}
                        </span>
                        <StatusBadge value={log.severity} size="xs" />
                      </div>
                      <p className="text-xs text-slate-700 mt-1">{log.message}</p>
                    </div>
                    <span className="text-[11px] text-slate-400 whitespace-nowrap">{formatRelativeTime(log.created_at)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
