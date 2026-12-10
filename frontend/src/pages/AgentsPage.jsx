import { useCallback, useEffect, useState } from 'react';
import { Bot, Play, RefreshCw, Sparkles } from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useWebSocket } from '../services/WebSocketContext.jsx';
import { formatRelativeTime } from '../utilities/formatters.js';
import { ErrorBanner, LoadingSpinner } from '../components/FeedbackStates.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';

export function AgentsPage() {
  const [agents, setAgents] = useState([]);
  const [logs, setLogs] = useState([]);
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [runningId, setRunningId] = useState('');
  const [error, setError] = useState('');
  const [collabForm, setCollabForm] = useState({
    area_id: 'AREA-01',
    item_name: 'Drinking Water (20L Jerrycans)',
    category: 'Drinking Water',
    quantity: 100,
    priority: 'Critical',
  });
  const [collabResult, setCollabResult] = useState(null);
  const { subscribe } = useWebSocket();

  const loadAgents = useCallback(async () => {
    try {
      setError('');
      const [agRes, disRes] = await Promise.all([apiRequest('/agents'), apiRequest('/disasters')]);
      setAgents(agRes.agents || []);
      setLogs(agRes.logs || []);
      setAreas(disRes.areas || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAgents();
    return subscribe(() => loadAgents());
  }, [loadAgents, subscribe]);

  async function runSingleAgent(agentId) {
    setRunningId(agentId);
    setError('');
    try {
      await apiRequest(`/agents/${agentId}/run`, { method: 'POST' });
      loadAgents();
    } catch (err) {
      setError(err.message);
    } finally {
      setRunningId('');
    }
  }

  async function runCollaboration(e) {
    e.preventDefault();
    setRunningId('collaboration');
    setError('');
    try {
      const res = await apiRequest('/agents/collaborate', {
        method: 'POST',
        body: JSON.stringify({ ...collabForm, quantity: Number(collabForm.quantity) }),
      });
      setCollabResult(res);
      loadAgents();
    } catch (err) {
      setError(err.message);
    } finally {
      setRunningId('');
    }
  }

  if (loading) return <LoadingSpinner label="Connecting to Multi-Agent AI Orchestrator..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">AI Agents Monitoring &amp; Orchestration</h2>
          <p className="text-xs text-slate-500">
            5 specialized collaborative AI agents with rule-based fallbacks and human dispatch approval
          </p>
        </div>
        <button
          onClick={loadAgents}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh Logs
        </button>
      </div>

      <ErrorBanner message={error} onRetry={loadAgents} />

      {/* 5 Agent Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {agents.map((ag) => (
          <div key={ag.id} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-navy-900 text-orange-400">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{ag.name}</h3>
                    <p className="text-[11px] font-mono text-slate-400">{ag.id}</p>
                  </div>
                </div>
                <StatusBadge value={ag.status} size="xs" />
              </div>
              <p className="text-xs text-slate-600">{ag.role}</p>
              <div className="rounded-lg bg-slate-50 border border-slate-100 p-2.5 text-xs">
                <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Current Task</p>
                <p className="text-slate-800 font-medium mt-0.5">{ag.current_task}</p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
              <div className="text-slate-500">
                <span className="font-semibold text-slate-700">{ag.tasks_completed}</span> tasks &bull; {ag.mode}
              </div>
              <button
                onClick={() => runSingleAgent(ag.id)}
                disabled={runningId === ag.id}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-navy-900 hover:bg-navy-800 text-white font-semibold disabled:opacity-50"
              >
                <Play className="w-3 h-3" /> {runningId === ag.id ? 'Running...' : 'Run'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Central Orchestration Trigger */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-orange-500" />
          <h3 className="text-sm font-bold text-slate-900">Run End-to-End Multi-Agent Collaboration Workflow</h3>
        </div>
        <form onSubmit={runCollaboration} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs items-end">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Affected Area</label>
            <select
              value={collabForm.area_id}
              onChange={(e) => setCollabForm({ ...collabForm, area_id: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            >
              {areas.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Category</label>
            <select
              value={collabForm.category}
              onChange={(e) => setCollabForm({ ...collabForm, category: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            >
              {['Drinking Water', 'Food', 'Medicines', 'Blankets', 'Emergency Kits'].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Item</label>
            <input
              required
              value={collabForm.item_name}
              onChange={(e) => setCollabForm({ ...collabForm, item_name: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Quantity</label>
            <input
              type="number"
              min="1"
              required
              value={collabForm.quantity}
              onChange={(e) => setCollabForm({ ...collabForm, quantity: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <button
            type="submit"
            disabled={runningId === 'collaboration'}
            className="py-2 px-4 rounded-lg bg-orange-500 hover:bg-orange-600 text-white font-semibold disabled:opacity-60"
          >
            {runningId === 'collaboration' ? 'Orchestrating...' : 'Trigger Collaboration'}
          </button>
        </form>

        {collabResult && (
          <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-950 space-y-1">
            <p className="font-bold">
              Workflow {collabResult.correlationId} Complete ({collabResult.mode}) &rarr; Created {collabResult.order?.id} (Status: {collabResult.order?.status})
            </p>
            <p>{collabResult.summary}</p>
          </div>
        )}
      </div>

      {/* Communication Logs */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">Inter-Agent Communication &amp; Execution History</h3>
          <span className="text-xs text-slate-500">{logs.length} events</span>
        </div>
        <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
          {logs.map((log) => (
            <div key={log.id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-[11px] font-semibold bg-navy-900 text-white px-2 py-0.5 rounded">
                    {log.agent_id}
                  </span>
                  {log.target_agent_id && (
                    <span className="text-[11px] text-slate-500">&rarr; {log.target_agent_id}</span>
                  )}
                  <StatusBadge value={log.severity} size="xs" />
                  <span className="font-mono text-[10px] text-slate-400">{log.correlation_id}</span>
                </div>
                <p className="text-slate-800">{log.message}</p>
              </div>
              <span className="text-[11px] text-slate-400 whitespace-nowrap">{formatRelativeTime(log.created_at)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
