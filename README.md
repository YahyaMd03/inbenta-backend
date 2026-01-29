# Inbenta Backend Tech Assessment

Minimal production-like backend for the Inbenta assessment: tenants, knowledge articles, aliases, topics, and duplicate detection via an in-process event bus.

## Prerequisites

- Node.js 18+
- npm

## Install and run

```bash
npm install
cp .env.example .env
npx prisma generate
npx prisma migrate dev --name init
# or for quick local dev: npx prisma db push
npm run seed
npm run dev
```

Server listens on `http://localhost:3000` (or `PORT` from `.env`).

## API

Base URL: `http://localhost:3000`

### Tenants

| Method | Path | Description |
|--------|------|-------------|
| GET | /tenants | List all tenants |
| POST | /tenants | Create a tenant |

**POST /tenants** body:

```json
{
  "name": "Acme",
  "primaryLocale": "en-US"
}
```

### Articles

| Method | Path | Description |
|--------|------|-------------|
| GET | /articles | List articles (optional query: `title`, `tenantId`, `year`) |
| GET | /articles/:id | Get one article |
| POST | /articles | Create article (emits duplicate_article_warning if match) |
| PUT | /articles/:id | Atomic update of article, aliases, and topics |

**GET /articles** query params:

- `title` – filter by title or alias (case-insensitive)
- `tenantId` – filter by tenant
- `year` – filter by published year

Response: `{ "items": [ ArticleDTO, ... ] }`

**POST /articles** body:

```json
{
  "title": "How to reset your password",
  "body": "Go to Settings > Security...",
  "publishedYear": 2023,
  "tenantId": "<tenant-id>",
  "aliases": ["Password reset", "Forgot password"],
  "topicIds": ["<topic-id-1>", "<topic-id-2>"]
}
```

**PUT /articles/:id** – same body shape as POST (tenantId is immutable; omit or ignored). Replaces aliases and topic links atomically.

### Duplicates (bonus)

| Method | Path | Description |
|--------|------|-------------|
| GET | /duplicates | List potential duplicates (optional query: `tenantId`) |

Response: `{ "items": [ DuplicateRecordWithArticlesDTO, ... ] }`

## Sample curl commands

```bash
# Create tenant
curl -X POST http://localhost:3000/tenants -H "Content-Type: application/json" -d "{\"name\":\"Acme\",\"primaryLocale\":\"en-US\"}"

# Create article (use tenant id from previous response)
curl -X POST http://localhost:3000/articles -H "Content-Type: application/json" -d "{\"title\":\"Reset password\",\"body\":\"Steps here.\",\"publishedYear\":2022,\"tenantId\":\"<tenant-id>\",\"aliases\":[\"Password reset\"]}"

# List articles by tenant
curl "http://localhost:3000/articles?tenantId=<tenant-id>"

# List articles by title/alias
curl "http://localhost:3000/articles?title=Password%20reset"

# List articles by year
curl "http://localhost:3000/articles?year=2023"

# Update article (use article id from list or create)
curl -X PUT http://localhost:3000/articles/<article-id> -H "Content-Type: application/json" -d "{\"title\":\"Updated title\",\"body\":\"Updated body\",\"publishedYear\":2023,\"aliases\":[\"New alias\"],\"topicIds\":[]}"

# List duplicates for a tenant
curl "http://localhost:3000/duplicates?tenantId=<tenant-id>"
```

## Tests

```bash
npm test
```

Tests use Vitest and a separate SQLite DB (`prisma/test.db` by default, overridable via `DATABASE_URL`). Setup runs `prisma db push` before tests.

- **duplicate-flow.test.ts** – Creating a duplicate article (same tenant, matching title or alias) triggers a `DuplicateRecord` and sets the new article’s `needsReview` to true.
- **articles-list-filters.test.ts** – GET /articles filtering by title, alias, tenantId, and year.
- **articles-atomic-update.test.ts** – PUT /articles/:id atomically updates article, aliases, and topics; invalid topicId returns 400 and leaves data unchanged.

## Tradeoffs and future work

- **SQLite** – Used for local dev; single-file, no extra setup. For production, switch the Prisma datasource to Postgres (change `provider` and `url` in `prisma/schema.prisma`) for better concurrency and durability.
- **In-memory event bus** – Simple Node `EventEmitter`; emitter and consumer run in the same process. For scale, use a durable message broker (e.g. Kafka, RabbitMQ) and a separate consumer service for retries and audit.
- **Duplicate detection** – Exact match on normalized (trimmed, lowercased) title and alias. Future: fuzzy or semantic matching, grouping by normalized value for the duplicates endpoint.
- **Validation** – Zod on request bodies and query params; 400 for validation errors, 404 for missing resources, consistent `{ error, code? }` error shape.
