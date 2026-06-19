# LocaGest — Feature Roadmap

> Tracks planned vs implemented features.
> When a feature is implemented, move it to the "implemented" section and update FEATURES.md.

## Features to add

### High Priority
_(none remaining)_

### Medium Priority
_(none remaining — all implemented)_

### Low Priority / Nice-to-have
- **Auto-backup Scheduling** — Scheduled weekly backups with retention policy and auto-purge
- **Deployment Guide** — Docker setup, deployment instructions, environment configuration guide
- **Mobile App / PWA** — Progressive Web App with offline support for inventory photo capture
- **Payment Integration** — Stripe/GoCreditless integration for automated rent collection
- **Copropriété Management** — Track copropriété fees, votes, AG decisions, works planning
- **Guarantor Management** — Dedicated guarantor entity with documents, income verification, Visale integration
- **Tenant Portal** — Self-service tenant view: view lease, download quittances, submit maintenance requests, upload requested documents, view upcoming rent payments

### Competitive Gap Features (identified from competitor analysis 2026)
> Analysis of Rentila, BailFacile, FairePlace, adProprio, Smartloc, Smovin market positioning.

- **Auto-Send Monthly Quittances** — Automatically email quittance PDF to tenant when rent payment is marked paid. All major competitors (Rentila, BailFacile, FairePlace) offer this. LocaGest generates quittances but requires manual download. Rationale: every competitor auto-sends; not having this is a visible gap. Builds on existing quittance + tenant email infrastructure. Low effort, high visibility
- **Bank Reconciliation (Sync Bancaire)** — Import bank transactions (via Bridge API or manual CSV upload) and auto-match against rent payments. Rentila and Qalimo offer this as a paid feature. Rationale: the #1 time-saving feature for landlords with multiple properties. Eliminates manual payment pointing. Medium effort — requires transaction parsing + fuzzy matching
- **Electronic Signature (SES/AES)** — Integrate Yousign or Universign API for legally binding e-signatures on lease contracts, état des lieux, and letters. BailFacile includes SES; FairePlace offers AES eIDAS. Rationale: canvas signatures are not legally equivalent to eIDAS-compliant signatures. Table-stakes for paperless workflow. Medium effort — requires external API integration
- **GLI Insurance Tracking (Garantie des Loyers Impayés)** — Track rent guarantee insurance policies per lease: insurer, policy number, coverage amount, monthly premium, claim status. ImmobilierLoyer, Smartloc, Gererseul offer this. Rationale: GLI is standard practice for French landlords — tracking it alongside late payment escalation creates a complete risk management picture. Low effort — new fields on lease + UI section
- **DVF Property Valuation** — Integrate government DVF (Demande de Valeur Foncière) open data API to show recent transaction prices in the property's area. adProprio is the only competitor with this. Rationale: gives landlords instant market context for their properties. Unique competitive differentiator. Low effort — read-only API call
- **Simulateur Vide vs Meublé** — Tax simulator comparing bare (régime réel/micro-foncier) vs furnished (régime BIC/micro-BIC) rental regimes side by side with net income after taxes. adProprio offers this. Rationale: the #1 decision landlords face when acquiring a new property. Builds on existing tax computation. Low effort — pure computation + UI
- **Works Management Module (Travaux)** — Track renovation/repair works with quotes (devis), supplier invoices, payment status, and link to charges. Rentila offers a full works module. Rationale: property maintenance is a core landlord activity currently scattered across charges and tasks. Medium effort — new entity + CRUD + supplier tracking
- **SEPA Direct Debit Mandates** — Track SEPA mandates per tenant, generate mandate PDFs, schedule monthly automatic debits. Smovin offers automated rent collection. Rationale: eliminates "did the tenant pay?" entirely — the system knows. Builds on existing rent payment infrastructure. Medium effort — mandate management + scheduler integration
- **10-Year Legal Archiving** — Timestamp and hash all generated legal documents (leases, quittances, état des lieux) for probative 10-year retention per French law. FairePlace and BailFacile include this. Rationale: legally required retention period. Currently documents are stored but not timestamped/hashed for probative value. Low effort — hashing on existing document generation
- **Public API + Webhooks** — Expose a documented REST API for external integrations (accounting software, CRM, custom dashboards). FairePlace is the only competitor with this. Rationale: enables power users and agencies to build custom workflows. LocaGest already has internal REST API — just needs documentation, API keys, and rate limiting. Medium effort — documentation + auth layer
- **Cerfa 2044 Pre-filled Export** — Generate pre-filled Cerfa 2044 form (déclaration de revenus fonciers) from app data. ImmobilierLoyer offers this. Rationale: the annual tax declaration is the #1 admin pain for landlords. Currently LocaGest exports CSV but not the actual Cerfa format. Low effort — template mapping from existing report data
- **Relances Automatiques (AI-powered rent reminders)** — Automatically send rent reminder emails/SMS to tenants before and after due date, with escalating tone. Smovin offers AI-powered relances. Rationale: LocaGest has late payment escalation but only for formal steps (+5j, +15j, +30j). Pre-due-date friendly reminders prevent lateness entirely. Builds on existing email + scheduling infrastructure. Low effort — email templates + scheduler job

