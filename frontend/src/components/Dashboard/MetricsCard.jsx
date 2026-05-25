export default function MetricsCard({ label, value, sub, icon: Icon, color = 'text-accent', loading }) {
  return (
    <div className="card p-5 transition-all hover:-translate-y-0.5 hover:shadow-panel">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">{label}</p>
          {loading ? (
            <div className="mt-3 h-8 w-28 animate-pulse rounded-lg bg-slate-100" />
          ) : (
            <p className={`mt-2 text-3xl font-semibold tracking-tight ${color}`}>{value ?? '-'}</p>
          )}
        </div>
        {Icon && (
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <Icon size={18} className={color} />
          </div>
        )}
      </div>
      {sub && !loading && <p className="mt-3 text-sm text-slate-500">{sub}</p>}
    </div>
  );
}
