const { callLLM } = require('../sdk/llmClient');
const conversationService = require('./conversationService');
const logger = require('../utils/logger');

function friendlyProviderError(message) {
  if (/ANTHROPIC_API_KEY/i.test(message)) {
    return 'Anthropic is selected, but ANTHROPIC_API_KEY is not configured. Switch back to mock mode or add a key for real provider testing.';
  }
  if (/OPENAI_API_KEY/i.test(message)) {
    return 'OpenAI is selected, but OPENAI_API_KEY is not configured. Switch back to mock mode or add a key for real provider testing.';
  }
  return 'The selected provider could not complete the request. Check provider settings or switch to mock mode.';
}

/**
 * Processes a chat message:
 * 1. Saves user message
 * 2. Builds context
 * 3. Calls LLM via SDK wrapper (which auto-logs to ingestion)
 * 4. Saves assistant response
 * 5. Returns result
 */
async function processMessage({ conversationId, userMessage, provider, model, options }) {
  // Validate conversation exists and is active
  const conversation = conversationService.getConversationById(conversationId);
  if (!conversation) {
    throw Object.assign(new Error('Conversation not found'), { statusCode: 404 });
  }
  if (conversation.status === 'cancelled') {
    throw Object.assign(new Error('Conversation is cancelled. Click Resume to continue this conversation.'), { statusCode: 400 });
  }
  if (conversation.status === 'archived') {
    throw Object.assign(new Error('Conversation is archived. Unarchive it to continue.'), { statusCode: 400 });
  }

  // Save user message
  const savedUserMessage = conversationService.addMessage({
    conversationId,
    role: 'user',
    content: userMessage,
  });

  // Auto-title conversation from first user message
  if (conversation.message_count === 0) {
    const title = userMessage.substring(0, 60).trim() + (userMessage.length > 60 ? '...' : '');
    conversationService.updateConversationTitle(conversationId, title);
  }

  // Build context (last N messages including the one we just saved)
  const contextMessages = conversationService.getContextMessages(conversationId);

  const usedProvider = provider || conversation.provider || process.env.DEFAULT_PROVIDER || 'mock';
  const usedModel = model || conversation.model || process.env.DEFAULT_MODEL || 'mock-llm';

  let assistantContent = null;
  let llmMeta = {};
  let inferenceError = null;

  try {
    const result = await callLLM({
      messages: contextMessages,
      provider: usedProvider,
      model: usedModel,
      conversationId,
      messageId: savedUserMessage.id,
      options,
    });

    assistantContent = result.content;
    llmMeta = {
      requestId: result.requestId,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      totalTokens: result.totalTokens,
      latencyMs: result.latencyMs,
      provider: result.provider,
      model: result.model,
    };
  } catch (err) {
    inferenceError = friendlyProviderError(err.message);
    logger.error(`LLM call error in chat service: ${err.message}`);
    // Return a friendly error response — do not crash
    assistantContent = null;
  }

  // Save assistant message (even if it's null, we record the attempt)
  let savedAssistantMessage = null;
  if (assistantContent) {
    savedAssistantMessage = conversationService.addMessage({
      conversationId,
      role: 'assistant',
      content: assistantContent,
    });
  }

  return {
    userMessage: savedUserMessage,
    assistantMessage: savedAssistantMessage,
    error: inferenceError,
    ...llmMeta,
  };
}

/**
 * Processes a streaming chat message.
 * Calls onChunk for each SSE chunk, returns final metadata.
 */
async function processMessageStream({ conversationId, userMessage, provider, model, options, onChunk, onDone, onError }) {
  const conversation = conversationService.getConversationById(conversationId);
  if (!conversation) {
    onError?.('Conversation not found');
    return;
  }
  if (conversation.status === 'cancelled') {
    onError?.('Conversation is cancelled. Click Resume to continue this conversation.');
    return;
  }
  if (conversation.status === 'archived') {
    onError?.('Conversation is archived. Unarchive it to continue.');
    return;
  }

  // Save user message
  const savedUserMessage = conversationService.addMessage({
    conversationId,
    role: 'user',
    content: userMessage,
  });

  if (conversation.message_count === 0) {
    const title = userMessage.substring(0, 60).trim() + (userMessage.length > 60 ? '...' : '');
    conversationService.updateConversationTitle(conversationId, title);
  }

  const contextMessages = conversationService.getContextMessages(conversationId);

  const usedProvider = provider || conversation.provider || process.env.DEFAULT_PROVIDER || 'mock';
  const usedModel = model || conversation.model || process.env.DEFAULT_MODEL || 'mock-llm';

  let fullContent = '';

  try {
    const result = await callLLM({
      messages: contextMessages,
      provider: usedProvider,
      model: usedModel,
      conversationId,
      messageId: savedUserMessage.id,
      options,
      stream: true,
      onChunk: (chunk) => {
        fullContent += chunk;
        onChunk?.(chunk);
      },
    });

    // Save the complete assistant message
    const savedAssistantMessage = conversationService.addMessage({
      conversationId,
      role: 'assistant',
      content: fullContent,
    });

    onDone?.({
      userMessage: savedUserMessage,
      assistantMessage: savedAssistantMessage,
      requestId: result.requestId,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      totalTokens: result.totalTokens,
      latencyMs: result.latencyMs,
      provider: result.provider,
      model: result.model,
    });
  } catch (err) {
    logger.error(`Streaming LLM error: ${err.message}`);
    onError?.(friendlyProviderError(err.message));
  }
}

module.exports = { processMessage, processMessageStream };
