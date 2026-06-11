-- NEXOMAT Row-Level Security policies
-- Every table gets RLS. Service role (webhooks/Edge Functions) bypasses RLS by design.

-- ─── JWT claim helpers ───────────────────────────────────────────────────────

create or replace function auth_org_id()
returns uuid
language sql stable as $$
  select (select org_id from profiles where id = auth.uid());
$$;

create or replace function auth_role()
returns user_role
language sql stable as $$
  select (select role from profiles where id = auth.uid());
$$;

create or replace function is_master_admin()
returns boolean
language sql stable as $$
  select auth_role() in ('master_admin', 'super_admin');
$$;

create or replace function is_operator_or_above()
returns boolean
language sql stable as $$
  select auth_role() in ('route_operator', 'master_admin', 'super_admin');
$$;

create or replace function is_restocker_or_above()
returns boolean
language sql stable as $$
  select auth_role() in ('restocker', 'route_operator', 'master_admin', 'super_admin');
$$;

-- ─── Enable RLS everywhere ───────────────────────────────────────────────────

alter table organizations enable row level security;
alter table profiles enable row level security;
alter table machines enable row level security;
alter table machine_telemetry enable row level security;
alter table products enable row level security;
alter table planograms enable row level security;
alter table planogram_slots enable row level security;
alter table prices enable row level security;
alter table customers enable row level security;
alter table transactions enable row level security;
alter table transaction_items enable row level security;
alter table anomalies enable row level security;
alter table inventory_events enable row level security;
alter table routes enable row level security;
alter table pick_lists enable row level security;
alter table pick_list_items enable row level security;
alter table sentry_events enable row level security;
alter table saved_views enable row level security;
alter table maintenance_sessions enable row level security;
alter table notifications enable row level security;
alter table payouts enable row level security;
alter table competitor_prices enable row level security;
alter table activity_events enable row level security;

-- ─── organizations ───────────────────────────────────────────────────────────

create policy org_select on organizations for select
  using (id = auth_org_id() or auth_role() = 'super_admin');
create policy org_update on organizations for update
  using (id = auth_org_id() and is_master_admin());

-- ─── profiles ────────────────────────────────────────────────────────────────

create policy profiles_select on profiles for select
  using (org_id = auth_org_id() or auth_role() = 'super_admin');
create policy profiles_self_update on profiles for update
  using (id = auth.uid() or (org_id = auth_org_id() and is_master_admin()));
create policy profiles_admin_insert on profiles for insert
  with check (org_id = auth_org_id() and is_master_admin());
create policy profiles_admin_delete on profiles for delete
  using (org_id = auth_org_id() and is_master_admin() and id <> auth.uid());

-- ─── machines ────────────────────────────────────────────────────────────────

create policy machines_select on machines for select
  using (org_id = auth_org_id());
create policy machines_write on machines for all
  using (org_id = auth_org_id() and is_master_admin())
  with check (org_id = auth_org_id() and is_master_admin());

-- ─── machine_telemetry (read-only for clients; writes come via service role) ─

create policy telemetry_select on machine_telemetry for select
  using (machine_id in (select id from machines where org_id = auth_org_id()));

-- ─── products ────────────────────────────────────────────────────────────────

create policy products_select on products for select
  using (org_id = auth_org_id());
create policy products_write on products for all
  using (org_id = auth_org_id() and is_master_admin())
  with check (org_id = auth_org_id() and is_master_admin());

-- ─── planograms & slots ──────────────────────────────────────────────────────

create policy planograms_select on planograms for select
  using (machine_id in (select id from machines where org_id = auth_org_id()));
create policy planograms_write on planograms for all
  using (machine_id in (select id from machines where org_id = auth_org_id()) and is_master_admin())
  with check (machine_id in (select id from machines where org_id = auth_org_id()) and is_master_admin());

create policy slots_select on planogram_slots for select
  using (planogram_id in (
    select p.id from planograms p join machines m on m.id = p.machine_id
    where m.org_id = auth_org_id()));
-- restockers may update current_stock during restock; structure edits are admin-only.
create policy slots_stock_update on planogram_slots for update
  using (planogram_id in (
    select p.id from planograms p join machines m on m.id = p.machine_id
    where m.org_id = auth_org_id()) and is_restocker_or_above());
create policy slots_admin_insert on planogram_slots for insert
  with check (planogram_id in (
    select p.id from planograms p join machines m on m.id = p.machine_id
    where m.org_id = auth_org_id()) and is_master_admin());
create policy slots_admin_delete on planogram_slots for delete
  using (planogram_id in (
    select p.id from planograms p join machines m on m.id = p.machine_id
    where m.org_id = auth_org_id()) and is_master_admin());

-- ─── prices (admin-only writes; viewers cannot see financial config) ─────────

create policy prices_select on prices for select
  using (org_id = auth_org_id() and auth_role() <> 'viewer');
create policy prices_write on prices for all
  using (org_id = auth_org_id() and is_master_admin())
  with check (org_id = auth_org_id() and is_master_admin());

-- ─── customers (no viewer access) ────────────────────────────────────────────

create policy customers_select on customers for select
  using (org_id = auth_org_id() and is_operator_or_above());
create policy customers_admin_write on customers for all
  using (org_id = auth_org_id() and is_master_admin())
  with check (org_id = auth_org_id() and is_master_admin());

-- ─── transactions ────────────────────────────────────────────────────────────

create policy transactions_select on transactions for select
  using (org_id = auth_org_id());
