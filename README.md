# NEXOMAT

Operator control plane for AI-powered autonomous vending machines (walk-in smart coolers).
Customers tap a card, take items, and are billed by a computer-vision pipeline on an edge
device inside each cabinet. This app is where operators run the fleet: live telemetry,
transaction review, anomaly triage, inventory routing, and financial flows.

## Stack

- **Next.js 14** (App Router, RSC-first) + **TypeScript strict**
- **Tailwind CSS** with a shadcn-style component layer, dark mode default
- **Supabase**: Postgres + RLS, Auth, Realtime, Storage, Edge Functions
- **Stripe**: Payment Intents (pre-auth/capture) + Connect payouts
- **MQTT bridge** for hardware telemetry/commands, **Mapbox GL** fleet map
- **TanStack Query** + Zustand, **next-intl** (EN/TR), Recharts
- **Vitest** (unit) + **Playwright** (E2E)

## Getting started

```bash
npm install
cp .env.example .env.local   # fill in Supabase / Stripe / Mapbox / MQTT keys

# Database (local Supabase via CLI)
supabase start
supabase db reset            # applies migrations + seed.sql

npm run dev
```

Without a `NEXT_PUBLIC_MAPBOX_TOKEN` the dashboard falls back from the map to the
machine grid; without `MQTT_BROKER_URL` hardware commands are acknowledged but not
published (dev mode).

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit tests (health score, confidence fusion, forecasting) |
| `npm run test:e2e` | Playwright E2E (needs a seeded Supabase project) |

## Architecture notes

- **Multi-tenant**: every row hangs off `organizations`; RLS policies in
  `supabase/migrations/0002_rls_policies.sql` enforce org isolation and the
  role matrix (master_admin / route_operator / restocker / viewer).
- **Money is integer cents** everywhere; display goes through `formatCurrency`
  with the org currency. **Times are UTC**; display goes through
  `<RelativeTime />` / `formatDateTime` with the user's timezone.
- **Realtime**: `transactions`, `anomalies`, `machine_telemetry`, `machines`,
  and `notifications` are in the realtime publication and drive the live feed,
  queue badge, diagnostics gauges, and map pins.
- **Hardware flow**: edge devices publish MQTT → broker bridge POSTs to
  `/api/webhooks/mqtt` (Zod-validated, service role) → Postgres → Realtime →
  browser. Commands go the other way via `/api/internal/mqtt-command`.
- **Confidence fusion** (`lib/utils/confidence.ts`):
  `fused = yolo*0.6 + spatial*0.4`; ≥0.75 auto-charges, 0.50–0.74 is flagged,
  <0.50 holds the charge — flagged/held sessions land in the anomaly queue.
- **Edge Functions** (`supabase/functions/`): nightly `generate-picklists`,
  hourly `process-debt-retry` (1h/24h/72h schedule), `trim-incident-clip`
  (FFmpeg), `sync-eink-prices`.
- **Restocker PWA**: installable manifest + service worker with offline pick
  list caching; restocker views use light theme and ≥44px touch targets.

## Repository layout

See `CLAUDE.md` for the full spec and `TASK_BREAKDOWN.md`-style phase plan this
implementation follows: `app/` (routes), `components/` (feature components),
`lib/` (clients, utils, hooks), `supabase/` (migrations, seed, functions),
`types/` (DB types), `tests/`.
