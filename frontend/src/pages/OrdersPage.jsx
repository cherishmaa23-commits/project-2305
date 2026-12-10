import { useCallback, useEffect, useState } from 'react';
import { Bot, CheckCircle, Plus, Send, XCircle } from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { formatRelativeTime } from '../utilities/formatters.js';
import { DemoNoticeBanner, EmptyState, ErrorBanner, LoadingSpinner } from '../components/FeedbackStates.jsx';
import { Modal } from '../components/Modal.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';

const ORDER_STATUSES = ['All', 'Pending', 'Approved', 'Processing', 'Dispatched', 'In Transit', 'Delivered', 'Cancelled'];

export function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [areas, setAreas] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [form, setForm] = useState({
    area_id: 'AREA-01',
    item_name: 'Drinking Water (20L Jerrycans)',
    category: 'Drinking Water',
    quantity: 120,
    priority: 'Critical',
    notes: '',
  });

  const loadOrders = useCallback(async () => {
    try {
      setError('');
      const [ordRes, disRes] = await Promise.all([
        apiRequest(`/orders?status=${encodeURIComponent(statusFilter)}`),
        apiRequest('/disasters'),
      ]);
      setOrders(ordRes.orders || []);
      setAreas(disRes.areas || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  async function updateOrderStatus(orderId, nextStatus) {
    try {
      setError('');
      await apiRequest(`/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      loadOrders();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateWithAI(e) {
    e.preventDefault();
    setAiBusy(true);
    setError('');
    try {
      await apiRequest('/agents/collaborate', {
        method: 'POST',
        body: JSON.stringify({
          area_id: form.area_id,
          item_name: form.item_name,
          category: form.category,
          quantity: Number(form.quantity),
          priority: form.priority,
          notes: form.notes,
        }),
      });
      setModalOpen(false);
      loadOrders();
    } catch (err) {
      setError(err.message);
    } finally {
      setAiBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Relief Orders &amp; Dispatch Approval</h2>
          <p className="text-xs text-slate-500">
            End-to-end relief workflow with mandatory human administrator approval prior to dispatch
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold shadow-sm"
        >
          <Plus className="w-4 h-4" /> New AI-Coordinated Order
        </button>
      </div>

      <DemoNoticeBanner />
      <ErrorBanner message={error} onRetry={loadOrders} />

      <div className="flex flex-wrap gap-1.5">
        {ORDER_STATUSES.map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              statusFilter === st ? 'bg-navy-900 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : orders.length === 0 ? (
        <EmptyState title="No relief orders in this stage" description="Select another status filter or coordinate a new order." />
      ) : (
        <div className="space-y-4">
          {orders.map((ord) => (
            <div key={ord.id} className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-3">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="font-mono text-sm font-bold text-slate-900">{ord.id}</span>
                  <StatusBadge value={ord.status} />
                  <StatusBadge value={ord.priority} size="xs" />
                  {ord.recommended_by_agent && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-medium">
                      <Bot className="w-3 h-3" /> AI Coordinated
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-slate-500">Updated {formatRelativeTime(ord.updated_at)}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div>
                  <p className="text-slate-400">Destination</p>
                  <p className="font-semibold text-slate-900">{ord.emergency_location}</p>
                </div>
                <div>
                  <p className="text-slate-400">Required Supplies</p>
                  <p className="font-semibold text-slate-900">
                    {ord.required_supplies?.map((s) => `${s.quantity} ${s.unit} ${s.item_name}`).join(', ')}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Supplier &amp; Vehicle</p>
                  <p className="font-medium text-slate-800">
                    {ord.supplier_name || ord.assigned_supplier_id || 'Unassigned'} &bull;{' '}
                    {ord.vehicle_callsign || ord.assigned_vehicle_id || 'No Vehicle'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Route Verification</p>
                  <div className="mt-0.5">
                    <StatusBadge value={ord.route_status || 'Unverified - Field Caution'} size="xs" />
                  </div>
                </div>
              </div>

              {ord.notes && <p className="text-xs text-slate-600 bg-slate-50 rounded-lg p-2.5 border border-slate-100">{ord.notes}</p>}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <div className="text-[11px] text-slate-500">
                  {ord.approved_by ? `Approved by ${ord.approved_by}` : 'Awaiting human administrator approval'}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {ord.status === 'Pending' && (
                    <button
                      onClick={() => updateOrderStatus(ord.id, 'Approved')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                    >
                      <CheckCircle className="w-3.5 h-3.5" /> Approve Order
                    </button>
                  )}
                  {ord.status === 'Approved' && (
                    <button
                      onClick={() => updateOrderStatus(ord.id, 'Dispatched')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold"
                    >
                      <Send className="w-3.5 h-3.5" /> Dispatch Vehicle
                    </button>
                  )}
                  {ord.status === 'Dispatched' && (
                    <button
                      onClick={() => updateOrderStatus(ord.id, 'In Transit')}
                      className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
                    >
                      Mark In Transit
                    </button>
                  )}
                  {(ord.status === 'In Transit' || ord.status === 'Dispatched') && (
                    <button
                      onClick={() => updateOrderStatus(ord.id, 'Delivered')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                    >
                      Confirm Delivered
                    </button>
                  )}
                  {ord.status !== 'Delivered' && ord.status !== 'Cancelled' && (
                    <button
                      onClick={() => updateOrderStatus(ord.id, 'Cancelled')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Cancel
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Coordinate New Relief Order via AI Agents">
        <form onSubmit={handleCreateWithAI} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Affected Area</label>
            <select
              value={form.area_id}
              onChange={(e) => setForm({ ...form, area_id: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            >
              {areas.map((a) => (
                <option key={a.id} value={a.id}>{a.name} ({a.disaster_type})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Supply Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {['Drinking Water', 'Food', 'Medicines', 'Blankets', 'Emergency Kits'].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Item Name</label>
              <input
                required
                value={form.item_name}
                onChange={(e) => setForm({ ...form, item_name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Quantity</label>
              <input
                type="number"
                min="1"
                required
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {['Critical', 'High', 'Medium', 'Low'].map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Notes</label>
            <input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
              placeholder="Optional incident commander instructions"
            />
          </div>
          <button
            type="submit"
            disabled={aiBusy}
            className="w-full py-2.5 rounded-lg bg-orange-500 hover:bg-orange-600 text-white font-semibold disabled:opacity-60"
          >
            {aiBusy ? 'Running 5-Agent Collaboration...' : 'Run Multi-Agent Coordination (Creates Pending Order)'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