create policy transactions_operator_update on transactions for update
  using (org_id = auth_org_id() and is_operator_or_above());

create policy tx_items_select on transaction_items for select
  using (transaction_id in (select id from transactions where org_id = auth_org_id()));
create policy tx_items_operator_write on transaction_items for insert
  with check (transaction_id in (select id from transactions where org_id = auth_org_id())
    and is_operator_or_above());

-- ─── anomalies (operator+) ───────────────────────────────────────────────────

create policy anomalies_select on anomalies for select
  using (machine_id in (select id from machines where org_id = auth_org_id())
    and is_operator_or_above());
create policy anomalies_update on anomalies for update
  using (machine_id in (select id from machines where org_id = auth_org_id())
    and is_operator_or_above());

-- ─── inventory_events: APPEND-ONLY audit log ─────────────────────────────────

create policy inv_events_select on inventory_events for select
  using (machine_id in (select id from machines where org_id = auth_org_id()));
create policy inv_events_insert on inventory_events for insert
  with check (machine_id in (select id from machines where org_id = auth_org_id())
    and is_restocker_or_above());
-- No UPDATE or DELETE policies: audit log is immutable for all client roles.

-- ─── routes & pick lists ─────────────────────────────────────────────────────

create policy routes_select on routes for select
  using (org_id = auth_org_id() and is_restocker_or_above());
create policy routes_admin_write on routes for all
  using (org_id = auth_org_id() and is_operator_or_above())
  with check (org_id = auth_org_id() and is_operator_or_above());

create policy pick_lists_select on pick_lists for select
  using (org_id = auth_org_id() and is_restocker_or_above());
create policy pick_lists_update on pick_lists for update
  using (org_id = auth_org_id() and is_restocker_or_above());
create policy pick_lists_admin_insert on pick_lists for insert
  with check (org_id = auth_org_id() and is_operator_or_above());

create policy pli_select on pick_list_items for select
  using (pick_list_id in (select id from pick_lists where org_id = auth_org_id())
    and is_restocker_or_above());
create policy pli_update on pick_list_items for update
  using (pick_list_id in (select id from pick_lists where org_id = auth_org_id())
    and is_restocker_or_above());
create policy pli_admin_insert on pick_list_items for insert
  with check (pick_list_id in (select id from pick_lists where org_id = auth_org_id())
    and is_operator_or_above());

-- ─── sentry_events: APPEND-ONLY; operator+ may view/acknowledge ──────────────

create policy sentry_select on sentry_events for select
  using (machine_id in (select id from machines where org_id = auth_org_id())
    and is_operator_or_above());
create policy sentry_ack on sentry_events for update
  using (machine_id in (select id from machines where org_id = auth_org_id())
    and is_operator_or_above());
-- Inserts come from the MQTT bridge via service role only. No client DELETE.

-- ─── saved_views (personal) ──────────────────────────────────────────────────

create policy saved_views_owner on saved_views for all
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid());

-- ─── maintenance_sessions ────────────────────────────────────────────────────

create policy maint_select on maintenance_sessions for select
  using (machine_id in (select id from machines where org_id = auth_org_id()));
create policy maint_write on maintenance_sessions for all
  using (machine_id in (select id from machines where org_id = auth_org_id())
    and is_restocker_or_above())
  with check (machine_id in (select id from machines where org_id = auth_org_id())
    and is_restocker_or_above());

-- ─── notifications ───────────────────────────────────────────────────────────

create policy notifications_select on notifications for select
  using (org_id = auth_org_id() and (profile_id is null or profile_id = auth.uid()));
create policy notifications_mark_read on notifications for update
  using (org_id = auth_org_id() and (profile_id is null or profile_id = auth.uid()));

-- ─── payouts (master_admin only) ─────────────────────────────────────────────

create policy payouts_select on payouts for select
  using (org_id = auth_org_id() and is_master_admin());
create policy payouts_insert on payouts for insert
  with check (org_id = auth_org_id() and is_master_admin());

-- ─── competitor_prices ───────────────────────────────────────────────────────

create policy comp_prices_select on competitor_prices for select
  using (org_id = auth_org_id() and auth_role() <> 'viewer');
create policy comp_prices_write on competitor_prices for all
  using (org_id = auth_org_id() and is_operator_or_above())
  with check (org_id = auth_org_id() and is_operator_or_above());

-- ─── activity_events (append-only feed) ──────────────────────────────────────

create policy activity_select on activity_events for select
  using (org_id = auth_org_id());
create policy activity_insert on activity_events for insert
  with check (org_id = auth_org_id() and is_restocker_or_above());

-- ─── Realtime ────────────────────────────────────────────────────────────────

alter publication supabase_realtime add table transactions;
alter publication supabase_realtime add table anomalies;
alter publication supabase_realtime add table machine_telemetry;
alter publication supabase_realtime add table machines;
alter publication supabase_realtime add table notifications;

-- ─── Storage buckets (private; signed URLs only) ─────────────────────────────

insert into storage.buckets (id, name, public) values
  ('clips', 'clips', false),
  ('product-images', 'product-images', false),
  ('avatars', 'avatars', false)
on conflict (id) do nothing;

create policy storage_org_read on storage.objects for select
  using (bucket_id in ('clips', 'product-images', 'avatars')
    and (storage.foldername(name))[1] = auth_org_id()::text);
create policy storage_org_write on storage.objects for insert
  with check (bucket_id in ('product-images', 'avatars')
    and (storage.foldername(name))[1] = auth_org_id()::text);
