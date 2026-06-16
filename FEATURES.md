# LocaGest — Feature Documentation

> Single source of truth for the application's feature set.
> **MUST be updated whenever a feature is added, modified, or removed.**
> Last updated: 2026-06-10

---

## Authentication & User Management

### Login / Logout
- Session-based authentication with bcryptjs password hashing
- Cookie sessions (not JWT)
- Login page with email + password form
- Dev-only quick-login buttons for admin, manager, and viewer roles
- Logout clears session and redirects to `/` (not `/login`)

### Initial Setup
- First-run setup page (`/setup`) creates the initial admin user
- Only accessible when no users exist in the database

### User Roles (RBAC)
- **admin**: Full access to all features, user management
- **manager**: CRUD operations, view reports
- **viewer**: Read-only access

### Demo Accounts (dev only)
| Email | Password | Role |
|---|---|---|
| admin@locagest.fr | Test1234! | admin |
| manager@locagest.fr | Test1234! | manager |
| viewer@locagest.fr | Test1234! | viewer |

### User-Owner Linking
- **Junction table `user_owners`**: Links app users to owners (individual, SCI, indivision, company)
- A user linked to an SCI/indivision owner is treated as a member of that entity
- A user linked to an individual owner represents that person
- **Admin user list**: `/users` page with full CRUD — create users, edit roles, delete, link owners
- **Owner linking UI**: Per-user checkbox list of all owners, with save action
- **Profile endpoint**: `GET /api/v1/auth/session` now returns the user profile with linked owners
- **API**: `GET /api/v1/auth/users` returns users with linked owners, `PUT /api/v1/auth/users/:id/owners` sets owner links, `GET /api/v1/auth/users/:id` gets single user with owners, `PUT /api/v1/auth/profile` updates current user profile
- **Seed data**: admin linked to all 5 owners, manager linked to Pierre Dupont + SCI Parisienne, viewer linked to SCI Parisienne + Sophie Martin

### Quittance de Loyer
- **One-click PDF generation**: Download quittance (rent receipt) for any paid payment directly from the rent payments table
- **Legal quittance format**: Full PDF with landlord info, tenant info, property address, payment breakdown (rent + charges), total paid, payment date and method, legal wording, signature area
- **Smart filtering**: Only shows download button for payments with 'paid' status
- **API**: `GET /api/v1/quittances/:paymentId` (JSON data), `GET /api/v1/quittances/:paymentId/pdf` (PDF download), `GET /api/v1/quittances/month/:year/:month` (list paid payments for a month)
- **PDF contents**: Header with period and lease ref, landlord/tenant/property blocks, payment detail table (rent hors charges + provision pour charges), legal quittance text, signature placeholder

---

## Owner Management

### Owner Types
- **Individual** (`individual`): Single person owner
- **SCI** (`sci`): Société Civile Immobilière with members and share distribution
- **Company** (`company`): Corporate owner
- **Indivision** (`indivision`): Joint ownership by multiple people

### Owner Features
- Full CRUD (create, read, update, delete)
- Each owner has: name, email, phone, address, SIRET, capital social, notes
- **SCI members**: Nested management of members with name, type (`associe`/`gerant`), parts sociales, ownership percentage
- Owner list page with search and filtering
- Owner detail page with tabs for info, SCI members, documents

---

## Property Management

### Property Features
- Full CRUD with detailed fields: name, full address (street, complement, city, postal code, country), type, surface (m²), rooms, bedrooms, floor, building year
- **Diagnostics**: DPE class + date, gas emission class, cadastral reference, lot de copropriété
- **Third-party management**: `managedByThirdParty` flag with manager name, contact, fees percentage

### Property Types
- Apartment, House, Garage, Parking, Commercial, Studio

### Multi-Owner Support
- Properties can have multiple owners with ownership percentages
- Property-Owner junction table tracks: ownership %, acquisition date, purchase price, primary owner flag
- **Ownership repartition**: Visual bar chart showing owner breakdown, with SCI/indivision members expanded into individual shares

### Property Display
- Card grid list view with key stats
- Detail page with tabs: Info, Leases, Documents, Inventories, Charges
- Owner names shown in property list and detail

---

## Tenant Management

### Tenant Features
- Full CRUD with: first name, last name, email, phone, birth date, nationality, address
- **Financial**: Employer, annual income (cents)
- **Guarantor**: Name, email, phone
- Notes field
- Tenant list with search and filtering
- Detail page with tabs: Info, Leases, Documents

---

## Lease Management

### Lease Types
- Residential (bail vide): 3-year term, 6-month notice
- Residential furnished (bail meublé): 1-year term, 1-month notice
- Mobility (bail mobilité): 1–10 months, 1-month notice
- Commercial (bail 3/6/9): 9-year term, 6-month notice

### Lease Lifecycle
```
Draft → Active → Terminated
                 → Renewed (new lease created)
```

### Lease Features
- Full CRUD with: property, tenant, type, status, start/end dates
- **Financial**: Monthly rent (cents), charges provision (cents), deposit amount (cents)
- **Deposit tracking**: Status (pending/collected/returned/partially_returned), return date
- **Payment day**: Day of month for rent due date (1–31)
- **Rent indexation**: IRL-based with indexation type, last indexation date and rate
- **Third-party management**: Manager name and fees percentage
- **Termination**: Date and reason tracking
- **Human-readable reference**: Auto-generated `BAIL-YYYY-NNN` format (e.g., `BAIL-2024-001`), unique per year

