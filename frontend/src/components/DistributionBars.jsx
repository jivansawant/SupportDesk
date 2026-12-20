const BAR_COLORS = {
  Open: 'bg-blue-500',
  'In Progress': 'bg-amber-500',
  Resolved: 'bg-emerald-500',
  Closed: 'bg-slate-400',
  Low: 'bg-slate-400',
  Medium: 'bg-sky-500',
  High: 'bg-orange-500',
  Critical: 'bg-rose-500',
};

export default function DistributionBars({ title, data = {}, total = 0 }) {
  const entries = Object.entries(data);

  return (
    <div className="rounded-xl bg-white border border-slate-200 p-5 shadow-xs">
      <h3 className="text-sm font-semibold text-slate-900 mb-4">{title}</h3>
      <div className="space-y-3">
        {entries.map(([key, count]) => {
          const pct = total > 0 ? Math.round((count / total) * 100) : 0;
          const color = BAR_COLORS[key] || 'bg-indigo-500';
          return (
            <div key={key}>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-medium text-slate-700">{key}</span>
                <span className="text-slate-500 tabular-nums">
                  {count} ({pct}%)
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${color}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
