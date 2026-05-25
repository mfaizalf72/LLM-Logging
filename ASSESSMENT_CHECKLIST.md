# Assessment Compliance Checklist

| Requirement | Status | Where Implemented | Notes |
|------------|--------|-------------------|-------|
| Simple chatbot UI | ✅ Completed | `frontend/src/pages/ChatPage.jsx`, `frontend/src/components/ChatWindow.jsx`, `frontend/src/components/InputBar.jsx` | React/Vite chat UI supports creating conversations and sending messages. |
| Foundation model API or equivalent model | ✅ Completed | `backend/src/sdk/providers/mock.js`, `backend/src/sdk/providers/anthropic.js`, `backend/src/sdk/providers/openai.js` | Mock provider works without API keys; Anthropic/OpenAI are available for real provider testing. |
| Multi-turn conversations | ✅ Completed | `backend/src/services/conversationService.js`, `backend/src/services/chatService.js` | Messages are stored per conversation and prior messages are included in provider context. |
| Short conversational context | ✅ Completed | `backend/src/services/conversationService.js` | `CONTEXT_WINDOW = 10`; latest messages are sent in chronological order. |
| Lightweight SDK / wrapper around LLM calls | ✅ Completed | `backend/src/sdk/llmClient.js` | Provider-agnostic wrapper measures calls, creates metadata, redacts previews, and sends ingestion logs. |
| Capture provider/model metadata | ✅ Completed | `backend/src/sdk/llmClient.js`, `backend/src/services/ingestService.js` | Captured as `provider`, `model`, and persisted in `inference_logs`. |
| Capture latency | ✅ Completed | `backend/src/sdk/llmClient.js`, `backend/src/services/metricsService.js` | Latency is measured with `Date.now()` and used in dashboard metrics. |
| Capture token usage | ✅ Completed | `backend/src/sdk/providers/mock.js`, `backend/src/sdk/providers/anthropic.js`, `backend/src/sdk/providers/openai.js`, `backend/src/sdk/llmClient.js` | Mock estimates tokens; real providers map provider token usage when available. |
| Capture timestamps | ✅ Completed | `backend/src/services/ingestService.js`, `backend/src/db/index.js` | Ingestion stores `created_at`; conversations/messages also store timestamps. |
| Capture request status/errors | ✅ Completed | `backend/src/sdk/llmClient.js`, `backend/src/services/ingestService.js` | Success/error status plus `error_message` and `error_code` are persisted. |
| Capture conversation/session ID | ✅ Completed | `backend/src/sdk/llmClient.js`, `backend/src/services/ingestService.js` | `conversationId` is captured and stored as `conversation_id`; logs are detached on conversation delete. |
| Capture input/output previews | ✅ Completed | `backend/src/sdk/piiRedactor.js`, `backend/src/sdk/llmClient.js` | Previews are redacted before storage. Input preview uses latest user message, not full context. |
| Near-real-time log ingestion | ✅ Completed | `backend/src/sdk/llmClient.js`, `backend/src/routes/ingest.js` | SDK uses `setImmediate()` fire-and-forget POST to `/api/ingest/inference-log`. |
| Ingestion endpoint receives logs | ✅ Completed | `backend/src/routes/ingest.js`, `backend/src/controllers/ingestController.js` | `POST /api/ingest/inference-log` accepts SDK payloads. |
| Ingestion validation/parsing | ✅ Completed | `backend/src/services/ingestService.js` | Required fields and valid statuses are checked; metadata is serialized to JSON. |
| Ingestion database storage | ✅ Completed | `backend/src/services/ingestService.js`, `backend/src/db/index.js` | Logs are stored in `inference_logs`; duplicate `request_id` is idempotently ignored. |
| Store chat messages | ✅ Completed | `backend/src/services/conversationService.js`, `backend/src/db/index.js` | `messages` table stores role, content, conversation ID, and timestamp. |
| Store inference logs | ✅ Completed | `backend/src/services/ingestService.js`, `backend/src/db/index.js` | `inference_logs` stores provider/model/status/latency/token/previews/errors/metadata. |
| Store extracted metadata | ✅ Completed | `backend/src/sdk/llmClient.js`, `backend/src/services/ingestService.js` | Metadata JSON includes stream flag, stop reason, context size, and redacted context. |
| Sensible schema design and tradeoffs explained | ✅ Completed | `README.md`, `ARCHITECTURE.md`, `backend/src/db/schema.sql`, `backend/src/db/index.js` | Documentation explains SQLite/sql.js local-demo tradeoff and production migration path. |
| README setup instructions | ✅ Completed | `README.md` | Includes npm and Docker setup, environment variables, endpoints, schema, and demo script. |
| Architecture notes | ✅ Completed | `ARCHITECTURE.md` | Covers chat flow, SDK wrapper, ingestion, storage, error handling, scaling, and assumptions. |
| Demo-ready project | ✅ Completed | Frontend, backend, Docker files, docs | Mock mode allows reviewers to run without paid API keys. |
| Multi-provider support bonus | ✅ Completed | `backend/src/sdk/llmClient.js`, `backend/src/sdk/providers/*`, `frontend/src/components/ChatWindow.jsx` | UI can select mock, Anthropic, and OpenAI. |
| Streaming responses bonus | ✅ Completed | `backend/src/routes/chat.js`, `backend/src/controllers/chatController.js`, `frontend/src/services/api.js` | SSE stream endpoint is used by the chat UI. |
| Latency and error dashboard bonus | ✅ Completed | `backend/src/services/metricsService.js`, `frontend/src/pages/DashboardPage.jsx`, `frontend/src/components/Dashboard/*` | Dashboard shows summary cards, latency chart, status breakdown, provider/model table, and recent logs. |
| Throughput dashboard bonus | ⚠️ Partial | `backend/src/services/metricsService.js`, `frontend/src/pages/DashboardPage.jsx` | Request counts are shown in summary/recent logs and latency data includes `request_count`, but there is no dedicated throughput chart. |
| Docker Compose one-command setup bonus | ✅ Completed | `docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile` | `docker compose up --build` runs backend and frontend with mock provider defaults. |
| Event-based / near-real-time async logging bonus | ✅ Completed | `backend/src/sdk/llmClient.js` | Fire-and-forget ingestion keeps chat response path from waiting on log persistence. |
| PII redaction bonus | ✅ Completed | `backend/src/sdk/piiRedactor.js` | Emails, phone-like numbers, cards, API keys, JWTs, bearer tokens, and long hex strings are redacted in stored previews. |
| Conversation list frontend bonus | ✅ Completed | `frontend/src/components/Sidebar.jsx` | Sidebar groups active, cancelled/history, and archived conversations. |
| Cancel conversation frontend bonus | ✅ Completed | `backend/src/routes/conversations.js`, `frontend/src/components/Sidebar.jsx`, `frontend/src/components/ChatWindow.jsx` | Cancelled conversations disable input and can be resumed. |
| Resume conversation frontend bonus | ✅ Completed | `backend/src/routes/conversations.js`, `frontend/src/components/Sidebar.jsx`, `frontend/src/components/ChatWindow.jsx` | Resume endpoint and UI action are implemented. |
| Archive / unarchive conversations | ✅ Completed | `backend/src/routes/conversations.js`, `frontend/src/components/Sidebar.jsx`, `frontend/src/components/ChatWindow.jsx` | Archived conversations disable input and can be unarchived. |
| Delete messages / conversations | ✅ Completed | `backend/src/routes/messages.js`, `backend/src/routes/conversations.js`, `frontend/src/components/MessageBubble.jsx`, `frontend/src/components/Sidebar.jsx` | Message delete refreshes counts; conversation delete detaches logs and removes messages/conversation. |
