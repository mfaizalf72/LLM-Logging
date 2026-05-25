const OpenAI = require('openai');
const logger = require('../../utils/logger');

let client;

function getClient() {
  if (!client) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error('OPENAI_API_KEY is not set');
    client = new OpenAI({ apiKey });
  }
  return client;
}

/**
 * Calls OpenAI Chat Completions API (non-streaming).
 */
async function chat(messages, options = {}) {
  const {
    model = 'gpt-4.1-mini',
    maxTokens = 1024,
    systemPrompt = 'You are a helpful, concise assistant.',
  } = options;

  const openai = getClient();

  const allMessages = [
    { role: 'system', content: systemPrompt },
    ...messages.map((m) => ({ role: m.role, content: m.content })),
  ];

  const response = await openai.chat.completions.create({
    model,
    max_tokens: maxTokens,
    messages: allMessages,
  });

  const content = response.choices[0]?.message?.content || '';
  const inputTokens = response.usage?.prompt_tokens || 0;
  const outputTokens = response.usage?.completion_tokens || 0;

  return {
    content,
    inputTokens,
    outputTokens,
    totalTokens: inputTokens + outputTokens,
    model: response.model,
    stopReason: response.choices[0]?.finish_reason,
  };
}

/**
 * Calls OpenAI with streaming.
 */
async function chatStream(messages, options = {}, onChunk) {
  const {
    model = 'gpt-4.1-mini',
    maxTokens = 1024,
    systemPrompt = 'You are a helpful, concise assistant.',
  } = options;

  const openai = getClient();

  const allMessages = [
    { role: 'system', content: systemPrompt },
    ...messages.map((m) => ({ role: m.role, content: m.content })),
  ];

  const stream = await openai.chat.completions.create({
    model,
    max_tokens: maxTokens,
    messages: allMessages,
    stream: true,
    stream_options: { include_usage: true },
  });

  let fullContent = '';
  let inputTokens = 0;
  let outputTokens = 0;

  for await (const chunk of stream) {
    const delta = chunk.choices[0]?.delta?.content;
    if (delta) {
      fullContent += delta;
      if (onChunk) onChunk(delta);
    }
    if (chunk.usage) {
      inputTokens = chunk.usage.prompt_tokens || 0;
      outputTokens = chunk.usage.completion_tokens || 0;
    }
  }

  return {
    content: fullContent,
    inputTokens,
    outputTokens,
    totalTokens: inputTokens + outputTokens,
    model,
    stopReason: 'stop',
  };
}

module.exports = { chat, chatStream, name: 'openai' };
