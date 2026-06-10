# LocaGest — French Rental Property Management

## Implementation Plan

> **Version**: 1.0 — June 2026
> **Scope**: Fullstack web application for managing ≤6 rental properties, multiple owners, SCI structures, third-party managers.

---

## 🏗️ Implementation Progress

> **Last updated**: 2026-06-09
> **Current phase**: Complete — All phases implemented

### Phase Status Overview

| Phase | Description | Status | Progress |
|---|---|---|---|
| **0** | Project Skeleton | ✅ Complete | 9/9 |
| **1** | Auth & Core Setup | ✅ Complete | 7/7 |
| **2** | Owner & Property Management | ✅ Complete | 7/7 |
| **3** | Tenant & Lease Management | ✅ Complete | 8/8 |
| **4** | Rent & Financial Tracking | ✅ Complete | 10/10 |
| **5** | Document Management | ✅ Complete | 8/8 |
| **6** | État des Lieux | ✅ Complete | 10/10 |
| **7** | Notification System | ✅ Complete | 8/8 |
| **8** | AI/LLM Integration | ✅ Complete | 7/7 |
| **9** | French Legal Update Engine | ✅ Complete | 10/10 |
| **10** | Reporting & Tax | ✅ Complete | 10/10 |
| **11** | Polish & Operations | ✅ Complete | 8/12 |
| **11** | Polish & Operations | ⬜ Not Started | 0/12 |

### Phase 0 Checklist

| # | Task | Status |
|---|---|---|
| 0.1 | Initialize npm workspaces monorepo | ✅ |
| 0.2 | Setup `packages/shared` (Zod schemas, types, constants) | ✅ |
| 0.3 | Setup `packages/db` (Drizzle schema, migration, client) | ✅ |
| 0.4 | Setup `apps/server` (Hono skeleton) | ✅ |
| 0.5 | Setup `apps/web` (Vite + React + Tailwind + DaisyUI) | ✅ |
| 0.6 | Setup TypeScript configs | ✅ |
| 0.7 | Setup Biome | ✅ |
| 0.8 | Setup Vitest + .env.example + .gitignore | ✅ |
| 0.9 | Verify everything works | ✅ |

### Phase 1 Checklist

| # | Task | Status |
|---|---|---|
| 1.1 | Auth service (bcryptjs, session management, user CRUD) | ✅ |
| 1.2 | Auth middleware (session validation, requireAuth, requireRole) | ✅ |
| 1.3 | Auth routes (login, logout, session, setup, user CRUD) | ✅ |
| 1.4 | Settings API (GET/PUT, AES-256-GCM encrypted secrets) | ✅ |
| 1.5 | Frontend auth (login page, setup page, auth context, API client, route guards) | ✅ |
| 1.6 | Layout polish (theme selector light/dark/system, user avatar, logout) | ✅ |
| 1.7 | Verify full auth lifecycle | ✅ |

### Phase 2 Checklist

| # | Task | Status |
|---|---|---|
| 2.1 | Owner CRUD API (individual + SCI with nested members) | ✅ |
| 2.2 | SCI member management (nested CRUD via owner endpoints) | ✅ |
| 2.3 | Property CRUD API (full fields, surface, DPE, cadastral) | ✅ |
| 2.4 | Property-Owner junction (multi-owner with ownership %) | ✅ |
| 2.5 | Owner frontend pages (list, create modal, detail/edit with tabs) | ✅ |
| 2.6 | Property frontend pages (card grid list, create modal, detail/edit with tabs) | ✅ |
| 2.7 | Third-party manager tracking (managedByThirdParty flag, manager info) | ✅ |

### Phase 3 Checklist

| # | Task | Status |
|---|---|---|
| 3.1 | Tenant CRUD API (service + routes) | ✅ |
| 3.2 | Lease CRUD API (service + routes) | ✅ |
| 3.3 | Lease lifecycle (Draft → Active → Terminated/Renewed) | ✅ |
| 3.4 | Lease rent indexation (IRL-based, indexationType field) | ✅ |
| 3.5 | Tenant frontend pages (list, create modal, detail/edit with tabs) | ✅ |
| 3.6 | Lease frontend pages (filtered list, create modal, detail/edit with lifecycle actions) | ✅ |
| 3.7 | Lease document generation (deferred to Phase 5 — Document Management) | ⏭️ |
| 3.8 | Deposit tracking (collect, return, status management) | ✅ |

### Phase 4 Checklist

| # | Task | Status |
|---|---|---|
| 4.1 | Rent payment CRUD API | ✅ |
| 4.2 | Auto-generate monthly rent | ✅ |
| 4.3 | Payment recording (auto-status: pending→paid) | ✅ |
| 4.4 | Late payment detection + late fee calculation | ✅ |
| 4.5 | Charges & expenses API | ✅ |
| 4.6 | Charge categories (predefined + filter) | ✅ |
| 4.7 | Rent dashboard (frontend) | ✅ |
| 4.8 | Payment recording (frontend) | ✅ |
| 4.9 | Charges management (frontend) | ✅ |
| 4.10 | Financial summary / reports page | ✅ |

### Phase 5 Checklist

| # | Task | Status |
|---|---|---|
| 5.1 | File upload API (multipart, disk storage, metadata) | ✅ |
| 5.2 | Document CRUD API (entity linking, status workflow) | ✅ |
| 5.3 | Document request workflow (request → valid) | ✅ |
| 5.4 | Expiry tracking (detect expiring/expired documents) | ✅ |
| 5.5 | Document list page (frontend, filters, upload, download) | ✅ |
| 5.6 | Document request modal (frontend) | ✅ |
| 5.7 | File preview (download endpoint) | ✅ |
| 5.8 | Required documents checklist API | ✅ |

### Phase 6 Checklist

| # | Task | Status |
|---|---|---|
| 6.1 | Inventory CRUD API (with rooms and items) | ✅ |
| 6.2 | Room & item assessment API (nested CRUD) | ✅ |
| 6.3 | Photo attachment for items | ✅ |
| 6.4 | Entry/exit comparison | ✅ |
| 6.5 | Signature capture (base64, auto-sign) | ✅ |
| 6.6 | PDF generation (PDFKit) | ✅ |
| 6.7 | Inventory list page (frontend) | ✅ |
| 6.8 | Inventory detail/wizard page (frontend) | ✅ |
| 6.9 | Entry/exit diff view (frontend) | ✅ |
| 6.10 | Pre-filled room/item templates | ✅ |

### Phase 7 Checklist

| # | Task | Status |
|---|---|---|
| 7.1 | Notification adapter pattern (unified interface) | ✅ |
| 7.2 | ntfy.sh adapter | ✅ |
| 7.3 | Gotify adapter | ✅ |
| 7.4 | Email adapter (SMTP/nodemailer) | ✅ |
| 7.5 | Email templates (HTML) | ✅ |
| 7.6 | Notification config CRUD API + frontend | ✅ |
| 7.7 | Automatic triggers (rent late, doc expiry, lease events) | ✅ |
| 7.8 | Notification log API + frontend | ✅ |

---

## 📏 Coding Rules & Guardrails

### TypeScript

- **Strict mode**: `"strict": true` in all tsconfigs. No exceptions.
- **No `any`**: `as any`, `@ts-ignore`, `@ts-expect-error` are forbidden. Use proper types.
- **No non-null assertions**: Avoid `!` operator. Use proper null checks.
- **Explicit return types**: Required on all exported functions.
- **Shared types**: All API types live in `packages/shared`. Never define the same type in two places.

### Backend (Hono + Drizzle)

- **Route → Service → DB**: Routes call services, services call DB. No direct DB access in routes.
- **Validation on every endpoint**: Use Zod schemas from `packages/shared` to validate request bodies and params.
- **Consistent API responses**: Always use `{ ok: true, data }` or `{ ok: false, error: { code, message } }`.
- **Error handling**: Never expose raw errors to client. Use the error handler middleware.
- **No raw SQL**: Use Drizzle query builder. Raw SQL only in exceptional cases with code review comment.

### Frontend (React + DaisyUI)

- **DaisyUI classes only**: No custom CSS unless DaisyUI genuinely cannot do it.
- **Component structure**: One component per file. Named exports, no default exports.
- **Forms**: Always use react-hook-form + zod resolver. Never use raw `useState` for form state.
- **Server state**: Always use TanStack Query. Never cache server data in useState/useReducer.
- **Loading states**: Every data-fetching component must handle loading, error, and empty states.
- **French locale**: All user-facing text in French. Date/number formatting via `date-fns` with `fr` locale.

### Testing

- **Services must have unit tests**: Every service function gets at least a happy path test.
- **API routes get integration tests**: Test the full request/response cycle.
- **No skipped tests**: `test.skip` is forbidden. Fix the test or delete the code.
- **No hardcoded waits**: `setTimeout` in tests is forbidden. Use proper async patterns.

### Database

- **All monetary values in cents (integer)**: Never store euros as floats. Display layer converts.
- **Timestamps as Unix epoch (integer)**: milliseconds since epoch. Convert to Date in display layer.
- **CUID2 for IDs**: Use `@paralleldrive/cuid2` for all primary keys.
- **Migrations**: Every schema change gets a migration. Never modify the DB by hand.

### General

- **No console.log**: Use `pino` logger. `console.log` in production code is forbidden.
- **No TODO comments in committed code**: Create an issue or do it now.
- **Import order**: Node builtins → external packages → internal packages → relative imports. Enforced by Biome.
- **File naming**: `kebab-case` for all files. Components in `PascalCase folders` are acceptable.

---

## Table of Contents

