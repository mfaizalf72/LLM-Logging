const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/messageController');

router.delete('/:id', ctrl.deleteMessage);

module.exports = router;
