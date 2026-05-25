import { formatLatency, formatTokens } from '../../utils/format';

export default function ProvidersTable({ data, loading }) {
  if (loading) return <div className="h-28 animate-pulse rounded-2xl bg-slate-100" />;
  if (!data?.length) return (
    <div className="rounded-2xl border border-dashed border-faint bg-slate-50 py-10 text-center text-sm text-slate-500">No provider data yet</div>
  );

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-slate-50">
          <tr className="border-b border-faint">
            {['Provider','Model','Requests','Success Rate','Avg Latency','Tokens'].map(h => (
              <th key={h} className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-faint">
          {data.map((row, i) => (
            <tr key={i} className="transition-colors hover:bg-blue-50/50">
              <td className="px-4 py-3 font-semibold text-slate-900">{row.provider}</td>
              <td className="px-4 py-3 font-mono text-xs text-slate-600">{row.model?.split('-').slice(0,3).join('-')}</td>
              <td className="px-4 py-3 font-mono text-slate-800">{row.total_requests}</td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-2 rounded-full bg-success" style={{ width: `${row.success_rate}%` }} />
                  </div>
                  <span className="font-mono text-xs font-semibold text-success">{row.success_rate}%</span>
                </div>
              </td>
              <td className="px-4 py-3 font-mono text-slate-700">{formatLatency(row.avg_latency_ms)}</td>
              <td className="px-4 py-3 font-mono text-slate-600">{formatTokens(row.total_tokens)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
