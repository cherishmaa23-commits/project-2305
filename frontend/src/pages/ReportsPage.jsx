import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import {
  Area,
  AreaChart,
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
import { exportToCsv } from '../utilities/formatters.js';
import { DemoNoticeBanner, ErrorBanner, LoadingSpinner } from '../components/FeedbackStates.jsx';
import { StatCard } from '../components/StatCard.jsx';

export function ReportsPage() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReport = useCallback(async () => {
    try {
      setError('');
      const res = await apiRequest('/reports/overview');
      setReport(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  if (loading) return <LoadingSpinner label="Compiling operational analytics..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Reports &amp; Analytics</h2>
          <p className="text-xs text-slate-500">Delivery throughput, regional supply utilization, and AI agent metrics</p>
        </div>
        {report && (
          <button
            onClick={() => exportToCsv('aegis-grid-deliveries-report.csv', report.deliveriesByDay)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold"
          >
            <Download className="w-4 h-4" /> Export CSV Report
          </button>
        )}
      </div>

      <DemoNoticeBanner />
      <ErrorBanner message={error} onRetry={loadReport} />

      {report && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <StatCard title="Regional Suppliers" value={report.totals.suppliers} />
            <StatCard title="Tracked Stock Lines" value={report.totals.inventoryItems} />
            <StatCard title="Fleet Units" value={report.totals.vehicles} />
            <StatCard title="Total Orders" value={report.totals.ordersTotal} />
            <StatCard
              title="Affected Pop."
              value={report.totals.affectedPopulation.toLocaleString()}
              accent="red"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">Relief Deliveries &amp; Volume Trend</h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={report.deliveriesByDay}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Area type="monotone" dataKey="completed" name="Completed" stroke="#059669" fill="#10B98133" />
                    <Area type="monotone" dataKey="pending" name="Pending/Active" stroke="#F97316" fill="#F9731633" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">AI Agent Task Execution</h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.agentActivitySummary}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="tasksCompleted" name="Tasks Completed" fill="#0F172A" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="logsCount" name="Logged Events" fill="#0284C7" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
