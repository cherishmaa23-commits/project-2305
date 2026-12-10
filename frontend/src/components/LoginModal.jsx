import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Modal } from './Modal.jsx';
import { useAuth } from '../services/AuthContext.jsx';

const DEMO_ACCOUNTS = [
  { label: 'Commander (Admin)', email: 'commander@aegisgrid.org', role: 'admin' },
  { label: 'Logistics Coordinator', email: 'logistics@aegisgrid.org', role: 'coordinator' },
  { label: 'Analyst (Read-Only)', email: 'analyst@aegisgrid.org', role: 'viewer' },
];

export function LoginModal({ open, onClose }) {
  const { login } = useAuth();
  const [email, setEmail] = useState('commander@aegisgrid.org');
  const [password, setPassword] = useState('RescueOps2026!');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Operator Authentication (RBAC)">
      <div className="space-y-4">
        <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600">
          <div className="flex items-center gap-1.5 font-semibold text-slate-800 mb-2">
            <ShieldCheck className="w-4 h-4 text-orange-500" /> Demo Accounts (Password: RescueOps2026!)
          </div>
          <div className="flex flex-wrap gap-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  setPassword('RescueOps2026!');
                }}
                className="px-2.5 py-1 rounded-md border border-slate-300 bg-white hover:border-orange-400 hover:text-orange-700 font-medium transition-colors"
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>

        {error && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg p-2.5">{error}</p>}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Operator Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold transition-colors disabled:opacity-60"
          >
            {submitting ? 'Signing in...' : 'Sign In to Command Center'}
          </button>
        </form>
      </div>
    </Modal>
  );
}
