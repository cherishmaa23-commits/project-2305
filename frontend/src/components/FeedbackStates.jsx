import { AlertCircle, AlertTriangle, Inbox, Loader2, RefreshCw } from 'lucide-react';

export function LoadingSpinner({ label = 'Loading operational data...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 text-slate-500">
      <Loader2 className="w-7 h-7 animate-spin text-orange-500 mb-3" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex items-start justify-between gap-4">
      <div className="flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-red-900">Operational Notice</p>
          <p className="text-sm text-red-700 mt-0.5">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title = 'No records found', description = 'Adjust your filters or add a new entry.' }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
      <Inbox className="w-8 h-8 text-slate-400 mx-auto mb-2.5" />
      <p className="text-sm font-semibold text-slate-800">{title}</p>
      <p className="text-xs text-slate-500 mt-1">{description}</p>
    </div>
  );
}

export function DemoNoticeBanner({ text }) {
  return (
    <div className="rounded-xl border border-orange-200 bg-orange-50/90 px-4 py-2.5 flex items-center gap-2.5 text-xs text-orange-900">
      <AlertTriangle className="w-4 h-4 text-orange-600 shrink-0" />
      <span>
        <strong className="font-semibold uppercase tracking-wide mr-1.5">DEMO DATA:</strong>
        {text ||
          'Simulated telemetry, weather readings, and sample inventories are active. Do not treat simulated GPS or unverified routes as live field conditions.'}
      </span>
    </div>
  );
}
