# Architecture Notes

Enterprise RAG Architecture Upgrade

New RAG + RBAC Flow

User logs in
↓
JWT token generated
↓
User role identified
↓
Document uploaded with department metadata
↓
Document split into chunks
↓
User asks a question
↓
RBAC layer checks allowed departments
↓
Retriever searches only authorized chunks
↓
Answer returned with citations
↓
Audit log saved

Access Control

admin       → general, hr, finance, engineering, compliance
finance     → general, finance
hr          → general, hr
engineering → general, engineering
compliance  → general, compliance
employee    → general

Main New Files

auth.js          → JWT login and token verification
rbac.js          → Role-based access rules
upload.js        → Document upload and ingestion
chunker.js       → Document chunking
retriever.js     → Authorized chunk search
ragController.js → RAG response and audit logs

Security Rule

RBAC is applied before retrieval. Unauthorized chunks are never sent to answer generation.

Check everything before commit

Run:

git status

You should see modified/new files like:

README.md
ARCHITECTURE.md
backend/src/auth.js
backend/src/rbac.js
backend/src/upload.js
backend/src/retriever.js
backend/src/ragController.js
backend/src/routes/authRoutes.js
backend/src/routes/documentRoutes.js
backend/src/routes/ragRoutes.js
backend/src/app.js
backend/src/db/index.js

## System Overview

InferenceIQ is a full-stack LLM observability demo with five main parts:

- Frontend: React/Vite chat and dashboard UI.
- Backend API: Node.js/Express routes for chat, conversations, messages, ingestion, logs, and metrics.
- SDK wrapper: provider-agnostic middleware around LLM calls.
- Ingestion API: validation/parsing/storage path for structured inference logs.
- Database: SQLite-compatible sql.js database persisted to a local file or Docker volume.
- Dashboard: metric and log views built from stored inference logs.

The default provider is `mock`, so the full system works without Anthropic or OpenAI keys.

## High-Level Architecture Diagram

```text
                              +----------------------+
                              |      React UI        |
                              | Chat / Dashboard     |
                              +----------+-----------+
                                         |
                                         v
                              +----------------------+
                              |   Express Backend    |
                              | Conversations / Chat |
                              +----------+-----------+
                                         |
                                         v
                              +----------------------+
                              |   LLM SDK Wrapper    |
                              | Metadata + Redaction |
                              +----------+-----------+
                                         |
                    +--------------------+--------------------+
                    |                    |                    |
                    v                    v                    v
              +-----------+       +-------------+       +-----------+
              |   Mock    |       |  Anthropic  |       |  OpenAI   |
              +-----------+       +-------------+       +-----------+
                    |
                    | fire-and-forget log payload
                    v
                              +----------------------+
                              |    Ingestion API     |
                              | Validate + Parse     |
                              +----------+-----------+
                                         |
                                         v
                              +----------------------+
                              | SQLite/sql.js DB     |
                              | messages + logs      |
                              +----------+-----------+
                                         |
                                         v
                              +----------------------+
                              | Dashboard Metrics    |
                              +----------------------+
```

## Chat Flow

1. The user sends a message from `frontend/src/components/ChatWindow.jsx`.
2. The frontend calls `POST /api/chat/stream` through `frontend/src/services/api.js`.
3. `backend/src/controllers/chatController.js` opens an SSE response.
4. `backend/src/services/chatService.js` validates the conversation state.
5. The user message is saved through `conversationService.addMessage()`.
6. The backend builds context using `conversationService.getContextMessages()`.
7. `backend/src/sdk/llmClient.js` calls the selected provider.
8. Streaming chunks are forwarded to the frontend as SSE events.
9. The complete assistant message is saved after provider completion.
10. The frontend renders the final user/assistant messages and request metadata.

The non-streaming `POST /api/chat` and `POST /api/conversations/:id/messages` paths reuse the same service logic.

## Short Context Strategy

Multi-turn context is maintained by storing all messages in the `messages` table and selecting the latest messages for provider calls.

Implementation:

- File: `backend/src/services/conversationService.js`
- Constant: `CONTEXT_WINDOW = 10`
- Query: latest messages for a conversation are fetched in reverse chronological order, limited to 10, then reversed back to chronological order before calling the provider.

This proves multi-turn behavior while keeping cost and prompt size bounded. The stored inference `input_preview` is only the latest user message, while metadata can include a redacted context snapshot.

## SDK / Wrapper Design

The wrapper is implemented in `backend/src/sdk/llmClient.js`.

Responsibilities:

- Select provider from the registry: `mock`, `anthropic`, `openai`.
- Generate a unique `requestId`.
- Measure latency.
- Capture input, output, and total tokens.
- Capture provider, model, status, errors, and error codes.
- Build redacted input/output previews.
- Add metadata JSON, including stream flag, stop reason, context window size, and redacted context.
- Send a structured log payload to ingestion with fire-and-forget behavior.

Provider implementations live in:

- `backend/src/sdk/providers/mock.js`
- `backend/src/sdk/providers/anthropic.js`
- `backend/src/sdk/providers/openai.js`

The mock provider returns a deterministic demo response and estimated token usage, allowing reviewers to run the project without paid API keys.

## Ingestion Pipeline

The ingestion pipeline starts at `POST /api/ingest/inference-log`.

Implementation:

