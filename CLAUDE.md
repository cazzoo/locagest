# LocaGest — Project Rules

## Subagent Model Rules

- **ALL subagents spawned MUST inherit the parent agent's model.** No automatic model selection or fallback chains.
- When the `category` parameter selects a model, that model must match the current session's model. If the category would select a different model, **do not delegate — execute directly.**
- If a subagent fails due to model unavailability, **do not retry on a different model.** Report the failure and execute the task directly.
- The only acceptable model for subagents is the same model powering the current session.

## Tech Stack

- **Runtime**: Node.js 26+ with TypeScript strict mode
- **Package manager**: pnpm (monorepo via npm workspaces)
- **Backend**: Hono on `tsx watch`, SQLite via `@libsql/client` + Drizzle ORM
- **Frontend**: React 19 + Vite 6 + DaisyUI v5 + TanStack Query 5 + React Router 7
- **LLM**: Vercel AI SDK v6 (`ai` package) with OpenAI / Anthropic / Mistral providers
- **PDF**: PDFKit for server-side PDF generation (inventories, reports)
- **Logging**: pino + pino-pretty (structured logging, no `console.log`)
- **Auth**: Custom session-based (bcryptjs, cookie sessions — Lucia was not used)
- **Linting**: Biome (`pnpm check` from repo root)
- **Build**: `pnpm build` from repo root (runs `tsc -b && vite build` in web)
- **Dev**: `pnpm dev` from repo root (server :3001 + web :5173)

## Monorepo Structure

```
locagest/
├── apps/server/          # Hono API server (routes/, services/, middleware/, lib/, jobs/)
├── apps/web/             # React SPA (routes/, components/, hooks/, lib/)
├── packages/db/          # Drizzle schema + migrations + client (schema.ts, client.ts, migrate.ts)
├── packages/shared/      # Zod schemas (15), TypeScript types, constants (6)
├── data/                 # Runtime data (gitignored): locagest.db, uploads/
├── PLAN.md               # Full implementation plan with phases 0-11
├── FEATURES.md           # Comprehensive feature documentation (MUST be kept up-to-date)
└── PROJECT_PLAN_FEATURE.md  # Feature roadmap (planned + implemented)
```

## API Contract

All endpoints return `{ ok: true, data: T }` or `{ ok: false, error: { code, message } }`.
Routes are versioned under `/api/v1/`.

## Constraints

- No `any`, no `!` assertions, no `console.log`, no `@ts-ignore` (enforced by Biome)
- No `as any`, no empty catch blocks, no type suppression
- All monetary values stored as cents (integer) internally — use `toCents()`/`fromCents()` from `server/src/lib/utils.ts`
- **ALWAYS express and discuss monetary values in Euros (€) in user-facing communication, explanations, and code comments.** Never mention cents/centimes when talking to the user. The internal cents representation is an implementation detail, not part of the vocabulary.
- All timestamps as Unix epoch milliseconds (integer)
- All IDs generated via `@paralleldrive/cuid2` (`generateId()` from `server/src/lib/utils.ts`)
- Zod validation on every endpoint via `@hono/zod-validator`
- Route → Service → DB pattern (routes call services, services call DB via Drizzle)
- French locale for all user-facing text (date-fns with `fr` locale)
- DaisyUI classes only — no custom CSS unless genuinely impossible with DaisyUI
- Forms use react-hook-form + zod resolver, never raw useState for form state
- Server state via TanStack Query, never cached in useState/useReducer

## TypeScript Configuration

- `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true`
- `noPropertyAccessFromIndexSignature: true` — use bracket notation for index signatures
- Web app has `allowImportingTsExtensions: true` + `noEmit: true`
- Biome ignores: `node_modules`, `dist`, `data`, `*.min.js`, `drizzle/`, `*.css`

## Feature Documentation Rule

**FEATURES.md MUST be updated whenever a feature is added, modified, or removed.**

When implementing a new feature:
1. Update `FEATURES.md` with a clear description of the feature, its user-facing behavior, and technical notes
2. Update `PROJECT_PLAN_FEATURE.md` to move the feature from "to add" to "implemented"
3. Update seed data (`apps/server/src/services/seed.ts`) to cover the new feature
4. Verify the feature appears correctly in the dev seed

FEATURES.md is the single source of truth for what the application does. It should be detailed enough that a new developer can understand the full feature set without reading code.

## E2E Testing

- /e2e tests should be updated for each features changes (new, update, removal)
- Tests should be written in a way that they can be run in parallel
- Tests should be idempotent and not rely on external state
- Tests should be fast and not require waiting for external services
- Consider feature implementation using BDD - Write all tests first, implement, run test and fix implementation until test passes 
- Prefer feature test using E2E framework rather than AI agent live test during implementation

## Seed Data

- Dev seed runs automatically on startup (non-production) after migration
- Idempotent — can be re-run safely
- Located at `apps/server/src/services/seed.ts` (~1600 lines)
- Covers all entity types with realistic French rental data
- When adding new or changing features, always review and update seed data to match

## Environment

See `.env.example` for all configuration. Key variables:
- `DATABASE_PATH` — SQLite file path (default: `./data/locagest.db`)
- `SESSION_SECRET`, `APP_SECRET` — Auth and encryption secrets
- `PORT` — Server port (default: 3001)
- `VITE_API_URL` — Backend URL for frontend (default: `http://localhost:3001`)
- LLM, SMTP, ntfy, Gotify settings can be configured via UI settings page
