# InferenceIQ — Enterprise RAG Intelligence System

## Overview

InferenceIQ is an upgraded LLM observability and Enterprise RAG system. It started as a lightweight inference logging and ingestion platform for LLM applications and has now been extended into a secure enterprise assistant with JWT authentication, role-based access control, document ingestion, secure retrieval, citations, and audit logs.

The system allows enterprise users to ask natural language questions across uploaded company documents while ensuring that every user can access only the data permitted for their role.

Mock mode works without API keys. Anthropic/OpenAI keys are optional for real provider testing.

---

## Enterprise RAG Upgrade Summary

The upgraded system adds:

- JWT-based login
- Role-Based Access Control (RBAC)
- Department-based document access
- Document upload and ingestion
- Text chunking for retrieval
- Secure retrieval from authorized chunks only
- RAG-style question answering
- Source citations
- Audit logs for compliance
- Multi-role demo users

The main security principle is:

> RBAC is enforced before retrieval. Unauthorized document chunks are never passed to the answer generation layer.

---

## Key Features

### Existing LLM Observability Features

- Multi-turn chatbot with a simple React UI
- Short context window using the latest 10 messages
- Mock provider without API keys for reviewer demos
- Anthropic and OpenAI provider support for real provider testing
- Streaming responses over SSE
- SDK/wrapper logging around provider calls
- Near-real-time ingestion endpoint for inference logs
- Inference metadata capture:
  - provider
  - model
  - latency
  - tokens
  - status
  - errors
  - previews
  - timestamps
  - request ID
  - conversation ID
- Database storage for conversations, messages, inference logs, and metadata JSON
- Dashboard metrics for requests, success rate, errors, latency percentiles, token usage, conversations, messages, provider/model breakdowns, and recent inference logs
- Recent inference logs table with a details modal
- PII redaction before storing log previews
- Error logging for missing API keys and provider failures
- Docker Compose setup
- Conversation lifecycle:
  - list
  - cancel
  - resume
  - archive
  - unarchive
  - delete
- Message deletion without deleting inference logs

### New Enterprise RAG Features

- JWT-based authentication
- Demo users with different roles
- RBAC-based document access
- Document upload with department metadata
- Text extraction from uploaded files
- Chunking of documents for retrieval
- Secure search only across authorized chunks
- Source citations in answers
- Audit logging for every RAG query
- Unauthorized data exposure prevention

---

## Supported Roles

| Role | Access |
|---|---|
| Admin | general, HR, finance, engineering, compliance |
| Finance | general, finance |
| HR | general, HR |
| Engineering | general, engineering |
| Compliance | general, compliance |
| Employee | general only |

---

## Demo Users

```text
admin@company.com / admin123
finance@company.com / finance123
hr@company.com / hr123
engineering@company.com / eng123
employee@company.com / employee123
```

---

## Tech Stack

- Frontend: React, Vite, Tailwind CSS
- UI/charts: lucide-react icons, Recharts, react-hot-toast
- Backend: Node.js, Express
- Database: SQLite-compatible persistence through SQL.js
- Authentication: JWT
- File upload: Multer
- Document parsing: PDF/text ingestion
- Providers: Mock, Anthropic, OpenAI
- Deployment/local orchestration: Docker Compose

---

## Architecture Overview

### Existing Observability Flow

```text
User
↓
React Chat UI
↓
Backend Chat API
↓
LLM SDK Wrapper
↓
Provider
↓
Ingestion API
↓
SQLite / SQL.js Database
↓
Dashboard
```

### Enterprise RAG Flow

```text
User Login
↓
JWT Token Generated
↓
User Role Identified
↓
Document Upload With Department Metadata
↓
Document Chunking
↓
Question Submitted
↓
RBAC Checks Allowed Departments
↓
Retriever Searches Only Authorized Chunks
↓
Answer Generated With Citations
↓
Query Stored In Audit Logs
```

---

## Why This Solution Is Secure

The system does not retrieve all documents and then filter them later.

Instead, it applies RBAC filtering before retrieval. This means unauthorized chunks are never retrieved and never passed to the answer generation logic.

Example:

