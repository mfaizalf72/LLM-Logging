# InferenceIQ — LLM Observability Platform

## Overview

InferenceIQ is a lightweight inference logging and ingestion system for LLM applications. It includes a multi-turn chatbot, a provider-agnostic SDK/wrapper around LLM calls, near-real-time ingestion, SQLite/sql.js persistence, PII-safe log previews, and an observability dashboard for latency, token usage, errors, provider/model breakdowns, and recent inference logs.

Mock mode works without API keys. Anthropic/OpenAI keys are optional for real provider testing.

## Features

- Multi-turn chatbot with a simple React UI.
- Short context window using the latest 10 messages.
- Mock provider without API keys for reviewer demos.
- Anthropic and OpenAI provider support for real provider testing.
- Streaming responses over SSE.
- SDK/wrapper logging around provider calls.
- Near-real-time ingestion endpoint for inference logs.
- Inference metadata capture: provider, model, latency, tokens, status, errors, previews, timestamps, request ID, and conversation ID.
- Database storage for conversations, messages, inference logs, and metadata JSON.
- Dashboard metrics for requests, success rate, errors, latency percentiles, token usage, conversations, messages, provider/model breakdown, and status breakdown.
- Recent inference logs table with a details modal.
- PII redaction before storing log previews.
- Error logging for missing API keys and provider failures.
- Docker Compose setup.
- Conversation lifecycle: list, cancel, resume, archive, unarchive, delete.
- Message deletion without deleting inference logs.

## Tech Stack

- Frontend: React, Vite, Tailwind CSS.
- UI/charts: lucide-react icons, Recharts, react-hot-toast.
- Backend: Node.js, Express.
- Database: SQLite-compatible persistence via sql.js.
- Providers: Mock, Anthropic, OpenAI.
- Deployment/local orchestration: Docker Compose.

## Architecture Overview

```text
User -> React Chat UI -> Backend Chat API -> LLM SDK Wrapper -> Provider
                                      |
                                      v
                               Ingestion API
                                      |
                                      v
                                SQLite DB
                                      |
                                      v
                                  Dashboard
```

The chat API stores user messages, builds a short context window, and calls the SDK wrapper. The wrapper calls the selected provider, captures metadata, redacts previews, and sends an inference log to the ingestion API. The dashboard reads aggregated metrics and recent log rows from the database.

## Local Setup

Mock mode works without API keys.

Backend:

```bash
cd backend
npm install
npm run dev
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

Open:

```text
http://localhost:5173
```

Health check:

```text
http://localhost:5000/health
```

## Environment Variables

Create `backend/.env` from `backend/.env.example`:

```env
PORT=5000
NODE_ENV=development
DATABASE_PATH=./data/llm_logger.db
DEFAULT_PROVIDER=mock
DEFAULT_MODEL=mock-llm
ANTHROPIC_API_KEY=
OPENAI_API_KEY=
FRONTEND_URL=http://localhost:5173
```

Mock provider does not need API keys. Anthropic/OpenAI keys are optional and only needed when intentionally testing real provider calls.

The frontend dev server proxies `/api` to `http://localhost:5000` through `frontend/vite.config.js`.

## Docker Compose Setup

```bash
docker compose up --build
```

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:5000`
- Health check: `http://localhost:5000/health`
- Default provider: `mock`
- Default model: `mock-llm`
- SQLite/sql.js database file is persisted through the `llm_data` Docker volume.

## API Endpoints

Health:

- `GET /health`

Chat:

- `POST /api/chat`
- `POST /api/chat/stream`

Conversations:

- `GET /api/conversations`
- `POST /api/conversations`
- `GET /api/conversations/:id`
- `POST /api/conversations/:id/messages`
- `PATCH /api/conversations/:id/cancel`
- `PATCH /api/conversations/:id/resume`
- `PATCH /api/conversations/:id/archive`
- `PATCH /api/conversations/:id/unarchive`
- `DELETE /api/conversations/:id`

Messages:

- `DELETE /api/messages/:id`

Ingestion and logs:

- `POST /api/ingest/inference-log`
- `GET /api/ingest`
- `GET /api/ingest/:conversationId`
- `GET /api/logs`
- `GET /api/logs/:conversationId`

Dashboard metrics:

- `GET /api/metrics/summary`
- `GET /api/metrics/latency?hours=24`
- `GET /api/metrics/errors?hours=24`
- `GET /api/metrics/providers`
- `GET /api/metrics/recent-logs?limit=20`

## Database Schema

The database is initialized in `backend/src/db/index.js`. `backend/src/db/schema.sql` documents the equivalent SQLite-compatible schema.

### `conversations`

Key columns:

- `id`: UUID primary key.
- `title`: display title, auto-derived from the first user message when possible.
- `status`: `active`, `cancelled`, or `archived`.
- `provider`, `model`: defaults for the conversation.
- `message_count`: cached count refreshed after message changes.
- `created_at`, `updated_at`: lifecycle timestamps.

Why it exists: conversations group chat messages and let the UI manage cancel/resume/archive/unarchive/delete workflows.

### `messages`

Key columns:

- `id`: UUID primary key.
- `conversation_id`: parent conversation.
- `role`: `user`, `assistant`, or `system`.
- `content`: chat message body.
- `created_at`: message timestamp.

Why it exists: messages power the chat transcript and short context window.

### `inference_logs`

Key columns:

