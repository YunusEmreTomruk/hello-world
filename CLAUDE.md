# NEXOMAT — Claude Code Master Context

## What This Project Is

NEXOMAT is a **B2B SaaS platform** for operators of AI-powered autonomous vending machines (walk-in coolers). Customers tap a card, take items, and are billed automatically by a computer-vision pipeline running on an edge device inside each cabinet. This web app is the **operator control plane**: it connects to those edge devices in real time, surfaces analytics, manages inventory routing, reviews anomalous transactions, and handles all financial flows.

This is a **production-grade application**. Every decision — schema design, API structure, real-time architecture, security posture — must be made at that standard.

---

## Tech Stack

| Layer | Choice | Rationale |
|---|---|---|
| Frontend | **Next.js 14 (App Router)** | SSR for dashboards, RSC for data-heavy pages, built-in API routes |
| Styling | **Tailwind CSS + shadcn/ui** | Rapid, consistent, dark/light mode first-class |
| State | **Zustand** (client) + **React Query / TanStack Query** (server) | Separation of concerns; real-time invalidation |
| Database | **Supabase (PostgreSQL)** | Row-Level Security, Realtime subscriptions, Auth, Storage all built in |
| Auth | **Supabase Auth** | JWT-based, supports RBAC via custom claims + RLS |
| Real-time | **Supabase Realtime** (websockets) + **MQTT bridge** (hardware events) | Two channels: app-level (DB changes) and hardware-level (telemetry) |
| File Storage | **Supabase Storage** | Incident video clips, planogram images, product catalog images |
| Background Jobs | **Supabase Edge Functions** (Deno) | Scheduled pick-list generation, debt retries, payout triggers |
| Payments | **Stripe** (primary) | Connect for operator payouts, Payment Intents for pre-auth |
| Video Processing | **FFmpeg via Edge Function** | Trims raw footage to 3–5s incident clips on demand |
| Maps | **Mapbox GL JS** | Fleet map with machine status overlays |
| Charts | **Recharts** | Sales analytics, revenue curves |
| Testing | **Vitest + Playwright** | Unit + E2E |
| CI/CD | **GitHub Actions → Vercel** | Preview deployments on PRs, prod on `main` |

---

## Repository Structure

```
nexomat/
├── app/                          # Next.js App Router
│   ├── (auth)/                   # Login, register, forgot-password
│   ├── (dashboard)/              # All protected operator routes
│   │   ├── layout.tsx            # Shell: sidebar, topbar, theme toggle
│   │   ├── page.tsx              # Fleet overview dashboard
│   │   ├── machines/
│   │   │   ├── [machineId]/
│   │   │   │   ├── page.tsx      # Single machine detail
│   │   │   │   ├── planogram/    # Planogram builder
│   │   │   │   ├── inventory/    # Stock levels + adjust
│   │   │   │   └── diagnostics/  # Hardware telemetry
│   │   ├── transactions/
│   │   │   ├── page.tsx          # Live transaction feed
│   │   │   └── anomalies/        # Abnormal queue (X-Ray)
│   │   ├── inventory/
│   │   │   ├── page.tsx          # Fleet-wide inventory
│   │   │   └── picklists/        # Route pick lists
│   │   ├── products/
│   │   │   ├── page.tsx          # Global product catalog
│   │   │   └── onboard/          # New product training workflow
│   │   ├── analytics/            # Deep sales analytics
│   │   ├── financials/           # Revenue, payouts, debt queue
│   │   └── settings/
│   │       ├── team/             # User management + RBAC
│   │       ├── pricing/          # Global + cabinet pricing
│   │       └── security/         # Blacklist management
│   └── api/
│       ├── webhooks/
│       │   ├── stripe/           # Stripe webhook handler
│       │   └── mqtt/             # MQTT→HTTP bridge events
│       └── internal/             # Server-to-server endpoints
├── components/
│   ├── ui/                       # shadcn/ui primitives
│   ├── dashboard/                # Fleet map, KPI cards
│   ├── machines/                 # Machine card, status badge
│   ├── planogram/                # Drag-and-drop builder
│   ├── transactions/             # Feed row, anomaly card, video player
│   ├── inventory/                # Stock table, pick list, restock wizard
│   ├── analytics/                # Chart wrappers
│   └── shared/                   # Toasts, modals, loading states
├── lib/
│   ├── supabase/
│   │   ├── client.ts             # Browser client
│   │   ├── server.ts             # Server client (RSC / API routes)
│   │   └── admin.ts              # Service-role client (webhooks only)
│   ├── stripe/                   # Stripe SDK wrapper
│   ├── mqtt/                     # MQTT client + topic constants
│   ├── utils/                    # Date, currency, confidence math
│   └── hooks/                    # Custom React hooks
├── supabase/
│   ├── migrations/               # Ordered SQL migration files
│   ├── seed.sql                  # Dev seed data
│   └── functions/                # Edge Functions (Deno)
│       ├── generate-picklists/
│       ├── process-debt-retry/
│       ├── trim-incident-clip/
│       └── sync-eink-prices/
├── types/
│   └── database.ts               # Auto-generated Supabase types
├── tests/
│   ├── unit/
│   └── e2e/
└── docs/
    └── architecture.md
```

