# NEXOMAT — Task Breakdown for Claude Code

> Work through phases in order. Each phase is independently deployable.  
> Mark tasks complete with `[x]` as you go. Never skip a phase.

---

## Phase 0 — Project Bootstrap & Infrastructure

- [ ] **0.1** Initialize Next.js 14 app with TypeScript strict mode, Tailwind CSS, ESLint, Prettier
- [ ] **0.2** Install and configure shadcn/ui (theme: slate, dark mode class strategy)
- [ ] **0.3** Set up Supabase project; configure `.env.local` with all required variables
- [ ] **0.4** Install TanStack Query, Zustand, react-hook-form, Zod, Recharts, Mapbox GL JS
- [ ] **0.5** Create the full database schema (all tables, enums, indexes) as a single ordered migration file `supabase/migrations/0001_initial_schema.sql`
- [ ] **0.6** Enable Row-Level Security on every table; write all RLS policies in `supabase/migrations/0002_rls_policies.sql`
- [ ] **0.7** Create Supabase client helpers: `lib/supabase/client.ts`, `lib/supabase/server.ts`, `lib/supabase/admin.ts`
- [ ] **0.8** Auto-generate TypeScript types from Supabase schema into `types/database.ts`
- [ ] **0.9** Set up GitHub Actions workflow: lint + typecheck on PRs, deploy to Vercel on `main`
- [ ] **0.10** Create `lib/utils/currency.ts` (`formatCurrency`) and `lib/utils/datetime.ts` (`formatDateTime`) utilities
- [ ] **0.11** Create `supabase/seed.sql` with realistic dev data: 1 org, 3 users (one per role), 5 machines, 20 products, sample transactions and anomalies
- [ ] **0.12** Create `lib/design-tokens.ts`: status color constants (emerald/amber/red/slate/blue semantics per CLAUDE.md), shared chart palette, spacing scale. Build `components/shared/StatusBadge.tsx`, `components/shared/RelativeTime.tsx` (relative display + absolute tooltip), and `components/shared/EmptyState.tsx` (icon + message + CTA) — these are used by every later phase
- [ ] **0.13** Set up `next-intl` with English and Turkish message catalogs; add org-level `currency` and `default_locale` settings; wire `formatCurrency` to org currency (no hardcoded `$` anywhere)
- [ ] **0.14** Create `lib/glossary.ts` with plain-language definitions for domain terms (fused confidence, sell-through rate, pre-auth hold, planogram mismatch) and a `<GlossaryTerm>` tooltip component

---

## Phase 1 — Auth & RBAC Shell

- [ ] **1.1** Build `/app/(auth)/login/page.tsx` — email/password login form, Supabase Auth, redirect to dashboard on success
- [ ] **1.2** Build `/app/(auth)/register/page.tsx` — org creation + first master_admin account
- [ ] **1.3** Build `/app/(auth)/forgot-password/page.tsx` and `/reset-password/page.tsx`
- [ ] **1.4** Create Supabase Auth middleware (`middleware.ts`) — redirect unauthenticated users to `/login`, attach org_id + role to request context
- [ ] **1.5** Build the app shell layout `app/(dashboard)/layout.tsx`:
  - Collapsible sidebar with nav items gated by RBAC role
  - Top bar: org name, user avatar dropdown (profile, logout), notification bell, dark/light toggle
  - Mobile-responsive: sidebar becomes bottom nav on <768px
- [ ] **1.6** Create `lib/hooks/useCurrentUser.ts` — returns `{ user, role, orgId }` from Supabase session
- [ ] **1.7** Create `components/shared/RBACGate.tsx` — wrapper component that hides/shows children based on required role
- [ ] **1.8** Implement **TOTP 2FA enforcement** for master_admin role: prompt to enroll on first login, block access until enrolled
- [ ] **1.9** Build `/app/(dashboard)/settings/team/page.tsx`:
  - List all users in the org with their roles
  - Invite new user by email (sends Supabase invite email)
  - Change user role (master_admin only)
  - Deactivate/remove user