- A finance document can be accessed by admin and finance users.
- An employee user cannot retrieve the finance document.
- If an employee asks a finance-related question, the system replies:

```text
I do not have enough authorized information to answer this question.
```

This prevents accidental leakage of sensitive enterprise data.

---

## Local Setup

Mock mode works without API keys.

### Backend

```bash
cd backend
npm install
npm run dev
```

### Frontend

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

---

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
JWT_SECRET=dev-secret-key
FRONTEND_URL=http://localhost:5173
```

Mock provider does not need API keys. Anthropic/OpenAI keys are optional and only needed when intentionally testing real provider calls.

The frontend dev server proxies `/api` to `http://localhost:5000` through `frontend/vite.config.js`.

---

## Docker Compose Setup

```bash
docker compose up --build
```

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:5000`
- Health check: `http://localhost:5000/health`
- Default provider: `mock`
- Default model: `mock-llm`
- SQLite/SQL.js database file is persisted through the `llm_data` Docker volume.

---

## API Endpoints

### Health

```text
GET /health
```

### Authentication

```text
POST /api/auth/login
```

Example request:

```json
{
  "email": "admin@company.com",
  "password": "admin123"
}
```

### Enterprise RAG

```text
POST /api/documents/upload
POST /api/rag/chat
GET /api/rag/audit-logs
```

### Chat

```text
POST /api/chat
POST /api/chat/stream
```

### Conversations

```text
GET /api/conversations
POST /api/conversations
GET /api/conversations/:id
POST /api/conversations/:id/messages
PATCH /api/conversations/:id/cancel
PATCH /api/conversations/:id/resume
PATCH /api/conversations/:id/archive
PATCH /api/conversations/:id/unarchive
DELETE /api/conversations/:id
```

### Messages

```text
DELETE /api/messages/:id
```

### Ingestion and Logs

```text
POST /api/ingest/inference-log
GET /api/ingest
GET /api/ingest/:conversationId
GET /api/logs
GET /api/logs/:conversationId
```

### Dashboard Metrics

```text
GET /api/metrics/summary
GET /api/metrics/latency?hours=24
GET /api/metrics/errors?hours=24
GET /api/metrics/providers
GET /api/metrics/recent-logs?limit=20
```

---

## Enterprise RAG API Testing

### 1. Login

```powershell
$response = Invoke-RestMethod -Uri "http://localhost:5000/api/auth/login" -Method POST -ContentType "application/json" -Body '{"email":"admin@company.com","password":"admin123"}'
$token = $response.token
```

### 2. Upload Finance Document

```powershell
curl.exe -X POST "http://localhost:5000/api/documents/upload" `
  -H "Authorization: Bearer $token" `
  -F "title=Q4 Finance Report" `
  -F "department=finance" `
  -F "sensitivity_level=confidential" `
  -F "file=@D:\llm-logger\backend\test-finance.txt"
