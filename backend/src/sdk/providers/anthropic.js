const Anthropic = require('@anthropic-ai/sdk');
const logger = require('../../utils/logger');

let client;

function getClient() {
  if (!client) {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) throw new Error('ANTHROPIC_API_KEY is not set');
    client = new Anthropic({ apiKey });
  }
  return client;
}

/**
 * Calls Anthropic Claude API (non-streaming).
 * @param {Array} messages - Array of {role, content} objects
 * @param {object} options - model, maxTokens, etc.
 * @returns {object} { content, inputTokens, outputTokens }
 */
async function chat(messages, options = {}) {
  const {
    model = process.env.DEFAULT_MODEL || 'claude-haiku-4-5-20251001',
    maxTokens = 1024,
    systemPrompt = 'You are a helpful, concise assistant.',
  } = options;

  const anthropic = getClient();

  const response = await anthropic.messages.create({
    model,
    max_tokens: maxTokens,
    system: systemPrompt,
    messages: messages.map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.content,
    })),
  });

  const content = response.content[0]?.text || '';
  const inputTokens = response.usage?.input_tokens || 0;
  const outputTokens = response.usage?.output_tokens || 0;

  return {
    content,
    inputTokens,
    outputTokens,
    totalTokens: inputTokens + outputTokens,
    model: response.model,
    stopReason: response.stop_reason,
  };
}

/**
 * Calls Anthropic Claude API with streaming (SSE).
 * @param {Array} messages
 * @param {object} options
 * @param {Function} onChunk - called with each text chunk
 * @returns {object} { content, inputTokens, outputTokens }
 */
async function chatStream(messages, options = {}, onChunk) {
  const {
    model = process.env.DEFAULT_MODEL || 'claude-haiku-4-5-20251001',
    maxTokens = 1024,
    systemPrompt = 'You are a helpful, concise assistant.',
  } = options;

  const anthropic = getClient();

  let fullContent = '';
  let inputTokens = 0;
  let outputTokens = 0;

  const stream = anthropic.messages.stream({
    model,
    max_tokens: maxTokens,
    system: systemPrompt,
    messages: messages.map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.content,
    })),
  });

  for await (const event of stream) {
    if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
      const chunk = event.delta.text;
      fullContent += chunk;
      if (onChunk) onChunk(chunk);
    } else if (event.type === 'message_delta' && event.usage) {
      outputTokens = event.usage.output_tokens || 0;
    } else if (event.type === 'message_start' && event.message?.usage) {
      inputTokens = event.message.usage.input_tokens || 0;
    }
  }

  const finalMessage = await stream.finalMessage();

  return {
    content: fullContent,
    inputTokens: finalMessage.usage?.input_tokens || inputTokens,
    outputTokens: finalMessage.usage?.output_tokens || outputTokens,
    totalTokens:
      (finalMessage.usage?.input_tokens || inputTokens) +
      (finalMessage.usage?.output_tokens || outputTokens),
    model,
    stopReason: finalMessage.stop_reason,
  };
}

module.exports = { chat, chatStream, name: 'anthropic' };
