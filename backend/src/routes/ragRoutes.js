const express = require('express');
const { requireAuth } = require('../auth');
const { ragChat, getAuditLogs } = require('../ragController');

const router = express.Router();

router.post('/chat', requireAuth, ragChat);
router.get('/audit-logs', requireAuth, getAuditLogs);

module.exports = router;