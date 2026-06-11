-- NEXOMAT initial schema
-- All monetary values are integer cents. All timestamps are UTC (timestamptz).

create extension if not exists "uuid-ossp";

-- ─── Enums ───────────────────────────────────────────────────────────────────

create type user_role as enum ('super_admin', 'master_admin', 'route_operator', 'restocker', 'viewer');
create type machine_status as enum ('online', 'offline', 'maintenance', 'alert');
create type door_status as enum ('open', 'closed');
create type transaction_status as enum ('completed', 'flagged', 'pending_review', 'charged_manual', 'refunded');
create type detection_method as enum ('auto', 'manual_override');
create type anomaly_type as enum ('low_confidence', 'planogram_mismatch', 'weight_discrepancy', 'no_item_detected');
create type anomaly_status as enum ('pending', 'resolved_charged', 'resolved_dismissed', 'escalated');
create type inventory_event_type as enum ('sale', 'restock', 'adjustment', 'damaged', 'promotional');
create type pick_list_status as enum ('pending', 'in_progress', 'completed');
create type route_status as enum ('scheduled', 'in_progress', 'completed', 'cancelled');
create type sentry_trigger_type as enum ('motion', 'manual', 'door_tamper');
create type saved_view_page as enum ('transactions', 'inventory', 'anomalies');
create type notification_event_type as enum ('temp_breach', 'machine_offline', 'anomaly_queue_depth', 'debt_failure', 'low_stock');
create type payout_status as enum ('processing', 'paid', 'failed');

-- ─── Core tables ─────────────────────────────────────────────────────────────

create table organizations (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  stripe_account_id text,
  plan text not null default 'standard',
  currency text not null default 'USD',
  default_locale text not null default 'en',
  onboarding_state jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  org_id uuid not null references organizations (id) on delete cascade,
  email text not null,
  full_name text,
  role user_role not null default 'viewer',
  avatar_url text,
  timezone text not null default 'UTC',
  locale text not null default 'en',
  theme text not null default 'dark',
  notification_prefs jsonb not null default '{}',
  is_active boolean not null default true,
  last_active_at timestamptz,
  created_at timestamptz not null default now()
);

create table machines (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid not null references organizations (id) on delete cascade,
  name text not null,
  serial_number text not null unique,
  location_name text,
  lat double precision,
  lng double precision,
  status machine_status not null default 'offline',
  firmware_version text,
  ip_address inet,
  max_temp_celsius numeric not null default 8.0,
  min_wifi_rssi integer not null default -75,
  anomaly_alert_depth integer not null default 10,
  is_decommissioned boolean not null default false,
  last_heartbeat_at timestamptz,
  created_at timestamptz not null default now()
);

create table machine_telemetry (
  id bigint generated always as identity primary key,
  machine_id uuid not null references machines (id) on delete cascade,
  recorded_at timestamptz not null default now(),
  temp_celsius numeric,
  door_status door_status,
  wifi_rssi integer,
  pos_connected boolean,
  edge_cpu_pct numeric,
  edge_ram_pct numeric
);

create table products (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid not null references organizations (id) on delete cascade,
  sku text not null,
  name text not null,
  brand text,
  category text,
  weight_g integer,
  width_mm integer,
  height_mm integer,
  depth_mm integer,
  barcode text,
  image_url text,
  cost_cents integer,
  is_trained boolean not null default false,
  created_at timestamptz not null default now(),
  unique (org_id, sku)
);

