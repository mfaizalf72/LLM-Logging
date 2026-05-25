function estimateTokens(text) {
  if (!text || typeof text !== 'string') return 0;
  return Math.max(1, Math.ceil(text.trim().length / 4));
}

function latestUserMessage(messages) {
  const latest = [...(messages || [])].reverse().find((message) => message.role === 'user');
  return latest?.content || '';
}

async function chat(messages, options = {}) {
  const model = options.model || process.env.DEFAULT_MODEL || 'mock-llm';
  const userMessage = latestUserMessage(messages);
  const content = `Mock response: I understood your message: ${userMessage}. This demo logs provider, model, latency, tokens, status, and previews.`;
  const inputTokens = Math.max(
    1,
    (messages || []).reduce((sum, message) => sum + estimateTokens(message.content), 0)
  );
  const outputTokens = estimateTokens(content);

  await new Promise((resolve) => setTimeout(resolve, 120));

  return {
    content,
    inputTokens,
    outputTokens,
    totalTokens: inputTokens + outputTokens,
    model,
    stopReason: 'mock_complete',
  };
}

async function chatStream(messages, options = {}, onChunk) {
  const result = await chat(messages, options);
  const chunks = result.content.match(/.{1,18}(\s|$)/g) || [result.content];

  for (const chunk of chunks) {
    if (onChunk) onChunk(chunk);
    await new Promise((resolve) => setTimeout(resolve, 25));
  }

  return result;
}

module.exports = { chat, chatStream, name: 'mock' };