### Lease Display
- Filtered list by status (active, draft, terminated, all)
- Detail page with timeline of lifecycle events
- leaseRef shown in documents, inventories, and other associations

---

## Rent & Financial Tracking

### Rent Payments
- Monthly rent tracking per lease
- Fields: period (year + month), expected rent, expected charges, total expected, amount paid, paid date, payment method
- **Payment methods**: Virement, chèque, CB, cash, prélèvement
- **Payment status**: Pending, partial, paid, late, cancelled
- **Late fee calculation**: Automatic based on legal interest rate

### Auto-Generated Rent
- Monthly pending rent payments auto-generated for all active leases

### Charges & Expenses
- Full CRUD with: property, optional lease link, category, description, amount, date
- **Charge categories**: Electricity, gas, water, internet, insurance, property tax, housing tax, copropriété fees, maintenance, repair, management fees, DPE, other
- **Deductibility tracking**: `isDeductible` flag
- **Recurring charges**: `isRecurring` with recurrence period (monthly/quarterly/annual)
- **Paid-by tracking**: Owner, tenant, or manager

### Rent Dashboard
- Monthly overview with payment status for each lease
- Quick payment recording
- Alerts for overdue payments

---

## IRL — Indice de Référence des Loyers

### IRL Auto-Update
- **Automatic quarterly fetch** from INSEE SDMX API (series `001515333`)
- Parses XML response, extracts quarterly IRL values (2023–present)
- Stores all IRL values in `irl_history` database table with `quarter`, `value`, `source`, `fetchedAt`
- Falls back to hardcoded `IRL_BASE` constants in `packages/shared` when DB is empty
- **Integrated with scheduler**: IRL values auto-sync daily alongside other scheduled checks
- **Manual fetch**: Admin can trigger immediate sync from the IRL management page

### IRL History
- All stored IRL values displayed in a table with quarter, value, and year-over-year variation
- Seeded with 13 quarters of real INSEE data (2023-T1 through 2026-T1)
- Supports both `insee` (fetched) and `manual` source tracking

### Rent Indexation (Révision de Loyer)
- Automatic detection of leases eligible for annual rent revision (IRL-indexed, active, not yet revised this anniversary)
- **Revision preview**: Shows current rent, new IRL, new calculated rent, increase amount and percentage
- **One-click apply**: Updates the lease rent amount, records the indexation date and rate
- **Indexation formula**: `newRent = round(currentRent × newIRL / oldIRL)`
- Revision date calculated from lease start date anniversary

### Indexation Notice PDF
- Generates a professional PDF notice letter for rent indexation
- Includes: landlord/tenant info, property address, lease reference, IRL calculation detail, old/new rent amounts
- Legal reference to article 17-1 of the 1989 law
- Downloadable from the revision card in the IRL management page

### IRL Management Page
- Stats bar: latest IRL value + quarter, count of eligible leases, average increase percentage
- **History tab**: Table of all IRL values with year-over-year variation badges
- **Revisions tab**: Cards for each eligible lease with current/new rent, IRL detail, apply and PDF download buttons
- "Mettre à jour depuis l'INSEE" button for manual IRL sync
- Located at `/irl` in sidebar under "IRL / Révisions"

---

## Document Management

### Document Features
- Full CRUD with file upload (multipart, disk storage)
- **Entity linking**: Documents are associated to a tenant, property, lease, or owner
- **27 document categories**:
  - Identity: `id_card`, `passport`
  - Income: `proof_of_income`, `employer_certificate`, `tax_notice`
  - Insurance: `insurance_policy`, `attestation`
  - Lease: `contract`, `addendum`, `notice`, `quittance`
  - Property diagnostics: `dpe`, `amiante`, `plomb`, `gas_certificate`, `electric_certificate`, `ernt`, `carrez`
  - Corporate: `statuts`, `kbis`
  - Inventory: `etat_des_lieux`
  - Other: `guarantor_id`, `guarantor_income`, `other`
- **Status workflow**: Valid → Expired → Pending → Requested
- **Expiry tracking**: Auto-detect expiring/expired documents, flag them
- **File operations**: Upload, download, preview
- Document list with filters by entity, category, status, expiry

### Document Request Workflow
- Request documents from tenants (creates a document with status `requested`)
- Tracks: requested date, received date
- Expiring document reminders via notification system

### Document Import with AI
- **Agentic workflow**: Upload a file (PDF, image, text) → LLM analyzes it → user reviews → confirms to create linked document
- **Analysis pipeline**:
  1. Upload file to `data/uploads/import/`
  2. Background LLM analysis identifies document type, extracts key data (parties, dates, amounts)
  3. AI suggests entity matching (tenant, property, owner, or lease by name/reference)
  4. User reviews AI analysis: summary, confidence score, key observations, extracted data JSON
  5. User confirms with pre-filled form (entity type, entity, category, label, expiry date)
  6. Creates a properly linked document in the system
- **Import job statuses**: `pending` → `analyzing` → `review` → `confirmed` / `failed`
- **Recovery**: Retry failed jobs, delete jobs
- **Auto-polling**: Frontend polls every 2 seconds during analysis
- Requires LLM configured in settings (provider + API key)

---