---

## Database Schema

### Core Tables

```sql
-- Operator organizations (multi-tenant root)
organizations (id, name, stripe_account_id, plan, currency, default_locale, created_at)
-- currency: 'USD'|'EUR'|'TRY'|... ; default_locale: 'en'|'tr'

-- Users & roles
profiles (id, org_id, email, full_name, role, avatar_url, last_active_at)
-- role ENUM: 'master_admin' | 'route_operator' | 'restocker' | 'viewer'

-- Physical machines
machines (
  id, org_id, name, serial_number, location_name,
  lat, lng, status,             -- status: 'online'|'offline'|'maintenance'|'alert'
  firmware_version, ip_address,
  last_heartbeat_at, created_at
)

-- Machine telemetry (time-series, append-only)
machine_telemetry (
  id, machine_id, recorded_at,
  temp_celsius, door_status,    -- door_status: 'open'|'closed'
  wifi_rssi, pos_connected,
  edge_cpu_pct, edge_ram_pct
)

-- Product global catalog
products (
  id, org_id, sku, name, brand, category,
  weight_g, width_mm, height_mm, depth_mm,
  barcode, image_url, is_trained, created_at
)

-- Planograms (one active per machine)
planograms (
  id, machine_id, name, is_active, created_by, created_at, updated_at
)

-- Planogram slots — the spatial heuristic rules
planogram_slots (
  id, planogram_id, product_id,
  shelf_index,                  -- 0-based from top
  slot_index,                   -- 0-based from left
  y_min_px, y_max_px,           -- pixel coordinate bounds for AI
  x_min_px, x_max_px,
  capacity, current_stock, reorder_point
)

-- Pricing (global default + machine overrides)
prices (
  id, org_id, product_id, machine_id,  -- machine_id NULL = global price
  price_cents, currency, valid_from, valid_to
)

-- Transactions
transactions (
  id, org_id, machine_id,
  customer_id, customer_card_hash,
  status,                       -- 'completed'|'flagged'|'pending_review'|'charged_manual'|'refunded'
  total_cents, stripe_payment_intent_id,
  opened_at, closed_at, created_at
)

-- Individual line items per transaction
transaction_items (
  id, transaction_id, product_id,
  quantity, unit_price_cents,
  yolo_confidence, spatial_confidence, fused_confidence,
  detection_method                -- 'auto'|'manual_override'
)

-- Anomaly queue
anomalies (
  id, transaction_id, machine_id,
  type,                          -- 'low_confidence'|'planogram_mismatch'|'weight_discrepancy'|'no_item_detected'
  description, clip_url,
  status,                        -- 'pending'|'resolved_charged'|'resolved_dismissed'|'escalated'
  resolved_by, resolved_at, created_at
)

-- Inventory events (full audit log)
inventory_events (
  id, machine_id, product_id, slot_id,
  event_type,                    -- 'sale'|'restock'|'adjustment'|'damaged'|'promotional'
  quantity_delta, quantity_after,
  performed_by, notes, created_at
)

-- Route pick lists
pick_lists (
  id, machine_id, org_id, route_id,    -- route_id nullable
  generated_at, assigned_to,
  status                         -- 'pending'|'in_progress'|'completed'
)

-- Restock routes (groups of pick lists in driving order)
routes (
  id, org_id, name, assigned_to,
  stop_order,                    -- jsonb array of machine_ids in visit order
  scheduled_date, status, created_at
)

-- Saved table views (user filter presets)
saved_views (
  id, profile_id, page,          -- 'transactions'|'inventory'|'anomalies'
  name, filters,                 -- jsonb filter state
  is_pinned, created_at
)

pick_list_items (
  id, pick_list_id, product_id, slot_id,
  quantity_needed, quantity_loaded, is_confirmed
)

-- Customer management
customers (
  id, org_id, external_user_id,
  card_hash, email,
  is_blacklisted, blacklist_reason, blacklisted_at, blacklisted_by,
  outstanding_debt_cents, created_at
)

-- Sentry events (motion/camera triggers)
sentry_events (
  id, machine_id, triggered_at, clip_url, trigger_type,
  -- trigger_type: 'motion'|'manual'|'door_tamper'
  acknowledged_by, acknowledged_at
)
```

