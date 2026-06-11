# LocaGest — Feature Roadmap

> Tracks planned vs implemented features.
> When a feature is implemented, move it to the "implemented" section and update FEATURES.md.

## Features to add

### High Priority
_(none remaining)_

### Medium Priority
- **E2E Test Suite** — Cypress/Playwright tests covering critical user flows: auth, CRUD for all entities, document upload, inventory wizard, report generation
- **Multi-tenant Email** — Send emails directly to tenants (rent reminders, document requests, lease notices) with templates

### Low Priority / Nice-to-have
- **Keyboard Shortcuts** — Global keyboard shortcuts for navigation, search, common actions
- **Auto-backup Scheduling** — Scheduled weekly backups with retention policy and auto-purge
- **Deployment Guide** — Docker setup, deployment instructions, environment configuration guide
- **Mobile App / PWA** — Progressive Web App with offline support for inventory photo capture
- **Document OCR** — Full OCR pipeline for scanned documents with text extraction and search indexing
- **Payment Integration** — Stripe/GoCardless integration for automated rent collection
- **Copropriété Management** — Track copropriété fees, votes, AG decisions, works planning
- **Energy Performance Tracking** — Monitor DPE evolution, alert on upcoming compliance deadlines (Loi Climat)
- **Guarantor Management** — Dedicated guarantor entity with documents, income verification, Visale integration
- **Data Import/Export** — Bulk import from spreadsheet, export all data as structured JSON/CSV

## Features implemented

- **Authentication & User Management** — Session-based auth, role-based access (admin/manager/viewer), dev quick-login, initial setup wizard
- **User Management with Owner Linking** — CRUD for app users, user-owner junction table linking users to owners (individual, SCI, indivision, company), admin user list page with owner linking, profile endpoint, seed data with realistic user-owner associations
- **Quittance de Loyer** — One-click rent receipt PDF generation per paid payment, legal format with landlord/tenant/property/payment details, download from rent page, monthly listing API
- **Charge Régularisation** — Annual charge settlement per lease, compare monthly provisions vs actual charges, detail table with category labels, PDF generation with legal wording, regularisable lease listing, `/regularisation` page
- **Dashboard Calendar View** — Monthly calendar on home page showing lease starts/ends, rent due dates, document expiries. Color-coded event types, month navigation, today highlight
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
- **Dark Mode** — Theme toggle (light/dark/system) using DaisyUI themes
- **Mobile Responsive** — DaisyUI drawer sidebar, responsive grid layout