- [ ] **1.10** Write E2E tests: login flow, role-based route protection, logout
- [ ] **1.11** Build the **Global Command Palette** (`cmdk`, opened with Cmd+K / Ctrl+K): fuzzy search across machines, products, customers, and navigable pages; recent items; quick actions ("Generate pick lists", "Go to anomaly queue"). Results respect the user's RBAC role

---

## Phase 2 — Fleet Dashboard (Home Page)

- [ ] **2.1** Build the main fleet overview page `app/(dashboard)/page.tsx` as a Server Component that fetches machines + latest telemetry
- [ ] **2.2** Create `components/dashboard/FleetMap.tsx` using Mapbox GL JS:
  - Render all machines as color-coded pins: green (online), yellow (alert), red (offline), grey (maintenance)
  - Clicking a pin opens a popover with machine name, status, last heartbeat, quick link to detail page
- [ ] **2.3** Create `components/dashboard/KPIBar.tsx` — row of 4 cards: Total Revenue Today, Active Machines, Pending Anomalies, Low Stock Alerts
- [ ] **2.4** Create `components/dashboard/MachineGrid.tsx` — card grid as alternative/companion to map view; toggle between map and grid
- [ ] **2.5** Create `components/machines/MachineStatusBadge.tsx` — reusable status chip
- [ ] **2.6** Create `components/machines/MachineHealthScore.tsx` — 0–100 composite health score ring with breakdown tooltip
  - Score formula: `(uptime_pct * 0.35) + ((1 - anomaly_rate) * 0.30) + (temp_stability_pct * 0.20) + (avg_fused_confidence * 0.15)`
- [ ] **2.7** Implement Supabase Realtime subscription for `machine_telemetry` and `machines.status` — update map pins and KPI bar live without page refresh
- [ ] **2.8** Build `components/dashboard/NotificationCenter.tsx` — slide-out panel from bell icon, lists recent alerts (temp breach, offline, anomaly), mark-as-read
- [ ] **2.9** Build the **Onboarding Checklist** modal that appears for new orgs:
  - Steps: Add Machine → Upload Products → Set Planogram → Configure Pricing → Set Payout Bank
  - Each step has a completion check; dismissed after all complete or manually closed
- [ ] **2.10** Write unit tests for health score calculation
- [ ] **2.11** Add **"Navigate" deep link** to every machine map popover and machine card: opens Google Maps / Apple Maps directions to the machine's lat/lng (platform-detected)

---

## Phase 3 — Machine Detail & Diagnostics

- [ ] **3.1** Build `app/(dashboard)/machines/[machineId]/page.tsx` — machine detail overview:
  - Current status banner, last heartbeat timestamp
  - Live temperature gauge with safe/warning/critical color bands
  - Current stock level summary (% full across all slots)
  - Recent transaction activity (last 10)
  - Quick action buttons: Open Maintenance Mode, Trigger Sentry, View Planogram
- [ ] **3.2** Build `app/(dashboard)/machines/[machineId]/diagnostics/page.tsx`:
  - Live telemetry cards: WiFi RSSI bar, POS terminal status, Edge CPU %, Edge RAM %
  - Temperature time-series chart (last 24h) using Recharts
  - Uptime history chart (last 30 days, daily bars)
  - Connectivity log table
- [ ] **3.3** Build `components/machines/SentryModePanel.tsx`:
  - "Trigger Sentry" button sends MQTT command `nexomat/{org}/{machine}/commands/sentry`
  - Shows live sentry event feed for the machine
  - Video clip player for sentry footage (signed URL from Supabase Storage)
- [ ] **3.4** Build **Maintenance Mode** workflow:
  - `app/(dashboard)/machines/[machineId]/maintenance/page.tsx`
  - QR code display for restocker to scan on-site
  - On scan confirmation: send MQTT unlock command, start a maintenance session timer
  - Sessions are logged; AI billing is suspended for the duration
- [ ] **3.5** Build `components/machines/RefrigerationAlert.tsx` — persistent top-of-page alert banner when temp > threshold (configurable, default 8°C). Dismissible with acknowledgment logged.
- [ ] **3.6** Implement **Realtime telemetry** subscription on the diagnostics page — all gauges update live
- [ ] **3.7** Build `components/dashboard/ActivityFeed.tsx` — per-machine chronological event log (restock, anomaly, pricing change, planogram edit) with actor name and timestamp. Filterable by event type.

