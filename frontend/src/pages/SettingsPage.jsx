import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, RotateCcw, Save } from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { ErrorBanner, LoadingSpinner } from '../components/FeedbackStates.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';

export function SettingsPage() {
  const [data, setData] = useState(null);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  const loadSettings = useCallback(async () => {
    try {
      setError('');
      const [setRes, healthRes] = await Promise.all([apiRequest('/settings'), apiRequest('/health')]);
      setData(setRes);
      setHealth(healthRes);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  async function handleSave(e) {
    e.preventDefault();
    setSavedNotice('');
    setError('');
    try {
      const res = await apiRequest('/settings', {
        method: 'PATCH',
        body: JSON.stringify(data.settings),
      });
      setData({ ...data, settings: res.settings });
      setSavedNotice('Operational governance settings updated.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleResetDemo() {
    setSavedNotice('');
    setError('');
    try {
      const res = await apiRequest('/settings/reset-demo', { method: 'POST' });
      setSavedNotice(res.message);
      loadSettings();
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <LoadingSpinner label="Loading platform settings..." />;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-bold text-slate-900">System &amp; Safety Settings</h2>
        <p className="text-xs text-slate-500">
          Integration diagnostics, human-in-the-loop dispatch guardrails, and demonstration data controls
        </p>
      </div>

      <ErrorBanner message={error} onRetry={loadSettings} />
      {savedNotice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" /> {savedNotice}
        </div>
      )}

      {health && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-slate-900">External Integrations &amp; Database Health</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg bg-slate-50 p-3 border border-slate-100 flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-800">Database Provider</p>
                <p className="text-slate-500">{health.database?.provider}</p>
              </div>
              <StatusBadge value={health.database?.connected ? 'Active' : 'DEMO DATA'} size="xs" />
            </div>
            <div className="rounded-lg bg-slate-50 p-3 border border-slate-100 flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-800">OpenWeatherMap Feed</p>
                <p className="text-slate-500">{health.integrations?.openWeatherConfigured ? 'API Key Configured' : 'Fallback Demo Stations'}</p>
              </div>
              <StatusBadge value={health.integrations?.openWeatherConfigured ? 'Active' : 'DEMO DATA'} size="xs" />
            </div>
            <div className="rounded-lg bg-slate-50 p-3 border border-slate-100 flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-800">AI / LLM Engine</p>
                <p className="text-slate-500">{health.integrations?.llmConfigured ? 'LLM + Rules Active' : 'Rule-Based Fallback Active'}</p>
              </div>
              <StatusBadge value={health.integrations?.llmConfigured ? 'Active' : 'Active'} size="xs" />
            </div>
            <div className="rounded-lg bg-slate-50 p-3 border border-slate-100 flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-800">WebSocket Live Clients</p>
                <p className="text-slate-500">{health.websocketClients} active stream(s)</p>
              </div>
              <StatusBadge value="Active" size="xs" />
            </div>
          </div>
        </div>
      )}

      {data && (
        <form onSubmit={handleSave} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4 text-xs">
          <h3 className="text-sm font-bold text-slate-900">Safety &amp; Simulation Governance (Admin Role)</h3>

          <label className="flex items-center justify-between p-3 rounded-lg border border-slate-200">
            <div>
              <p className="font-semibold text-slate-800">Require Human Approval Before Dispatch</p>
              <p className="text-slate-500">Prevents AI agents or operators from dispatching unapproved relief orders.</p>
            </div>
            <input
              type="checkbox"
              checked={data.settings.requireHumanApprovalForDispatch}
              onChange={(e) =>
                setData({ ...data, settings: { ...data.settings, requireHumanApprovalForDispatch: e.target.checked } })
              }
              className="w-4 h-4 accent-orange-500"
            />
          </label>

          <label className="flex items-center justify-between p-3 rounded-lg border border-slate-200">
            <div>
              <p className="font-semibold text-slate-800">Require Human Verification for Unverified Routes</p>
              <p className="text-slate-500">Never auto-label computed detours as safe without civil/DOT verification.</p>
            </div>
            <input
              type="checkbox"
              checked={data.settings.requireHumanApprovalForUnverifiedRoutes}
              onChange={(e) =>
                setData({
                  ...data,
                  settings: { ...data.settings, requireHumanApprovalForUnverifiedRoutes: e.target.checked },
                })
              }
              className="w-4 h-4 accent-orange-500"
            />
          </label>

          <label className="flex items-center justify-between p-3 rounded-lg border border-slate-200">
            <div>
              <p className="font-semibold text-slate-800">Enable Demonstration Vehicle Simulation</p>
              <p className="text-slate-500">Allows simulated GPS ticks labeled SIMULATED_DEMO.</p>
            </div>
            <input
              type="checkbox"
              checked={data.settings.demoSimulationEnabled}
              onChange={(e) =>
                setData({ ...data, settings: { ...data.settings, demoSimulationEnabled: e.target.checked } })
              }
              className="w-4 h-4 accent-orange-500"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Demo Data Snapshot
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white font-semibold"
            >
              <Save className="w-3.5 h-3.5" /> Save Settings
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
