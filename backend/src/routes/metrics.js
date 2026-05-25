const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/metricsController');

router.get('/summary', ctrl.getSummary);
router.get('/latency', ctrl.getLatencyMetrics);
router.get('/errors', ctrl.getErrorMetrics);
router.get('/providers', ctrl.getProviderMetrics);
router.get('/recent-logs', ctrl.getRecentLogs);

module.exports = router;