---

## Phase 4 — Planogram Builder

- [ ] **4.1** Build `app/(dashboard)/machines/[machineId]/planogram/page.tsx` — planogram editor shell
- [ ] **4.2** Build `components/planogram/PlanogramCanvas.tsx` — the core drag-and-drop builder:
  - Visual representation of machine interior (configurable shelf count and slot count per shelf)
  - Each slot is a droppable zone
  - Product cards dragged from a side panel onto slots
  - Capacity input per slot
  - Shows current stock level as a fill indicator
- [ ] **4.3** Build `components/planogram/ProductSidebar.tsx` — searchable list of all org products to drag from
- [ ] **4.4** Build `components/planogram/SlotEditor.tsx` — click a slot to set: product, capacity, reorder point, pixel coordinate bounds (y_min_px, y_max_px, x_min_px, x_max_px)
  - Coordinate bounds have a visual overlay preview showing the AI detection zone
- [ ] **4.5** Implement **Save Planogram** action:
  - Writes all `planogram_slots` rows to Supabase with spatial coordinates
  - Marks old planogram as inactive, new one as active
  - Triggers Supabase Realtime broadcast to edge device so AI rules update immediately (no retraining)
  - Shows success toast: "Planogram saved. AI detection rules updated."
- [ ] **4.6** Build **Bulk Template** system:
  - `components/planogram/SaveAsTemplate.tsx` — save current planogram as a named org-level template
  - `components/planogram/ApplyTemplate.tsx` — select a template and apply to 1..N machines at once
  - Confirm modal shows diff of what will change per machine
- [ ] **4.7** Implement planogram version history — list past planograms with ability to preview (read-only) and reactivate

---

## Phase 5 — Product Catalog & Onboarding

- [ ] **5.1** Build `app/(dashboard)/products/page.tsx` — product catalog table:
  - Columns: image, SKU, name, brand, category, trained status, global price, actions
  - Filterable by category, brand, trained status
  - Paginated (50 per page)
- [ ] **5.2** Build `components/products/ProductForm.tsx` — create/edit product:
  - Fields: name, brand, SKU, barcode, category, dimensions (weight, W×H×D), image upload
  - Image upload to Supabase Storage
- [ ] **5.3** Build `app/(dashboard)/products/onboard/page.tsx` — new product training workflow:
  - Step 1: Basic info (name, SKU, barcode, dimensions, weight)
  - Step 2: Image upload (front, back, left, right, top — 5 required angles)
  - Step 3: Preview + submit — creates product record with `is_trained: false`, queues for AI training pipeline (sends webhook to ML team endpoint)
  - Step 4: Confirmation screen with estimated training time
- [ ] **5.4** Build `app/(dashboard)/settings/pricing/page.tsx` — pricing management:
  - Global price table: all products with current global price, edit inline
  - Machine override section: select machine → see which products have cabinet-specific prices set
  - Time-bound discount creator: product + machine + % or $ discount + date/time range
  - "Push to e-ink tags" button — triggers `sync-eink-prices` Edge Function for selected machines
- [ ] **5.5** Build price scheduling UI: calendar view of upcoming price changes and discounts, with ability to edit/cancel future changes
- [ ] **5.6** Build **Bulk Product Import**: CSV/XLSX upload (template file downloadable) to create or update products in bulk. Show a row-level validation report (errors highlighted per row) before commit; nothing is written until the operator confirms

---

## Phase 6 — Inventory & Route Operations

- [ ] **6.1** Build `app/(dashboard)/inventory/page.tsx` — fleet-wide inventory view:
  - Table of all machines × products, current stock, capacity, % fill, reorder status
  - Color-coded: green (ok), yellow (below reorder point), red (empty)
  - Filter by machine, product, or "needs restock only"
- [ ] **6.2** Build `app/(dashboard)/machines/[machineId]/inventory/page.tsx` — per-machine inventory:
  - Slot-by-slot view matching the planogram layout
  - Current stock, capacity, last restocked timestamp, last sold item
