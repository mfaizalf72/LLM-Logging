import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  MessageSquare, CheckCircle, Clock,
  BarChart2, Cpu, RefreshCw, Activity, TrendingUp
} from 'lucide-react';
import { metricsApi } from '../services/api';
import MetricsCard from '../components/Dashboard/MetricsCard';
import LatencyChart from '../components/Dashboard/LatencyChart';
import ErrorChart from '../components/Dashboard/ErrorChart';
import LogsTable from '../components/Dashboard/LogsTable';
import ProvidersTable from '../components/Dashboard/ProvidersTable';
import { formatLatency, formatTokens } from '../utils/format';

export default function DashboardPage() {
  const [summary, setSummary] = useState(null);
  const [latency, setLatency] = useState([]);
  const [errors, setErrors] = useState(null);
  const [providers, setProviders] = useState([]);
  const [recentLogs, setRecentLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastRefresh, setLastRefresh] = useState(null);

  const fetchAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    try {
      const [summaryRes, latencyRes, errorsRes, providersRes, logsRes] = await Promise.allSettled([
        metricsApi.summary(),
        metricsApi.latency(24),
        metricsApi.errors(24),
        metricsApi.providers(),
        metricsApi.recentLogs(25),
      ]);
      if (summaryRes.status === 'fulfilled') setSummary(summaryRes.value.data);
      if (latencyRes.status === 'fulfilled') setLatency(latencyRes.value.data || []);
      if (errorsRes.status === 'fulfilled') setErrors(errorsRes.value.data);
      if (providersRes.status === 'fulfilled') setProviders(providersRes.value.data || []);
      if (logsRes.status === 'fulfilled') setRecentLogs(logsRes.value.data || []);
      setLastRefresh(new Date());
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);
  useEffect(() => {
    const t = setInterval(() => fetchAll(true), 15000);
    return () => clearInterval(t);
  }, [fetchAll]);

  return (
    <div className="flex h-screen overflow-hidden bg-surface-900 text-slate-900">
      <aside className="flex w-16 flex-col items-center gap-4 border-r border-slate-200 bg-sidebar-900 py-4 shadow-soft">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-soft">
          <Activity size={15} />
        </div>
        <div className="mt-4 flex flex-1 flex-col items-center gap-2">
          <Link
            to="/chat"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-sidebar-600 hover:text-slate-950"
            title="Chat"
          >
            <MessageSquare size={15} />
          </Link>
          <Link
            to="/dashboard"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-200 bg-sidebar-700 text-blue-700 shadow-soft"
            title="Dashboard"
          >
            <Activity size={15} />
          </Link>
        </div>
      </aside>

      <div className="flex-1 overflow-y-auto">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-faint bg-white/90 px-6 py-5 shadow-sm backdrop-blur lg:px-8">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-950">Inference Dashboard</h1>
            <p className="mt-1 text-xs text-muted">
              {lastRefresh ? `Last updated ${lastRefresh.toLocaleTimeString()}` : 'Loading...'}
            </p>
          </div>
          <button
            onClick={() => fetchAll(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-xl border border-faint bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm transition-all hover:border-accent/40 hover:bg-accent/5 hover:text-accent disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>

        <div className="space-y-6 p-6 lg:p-8">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricsCard label="Total Requests" value={summary?.totalInferenceRequests ?? 0}
              icon={Activity} color="text-accent" loading={loading}
              sub={`${summary?.successCount ?? 0} succeeded`} />
            <MetricsCard label="Success Rate" value={`${summary?.successRate ?? 0}%`}
              icon={CheckCircle} color="text-success" loading={loading}
              sub={`${summary?.errorCount ?? 0} errors`} />
            <MetricsCard label="Avg Latency" value={formatLatency(summary?.avgLatencyMs)}
              icon={Clock} color="text-warning" loading={loading}
              sub={`p95: ${formatLatency(summary?.p95LatencyMs)}`} />
            <MetricsCard label="Total Tokens" value={formatTokens(summary?.totalTokens)}
              icon={Cpu} color="text-accent" loading={loading}
              sub={`in: ${formatTokens(summary?.inputTokens)} / out: ${formatTokens(summary?.outputTokens)}`} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricsCard label="Conversations" value={summary?.totalConversations ?? 0}
              icon={MessageSquare} loading={loading}
              sub={`${summary?.activeConversations ?? 0} active`} />
            <MetricsCard label="Messages" value={summary?.totalMessages ?? 0}
              icon={BarChart2} loading={loading} />
            <MetricsCard label="p50 Latency" value={formatLatency(summary?.p50LatencyMs)}
              icon={TrendingUp} loading={loading} color="text-accent" />
            <MetricsCard label="p99 Latency" value={formatLatency(summary?.p99LatencyMs)}
              icon={TrendingUp} loading={loading} color="text-accent"
              sub="tail latency" />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="card p-5 lg:col-span-2">
              <div className="mb-4 flex items-center justify-between gap-4">
                <h2 className="text-sm font-semibold text-slate-950">Latency Over Time (24h)</h2>
                <div className="flex items-center gap-3 text-[10px] font-mono text-muted">
                  <span className="flex items-center gap-1"><span className="inline-block h-0.5 w-3 rounded bg-accent" /> avg</span>
                  <span className="flex items-center gap-1"><span className="inline-block h-0.5 w-3 rounded bg-warning" /> max</span>
                </div>
              </div>
              <LatencyChart data={latency} loading={loading} />
            </div>

            <div className="card p-5">
              <h2 className="mb-4 text-sm font-semibold text-slate-950">Status Breakdown</h2>
              <ErrorChart data={errors} loading={loading} />
              {!loading && errors?.byStatus && (
                <div className="mt-3 space-y-1.5">
                  {errors.byStatus.map(s => (
                    <div key={s.status} className="flex items-center justify-between text-xs">
                      <span className="capitalize text-muted">{s.status}</span>
                      <span className="font-mono font-semibold text-slate-800">{s.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="card p-5">
            <h2 className="mb-4 text-sm font-semibold text-slate-950">Provider / Model Breakdown</h2>
            <ProvidersTable data={providers} loading={loading} />
          </div>

          <div className="card p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-950">Recent Inference Logs</h2>
              <span className="rounded-full bg-surface-700 px-2.5 py-1 text-[10px] font-mono text-muted">
                {recentLogs.length} entries
              </span>
            </div>
            <LogsTable logs={recentLogs} loading={loading} />
          </div>
        </div>
      </div>
    </div>
  );
}
