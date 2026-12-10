import { useCallback, useEffect, useState } from 'react';
import { Play, RefreshCw } from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { formatRelativeTime } from '../utilities/formatters.js';
import { DemoNoticeBanner, ErrorBanner, LoadingSpinner } from '../components/FeedbackStates.jsx';
import { EmergencyMap } from '../components/EmergencyMap.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';

const VEHICLE_STATUSES = ['Available', 'Assigned', 'In Transit', 'Delayed', 'Delivered'];

export function VehiclesPage() {
  const [fleet, setFleet] = useState({ vehicles: [], notice: '' });
  const [areas, setAreas] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [simulating, setSimulating] = useState(false);

  const loadFleet = useCallback(async () => {
    try {
      setError('');
      const [vehRes, disRes, supRes] = await Promise.all([
        apiRequest('/vehicles'),
        apiRequest('/disasters'),
        apiRequest('/suppliers'),
      ]);
      setFleet(vehRes);
      setAreas(disRes.areas || []);
      setSuppliers(supRes.suppliers || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFleet();
  }, [loadFleet]);

  async function handleSimulateTick() {
    setSimulating(true);
    setError('');
    try {
      await apiRequest('/vehicles/simulate-tick', { method: 'POST' });
      loadFleet();
    } catch (err) {
      setError(err.message);
    } finally {
      setSimulating(false);
    }
  }

  async function handleStatusChange(id, status) {
    try {
      setError('');
      await apiRequest(`/vehicles/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      loadFleet();
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <LoadingSpinner label="Loading fleet telemetry..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Vehicle Tracking</h2>
          <p className="text-xs text-slate-500">Fleet deployment, delivery progress, and GPS status</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadFleet}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button
            onClick={handleSimulateTick}
            disabled={simulating}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold disabled:opacity-60"
          >
            <Play className="w-3.5 h-3.5" /> {simulating ? 'Advancing...' : 'Simulate Demo GPS Step'}
          </button>
        </div>
      </div>

      <DemoNoticeBanner text={fleet.notice} />
      <ErrorBanner message={error} onRetry={loadFleet} />

      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
        <EmergencyMap affectedAreas={areas} suppliers={suppliers} vehicles={fleet.vehicles} heightClass="h-[420px]" />
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Unit / Driver</th>
                <th className="px-4 py-3">Type &amp; Capacity</th>
                <th className="px-4 py-3">GPS Source</th>
                <th className="px-4 py-3">Coordinates</th>
                <th className="px-4 py-3">Order &amp; Progress</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Last Ping</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {fleet.vehicles.map((v) => (
                <tr key={v.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-bold text-slate-900">{v.callsign}</p>
                    <p className="text-[11px] text-slate-500">{v.driver_name} ({v.driver_phone})</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800">{v.vehicle_type}</p>
                    <p className="text-[11px] text-slate-500">{v.capacity_kg.toLocaleString()} kg</p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge value={v.gps_source} size="xs" />
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-600 tabular-nums">
                    {v.current_lat.toFixed(4)}, {v.current_lng.toFixed(4)}
                  </td>
                  <td className="px-4 py-3 min-w-[160px]">
                    <p className="font-medium text-slate-800">{v.assigned_order_id || 'Unassigned'}</p>
                    {v.assigned_order_id && (
                      <div className="mt-1 flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                          <div className="h-full bg-sky-600 rounded-full" style={{ width: `${v.delivery_progress}%` }} />
                        </div>
                        <span className="text-[10px] font-semibold tabular-nums">{v.delivery_progress}%</span>
                      </div>
                    )}
                    {v.delay_reason && <p className="text-[10px] text-red-600 mt-0.5">{v.delay_reason}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={v.status}
                      onChange={(e) => handleStatusChange(v.id, e.target.value)}
                      className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium"
                    >
                      {VEHICLE_STATUSES.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{formatRelativeTime(v.last_ping)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