```

### 3. Ask RAG Question

```powershell
Invoke-RestMethod -Uri "http://localhost:5000/api/rag/chat" -Method POST -ContentType "application/json" -Headers @{ Authorization = "Bearer $token" } -Body '{"question":"What caused Q4 payment delays?"}'
```

### 4. Check Audit Logs

```powershell
Invoke-RestMethod -Uri "http://localhost:5000/api/rag/audit-logs" -Method GET -Headers @{ Authorization = "Bearer $token" }
```

---

## RBAC Demo Test Cases

### Admin Finance Query

Admin asks:

```text
What caused Q4 payment delays?
```

Expected result:

```text
The system returns the finance report answer with citation.
```

### Employee Finance Query

Employee asks:

```text
What caused Q4 payment delays?
```

Expected result:

```text
I do not have enough authorized information to answer this question.
```

### HR Leave Query

HR asks:

```text
How many sick leaves are allowed?
```

Expected result:

```text
The system returns the HR leave policy answer with citation.
```

### Employee HR Query

Employee asks:

```text
How many sick leaves are allowed?
```

Expected result:

```text
I do not have enough authorized information to answer this question.
```

### Employee General Policy Query

Employee asks:

```text
What should employees not share?
```

Expected result:

```text
The system returns the general security policy answer with citation.
```

---

## Database Schema

The database is initialized in `backend/src/db/index.js`. `backend/src/db/schema.sql` documents the equivalent SQLite-compatible schema where applicable.

### Existing Tables

#### `conversations`

Key columns:

- `id`: UUID primary key
- `title`: display title
- `status`: `active`, `cancelled`, or `archived`
- `provider`, `model`: defaults for the conversation
- `message_count`: cached count refreshed after message changes
- `created_at`, `updated_at`: lifecycle timestamps

Why it exists: conversations group chat messages and let the UI manage cancel/resume/archive/unarchive/delete workflows.

#### `messages`

Key columns:

- `id`: UUID primary key
- `conversation_id`: parent conversation
- `role`: `user`, `assistant`, or `system`
- `content`: chat message body
- `created_at`: message timestamp

Why it exists: messages power the chat transcript and short context window.

#### `inference_logs`

Key columns:

- `id`: UUID primary key
- `request_id`: unique request trace ID for idempotent ingestion
- `conversation_id`, `message_id`: links to conversation/message when available
- `provider`, `model`: provider metadata
- `status`: `success`, `error`, `timeout`, or `cancelled`
- `latency_ms`: measured provider call latency
- `input_tokens`, `output_tokens`, `total_tokens`: token accounting
- `input_preview`, `output_preview`: redacted previews
- `error_message`, `error_code`: provider or wrapper failure details
- `pii_redacted`: boolean stored as integer
- `metadata`: JSON string for provider-specific and wrapper-specific metadata
- `created_at`: log creation time

Why it exists: this table is the observability source of truth for dashboard metrics and log inspection. When a conversation is deleted, logs are retained and detached so dashboard history is preserved.

#### `provider_configs`

Key columns:

- `id`: UUID primary key
- `provider`: provider name
- `model`: default model
- `is_active`: configuration status
- `config`: JSON blob for future provider-specific settings
- `created_at`, `updated_at`: lifecycle timestamps

Why it exists: seeded provider defaults support the multi-provider design and leave room for configurable provider settings.

### New Enterprise RAG Tables

#### `users`

Stores demo users and their roles.

Key columns:

- `id`
- `name`
- `email`
- `password`
- `role`
- `created_at`

#### `documents`

Stores uploaded document metadata.

Key columns:

- `id`
- `title`
- `filename`
- `source_type`
- `department`
- `allowed_roles`
- `sensitivity_level`
- `uploaded_at`

#### `document_chunks`

Stores searchable document chunks.

Key columns:

- `id`
- `document_id`
- `chunk_text`
- `chunk_index`
- `department`
- `allowed_roles`
- `source_title`
- `created_at`

#### `audit_logs`

Stores RAG query audit logs.

Key columns:

- `id`
- `user_id`
- `user_role`
- `query`
- `response`
- `accessed_sources`
- `created_at`

---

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

---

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

---

## Enterprise RAG Retrieval Flow

1. User logs in.
2. Backend validates credentials.
3. JWT token is returned.
4. User uploads documents with title, department, and sensitivity level.
5. Uploaded documents are split into chunks.
6. Each chunk is stored with department and allowed role metadata.
7. User asks a question.
8. Backend reads the user role from the JWT token.
9. RBAC layer identifies allowed departments.
10. Retriever searches only chunks from allowed departments.
11. If matching authorized chunks are found, the answer is generated with citations.
12. If no authorized context is found, the system refuses to answer.
13. Query, response, role, and accessed sources are stored in audit logs.

---

## Logging Strategy

- Success logs store status, latency, token usage, provider/model, request ID, redacted input preview, redacted output preview, and metadata JSON.
- Error logs store status `error`, measured latency, estimated input tokens, zero output tokens, request ID, provider/model, redacted input preview, and error details.
- Request IDs make ingestion idempotent and help trace a chat request to a log row.
- PII redaction runs before storing previews or redacted context metadata.
- Logging is best-effort and fire-and-forget so chat responses are not blocked by ingestion persistence.
- RAG audit logs store user role, query, response, accessed sources, and timestamp.

---

## Failure Handling

- Missing Anthropic/OpenAI API keys create error logs through the SDK wrapper.
- Provider failures do not crash the app; the frontend shows a friendly error.
- Error status appears in dashboard metrics and recent logs.
- Invalid ingestion payloads return `400` validation errors.
- Invalid or expired JWT tokens are rejected.
- Unauthorized users cannot retrieve restricted document chunks.
- Cancelled and archived conversations disable input in the UI and are rejected by the backend chat service.
- Ingestion failures are logged as warnings and do not interrupt the provider response path.

---

## Scaling Considerations

For production, the main changes would be:

- Replace SQLite/SQL.js with PostgreSQL.
- Replace simple keyword retrieval with embeddings and a vector database such as ChromaDB, FAISS, Pinecone, Weaviate, or pgvector.
- Replace in-process fire-and-forget ingestion with a durable queue such as Kafka, Redis Streams, SQS, or Pub/Sub.
- Add worker processes for ingestion, redaction, embedding generation, indexing, and metric aggregation.
- Horizontally scale the backend behind a load balancer.
- Add tenant isolation for multi-tenant enterprise usage.
- Add stronger authentication and password hashing.
- Add document-level and chunk-level authorization policies.
- Add rate limiting and abuse controls.
- Add OpenTelemetry traces and structured distributed tracing.
- Add retries and a dead-letter queue for failed ingestion payloads.
- Add precomputed rollups for high-volume dashboard queries.
- Add a production-grade LLM response layer with strict prompt templates.

---

## Tradeoffs Made

- SQLite/SQL.js was chosen for easy local setup and a small assessment footprint.
- Mock provider was added so reviewers can run the full flow without paid API keys.
- Fire-and-forget logging keeps the chat experience responsive.
- Short context window reduces token cost and keeps provider calls predictable.
- Redacted previews are stored instead of raw sensitive preview data.
- Inference logs are retained when conversations are deleted to preserve dashboard history.
- Simple keyword retrieval was used for the fast prototype; vector search can be added next.
- Plain demo passwords are used only for local testing; production should use hashed passwords.
- Docker Compose is included for simple one-command local deployment.

---

## What I Would Improve With More Time

- PostgreSQL support.
- Vector database support with embeddings.
- Hybrid search with semantic + keyword retrieval.
- Better answer generation using a strict RAG prompt.
- Kafka/Redis/SQS ingestion queue.
- Kubernetes deployment manifests.
- Stronger authentication and password hashing.
- Role and policy management UI.
- Document preview and document deletion.
- Export logs as CSV.
- OpenTelemetry traces.
- Cost tracking per provider/model.
- Advanced filtering/search in dashboard.
- Real-time WebSocket dashboard updates.
- Dedicated throughput chart and dashboard filters.

---

## Demo Script

1. Start the backend and frontend using npm commands or `docker compose up --build`.
2. Open `http://localhost:5173`.
3. Show the existing LLM observability dashboard and chatbot.
4. Login through the API using an admin user.
5. Upload a finance document with department `finance`.
6. Upload an HR document with department `hr`.
7. Upload a general document with department `general`.
8. Ask a finance question as admin and show the finance answer with citation.
9. Ask the same finance question as employee and show that access is blocked.
10. Ask an HR question as HR and show the HR answer with citation.
11. Ask the same HR question as employee and show that access is blocked.
12. Ask a general policy question as employee and show that the employee can access it.
13. Show audit logs.
14. Explain that RBAC is enforced before retrieval, so unauthorized data is never passed to the answer generation layer.
15. Optionally show existing observability features such as metrics, inference logs, PII redaction, and provider failure logging.

---

## Demo Video

Demo: https://drive.google.com/file/d/1MBXKzGz_R_ctmnmzix6XRQ4NobceADDX/view?usp=sharing

---

## Final Notes

This project demonstrates both LLM observability and secure Enterprise RAG fundamentals. The upgraded version supports authentication, authorization, document ingestion, secure retrieval, citation-based answers, and audit logs, making it suitable as a production-oriented prototype for enterprise AI assistants.
