import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { format } from 'date-fns';

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-faint bg-white px-3 py-2 text-xs font-mono shadow-panel">
      <p className="mb-1 text-slate-500">{label}</p>
      {payload.map(p => (
        <p key={p.name} style={{ color: p.color }}>{p.name}: {p.value}ms</p>
      ))}
    </div>
  );
}

export default function LatencyChart({ data, loading }) {
  const formatted = (data || []).map(d => ({
    ...d,
    time: (() => { try { return format(new Date(d.hour), 'HH:mm'); } catch { return d.hour; } })(),
  }));

  if (loading) return <div className="h-52 animate-pulse rounded-2xl bg-slate-100" />;
  if (!formatted.length) return (
    <div className="flex h-52 items-center justify-center rounded-2xl border border-dashed border-faint bg-slate-50 text-sm text-slate-500">No latency data yet</div>
  );

  return (
    <ResponsiveContainer width="100%" height={208}>
      <AreaChart data={formatted} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
        <defs>
          <linearGradient id="avgGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#2563eb" stopOpacity={0.22} />
            <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
        <XAxis dataKey="time" tick={{ fill: '#64748b', fontSize: 11, fontFamily: 'JetBrains Mono' }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fill: '#64748b', fontSize: 11, fontFamily: 'JetBrains Mono' }} axisLine={false} tickLine={false} unit="ms" />
        <Tooltip content={<CustomTooltip />} />
        <Area type="monotone" dataKey="avgLatency" name="avg" stroke="#2563eb" strokeWidth={2.5} fill="url(#avgGrad)" dot={false} />
        <Area type="monotone" dataKey="maxLatency" name="max" stroke="#d97706" strokeWidth={1.5} fill="none" dot={false} strokeDasharray="4 2" />
      </AreaChart>
    </ResponsiveContainer>
  );
}