- Route: `backend/src/routes/ingest.js`
- Controller: `backend/src/controllers/ingestController.js`
- Service: `backend/src/services/ingestService.js`

Flow:

1. SDK posts a log payload to `/api/ingest/inference-log`.
2. Ingestion validates required fields: `requestId`, `provider`, `model`, and `status`.
3. Ingestion validates status against `success`, `error`, `timeout`, and `cancelled`.
4. Duplicate `requestId` values are treated idempotently and return the existing row.
5. If the referenced conversation does not exist, ingestion keeps the log but nulls the conversation reference.
6. Metadata objects are serialized to JSON.
7. The row is stored in `inference_logs`.

## Database Design

The runtime database is initialized in `backend/src/db/index.js` with sql.js and persisted to `DATABASE_PATH`. `backend/src/db/schema.sql` documents the SQLite-compatible schema.

### `conversations`

Stores chat sessions.

Important columns:

- `id`
- `title`
- `status`
- `provider`
- `model`
- `message_count`
- `created_at`
- `updated_at`

`status` supports `active`, `cancelled`, and `archived`, which powers input disablement and lifecycle actions in the UI.

### `messages`

Stores chat transcript messages.

Important columns:

- `id`
- `conversation_id`
- `role`
- `content`
- `created_at`

Messages are used both for rendering chat history and for building the short provider context window.

### `inference_logs`

Stores observability records for provider calls.

Important columns:

- `id`
- `request_id`
- `conversation_id`
- `message_id`
- `provider`
- `model`
- `status`
- `latency_ms`
- `input_tokens`
- `output_tokens`
- `total_tokens`
- `input_preview`
- `output_preview`
- `error_message`
- `error_code`
- `pii_redacted`
- `metadata`
- `created_at`

`request_id` is unique for idempotent ingestion. `metadata` is a JSON string for extra wrapper/provider details. When a conversation is deleted, logs are retained but detached from the deleted conversation/message.

### `provider_configs`

Stores seeded provider defaults and leaves room for future configurable provider settings.

Important columns:

- `id`
- `provider`
- `model`
- `is_active`
- `config`
- `created_at`
- `updated_at`

## Dashboard Metrics

Metrics are calculated in `backend/src/services/metricsService.js` and exposed through `backend/src/routes/metrics.js`.

Endpoints:

- `GET /api/metrics/summary`
- `GET /api/metrics/latency?hours=24`
- `GET /api/metrics/errors?hours=24`
- `GET /api/metrics/providers`
- `GET /api/metrics/recent-logs?limit=20`

Metric behavior:

- Total requests: count of `inference_logs`.
- Success rate: success count divided by total inference requests.
- Error count: count of status `error`.
- Average latency: average `latency_ms` for positive latencies.
- p50/p95/p99 latency: percentile lookup over stored positive latencies.
- Total tokens: sum of `total_tokens`.
- Provider/model breakdown: grouped by `provider` and `model`, with request counts, success counts, error counts, average latency, token totals, and success rate.
- Status breakdown: grouped counts by `status`.
- Recent logs: latest rows from `inference_logs`, joined with conversation title when available.

The dashboard includes request counts and recent activity, but there is not a dedicated throughput chart yet.

## PII Redaction

PII redaction is implemented in `backend/src/sdk/piiRedactor.js`.

Redacted patterns include:

- Emails
- Indian and international phone-like numbers
- Credit-card-like numbers
- SSN-like IDs
- API keys such as `sk-...`
- JWT tokens
- Bearer tokens
- Long hex strings that may be secrets

The chat UI still shows the user's actual message. Redaction is applied before storing log previews and redacted context metadata, so the dashboard and log details modal display safe previews such as `[REDACTED_EMAIL]` and `[REDACTED_PHONE]`.

## Error Handling

- Missing Anthropic/OpenAI API keys are caught in the provider wrapper path and logged as inference errors.
- Provider failures create `status = error` log rows with error details.
- Chat service returns friendly user-facing error messages and does not crash the app.
- Ingestion payload validation returns `400` for missing required fields or invalid statuses.
- Ingestion failures are logged as warnings and do not block provider responses.
- Cancelled conversations cannot accept new messages until resumed.
- Archived conversations cannot accept new messages until unarchived.
- Delete conversation detaches logs rather than deleting observability history.

## Scaling Considerations

For production scale, the architecture would change in these ways:

- Replace SQLite/sql.js with PostgreSQL for concurrent writes, durability, migrations, and managed backups.
- Put logs onto a durable queue such as Kafka, SQS, Redis Streams, or Pub/Sub.
- Move ingestion processing into workers.
- Add retry policies and a dead-letter queue for failed log writes.
- Horizontally scale backend API instances behind a load balancer.
- Add tenant-aware auth, API keys, rate limiting, and audit logging.
- Add OpenTelemetry spans and trace IDs across UI, API, SDK, provider, and ingestion.
- Precompute high-volume dashboard rollups.
- Add WebSocket or Server-Sent Event updates for real-time dashboard refresh.

## Failure Handling Assumptions

- Logs are best-effort and near real time.
- Chat responses should not be blocked by logging persistence.
- SQLite/sql.js is acceptable for an assessment and local demo.
- Production would use PostgreSQL for storage and a durable queue for ingestion.
- Provider token accounting is normalized as much as possible, but exact token fields vary by provider.
- Stored previews are intentionally redacted and truncated; raw full prompts are not stored in inference logs.
