const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/conversationController');
const chatCtrl = require('../controllers/chatController');

router.get('/', ctrl.getConversations);
router.post('/', ctrl.createConversation);
router.get('/:id', ctrl.getConversation);
router.post('/:id/messages', chatCtrl.addMessageToConversation);
router.patch('/:id/cancel', ctrl.cancelConversation);
router.patch('/:id/resume', ctrl.resumeConversation);
router.patch('/:id/archive', ctrl.archiveConversation);
router.patch('/:id/unarchive', ctrl.unarchiveConversation);
router.delete('/:id', ctrl.deleteConversation);

module.exports = router;