- [ ] **6.3** Build `components/inventory/AdjustStockModal.tsx`:
  - Reason selector: damaged / opened / promotional / count correction
  - Quantity input (positive or negative delta)
  - Required notes field for audit trail
  - Writes to `inventory_events` with `event_type: 'adjustment'`
- [ ] **6.4** Build `app/(dashboard)/inventory/picklists/page.tsx` — pick list hub:
  - List of all generated pick lists with status badges
  - "Generate Pick Lists Now" button (master_admin only) triggers `generate-picklists` Edge Function
  - Scheduled auto-generation: runs nightly at configurable time via cron
- [ ] **6.5** Build `components/inventory/PickListView.tsx` — the restocker-facing pick list:
  - Items sorted top-to-bottom, left-to-right (walking order)
  - Each item: product image, name, slot location label, quantity needed
  - Checkbox to confirm each item loaded into van
  - "Start Restock" / "Complete Restock" workflow triggers the Restock Wizard
- [ ] **6.6** Build `components/inventory/RestockWizard.tsx` — guided on-site restock:
  - Shows one slot at a time: "Slot B2 — Coke Zero — AI count: 3 remaining — Bring: 9"
  - Restocker confirms AI count or overrides it (override logged with reason)
  - Inputs actual quantity loaded
  - On completion: writes `inventory_events` batch, updates `planogram_slots.current_stock`, marks pick list as completed
- [ ] **6.7** Implement **PWA manifest and service worker** for the restocker view:
  - App installable on iOS/Android home screen
  - Pick list cached offline (stale-while-revalidate)
  - Stock adjustment actions queued offline and synced when connectivity returns
  - Offline indicator banner with "changes will sync when back online" reassurance
- [ ] **6.8** Build the **Route Planner** (`app/(dashboard)/inventory/routes/page.tsx`):
  - Group multiple machines' pick lists into a named route with drag-to-reorder stop list
  - Assign route to a restocker; route appears in their PWA
  - Each stop shows machine name, address, item count, and a "Navigate" deep link to maps
  - Route progress tracking: stops check off as each machine's restock wizard completes
- [ ] **6.9** Add **barcode verification** to the Restock Wizard:
  - Camera-based barcode scan (`@zxing/browser`) on each slot step
  - Scanned barcode matched against the slot's expected product; mismatch shows a blocking warning ("This is Fanta — this slot expects Coke Zero")
  - Scan is optional (skippable) but skips are logged in the audit trail
- [ ] **6.10** Build **printable QR label sheets**: generate a PDF of maintenance-mode QR codes for selected machines (machine name + serial under each code), sized for standard label printers

---

## Phase 7 — Transaction Feed & X-Ray Anomaly System

- [ ] **7.1** Build `app/(dashboard)/transactions/page.tsx` — live transaction feed:
  - Real-time stream via Supabase Realtime subscription
  - Each row: timestamp, machine name, customer ID (masked), items taken (product thumbnails), total, status badge
  - Click row → transaction detail drawer
- [ ] **7.2** Build `components/transactions/TransactionDetailDrawer.tsx`:
  - Full item list with individual confidence scores (YOLO, spatial, fused)
  - Color-coded confidence: green ≥0.75, yellow 0.50–0.74, red <0.50
  - Stripe payment intent status
  - Link to machine, link to customer record
- [ ] **7.3** Build `app/(dashboard)/transactions/anomalies/page.tsx` — the Abnormal Queue (X-Ray system):
  - Filterable by anomaly type, machine, date range, status
  - Pending anomalies shown first, sorted by oldest first (FIFO resolution)
  - Queue depth counter in sidebar nav badge
- [ ] **7.4** Build `components/transactions/AnomalyCard.tsx`:
  - Anomaly type label + description
  - Product image from catalog
  - YOLOv8 detection result vs. planogram assignment display
  - Confidence score visualization
  - "Play Clip" button
- [ ] **7.5** Build `components/transactions/IncidentVideoPlayer.tsx`:
  - Fetches signed URL for the 3–5s clip from Supabase Storage
  - Auto-plays on open, loopable
  - Overlaid with detection bounding box annotation if available