## État des Lieux (Inventory Reports)

### Inventory Features
- Full CRUD linked to a lease
- **Types**: Entry (entrée), Exit (sortie), Intermediate
- **Status workflow**: Draft → In Progress → Completed → Signed
- **Rooms and items**: Hierarchical structure — inventory → rooms → items
- **Room types**: Living room, kitchen, bedroom, bathroom, toilet, entrance, balcony, garage, other
- **Item assessment**: Name, type (wall, floor, ceiling, window, door, fixture, appliance, furniture, other), condition (good/fair/poor/new/damaged), description, repair flag, repair cost estimate
- **Photo attachments**: Upload photos per room/item
- **Signature capture**: Canvas-based landlord + tenant signatures (base64)
- **PDF generation**: Professional PDF via PDFKit with standardized layout

### Pre-filled Templates
- Default rooms/items per property type:
  - Studio: Pièce principale, Cuisine, Salle de bain, WC, Entrée
  - T2: Salon, Chambre, Cuisine, Salle de bain, WC, Entrée
  - T3: Salon, Cuisine, Chambre 1, Chambre 2, Salle de bain, WC, Entrée
  - T4+: Dynamically add rooms
  - House: Add Garage, Jardin, Cave

### Entry/Exit Comparison
- Side-by-side comparison of entry vs exit état des lieux
- Highlights items where condition degraded
- Repair cost estimates

---

## Notification System

### Notification Channels (Adapter Pattern)
- **ntfy.sh**: Push notifications via HTTP API (configurable URL, topic, token)
- **Gotify**: Push notifications via HTTP API (configurable URL, token)
- **Email (SMTP)**: Via nodemailer (configurable host, port, user, pass, from address)
- Unified adapter interface — easy to add new channels

### Notification Configuration
- Settings page with per-channel enable/disable and configuration
- Notification config stored in DB as JSON

### Automatic Notification Triggers
| Trigger | Default Channel |
|---|---|
| Rent payment overdue (+5 days) | Email + Push |
| Document expiring in 30 days | Push |
| Document expired | Email + Push |
| Lease ending in 3 months | Push |
| New legal update detected | Push |
| Task due tomorrow | Push |

### Notification Log
- History of all sent notifications with channel, type, recipient, status, timestamp
- Filterable log page in settings

---

## AI / LLM Integration

### Provider Support
- **OpenAI** (GPT-4, GPT-3.5, etc.)
- **Anthropic** (Claude)
- **Mistral**
- Provider-agnostic via Vercel AI SDK v6

### AI Chat Interface
- Conversational assistant for rental management questions
- Context-aware: injects current user's property/lease/tenant data
- French rental law knowledge base
- Conversation history persisted in DB

### AI Use Cases
- **Lease analysis**: Summarize lease, flag issues, suggest clauses
- **Rent estimation**: Compare rent with market data
- **Document review**: Analyze uploaded documents, extract key info
- **Legal question answering**: Answer French rental law questions
- **Letter drafting**: Generate official French letters (congé, relance, mise en demeure, quittance, etc.)
- **Document import**: AI-powered document analysis and entity matching

### LLM Settings
- Configurable via UI: provider selection, API key (encrypted at rest with AES-256-GCM), model selection
- Settings stored encrypted in `settings` table

---

## French Legal Update Engine

### Legal Sources
- RSS feeds from: service-public.fr, ANIL (anil.org), INC (inc-conso.fr)
- Manual entry of legal updates

### Monitoring Workflow
1. **Scrape** RSS feeds on schedule or manual trigger (`/api/v1/legal/check`)
2. **Detect changes** via SHA-256 content hashing against stored versions
3. **LLM analysis** of detected changes: summarize, assess impact, generate recommendations
4. **Create legal update** with status `detected`
5. **User review**: View change details, AI analysis, approve or dismiss
6. **Apply**: If approved, create tasks, update documents

### Legal Update Status Workflow
```
Detected → Reviewed → Approved → Applied
                   → Dismissed
```

### Legal Categories
Rent, deposit, eviction, maintenance, insurance, tax, DPE, lease type, other

### Impact Levels
Info, Minor, Major, Critical

### Legal Update UI
- Dashboard with table, filters (status, category, impact, source)
- Detail modal with full analysis and AI recommendations
- Bulk actions (approve, dismiss)
- Manual update entry form
- Statistics (counts by status, source)

---

## Reporting & Tax

### Annual Reports
- Per-property rental income summary with year filter
- Charge summary with category breakdown
- Deductible vs non-deductible charge classification

### Owner Distribution Reports
- Per-owner income/charges/net calculated based on ownership percentage
- SCI-specific reports with member share distribution

### Tax Preparation
- CSV export for tax filing (2044 format)
- Fiscal year management with year selector

