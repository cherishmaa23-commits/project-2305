export function StatusBadge({ value, size = 'sm' }) {
  const normalized = String(value || '').toLowerCase();

  let classes = 'bg-slate-100 text-slate-700 border-slate-200';
  if (['critical', 'officially closed', 'cut off', 'cancelled', 'error'].includes(normalized)) {
    classes = 'bg-red-50 text-red-700 border-red-200';
  } else if (
    ['high', 'delayed', 'restricted', 'unverified - field caution', 'pending', 'limited', 'warning', 'alert'].includes(
      normalized
    )
  ) {
    classes = 'bg-amber-50 text-amber-800 border-amber-200';
  } else if (['in transit', 'dispatched', 'processing', 'running', 'assigned', 'moderate', 'medium'].includes(normalized)) {
    classes = 'bg-sky-50 text-sky-700 border-sky-200';
  } else if (['available', 'active', 'delivered', 'approved', 'verified clear', 'open', 'low', 'decision'].includes(normalized)) {
    classes = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  } else if (normalized.includes('demo')) {
    classes = 'bg-orange-50 text-orange-800 border-orange-200';
  }

  const sizeClass = size === 'xs' ? 'px-1.5 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs';

  return (
    <span className={`inline-flex items-center font-medium rounded-full border whitespace-nowrap ${sizeClass} ${classes}`}>
      {value}
    </span>
  );
}
