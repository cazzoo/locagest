# LocaGest — Code Audit Report

**Date**: 2026-06-11
**Scope**: Full-stack analysis of `apps/server`, `apps/web`, `packages/db`, `packages/shared`
**Methodology**: Static analysis via grep, AST pattern matching, file metrics

---

## Summary

| Criticity | Count |
|-----------|-------|
| 🔴 Critical | 2 |
| 🟠 High | 5 |
| 🟡 Medium | 8 |
| 🔵 Low | 6 |
| **Total** | **21** |

---

## 🔴 Critical Issues

### C1. No Database Indexes — Full Table Scans on Every Query
**Classification**: Performance / Data Integrity
**Files**: `packages/db/src/schema.ts`
**Description**: The schema defines zero explicit indexes. Every `SELECT ... WHERE`, `JOIN`, and `ORDER BY` operation performs a full table scan. As the dataset grows (leases, rent payments, documents), this will degrade to seconds.
**Evidence**: `grep -rn 'index(' packages/db/src/schema.ts` returns no results. Only 2 unique constraints exist (users.email, leaseDocuments.leaseRef).
**Solution**: Add indexes on:
- All foreign keys (`propertyId`, `ownerId`, `leaseId`, `tenantId`, `roomId`, `inventoryId`, etc.)
- Frequently queried columns: `leases.status`, `leases.startDate`, `rentPayments.periodYear`, `rentPayments.status`, `charges.type`, `documents.category`, `documents.expiryDate`, `notificationsLog.channel`, `notificationsLog.type`, `legalUpdates.publishedAt`
- Composite indexes for common query patterns: `(leaseId, periodYear)`, `(propertyId, status)`
**Criticity**: 🔴 Critical — Will cause production-grade latency at scale
**Effort**: Medium (add `.index()` to Drizzle schema + generate migration)

### C2. No Pagination on List Endpoints — Unbounded Result Sets
**Classification**: Performance / Reliability
**Files**: All route files in `apps/server/src/routes/` (except `notifications.ts` which has optional limit)
**Description**: Every `GET /` list endpoint returns all rows with no `LIMIT`/`OFFSET`. With hundreds of leases, thousands of rent payments, or tens of thousands of notifications, responses will be megabytes.
**Evidence**: Only `auth.ts` uses `.limit(1)` for existence checks. No `offset`, `page`, `cursor` patterns found.
**Solution**: Add cursor-based or offset pagination to all list endpoints. Prioritize: `rent-payments`, `notifications/log`, `documents`, `leases`, `charges`.
**Criticity**: 🔴 Critical — Will crash client on large datasets
**Effort**: High (API contract change + frontend updates)

---

## 🟠 High Issues

### H1. N+1 Queries in Service Layer
**Classification**: Performance
**Files**: `apps/server/src/services/owners.ts` (L58-60, L109-111), `properties.ts` (L176-177, L232-233), `seed.ts` (L1007-1008, L1400-1401, etc.)
**Description**: Loop + individual INSERT pattern instead of batch inserts. `owners.ts` inserts SCI members one-by-one, `properties.ts` inserts property-owner links one-by-one. Seed file does 28 individual inserts in loops.
**Evidence**:
```typescript
for (const member of input.members) {
  await db.insert(sciMembers).values({...})  // N queries
}
```
**Solution**: Use `db.insert(table).values(array)` for batch inserts. For seed data, batch all rows of same type.
**Criticity**: 🟠 High — 10x-100x slower than batch for >10 items
**Effort**: Low for service fixes, Medium for seed refactor

### H2. Oversized Frontend Components
**Classification**: Maintainability / Performance
**Files**:
- `apps/web/src/routes/documents/index.tsx` — **2342 lines** (document list + detail + upload + import review + AI analysis all in one file)
- `apps/web/src/routes/ai/index.tsx` — **1090 lines**
- `apps/web/src/routes/leases/$id.tsx` — **1061 lines**
- `apps/web/src/routes/rent/index.tsx` — **987 lines**
- `apps/web/src/routes/properties/$id.tsx` — **907 lines**
**Description**: These files contain multiple logical components, modals, forms, and sub-views crammed into single files. This hurts readability, re-render performance (everything re-renders together), and makes bugs harder to isolate.
**Solution**: Extract into sub-components:
- `documents/index.tsx` → `DocumentList`, `DocumentDetail`, `DocumentUpload`, `ImportReview`, `AiAnalysis` components
- `leases/$id.tsx` → `LeaseHeader`, `LeaseTabs`, individual tab components
- Each extraction: move related state, queries, and handlers together
**Criticity**: 🟠 High — Hard to maintain, causes unnecessary re-renders
**Effort**: Medium per file (2-3h each)