- [ ] **7.6** Build the **Manual Billing Recovery** workflow within the anomaly card:
  - "Add to Ticket" → product selector (or confirm pre-detected item)
  - Quantity input
  - Running total display
  - "Charge Customer" button → calls API route → Stripe charge → updates transaction, resolves anomaly
  - "Dismiss — Do Not Charge" button → logs dismissal reason, resolves anomaly
- [ ] **7.7** Implement `supabase/functions/trim-incident-clip/index.ts` Edge Function:
  - Receives `{ machine_id, transaction_id, timestamp, duration_seconds }` payload
  - Reads raw footage from Supabase Storage using timestamp window
  - Runs FFmpeg to trim clip
  - Writes clipped video back to Storage at `clips/{org_id}/{transaction_id}.mp4`
  - Updates `anomalies.clip_url`
- [ ] **7.8** Build anomaly notification system: when a new anomaly is inserted, send in-app notification + email (if user has enabled email alerts) to all master_admin and route_operator users in the org
- [ ] **7.9** Implement **keyboard-driven triage** in the anomaly queue: `J`/`K` next/prev, `Space` play/pause clip, `C` charge flow, `D` dismiss flow, `?` shortcut overlay. Persistent hint bar at the bottom of the queue. Focus management must be airtight (no shortcuts firing while typing in inputs)
- [ ] **7.10** Build **Saved Views** for transactions, anomalies, and inventory tables: save current filter combination under a name, pin favorites to the sidebar, set one as the page default
- [ ] **7.11** Add **bulk actions** to the anomaly queue: multi-select with checkboxes → bulk dismiss with shared reason (charge always remains per-item for safety)

---

## Phase 8 — Analytics

- [ ] **8.1** Build `app/(dashboard)/analytics/page.tsx` — analytics hub with date range picker (preset: today, 7d, 30d, 90d, custom)
- [ ] **8.2** Build `components/analytics/RevenueChart.tsx` — area chart of daily revenue for selected period, with comparison line for prior period
- [ ] **8.3** Build `components/analytics/SalesByMachineChart.tsx` — bar chart, revenue contribution per machine
- [ ] **8.4** Build `components/analytics/ProductPerformanceMatrix.tsx`:
  - Table: product, units sold, revenue, sell-through rate (% of capacity sold per restock cycle), gross margin
  - Sortable columns
  - "Slow movers" flag: items below 30% sell-through in the period
  - Color-coded profit margin column
- [ ] **8.5** Build `components/analytics/HourlyHeatmap.tsx` — day × hour heatmap showing transaction volume, helps identify peak times
- [ ] **8.6** Build `components/analytics/RevenueForecast.tsx` — 30-day projection widget:
  - Uses trailing 90-day daily revenue as baseline
  - Applies 7-day rolling average smoothing
  - Renders as a continuation of the revenue area chart with a dashed "forecast" zone
  - Caveat label: "Projection based on historical trends"
- [ ] **8.7** Build `app/(dashboard)/analytics/export/page.tsx` — Export Center:
  - Select data type: Transactions | Inventory Events | Pick Lists | Anomalies
  - Date range picker
  - Format: CSV or XLSX
  - Generates file server-side, streams download
- [ ] **8.8** Build `components/analytics/CompetitorPriceWidget.tsx` (optional manual input):
  - Operator adds competitor name + price for a product manually
  - Dashboard shows comparison: "Your price: $2.50 | Competitor avg: $2.75"

---

## Phase 9 — Financials & Payments

- [ ] **9.1** Build `app/(dashboard)/financials/page.tsx` — financial hub (master_admin only):
  - Total unwithdrawn balance (from Stripe Connect)
  - Month-to-date revenue vs. prior month
  - Pending pre-auth holds total
  - Outstanding debt total
- [ ] **9.2** Build `components/financials/WithdrawalWidget.tsx`:
  - Displays available balance
  - "Withdraw to Bank Account" button → calls API route → Stripe Connect payout
  - Payout history table: date, amount, status, Stripe transfer ID
