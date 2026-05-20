# Telegram Growth OS

Privacy-first Telegram admin and creator commerce OS.

## MVP Modules

- Telegram bot setup with grammY
- Group/channel analytics aggregates
- Daily analytics reports
- Admin knowledge base and `/ask`
- Digital product sales and manual delivery
- Manual paid access
- Spam/scam pattern alerts

## Local Setup

1. Copy `.env.example` to `.env`.
2. Fill in Telegram, Supabase, Redis, Gemini or OpenAI, and `ADMIN_API_KEY` values.
3. Run the SQL in `supabase/migrations/001_initial_schema.sql`.
4. Install dependencies with `npm install`.
5. Start development with `npm run dev`.

## Bot Commands

- `/start` - basic bot intro
- `/setup` - connect the current Telegram group/channel
- `/report` - generate today's analytics report
- `/ask <question>` - answer from admin-stored knowledge only
- `/products` - list active digital products
- `/buy <product_id>` - create a manual purchase request

## Scaffolded API

- `GET /health`
- `POST /telegram/webhook`
- `POST /api/communities/:communityId/knowledge`
- `POST /api/communities/:communityId/knowledge/files`
- `GET /api/communities/:communityId/products`
- `GET /api/communities/:communityId/report`

Internal `/api/*` routes require:

```txt
Authorization: Bearer <ADMIN_API_KEY>
```

The Telegram webhook route uses Telegram's `x-telegram-bot-api-secret-token` header when `TELEGRAM_WEBHOOK_SECRET` is configured.

## Current Build Status

- TypeScript backend scaffold is in place.
- Supabase schema is in `supabase/migrations/001_initial_schema.sql`.
- The bot tracks analytics aggregates and risk patterns without storing full messages.
- Digital product purchase requests are manual-first.
- Supabase access is typed and app tables have RLS policies in the migration.
- Analytics counter writes use database RPCs so increments are atomic.
- `npm run typecheck` and `npm run build` pass.

## Data Principle

The app does not store full group conversations by default. It stores analytics aggregates, admin knowledge, products, purchases, access state, and risk patterns.

## AI Provider

The app supports Gemini and OpenAI behind a shared provider interface.

Gemini example:

```txt
AI_PROVIDER=gemini
GEMINI_API_KEY=...
GEMINI_EMBEDDING_MODEL=gemini-embedding-001
GEMINI_CHAT_MODEL=gemini-2.0-flash
```

OpenAI example:

```txt
AI_PROVIDER=openai
OPENAI_API_KEY=...
OPENAI_EMBEDDING_MODEL=text-embedding-3-small
OPENAI_CHAT_MODEL=gpt-4.1-mini
```

Knowledge embeddings are stored in `embedding vector(1536)`. The Gemini provider requests `outputDimensionality: 1536` to match the database schema.

Gemini File Search is also supported for uploaded admin/creator documents. Run both migrations, then upload one knowledge file as multipart form data:

```powershell
curl.exe -X POST "http://localhost:3000/api/communities/<community-id>/knowledge/files" `
  -H "Authorization: Bearer <ADMIN_API_KEY>" `
  -F "file=@C:\path\to\faq.pdf"
```

Supported MVP file types: PDF, plain text, Markdown, CSV, JSON, and DOCX. Uploaded files are sent directly to Gemini File Search; Supabase stores only store/document metadata.