### AI Tax Assistant
- **Tax regime auto-detection**: Automatically detects micro-foncier (< 15 000 €), réel, SCI à l'IR, SCI à l'IS based on owner type and income
- **Regime comparison**: Side-by-side comparison of micro-foncier (30% abattement) vs réel (actual charges) with optimal choice highlighted
- **Per-owner breakdown**: Net taxable income per owner with ownership percentage calculations
- **SCI member distributions**: Per-member share of income, charges, and net taxable for SCI owners
- **Missing deduction detection**: Alerts when deductible charge categories (taxe foncière, insurance, management fees, etc.) have no entries
- **Optimization suggestions**: Priority-ranked recommendations for regime changes, missing deductions, SCI rebalancing
- **Persistent proposals**: Tax recommendations persisted in `tax_proposals` DB table with status tracking (active/snoozed/ignored/approved)
- **Snooze**: Postpone a proposal to a future fiscal year with year selector
- **Ignore**: Permanently dismiss a proposal (until manually restored)
- **Restore**: Reactivate previously snoozed or ignored proposals
- **Card-based proposal layout**: Color-coded priority borders (error/warning/info), type icons, potential saving amounts
- **Tabbed proposal view**: Active proposals, Reportées (snoozed), Ignorées (ignored) with per-tab counts
- **Dedicated dashboard**: `/tax` page with summary cards, proposal tabs, owner expandable cards, per-property tables, SCI distribution tables
- **AI integration**: `get_tax_summary` tool in AI assistant provides full fiscal context — ask the AI about your tax situation and get data-driven answers
- **API**: `GET /api/v1/tax/optimization?year=YYYY` returns full optimization report, `GET /api/v1/tax/proposals?year=YYYY&status=active|snoozed|ignored`, `POST /api/v1/tax/proposals/:id/snooze`, `POST /api/v1/tax/proposals/:id/ignore`, `POST /api/v1/tax/proposals/:id/restore`

