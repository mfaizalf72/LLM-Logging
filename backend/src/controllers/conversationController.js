const conversationService = require('../services/conversationService');
const logger = require('../utils/logger');

const getConversations = (req, res, next) => {
  try {
    const { limit = 50, offset = 0 } = req.query;
    const conversations = conversationService.getAllConversations({
      limit: parseInt(limit),
      offset: parseInt(offset),
    });
    res.json({ success: true, data: conversations, count: conversations.length });
  } catch (err) {
    next(err);
  }
};

const createConversation = (req, res, next) => {
  try {
    const { title, provider, model } = req.body;
    const conversation = conversationService.createConversation({ title, provider, model });
    logger.info(`Conversation created: ${conversation.id}`);
    res.status(201).json({ success: true, data: conversation });
  } catch (err) {
    next(err);
  }
};

const getConversation = (req, res, next) => {
  try {
    const { id } = req.params;
    const conversation = conversationService.getConversationById(id);
    if (!conversation) {
      return res.status(404).json({ success: false, error: 'Conversation not found' });
    }
    res.json({ success: true, data: conversation });
  } catch (err) {
    next(err);
  }
};

const cancelConversation = (req, res, next) => {
  try {
    const { id } = req.params;
    const conversation = conversationService.cancelConversation(id);
    if (!conversation) {
      return res.status(404).json({ success: false, error: 'Conversation not found or already cancelled' });
    }
    logger.info(`Conversation cancelled: ${id}`);
    res.json({ success: true, data: conversation });
  } catch (err) {
    next(err);
  }
};

const archiveConversation = (req, res, next) => {
  try {
    const { id } = req.params;
    const conversation = conversationService.archiveConversation(id);
    if (!conversation) {
      return res.status(404).json({ success: false, error: 'Conversation not found' });
    }
    res.json({ success: true, data: conversation });
  } catch (err) {
    next(err);
  }
};

const resumeConversation = (req, res, next) => {
  try {
    const { id } = req.params;
    const conversation = conversationService.resumeConversation(id);
    if (!conversation) {
      return res.status(404).json({ success: false, error: 'Conversation not found' });
    }
    logger.info(`Conversation resumed: ${id}`);
    res.json({ success: true, data: conversation });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ success: false, error: err.message });
    }
    next(err);
  }
};

const unarchiveConversation = (req, res, next) => {
  try {
    const { id } = req.params;
    const conversation = conversationService.unarchiveConversation(id);
    if (!conversation) {
      return res.status(404).json({ success: false, error: 'Conversation not found' });
    }
    logger.info(`Conversation unarchived: ${id}`);
    res.json({ success: true, data: conversation });
  } catch (err) {
    next(err);
  }
};

const deleteConversation = (req, res, next) => {
  try {
    const { id } = req.params;
    const result = conversationService.deleteConversation(id);
    if (!result) {
      return res.status(404).json({ success: false, error: 'Conversation not found' });
    }
    logger.info(`Conversation deleted: ${id}`);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getConversations,
  createConversation,
  getConversation,
  cancelConversation,
  archiveConversation,
  resumeConversation,
  unarchiveConversation,
  deleteConversation,
};
