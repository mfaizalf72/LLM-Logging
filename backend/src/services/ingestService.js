const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../db');
const logger = require('../utils/logger');

/**
 * Validates and stores an inference log.
 * @param {object} payload - Raw log payload from SDK
 * @returns {object} Stored log record
 */
function ingestLog(payload) {
  const db = getDb();

  // Validate required fields
  const { requestId, provider, model, status, latencyMs } = payload;

  if (!requestId) throw Object.assign(new Error('requestId is required'), { statusCode: 400 });
  if (!provider) throw Object.assign(new Error('provider is required'), { statusCode: 400 });
  if (!model) throw Object.assign(new Error('model is required'), { statusCode: 400 });
  if (!status) throw Object.assign(new Error('status is required'), { statusCode: 400 });

  const validStatuses = ['success', 'error', 'timeout', 'cancelled'];
  if (!validStatuses.includes(status)) {
    throw Object.assign(
      new Error(`Invalid status. Must be one of: ${validStatuses.join(', ')}`),
      { statusCode: 400 }
    );
  }

  // Check for duplicate request IDs (idempotent ingestion)
  const existing = db.prepare('SELECT id FROM inference_logs WHERE request_id = ?').get(requestId);
  if (existing) {
    logger.debug(`Duplicate inference log ignored: ${requestId}`);
    return db.prepare('SELECT * FROM inference_logs WHERE request_id = ?').get(requestId);
  }

  // Validate conversation exists if provided
  if (payload.conversationId) {
    const conv = db.prepare('SELECT id FROM conversations WHERE id = ?').get(payload.conversationId);
    if (!conv) {
      logger.warn(`Inference log references non-existent conversation: ${payload.conversationId}`);
      // Don't fail — just null out the conversation reference
      payload.conversationId = null;
    }
  }

  const id = uuidv4();
  const now = new Date().toISOString();

  const metadata = payload.metadata
    ? typeof payload.metadata === 'string'
      ? payload.metadata
      : JSON.stringify(payload.metadata)
    : null;

  db.prepare(`
    INSERT INTO inference_logs (
      id, request_id, conversation_id, message_id,
      provider, model, status, latency_ms,
      input_tokens, output_tokens, total_tokens,
      input_preview, output_preview,
      error_message, error_code, pii_redacted, metadata, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    requestId,
    payload.conversationId || null,
    payload.messageId || null,
    provider,
    model,
    status,
    latencyMs || 0,
    payload.inputTokens || 0,
    payload.outputTokens || 0,
    payload.totalTokens || 0,
    payload.inputPreview || null,
    payload.outputPreview || null,
    payload.errorMessage || null,
    payload.errorCode || null,
    payload.piiRedacted ? 1 : 0,
    metadata,
    now
  );

  return db.prepare('SELECT * FROM inference_logs WHERE id = ?').get(id);
}

/**
 * Gets inference logs with optional filtering.
 */
function getLogs({ conversationId, limit = 50, offset = 0, provider, status } = {}) {
  const db = getDb();

  let query = 'SELECT * FROM inference_logs WHERE 1=1';
  const params = [];

  if (conversationId) {
    query += ' AND conversation_id = ?';
    params.push(conversationId);
  }
  if (provider) {
    query += ' AND provider = ?';
    params.push(provider);
  }
  if (status) {
    query += ' AND status = ?';
    params.push(status);
  }

  query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  const logs = db.prepare(query).all(...params);

  // Parse metadata JSON
  return logs.map((log) => ({
    ...log,
    metadata: log.metadata ? JSON.parse(log.metadata) : null,
  }));
}

/**
 * Gets logs for a specific conversation.
 */
function getLogsByConversation(conversationId, { limit = 20, offset = 0 } = {}) {
  return getLogs({ conversationId, limit, offset });
}

module.exports = { ingestLog, getLogs, getLogsByConversation };
