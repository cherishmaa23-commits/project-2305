import { useCallback, useEffect, useState } from 'react';
import { Navigation, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { DemoNoticeBanner, ErrorBanner, LoadingSpinner } from '../components/FeedbackStates.jsx';
import { EmergencyMap } from '../components/EmergencyMap.jsx';
import { Modal } from '../components/Modal.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';

export function RoutesPage() {
  const [routes, setRoutes] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [areas, setAreas] = useState([]);
  const [selectedRouteId, setSelectedRouteId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [calcOpen, setCalcOpen] = useState(false);
  const [verifyRoute, setVerifyRoute] = useState(null);
  const [calcForm, setCalcForm] = useState({ supplierId: 'SUP-101', areaId: 'AREA-01', avoidClosed: true });
  const [verifyForm, setVerifyForm] = useState({
    verification_status: 'Verified Clear',
    authority_source: 'State DOT / Incident Command Confirmation',
    restrictions: '',
  });

  const loadData = useCallback(async () => {
    try {
      setError('');
      const [rteRes, supRes, disRes] = await Promise.all([
        apiRequest('/routes'),
        apiRequest('/suppliers'),
        apiRequest('/disasters'),
      ]);
      setRoutes(rteRes.routes || []);
      setSuppliers(supRes.suppliers || []);
      setAreas(disRes.areas || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCalculate(e) {
    e.preventDefault();
    const sup = suppliers.find((s) => s.id === calcForm.supplierId) || suppliers[0];
    const area = areas.find((a) => a.id === calcForm.areaId) || areas[0];
    if (!sup || !area) return;
    try {
      setError('');
      const created = await apiRequest('/routes/calculate', {
        method: 'POST',
        body: JSON.stringify({
          origin_name: `${sup.name} (${sup.id})`,
          origin_lat: sup.latitude,
          origin_lng: sup.longitude,
          destination_name: area.name,
          destination_lat: area.latitude,
          destination_lng: area.longitude,
          avoid_cutoff_zones: calcForm.avoidClosed,
        }),
      });
      setCalcOpen(false);
      setSelectedRouteId(created.id);
      loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleVerify(e) {
    e.preventDefault();
    if (!verifyRoute) return;
    try {
      setError('');
      await apiRequest(`/routes/${verifyRoute.id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify(verifyForm),
      });
      setVerifyRoute(null);
      loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <LoadingSpinner label="Evaluating road network and closures..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Route Optimization &amp; Road Safety</h2>
          <p className="text-xs text-slate-500">
            Detour calculation avoiding closed roads; unverified routes require human &amp; authority verification
          </p>
        </div>
        <button
          onClick={() => setCalcOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold"
        >
          <Navigation className="w-4 h-4" /> Calculate Alternative Route
        </button>
      </div>

      <DemoNoticeBanner text="Safety Policy: Newly calculated routes are labeled 'Unverified - Field Caution' until verified by an authoritative agency and approved by a human operator." />
      <ErrorBanner message={error} onRetry={loadData} />

      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
        <EmergencyMap
          affectedAreas={areas}
          suppliers={suppliers}
          routes={routes}
          selectedRouteId={selectedRouteId}
          heightClass="h-[390px]"
        />
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Route ID &amp; Corridor</th>
                <th className="px-4 py-3">Distance / ETA</th>
                <th className="px-4 py-3">Verification Status</th>
                <th className="px-4 py-3">Authority Source &amp; Restrictions</th>
                <th className="px-4 py-3 text-right">Human Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {routes.map((r) => (
                <tr
                  key={r.id}
                  onClick={() => setSelectedRouteId(r.id)}
                  className={`cursor-pointer hover:bg-slate-50 ${selectedRouteId === r.id ? 'bg-orange-50/40' : ''}`}
                >
                  <td className="px-4 py-3">
                    <p className="font-bold text-slate-900">{r.id}</p>
                    <p className="text-slate-600">{r.origin_name} &rarr; {r.destination_name}</p>
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    <p className="font-semibold text-slate-900">{r.distance_km} km</p>
                    <p className="text-[11px] text-slate-500">
                      {r.estimated_minutes >= 900 ? 'Blocked' : `${r.estimated_minutes} min`}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge value={r.verification_status} size="xs" />
                    {r.approved_by && <p className="text-[10px] text-slate-500 mt-1">Signed: {r.approved_by}</p>}
                  </td>
                  <td className="px-4 py-3 max-w-md">
                    <p className="font-medium text-slate-800">{r.authority_source}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{r.restrictions}</p>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setVerifyRoute(r);
                        setVerifyForm({
                          verification_status: r.verification_status,
                          authority_source: r.authority_source,
                          restrictions: r.restrictions || '',
                        });
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-100 font-semibold text-slate-700"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-orange-500" /> Verify / Override
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={calcOpen} onClose={() => setCalcOpen(false)} title="Calculate Alternative Relief Route">
        <form onSubmit={handleCalculate} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Origin Depot / Supplier</label>
            <select
              value={calcForm.supplierId}
              onChange={(e) => setCalcForm({ ...calcForm, supplierId: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            >
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.region})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Affected Destination</label>
            <select
              value={calcForm.areaId}
              onChange={(e) => setCalcForm({ ...calcForm, areaId: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            >
              {areas.map((a) => (
                <option key={a.id} value={a.id}>{a.name} ({a.severity})</option>
              ))}
            </select>
          </div>
          <label className="flex items-center gap-2 text-slate-700">
            <input
              type="checkbox"
              checked={calcForm.avoidClosed}
              onChange={(e) => setCalcForm({ ...calcForm, avoidClosed: e.target.checked })}
            />
            Avoid officially closed corridors &amp; cut-off hazard zones
          </label>
          <button type="submit" className="w-full py-2.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white font-semibold">
            Compute Candidate Route
          </button>
        </form>
      </Modal>

      <Modal open={Boolean(verifyRoute)} onClose={() => setVerifyRoute(null)} title={`Human Route Verification: ${verifyRoute?.id}`}>
        <form onSubmit={handleVerify} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Verification Status</label>
            <select
              value={verifyForm.verification_status}
              onChange={(e) => setVerifyForm({ ...verifyForm, verification_status: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            >
              <option>Verified Clear</option>
              <option>Unverified - Field Caution</option>
              <option>Restricted</option>
              <option>Officially Closed</option>
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Authoritative Verification Source</label>
            <input
              required
              value={verifyForm.authority_source}
              onChange={(e) => setVerifyForm({ ...verifyForm, authority_source: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Restrictions / Notes</label>
            <textarea
              rows={2}
              value={verifyForm.restrictions}
              onChange={(e) => setVerifyForm({ ...verifyForm, restrictions: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <button type="submit" className="w-full py-2.5 rounded-lg bg-orange-500 hover:bg-orange-600 text-white font-semibold">
            Record Human Verification
          </button>
        </form>
      </Modal>
    </div>
  );
}