- [ ] **9.3** Build `app/(api)/webhooks/stripe/route.ts` — Stripe webhook handler:
  - `payment_intent.succeeded` → update transaction status, release pre-auth
  - `payment_intent.payment_failed` → lock customer, queue debt retry
  - `payout.paid` / `payout.failed` → update payout record in DB
  - Idempotency check on all events
- [ ] **9.4** Build `supabase/functions/process-debt-retry/index.ts` Edge Function:
  - Cron: runs hourly
  - Finds customers with `outstanding_debt_cents > 0` past their next retry timestamp
  - Attempts Stripe charge
  - On success: clear debt, unlock account, send confirmation email
  - On failure after 3rd attempt: flag as bad debt, notify master_admin
- [ ] **9.5** Build `app/(dashboard)/financials/debt/page.tsx` — debt management queue:
  - Table of customers with outstanding debt
  - Columns: customer ID, machine (last used), debt amount, failure count, last attempt, next attempt
  - "Forgive Debt" action (master_admin only, requires confirmation + reason)
  - "Retry Now" manual trigger
- [ ] **9.6** Build Stripe Connect onboarding flow for new operators:
  - Detected during onboarding checklist step "Set Payout Bank"
  - Redirects to Stripe Connect OAuth
  - On return: stores `stripe_account_id` on organization record

---

## Phase 10 — Customer Management & Security

- [ ] **10.1** Build `app/(dashboard)/settings/security/page.tsx` — security hub
- [ ] **10.2** Build `components/security/BlacklistPanel.tsx`:
  - Table of blacklisted customers: ID, card hash (last 4 shown), reason, date, blacklisted by
  - "Add to Blacklist" button: input customer ID or card hash, required reason field
  - "Remove from Blacklist" with confirmation
- [ ] **10.3** Build customer lookup: search customer by ID or card hash to view transaction history, current debt status, and blacklist status
- [ ] **10.4** Build `components/security/QuickBlacklist.tsx` — inline "Ban Customer" button on transaction rows and anomaly cards for one-click blacklisting from any context
- [ ] **10.5** Implement **2FA setup flow** for master_admin users:
  - TOTP setup page with QR code (Supabase MFA)
  - Backup codes generation and display (one-time)
  - Recovery flow

---

## Phase 11 — Notifications & Settings

- [ ] **11.1** Build notification preferences page `app/(dashboard)/settings/notifications/page.tsx`:
  - Per-event toggles: temperature breach, machine offline, anomaly queue > N items, debt failure, low stock
  - Per-channel toggles: in-app, email
  - Email digest option: immediate or daily summary
- [ ] **11.2** Implement email notification sending via Supabase Edge Function (`send-notification`) using Resend or SendGrid:
  - Templated emails for each event type
  - Respects per-user notification preferences
- [ ] **11.3** Build `app/(dashboard)/settings/machines/page.tsx` — machine configuration:
  - Add new machine (name, serial number, location, lat/lng)
  - Edit machine name/location
  - Set alert thresholds: max temp, min WiFi RSSI, anomaly queue alert depth
  - Decommission machine
- [ ] **11.4** Build `app/(dashboard)/settings/profile/page.tsx`:
  - Edit name, avatar upload
  - Change password
  - Timezone preference (used for date display throughout app)
  - 2FA management

---

## Phase 12 — Polish, Performance & Launch Readiness

- [ ] **12.1** Implement **error boundaries** on every route segment with friendly fallback UI
- [ ] **12.2** Add `loading.tsx` skeleton screens for every data-heavy route (dashboard, transactions, analytics, inventory)
- [ ] **12.3** Audit and optimize Supabase queries: add missing indexes, convert N+1 patterns to joins or RPC functions
- [ ] **12.4** Implement **request deduplication** in TanStack Query: set appropriate `staleTime` and `gcTime` per data type
- [ ] **12.5** Add **Sentry** (or equivalent) error tracking: capture unhandled errors with org/user context
- [ ] **12.6** Write Playwright E2E test suite covering critical paths:
  - Full login → view dashboard → resolve anomaly → charge customer
  - Restocker: login → view pick list → complete restock wizard
  - Admin: create planogram → save → verify AI rule update
  - Admin: initiate payout → verify Stripe call