### Row-Level Security Policy Summary

- **organizations**: users only see rows where `org_id = auth.jwt() -> org_id`
- **master_admin**: full read/write on all tables in their org
- **route_operator / restocker**: read on machines, pick_lists, planogram_slots; write on inventory_events, pick_list_items only
- **viewer**: read-only on dashboard tables, no access to financials or customers
- All webhook endpoints use **service-role key** (bypasses RLS entirely, never exposed to client)

---

## Real-Time Architecture

```
Edge Device (cabinet)
  │
  ├─ MQTT → mqtt.nexomat.io
  │    Topics:
  │    nexomat/{org_id}/{machine_id}/telemetry     (heartbeat, temp, door)
  │    nexomat/{org_id}/{machine_id}/transaction   (completed transaction payload)
  │    nexomat/{org_id}/{machine_id}/anomaly       (flagged event)
  │    nexomat/{org_id}/{machine_id}/sentry        (motion event)
  │
  └─ MQTT Bridge (Supabase Edge Function, HTTP POST)
       │
       └─ Supabase DB (Realtime enabled on key tables)
            │
            └─ Browser (Supabase Realtime websocket subscription)
```

**Supabase Realtime subscriptions in the app:**
- `transactions` — powers the Live Transaction Feed
- `anomalies` — powers the Abnormal Queue badge count + new item toast
- `machine_telemetry` — powers the fleet status indicators
- `machines.status` — powers the map pin colors

---

## RBAC Permission Matrix

| Feature | master_admin | route_operator | restocker | viewer |
|---|---|---|---|---|
| View dashboard | ✅ | ✅ | ✅ | ✅ |
| View financials | ✅ | ❌ | ❌ | ❌ |
| Initiate payout | ✅ | ❌ | ❌ | ❌ |
| Edit pricing | ✅ | ❌ | ❌ | ❌ |
| Edit planogram | ✅ | ❌ | ❌ | ❌ |
| View/resolve anomalies | ✅ | ✅ | ❌ | ❌ |
| View pick lists | ✅ | ✅ | ✅ | ❌ |
| Confirm restock | ✅ | ✅ | ✅ | ❌ |
| Adjust stock (manual) | ✅ | ✅ | ✅ | ❌ |
| Blacklist customers | ✅ | ❌ | ❌ | ❌ |
| Manage team | ✅ | ❌ | ❌ | ❌ |
| Maintenance mode open | ✅ | ✅ | ✅ | ❌ |
| View sentry footage | ✅ | ✅ | ❌ | ❌ |
| Trigger sentry mode | ✅ | ✅ | ❌ | ❌ |

