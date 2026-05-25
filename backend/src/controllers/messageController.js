const conversationService = require('../services/conversationService');
const logger = require('../utils/logger');

const deleteMessage = (req, res, next) => {
  try {
    const { id } = req.params;
    const result = conversationService.deleteMessage(id);

    if (!result) {
      return res.status(404).json({ success: false, error: 'Message not found' });
    }

    logger.info(`Message deleted: ${id}`);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

module.exports = { deleteMessage };