### H3. Unsafe Type Casts in Notification Config Parsing
**Classification**: Type Safety
**File**: `apps/server/src/services/notifications.ts` (L62-65, L100-102, L136-141, L174-175)
**Description**: Channel configs are parsed from JSON and cast with `as string`, `as number`, etc. with no validation. If a config value is missing or wrong type, runtime crash with no useful error.
**Evidence**: 15+ `as string` / `as number` casts on `channelConfig['key']` with no schema validation.
**Solution**: Create a Zod schema per notification channel type (ntfy, gotify, smtp, webhook) and validate the parsed config.
**Criticity**: 🟠 High — Silent failures in production notification delivery
**Effort**: Low (4 Zod schemas + parse)

### H4. Viewer Role Has No Write Restrictions
**Classification**: Security
**Files**: `apps/server/src/middleware/auth.ts`, all route files
**Description**: The `viewer` role exists in the system (demo user `viewer@locagest.fr`) but only admin-specific endpoints use `requireRole('admin')`. There is no `requireRole('admin', 'manager')` on most CRUD endpoints (tenants, properties, owners, leases, rent-payments, charges, documents, inventories). A viewer can create, update, and delete everything.
**Evidence**: Only `notifications`, `settings`, `ai`, `irl`, `scheduler`, `backup` routes restrict to admin. All CRUD routes accept any authenticated user.
**Solution**: Add `requireRole('admin', 'manager')` to all POST/PUT/DELETE routes. Keep GET routes available to all authenticated users.
**Criticity**: 🟠 High — Data integrity / unauthorized modifications
**Effort**: Medium (add middleware to ~30 route handlers)

### H5. Empty `.catch(() => {})` Swallows Errors
**Classification**: Reliability
**Files**: `apps/web/src/components/layout/topbar.tsx` (L91), `apps/web/src/routes/login.tsx` (L36), `apps/server/src/services/document-import.ts` (L115, L415, L427), `apps/server/src/services/documents.ts` (L276)
**Description**: Several `.catch(() => {})` calls silently swallow errors. These hide failures in logout, file cleanup, and import analysis — making debugging impossible when things go wrong.
**Solution**: At minimum, log the error via `pino` (server) or `console.error` (client). For file cleanup, a silent catch is acceptable but should be commented with why.
**Criticity**: 🟠 High — Debugging black holes
**Effort**: Low (add logging to each catch)

---

## 🟡 Medium Issues

### M1. `leases.leaseRef` Uses LIKE with Concatenated Value — SQL Injection Risk (low)
**Classification**: Security (low)
**File**: `apps/server/src/services/leases.ts` (L14)
**Description**: `sql\`lease_ref LIKE ${prefix}%\`` uses template literal with Drizzle's `sql` tag, which parameterizes the value. Safe, but fragile — any refactor that removes the `sql` tag would introduce injection.
**Solution**: Use Drizzle's `.like()` method instead: `.like(leases.leaseRef, `${prefix}%`)`
**Criticity**: 🟡 Medium — Currently safe, but fragile
**Effort**: Trivial

### M2. No Transaction Wrapping for Multi-Table Operations
**Classification**: Data Integrity
**Files**: `owners.ts` (SCI member inserts), `properties.ts` (property-owner links), `leases.ts` (lease + charges + documents), `regularisation.ts`
**Description**: Several service functions insert into multiple tables without wrapping in a DB transaction. If the second insert fails, the first is orphaned.
**Evidence**: `owners.ts` inserts owner then loops SCI members — if member insert fails, owner exists with no members.
**Solution**: Wrap multi-step operations in `db.transaction(async (tx) => { ... })`
**Criticity**: 🟡 Medium — Orphaned data on partial failures
**Effort**: Low per function