### Bilan Comptable
- **Compte de résultat**: Produits (loyers encaissés, pénalités de retard) and charges déductibles (by category) with totals and résultat net
- **Bilan simplifié**: Actif (dépôts de garantie détenus) and Passif (capital social, résultat de l'exercice) with totals
- **Répartition SCI**: For SCI/indivision owners, per-member quote-part of résultat based on ownership percentage
- **Détail par bien**: Per-property gross rent, deductible charges, net result, and charge breakdown by category
- **Ownership % calculations**: All amounts prorated by ownership percentage for multi-owner properties
- **PDF export**: Full bilan comptable PDF with all sections — downloadable from `/bilan` page
- **AI integration**: `get_bilan_comptable` tool (14th AI tool) provides full accounting context to the AI assistant
- **Dedicated dashboard**: `/bilan` page with year/owner selectors, summary cards, tabbed sections (compte de résultat, bilan, répartition, détail par bien)
- **API**: `GET /api/v1/bilan?year=YYYY&ownerId=ID`, `GET /api/v1/bilan/pdf?year=YYYY&ownerId=ID`, `GET /api/v1/bilan/owners`

### Dashboard Widgets
- Stats cards: total properties, active leases, monthly revenue, occupancy rate
- Category breakdown charts for charges
- KPIs: late payments, expiring documents, upcoming lease ends

### Export
- CSV download endpoint (`/api/v1/reports/export-csv`)
- PDF reports via existing PDF service

---

## Dashboard

### Homepage Dashboard
- Stats cards: properties count, active leases, monthly revenue, occupancy rate
- Financial overview: revenue trend, payment status summary
- Alerts: overdue payments, expiring documents, upcoming lease ends, pending tasks
- Recent activity feed

### Global Search
- Search across owners, properties, tenants, leases, and documents
- Search bar in topbar
- Results with entity type icons and direct links

---

## Settings

### Application Settings
- App name, locale, currency configuration

### LLM Settings
- Provider selection (OpenAI / Anthropic / Mistral)
- API key (encrypted with AES-256-GCM)
- Model selection

### Notification Settings
- Per-channel configuration (ntfy, Gotify, SMTP)
- Enable/disable per channel
- Test notification sending

### Backup & Restore
- **Backup**: One-click creates `.json.gz` containing DB + uploads + manifest
- **Restore**: Upload backup file to restore entire system
- Backup API: `POST /backup/create`, `POST /backup/restore`, `GET /backup/info`

### UI Preferences
- Theme selector: Light, Dark, System (DaisyUI themes)
- Mobile responsive via DaisyUI drawer

---

## Task Management

### Tasks
- Full CRUD with: title, description, due date, priority (low/medium/high/urgent), status (pending/in_progress/done/cancelled)
- **Entity linking**: Optional link to any entity (property, lease, tenant, owner, document, inventory)
- **Categories**: Administrative, maintenance, legal, financial, document, other
- **Assignment**: Tasks can be assigned to users
- Task list with filters and sorting

---

## Background Jobs

### Scheduled Jobs
- **Rent generation**: Auto-generate monthly pending rent payments
- **Document expiry**: Check and flag expiring/expired documents
- **Legal monitoring**: Periodic RSS feed check for legal changes

### Job Management
- Manual trigger via API endpoints
- Job scheduler runs in-process (no Redis)

---

## UI/UX

### Layout
- **Sidebar**: Thematic grouped navigation — Accueil (Tableau de bord), Patrimoine (Propriétés, Propriétaires, Baux), Locataires, Finances (Loyers, Charges, Opérations financières), Documents (Documents, États des lieux, Correspondance), Intelligence (Assistant IA), Analyses (Rapports, Réglementation), Administration (Utilisateurs, Journal d'activité, Paramètres). Active page highlighted with primary color left border. Collapsible group titles with chevron icons; active group auto-expands. "Impayés" merged into Loyers as "Contentieux" tab. "Bilan comptable" merged into Rapports as tab. "IRL" and "Régularisation" merged into "Opérations financières" page. "Assistant fiscal" merged into Assistant IA as "Propositions fiscales" tab

### Action-Oriented Dashboard Alerts
Dashboard surfaces a dedicated "Actions requises" section with color-coded alert cards for:
- Late payments requiring collection (link to Loyers)
- Documents expiring within 30 days — DPE, diagnostics, insurances (link to Documents)
- Active leases ending within 30 days — prepare congé or renewal (link to Baux)
- Pending payments needing pointage this month (link to Loyers)
Empty state shows "Aucune action requise" success alert when everything is on track

### Page Consolidations
Multiple standalone pages merged into tab-based hubs for reduced navigation:
- **Impayés** → "Contentieux" tab in Loyers page
- **Bilan comptable** → "Bilan comptable" tab in Rapports page
- **IRL / Révisions + Régularisation** → unified "Opérations financières" page with 2 tabs (URLs `/irl`, `/regularisation` redirect)
- **Assistant fiscal** → "Propositions fiscales" tab in Assistant IA page (URL `/tax` redirects)

### Quick Actions on Lists
- **Lease list rows**: Pointer le loyer (icon), Contrat PDF download (icon), Détails
- **Tenant list rows**: mailto email link (icon), Détails

### Vacancy Tracking
Surfaces properties without an active lease so they don't go unnoticed:
- **Dashboard**: "Biens vacants" stat card showing count of unoccupied properties
- **Actions requises**: When > 0 vacant, an alert card with lost revenue estimate (`last rent × months vacant since lease end`) and a deep link to the properties list
- **Property list**: "Vacant" badge on unoccupied property cards
- **Property detail**: Occupation stat showing "Loué" (with tenant name) or "Vacant" (with date since vacant)
- **API**: `/api/v1/dashboard/vacant-properties` returns full vacant property list with last rent, days vacant, and lost revenue
- **Seed data**: Garage Bordeaux — Chartrons (vacant since previous tenant left) for verification

### Compliance Calendar
Tracks mandatory legal deadlines for property diagnostics and insurances:
- **Dashboard alert**: "Actions requises" section shows expired/expiring/missing compliance items with counts
- **Calendar**: Compliance events appear on the dashboard calendar with distinct secondary color and ShieldCheck icon
- **Categories tracked**: DPE (10yr), gas certificate, electric certificate, amiante (skipped for buildings ≥1997), lead/ERNT, ERP, insurance/PNO
- **Status computation**: Derived from existing document expiry dates — valid (no expiry or far future), expiring (≤90 days), expired (past), missing (no document uploaded)
- **API**: `GET /api/v1/dashboard/compliance?months=3` returns per-property item breakdown sorted by urgency

### Rent Control Verification (Encadrement des Loyers)
Checks rent compliance against legal reference values in controlled zones:
- **Controlled zones**: Paris (75001-75020), Lyon (69001-69009), Lille, Bordeaux, Montpellier, Grenoble
- **Reference data**: Embedded loyer de référence / majoré / minoré tables by city, property type (apartment, house, garage, parking, commercial), and room count (T1-T4+)
- **Lease detail**: Color-coded alert banner showing compliance status — error (over loyer majoré), warning (between reference and majoré), success (under reference), info (surface not set)
- **Lease create form**: Real-time compliance warning appears below the rent amount field when a property in a controlled zone is selected
- **API**: `GET /api/v1/leases/:id/rent-control` and `POST /api/v1/leases/rent-control/check` for ad-hoc verification

### Cross-Page Tab Navigation
Detail pages aggregate related resources in dedicated tabs, reducing context switching:
- **Property detail** → Documents tab (lists all documents linked to property with category labels, status badges, expiry dates, and download links) + Finances tab (annual rent income, charges, collection rate, net cashflow with year selector)
- **Lease detail** → Paiements tab (payment history table with totals, status, quittance download) + États des lieux tab (entry/exit cards with compare link)
- **Tenant detail** → Courrier tab (sent letters list with type, date, status)
Each tab includes a "Voir dans [page]" link to navigate to the global filtered view for deeper actions

### Breadcrumbs
Detail pages (property, tenant, lease, owner) show breadcrumb navigation above the title:
- Property: "Propriétés / [name]"
- Tenant: "Locataires / [name]"
- Lease: "Baux / [property name] / Bail · [tenant name]" (3-level with property link)
- Owner: "Propriétaires / [name]"
Replaces the previous back-arrow button. Each level is clickable for quick navigation back to the parent list or related entity
- **Topbar**: App name, global search, theme toggle, user avatar with role badge, logout
- **Responsive**: DaisyUI drawer for mobile, responsive grid for all pages

### Design System
- DaisyUI v5 components only (no custom CSS)
- Theme: Light (default), Dark, System
- Icons: Lucide React
- All text in French
- Date/number formatting with `date-fns` French locale

### Form Patterns
- React Hook Form + Zod resolver for all forms
- DaisyUI form components (input, select, textarea, file-input, toggle)
- Inline validation with French error messages
- Modal-based create/edit forms
- All money inputs in euros with automatic cents conversion (no centimes input)

### Loading States
- TanStack Query loading/error/empty state handling on all data pages
- DaisyUI skeleton and loading components

---

## Lease Document Generation

### Auto-Generated Lease Contracts
- One-click contract PDF generation from lease detail page (Actions tab)
- Assembles landlord (owner), tenant, property, and lease data automatically
- Clause library with 9+ mandatory articles:
  - Article 1: Parties (bailleur + locataire details)
  - Article 2: Objet du contrat (property description with DPE, surface, cadastral ref)
  - Article 3: Durée (type-specific: 3yr residential, 9yr commercial, 10mo mobility)
  - Article 4: Loyer et charges (rent, provisions, payment day, IRL indexation)
  - Article 5: Dépôt de garantie (amount, restitution rules)
  - Article 6: Usage des lieux
  - Article 7: État des lieux
  - Article 8: Charges et réparations
  - Article 9: Assurance
  - Article 10: Mandataire (if third-party managed)
  - Clauses particulières (custom notes from lease)
  - Signature blocks for landlord and tenant
- Supports all lease types: residential, commercial, seasonal, mobility
- API: `GET /leases/:id/contract/pdf`, `POST /leases/:id/generate-contract`
- PDF stored in `data/pdfs/`, generated on-demand

---

## Charge Régularisation

### Annual Charge Settlement
- Page: `/regularisation` — compares monthly provisions vs actual charges per lease
- Lists all active leases with `chargesAmount > 0` (regularisable)
- Computes per-year comparison:
  - **Provisions**: sum of `chargesAmount` from rent payments for the year
  - **Actual charges**: sum of charges for the property in the year
  - **Difference**: tenant owes (positive) or landlord owes (negative)
- Detail view with charge breakdown table, category labels, amounts
- PDF generation: legal letter with summary + line-by-line charge detail
- API: `GET /regularisation/leases?year=`, `GET /regularisation/:leaseId?year=`, `GET /regularisation/:leaseId/pdf?year=`

---

## Dashboard Calendar View

### Calendar Tabs (3 views)
- **Month view** (default): Full monthly grid with day cells showing events, today highlighted, "+N autres" overflow
- **Year view**: 12 mini-month grids (Jan-Dec) with colored dot indicators for events, year navigation
- **Upcoming Events view**: Chronological list split into "À venir" (future) and "Passés" (past, dimmed), year navigation

### Event Types (color-coded)
- **Début bail** (blue/info): lease start dates
- **Fin bail** (orange/warning): lease end dates
- **Loyer** (green/success): rent due dates (5th of each month)
- **Expiration** (red/error): document expiry dates

### Calendar Navigation
- Previous/next arrows adapt to current view (month vs year navigation)
- Period label: "Juin 2026" (month), "2026" (year/upcoming)
- Legend bar at bottom shows all event types with color indicators
- API: `GET /dashboard/calendar?start=&end=` supports arbitrary date ranges

---

## Dev Seed Data

### Auto-Seeding
- Runs automatically on server startup in non-production environments
- Idempotent — each section checks if data already exists before inserting
- Located at `apps/server/src/services/seed.ts` (~1600 lines)

### Seed Data Coverage (17+ entity types)
| Entity | Count | Notes |
|---|---|---|
| Users | 3 | admin, manager, viewer |
| User-Owner Links | 9 | admin→all, manager→2, viewer→2 |
| Owners | 5 | 2 individuals, 2 SCI, 1 company |
| SCI Members | 5 | Members with share distribution |
| Properties | 5 | T2 Paris, T3 Lyon, Studio Marseille, Maison Lyon, Local commercial |
| Tenants | 5 | French and international tenants |
| Leases | 7 | All types: residential, commercial, mobility; various statuses |
| Rent Payments | ~80 | 12 months × 7 leases, various payment statuses |
| Charges | ~20 | Multiple categories per property |
| Inventories | 2 | Entry and exit with rooms, items, photos |
| Documents | 20+ | All categories linked to various entities |
| Document Import Jobs | 2 | One confirmed, one in review |
| IRL History | 13 | Quarterly values 2023-T1 through 2026-T1 (real INSEE data) |
| Tasks | 5 | Various priorities and categories |
| Legal Updates | 3 | Detected, reviewed, applied statuses |
| Notifications Config | 3 | ntfy, Gotify, SMTP configs |
| AI Conversations | 2 | With message history |
| Settings | 10+ | All configurable settings |

### Human-Readable References in Seed
- All 7 leases have leaseRef: BAIL-2023-001, BAIL-2023-002, BAIL-2024-001 through BAIL-2024-005

---

## E2E Test Suite

### Setup
- Playwright with Chromium browser
- Config: `playwright.config.ts` at repo root
- Auto-starts dev server (`pnpm dev`) before tests
- Scripts: `pnpm e2e` (headless), `pnpm e2e:ui` (interactive)

### Test Coverage (148 tests across 9 spec files)
- **Authentication** (`e2e/auth.spec.ts`): 8 tests
  - Login form visibility for unauthenticated users
  - Dev quick-login buttons (3 roles: admin, manager, viewer)
  - Email/password form login
  - Invalid credentials error display
  - Logout via avatar dropdown
- **CRUD** (`e2e/crud.spec.ts`): 11 tests
  - Owners: list, creation modal, detail view
  - Properties: list, creation modal, detail view
  - Tenants: list, creation modal, detail view
  - Leases: list, detail view
- **Financial** (`e2e/financial.spec.ts`): 16 tests
  - Rent dashboard: stats cards, filters (lease/year/month/status), payments table, generate monthly modal, record payment (Pointer), quittance download
  - IRL: history tab with INSEE data, fetch button, revisions tab
  - Charges: list, filters (property/category), creation modal, table rendering
  - Régularisation: page rendering, year selector, regularisable leases
- **Documents & Inventories** (`e2e/documents-inventories.spec.ts`): 13 tests
  - Documents: list, status/category filters, upload modal, import IA modal
  - Inventories: list, filters (lease/type/status), creation modal, detail view
- **Features** (`e2e/features.spec.ts`): 23 tests
  - Reports: overview tab, per-property breakdown, per-owner breakdown
  - Tax assistant: page rendering, owner tax summaries
  - Bilan comptable: page rendering, owner selector
  - Legal updates: page rendering, source refresh, seed data listing
  - Settings: AI tab (LLM config), backup tab
  - User management: list with roles, create button, expand linked owners
  - Role-based access: viewer read-only pages, viewer cannot create owners
- **Navigation** (`e2e/navigation.spec.ts`): 23 tests
  - Rent dashboard and charges page rendering
  - Dashboard: heading, stats cards, calendar tabs (Month/Year/Events), navigation arrows, legend
  - Direct navigation to 8 routes
  - Sidebar link navigation between pages
  - Sidebar thematic group titles (Patrimoine, Finances, Documents, Administration)
  - Cross-group sidebar navigation (Patrimoine → Finances → Documents → Administration)
  - Global search input interaction
  - Settings and Documents page rendering

## Late Payment Escalation Workflow

Dedicated `/late-payments` page tracking overdue rent with an automated 3-step escalation chain.

### Escalation Steps
1. **Relance (Reminder)** — Payment overdue +5 days. Friendly but firm reminder to pay within 8 days.
2. **Mise en demeure (Formal notice)** — Payment overdue +15 days. Registered letter citing Articles 7 a) and b) of the July 6, 1989 law.
3. **Référé huissier (Bailiff referral)** — Payment overdue +30 days. Alert for huissier referral.

