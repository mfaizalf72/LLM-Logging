import { useMemo, useState } from 'react';
import { Eye, X } from 'lucide-react';
import CopyButton from '../CopyButton';
import { formatLatency, formatDate, truncate, statusBadgeClass } from '../../utils/format';

function DetailBlock({ label, value, copy, mono = false }) {
  const display = value === null || value === undefined || value === '' ? '-' : String(value);
  return (
    <div className="rounded-2xl border border-faint bg-white p-4 shadow-sm">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">{label}</p>
        {copy && <CopyButton value={display === '-' ? '' : display} label="Copy" />}
      </div>
      <p className={`break-words text-sm leading-relaxed text-slate-800 whitespace-pre-wrap ${mono ? 'font-mono text-xs' : ''}`}>
        {display}
      </p>
    </div>
  );
}

function MetricPill({ label, value, copy = false }) {
  return (
    <div className="rounded-2xl border border-faint bg-surface-700 px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">{label}</p>
        {copy && <CopyButton value={value} label="Copy" className="px-1.5 py-0.5" />}
      </div>
      <p className="mt-1 truncate font-mono text-sm font-semibold text-slate-900" title={String(value ?? '-')}>
        {value ?? '-'}
      </p>
    </div>
  );
}

function LogDetailsModal({ log, onClose }) {
  const metadata = useMemo(() => {
    if (!log?.metadata) return '';
    try {
      return typeof log.metadata === 'string'
        ? JSON.stringify(JSON.parse(log.metadata), null, 2)
        : JSON.stringify(log.metadata, null, 2);
    } catch {
      return String(log.metadata);
    }
  }, [log]);

  if (!log) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-faint bg-surface-800 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-faint bg-white px-6 py-5">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-muted">Inference log</p>
            <h3 className="mt-1 text-xl font-semibold tracking-tight text-slate-950">Request details</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-faint bg-white p-2 text-muted shadow-sm transition-colors hover:border-accent/40 hover:bg-accent/5 hover:text-accent"
            title="Close"
          >
            <X size={17} />
          </button>
        </div>

        <div className="overflow-y-auto bg-surface-900 p-6">
          <section className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Overview</h4>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
              <MetricPill label="Request ID" value={log.request_id} copy />
              <MetricPill label="Conversation ID" value={log.conversation_id || '-'} />
              <MetricPill label="Provider" value={log.provider} />
              <MetricPill label="Model" value={log.model} />
              <MetricPill label="Status" value={log.status} />
              <MetricPill label="Latency" value={formatLatency(log.latency_ms)} />
              <MetricPill label="Created time" value={formatDate(log.created_at)} />
              <MetricPill label="PII redacted" value={(log.pii_redacted === 1 || log.pii_redacted === true).toString()} />
            </div>
          </section>

          <section className="mt-6 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Token Usage</h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <MetricPill label="Input tokens" value={log.input_tokens ?? 0} />
              <MetricPill label="Output tokens" value={log.output_tokens ?? 0} />
              <MetricPill label="Total tokens" value={log.total_tokens ?? 0} />
            </div>
          </section>

          <section className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <DetailBlock label="Input Preview" value={log.input_preview} copy />
            <DetailBlock label="Output Preview" value={log.output_preview} copy />
          </section>

          {(log.error_message || log.status === 'error') && (
            <section className="mt-4">
              <DetailBlock label="Error Details" value={log.error_message} copy />
            </section>
          )}

          <section className="mt-6 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Metadata</h4>
            <DetailBlock label="Metadata JSON" value={metadata} mono />
          </section>
        </div>
      </div>
    </div>
  );
}

export default function LogsTable({ logs, loading }) {
  const [selectedLog, setSelectedLog] = useState(null);

  if (loading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3, 4, 5].map(i => <div key={i} className="h-12 rounded-xl bg-surface-700 animate-pulse" />)}
      </div>
    );
  }

  if (!logs?.length) {
    return (
      <div className="rounded-2xl border border-dashed border-faint bg-surface-700 py-12 text-center text-sm text-muted">
        No inference logs yet. Send a message to generate logs.
      </div>
    );
  }

  return (
    <>
      <div className="overflow-x-auto rounded-2xl border border-faint">
        <table className="w-full min-w-[1220px] text-xs">
          <thead className="sticky top-0 z-[1] bg-surface-700">
            <tr className="border-b border-faint">
              {['Time', 'Provider', 'Model', 'Status', 'Latency', 'Tokens', 'Input Preview', 'Output Preview', 'Error Message', 'Actions'].map(h => (
                <th key={h} className="px-3 py-3 text-left text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-faint bg-white">
            {logs.map(log => (
              <tr key={log.id} className="group transition-colors hover:bg-accent/5">
                <td className="whitespace-nowrap px-3 py-3 font-mono text-muted">{formatDate(log.created_at)}</td>
                <td className="px-3 py-3 font-medium text-slate-800">{log.provider}</td>
                <td className="whitespace-nowrap px-3 py-3 font-mono text-muted" title={log.model || ''}>{log.model?.split('-').slice(0, 3).join('-')}</td>
                <td className="px-3 py-3">
                  <span className={statusBadgeClass(log.status)}>{log.status}</span>
                </td>
                <td className="px-3 py-3 font-mono text-slate-700">{formatLatency(log.latency_ms)}</td>
                <td className="px-3 py-3 font-mono text-muted">{log.total_tokens || '-'}</td>
                <td className="max-w-[220px] truncate px-3 py-3 text-muted" title={log.input_preview || ''}>
                  {truncate(log.input_preview || '-', 60)}
                </td>
                <td className="max-w-[240px] truncate px-3 py-3 text-muted" title={log.output_preview || ''}>
                  {truncate(log.output_preview || '-', 70)}
                </td>
                <td className={`max-w-[260px] truncate px-3 py-3 ${log.status === 'error' ? 'font-medium text-danger' : 'text-muted'}`} title={log.error_message || ''}>
                  {truncate(log.error_message || '-', 80)}
                </td>
                <td className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => setSelectedLog(log)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-faint bg-white px-2.5 py-1.5 text-[10px] font-semibold text-slate-700 shadow-sm transition-colors hover:border-accent/40 hover:bg-accent/5 hover:text-accent"
                    title="View details"
                  >
                    <Eye size={12} />
                    View
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <LogDetailsModal log={selectedLog} onClose={() => setSelectedLog(null)} />
    </>
  );
}