### M3. Notification Service Has No Retry Mechanism
**Classification**: Reliability
**Files**: `apps/server/src/services/notifications.ts`
**Description**: Notification dispatch (ntfy, gotify, SMTP, webhook) has no retry on failure. Network blip = lost notification with no recovery.
**Evidence**: No `retry`, `timeout`, `backoff` patterns in the service.
**Solution**: Add exponential backoff retry (2-3 attempts) for notification dispatch. Log failures to `notificationsLog` with retry count.
**Criticity**: 🟡 Medium — Notifications silently lost
**Effort**: Medium

### M4. Hardcoded Timeout Values
**Classification**: Reliability
**Files**: `apps/server/src/services/irl-fetcher.ts` (L17: `15_000`), `legal.ts` (L139: `15000`)
**Description**: External API calls (INSEE, Legifrance) use hardcoded `AbortSignal.timeout()` values. No configurability, no logging on timeout.
**Solution**: Extract to constants or config, add timeout logging.
**Criticity**: 🟡 Medium — Invisible failures
**Effort**: Low

### M5. TanStack Query staleTime Only Set Globally
**Classification**: Performance
**Files**: `apps/web/src/App.tsx` (L38: `staleTime: 30_000`), `use-auth.tsx` (L36: `staleTime: 5 * 60 * 1000`)
**Description**: Global `staleTime: 30s` is reasonable, but some data changes rarely (settings, IRL values, legal updates) and some changes frequently (rent payments, AI conversations). No per-query tuning except auth (5min) and AI (30s).
**Solution**: Add longer `staleTime` for static/rarely-changing queries (settings: 5min, IRL: 10min, legal: 5min). Add shorter for real-time-ish data.
**Criticity**: 🟡 Medium — Unnecessary refetches
**Effort**: Low

### M6. PDF Generator Has No Error Handling for Missing Fonts/Resources
**Classification**: Reliability
**File**: `apps/server/src/services/pdf-generator.ts` (973 lines, 5 generators)
**Description**: PDFKit document creation has no try/catch. If a font is missing, a text is undefined, or disk is full, the entire PDF generation crashes with an unhelpful error.
**Evidence**: `grep -c 'try {' pdf-generator.ts` returns 0.
**Solution**: Wrap each PDF generation function in try/catch, return meaningful error to caller.
**Criticity**: 🟡 Medium — Uncaught crashes on PDF generation
**Effort**: Low

### M7. Scheduler Service Uses DB-Level Lock — No Concurrent Run Protection in Code
**Classification**: Reliability
**File**: `apps/server/src/services/scheduler.ts`
**Description**: The scheduler stores `scheduler_last_run` in the settings table but has no distributed lock. If the server runs multiple instances (future), both will run scheduled tasks concurrently.
**Solution**: This is acceptable for single-instance SQLite. Document the assumption. If multi-instance is ever needed, add advisory locking.
**Criticity**: 🟡 Medium — Acceptable now, needs documentation
**Effort**: Trivial (add comment)

### M8. Frontend Has Multiple `import.meta.env['VITE_API_URL']` Definitions
**Classification**: Maintainability
**Files**: `apps/web/src/lib/api-client.ts`, `apps/web/src/routes/ai/index.tsx` (L139, L383), `apps/web/src/routes/documents/index.tsx` (L41), `apps/web/src/routes/bilan/index.tsx` (L113)
**Description**: `VITE_API_URL` is accessed directly in 5 places instead of using the centralized `api-client.ts`. Some components duplicate the base URL logic.
**Solution**: All API calls should go through the centralized API client. Remove direct `import.meta.env` usage in route components.
**Criticity**: 🟡 Medium — DRY violation, maintenance burden
**Effort**: Low

---

## 🔵 Low Issues

### L1. Seed File Is 2374 Lines
**Classification**: Maintainability
**File**: `apps/server/src/services/seed.ts`
**Description**: Single monolithic seed function with 28 loop inserts. Hard to navigate and modify.
**Solution**: Split into `seed-users.ts`, `seed-properties.ts`, `seed-leases.ts`, etc.
**Criticity**: 🔵 Low — Works fine, just hard to edit
**Effort**: Medium