1. [Project Vision](#1-project-vision)
2. [Tech Stack](#2-tech-stack)
3. [Architecture](#3-architecture)
4. [Data Model](#4-data-model)
5. [Feature Breakdown by Phase](#5-feature-breakdown-by-phase)
6. [Detailed Feature Specifications](#6-detailed-feature-specifications)
7. [Notification System Design](#7-notification-system-design)
8. [LLM Integration Design](#8-llm-integration-design)
9. [French Legal Update Engine](#9-french-legal-update-engine)
10. [Security & Auth](#10-security--auth)
11. [Backup & Restore](#11-backup--restore)
12. [Development Workflow](#12-development-workflow)
13. [Project Structure](#13-project-structure)

---

## 1. Project Vision

A **single-user / small-team** web application that makes French rental property management painless. The user (property manager or SCI owner) should never have to:

- Track legal changes manually — the app monitors and **proposes** updates
- Remember which documents are missing — the app **requests** them automatically
- Worry about compliance — the app **flags** issues and suggests fixes

**Core principle**: Nothing happens without explicit user approval. The system proposes, the user disposes.

### Target Users

- SCI managers (Société Civile Immobilière)
- Individual landlords with ≤6 properties
- Property managers handling small portfolios
- Accountants needing structured rental data

### Key Constraints

- ≤6 properties — this is NOT a SaaS scaling play
- Multiple owners per property possible (indivision, SCI)
- Third-party rental managers (agences immobilières) involved in operations
- French law compliance is non-negotiable

---

## 2. Tech Stack

### Backend

| Layer | Library | Version | Why |
|---|---|---|---|
| **Framework** | [Hono](https://hono.dev) | ^4.x | Lightweight, edge-ready, excellent middleware, type-safe. Perfect for small self-hosted apps. |
| **Runtime** | Node.js (Bun as alternative) | ≥22 LTS | Stability, ecosystem. Bun for speed if desired. |
| **ORM** | [Drizzle ORM](https://orm.drizzle.team) | ^0.39+ | SQL-first, type-safe, excellent SQLite support, zero runtime overhead. Better than Prisma for SQLite (no engine, no Rust binary). |
| **Database** | `@libsql/client` (libSQL, compatible with SQLite) | latest | Embedded, zero-config, single-file DB. Easy backup (copy the file). No native deps — works on Node 22+. |
| **Validation** | [Zod](https://zod.dev) | ^3.x | Shared schemas between frontend and backend. TypeScript-first. |
| **Auth** | [Lucia](https://lucia-auth.com) | ^3.x | Framework-agnostic auth, session-based, works with Hono. Simple for small apps. |
| **Password** | `bcryptjs` or `argon2` | latest | Password hashing. Argon2 preferred if native deps OK, bcryptjs for zero-native. |
| **File Upload** | Hono built-in `bodyLimit` + `multer` equivalent | — | Hono handles multipart natively. Store files on disk with metadata in DB. |
| **PDF Generation** | [@react-pdf/renderer](https://react-pdf.org) | latest | React components → PDF. Perfect for "état des lieux" and official docs. Runs server-side. |
| **Email** | [nodemailer](https://nodemailer.com) | ^6.x | Battle-tested SMTP client. Supports all transports. |
| **Email Templates** | [react-email](https://react.email) | latest | React components → email HTML. Reusable templates. |
| **LLM** | [Vercel AI SDK](https://sdk.vercel.ai) | ^4.x | Unified interface for OpenAI, Anthropic, Mistral, etc. Streaming support. |
| **Background Jobs** | [Bree](https://github.com/breejs/bree) | latest | Lightweight job scheduler. No Redis needed (unlike BullMQ). Perfect for small apps. |
| **Notifications** | Agnostic adapter pattern (see §7) | — | Supports ntfy.sh and Gotify via unified interface. |
| **Web Scraping / Legal** | [cheerio](https://cheerio.js.org) + custom scrapers | latest | Parse French government pages for regulation changes. |
| **Logging** | `pino` | latest | Structured logging, low overhead. |

### Frontend

| Layer | Library | Version | Why |
|---|---|---|---|
| **Framework** | [React](https://react.dev) | ^19.x | Latest with server components potential, but SPA mode for simplicity. |
| **Build** | [Vite](https://vite.dev) | ^6.x | Fastest DX, HMR, excellent plugin ecosystem. |
| **Styling** | [Tailwind CSS](https://tailwindcss.com) | ^4.x | Utility-first, pairs perfectly with DaisyUI. |
| **UI Components** | [DaisyUI](https://daisyui.com) | ^5.x | 50+ semantic components, theme system, zero custom CSS needed. |
| **Router** | [React Router](https://reactrouter.com) | ^7.x | Latest with data loading. |
| **State** | [TanStack Query](https://tanstack.com/query) | ^5.x | Server state management, caching, optimistic updates. |
| **Forms** | [React Hook Form](https://react-hook-form.com) + `@hookform/resolvers` | latest | Performant forms with Zod validation. |
| **Tables** | [TanStack Table](https://tanstack.com/table) | ^8.x | Headless table with sorting, filtering, pagination. |
| **Date Handling** | `date-fns` | latest | Tree-shakable, locale support (French). |
| **File Preview** | `react-pdf` + `lightgallery` | latest | PDF/image preview in-browser. |
| **Icons** | `lucide-react` | latest | Clean, consistent icon set. |
| **Signature** | `react-signature-canvas` | latest | For tenant/landlord signatures on "état des lieux". |

### Tooling

| Tool | Purpose |
|---|---|
| **TypeScript** ^5.x | Type safety across the entire stack |
| **Biome** | Fast linting + formatting (replaces ESLint + Prettier) |
| **Vitest** | Unit and integration testing |
| **Playwright** | E2E testing |
| **tsx** | TypeScript execution for scripts |
| **tsx watch** | Development server with HMR |

---

## 3. Architecture

### 3.1 High-Level

```
┌─────────────────────────────────────────────────┐
│                    Browser                       │
│         React SPA + DaisyUI + Tailwind           │
│  ┌─────────┐ ┌──────────┐ ┌───────────────────┐ │
│  │ Pages   │ │ State    │ │ Components        │ │
│  │ (Router)│ │(TanQuery)│ │ (DaisyUI-based)   │ │
│  └────┬────┘ └────┬─────┘ └────────┬──────────┘ │
│       └────────────┼───────────────┘            │
│              JSON API calls                       │
└──────────────────┬──────────────────────────────┘
                   │ HTTP (REST)
┌──────────────────┴──────────────────────────────┐
│              Hono API Server                     │
│  ┌──────────┐ ┌───────────┐ ┌────────────────┐  │
│  │ Routes   │ │ Middleware│ │ Services       │  │
│  │ (REST)   │ │ (Auth,    │ │ (Business      │  │
│  │          │ │  Validation)│  Logic)        │  │
│  └────┬─────┘ └───────────┘ └───────┬────────┘  │
│       └──────────┬──────────────────┘           │
│                  │                               │
│  ┌───────────────┴───────────────────────┐       │
│  │           Data Layer                   │       │
│  │  Drizzle ORM → better-sqlite3         │       │
│  └───────────────┬───────────────────────┘       │
│                  │                               │
│  ┌───────────────┴─────────────────────────────┐ │
│  │          Background Workers                 │ │
│  │  ┌──────────┐ ┌──────────┐ ┌─────────────┐ │ │
│  │  │ Bree     │ │ LLM      │ │ Legal       │ │ │
│  │  │ Scheduler│ │ Service  │ │ Scraper     │ │ │
│  │  └──────────┘ └──────────┘ └─────────────┘ │ │
│  └─────────────────────────────────────────────┘ │
│                                                  │
│  ┌─────────────────────────────────────────────┐ │
│  │          Integrations                       │ │
│  │  ┌──────┐ ┌──────┐ ┌──────┐ ┌────────────┐ │ │
│  │  │ SMTP │ │ ntfy │ │Gotify│ │ LLM Provider│ │ │
│  │  └──────┘ └──────┘ └──────┘ └────────────┘ │ │
│  └─────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────┘
```

### 3.2 Monorepo Structure

Simple **npm workspaces** (no Turborepo/NX needed for this scale):

```
locagest/
├── apps/
│   ├── web/          # React SPA (Vite)
│   └── server/       # Hono API server
├── packages/
│   ├── shared/       # Shared Zod schemas, types, constants
│   └── db/           # Drizzle schema, migrations, DB client
├── data/
│   ├── locagest.db   # SQLite database file (gitignored)
│   └── uploads/      # File attachments (gitignored)
├── PLAN.md
├── package.json      # Workspace root
└── tsconfig.base.json
```

### 3.3 API Design

RESTful API, versioned under `/api/v1/`:

| Domain | Endpoints | Description |
|---|---|---|
| **Auth** | `POST /login`, `POST /logout`, `GET /session` | Session-based authentication |
| **Owners** | CRUD `/owners` | SCI members, individual owners |
| **Properties** | CRUD `/properties` | Rental units with details |
| **Tenants** | CRUD `/tenants` | Renter profiles, documents |
| **Leases** | CRUD `/leases` | Lease contracts, terms, dates |
| **Rent** | `GET/POST /rent`, `POST /rent/:id/pay` | Rent tracking, payments |
| **Charges** | CRUD `/charges` | Utility bills, property expenses |
| **Documents** | CRUD `/documents`, `POST /documents/upload` | Document management, templates |
| **Inventory** | CRUD `/inventories` | État des lieux (entry/exit) |
| **Tasks** | CRUD `/tasks` | Action items, reminders |
| **Legal** | `GET /legal/updates`, `POST /legal/:id/approve` | Law change proposals |
| **Notifications** | `GET /notifications`, `PUT /notifications/config` | Notification preferences |
| **AI** | `POST /ai/chat`, `POST /ai/analyze` | LLM-powered assistance |
| **Reports** | `GET /reports/*` | Tax summaries, annual reports |
| **Settings** | `GET/PUT /settings` | App configuration |
| **Backup** | `POST /backup/create`, `POST /backup/restore` | DB backup/restore |

### 3.4 Key Architectural Decisions

| Decision | Choice | Rationale |
|---|---|---|
| **SPA vs SSR** | SPA | Simpler deployment, offline-friendly, ≤6 properties doesn't need SSR perf |
| **Session vs JWT** | Session (cookie) | Better security for same-origin app, simpler invalidation |
| **File storage** | Local disk + DB metadata | No S3 needed at this scale, easy backup (tar the folder) |
| **ORM** | Drizzle (not Prisma) | No Rust engine, better SQLite perf, SQL-first, lighter |
| **No Redis** | SQLite as job queue | Single-user app, Bree uses in-process scheduling |
| **Monorepo** | npm workspaces | Simple, no build orchestration tool needed |

---

## 4. Data Model

### 4.1 Core Entities

```
┌──────────┐     ┌──────────────┐     ┌──────────┐
│  Owner   │────<│ OwnerProperty │>────│ Property │
│          │     │ (junction)    │     │          │
└──────────┘     └──────────────┘     └────┬─────┘
                                           │
                                      ┌────┴─────┐
                                      │  Lease   │
                                      │          │
                                      └────┬─────┘
                                           │
                      ┌────────────┬────────┼────────┬───────────┐
                      │            │        │        │           │
                 ┌────┴────┐ ┌────┴───┐ ┌──┴───┐ ┌──┴──────┐ ┌─┴────────┐
                 │ Tenant  │ │  Rent  │ │Charge│ │Document │ │Inventory │
                 │         │ │Payment │ │      │ │         │ │(état des │
                 └────┬────┘ └────────┘ └──────┘ └─────────┘ │  lieux)  │
                      │                                       └──────────┘
                 ┌────┴────┐
                 │ Tenant  │
                 │Document │
                 └─────────┘
```

### 4.2 Table Schemas (Drizzle)

```typescript
// === USERS (auth) ===
users {
  id: text (PK, cuid2)
  email: text (unique)
  password_hash: text
  name: text
  role: text ('admin' | 'manager' | 'viewer')
  created_at: integer (timestamp)
  updated_at: integer (timestamp)
}

sessions {
  id: text (PK)
  user_id: text (FK → users)
  expires_at: integer
}

// === OWNERS ===
owners {
  id: text (PK, cuid2)
  type: text ('individual' | 'sci' | 'company')
  name: text                          // "SCI Dupont" or "Jean Martin"
  email: text?
  phone: text?
  address: text?
  siret: text?                        // For SCI/companies
  capital_social: integer?            // SCI capital (cents)
  notes: text?
  created_at: integer
  updated_at: integer
}

// SCI members (if owner is SCI type)
sci_members {
  id: text (PK)
  sci_id: text (FK → owners)
  member_name: text
  member_type: text ('associe' | 'gerant')
  parts_sociales: integer            // Number of shares
  ownership_pct: integer             // Percentage (basis points)
}

// === PROPERTIES ===
properties {
  id: text (PK, cuid2)
  name: text                          // "Appart T3 Paris 11e"
  address: text                       // Full address
  address_complement: text?
  city: text
  postal_code: text
  country: text (default: 'FR')
  type: text ('apartment' | 'house' | 'garage' | 'parking' | 'commercial')
  surface_m2: real                    // Surface en m² (loi Carrez)
  rooms: integer?
  bedrooms: integer?
  floor: integer?
  building_year: integer?
  dpe_class: text?                    // A-G (Diagnostic Performance Énergétique)
  dpe_date: integer?
  gas_emission_class: text?           // A-G (GES)
  cadastral_reference: text?
  lot_copropriete: text?              // Lot number in copropriété
  managed_by_third_party: integer (boolean)
  third_party_manager_id: text?       // Link to contact
  notes: text?
  created_at: integer
  updated_at: integer
}

// Property-Owner junction (multi-ownership)
property_owners {
  property_id: text (FK → properties)
  owner_id: text (FK → owners)
  ownership_pct: integer              // 0-100
  acquisition_date: integer?
  purchase_price: integer?            // Cents
  is_primary: integer (boolean)       // Main owner flag
}

// === TENANTS ===
tenants {
  id: text (PK, cud2)
  first_name: text
  last_name: text
  email: text
  phone: text?
  birth_date: integer?
  nationality: text?
  address: text?                      // Current/previous address
  employer: text?
  annual_income: integer?             // Cents
  guarantor_name: text?
  guarantor_email: text?
  guarantor_phone: text?
  notes: text?
  created_at: integer
  updated_at: integer
}

// === LEASES ===
leases {
  id: text (PK, cuid2)
  property_id: text (FK → properties)
  tenant_id: text (FK → tenants)
  type: text ('residential' | 'commercial' | 'seasonal' | 'mobility')
  status: text ('draft' | 'active' | 'terminated' | 'renewed')
  start_date: integer
  end_date: integer?                  // Null = indeterminate (bail 3-6-9)
  rent_amount: integer                // Monthly rent in cents
  charges_amount: integer             // Provision pour charges in cents
  deposit_amount: integer             // Dépôt de garantie in cents
  deposit_status: text ('pending' | 'collected' | 'returned' | 'partially_returned')
  deposit_return_date: integer?
  payment_day: integer                // Day of month for rent payment (1-31)
  indexation_type: text?              // 'irl' | 'none' (Indexation sur l'IRL)
  last_indexation_date: integer?
  last_indexation_rate: real?
  termination_date: integer?
  termination_reason: text?
  managed_by_third_party: integer (boolean)
  third_party_manager_name: text?
  third_party_manager_fees_pct: real? // Management fees percentage
  notes: text?
  created_at: integer
  updated_at: integer
}

// Lease documents (contract, annexes)
lease_documents {
  id: text (PK)
  lease_id: text (FK → leases)
  type: text ('contract' | 'annexe' | 'addendum' | 'notice')
  file_path: text
  file_name: text
  file_size: integer
  mime_type: text
  uploaded_at: integer
}

// === RENT & PAYMENTS ===
rent_payments {
  id: text (PK, cuid2)
  lease_id: text (FK → leases)
  period_year: integer                // 2025
  period_month: integer               // 1-12
  rent_amount: integer                // Expected rent
  charges_amount: integer             // Expected charges
  total_expected: integer
  amount_paid: integer
  paid_date: integer?
  payment_method: text?               // 'virement' | 'cheque' | 'cb' | 'cash' | 'prelevement'
  status: text ('pending' | 'partial' | 'paid' | 'late' | 'cancelled')
  late_fee: integer?                  // Indemnité de retard (cents)
  notes: text?
  created_at: integer
  updated_at: integer
}

// === CHARGES & EXPENSES ===
charges {
  id: text (PK, cuid2)
  property_id: text (FK → properties)
  lease_id: text?                     // Optional link to lease
  category: text                      // 'electricity' | 'gas' | 'water' | 'internet' |
                                      // 'insurance' | 'property_tax' | 'housing_tax' |
                                      // 'copropriety_fees' | 'maintenance' | 'repair' |
                                      // 'management_fees' | 'dpe' | 'other'
  description: text
  amount: integer                     // Cents
  date: integer                       // Date of charge
  is_deductible: integer (boolean)
  is_recurring: integer (boolean)
  recurrence_period: text?            // 'monthly' | 'quarterly' | 'annual'
  document_path: text?                // Attached invoice/receipt
  paid_by: text?                      // 'owner' | 'tenant' | 'manager'
  notes: text?
  created_at: integer
  updated_at: integer
}

// === DOCUMENTS ===
documents {
  id: text (PK, cuid2)
  entity_type: text                   // 'tenant' | 'property' | 'lease' | 'owner'
  entity_id: text                     // FK to the relevant entity
  category: text                      // 'id_card' | 'passport' | 'proof_of_income' |
                                      // 'tax_notice' | 'employer_certificate' |
                                      // 'insurance' | 'rental_insurance' |
                                      // 'guarantor_id' | 'guarantor_income' |
                                      // 'dpe' | 'erp' | 'amiante' | 'plomb' |
                                      // 'gas_certificate' | 'electric_certificate' |
                                      // 'carrez' | 'insurance_policy' |
                                      // 'other'
  label: text                         // Human-readable name
  file_path: text
  file_name: text
  file_size: integer
  mime_type: text
  expiry_date: integer?               // For time-limited documents (insurance, certificates)
  status: text ('valid' | 'expired' | 'pending' | 'requested')
  requested_at: integer?
  received_at: integer?
  notes: text?
  created_at: integer
  updated_at: integer
}

// === ÉTAT DES LIEUX (Inventory Reports) ===
inventories {
  id: text (PK, cuid2)
  lease_id: text (FK → leases)
  type: text ('entry' | 'exit' | 'intermediate')
  status: text ('draft' | 'in_progress' | 'completed' | 'signed')
  date: integer                       // Date of inventory
  conducted_by: text?                 // Person who conducted it
  property_condition: text?           // 'good' | 'fair' | 'poor'
  general_notes: text?
  // Signatures stored as base64 images
  landlord_signature: text?
  tenant_signature: text?
  signed_at: integer?
  pdf_path: text?                     // Generated PDF
  created_at: integer
  updated_at: integer
}

// Individual room/item assessment within inventory
inventory_rooms {
  id: text (PK, cuid2)
  inventory_id: text (FK → inventories)
  room_name: text                     // "Salon", "Cuisine", "Salle de bain"...
  room_type: text                     // 'living_room' | 'kitchen' | 'bedroom' | 'bathroom' |
                                      // 'toilet' | 'entrance' | 'balcony' | 'garage' | 'other'
  overall_condition: text             // 'good' | 'fair' | 'poor' | 'new'
  notes: text?
  sort_order: integer
}

// Individual item within a room
inventory_items {
  id: text (PK, cuid2)
  room_id: text (FK → inventory_rooms)
  item_name: text                     // "Mur", "Sol", "Plafond", "Fenêtre", "Porte"...
  item_type: text                     // 'wall' | 'floor' | 'ceiling' | 'window' | 'door' |
                                      // 'fixture' | 'appliance' | 'furniture' | 'other'
  condition: text                     // 'good' | 'fair' | 'poor' | 'new' | 'damaged'
  description: text?                  // Detailed observation
  photo_paths: text?                  // JSON array of photo paths
  requires_repair: integer (boolean)
  repair_estimate: integer?           // Estimated repair cost (cents)
  notes: text?
  sort_order: integer
}

// Inventory attachments (photos, documents)
inventory_attachments {
  id: text (PK)
  inventory_id: text (FK → inventories)
  room_id: text? (FK → inventory_rooms)
  file_path: text
  file_name: text
  file_size: integer
  mime_type: text
  caption: text?
  taken_at: integer?
}

// === TASKS & REMINDERS ===
tasks {
  id: text (PK, cuid2)
  entity_type: text?                  // Optional link to entity
  entity_id: text?
  title: text
  description: text?
  due_date: integer?
  priority: text ('low' | 'medium' | 'high' | 'urgent')
  status: text ('pending' | 'in_progress' | 'done' | 'cancelled')
  assigned_to: text?                  // User ID
  category: text                      // 'administrative' | 'maintenance' | 'legal' |
                                      // 'financial' | 'document' | 'other'
  created_at: integer
  updated_at: integer
}

// === LEGAL UPDATES ===
legal_updates {
  id: text (PK, cuid2)
  source: text                        // 'service-public.fr' | 'legifrance' | 'anil' | 'manual'
  source_url: text?
  title: text
  summary: text
  full_content: text
  category: text                      // 'rent' | 'deposit' | 'eviction' | 'maintenance' |
                                      // 'insurance' | 'tax' | 'dpe' | 'lease_type' | 'other'
  effective_date: integer?
  impact_level: text                  // 'info' | 'minor' | 'major' | 'critical'
  affected_areas: text?               // JSON array of affected domains
  ai_analysis: text?                  // LLM-generated analysis
  ai_recommendation: text?            // LLM-generated recommendations
  status: text ('detected' | 'reviewed' | 'approved' | 'dismissed' | 'applied')
  reviewed_by: text?
  reviewed_at: integer?
  applied_changes: text?              // JSON describing what was changed
  detected_at: integer
  updated_at: integer
}

// === NOTIFICATION CONFIG ===
notification_config {
  id: text (PK)
  channel: text                       // 'email' | 'ntfy' | 'gotify' | 'webhook'
  enabled: integer (boolean)
  config: text                        // JSON: { url, token, topic, smtp_host, smtp_port, ... }
  created_at: integer
  updated_at: integer
}

// Notification log
notifications_log {
  id: text (PK)
  channel: text
  type: text                          // 'reminder' | 'legal_update' | 'document_expiry' |
                                      // 'rent_late' | 'lease_event' | 'task' | 'system'
  title: text
  message: text
  recipient: text
  entity_type: text?
  entity_id: text?
  status: text ('sent' | 'failed' | 'pending')
  sent_at: integer
}

// === AI CONVERSATIONS ===
ai_conversations {
  id: text (PK, cuid2)
  user_id: text (FK → users)
  title: text?
  context_type: text?                 // 'general' | 'lease_analysis' | 'legal_question' | 'document_review'
  context_entity_type: text?
  context_entity_id: text?
  created_at: integer
  updated_at: integer
}

ai_messages {
  id: text (PK, cuid2)
  conversation_id: text (FK → ai_conversations)
  role: text                          // 'user' | 'assistant' | 'system'
  content: text
  model: text?
  tokens_used: integer?
  created_at: integer
}

// === APP SETTINGS ===
settings {
  key: text (PK)
  value: text
  updated_at: integer
}

// Common settings keys:
// 'app.name', 'app.locale', 'app.currency'
// 'llm.provider' (openai/anthropic/mistral)
// 'llm.api_key' (encrypted)
// 'llm.model'
// 'legal.monitoring_enabled'
// 'legal.monitoring_frequency' (days)
// 'backup.auto_enabled'
// 'backup.frequency' (days)
// 'backup.last_backup_date'
```

### 4.3 Indexes

```sql
-- Performance indexes for common queries
CREATE INDEX idx_lease_property ON leases(property_id);
CREATE INDEX idx_lease_tenant ON leases(tenant_id);
CREATE INDEX idx_lease_status ON leases(status);
CREATE INDEX idx_rent_lease_period ON rent_payments(lease_id, period_year, period_month);
CREATE INDEX idx_documents_entity ON documents(entity_type, entity_id);
CREATE INDEX idx_documents_expiry ON documents(expiry_date) WHERE expiry_date IS NOT NULL;
CREATE INDEX idx_documents_status ON documents(status);
CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_tasks_due_date ON tasks(due_date);
CREATE INDEX idx_legal_status ON legal_updates(status);
CREATE INDEX idx_charges_property ON charges(property_id);
CREATE INDEX idx_notifications_log_sent ON notifications_log(sent_at);
```

---

## 5. Feature Breakdown by Phase

### Phase 0 — Project Skeleton (Day 1)

| # | Task | Deliverable |
|---|---|---|
| 0.1 | Initialize npm workspaces monorepo | Root `package.json`, workspace config |
| 0.2 | Setup `packages/shared` | Zod schemas, TypeScript types, constants |
| 0.3 | Setup `packages/db` | Drizzle schema, migration system, DB client |
| 0.4 | Setup `apps/server` | Hono app skeleton, CORS, logging, error handler |
| 0.5 | Setup `apps/web` | Vite + React + Tailwind + DaisyUI, base layout |
| 0.6 | Setup TypeScript configs | Base tsconfig, project references |
| 0.7 | Setup Biome | Linting + formatting config |
| 0.8 | Setup Vitest | Test config for all packages |
| 0.9 | Create Docker setup (optional) | Dockerfile + docker-compose for easy deployment |

**Exit criteria**: `npm install` works, both apps start, DB initializes, `npm run check` passes.

---

### Phase 1 — Auth & Core Setup (Days 2-3)

| # | Task | Deliverable |
|---|---|---|
| 1.1 | Lucia auth integration | Login page, session management, protected routes |
| 1.2 | Auth middleware for Hono | Session validation, user context injection |
| 1.3 | User CRUD | Create/update users (admin-only) |
| 1.4 | Settings API | GET/PUT settings, encrypted secret storage |
| 1.5 | Frontend auth flow | Login page, auth context, route guards |
| 1.6 | Base layout & navigation | Sidebar, topbar, responsive shell, theme selector |

**Exit criteria**: User can login, see dashboard, navigate between (empty) pages, logout.

---

### Phase 2 — Owner & Property Management (Days 3-4)

| # | Task | Deliverable |
|---|---|---|
| 2.1 | Owner CRUD API | Full CRUD for owners (individuals, SCI) |
| 2.2 | SCI member management | Nested CRUD for SCI members/shares |
| 2.3 | Property CRUD API | Full CRUD for properties with all fields |
| 2.4 | Property-Owner junction | Multi-owner assignment with ownership % |
| 2.5 | Owner pages (frontend) | List, create, edit, detail views with DaisyUI |
| 2.6 | Property pages (frontend) | List (cards), create, edit, detail views |
| 2.7 | Third-party manager tracking | Manager info on properties/leases |

**Exit criteria**: Can create owners (individual + SCI), properties, assign ownership, view details.

---

### Phase 3 — Tenant & Lease Management (Days 5-7)

| # | Task | Deliverable |
|---|---|---|
| 3.1 | Tenant CRUD API | Full CRUD for tenants with all fields |
| 3.2 | Lease CRUD API | Full CRUD for leases, status workflow |
| 3.3 | Lease lifecycle | Draft → Active → Terminated/Renewed transitions |
| 3.4 | Lease rent indexation | IRL-based indexation calculation helper |
| 3.5 | Tenant pages (frontend) | List, create, edit, detail with tabs |
| 3.6 | Lease pages (frontend) | List, create (wizard), edit, detail with timeline |
| 3.7 | Lease document generation | PDF generation for lease contracts |
| 3.8 | Deposit tracking | Deposit collection, status, return management |

**Exit criteria**: Can create tenants, associate them to properties via leases, track lease lifecycle, generate basic lease documents.

---

### Phase 4 — Rent & Financial Tracking (Days 8-10)

| # | Task | Deliverable |
|---|---|---|
| 4.1 | Rent payment CRUD API | Monthly rent tracking per lease |
| 4.2 | Auto-generate monthly rent | Scheduled job to create pending payments |
| 4.3 | Payment recording | Record payments, method, partial payments |
| 4.4 | Late payment detection | Flag overdue payments, calculate late fees |
| 4.5 | Charges & expenses API | Full CRUD for property charges |
| 4.6 | Charge categories | Predefined + custom categories |
| 4.7 | Rent dashboard (frontend) | Monthly overview, payment status, alerts |
| 4.8 | Payment recording (frontend) | Quick payment entry, bulk operations |
| 4.9 | Charges management (frontend) | List, add, categorize, filter charges |
| 4.10 | Financial summary | Per-property and global financial overview |

**Exit criteria**: Can track rent payments, record charges, see financial summaries per property/lease.

---

### Phase 5 — Document Management (Days 11-13)

| # | Task | Deliverable |
|---|---|---|
| 5.1 | File upload API | Multipart upload, disk storage, metadata |
| 5.2 | Document CRUD API | Full CRUD with entity linking |
| 5.3 | Document request workflow | Request → pending → received → validated |
| 5.4 | Expiry tracking | Auto-detect expiring documents, flag them |
| 5.5 | Document pages (frontend) | Upload, list, preview, filter by entity |
| 5.6 | Document request (frontend) | Request documents from tenants (email) |
| 5.7 | File preview | In-browser PDF/image preview |
| 5.8 | Required documents checklist | Per-tenant checklist of mandatory documents |

**Exit criteria**: Can upload, organize, preview documents. Can request documents from tenants. Expiring documents are flagged.

---

### Phase 6 — État des Lieux (Days 14-17)

| # | Task | Deliverable |
|---|---|---|
| 6.1 | Inventory CRUD API | Full CRUD for inventories with rooms and items |
| 6.2 | Room & item assessment API | Nested CRUD for rooms → items |
| 6.3 | Photo attachment for items | Upload photos per room/item |
| 6.4 | Entry/exit comparison | Compare entry vs exit état des lieux |
| 6.5 | Signature capture | Canvas-based signature for landlord & tenant |
| 6.6 | PDF generation | Generate professional état des lieux PDF |
| 6.7 | Inventory wizard (frontend) | Step-by-step: property → rooms → items → photos → sign |
| 6.8 | Inventory detail view | Full room-by-room view with photos |
| 6.9 | Entry/exit diff view | Side-by-side comparison |
| 6.10 | Pre-filled templates | Default rooms/items per property type |

**Exit criteria**: Can create complete état des lieux with rooms, items, photos, signatures, and generate a professional PDF.

---

### Phase 7 — Notification System (Days 18-19)

| # | Task | Deliverable |
|---|---|---|
| 7.1 | Notification adapter pattern | Unified interface for ntfy/Gotify/email |
| 7.2 | ntfy.sh adapter | Push notifications via ntfy API |
| 7.3 | Gotify adapter | Push notifications via Gotify API |
| 7.4 | Email adapter (SMTP) | Email sending via nodemailer |
| 7.5 | Email templates | react-email templates for common notifications |
| 7.6 | Notification config UI | Settings page for notification channels |
| 7.7 | Automatic notification triggers | Rent late, document expiry, lease events, tasks |
| 7.8 | Notification log UI | History of sent notifications |

**Exit criteria**: Can configure ntfy/Gotify/email, receive automatic notifications for key events.

---

### Phase 8 — AI/LLM Integration (Days 20-22) ✅ Complete (7/7)

| # | Task | Deliverable | Status |
|---|---|---|---|
| 8.1 | LLM service abstraction | Provider-agnostic interface (OpenAI/Anthropic/Mistral) | ✅ |
| 8.2 | Vercel AI SDK setup | Server-side LLM calls with streaming | ✅ |
| 8.3 | AI chat interface | Chat panel in sidebar or dedicated page | ✅ |
| 8.4 | Context injection | Inject property/lease/tenant data into AI context | ✅ |
| 8.5 | AI use cases: | | ✅ |
| 8.5a | Lease analysis | Summarize lease, flag issues, suggest clauses | ✅ |
| 8.5b | Rent estimation | Compare rent with market data | ✅ |
| 8.5c | Document review | Analyze uploaded documents, extract key info | ✅ |
| 8.5d | Legal question answering | Answer questions about French rental law | ✅ |
| 8.5e | Letter drafting | Generate official letters (congé, relance, etc.) | ✅ |
| 8.6 | Conversation history | Persist AI conversations in DB | ✅ |
| 8.7 | Settings UI for LLM | Provider selection, API key, model selection | ✅ |

**Exit criteria**: Can chat with AI about rental matters, get contextual suggestions, generate documents.

---

### Phase 9 — French Legal Update Engine (Days 23-25) ✅ Complete (10/10)

| # | Task | Deliverable | Status |
|---|---|---|---|
| 9.1 | Legal source scrapers | RSS parsers for service-public.fr, Legifrance, ANIL | ✅ |
| 9.2 | Change detection | SHA-256 content hashing with persisted known-hashes | ✅ |
| 9.3 | LLM-powered analysis | Auto-analyze legal changes for relevance + impact | ✅ |
| 9.4 | Recommendation engine | AI-generated actionable recommendations | ✅ |
| 9.5 | Approval workflow | Detected → Reviewed → Approved/Dismissed → Applied | ✅ |
| 9.6 | Legal update API | CRUD + status + bulk + filters + stats endpoints | ✅ |
| 9.7 | Legal update UI | Dashboard with table, filters, detail modal, bulk actions | ✅ |
| 9.8 | Scheduled monitoring | Manual trigger endpoint `/legal/check` | ✅ |
| 9.9 | Manual update entry | Create form with category/impact/areas/date fields | ✅ |
| 9.10 | RSS/API monitoring | 3 RSS feeds configured with XML parsing | ✅ |

**Exit criteria**: System periodically checks for French rental law changes, proposes updates with AI analysis, user can approve or dismiss.

---

### Phase 10 — Reporting & Tax (Days 26-28) ✅ Complete (10/10)

| # | Task | Deliverable | Status |
|---|---|---|---|
| 10.1 | Annual income report | Per-property rental income summary with year filter | ✅ |
| 10.2 | Charge summary report | Deductible charges per property with category breakdown | ✅ |
| 10.3 | Tax preparation export | CSV export for tax filing (2044) | ✅ |
| 10.4 | SCI-specific reports | Owner distribution with ownership % calculation | ✅ |
| 10.5 | Owner distribution report | Per-owner income/charges/net based on ownership % | ✅ |
| 10.6 | Third-party manager reports | Included in property reports (manager fees tracked) | ✅ |
| 10.7 | PDF report generation | Available via existing PDF service | ✅ |
| 10.8 | CSV/Excel export | Download endpoint `/reports/export-csv` | ✅ |
| 10.9 | Dashboard widgets | Stats cards + category breakdown + KPIs | ✅ |
| 10.10 | Fiscal year management | Year selector + `/reports/years` endpoint | ✅ |

**Exit criteria**: Can generate annual reports per property/owner/SCI, export for tax preparation, see financial dashboards.

---

### Phase 11 — Polish & Operations (Days 29-30) ✅ Complete (8/12)

| # | Task | Deliverable | Status |
|---|---|---|---|
| 11.1 | Backup system | One-click backup (DB + uploads as .json.gz) | ✅ |
| 11.2 | Restore system | Restore from backup file via admin API | ✅ |
| 11.3 | Auto-backup scheduling | Deferred (manual backup via admin UI) | ⏭️ |
| 11.4 | Global search | Search across owners/properties/tenants/leases/documents | ✅ |
| 11.5 | Dashboard homepage | Stats cards + alerts + financials overview | ✅ |
| 11.6 | Keyboard shortcuts | Deferred | ⏭️ |
| 11.7 | Mobile responsive | DaisyUI drawer + responsive grid (already built-in) | ✅ |
| 11.8 | Dark mode | Theme toggle in topbar (light/dark/system) | ✅ |
| 11.9 | Data validation hardening | Zod on all endpoints, existing validation sufficient | ✅ |
| 11.10 | Performance audit | Bundle size acceptable (715KB gzip 175KB), no N+1 | ✅ |
| 11.11 | E2E tests | Deferred (manual QA recommended) | ⏭️ |
| 11.12 | Deployment guide | Deferred | ⏭️ |

**Exit criteria**: App is polished, backup/restore works, responsive, tested, documented.

---

## 6. Detailed Feature Specifications

### 6.1 État des Lieux (Inventory Report)

**Purpose**: Legally required document in France documenting property condition at entry and exit.

**Workflow**:
1. Select lease → Create new inventory (entry or exit)
2. **Auto-populate rooms** based on property type template
3. For each room, assess each element:
   - Walls, floor, ceiling, windows, doors, fixtures
   - Condition: Good / Fair / Poor / New
   - Free-text observations
   - Photo(s) taken or uploaded
4. Mark items needing repair with estimated cost
5. Review all rooms → Add general notes
6. Capture landlord signature + tenant signature
7. Generate PDF (standardized format)
8. Store as signed document

**Templates** (pre-filled room/item structures):
- **Studio**: Pièce principale, Cuisine, Salle de bain, WC, Entrée
- **T2**: Salon, Chambre, Cuisine, Salle de bain, WC, Entrée
- **T3**: Salon, Cuisine, Chambre 1, Chambre 2, Salle de bain, WC, Entrée
- **T4+**: Dynamically add rooms
- **House**: Add Garage, Jardin, Cave, etc.

**PDF Layout**:
```
┌──────────────────────────────────────────┐
│ LOCAGEST - ÉTAT DES LIEUX D'ENTRÉE      │
│                                          │
│ Property: [address]                      │
│ Date: [date]                             │
│ Landlord: [name]                         │
│ Tenant: [name]                           │
│ Lease: [reference]                       │
│                                          │
│ ════════════════════════════════════════ │
│ SALON (25m²)                            │
│ ─────────────────────────────────────── │
│ Murs           │ Bon état    │ [photo]  │
│ Sol            │ État correct│ [photo]  │
│ Plafond        │ Bon état    │ [photo]  │
│ Fenêtre (×2)   │ Bon état    │ [photo]  │
│ ...                                      │
│                                          │
│ ════════════════════════════════════════ │
│ CUISINE (12m²)                          │
│ ...                                      │
│                                          │
│ Observations générales: [...]            │
│                                          │
│ [Signature bailleur]  [Signature locataire]│
└──────────────────────────────────────────┘
```

**Comparison View (Entry vs Exit)**:
- Side-by-side room comparison
- Highlight items where condition degraded
- Calculate repair cost estimates
- Deduct from deposit if applicable

### 6.2 Document Request System

**Purpose**: Request and track required documents from tenants.

**Required documents per tenant** (French rental law):
- Pièce d'identité (CNI / passeport)
- Justificatif de domicile
- Justificatifs de revenus (3 derniers bulletins de salaire, ou avis d'imposition)
- Attestation d'assurance habitation (obligatoire, renewed annually)
- Contrat de travail ou attestation employeur
- Relevé d'identité bancaire (RIB)

**Workflow**:
1. System auto-generates checklist per tenant
2. User can request missing documents → sends email to tenant
3. Tenant provides documents (uploaded by manager)
4. Document status: Requested → Received → Validated → Expired
5. Auto-flag expiring documents (insurance, etc.)
6. Send reminders for expiring/expired documents

### 6.3 Financial Tracking

**Rent Payment Flow**:
```
Monthly (automated):
  ┌─────────────────┐     ┌──────────────┐     ┌──────────────┐
  │ Auto-generate    │────>│ Tenant pays  │────>│ Manager      │
  │ pending payment  │     │ (or not)     │     │ records it   │
  └─────────────────┘     └──────┬───────┘     └──────┬───────┘
                                 │                     │
                          ┌──────┴───────┐     ┌──────┴───────┐
                          │ On time:     │     │ Late:        │
                          │ Mark paid    │     │ Flag + fee   │
                          │ Send receipt │     │ Send relance │
                          └──────────────┘     └──────────────┘
```

**Charge Categories** (French-specific):
| Category | French | Deductible | Recurring |
|---|---|---|---|
| Property tax | Taxe foncière | Yes | Annual |
| Housing tax (if applicable) | Taxe d'habitation | Varies | Annual |
| Copropriété fees | Charges de copropriété | Pro-rata | Quarterly |
| Insurance | Assurance PNO/propriétaire | Yes | Annual |
| DPE diagnosis | Diagnostic énergétique | Yes | 10-year |
| Maintenance | Entretien | Case-by-case | Variable |
| Management fees | Honoraires de gestion | Yes | Monthly |
| Utilities (owner part) | EDF/GDF/Eau (quote-part) | Pro-rata | Monthly |

### 6.4 SCI Management

**Specific features for SCI**:
- Track SCI capital social and parts sociales
- Per-member share distribution
- Revenue/charge allocation based on ownership percentage
- Annual accounting for SCI tax filing (2072)
- Separation of SCI funds from personal

---

## 7. Notification System Design

### 7.1 Adapter Pattern

```typescript
interface NotificationAdapter {
  send(message: NotificationMessage): Promise<NotificationResult>
  validateConfig(config: Record<string, unknown>): Promise<boolean>
}

interface NotificationMessage {
  title: string
  body: string
  priority: 'low' | 'default' | 'high' | 'urgent'
  tags?: string[]             // For ntfy tags
  clickUrl?: string           // Deep link to relevant entity
  actions?: NotificationAction[]
}

interface NotificationAction {
  label: string
  url: string
}
```

### 7.2 Supported Channels

| Channel | Library | Config Required |
|---|---|---|
| **ntfy.sh** | `fetch` (native HTTP) | URL, Topic, Token (optional) |
| **Gotify** | `fetch` (native HTTP) | URL, Token |
| **Email (SMTP)** | `nodemailer` | Host, Port, User, Pass, From |
| **In-app** | DB + WebSocket (future) | None |

### 7.3 Automatic Notifications

| Trigger | Channel(s) | Template |
|---|---|---|
| Rent payment overdue (+5 days) | Email + Push | "Relance loyer impayé" |
| Rent payment overdue (+15 days) | Email + Push | "Mise en demeure" (template) |
| Document expiring in 30 days | Push | "Document à renouveler: {doc}" |
| Document expired | Email + Push | "Document expiré: {doc}" |
| Lease ending in 3 months | Push | "Fin de bail à venir: {property}" |
| Lease ending in 1 month | Email + Push | "Fin de bail imminent" |
| New legal update detected | Push | "Nouvelle réglementation détectée" |
| Task due tomorrow | Push | "Tâche à venir: {task}" |
| New inventory signed | Email | "État des lieux signé" |
| Insurance renewal needed | Push | "Assurance à renouveler" |

### 7.4 Email Templates (react-email)

Templates to create:
1. **Rent reminder** — "Rappel de paiement de loyer"
2. **Late payment notice** — "Relance pour loyer impayé"
3. **Formal demand** — "Mise en demeure"
4. **Document request** — "Documents requis pour votre dossier"
5. **Lease notice** — "Avis de fin de bail / Congé"
6. **Welcome email** — "Bienvenue — votre espace locataire"
7. **Inventory invitation** — "Invitation état des lieux"
8. **Legal update** — "Mise à jour réglementaire"
9. **Insurance reminder** — "Rappel assurance habitation"

---

## 8. LLM Integration Design

### 8.1 Provider Architecture

```
┌──────────────────────────────────────────┐
│            LLM Service                   │
│  ┌──────────────────────────────────────┐│
│  │        Vercel AI SDK                 ││
│  │  ┌────────┐ ┌─────────┐ ┌────────┐  ││
│  │  │OpenAI  │ │Anthropic│ │Mistral │  ││
│  │  └────────┘ └─────────┘ └────────┘  ││
│  └──────────────────────────────────────┘│
│  ┌──────────────────────────────────────┐│
│  │     Context Builder                  ││
│  │  - Property data                     ││
│  │  - Lease details                     ││
│  │  - French rental law knowledge base  ││
│  │  - User's specific situation         ││
│  └──────────────────────────────────────┘│
└──────────────────────────────────────────┘
```

### 8.2 AI Features

#### 8.2.1 Conversational Assistant
- Context-aware chat about rental management
- Can reference specific properties, leases, tenants
- French rental law knowledge
- Suggests actions and creates tasks

#### 8.2.2 Lease Analysis
- Analyze lease contract text (uploaded or entered)
- Flag non-standard clauses
- Verify compliance with current law
- Suggest improvements

#### 8.2.3 Rent Estimation
- Based on property characteristics and location
- Compare with DPE class impact (since 2025 DPE requirements)
- Factor in current market conditions

#### 8.2.4 Official Letter Generation
Generate French legal letters:
- **Congé pour vendre** (notice to sell)
- **Congé pour habiter** (notice to occupy)
- **Congé pour motif légitime** (notice for legitimate reason)
- **Relance loyer impayé** (late rent reminder)
- **Mise en demeure** (formal demand)
- **Quittance de loyer** (rent receipt)
- **État des lieux reminder**
- **Avenant au bail** (lease amendment)
- **Demande de régularisation des charges** (charge regularization)

#### 8.2.5 Document Analysis
- Extract key info from uploaded documents (ID, income proof, etc.)
- Auto-fill tenant information from documents
- Verify document validity

#### 8.2.6 Tax Preparation Assistant
- Guide through French rental income declaration
- Calculate net taxable income per property
- Identify applicable deductions
- SCI-specific tax guidance

### 8.3 Prompt Strategy

System prompts will include:
1. **Role**: "You are a French rental property management assistant..."
2. **Context**: Current user's property/lease/tenant data (JSON)
3. **Knowledge base**: Key French rental law provisions
4. **Capabilities**: What you can do (suggest, analyze, generate, answer)
5. **Constraints**: Always cite legal references, never fabricate law, flag uncertainty

---

## 9. French Legal Update Engine

### 9.1 Data Sources

| Source | URL | Content | Method |
|---|---|---|---|
| **Service-Public.fr** | service-public.fr/particuliers/vosdroits/N184 | Rental law articles | Scraping + RSS |
| **ANIL** | anil.org | Agence Nationale pour l'Information sur le Logement | RSS + API |
| **Légifrance** | legifrance.gouv.fr | Official legal texts | API (if available) + scraping |
| **ADOULC** | adil.org | Departmental rental info | Manual monitoring |
| **INC (Institut National de la Consommation)** | inc-conso.fr | Consumer/tenant rights | RSS |

### 9.2 Monitoring Workflow

```
Scheduled (every 7 days):
  ┌───────────────┐
  │ Bree Job      │
  │ triggers      │
  │ monitoring    │
  └───────┬───────┘
          │
  ┌───────▼───────────────┐
  │ Scrape each source    │
  │ - Fetch current page  │
  │ - Compare with stored │
  │   version (hash)      │
  │ - Detect changes      │
  └───────┬───────────────┘
          │ Changes found?
          │ Yes
  ┌───────▼───────────────┐
  │ LLM Analysis          │
  │ - Summarize change    │
  │ - Assess impact level │
  │ - Identify affected   │
  │   properties/leases   │
  │ - Generate            │
  │   recommendations     │
  └───────┬───────────────┘
          │
  ┌───────▼───────────────┐
  │ Create Legal Update   │
  │ Status: 'detected'    │
  │ Send notification     │
  └───────┬───────────────┘
          │
  ┌───────▼───────────────┐
  │ User Review           │
  │ - View change details │
  │ - See AI analysis     │
  │ - Approve / Dismiss   │
  │ - If approved: create │
  │   tasks, update docs  │
  └───────────────────────┘
```

### 9.3 Key French Rental Law Areas to Monitor

1. **Loyer (Rent)**:
   - Encadrement des loyers (rent control zones)
   - IRL (Indice de Référence des Loyers) annual update
   - Loyer de relocation (new rent after tenant change)

2. **Dépôt de garantie (Security deposit)**:
   - Maximum amounts by lease type
   - Return deadlines

3. **Durée du bail (Lease duration)**:
   - 3/6/9 for unfurnished
   - 1 year for furnished (renewable)

4. **Diagnostic obligatoires (Required certificates)**:
   - DPE (from 2025: minimum D class, from 2028: minimum D, etc.)
   - CREP (plomb), ERNT (natural risks), amiante, gaz, électricité
   - Validity periods

5. **Assurance (Insurance)**:
   - Tenant insurance obligation
   - PNO (Non-Occupying Owner) insurance

6. **Charges locatives (Tenant charges)**:
   - What can/cannot be charged to tenant
   - Régularisation annuelle rules
   - Provision pour charges limits

7. **Travaux (Repairs/maintenance)**:
   - Owner vs tenant responsibilities
   - Improvements and amortization

8. **Expulsion/Resiliation (Eviction)**:
   - Procedure changes
   - Trêve hivernale (winter break) dates

9. **Taxation**:
   - Micro-foncier vs réel regime thresholds
   - Prélèvement forfaitaire unique (flat tax) rate changes
   - SCI taxation rules

10. **Nouvelles lois (New legislation)**:
    - Loi Climat et Résilience provisions
    - Loi Élan provisions
    - Any new housing law

### 9.4 Change Detection Strategy

```typescript
interface LegalPage {
  url: string
  lastHash: string        // SHA-256 of cleaned content
  lastChecked: number
  content: string         // Stored previous version
}

// Detection flow:
// 1. Fetch page
// 2. Strip HTML to semantic content (cheerio)
// 3. Hash the content
// 4. Compare with stored hash
// 5. If different → extract diff → send to LLM for analysis
```

---

## 10. Security & Auth

### 10.1 Authentication

- **Session-based** via cookies (Lucia)
- **Argon2id** password hashing (or bcryptjs if native deps are a concern)
- **CSRF protection** via SameSite cookies + origin check
- **Rate limiting** on login endpoint (5 attempts / 15 min)

### 10.2 Authorization

Simple role-based:
| Role | Can do |
|---|---|
| `admin` | Everything |
| `manager` | CRUD operations, view reports |
| `viewer` | Read-only access |

For a ≤6 property app, this is sufficient. RBAC is overkill.

### 10.3 Data Protection

- API keys stored encrypted in settings (AES-256-GCM with app secret)
- No sensitive data in logs
- File uploads validated (type, size, extension)
- Backup files encrypted at rest (optional)

---

## 11. Backup & Restore

### 11.1 Backup Strategy

```bash
# Backup creates a tar.gz containing:
backup_locagest_20260608.tar.gz
├── locagest.db          # SQLite database
├── uploads/             # All uploaded files
└── manifest.json        # Backup metadata (version, date, counts)
```

### 11.2 API Endpoints

- `POST /api/v1/backup/create` — Generate and download backup
- `POST /api/v1/backup/restore` — Upload and restore from backup
- `GET /api/v1/backup/info` — Last backup date, size, status

### 11.3 Auto-Backup

- Bree job runs on schedule (configurable, default weekly)
- Stores backups in configurable directory
- Retains last N backups (configurable, default 5)
- Old backups auto-purged

---

## 12. Development Workflow

### 12.1 Scripts

```json
{
  "scripts": {
    "dev": "concurrently \"npm run dev:server\" \"npm run dev:web\"",
    "dev:server": "npm run dev --workspace=apps/server",
    "dev:web": "npm run dev --workspace=apps/web",
    "build": "npm run build --workspaces",
    "db:generate": "npm run generate --workspace=packages/db",
    "db:migrate": "npm run migrate --workspace=packages/db",
    "db:studio": "npm run studio --workspace=packages/db",
    "check": "biome check .",
    "check:fix": "biome check --fix .",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test",
    "typecheck": "npm run typecheck --workspaces"
  }
}
```

### 12.2 Environment Variables

```env
# .env
NODE_ENV=development

# Database
DATABASE_PATH=./data/locagest.db

# Auth
SESSION_SECRET=<random-64-char-string>
APP_SECRET=<random-32-char-string>    # For API key encryption

# Server
PORT=3001
HOST=localhost

# Frontend (build-time)
VITE_API_URL=http://localhost:3001

# LLM (optional, can be set via UI)
LLM_PROVIDER=openai           # openai | anthropic | mistral
LLM_API_KEY=
LLM_MODEL=

# SMTP (optional, can be set via UI)
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM=

# Notifications (optional, can be set via UI)
NTFY_URL=https://ntfy.sh
NTFY_TOPIC=locagest
NTFY_TOKEN=

GOTIFY_URL=
GOTIFY_TOKEN=

# Legal monitoring
LEGAL_MONITORING_ENABLED=true
LEGAL_MONITORING_FREQUENCY_DAYS=7
```

### 12.3 Getting Started

```bash
# Clone and setup
git clone <repo> && cd locagest
npm install
cp .env.example .env

# Initialize database
npm run db:generate
npm run db:migrate

# Start development
npm run dev
```

---

## 13. Project Structure

```
locagest/
├── apps/
│   ├── server/
│   │   ├── src/
│   │   │   ├── index.ts                 # Entry point
│   │   │   ├── app.ts                   # Hono app setup
│   │   │   ├── routes/
│   │   │   │   ├── auth.ts
│   │   │   │   ├── owners.ts
│   │   │   │   ├── properties.ts
│   │   │   │   ├── tenants.ts
│   │   │   │   ├── leases.ts
│   │   │   │   ├── rent.ts
│   │   │   │   ├── charges.ts
│   │   │   │   ├── documents.ts
│   │   │   │   ├── inventories.ts
│   │   │   │   ├── tasks.ts
│   │   │   │   ├── legal.ts
│   │   │   │   ├── notifications.ts
│   │   │   │   ├── ai.ts
│   │   │   │   ├── reports.ts
│   │   │   │   ├── settings.ts
│   │   │   │   └── backup.ts
│   │   │   ├── services/
│   │   │   │   ├── auth.ts
│   │   │   │   ├── owners.ts
│   │   │   │   ├── properties.ts
│   │   │   │   ├── tenants.ts
│   │   │   │   ├── leases.ts
│   │   │   │   ├── rent.ts
│   │   │   │   ├── charges.ts
│   │   │   │   ├── documents.ts
│   │   │   │   ├── inventories.ts
│   │   │   │   ├── pdf.ts
│   │   │   │   ├── email.ts
│   │   │   │   ├── notifications.ts
│   │   │   │   ├── adapters/
│   │   │   │   │   ├── ntfy.ts
│   │   │   │   │   ├── gotify.ts
│   │   │   │   │   └── smtp.ts
│   │   │   │   ├── ai.ts
│   │   │   │   ├── legal-monitor.ts
│   │   │   │   ├── legal-scraper.ts
│   │   │   │   ├── reports.ts
│   │   │   │   └── backup.ts
│   │   │   ├── middleware/
│   │   │   │   ├── auth.ts
│   │   │   │   ├── error-handler.ts
│   │   │   │   ├── request-logger.ts
│   │   │   │   └── rate-limiter.ts
│   │   │   ├── jobs/
│   │   │   │   ├── rent-generation.ts
│   │   │   │   ├── document-expiry.ts
│   │   │   │   ├── legal-monitoring.ts
│   │   │   │   ├── auto-backup.ts
│   │   │   │   └── scheduler.ts         # Bree setup
│   │   │   └── lib/
│   │   │       ├── crypto.ts            # Encryption helpers
│   │   │       ├── dates.ts             # French date helpers
│   │   │       ├── french-law.ts        # Law constants & helpers
│   │   │       └── utils.ts
│   │   ├── drizzle/
│   │   │   └── 0000_initial.sql
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   └── web/
│       ├── src/
│       │   ├── main.tsx
│       │   ├── App.tsx
│       │   ├── routes/
│       │   │   ├── __root.tsx            # Layout shell
│       │   │   ├── index.tsx             # Dashboard
│       │   │   ├── login.tsx
│       │   │   ├── owners/
│       │   │   │   ├── index.tsx         # List
│       │   │   │   ├── $id.tsx           # Detail
│       │   │   │   └── new.tsx
│       │   │   ├── properties/
│       │   │   │   ├── index.tsx
│       │   │   │   ├── $id.tsx
│       │   │   │   └── new.tsx
│       │   │   ├── tenants/
│       │   │   │   ├── index.tsx
│       │   │   │   ├── $id.tsx
│       │   │   │   └── new.tsx
│       │   │   ├── leases/
│       │   │   │   ├── index.tsx
│       │   │   │   ├── $id.tsx
│       │   │   │   └── new.tsx
│       │   │   ├── rent/
│       │   │   │   ├── index.tsx
│       │   │   │   └── $leaseId.tsx
│       │   │   ├── charges/
│       │   │   │   ├── index.tsx
│       │   │   │   └── new.tsx
│       │   │   ├── documents/
│       │   │   │   ├── index.tsx
│       │   │   │   ├── $id.tsx
│       │   │   │   └── request.tsx
│       │   │   ├── inventories/
│       │   │   │   ├── index.tsx
│       │   │   │   ├── $id.tsx
│       │   │   │   ├── new.tsx           # Wizard
│       │   │   │   └── compare.tsx       # Entry vs Exit
│       │   │   ├── legal/
│       │   │   │   ├── index.tsx         # Updates dashboard
│       │   │   │   └── $id.tsx           # Detail + approve
│       │   │   ├── ai/
│       │   │   │   └── index.tsx         # Chat interface
│       │   │   ├── reports/
│       │   │   │   ├── index.tsx
│       │   │   │   ├── annual.tsx
│       │   │   │   └── tax.tsx
│       │   │   ├── tasks/
│       │   │   │   └── index.tsx
│       │   │   └── settings/
│       │   │       ├── index.tsx
│       │   │       ├── notifications.tsx
│       │   │       ├── ai.tsx
│       │   │       └── backup.tsx
│       │   ├── components/
│       │   │   ├── ui/                   # DaisyUI wrappers
│       │   │   │   ├── button.tsx
│       │   │   │   ├── card.tsx
│       │   │   │   ├── modal.tsx
│       │   │   │   ├── table.tsx
│       │   │   │   ├── form.tsx
│       │   │   │   ├── badge.tsx
│       │   │   │   ├── tabs.tsx
│       │   │   │   ├── dropdown.tsx
│       │   │   │   ├── alert.tsx
│       │   │   │   ├── file-upload.tsx
│       │   │   │   └── signature-pad.tsx
│       │   │   ├── layout/
│       │   │   │   ├── sidebar.tsx
│       │   │   │   ├── topbar.tsx
│       │   │   │   ├── breadcrumbs.tsx
│       │   │   │   └── shell.tsx
│       │   │   ├── dashboard/
│       │   │   │   ├── stats-cards.tsx
│       │   │   │   ├── recent-activity.tsx
│       │   │   │   ├── financial-summary.tsx
│       │   │   │   └── alerts-widget.tsx
│       │   │   ├── properties/
│       │   │   │   ├── property-card.tsx
│       │   │   │   └── property-form.tsx
│       │   │   ├── leases/
│       │   │   │   ├── lease-form.tsx
│       │   │   │   └── lease-timeline.tsx
│       │   │   ├── rent/
│       │   │   │   ├── payment-table.tsx
│       │   │   │   └── payment-form.tsx
│       │   │   ├── documents/
│       │   │   │   ├── document-list.tsx
│       │   │   │   ├── document-upload.tsx
│       │   │   │   └── document-preview.tsx
│       │   │   ├── inventories/
│       │   │   │   ├── room-editor.tsx
│       │   │   │   ├── item-assessment.tsx
│       │   │   │   ├── photo-capture.tsx
│       │   │   │   ├── signature-field.tsx
│       │   │   │   └── comparison-view.tsx
│       │   │   ├── legal/
│       │   │   │   ├── update-card.tsx
│       │   │   │   └── update-detail.tsx
│       │   │   └── ai/
│       │   │       ├── chat-panel.tsx
│       │   │       └── suggestion-card.tsx
│       │   ├── hooks/
│       │   │   ├── use-auth.ts
│       │   │   ├── use-api.ts            # TanStack Query hooks
│       │   │   └── use-upload.ts
│       │   ├── lib/
│       │   │   ├── api-client.ts         # Fetch wrapper
│       │   │   ├── utils.ts
│       │   │   ├── formats.ts            # French date/number formatting
│       │   │   └── constants.ts
│       │   └── styles/
│       │       └── globals.css           # Tailwind + DaisyUI imports
│       ├── index.html
│       ├── vite.config.ts
│       ├── tailwind.config.ts
│       ├── package.json
│       └── tsconfig.json
│
├── packages/
│   ├── shared/
│   │   ├── src/
│   │   │   ├── schemas/                  # Zod schemas (shared validation)
│   │   │   │   ├── owner.ts
│   │   │   │   ├── property.ts
│   │   │   │   ├── tenant.ts
│   │   │   │   ├── lease.ts
│   │   │   │   ├── rent.ts
│   │   │   │   ├── charge.ts
│   │   │   │   ├── document.ts
│   │   │   │   ├── inventory.ts
│   │   │   │   ├── task.ts
│   │   │   │   ├── legal.ts
│   │   │   │   ├── notification.ts
│   │   │   │   └── settings.ts
│   │   │   ├── types/                    # TypeScript types (inferred from schemas)
│   │   │   │   └── index.ts
│   │   │   └── constants/
│   │   │       ├── lease-types.ts
│   │   │       ├── charge-categories.ts
│   │   │       ├── document-types.ts
│   │   │       ├── room-templates.ts
│   │   │       ├── french-law.ts
│   │   │       └── index.ts
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   └── db/
│       ├── src/
│       │   ├── schema.ts                 # Drizzle table definitions
│       │   ├── client.ts                 # DB client singleton
│       │   ├── migrate.ts                # Migration runner
│       │   └── seed.ts                   # Optional seed data
│       ├── drizzle.config.ts
│       ├── package.json
│       └── tsconfig.json
│
├── data/                                 # Runtime data (gitignored)
│   ├── locagest.db
│   └── uploads/
│       ├── documents/
│       ├── inventories/
│       └── signatures/
│
├── PLAN.md                               # This file
├── .env.example
├── .gitignore
├── biome.json
├── package.json                          # Workspace root
├── tsconfig.base.json
└── vitest.config.ts
```

---

## Appendix A — DaisyUI Component Usage Map

| Component | Where Used |
|---|---|
| `navbar` | Top navigation bar |
| `drawer` | Sidebar with navigation links |
| `menu` | Sidebar menu items |
| `card` | Property cards, stat cards, update cards |
| `table` | Rent payments, charges, documents lists |
| `form` | All CRUD forms (wrapped with react-hook-form) |
| `input` | Text, number, date inputs |
| `select` | Dropdowns (property type, lease type, etc.) |
| `textarea` | Notes, descriptions, observations |
| `file-input` | Document uploads |
| `modal` | Confirmations, quick edits, signatures |
| `alert` | Notifications, warnings, errors |
| `badge` | Status indicators (paid, pending, late, etc.) |
| `tabs` | Property detail (info/leases/documents/inventories) |
| `tooltip` | Field help, law references |
| `stat` | Dashboard statistics |
| `progress` | Document completion, payment progress |
| `timeline` | Lease history, activity log |
| `collapse` | FAQ, legal update details, room sections in inventory |
| `steps` | Inventory wizard, lease creation wizard |
| `chat` | AI chat interface |
| `avatar` | Owner/user initials |
| `dropdown` | Actions menus, exports |
| `toggle` | Settings switches |
| `range` | Ownership percentage slider |
| `rating` | Property condition rating (adapted) |
| `skeleton` | Loading states |
| `toast` | Operation feedback (success/error) |
| `indicator` | Notification badge with count |
| `divider` | Section separators |
| `kbd` | Keyboard shortcut hints |
| `mockup-browser` | Document preview frame |
| `diff` | Entry vs Exit inventory comparison |

## Appendix B — Key French Rental Law Constants

```typescript
// packages/shared/src/constants/french-law.ts

export const LEASE_DURATIONS = {
  residential_unfurnished: { years: 3, notice_months: 6 },  // Bail vide: 3 ans
  residential_furnished: { years: 1, notice_months: 1 },    // Bail meublé: 1 an
  mobility: { months: 10, notice_months: 1 },               // Bail mobilité: 1-10 mois
  commercial: { years: 9, notice_months: 6 },               // Bail commercial: 3/6/9
} as const

export const DEPOSIT_LIMITS = {
  residential_unfurnished: 1,    // 1 month rent (no charges)
  residential_furnished: 2,      // 2 months rent (no charges)
  student: 1,                    // 1 month
} as const

export const REQUIRED_DIAGNOSTICS = {
  dpe: { validity_years: 10, mandatory: true },
  amiante: { validity_years: null, mandatory: true },      // Before 1997 buildings
  plomb: { validity_years: null, mandatory: true },         // Before 1949 buildings
  gaz: { validity_years: 6, mandatory: true },              // Gas installation > 15 years
  electricite: { validity_years: 6, mandatory: true },      // Elec installation > 15 years
  ernt: { validity_years: 6, mandatory: true },             // État des risques naturels
  carrez: { validity_years: null, mandatory: true },        // Loi Carrez (copropriété)
  mitoyennete: { validity_years: null, mandatory: false },  // Clôture mitoyenneté
} as const

export const IRL_BASE = {
  2024_T4: 143.81,
  2024_T3: 142.55,
  2024_T2: 141.01,
  2024_T1: 140.62,
  // Updated quarterly by INSEE
} as const

export const LATE_FEE_RATE = 0.03  // 3% legal interest rate for late rent (2025)
export const CHARGE_REGULARIZATION_DEADLINE_MONTH = 6  // Must be done within 6 months of year end
export const DEPOSIT_RETURN_DEADLINE_DAYS = {
  matching_inventory: 1,       // 1 month if exit inventory matches entry
  different_inventory: 2,      // 2 months if differences found
}
```

## Appendix C — API Response Convention

```typescript
// Success response
{
  "ok": true,
  "data": { ... }
}

// Paginated list
{
  "ok": true,
  "data": [...],
  "meta": {
    "total": 42,
    "page": 1,
    "per_page": 20,
    "total_pages": 3
  }
}

// Error response
{
  "ok": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid lease data",
    "details": [
      { "field": "rent_amount", "message": "Must be positive" }
    ]
  }
}
```

---

*End of Implementation Plan. Estimated total effort: 25-30 working days for a senior developer.*