## UX & Architecture Improvement Suggestions

> Analysis of the current application identifying page merges, cross-page links, and UX enhancements.

### Page Merges & Consolidation

#### 1. Merge "Impayés" into "Loyers" as a tab ✅ DONE
**Current**: `/rent` (loyers) and `/late-payments` (impayés) are separate pages in the same "Finances" sidebar group.
**Rationale**: Late payments are a subset of rent payments — the user mental model is "I manage my rents, and some are late". Switching between two pages to see payment status vs. escalation status adds friction. The `/rent` page already filters by status including "late". The late-payment escalation workflow could be a dedicated tab (e.g., "Contentieux") within the rent dashboard, keeping the escalation cards/stats alongside the main payment table.
**Proposal**: Add a "Contentieux" tab to `/rent` page. Keep `/late-payments` URL as a redirect for backward compat. Remove "Impayés" from sidebar — its content lives under "Loyers".
**Implementation**: Added "Contentieux" tab to `/rent` page with full escalation cards, stats, and actions. `/late-payments` redirects to `/rent`. "Impayés" removed from sidebar. E2E tests updated.

#### 2. Merge "IRL / Révisions" and "Régularisation" into "Finances" sub-tabs ✅ DONE
**Current**: `/irl` (IRL history + revision previews) and `/regularisation` (charge annual settlement) are standalone pages.
**Rationale**: Both are periodic financial operations (quarterly rent revision, annual charge settlement). They're used infrequently — when the time comes to apply an IRL revision or run a yearly settlement, the user navigates there, does the action, and leaves. As standalone sidebar items they add visual clutter. Better as tabs within a "Finances" hub page, or accessible via action buttons on the relevant lease/property pages.
**Proposal**: Create a "Opérations financières" section with tabs (or move them as action buttons on lease detail pages: "Réviser le loyer" and "Régulariser les charges"). Remove from sidebar.
**Implementation**: Created `/finance-ops` page with two tabs (IRL / Révisions, Régularisation) embedding the existing page components. `/irl` and `/regularisation` URLs redirect to `/finance-ops`. Sidebar entry consolidated to single "Opérations financières" item replacing the two previous entries.

#### 3. Merge "Rapports" and "Bilan comptable" into a unified "Rapports" page with tabs ✅ DONE
**Current**: `/reports` (annual income/charge per property, owner distribution) and `/bilan` (compte de résultat, bilan simplifié) overlap significantly — both produce annual financial summaries per owner/SCI.
**Rationale**: The reports page already has per-owner breakdowns. The bilan page adds the formal accounting structure (actif/passif). Users expect "financial reports" in one place, not scattered across two pages.
**Proposal**: Rename `/reports` to have tabs: "Synthèse" (current reports view), "Bilan comptable" (current bilan view), "Export" (CSV/PDF). Remove standalone "Bilan comptable" from sidebar.
**Implementation**: Added "Bilan comptable" tab to `/reports` page with full compte de résultat, bilan simplifié, répartition, and par-bien views. `/bilan` redirects to `/reports`. "Bilan comptable" removed from sidebar. E2E tests updated.

#### 4. Merge "Assistant IA" and "Assistant fiscal" into a single AI assistant ✅ DONE
**Current**: `/ai` (general AI chat) and `/tax` (tax-specific proposals) use the same LLM infrastructure. The AI assistant already has tax-related tools registered.
**Rationale**: Splitting the AI into two pages fragments the conversation context. If a user asks the AI assistant about tax optimization, they'd need to switch to the tax page for actionable proposals. The tax assistant's card-based proposal system could be a tab within the AI assistant, or a dedicated "Tax Proposals" section within the AI conversation.
**Proposal**: Add a "Fiscalité" tab within the AI assistant page. The tab shows the current tax proposal cards (active/snoozed/ignored). The chat interface can trigger tax analysis. Remove standalone "Assistant fiscal" from sidebar.
**Implementation**: Added top-level tab strip to AI page with "Conversation" and "Propositions fiscales" tabs. Fiscalité tab shows active/snoozed/ignored proposals with ignore/restore actions and a deep link to the full tax assistant page. `/tax` URL redirects to `/ai`. "Assistant fiscal" removed from sidebar.

