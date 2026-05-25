/**
 * LLM Client SDK
 *
 * A lightweight wrapper around LLM provider calls that:
 * 1. Measures latency
 * 2. Captures token usage
 * 3. Builds structured inference logs
 * 4. Sends logs to the ingestion endpoint asynchronously
 * 5. Redacts PII from previews
 * 6. Is provider-agnostic by design
 */

const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');
const { buildInputPreview, buildOutputPreview, redactPII } = require('./piiRedactor');

// Provider registry — add new providers here
const PROVIDERS = {
  mock: require('./providers/mock'),
  anthropic: require('./providers/anthropic'),
  openai: require('./providers/openai'),
};

function estimateTokensFromMessages(messages) {
  const chars = (messages || []).reduce((sum, message) => {
    const content = typeof message.content === 'string' ? message.content : JSON.stringify(message.content || '');
    return sum + content.length;
  }, 0);
  return Math.max(1, Math.ceil(chars / 4));
}

function buildRedactedContext(messages) {
  return (messages || []).map((message) => ({
    role: message.role,
    content: redactPII(
      typeof message.content === 'string' ? message.content : JSON.stringify(message.content || ''),
      1000
    ),
  }));
}

/**
 * Sends an inference log to the ingestion endpoint.
 * Fire-and-forget: main chatbot flow never waits for this.
 */
async function sendIngestionLog(logPayload) {
  // We use dynamic import of node's built-in fetch (Node 18+)
  // or fall back to http module to avoid circular imports
  const port = process.env.PORT || 5000;
  const ingestionUrl = `http://localhost:${port}/api/ingest/inference-log`;

  try {
    const { default: fetch } = await import('node-fetch').catch(() => ({ default: global.fetch }));
    const fetchFn = fetch || global.fetch;

    if (!fetchFn) {
      throw new Error('No fetch implementation available');
    }

    const response = await fetchFn(ingestionUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(logPayload),
    });

    if (!response.ok) {
      logger.warn(`Ingestion endpoint returned ${response.status} for request ${logPayload.requestId}`);
    }
  } catch (err) {
    // Ingestion failures must NEVER crash the main flow
    logger.warn(`Failed to send ingestion log for ${logPayload.requestId}: ${err.message}`);
  }
}

/**
 * The main SDK call wrapper.
 *
 * @param {object} params
 * @param {Array}  params.messages          - Conversation messages [{role, content}]
 * @param {string} params.provider          - Provider name (mock | anthropic | openai)
 * @param {string} params.model             - Model string
 * @param {string} params.conversationId    - ID of the conversation
 * @param {string} [params.messageId]       - ID of the user message triggering this
 * @param {object} [params.options]         - Extra options (maxTokens, systemPrompt, etc.)
 * @param {boolean}[params.stream]          - Enable streaming
 * @param {Function}[params.onChunk]        - Callback for streaming chunks
 *
 * @returns {Promise<object>} { content, requestId, inputTokens, outputTokens, latencyMs }
 */
async function callLLM({
  messages,
  provider,
  model,
  conversationId,
  messageId,
  options = {},
  stream = false,
  onChunk,
}) {
  const requestId = uuidv4();
  const providerName = provider || process.env.DEFAULT_PROVIDER || 'mock';
  const modelName = model || process.env.DEFAULT_MODEL || 'mock-llm';

  const providerModule = PROVIDERS[providerName];
  if (!providerModule) {
    throw new Error(`Unknown provider: ${providerName}. Available: ${Object.keys(PROVIDERS).join(', ')}`);
  }

  const startTime = Date.now();
  let status = 'success';
  let errorMessage = null;
  let errorCode = null;
  let result = { content: '', inputTokens: 0, outputTokens: 0, totalTokens: 0, model: modelName };

  try {
    if (stream && onChunk) {
      result = await providerModule.chatStream(messages, { ...options, model: modelName }, onChunk);
    } else {
      result = await providerModule.chat(messages, { ...options, model: modelName });
    }
  } catch (err) {
    status = 'error';
    errorMessage = err.message;
    errorCode = err.status?.toString() || err.code || 'UNKNOWN';
    result.inputTokens = result.inputTokens || estimateTokensFromMessages(messages);
    result.outputTokens = 0;
    result.totalTokens = result.inputTokens;
    logger.error(`LLM call failed [${requestId}]: ${err.message}`);
    throw err; // Re-throw so callers can handle it
  } finally {
    const latencyMs = Math.max(1, Date.now() - startTime);

    // Build ingestion payload
    const logPayload = {
      requestId,
      conversationId,
      messageId,
      provider: providerName,
      model: result.model || modelName,
      status,
      latencyMs,
      inputTokens: result.inputTokens || 0,
      outputTokens: result.outputTokens || 0,
      totalTokens: result.totalTokens || 0,
      inputPreview: buildInputPreview(messages),
      outputPreview: status === 'success' ? buildOutputPreview(result.content) : '',
      errorMessage,
      errorCode,
      piiRedacted: true,
      metadata: {
        stopReason: result.stopReason,
        stream: !!stream,
        contextWindowMessages: messages?.length || 0,
        redactedContext: buildRedactedContext(messages),
      },
    };

    // Fire-and-forget ingestion — never blocks the response
    setImmediate(() => sendIngestionLog(logPayload));
  }

  return {
    content: result.content,
    requestId,
    inputTokens: result.inputTokens,
    outputTokens: result.outputTokens,
    totalTokens: result.totalTokens,
    latencyMs: Math.max(1, Date.now() - startTime),
    model: result.model || modelName,
    provider: providerName,
  };
}

/**
 * Gets the list of available providers.
 */
function getAvailableProviders() {
  return Object.keys(PROVIDERS);
}

module.exports = { callLLM, getAvailableProviders };
