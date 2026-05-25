import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

export default function ErrorChart({ data, loading }) {
  const byStatus = (data?.byStatus || []).map(d => ({ name: d.status, count: d.count }));
  const colors = { success: '#16a34a', error: '#dc2626', timeout: '#d97706', cancelled: '#d97706' };

  if (loading) return <div className="h-40 animate-pulse rounded-2xl bg-slate-100" />;
  if (!byStatus.length) return (
    <div className="flex h-40 items-center justify-center rounded-2xl border border-dashed border-faint bg-slate-50 text-sm text-slate-500">No data yet</div>
  );

  return (
    <ResponsiveContainer width="100%" height={160}>
      <BarChart data={byStatus} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
        <XAxis dataKey="name" tick={{ fill: '#64748b', fontSize: 11, fontFamily: 'JetBrains Mono' }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fill: '#64748b', fontSize: 11, fontFamily: 'JetBrains Mono' }} axisLine={false} tickLine={false} />
        <Tooltip contentStyle={{ background: '#ffffff', border: '1px solid #dbe3ef', borderRadius: '12px', fontSize: '12px', boxShadow: '0 8px 24px rgba(15,23,42,0.08)' }} labelStyle={{ color: '#64748b' }} />
        <Bar dataKey="count" radius={[8,8,0,0]}>
          {byStatus.map(d => <Cell key={d.name} fill={colors[d.name] || '#64748b'} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