### Backend
- **DB table**: `late_payment_escalations` with status tracking per overdue payment
- **Service** (`services/late-payment-escalation.ts`):
  - `refreshEscalations()` — Detect late payments, create escalation records, update days overdue / amounts / step
  - `advanceEscalation()` — Manually push an escalation to the next step
  - `resolveEscalation()` — Mark as resolved (payment received)
  - `getEscalationStats()` — Aggregate totals: amount owed, penalties, count by step
- **API routes** (`routes/late-payments.ts`):
  - `GET /api/v1/late-payments` — Active escalations with stats
  - `GET /api/v1/late-payments/resolved` — Resolved escalations
  - `POST /api/v1/late-payments/refresh` — Detect + update escalations
  - `POST /api/v1/late-payments/:id/advance` — Advance to next step
  - `POST /api/v1/late-payments/:id/resolve` — Mark as resolved
  - `GET /api/v1/late-payments/thresholds` — Escalation day thresholds
- **Scheduler**: `refreshEscalations()` runs daily with other scheduled checks

### Frontend
- Stats cards: total owed, penalties, count by escalation step
- "En cours" / "Résolus" tabs
- Escalation cards with:
  - Property name, tenant name, period
  - Color-coded border by step severity (warning → error)
  - Amount owed + penalties
  - Step progress indicator (checkmarks for completed steps, arrow for current)
  - "Passer à [next step]" and "Résolu" action buttons
