const express = require('express');
const router = express.Router();
const { getLogs, getLogsByConversation } = require('../controllers/ingestController');

// GET /api/logs
router.get('/', getLogs);

// GET /api/logs/:conversationId
router.get('/:conversationId', getLogsByConversation);

module.exports = router;
