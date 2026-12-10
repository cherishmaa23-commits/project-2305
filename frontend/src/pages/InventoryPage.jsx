import { useCallback, useEffect, useState } from 'react';
import { Bot, PackagePlus, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../services/api.js';
import { formatRelativeTime } from '../utilities/formatters.js';
import { DemoNoticeBanner, EmptyState, ErrorBanner, LoadingSpinner } from '../components/FeedbackStates.jsx';
import { Modal } from '../components/Modal.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';

const CATEGORIES = ['All', 'Drinking Water', 'Food', 'Medicines', 'Blankets', 'Emergency Kits', 'Fuel & Power'];

export function InventoryPage() {
  const [items, setItems] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [newQty, setNewQty] = useState(0);
  const [form, setForm] = useState({
    supplier_id: 'SUP-101',
    item_name: '',
    category: 'Drinking Water',
    unit: 'cases',
    quantity: 100,
    min_threshold: 50,
  });
  const navigate = useNavigate();

  const loadInventory = useCallback(async () => {
    try {
      setError('');
      const [invRes, supRes] = await Promise.all([
        apiRequest(`/inventory?q=${encodeURIComponent(search)}&category=${encodeURIComponent(category)}`),
        apiRequest('/suppliers'),
      ]);
      setItems(invRes.items || []);
      setSuppliers(supRes.suppliers || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, category]);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  async function handleAddItem(e) {
    e.preventDefault();
    try {
      setError('');
      await apiRequest('/inventory', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          quantity: Number(form.quantity),
          min_threshold: Number(form.min_threshold),
        }),
      });
      setAddOpen(false);
      setForm({ ...form, item_name: '' });
      loadInventory();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUpdateQty(e) {
    e.preventDefault();
    if (!editItem) return;
    try {
      setError('');
      await apiRequest(`/inventory/${editItem.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ quantity: Number(newQty) }),
      });
      setEditItem(null);
      loadInventory();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Supply &amp; Inventory Management</h2>
          <p className="text-xs text-slate-500">Track essential supplies across regional depots and flag shortages</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate('/orders')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-orange-300 bg-orange-50 text-orange-800 hover:bg-orange-100 text-xs font-semibold"
          >
            <Bot className="w-3.5 h-3.5" /> Request Supplies
          </button>
          <button
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold"
          >
            <PackagePlus className="w-4 h-4" /> Add Stock Line
          </button>
        </div>
      </div>

      <DemoNoticeBanner />
      <ErrorBanner message={error} onRetry={loadInventory} />

      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search supplies (water, trauma kits, blankets...)"
            className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                category === cat
                  ? 'bg-navy-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : items.length === 0 ? (
        <EmptyState title="No inventory items match" description="Try clearing your search or category filter." />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Item</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Available / Total</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-slate-900">{item.item_name}</td>
                    <td className="px-4 py-3 text-slate-600">{item.category}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{item.supplier_name}</p>
                      <p className="text-[11px] text-slate-400">{item.supplier_id}</p>
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      <span className="font-bold text-slate-900">{item.available_quantity}</span>{' '}
                      <span className="text-slate-400">/ {item.quantity} {item.unit}</span>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge value={item.low_stock ? 'Warning' : 'Available'} size="xs" />
                    </td>
                    <td className="px-4 py-3 text-slate-500">{formatRelativeTime(item.last_updated)}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => {
                          setEditItem(item);
                          setNewQty(item.quantity);
                        }}
                        className="px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-100 font-semibold text-slate-700"
                      >
                        Adjust Stock
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Supply Inventory Line">
        <form onSubmit={handleAddItem} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Regional Supplier</label>
            <select
              value={form.supplier_id}
              onChange={(e) => setForm({ ...form, supplier_id: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            >
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.id})
                </option>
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
              placeholder="e.g., Portable Water Purifiers"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Unit</label>
              <input
                required
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Quantity</label>
              <input
                type="number"
                min="0"
                required
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Min Threshold</label>
              <input
                type="number"
                min="0"
                required
                value={form.min_threshold}
                onChange={(e) => setForm({ ...form, min_threshold: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
          </div>
          <button type="submit" className="w-full py-2.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white font-semibold">
            Add Inventory Item
          </button>
        </form>
      </Modal>

      <Modal open={Boolean(editItem)} onClose={() => setEditItem(null)} title={`Update Stock: ${editItem?.item_name}`}>
        <form onSubmit={handleUpdateQty} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">New Total Quantity ({editItem?.unit})</label>
            <input
              type="number"
              min="0"
              required
              value={newQty}
              onChange={(e) => setNewQty(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <button type="submit" className="w-full py-2.5 rounded-lg bg-orange-500 hover:bg-orange-600 text-white font-semibold">
            Save Stock Update
          </button>
        </form>
      </Modal>
    </div>
  );
}
