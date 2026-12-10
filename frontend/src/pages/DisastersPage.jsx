import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Check, Plus } from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { formatRelativeTime } from '../utilities/formatters.js';
import { DemoNoticeBanner, ErrorBanner, LoadingSpinner } from '../components/FeedbackStates.jsx';
import { EmergencyMap } from '../components/EmergencyMap.jsx';
import { Modal } from '../components/Modal.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';

export function DisastersPage() {
  const [data, setData] = useState({ areas: [], alerts: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    region: '',
    disaster_type: 'Flood',
    severity: 'High',
    latitude: 37.55,
    longitude: -122.05,
    radius_km: 5,
    affected_population: 4500,
    access_status: 'Restricted',
    summary: '',
  });

  const loadData = useCallback(async () => {
    try {
      setError('');
      const res = await apiRequest('/disasters');
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleAck(alertId) {
    try {
      setError('');
      await apiRequest(`/disasters/alerts/${alertId}/acknowledge`, { method: 'PATCH' });
      loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateArea(e) {
    e.preventDefault();
    try {
      setError('');
      await apiRequest('/disasters', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          latitude: Number(form.latitude),
          longitude: Number(form.longitude),
          radius_km: Number(form.radius_km),
          affected_population: Number(form.affected_population),
        }),
      });
      setModalOpen(false);
      setForm({ ...form, name: '', region: '', summary: '' });
      loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <LoadingSpinner label="Loading affected disaster zones..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Disaster &amp; Affected Areas</h2>
          <p className="text-xs text-slate-500">Active hazard zones, road access conditions, and emergency alerts</p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" /> Report Affected Area
        </button>
      </div>

      <DemoNoticeBanner />
      <ErrorBanner message={error} onRetry={loadData} />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Hazard Perimeter Map</h3>
          <EmergencyMap affectedAreas={data.areas} heightClass="h-[380px]" />
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-orange-500" /> Emergency Alerts Feed
          </h3>
          <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
            {data.alerts.map((alert) => (
              <div
                key={alert.id}
                className={`rounded-lg border p-3 ${alert.acknowledged ? 'bg-slate-50 border-slate-200' : 'bg-red-50/40 border-red-200'}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <StatusBadge value={alert.severity} size="xs" />
                    <span className="text-xs font-bold text-slate-900">{alert.title}</span>
                  </div>
                  <span className="text-[11px] text-slate-400">{formatRelativeTime(alert.created_at)}</span>
                </div>
                <p className="text-xs text-slate-600 mt-1.5">{alert.message}</p>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[11px] text-slate-500">{alert.source}</span>
                  {alert.acknowledged ? (
                    <span className="text-[11px] font-medium text-emerald-700">Acknowledged</span>
                  ) : (
                    <button
                      onClick={() => handleAck(alert.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-slate-300 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <Check className="w-3 h-3" /> Acknowledge
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">Affected Regions Registry</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Zone</th>
                <th className="px-4 py-3">Hazard</th>
                <th className="px-4 py-3">Severity</th>
                <th className="px-4 py-3">Access Status</th>
                <th className="px-4 py-3">Pop. Affected</th>
                <th className="px-4 py-3">Situation Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.areas.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{a.name}</p>
                    <p className="text-[11px] text-slate-500">{a.region} ({a.id})</p>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-700">{a.disaster_type}</td>
                  <td className="px-4 py-3"><StatusBadge value={a.severity} size="xs" /></td>
                  <td className="px-4 py-3"><StatusBadge value={a.access_status} size="xs" /></td>
                  <td className="px-4 py-3 tabular-nums font-medium">{Number(a.affected_population).toLocaleString()}</td>
                  <td className="px-4 py-3 text-slate-600 max-w-md">{a.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Report Affected Disaster Area">
        <form onSubmit={handleCreateArea} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Zone Name</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
                placeholder="e.g., Coyote Creek Basin"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Region</label>
              <input
                required
                value={form.region}
                onChange={(e) => setForm({ ...form, region: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
                placeholder="e.g., South Bay"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Disaster Type</label>
              <select
                value={form.disaster_type}
                onChange={(e) => setForm({ ...form, disaster_type: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
              >
                {['Flood', 'Cyclone', 'Earthquake', 'Landslide', 'Supply Disruption', 'Heatwave'].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Severity</label>
              <select
                value={form.severity}
                onChange={(e) => setForm({ ...form, severity: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
              >
                {['Critical', 'High', 'Moderate', 'Low'].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Access</label>
              <select
                value={form.access_status}
                onChange={(e) => setForm({ ...form, access_status: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
              >
                {['Open', 'Restricted', 'Cut Off'].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Latitude</label>
              <input
                type="number"
                step="0.0001"
                required
                value={form.latitude}
                onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Longitude</label>
              <input
                type="number"
                step="0.0001"
                required
                value={form.longitude}
                onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Affected Pop.</label>
              <input
                type="number"
                required
                value={form.affected_population}
                onChange={(e) => setForm({ ...form, affected_population: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Situation Summary</label>
            <textarea
              required
              rows={2}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <button type="submit" className="w-full py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold">
            Save Affected Zone
          </button>
        </form>
      </Modal>
    </div>
  );
}
