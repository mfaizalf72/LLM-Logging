const express = require('express');
const router = express.Router();
const { sendMessage, sendMessageStream } = require('../controllers/chatController');

router.post('/', sendMessage);
router.post('/stream', sendMessageStream);

module.exports = router;
