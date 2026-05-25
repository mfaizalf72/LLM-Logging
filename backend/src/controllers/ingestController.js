const ingestService = require('../services/ingestService');
const logger = require('../utils/logger');

/**
 * POST /api/ingest/inference-log
 * Receives log payload from SDK and stores it.
 */
const ingestInferenceLog = (req, res, next) => {
  try {
    const log = ingestService.ingestLog(req.body);
    res.status(201).json({ success: true, data: { id: log.id, requestId: log.request_id } });
  } catch (err) {
    if (err.statusCode === 400) {
      logger.warn(`Bad ingestion payload: ${err.message}`);
      return res.status(400).json({ success: false, error: err.message });
    }
    logger.error(`Ingestion error: ${err.message}`);
    next(err);
  }
};

/**
 * GET /api/logs
 * Gets recent inference logs.
 */
const getLogs = (req, res, next) => {
  try {
    const { limit = 50, offset = 0, provider, status } = req.query;
    const logs = ingestService.getLogs({
      limit: parseInt(limit),
      offset: parseInt(offset),
      provider,
      status,
    });
    res.json({ success: true, data: logs, count: logs.length });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/logs/:conversationId
 * Gets logs for a specific conversation.
 */
const getLogsByConversation = (req, res, next) => {
  try {
    const { conversationId } = req.params;
    const { limit = 20, offset = 0 } = req.query;
    const logs = ingestService.getLogsByConversation(conversationId, {
      limit: parseInt(limit),
      offset: parseInt(offset),
    });
    res.json({ success: true, data: logs, count: logs.length });
  } catch (err) {
    next(err);
  }
};

module.exports = { ingestInferenceLog, getLogs, getLogsByConversation };
