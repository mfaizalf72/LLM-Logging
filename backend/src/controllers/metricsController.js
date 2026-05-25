const metricsService = require('../services/metricsService');

const getSummary = (req, res, next) => {
  try {
    const summary = metricsService.getSummary();
    res.json({ success: true, data: summary });
  } catch (err) {
    next(err);
  }
};

const getLatencyMetrics = (req, res, next) => {
  try {
    const { hours = 24 } = req.query;
    const data = metricsService.getLatencyMetrics({ hours: parseInt(hours) });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

const getErrorMetrics = (req, res, next) => {
  try {
    const { hours = 24 } = req.query;
    const data = metricsService.getErrorMetrics({ hours: parseInt(hours) });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

const getProviderMetrics = (req, res, next) => {
  try {
    const data = metricsService.getProviderMetrics();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

const getRecentLogs = (req, res, next) => {
  try {
    const { limit = 20 } = req.query;
    const data = metricsService.getRecentLogs({ limit: parseInt(limit) });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

module.exports = { getSummary, getLatencyMetrics, getErrorMetrics, getProviderMetrics, getRecentLogs };