- `id`: UUID primary key.
- `request_id`: unique request trace ID for idempotent ingestion.
- `conversation_id`, `message_id`: links to conversation/message when available.
- `provider`, `model`: provider metadata.
- `status`: `success`, `error`, `timeout`, or `cancelled`.
- `latency_ms`: measured provider call latency.
- `input_tokens`, `output_tokens`, `total_tokens`: token accounting.
- `input_preview`, `output_preview`: redacted previews.
- `error_message`, `error_code`: provider or wrapper failure details.
- `pii_redacted`: boolean stored as integer.
- `metadata`: JSON string for provider-specific and wrapper-specific metadata.
- `created_at`: log creation time.

Why it exists: this table is the observability source of truth for dashboard metrics and log inspection. When a conversation is deleted, logs are retained and detached so dashboard history is preserved.

### `provider_configs`

Key columns:

- `id`: UUID primary key.
- `provider`: provider name.
- `model`: default model.
- `is_active`: configuration status.
- `config`: JSON blob for future provider-specific settings.
- `created_at`, `updated_at`: lifecycle timestamps.

Why it exists: seeded provider defaults support the multi-provider design and leave room for configurable provider settings.

## Inference Logging Metadata

The SDK/wrapper captures:

- `requestId`
- `conversationId`
- `messageId`
- `provider`
- `model`
- `latencyMs`
- `inputTokens`
- `outputTokens`
- `totalTokens`
- `status`
- `errorMessage`
- `errorCode`
- `inputPreview`
- `outputPreview`
- `piiRedacted`
- `created_at` at ingestion time
- `metadata` JSON, including stream flag, stop reason, context window size, and redacted context

## Ingestion Flow

1. User sends a message from the React chat UI.
2. Backend saves the user message.
3. Backend builds a short context window from the latest 10 messages.
4. SDK/wrapper calls the selected provider.
5. SDK captures provider/model/latency/tokens/status/errors/previews.
6. SDK sends the log payload to `/api/ingest/inference-log` near real time with fire-and-forget behavior.
7. Ingestion endpoint validates and parses the payload.
8. Log is stored in the `inference_logs` table.
9. Dashboard reads metrics and recent logs from stored rows.

## Logging Strategy

- Success logs store status, latency, token usage, provider/model, request ID, redacted input preview, redacted output preview, and metadata JSON.
- Error logs store status `error`, measured latency, estimated input tokens, zero output tokens, request ID, provider/model, redacted input preview, and error details.
- Request IDs make ingestion idempotent and help trace a chat request to a log row.
- PII redaction runs before storing previews or redacted context metadata.
- Logging is best-effort and fire-and-forget so chat responses are not blocked by ingestion persistence.

## Failure Handling

- Missing Anthropic/OpenAI API keys create error logs through the SDK wrapper.
- Provider failures do not crash the app; the frontend shows a friendly error.
- Error status appears in dashboard metrics and recent logs.
- Invalid ingestion payloads return `400` validation errors.
- Cancelled and archived conversations disable input in the UI and are rejected by the backend chat service.
- Ingestion failures are logged as warnings and do not interrupt the provider response path.

## Scaling Considerations

For production, the main changes would be:

- Replace SQLite/sql.js with PostgreSQL.
- Replace in-process fire-and-forget ingestion with a durable queue such as Kafka, Redis Streams, SQS, or Pub/Sub.
- Add worker processes for ingestion, redaction, and metric aggregation.
- Horizontally scale the backend behind a load balancer.
- Add authentication, API keys, tenant isolation, and role-based access.
- Add rate limiting and abuse controls.
- Add OpenTelemetry traces and structured distributed tracing.
- Add retries and a dead-letter queue for failed ingestion payloads.
- Add precomputed rollups for high-volume dashboard queries.

## Tradeoffs Made

- SQLite/sql.js was chosen for easy local setup and a small assessment footprint.
- Mock provider was added so reviewers can run the full flow without paid API keys.
- Fire-and-forget logging keeps the chat experience responsive.
- Short context window reduces token cost and keeps provider calls predictable.
- Redacted previews are stored instead of raw sensitive preview data.
- Inference logs are retained when conversations are deleted to preserve dashboard history.
- Docker Compose is included for simple one-command local deployment.

## What I Would Improve With More Time

- PostgreSQL support.
- Kafka/Redis/SQS ingestion queue.
- Kubernetes deployment manifests.
- User authentication.
- Role-based access.
- Export logs as CSV.
- OpenTelemetry traces.
- Cost tracking per provider/model.
- Advanced filtering/search in dashboard.
- Real-time WebSocket dashboard updates.
- Dedicated throughput chart and dashboard filters.

## Demo Script

1. Start the app using npm commands or `docker compose up --build`.
2. Open `http://localhost:5173`.
3. Open Chat.
4. Send a mock message.
5. Show the streaming mock response.
6. Send a follow-up message to show multi-turn context.
7. Open Dashboard and show metrics updating.
8. Open a recent log details modal.
9. Send `My email is test@example.com and phone is 9876543210`.
10. Show `[REDACTED_EMAIL]` and `[REDACTED_PHONE]` in stored log previews/details.
11. Cancel and resume the conversation.
12. Archive and unarchive the conversation.
13. Switch to Anthropic without an API key and send a message to show friendly error logging.

## Demo Video

Demo: https://drive.google.com/file/d/1MBXKzGz_R_ctmnmzix6XRQ4NobceADDX/view?usp=sharing