- [ ] **12.7** Implement **Content Security Policy** headers in `next.config.js`
- [ ] **12.8** Security audit checklist:
  - All API routes check session + role before any DB operation
  - No secrets in client bundles (audit with `next build` output)
  - Stripe webhook signature verified on every request
  - MQTT payloads validated with Zod before DB write
  - Supabase Storage bucket policies set to private (signed URLs only)
- [ ] **12.9** Lighthouse audit: target ≥90 on Performance, Accessibility, Best Practices for dashboard page
- [ ] **12.10** Write `docs/architecture.md` with system diagram, data flow descriptions, and runbook for common operational tasks
- [ ] **12.11** Set up monitoring: Vercel Analytics for Web Vitals, Supabase dashboard alerts for DB connection pool saturation
- [ ] **12.12** **Accessibility audit (WCAG 2.1 AA)**: keyboard reachability with visible focus rings on every interactive element, labels on all inputs, ≥4.5:1 contrast in both themes, status never conveyed by color alone, chart data-table fallbacks
- [ ] **12.13** **UX consistency audit**: verify every list page has its designed empty state, every reversible action has Undo, every irreversible financial action has typed confirmation, all timestamps use `<RelativeTime />`, all errors state what failed and what to do next
- [ ] **12.14** **i18n completeness check**: no hardcoded strings remain (lint rule or grep audit), Turkish locale renders correctly on all pages including pluralization, all currency displays follow org setting

---

## Supabase Edge Functions Summary

| Function | Trigger | Purpose |
|---|---|---|
| `generate-picklists` | Cron (nightly) + manual HTTP | Compute quantity_needed per slot, write pick_list + pick_list_items |
| `trim-incident-clip` | HTTP (called by MQTT bridge) | FFmpeg trim of raw footage to 3–5s clip |
| `process-debt-retry` | Cron (hourly) | Retry failed Stripe charges for indebted customers |
| `sync-eink-prices` | HTTP (called by pricing save) | Push updated prices to e-ink display hardware via MQTT |
| `send-notification` | DB trigger (insert on anomalies, machine_telemetry alert) | Send in-app + email alerts per user preferences |
| `stripe-connect-payout` | HTTP (called by withdrawal UI) | Initiate Stripe Connect transfer to operator bank |

---

## Critical Integration Points (External Services)

| Service | Integration Point | Notes |
|---|---|---|
| **Stripe** | Pre-auth on card tap, capture on checkout, Connect payouts | Use Payment Intents API; never use Charges API directly |
| **Mapbox** | Fleet map, machine location picker | Use `mapbox-gl` npm package; token restricted to your domain |
| **FFmpeg** | Edge Function for clip trimming | Use `ffmpeg-static` in Deno; test with 30s raw clip first |
| **MQTT Broker** | Hardware telemetry, sentry triggers, price sync | Use HiveMQ Cloud or EMQX; TLS required; ACLs per org |
| **E-ink Display** | Price sync via MQTT command topic | Depends on display manufacturer SDK; abstract behind `sync-eink-prices` function |
| **ML Training Pipeline** | New product onboard webhook | Placeholder: POST to `{ML_ENDPOINT}/train` with product data |
| **Email** | Notifications, auth emails, debt alerts | Supabase Auth handles auth emails; Resend for transactional |

---

## Definition of Done (Per Feature)

A feature is done when:
1. TypeScript compiles with zero errors (`tsc --noEmit`)
2. All form inputs validated with Zod schema
3. Loading, **empty**, and error states implemented (empty states follow the EmptyState component pattern with a CTA)
4. Mobile layout tested at 375px and 768px
5. Dark mode tested (and light mode for restocker views)
6. RLS policy verified: tested with a non-admin user session that they cannot access restricted data
7. At least one unit test for any non-trivial calculation logic
8. All user-visible strings in i18n catalogs (EN + TR); all money through `formatCurrency`
9. Keyboard-accessible: feature fully usable without a mouse; visible focus states
10. Destructive actions follow the confirmation tier rules (Undo / modal / typed confirmation)