create table planograms (
  id uuid primary key default uuid_generate_v4(),
  machine_id uuid not null references machines (id) on delete cascade,
  name text not null,
  is_active boolean not null default false,
  is_template boolean not null default false,
  created_by uuid references profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table planogram_slots (
  id uuid primary key default uuid_generate_v4(),
  planogram_id uuid not null references planograms (id) on delete cascade,
  product_id uuid references products (id) on delete set null,
  shelf_index integer not null,
  slot_index integer not null,
  y_min_px integer,
  y_max_px integer,
  x_min_px integer,
  x_max_px integer,
  capacity integer not null default 0,
  current_stock integer not null default 0,
  reorder_point integer not null default 0,
  unique (planogram_id, shelf_index, slot_index)
);

create table prices (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid not null references organizations (id) on delete cascade,
  product_id uuid not null references products (id) on delete cascade,
  machine_id uuid references machines (id) on delete cascade, -- NULL = global price
  price_cents integer not null check (price_cents >= 0),
  currency text not null default 'USD',
  discount_pct numeric check (discount_pct between 0 and 100),
  valid_from timestamptz not null default now(),
  valid_to timestamptz
);

create table customers (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid not null references organizations (id) on delete cascade,
  external_user_id text,
  card_hash text not null,
  email text,
  is_blacklisted boolean not null default false,
  blacklist_reason text,
  blacklisted_at timestamptz,
  blacklisted_by uuid references profiles (id),
  outstanding_debt_cents integer not null default 0,
  debt_failure_count integer not null default 0,
  next_debt_retry_at timestamptz,
  created_at timestamptz not null default now(),
  unique (org_id, card_hash)
);

create table transactions (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid not null references organizations (id) on delete cascade,
  machine_id uuid not null references machines (id) on delete cascade,
  customer_id uuid references customers (id),
  customer_card_hash text,
  status transaction_status not null default 'completed',
  total_cents integer not null default 0,
  currency text not null default 'USD',
  stripe_payment_intent_id text unique,
  opened_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now()
);

create table transaction_items (
  id uuid primary key default uuid_generate_v4(),
  transaction_id uuid not null references transactions (id) on delete cascade,
  product_id uuid references products (id),
  quantity integer not null default 1,
  unit_price_cents integer not null,
  yolo_confidence numeric check (yolo_confidence between 0 and 1),
  spatial_confidence numeric check (spatial_confidence between 0 and 1),
  fused_confidence numeric check (fused_confidence between 0 and 1),
  detection_method detection_method not null default 'auto'
);

create table anomalies (
  id uuid primary key default uuid_generate_v4(),
  transaction_id uuid references transactions (id) on delete cascade,
  machine_id uuid not null references machines (id) on delete cascade,
  type anomaly_type not null,
  description text,
  clip_url text,
  status anomaly_status not null default 'pending',
  resolution_note text,
  resolved_by uuid references profiles (id),
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

-- Append-only audit log: no UPDATE/DELETE permitted (enforced in RLS migration)
create table inventory_events (
  id bigint generated always as identity primary key,
  machine_id uuid not null references machines (id) on delete cascade,
  product_id uuid references products (id),
  slot_id uuid references planogram_slots (id) on delete set null,
  event_type inventory_event_type not null,
  quantity_delta integer not null,
  quantity_after integer not null,
  performed_by uuid references profiles (id),
  notes text,
  created_at timestamptz not null default now()
);

create table routes (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid not null references organizations (id) on delete cascade,
  name text not null,
  assigned_to uuid references profiles (id),
  stop_order jsonb not null default '[]', -- ordered array of machine ids
  scheduled_date date,
  status route_status not null default 'scheduled',
  created_at timestamptz not null default now()
);

create table pick_lists (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid not null references organizations (id) on delete cascade,
  machine_id uuid not null references machines (id) on delete cascade,
  route_id uuid references routes (id) on delete set null,
  generated_at timestamptz not null default now(),
  assigned_to uuid references profiles (id),
  status pick_list_status not null default 'pending'
);

create table pick_list_items (
  id uuid primary key default uuid_generate_v4(),
  pick_list_id uuid not null references pick_lists (id) on delete cascade,
  product_id uuid not null references products (id),
  slot_id uuid references planogram_slots (id) on delete set null,
  quantity_needed integer not null,
  quantity_loaded integer not null default 0,
  is_confirmed boolean not null default false
);

-- Append-only audit log (see RLS migration)
create table sentry_events (
  id uuid primary key default uuid_generate_v4(),
  machine_id uuid not null references machines (id) on delete cascade,
  triggered_at timestamptz not null default now(),
  clip_url text,
  trigger_type sentry_trigger_type not null,
  acknowledged_by uuid references profiles (id),
  acknowledged_at timestamptz
);

create table saved_views (
  id uuid primary key default uuid_generate_v4(),
  profile_id uuid not null references profiles (id) on delete cascade,
  page saved_view_page not null,
  name text not null,
  filters jsonb not null default '{}',
  is_pinned boolean not null default false,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create table maintenance_sessions (
  id uuid primary key default uuid_generate_v4(),
  machine_id uuid not null references machines (id) on delete cascade,
  opened_by uuid references profiles (id),
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  notes text
);

create table notifications (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid not null references organizations (id) on delete cascade,
  profile_id uuid references profiles (id) on delete cascade, -- NULL = broadcast to org
  event_type notification_event_type not null,
  title text not null,
  body text,
  href text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table payouts (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid not null references organizations (id) on delete cascade,
  amount_cents integer not null check (amount_cents > 0),
  currency text not null default 'USD',
  status payout_status not null default 'processing',
  stripe_transfer_id text unique,
  initiated_by uuid references profiles (id),
  created_at timestamptz not null default now()
);

create table competitor_prices (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid not null references organizations (id) on delete cascade,
  product_id uuid not null references products (id) on delete cascade,
  competitor_name text not null,
  price_cents integer not null,
  noted_by uuid references profiles (id),
  created_at timestamptz not null default now()
);

create table activity_events (
  id bigint generated always as identity primary key,
  org_id uuid not null references organizations (id) on delete cascade,
  machine_id uuid references machines (id) on delete cascade,
  actor_id uuid references profiles (id),
  event_type text not null, -- 'restock' | 'anomaly' | 'pricing_change' | 'planogram_edit' | ...
  summary text not null,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);

-- ─── Indexes ─────────────────────────────────────────────────────────────────

create index idx_profiles_org on profiles (org_id);
create index idx_machines_org on machines (org_id) where not is_decommissioned;
create index idx_telemetry_machine_time on machine_telemetry (machine_id, recorded_at desc);
create index idx_products_org on products (org_id);
create index idx_planograms_machine_active on planograms (machine_id) where is_active;
create index idx_slots_planogram on planogram_slots (planogram_id);
create index idx_prices_lookup on prices (org_id, product_id, machine_id, valid_from desc);
create index idx_transactions_org_time on transactions (org_id, created_at desc);
create index idx_transactions_machine_time on transactions (machine_id, created_at desc);
create index idx_tx_items_tx on transaction_items (transaction_id);
create index idx_anomalies_pending on anomalies (machine_id, created_at) where status = 'pending';
create index idx_anomalies_tx on anomalies (transaction_id);
create index idx_inventory_events_machine on inventory_events (machine_id, created_at desc);
create index idx_pick_lists_org_status on pick_lists (org_id, status);
create index idx_pick_list_items_list on pick_list_items (pick_list_id);
create index idx_customers_org_debt on customers (org_id) where outstanding_debt_cents > 0;
create index idx_customers_card on customers (org_id, card_hash);
create index idx_notifications_unread on notifications (profile_id, created_at desc) where read_at is null;
create index idx_sentry_machine_time on sentry_events (machine_id, triggered_at desc);
create index idx_activity_machine_time on activity_events (machine_id, created_at desc);

-- ─── Helper functions ────────────────────────────────────────────────────────

-- Current price resolution: machine override wins over global, within validity window
create or replace function get_effective_price(p_product uuid, p_machine uuid)
returns integer
language sql stable as $$
  select price_cents
  from prices
  where product_id = p_product
    and (machine_id = p_machine or machine_id is null)
    and valid_from <= now()
    and (valid_to is null or valid_to > now())
  order by machine_id nulls last, valid_from desc
  limit 1;
$$;
