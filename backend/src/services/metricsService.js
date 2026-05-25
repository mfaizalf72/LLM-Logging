const { getDb } = require('../db');

/**
 * Gets high-level summary metrics for the dashboard.
 */
function getSummary() {
  const db = getDb();

  const totalConversations = db.prepare(`SELECT COUNT(*) as count FROM conversations`).get().count;
  const activeConversations = db
    .prepare(`SELECT COUNT(*) as count FROM conversations WHERE status = 'active'`)
    .get().count;

  const totalMessages = db.prepare(`SELECT COUNT(*) as count FROM messages`).get().count;
  const totalInferenceRequests = db.prepare(`SELECT COUNT(*) as count FROM inference_logs`).get().count;

  const successCount = db
    .prepare(`SELECT COUNT(*) as count FROM inference_logs WHERE status = 'success'`)
    .get().count;
  const errorCount = db
    .prepare(`SELECT COUNT(*) as count FROM inference_logs WHERE status = 'error'`)
    .get().count;

  const successRate =
    totalInferenceRequests > 0
      ? Math.round((successCount / totalInferenceRequests) * 100 * 10) / 10
      : 0;

  const avgLatency = db
    .prepare(
      `SELECT AVG(latency_ms) as avg_latency FROM inference_logs WHERE latency_ms > 0`
    )
    .get().avg_latency;

  const tokenUsage = db
    .prepare(
      `SELECT SUM(total_tokens) as total, SUM(input_tokens) as input, SUM(output_tokens) as output 
       FROM inference_logs`
    )
    .get();

  const p50 = getPercentileLatency(50);
  const p95 = getPercentileLatency(95);
  const p99 = getPercentileLatency(99);

  return {
    totalConversations,
    activeConversations,
    totalMessages,
    totalInferenceRequests,
    successCount,
    errorCount,
    successRate,
    avgLatencyMs: avgLatency ? Math.round(avgLatency) : 0,
    p50LatencyMs: p50,
    p95LatencyMs: p95,
    p99LatencyMs: p99,
    totalTokens: tokenUsage.total || 0,
    inputTokens: tokenUsage.input || 0,
    outputTokens: tokenUsage.output || 0,
  };
}

/**
 * Gets latency data grouped by hour for the past 24 hours.
 */
function getLatencyMetrics({ hours = 24 } = {}) {
  const db = getDb();

  const rows = db
    .prepare(
      `
    SELECT 
      strftime('%Y-%m-%dT%H:00:00', created_at) as hour,
      AVG(latency_ms) as avg_latency,
      MIN(latency_ms) as min_latency,
      MAX(latency_ms) as max_latency,
      COUNT(*) as request_count
    FROM inference_logs
    WHERE 
      latency_ms > 0
      AND created_at >= datetime('now', ? || ' hours')
    GROUP BY strftime('%Y-%m-%dT%H:00:00', created_at)
    ORDER BY hour ASC
  `
    )
    .all(`-${hours}`);

  return rows.map((r) => ({
    hour: r.hour,
    avgLatency: Math.round(r.avg_latency || 0),
    minLatency: r.min_latency || 0,
    maxLatency: r.max_latency || 0,
    requestCount: r.request_count,
  }));
}

/**
 * Gets error breakdown over time.
 */
function getErrorMetrics({ hours = 24 } = {}) {
  const db = getDb();

  const byStatus = db
    .prepare(
      `
    SELECT status, COUNT(*) as count
    FROM inference_logs
    WHERE created_at >= datetime('now', ? || ' hours')
    GROUP BY status
  `
    )
    .all(`-${hours}`);

  const overTime = db
    .prepare(
      `
    SELECT 
      strftime('%Y-%m-%dT%H:00:00', created_at) as hour,
      status,
      COUNT(*) as count
    FROM inference_logs
    WHERE created_at >= datetime('now', ? || ' hours')
    GROUP BY strftime('%Y-%m-%dT%H:00:00', created_at), status
    ORDER BY hour ASC
  `
    )
    .all(`-${hours}`);

  return { byStatus, overTime };
}

/**
 * Gets provider/model breakdown.
 */
function getProviderMetrics() {
  const db = getDb();

  const byProvider = db
    .prepare(
      `
    SELECT 
      provider,
      model,
      COUNT(*) as total_requests,
      SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) as success_count,
      SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) as error_count,
      AVG(CASE WHEN latency_ms > 0 THEN latency_ms END) as avg_latency_ms,
      SUM(total_tokens) as total_tokens
    FROM inference_logs
    GROUP BY provider, model
    ORDER BY total_requests DESC
  `
    )
    .all();

  return byProvider.map((r) => ({
    ...r,
    avg_latency_ms: r.avg_latency_ms ? Math.round(r.avg_latency_ms) : 0,
    success_rate:
      r.total_requests > 0
        ? Math.round((r.success_count / r.total_requests) * 100 * 10) / 10
        : 0,
  }));
}

/**
 * Gets recent inference logs for the dashboard log table.
 */
function getRecentLogs({ limit = 20 } = {}) {
  const db = getDb();

  return db
    .prepare(
      `
    SELECT 
      il.*,
      c.title as conversation_title
    FROM inference_logs il
    LEFT JOIN conversations c ON c.id = il.conversation_id
    ORDER BY il.created_at DESC
    LIMIT ?
  `
    )
    .all(limit)
    .map((r) => ({
      ...r,
      metadata: r.metadata ? JSON.parse(r.metadata) : null,
    }));
}

/**
 * Helper: computes approximate percentile latency.
 */
function getPercentileLatency(percentile) {
  const db = getDb();
  const total = db
    .prepare(`SELECT COUNT(*) as count FROM inference_logs WHERE latency_ms > 0`)
    .get().count;

  if (total === 0) return 0;

  const offset = Math.ceil((percentile / 100) * total) - 1;
  const row = db
    .prepare(
      `SELECT latency_ms FROM inference_logs 
       WHERE latency_ms > 0
       ORDER BY latency_ms ASC 
       LIMIT 1 OFFSET ?`
    )
    .get(Math.max(0, offset));

  return row ? row.latency_ms : 0;
}

module.exports = { getSummary, getLatencyMetrics, getErrorMetrics, getProviderMetrics, getRecentLogs };