- Sidebar nav: "Impayés" in Finances group (AlertTriangle icon)

## Correspondence & Letter Center

Dedicated `/letters` page to manage all tenant/owner correspondence with AI-powered drafting.

### Letter Lifecycle
- **Draft** → **Sent** → **Acknowledged** / **Cancelled**
- Status badges with distinct colors per state

### Backend
- **DB table**: `letters` with type, subject, content, status, entity links (tenant/lease/property/owner), sent tracking
- **Service** (`services/letters.ts`):
  - `listLetters()` — Filter by status, type, tenant, lease, search
  - `createLetter()` — Create from scratch or after AI generation
  - `updateLetter()` — Edit drafts only
  - `deleteLetter()` — Delete drafts only
  - `sendLetter()` — Send via configured SMTP (reuses notification email adapter)
  - `acknowledgeLetter()` — Mark sent letter as acknowledged
  - `getLetterStats()` — Aggregate counts by status and type
- **API routes** (`routes/letters.ts`):
  - `GET /api/v1/letters` — List with filters
  - `GET /api/v1/letters/stats` — Statistics
  - `GET /api/v1/letters/:id` — Single letter
  - `POST /api/v1/letters` — Create manual letter
  - `POST /api/v1/letters/generate` — AI-generate + save (uses existing `draftLetter()` service)
  - `PUT /api/v1/letters/:id` — Update draft
  - `POST /api/v1/letters/:id/send` — Send via SMTP
  - `POST /api/v1/letters/:id/acknowledge` — Acknowledge receipt
  - `DELETE /api/v1/letters/:id` — Delete draft

### Frontend
- Status filter tabs: Toutes / Brouillon / Envoyée / Accusé de réception
- Letter cards showing subject, type badge, status badge, tenant/property/date, sent info
- "Envoyer" / "Accuser réception" / delete actions per status
- Creation wizard with two modes:
  - **IA**: Select type + tenant + lease, describe context → AI generates full letter
  - **Manual**: Write subject + content directly