### L2. Only 2 Unique Constraints in Schema
**Classification**: Data Integrity
**File**: `packages/db/src/schema.ts`
**Description**: Only `users.email` and `leaseDocuments.leaseRef` have unique constraints. No uniqueness on logical combinations like `(propertyId, ownerEmail)` in SCI members, or `(leaseId, periodMonth, periodYear)` in rent payments.
**Solution**: Add unique constraints where business logic requires it. Consider composite unique on `rentPayments(leaseId, periodYear, periodMonth)`.
**Criticity**: 🔵 Low — Application-level validation catches most; DB should be last line of defense
**Effort**: Low

### L3. `as unknown as ReadableStream` in Backup Route
**Classification**: Type Safety
**File**: `apps/server/src/routes/backup.ts` (L30)
**Description**: `stream as unknown as ReadableStream` double-cast indicates a type mismatch that was forced through.
**Solution**: Properly type the stream or use the correct Hono response method for streaming.
**Criticity**: 🔵 Low — Works, but signals a type system gap
**Effort**: Low

### L4. No Loading Skeletons / Error Boundaries in Frontend
**Classification**: UX
**Files**: All frontend route components
**Description**: TanStack Query's `isLoading` and `error` states are handled inline with simple text/spinners. No skeleton screens, no React error boundaries for crash recovery.
**Solution**: Add DaisyUI skeleton components for loading states. Wrap routes in error boundaries.
**Criticity**: 🔵 Low — Functional but unpolished
**Effort**: Medium

### L5. AI Tools Service Has 594 Lines / 20+ Exported Functions
**Classification**: Maintainability
**File**: `apps/server/src/services/ai-tools.ts`
**Description**: All 14 AI tools are defined in a single file with their execution logic, result formatting, and confirmation handling.
**Solution**: Split into `ai-tools/` directory with one file per tool or tool category.
**Criticity**: 🔵 Low — Works, but growing file
**Effort**: Medium

### L6. Raw SQL in `reports.ts` for Ordering
**Classification**: Code Style
**File**: `apps/server/src/services/reports.ts` (L218)
**Description**: `.orderBy(desc(sql\`coalesce(sum(${charges.amount}), 0)\`))` — uses raw SQL for aggregation ordering.
**Solution**: Use Drizzle's `sql` function with proper typing or restructure the query.
**Criticity**: 🔵 Low — Works, just not idiomatic Drizzle
**Effort**: Trivial

---

## Architecture Observations (No Issues)

These are observations about patterns that are working well or are intentional:

- **Auth coverage**: All routes use `requireAuth`. Admin-only routes use `requireRole('admin')`. ✅
- **Zod validation**: 84+ `zValidator` uses across all route files. No unvalidated endpoints. ✅
- **Cascade deletes**: 17 foreign keys have `onDelete: 'cascade'`. ✅
- **API contract**: Consistent `{ ok, data/error }` pattern throughout. ✅
- **Query key coverage**: 20+ distinct query keys used for invalidation. ✅
- **No `console.log`**: Project rules enforced via Biome. ✅
- **No `as any` / `@ts-ignore`**: Clean TypeScript throughout. ✅
- **Money handling**: Cents internally, euros display everywhere. ✅
- **ID generation**: `generateId()` via cuid2 consistently. ✅
- **Route → Service → DB pattern**: Consistently followed. ✅

---

## Recommended Resolution Priority

1. **C1 (DB indexes)** — Immediate performance win, no breaking changes
2. **H4 (Viewer role restrictions)** — Security gap
3. **H3 (Notification config validation)** — Prevents silent failures
4. **H5 (Empty catches)** — Quick wins for debuggability
5. **H2 (Component splitting)** — Start with `documents/index.tsx` (2342 lines)
6. **M2 (Transactions)** — Data integrity for multi-table operations
7. **C2 (Pagination)** — Larger effort, defer until scale warrants
8. **H1 (N+1 queries)** — Defer until performance issues observed
