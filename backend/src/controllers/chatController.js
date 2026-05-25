const chatService = require('../services/chatService');
const conversationService = require('../services/conversationService');
const logger = require('../utils/logger');

/**
 * POST /api/chat
 * Sends a message and gets a response (non-streaming).
 */
const sendMessage = async (req, res, next) => {
  try {
    const { conversationId, message, provider, model } = req.body;

    if (!conversationId || !message) {
      return res.status(400).json({
        success: false,
        error: 'conversationId and message are required',
      });
    }

    const result = await chatService.processMessage({
      conversationId,
      userMessage: message,
      provider,
      model,
    });

    if (result.error) {
      return res.status(502).json({
        success: false,
        error: 'LLM provider error',
        details: result.error,
        userMessage: result.userMessage,
      });
    }

    res.json({
      success: true,
      data: {
        userMessage: result.userMessage,
        assistantMessage: result.assistantMessage,
        meta: {
          requestId: result.requestId,
          provider: result.provider,
          model: result.model,
          inputTokens: result.inputTokens,
          outputTokens: result.outputTokens,
          latencyMs: result.latencyMs,
        },
      },
    });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ success: false, error: err.message });
    }
    next(err);
  }
};

/**
 * POST /api/chat/stream
 * Sends a message and streams the response via SSE.
 */
const sendMessageStream = async (req, res, next) => {
  try {
    const { conversationId, message, provider, model } = req.body;

    if (!conversationId || !message) {
      return res.status(400).json({
        success: false,
        error: 'conversationId and message are required',
      });
    }

    // Set up SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    const sendSSE = (event, data) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    await chatService.processMessageStream({
      conversationId,
      userMessage: message,
      provider,
      model,
      onChunk: (chunk) => {
        sendSSE('chunk', { text: chunk });
      },
      onDone: (result) => {
        sendSSE('done', {
          userMessage: result.userMessage,
          assistantMessage: result.assistantMessage,
          meta: {
            requestId: result.requestId,
            provider: result.provider,
            model: result.model,
            inputTokens: result.inputTokens,
            outputTokens: result.outputTokens,
            totalTokens: result.totalTokens,
            latencyMs: result.latencyMs,
          },
        });
        res.end();
      },
      onError: (errMsg) => {
        sendSSE('error', { message: errMsg });
        res.end();
      },
    });
  } catch (err) {
    logger.error(`Stream endpoint error: ${err.message}`);
    if (!res.headersSent) {
      res.status(500).json({ success: false, error: err.message });
    } else {
      res.write(`event: error\ndata: ${JSON.stringify({ message: err.message })}\n\n`);
      res.end();
    }
  }
};

/**
 * POST /api/conversations/:id/messages
 * Adds a message to a conversation (alias for /api/chat).
 */
const addMessageToConversation = async (req, res, next) => {
  req.body.conversationId = req.params.id;
  return sendMessage(req, res, next);
};

module.exports = { sendMessage, sendMessageStream, addMessageToConversation };