- Sidebar nav: "Correspondance" in Documents group (Mail icon)

## Security Deposit Timeline

### Backend
- `deposit_deductions` table with columns: id, lease_id (FK), category (repair/cleaning/unpaid_rent/unpaid_charges/damage/other), description, amount (cents), inventory_item_id (FK nullable), created_at
- Service (`services/deposit.ts`): CRUD for deductions, timeline generation, auto-suggest from exit inventory, collect/return deposit, PDF letter data
- API routes (`routes/deposits.ts`): GET timeline, GET/POST/DELETE deductions, POST collect/return, GET suggest-deductions, GET return-letter-pdf

### Deposit Timeline
- Visual timeline per lease showing: collection event, legal return deadline (1 month full / 2 months with deductions), deductions added, return event
- Stats cards: deposit amount, total deductions, net return, days remaining until legal deadline
- Countdown: green (plenty of time), warning (approaching), overdue (red with "Xj de retard")
- Deadline auto-calculated from lease end date + legal delay (1 month without deductions, 2 months with)

### Deduction Management
- Add manual deductions: category, description, amount in euros
- Auto-suggest from exit inventory: scans damaged items with repair estimates, one-click add as deduction
- Delete individual deductions
- Category options: Réparation, Nettoyage, Loyer impayé, Charges impayées, Dommage, Autre

### Deposit Return Letter PDF
- Professional PDF with landlord/tenant/property info
- Itemized deductions table with category, description, amount
- Net return amount highlighted
- Signature blocks for both parties
- Generated via `generateDepositReturnPdf()` in PDFKit

### Frontend
- "Dépôt de garantie" tab on lease detail page
- Action buttons: Encaisser / Restituer / Télécharger l'accusé de restitution / Ajouter une retenue / Suggérer depuis l'état des lieux
- DaisyUI timeline component for chronological view

## Activity / Audit Log

### Backend
- `audit_log` table with columns: id, action, entity_type, entity_id, actor_id (nullable), actor_name (nullable), details (nullable), created_at
- Service (`services/audit.ts`): `logAction()` for recording, `listAuditLog()` with filters, `getRecentActivity()`
- API routes (`routes/audit.ts`): GET /audit (filtered), GET /audit/recent (last N entries)
- Migration `0009_audit_log.sql`

### Tracked Actions
- 13 action types across 7 entity types:
  - Properties: create, update, delete
  - Tenants: create, update, delete
  - Owners: create, update, delete
  - Leases: create, update, delete, activate, terminate, renew, collect_deposit, return_deposit
  - Documents: upload, update, request, delete
  - Letters: create, generate, update, send, acknowledge, delete
  - Rent payments: create, update, generate, delete
- `logAction()` called from route handlers (not services) since routes have user context via `c.get('user')`
- French detail strings for every action (e.g. "Création du bail BAIL-2025-001", "Envoi de lettre par email")

### Frontend
- Dedicated `/audit` page with filterable activity table
  - Filter by action type (dropdown) and entity type (dropdown)
  - Badge-colored action labels
  - French entity/action labels
  - Reset filters button
- Dashboard "Recent Activity" section showing last 10 entries
  - Compact list with date, action badge, entity type, detail summary
  - "Voir tout" link to full audit page
- Sidebar nav entry "Journal d'activité" (History icon)

## Multi-tenant Email

### Backend
- `tenant_emails` table with columns: id, tenant_id (FK), lease_id (FK nullable), subject, body, template_id, status (sent/delivered/failed/replied), from_email, to_email, sent_at, replied_at, created_at, updated_at
- Service (`services/tenant-emails.ts`): `sendTenantEmail()`, `listTenantEmails()`, `markAsReplied()`, `deleteTenantEmail()`, `getEmailStats()`, `getTenantContextForTemplate()`, `applyTemplate()`
- API routes (`routes/tenant-emails.ts`): GET /templates, GET /context, GET /stats, GET /, POST /, POST /:id/reply, DELETE /:id
- Reuses existing SMTP config from notification settings
- HTML email rendering with LocaGest branding
- Migration `0010_tenant_emails.sql`

### Email Templates
6 built-in templates with variable substitution:
- **Rappel de loyer** (loyer) — Rent reminder with amount, due date, property address
- **Demande de document** (document) — Document request with customizable list
- **Notification de bail** (bail) — Lease notice with customizable content
- **Bienvenue** (bail) — Welcome email with lease details (rent, charges, deposit, start date)
- **Régularisation des charges** (charges) — Annual charge settlement notice
- **Intervention technique** (technique) — Maintenance/repair visit notice

Template variables: {tenantName}, {tenantEmail}, {tenantPhone}, {propertyAddress}, {rentAmount}, {chargesAmount}, {depositAmount}, {leaseStart}, {leaseRef}, {ownerName}, etc.

### Frontend
- "Emails" tab on tenant detail page (3 tabs: Informations, Garant, Emails)
- Compose form: template selector dropdown, subject input, body textarea, send/cancel buttons
- Email history list with status badges (Envoyé/Délivré/Échoué/Répondu)
- "Marquer comme répondu" button on sent emails for manual reply tracking
- Delete individual emails with confirmation
- Stats display: email count and reply count next to tenant email address
- Error alert on send failure (e.g. SMTP not configured)
