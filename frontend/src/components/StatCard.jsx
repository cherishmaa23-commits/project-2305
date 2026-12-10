export function StatCard({ title, value, subtitle, icon: Icon, accent = 'navy' }) {
  const accents = {
    navy: 'bg-navy-900 text-white',
    red: 'bg-red-600 text-white',
    orange: 'bg-orange-500 text-white',
    emerald: 'bg-emerald-600 text-white',
    sky: 'bg-sky-600 text-white',
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 truncate">{title}</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-slate-500 truncate">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`p-2.5 rounded-lg shrink-0 ${accents[accent] || accents.navy}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
    </div>
  );
}
