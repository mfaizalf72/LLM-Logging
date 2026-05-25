import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 60000,
  headers: { 'Content-Type': 'application/json' },
});

// Response interceptor — unwrap data
api.interceptors.response.use(
  (res) => res.data,
  (err) => {
    const message =
      err.response?.data?.error ||
      err.response?.data?.message ||
      err.message ||
      'Network error';
    return Promise.reject(new Error(message));
  }
);

// ── Conversations ──────────────────────────────────────────────────────────
export const conversationsApi = {
  list: () => api.get('/api/conversations'),
  create: (data = {}) => api.post('/api/conversations', data),
  get: (id) => api.get(`/api/conversations/${id}`),
  cancel: (id) => api.patch(`/api/conversations/${id}/cancel`),
  resume: (id) => api.patch(`/api/conversations/${id}/resume`),
  archive: (id) => api.patch(`/api/conversations/${id}/archive`),
  unarchive: (id) => api.patch(`/api/conversations/${id}/unarchive`),
  delete: (id) => api.delete(`/api/conversations/${id}`),
  sendMessage: (id, message) =>
    api.post(`/api/conversations/${id}/messages`, { message }),
};

export const messagesApi = {
  delete: (id) => api.delete(`/api/messages/${id}`),
};

// ── Chat ───────────────────────────────────────────────────────────────────
export const chatApi = {
  send: (conversationId, message, provider, model) =>
    api.post('/api/chat', { conversationId, message, provider, model }),
};

// ── Logs ───────────────────────────────────────────────────────────────────
export const logsApi = {
  list: (params = {}) => api.get('/api/logs', { params }),
  byConversation: (conversationId) => api.get(`/api/logs/${conversationId}`),
};

// ── Metrics ────────────────────────────────────────────────────────────────
export const metricsApi = {
  summary: () => api.get('/api/metrics/summary'),
  latency: (hours = 24) => api.get('/api/metrics/latency', { params: { hours } }),
  errors: (hours = 24) => api.get('/api/metrics/errors', { params: { hours } }),
  providers: () => api.get('/api/metrics/providers'),
  recentLogs: (limit = 20) => api.get('/api/metrics/recent-logs', { params: { limit } }),
};

// ── Streaming chat (SSE) ───────────────────────────────────────────────────
export function streamChat({ conversationId, message, provider, model, onChunk, onDone, onError }) {
  const url = `${BASE_URL}/api/chat/stream`;

  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ conversationId, message, provider, model }),
  })
    .then(async (res) => {
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Stream failed' }));
        onError?.(err.error || 'Stream error');
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop(); // Keep incomplete line

        for (const line of lines) {
          if (line.startsWith('event: ')) {
            // handled below
          } else if (line.startsWith('data: ')) {
            const data = JSON.parse(line.slice(6));
            // We rely on parsing event type from prior line in next iteration
            // Simplified: parse by data shape
            if (data.text !== undefined) {
              onChunk?.(data.text);
            } else if (data.assistantMessage !== undefined) {
              onDone?.(data);
            } else if (data.message !== undefined) {
              onError?.(data.message);
            }
          }
        }
      }
    })
    .catch((err) => onError?.(err.message));
}

export default api;