---

## Key Business Logic Rules

### Confidence Fusion Algorithm
```
fused_confidence = (yolo_confidence * 0.6) + (spatial_confidence * 0.4)

spatial_confidence:
  IF product Y-coord falls within planogram_slot [y_min_px, y_max_px] → 1.0
  IF within ±50px tolerance → 0.6
  IF on wrong shelf → 0.0

Decision thresholds:
  fused_confidence >= 0.75 → AUTO CHARGE
  fused_confidence 0.50–0.74 → FLAG for review (anomaly queue)
  fused_confidence < 0.50 → HOLD charge, send to queue immediately
```

### Pick List Generation Logic
```
For each planogram_slot in machine:
  quantity_needed = capacity - current_stock
  IF quantity_needed > 0:
    Add to pick list with product name, slot location, quantity

Sort by: shelf_index ASC, slot_index ASC  (top-to-bottom, left-to-right walking order)
```

### Pre-Authorization Flow
```
1. Customer taps card → Stripe pre-auth hold placed (configurable amount, default $30)
2. Door opens → session starts
3. Door closes → YOLO + spatial analysis runs
4. Charge confirmed → capture pre-auth for exact amount, release excess hold
5. Charge failed → lock customer account, queue for debt retry (3 attempts over 72h)
```

### Debt Retry Schedule
```
Attempt 1: 1 hour after failure
Attempt 2: 24 hours after failure
Attempt 3: 72 hours after failure
After 3 failures: mark as bad debt, flag account for manual review
```

---

## Environment Variables

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=          # Server only, never client

# Stripe
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=
STRIPE_SECRET_KEY=                  # Server only
STRIPE_WEBHOOK_SECRET=              # Webhook signature verification

# Mapbox
NEXT_PUBLIC_MAPBOX_TOKEN=

# MQTT
MQTT_BROKER_URL=
MQTT_USERNAME=
MQTT_PASSWORD=

