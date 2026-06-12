# LocaGest — Feature Roadmap

> Tracks planned vs implemented features.
> When a feature is implemented, move it to the "implemented" section and update FEATURES.md.

## Features to add

### High Priority
- **Hardened Tax Assistant** — Redesign `/tax` page with card-based proposal layout (not plain text), add "ignore" (permanent dismiss) and "snooze" (postpone to next fiscal year) per proposal, add a dedicated tab for snoozed/ignored items, enhance AI accuracy with user-specific context, add actionable proposals that create pending actions (e.g. "switch to réel regime", "add missing deduction") with one-click approve to apply changes to app resources
- **Correspondence & Letter Center** — Dedicated `/letters` page to manage all tenant/owner correspondence. Build on existing `draftLetter()` AI service but add: template library (relance, mise en demeure, congé, quittance, attestation, etc.), per-letter status tracking (draft → sent → acknowledged), PDF generation, send history per tenant/lease, template variables auto-filled from lease/tenant/owner data, direct email sending via configured SMTP
- **Automated Late Payment Workflow** — Configurable escalation chain: payment overdue +5 days → auto-send relance (email/push), +15 days → generate mise en demeure PDF, +30 days → alert for huissier referral. Each step tracked with timestamp and status. Integrates with notification system and letter center

### Medium Priority
- **Multi-tenant Email** — Send emails directly to tenants (rent reminders, document requests, lease notices) with templates, email history per tenant, reply tracking
- **Security Deposit Timeline** — Visual timeline per lease showing deposit lifecycle: collection date, holding period, return deadline countdown (1 month full return / 2 months with deductions), auto-suggest deductions from exit inventory item costs, generate deposit return letter PDF with itemized deductions
- **Activity / Audit Log** — Global activity feed tracking all CRUD operations, user actions, system events (rent generated, IRL synced, notifications sent). Dashboard "Recent Activity" section, filterable by entity type/user/date. Lightweight implementation: log table with actor, action, entity, timestamp, diff summary
- **Compliance Calendar** — Dedicated tracking of mandatory deadlines: DPE renewal (10yr), gas certificate (6yr), electric certificate (6yr), amiante (buildings <1997), lead (ERNT), insurance renewal dates, lease anniversary notice periods. Auto-calculate next due dates from document expiry + property data. Show on dashboard calendar with distinct "compliance" event type
- **Rent Control Verification (Encadrement des Loyers)** — For properties in controlled zones (Paris, Lyon, Lille, Bordeaux, Montpellier, Grenoble, Bayonne/Pays Basque, Plaine Commune, Est Ensemble), verify that rent + charges fall within the legal rent reference range. Alert when setting a new lease rent above the zone median. Store zone reference data (loyers de référence, majorés, minorés) by commune and property type. Show compliance status on lease detail page
- **Vacancy Tracking** — Track property availability between leases. New property status "available" when no active lease. Dashboard vacancy rate KPI. Days-on-market counter. Track vacancy causes (between tenants, renovation, personal use). Financial impact: lost revenue calculation per vacant property

### Low Priority / Nice-to-have
- **Financial Projections** — Multi-year cash flow forecasting based on active leases, expected IRL increases, planned charge increases. Property-level ROI calculator (acquisition price, annual income, charges, net yield). Yield comparison dashboard across portfolio. Scenario modeling (what if rent increases by X%, what if property vacant for N months)
- **Keyboard Shortcuts** — Global keyboard shortcuts for navigation, search, common actions
- **Auto-backup Scheduling** — Scheduled weekly backups with retention policy and auto-purge
- **Deployment Guide** — Docker setup, deployment instructions, environment configuration guide
- **Mobile App / PWA** — Progressive Web App with offline support for inventory photo capture
- **Document OCR** — Full OCR pipeline for scanned documents with text extraction and search indexing
- **Payment Integration** — Stripe/GoCardless integration for automated rent collection
- **Copropriété Management** — Track copropriété fees, votes, AG decisions, works planning
- **Energy Performance Tracking** — Monitor DPE evolution, alert on upcoming compliance deadlines (Loi Climat). Track DPE class history, project when property will become unrentable (F/G classes → 2025/2028 Loi Climat deadlines), suggest energy renovation ROI
- **Guarantor Management** — Dedicated guarantor entity with documents, income verification, Visale integration
- **Data Import/Export** — Bulk import from spreadsheet, export all data as structured JSON/CSV
- **Tenant Portal** — Self-service tenant view: view lease, download quittances, submit maintenance requests, upload requested documents, view upcoming rent payments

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
- **Bilan Comptable** — Annual accounting reports per owner/SCI: compte de résultat (produits/charges), bilan simplifié (actif/passif), SCI member répartition, per-property detail, PDF export, AI integration via `get_bilan_comptable` tool
- **Dashboard** — Stats cards, financial overview, alerts (overdue rent, expiring docs, upcoming lease ends), recent activity
- **Global Search** — Search across all entity types from topbar
- **Settings** — App config, LLM provider/key/model, notification channel config, backup/restore, theme selection
- **Task Management** — CRUD with priority, status, entity linking, categories, user assignment
- **Backup & Restore** — One-click backup (DB + uploads as .json.gz), restore from backup file
- **Exhaustive Dev Seed** — Auto-seeds 16+ entity types on startup, idempotent, realistic French rental data (~1600 lines)
- **E2E Test Suite** — Playwright tests covering critical user flows: authentication (login/logout/dev quick-login/email form), CRUD for owners/properties/tenants/leases, rent dashboard (stats/filters/pointing/quittance), IRL history & revisions, charges CRUD & filtering, charge régularisation, documents (upload/import IA/filters), inventories (filters/create/detail), reports tabs, tax assistant, bilan comptable, legal updates, settings (AI/backup), user management, role-based access control (viewer restrictions). 92 tests across 6 spec files, runs via `pnpm e2e`
- **Dark Mode** — Theme toggle (light/dark/system) using DaisyUI themes
- **Mobile Responsive** — DaisyUI drawer sidebar, responsive grid layout