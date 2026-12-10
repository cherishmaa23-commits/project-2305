import { useCallback, useEffect, useState } from 'react';
import { MapPin, Phone, Plus, Search, Trash2, Warehouse } from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { formatRelativeTime } from '../utilities/formatters.js';
import { DemoNoticeBanner, EmptyState, ErrorBanner, LoadingSpinner } from '../components/FeedbackStates.jsx';
import { Modal } from '../components/Modal.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';

export function SuppliersPage() {
  const [suppliers, setSuppliers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    region: '',
    address: '',
    latitude: 37.75,
    longitude: -122.15,
    contact_name: '',
    contact_phone: '',
    contact_email: '',
    status: 'Active',
  });

  const loadSuppliers = useCallback(async () => {
    try {
      setError('');
      const res = await apiRequest(`/suppliers?q=${encodeURIComponent(search)}`);
      setSuppliers(res.suppliers || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

  async function handleCreate(e) {
    e.preventDefault();
    try {
      setError('');
      await apiRequest('/suppliers', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          latitude: Number(form.latitude),
          longitude: Number(form.longitude),
        }),
      });
      setModalOpen(false);
      setForm({ ...form, name: '', region: '', address: '', contact_name: '', contact_phone: '', contact_email: '' });
      loadSuppliers();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRemove(id) {
    try {
      setError('');
      await apiRequest(`/suppliers/${id}`, { method: 'DELETE' });
      loadSuppliers();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Regional Suppliers</h2>
          <p className="text-xs text-slate-500">Regional emergency warehouses, contact officers, and available stock</p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" /> Add Supplier
        </button>
      </div>

      <DemoNoticeBanner />
      <ErrorBanner message={error} onRetry={loadSuppliers} />

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search suppliers by name or region..."
          className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500"
        />
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : suppliers.length === 0 ? (
        <EmptyState title="No suppliers found" description="Add a regional supplier or adjust your search query." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {suppliers.map((sup) => (
            <div key={sup.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-lg bg-navy-900 text-white shrink-0">
                    <Warehouse className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-slate-900">{sup.name}</h3>
                      <span className="font-mono text-[11px] text-slate-500">{sup.id}</span>
                    </div>
                    <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3.5 h-3.5" /> {sup.address} ({sup.region})
                    </p>
                  </div>
                </div>
                <StatusBadge value={sup.status} size="xs" />
              </div>

              <div className="rounded-lg bg-slate-50 p-3 border border-slate-100 text-xs flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-slate-800">{sup.contact_name}</span>
                  <span className="text-slate-500 ml-2">{sup.contact_email}</span>
                </div>
                <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                  <Phone className="w-3 h-3" /> {sup.contact_phone}
                </span>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Available Supplies ({sup.inventoryItems?.length || 0})
                </p>
                {sup.inventoryItems?.length > 0 ? (
                  <div className="space-y-1.5">
                    {sup.inventoryItems.map((inv) => (
                      <div key={inv.id} className="flex items-center justify-between text-xs bg-slate-50 px-2.5 py-1.5 rounded">
                        <span className="text-slate-700 font-medium">{inv.item_name}</span>
                        <span className="font-bold text-slate-900 tabular-nums">
                          {inv.quantity - inv.reserved_quantity} {inv.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">No inventory lines assigned yet.</p>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                <span>Updated {formatRelativeTime(sup.last_updated)}</span>
                <button
                  onClick={() => handleRemove(sup.id)}
                  className="inline-flex items-center gap-1 text-red-600 hover:text-red-700 font-semibold"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Remove (Admin)
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Regional Supplier">
        <form onSubmit={handleCreate} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Supplier Name</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Region</label>
              <input
                required
                value={form.region}
                onChange={(e) => setForm({ ...form, region: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Street Address</label>
            <input
              required
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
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
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Contact Name</label>
              <input
                required
                value={form.contact_name}
                onChange={(e) => setForm({ ...form, contact_name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Phone</label>
              <input
                required
                value={form.contact_phone}
                onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                required
                value={form.contact_email}
                onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
          </div>
          <button type="submit" className="w-full py-2.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white font-semibold">
            Register Supplier
          </button>
        </form>
      </Modal>
    </div>
  );
}
