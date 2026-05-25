const express = require('express');
const router = express.Router();
const { ingestInferenceLog, getLogs, getLogsByConversation } = require('../controllers/ingestController');

router.post('/inference-log', ingestInferenceLog);
router.get('/', getLogs);
router.get('/:conversationId', getLogsByConversation);

module.exports = router;