### Cross-Page Links & Interconnections

#### 5. Link "Loyers" → "Documents" (Quittances) ✅ DONE
The rent dashboard shows paid payments but has no direct link to the generated quittance PDF. Add a "Quittance" action button per paid row that links to or downloads the quittance. Currently the quittance download is buried in a modal — it should be a one-click action visible in the payment table.
**Implementation**: The rent payments table already shows a download icon per paid row that triggers `/api/v1/quittances/{id}/pdf`. The new Paiements tab on lease detail (see #7) also surfaces quittance download links per paid payment.

#### 6. Link "Propriétés" detail → "Documents" filtered by property ✅ DONE
Property detail pages should show a "Documents" tab or section listing all documents linked to that property (DPE, insurance, mandatory certificates). Currently documents are only accessible from the global `/documents` page with filters — but the natural entry point is "I'm looking at my property, show me its documents".
**Implementation**: Added "Documents" tab on property detail page. Lists all documents linked to the property with category badges, status, expiry, and download links. Includes "Voir dans Documents" deep link to the global filtered view.

#### 7. Link "Baux" detail → "Loyers" filtered by lease ✅ DONE
Lease detail pages should have a "Paiements" section showing all rent payments for that lease with status, amounts, and quick actions (point, mark paid, download quittance). The user's mental flow is "I'm managing this lease, show me its financial status" — not navigating to the global rent page and filtering.
**Implementation**: Added "Paiements" tab on lease detail page. Shows totals (expected, paid, pending/late) and full payment history table with status badges and quittance download per paid row.

#### 8. Link "Baux" detail → "États des lieux" for that lease ✅ DONE
Each lease should show its entry/exit inventories directly on the lease detail page. Currently inventories exist as standalone records — but they're legally attached to a lease (entry at move-in, exit at move-out). Add an "États des lieux" tab on lease detail.
**Implementation**: Added "États des lieux" tab on lease detail page. Shows entry/exit inventory cards with status, date, and "Ouvrir" link. When both exist, shows a "Comparer entrée/sortie" link.

#### 9. Link "Locataires" detail → "Correspondance" filtered by tenant ✅ DONE
The tenant detail page already has "Emails" tab. It should also show sent letters (from `/letters`) in a "Courrier" tab or section. Currently letters are only visible from the global letters page — but the natural question is "what correspondence has been sent to this tenant?".
**Implementation**: Added "Courrier" tab on tenant detail page. Lists letters sent to the tenant with type badge, subject, date, and status. Includes "Voir dans Correspondance" deep link.

#### 10. Link "Réglementation" → "Documents" for compliance documents ✅ DONE
The legal updates page shows regulatory changes but has no link to the actual compliance documents stored in the document system. Each legal change that affects a property (e.g., DPE requirement change) should link to the relevant compliance documents for that property.
**Implementation**: Added a "Documents liés" section in the legal update detail modal. Maps legal categories to document categories (insurance → insurance, tax → tax_notice, dpe → dpe, lease_type → contract). Includes explanatory label and a deep-link button to `/documents?category=X`. Documents page now reads `category` from URL search params on initial load to pre-filter.

### Page Enhancements

#### 11. Property Detail — Full financial summary ✅ DONE
Property detail pages should show a financial summary card: annual rent income, charges, net yield, vacancy rate. Currently this data is only visible in the `/reports` page. Making it available on the property page means owners can see "how is this property performing?" at a glance.
**Implementation**: Added "Finances" tab to property detail page. Shows 4 stat cards (annual expected rent, collected rent with collection rate, charges with deductible portion, net cashflow) and a detailed breakdown table. Year selector allows browsing previous years. Deep link to global reports page for owner/category breakdowns.

#### 12. Dashboard — Action-oriented alerts ✅ DONE
The dashboard's "Recent Activity" section is purely informational. Add actionable alerts: "3 late payments require attention" (link to rent filtered by late), "DPE expires in 30 days for Studio Toulouse" (link to property), "Lease ending next month" (link to lease). Each alert should have a primary action button, not just be a passive list.
**Implementation**: Added "Actions requises" section on dashboard with color-coded alert cards for: late payments, expiring documents (30 days), upcoming lease ends (30 days), pending payments needing pointage. Each card has a deep link button to the relevant page. Replaces the previous single-line alert. Added `upcomingLeaseEnds` field to dashboard API.

#### 13. Sidebar — Collapsible groups with "active" section auto-expanded ✅ DONE
The new grouped sidebar is a significant improvement. To further enhance it: on mobile, only the group containing the current page should be expanded; other groups should be collapsed by default. On desktop, all groups are visible (current behavior). This reduces scrolling on mobile while keeping the full navigation on desktop.
**Implementation**: Sidebar group titles are now clickable buttons with chevron icons showing expand/collapse state. Active group (containing current route) auto-expands regardless of state. Users can manually toggle any group. State persists during session.

#### 14. Breadcrumb navigation on detail pages ✅ DONE
Detail pages (property/:id, tenant/:id, lease/:id, owner/:id) currently have no breadcrumb. Adding "Patrimoine > Propriétés > 12 Rue de la Paix" breadcrumb navigation helps users understand where they are and quickly navigate back to list pages. Especially important after clicking cross-page links (suggestions 5-10 above).
**Implementation**: Added DaisyUI breadcrumbs on all 4 detail pages. Property/Tenant/Owner have 2-level breadcrumbs (parent list / current entity). Lease detail has a 3-level breadcrumb (Baux / property / Bail · tenant) with the property level clickable for cross-entity navigation. Replaced the previous back-arrow buttons.

#### 15. Global — Quick actions from entity lists ✅ DONE
List pages (properties, tenants, leases, owners) should support row-level quick actions: for a lease → "Record payment", "Send letter"; for a tenant → "Send email"; for a property → "View documents". Currently users must click into the detail page to perform any action. Dropdown action menus on list rows would reduce navigation depth.
**Implementation**: Added inline quick-action icon buttons on lease list (pointer le loyer, contrat PDF download, détails) and tenant list (mailto email link, détails). Properties use full-card click navigation so no inline actions added.

## Features implemented

- **Authentication & User Management** — Session-based auth, role-based access (admin/manager/viewer), dev quick-login, initial setup wizard
- **User Management with Owner Linking** — CRUD for app users, user-owner junction table linking users to owners (individual, SCI, indivision, company), admin user list page with owner linking, profile endpoint, seed data with realistic user-owner associations
- **Quittance de Loyer** — One-click rent receipt PDF generation per paid payment, legal format with landlord/tenant/property/payment details, download from rent page, monthly listing API
- **Charge Régularisation** — Annual charge settlement per lease, compare monthly provisions vs actual charges, detail table with category labels, PDF generation with legal wording, regularisable lease listing, `/regularisation` page
- **Dashboard Calendar View** — Calendar on home page with 3 tab views: Month (full grid with events), Year (12 mini-month grids with dot indicators), Upcoming Events (chronological list split future/past). Color-coded event types (lease start/end, rent due, document expiry), period navigation, legend bar
- **Lease Document Generation** — Auto-generate lease contracts from property + tenant + owner data, 9+ mandatory articles (parties, property, duration, rent, deposit, insurance, etc.), type-specific clauses (residential/commercial/mobility), signature blocks, PDF download from lease detail page
- **Owner Management** — Full CRUD for individuals, SCI, companies, indivision with nested SCI member management
- **Property Management** — Full CRUD with detailed fields, DPE diagnostics, multi-owner support with ownership repartition visualization, third-party manager tracking
- **Tenant Management** — Full CRUD with financial info, guarantor tracking, document linking
- **Lease Management** — Full lifecycle (draft→active→terminated/renewed), human-readable refs (BAIL-YYYY-NNN), IRL indexation tracking, deposit management, all lease types (residential, furnished, mobility, commercial)
- **IRL Auto-Update** — Automatic quarterly IRL fetch from INSEE SDMX API, DB-stored history with fallback to constants, rent revision detection with one-click apply, indexation notice PDF generation, integrated with daily scheduler
- **Rent & Financial Tracking** — Monthly rent auto-generation, payment recording, late fee calculation, charge management with categories and recurring tracking
- **Document Management** — Full CRUD with 27 categories, entity linking (tenant/property/lease/owner), status workflow, expiry tracking, file upload/download/preview, document request workflow
- **Document Import with AI** — Agentic workflow: upload → LLM analysis → entity matching → user review → confirm. Supports retry, delete, background analysis with auto-polling
- **État des Lieux (Inventory)** — Full CRUD with rooms/items hierarchy, photo attachments, signature capture, PDF generation (PDFKit), entry/exit comparison, pre-filled templates per property type
- **Notification System** — Multi-channel adapter pattern (ntfy.sh, Gotify, SMTP), configurable per channel, automatic triggers for key events, notification log
- **AI / LLM Integration** — Provider-agnostic (OpenAI/Anthropic/Mistral) via Vercel AI SDK v6, contextual chat assistant, lease analysis, letter drafting, document review, encrypted API key storage
- **French Legal Update Engine** — RSS monitoring (service-public.fr, ANIL, INC), change detection via content hashing, LLM-powered analysis, approval workflow (detected→reviewed→approved→applied), manual update entry
- **Reporting & Tax** — Annual income/charge reports per property, owner distribution reports, CSV export, dashboard KPIs, fiscal year management
- **AI Tax Assistant** — Tax regime auto-detection (micro-foncier, réel, SCI), deduction optimization, per-owner net taxable breakdown with SCI member distributions, LLM-powered tax guidance via AI assistant, missing deduction alerts, regime comparison with savings calculation
- **Hardened Tax Assistant** — Card-based proposal layout with color-coded priority borders, persistent proposals in DB with status tracking (active/snoozed/ignored/approved), snooze to future fiscal year, permanent ignore with restore capability, tabbed view (Active/Reportées/Ignorées), actionable proposals with action type/payload for one-click approval
- **Automated Late Payment Workflow** — Configurable 3-step escalation chain (Relance +5j, Mise en demeure +15j, Référé huissier +30j) tracked in `late_payment_escalations` DB table. `/late-payments` page with stats cards, active/resolved tabs, step progress indicators, advance/resolve actions. Integrated with daily scheduler and notification system
- **Correspondence & Letter Center** — Dedicated `/letters` page with 9 letter types (congé, relance, mise en demeure, quittance, etc.), AI-powered drafting via existing `draftLetter()`, manual creation mode, status lifecycle (draft → sent → acknowledged), SMTP email sending, entity linking (tenant/lease/property/owner), filterable list with status tabs
- **Security Deposit Timeline** — Visual timeline per lease showing deposit lifecycle: collection event, legal return deadline countdown (1 month full return / 2 months with deductions), itemized deductions CRUD (6 categories), auto-suggest from exit inventory damaged items, deposit return letter PDF with itemized deductions and signature blocks. Stats cards showing deposit amount, deductions total, net return, days remaining
- **Activity / Audit Log** — Global activity feed tracking all CRUD operations across entities (properties, tenants, leases, owners, documents, letters, rent payments). Lightweight log table with actor, action, entity, timestamp, detail summary. `logAction()` called from route handlers with user context. Dashboard "Recent Activity" section showing last 10 entries. Dedicated `/audit` page with filterable table (action type, entity type). 13 action types tracked: create, update, delete, activate, terminate, renew, collect/return deposit, upload, request, generate, send, acknowledge
- **Multi-tenant Email** — Send emails directly to tenants via existing SMTP config. 6 built-in templates (rent reminder, document request, lease notice, welcome, charge regularization, maintenance) with variable substitution ({tenantName}, {propertyAddress}, {rentAmount}, etc.). Email history per tenant with status tracking (sent/delivered/failed/replied). Manual reply tracking. HTML email rendering with LocaGest branding. "Emails" tab on tenant detail page with compose form, template selector, and email list. Stats per tenant (total, replied, failed). Audit-logged send/reply actions
- **Bilan Comptable** — Annual accounting reports per owner/SCI: compte de résultat (produits/charges), bilan simplifié (actif/passif), SCI member répartition, per-property detail, PDF export, AI integration via `get_bilan_comptable` tool
- **Dashboard** — Stats cards, financial overview, alerts (overdue rent, expiring docs, upcoming lease ends), recent activity
- **Global Search** — Search across all entity types from topbar
- **Settings** — App config, LLM provider/key/model, notification channel config, backup/restore, theme selection
- **Task Management** — CRUD with priority, status, entity linking, categories, user assignment
- **Backup & Restore** — One-click backup (DB + uploads as .json.gz), restore from backup file
- **Exhaustive Dev Seed** — Auto-seeds 16+ entity types on startup, idempotent, realistic French rental data (~1600 lines)
- **Cross-Page Tab Navigation** — Detail pages aggregate related resources in dedicated tabs: Property detail has a Documents tab (category badges, status, expiry, download links); Lease detail has Paiements tab (totals + payment history with quittance download) and États des lieux tab (entry/exit cards with compare link); Tenant detail has a Courrier tab (sent letters list). Each tab includes a "Voir dans [page]" deep link to the global filtered view
- **Vacancy Tracking** — Dashboard vacancy KPI and alerts. Computes vacant properties (no active lease) and lost revenue (last rent × months vacant since lease end). Dashboard shows "Biens vacants" stat card and a "1 bien vacant — perte estimée X €" alert in Actions requises. New `/api/v1/dashboard/vacant-properties` endpoint returns detailed vacant property list (days vacant, last rent, lost revenue). Property list shows "Vacant" badge on unoccupied cards. Property detail page shows Occupation stat (Loué/Vacant with tenant or date). Seed data includes a vacant Garage in Bordeaux for verification
- **Breadcrumb Navigation** — DaisyUI breadcrumbs on all 4 detail pages (property, tenant, lease, owner). Lease detail shows a 3-level breadcrumb (Baux / property / Bail · tenant) with clickable property level for cross-entity navigation
- **Compliance Calendar** — Mandatory deadline tracking for DPE (10yr), gas certificate, electric certificate, amiante (pre-1997 buildings only), lead/ERNT, insurance. Computes status from existing documents (valid/expiring/expired/missing). Dashboard alert in Actions requises showing expired/expiring/missing counts. New `/api/v1/dashboard/compliance` endpoint with per-property breakdown. Dashboard calendar shows compliance events with distinct "Conformité" type (secondary color). Skips amiante for buildings built 1997+
- **Rent Control Verification (Encadrement des Loyers)** — For properties in controlled zones (Paris, Lyon, Lille, Bordeaux, Montpellier, Grenoble), checks rent per m² against embedded loyer de référence / majoré / minoré tables by property type and room count. New `/api/v1/leases/:id/rent-control` and `/api/v1/leases/rent-control/check` endpoints. Lease detail page shows color-coded alert banner (error if over loyer majoré, warning if between reference and majoré, success if compliant, info if surface not yet set)
- **Keyboard Shortcuts** — GitHub-style `g` then letter navigation (g+d dashboard, g+p properties, g+l leases, etc.), `/` to focus search, `?` to show shortcuts help modal with all bindings listed. Ignores key presses when typing in form fields. Wired into Shell component via `useKeyboardShortcuts` hook
- **Data Export (CSV)** — Export all entity types (properties, tenants, leases, rent payments, charges) as CSV files. New `/api/v1/backup/export/:type` endpoints. Settings page gets "Import / Export" tab with per-entity download buttons. All amounts in euros (converted from internal cents)
- **Financial Projections** — Multi-year cash flow forecasting with IRL-based rent projections and charge growth assumptions. Per-property table showing current rent, net income, gross yield (on acquisition price), projected 3-year net, optimistic/pessimistic scenarios. Portfolio totals with average yield and vacancy risk estimate. New "Projections" tab on reports page
- **Energy Performance Tracking** — Loi Climat compliance monitoring. Classifies properties by DPE class (A-G) with status (compliant/at_risk/critical/unknown). Projects when F/G properties become unrentable (G → 2025, F → 2028, E → 2034). Dashboard alert when critical properties exist. Renovation urgency indicator. New `/api/v1/dashboard/energy` endpoint
- **Document OCR** — Text extraction from document images/PDFs via tesseract.js (lazy-loaded, optional dependency). Extracted text stored in new `text_content` column (migration 0011). Full-text search across all document contents via `/api/v1/documents/search-text`. Manual text entry via PUT endpoint. OCR button (ScanText icon) on each document row. Graceful degradation when tesseract.js not installed
- **E2E Test Suite** — Playwright tests covering critical user flows: authentication, CRUD, rent dashboard, IRL, charges, régularisation, documents, inventories, reports, tax assistant, bilan, legal updates, settings, user management, RBAC, sidebar grouping, cross-page tabs, breadcrumbs, vacancy tracking, dashboard alerts, collapsible sidebar, list quick actions, compliance calendar, rent control, keyboard shortcuts, data export. 148 tests across 9 spec files, runs via `pnpm e2e`
- **Dark Mode** — Theme toggle (light/dark/system) using DaisyUI themes
- **Mobile Responsive** — DaisyUI drawer sidebar, responsive grid layout