# App
NEXT_PUBLIC_APP_URL=
CRON_SECRET=                        # Secures Edge Function cron routes
```

---

## Non-Negotiable Production Standards

1. **No raw SQL in components.** All DB access through typed Supabase client or Edge Functions.
2. **RLS on every table.** No table is left without a policy. Service role is only used in server-side webhook handlers.
3. **All monetary values in cents (integer).** Never store floats for currency.
4. **All times in UTC.** Display conversion happens at the component level with the user's timezone.
5. **Optimistic UI for operator actions.** Restock confirmations, stock adjustments, and anomaly resolutions must feel instant.
6. **Error boundaries on every page.** No white screens — graceful fallback UI for every route.
7. **Video clips served via signed URLs.** Supabase Storage signed URLs with 1-hour expiry. Never public bucket URLs for sensitive footage.
8. **MQTT payloads validated with Zod** before writing to DB.
9. **All forms validated with Zod + react-hook-form.** No unvalidated inputs reach the server.
10. **Stripe webhook idempotency.** Check `stripe_payment_intent_id` before processing to prevent double charges.
11. **Audit log is append-only.** `inventory_events` and `sentry_events` are never updated or deleted, only inserted.
12. **Dark mode is the default.** Light mode is opt-in per user preference, persisted in profile. Exception: restocker PWA views default to light (outdoor readability).
13. **Every list page has a designed empty state.** Never a bare empty table (see UX Standards).
14. **Reversible actions get Undo, irreversible financial actions get typed confirmation.** Follow the Destructive Action Confirmation Tiers exactly.
15. **No hardcoded UI strings or currency symbols.** All text through `next-intl` catalogs; all money through `formatCurrency` with org currency.

---

## UX & Design System Standards

This app is used daily by operators triaging dozens of anomalies, restockers working from a van in sunlight, and admins reviewing money. UX quality is a feature, not polish. These rules are binding.

### Status Color Semantics (use everywhere, never improvise)
| Meaning | Color token | Used for |
|---|---|---|
| Healthy / online / charged | `emerald-500` | Machine online, transaction completed, stock OK |
| Warning / needs attention | `amber-500` | Temp rising, low stock, confidence 0.50–0.74 |
| Critical / failed / offline | `red-500` | Machine offline, charge failed, temp breach, confidence <0.50 |
| Neutral / maintenance / pending | `slate-400` | Maintenance mode, pending pick list |
| Informational / in-progress | `blue-500` | Restock in progress, payout processing |

Status is **never conveyed by color alone** — always pair with an icon or text label (color-blind accessibility).

### Timestamps & Numbers
- All timestamps display as **relative time** ("2 min ago", "yesterday 14:32") with absolute time in a tooltip on hover. Use a single `<RelativeTime />` component.
- Large numbers get locale-aware thousand separators via `Intl.NumberFormat`.
- Currency formatting respects the org's currency setting (see i18n below) — **never hardcode `$`**.

### Global Command Palette (Cmd+K / Ctrl+K)
- Available on every page via `cmdk` library.
- Searches: machines (by name/location), products (by name/SKU), customers (by ID), and navigates to any page.
- Shows recent items and quick actions ("Generate pick lists", "Go to anomaly queue").

### Keyboard-Driven Anomaly Triage
The anomaly queue is an inbox. Operators reviewing 50+ flags/day must never need the mouse:
- `J` / `K` — next / previous anomaly
- `Space` — play/pause incident clip
- `C` — confirm item & charge (opens confirm step)
- `D` — dismiss (focuses reason field)
- `?` — show shortcut overlay
Display a subtle shortcut hint bar at the bottom of the queue page.

### Empty States
Every list/table page ships a designed empty state — icon, one-sentence explanation, and a primary CTA. Examples:
- No machines yet → "Add your first machine" button
- No anomalies pending → "All clear ✓ — nothing needs review" (positive framing)
- No pick lists → "Generate pick lists now" button
Never render a bare empty table.

### Destructive Action Confirmation Tiers
| Tier | Pattern | Examples |
|---|---|---|
| Reversible | Toast with **Undo** (8s window) | Stock adjustment, dismiss anomaly, mark notification read |
| Semi-destructive | Confirm modal with consequence text | Deactivate planogram, remove team member, cancel discount |
| Irreversible / financial | Modal requiring **typed confirmation** (e.g., type machine name or amount) | Initiate payout, forgive debt, decommission machine, remove blacklist entry |

### Toast Standards
- One toast component (shadcn `sonner`). Success auto-dismisses (4s), errors persist until dismissed.
- Error toasts always include **what failed and what to do next**: "Charge failed — card declined. Customer queued for debt retry." Never a bare "Error occurred".

### Inline Help & Glossary
Domain terms (sell-through rate, fused confidence, pre-auth hold, planogram mismatch) get a dotted-underline tooltip with a one-sentence plain-language definition. Maintain definitions in a single `lib/glossary.ts` so wording stays consistent.

### Microcopy Tone
Plain, confident, operator-first. "Bring 12 Coke Zero to Machine A" — not "Inventory replenishment requirement: 12 units". Buttons are verbs ("Charge customer", "Complete restock"), never "OK/Submit".

### Smart Defaults & Memory
- Date range pickers, table filters, and map/grid toggle persist per user (localStorage + profile sync).
- Forms pre-fill from last-used values where sensible (e.g., restock notes, discount duration).
- Sidebar remembers collapsed state.

### Internationalization & Multi-Currency
- i18n via `next-intl` from day one. Ship **English and Turkish** locales; all UI strings in message catalogs, never hardcoded.
- Org-level `currency` setting (`USD`, `EUR`, `TRY`, ...) drives all `formatCurrency` calls and Stripe currency parameter.
- Date/number formatting follows the user's locale automatically.

### Accessibility (WCAG 2.1 AA)
- All interactive elements keyboard-reachable with visible focus rings.
- Form inputs always have labels (no placeholder-as-label).
- Color contrast ≥ 4.5:1 in both themes.
- Video player has accessible controls; charts include data-table fallback toggle.

### Field Operations Ergonomics (Restocker PWA)
- Touch targets ≥ 44×44px throughout restocker views.
- High-contrast "outdoor mode" consideration: restocker views default to light theme with bold weights (vans, sunlight).
- One-thumb reachability: primary actions at the bottom of the screen on mobile.
- Connectivity indicator: subtle banner when offline, with "changes will sync" reassurance.

---

## Additional Features (Beyond Original Spec)

These are included in the task breakdown and should be implemented:

- **Multi-tenant architecture**: Each operator org is isolated. A `super_admin` role exists for NEXOMAT's own internal team to support clients.
- **Notification Center**: In-app + email alerts for temperature breach, machine offline, anomaly queue depth, and debt failures. Configurable per-user per-event-type.
- **Mobile PWA for Restockers**: The restocker view is installable as a PWA with offline pick list caching (service worker). Works in warehouses with poor connectivity.
- **Revenue Forecasting Widget**: 30-day rolling revenue projection on the analytics page based on trailing 90-day sales velocity.
- **Competitor Price Watch**: Operator can tag nearby competitor prices; dashboard shows a simple comparison widget (manual input, no scraping).
- **Machine Health Score**: Composite 0–100 score per machine derived from uptime %, anomaly rate, temperature stability, and avg confidence score. Shown on fleet map.
- **Bulk Planogram Templates**: Save a planogram as a template and apply it to multiple machines at once (useful for fleet-wide SKU changes).
- **Promo & Discount Engine**: Time-bound discounts (e.g., "20% off Mondays 2–5pm") applied at transaction time, synced to e-ink tags.
- **Export Center**: CSV/XLSX export of transactions, inventory events, and pick list history with date range filtering.
- **Onboarding Checklist**: New operator sees a guided setup checklist (add machine → upload products → set planogram → configure pricing → set payout bank) with progress tracking.
- **Activity Feed (per machine)**: Chronological log of all events (restock, anomaly, pricing change, planogram edit) for a given machine, filterable by actor.
- **Two-Factor Authentication**: TOTP-based 2FA for master_admin accounts (enforced, not optional).
- **Global Command Palette (Cmd+K)**: Instant search across machines, products, customers, and pages, with quick actions.
- **Keyboard Anomaly Triage**: J/K/C/D email-style shortcuts in the anomaly queue for high-volume review sessions.
- **Route Planner**: Group multiple machines' pick lists into a named route with an ordered stop list; each stop has a "Navigate" deep link opening Google/Apple Maps to the machine's coordinates.
- **Barcode Verification in Restock Wizard**: Restocker can scan a product barcode with the device camera (`@zxing/browser`) to confirm they're loading the right SKU into the right slot — catches mis-stocks that would corrupt AI detection.
- **Saved Views**: Operators can save named filter combinations on the transactions, inventory, and anomalies tables ("Istanbul machines — low stock") and pin them to the sidebar.
- **Bulk Product Import**: CSV/XLSX upload to create or update products in bulk (template download provided, row-level validation report before commit).
- **Printable QR Labels**: Generate a printable PDF sheet of maintenance-mode QR codes for each machine, sized for label printers.
- **i18n + Multi-Currency**: English and Turkish locales from launch; org-level currency setting (USD/EUR/TRY) flows through all displays and Stripe calls.

---

## Coding Conventions

- Use **TypeScript strict mode**. No `any` types.
- **Co-locate types** with their feature (e.g., `components/planogram/types.ts`).
- **Server Components by default.** Use `'use client'` only when necessary (interactivity, hooks).
- **Loading states with Suspense** and `loading.tsx` files per route segment.
- Prefix all Supabase table query helpers with the table name: `getMachineById`, `listMachinesForOrg`.
- Use **named exports** for components, **default exports** for pages.
- All currency display goes through a single `formatCurrency(cents, currency)` utility.
- All date display goes through `formatDateTime(utcString, userTimezone)` utility.
- Tailwind class order: layout → spacing → sizing → colors → typography → effects.
