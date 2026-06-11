-- NEXOMAT dev seed data. Run after migrations on a local/dev project only.
-- Auth users must exist first (created via supabase auth admin or dashboard);
-- the UUIDs below assume seeded auth.users with matching ids.

-- Org
insert into organizations (id, name, plan, currency, default_locale) values
  ('00000000-0000-0000-0000-000000000001', 'Bosphorus Coolers Ltd', 'standard', 'TRY', 'tr');

-- Users (one per role) — requires matching rows in auth.users
insert into profiles (id, org_id, email, full_name, role, timezone, locale) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000001', 'admin@bosphorus.example',    'Aylin Demir',  'master_admin',   'Europe/Istanbul', 'tr'),
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-000000000001', 'operator@bosphorus.example', 'Mert Kaya',    'route_operator', 'Europe/Istanbul', 'tr'),
  ('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-000000000001', 'restock@bosphorus.example',  'Selin Yildiz', 'restocker',      'Europe/Istanbul', 'tr');

-- Machines (5)
insert into machines (id, org_id, name, serial_number, location_name, lat, lng, status, firmware_version, last_heartbeat_at) values
  ('00000000-0000-0000-0000-0000000000m1', '00000000-0000-0000-0000-000000000001', 'Kadikoy Ferry Terminal', 'NX-2024-0001', 'Kadikoy Iskele', 40.9929, 29.0237, 'online',      '2.4.1', now() - interval '30 seconds'),
  ('00000000-0000-0000-0000-0000000000m2', '00000000-0000-0000-0000-000000000001', 'Levent Office Tower',    'NX-2024-0002', 'Levent Plaza B1', 41.0823, 29.0110, 'online',      '2.4.1', now() - interval '45 seconds'),
  ('00000000-0000-0000-0000-0000000000m3', '00000000-0000-0000-0000-000000000001', 'Besiktas Gym',           'NX-2024-0003', 'FitLife Besiktas', 41.0430, 29.0046, 'alert',       '2.4.0', now() - interval '1 minute'),
  ('00000000-0000-0000-0000-0000000000m4', '00000000-0000-0000-0000-000000000001', 'Maslak Campus',          'NX-2024-0004', 'ITU Maslak', 41.1054, 29.0252, 'offline',     '2.3.9', now() - interval '3 hours'),
  ('00000000-0000-0000-0000-0000000000m5', '00000000-0000-0000-0000-000000000001', 'Uskudar Hospital',       'NX-2024-0005', 'Acibadem Uskudar', 41.0226, 29.0157, 'maintenance', '2.4.1', now() - interval '2 minutes');

-- Products (20)
insert into products (org_id, sku, name, brand, category, weight_g, barcode, cost_cents, is_trained) values
  ('00000000-0000-0000-0000-000000000001', 'CK-ZERO-330', 'Coke Zero 330ml', 'Coca-Cola', 'soda', 360, '5449000131805', 900, true),
  ('00000000-0000-0000-0000-000000000001', 'CK-CLAS-330', 'Coca-Cola 330ml', 'Coca-Cola', 'soda', 360, '5449000000996', 900, true),
  ('00000000-0000-0000-0000-000000000001', 'FN-ORNG-330', 'Fanta Orange 330ml', 'Coca-Cola', 'soda', 360, '5449000011527', 850, true),
  ('00000000-0000-0000-0000-000000000001', 'SP-LEMN-330', 'Sprite 330ml', 'Coca-Cola', 'soda', 360, '5449000014535', 850, true),
  ('00000000-0000-0000-0000-000000000001', 'AYR-SUT-300', 'Sutas Ayran 300ml', 'Sutas', 'dairy', 320, '8690767100123', 500, true),
  ('00000000-0000-0000-0000-000000000001', 'WTR-ERI-500', 'Erikli Water 500ml', 'Erikli', 'water', 520, '8690544600014', 300, true),
  ('00000000-0000-0000-0000-000000000001', 'WTR-SPK-330', 'Beypazari Sparkling 330ml', 'Beypazari', 'water', 360, '8690587000017', 400, true),
  ('00000000-0000-0000-0000-000000000001', 'EN-REDB-250', 'Red Bull 250ml', 'Red Bull', 'energy', 280, '9002490100070', 1500, true),
  ('00000000-0000-0000-0000-000000000001', 'EN-MNST-500', 'Monster Energy 500ml', 'Monster', 'energy', 540, '5060337500401', 1600, true),
  ('00000000-0000-0000-0000-000000000001', 'JC-CPPY-330', 'Cappy Peach 330ml', 'Cappy', 'juice', 360, '5449000123459', 700, true),
  ('00000000-0000-0000-0000-000000000001', 'SNK-ETI-040', 'Eti Crax 40g', 'Eti', 'snack', 45, '8690526012346', 350, true),
  ('00000000-0000-0000-0000-000000000001', 'SNK-ULK-036', 'Ulker Cikolatali Gofret', 'Ulker', 'snack', 40, '8690504023456', 320, true),
  ('00000000-0000-0000-0000-000000000001', 'SND-CHK-180', 'Chicken Wrap 180g', 'FreshBox', 'fresh', 190, '8680001234567', 1800, true),
  ('00000000-0000-0000-0000-000000000001', 'SND-TUN-160', 'Tuna Sandwich 160g', 'FreshBox', 'fresh', 170, '8680001234574', 1700, true),
  ('00000000-0000-0000-0000-000000000001', 'SLD-CSR-220', 'Caesar Salad 220g', 'FreshBox', 'fresh', 240, '8680001234581', 2200, true),
  ('00000000-0000-0000-0000-000000000001', 'YOG-ACT-200', 'Activia Yogurt 200g', 'Danone', 'dairy', 220, '8690504056789', 600, true),
  ('00000000-0000-0000-0000-000000000001', 'MLK-ICM-200', 'Icim Milk 200ml', 'Icim', 'dairy', 215, '8690709012345', 450, true),
  ('00000000-0000-0000-0000-000000000001', 'PRT-BAR-050', 'Protein Bar 50g', 'Quest', 'snack', 55, '0888849000456', 1200, true),
  ('00000000-0000-0000-0000-000000000001', 'ICE-MAG-110', 'Magnum Classic', 'Algida', 'frozen', 120, '8690637890123', 1300, false),
  ('00000000-0000-0000-0000-000000000001', 'KMB-GUT-330', 'Kombucha Ginger 330ml', 'BumBlend', 'juice', 360, '8681234567890', 1900, false);

-- Global prices (TRY, cents = kurus)
insert into prices (org_id, product_id, machine_id, price_cents, currency)
select '00000000-0000-0000-0000-000000000001', id, null,
  case category
    when 'soda' then 4500
    when 'water' then 2000
    when 'energy' then 8500
    when 'juice' then 5500
    when 'snack' then 3500
    when 'fresh' then 12000
    when 'dairy' then 3000
    when 'frozen' then 6500
    else 5000
  end,
  'TRY'
from products where org_id = '00000000-0000-0000-0000-000000000001';

-- Active planogram for machine 1 with slots
insert into planograms (id, machine_id, name, is_active, created_by) values
  ('00000000-0000-0000-0000-0000000000p1', '00000000-0000-0000-0000-0000000000m1', 'Kadikoy Standard v3', true, '00000000-0000-0000-0000-0000000000a1');

insert into planogram_slots (planogram_id, product_id, shelf_index, slot_index, y_min_px, y_max_px, x_min_px, x_max_px, capacity, current_stock, reorder_point)
select '00000000-0000-0000-0000-0000000000p1', p.id, s.shelf, s.slot,
  s.shelf * 240, s.shelf * 240 + 220, s.slot * 160, s.slot * 160 + 150,
  12, 3 + (s.slot * 2), 4
from (values (0,0),(0,1),(0,2),(0,3),(1,0),(1,1),(1,2),(1,3),(2,0),(2,1),(2,2),(2,3)) as s(shelf, slot)
join lateral (
  select id from products
  where org_id = '00000000-0000-0000-0000-000000000001'
  order by sku offset (s.shelf * 4 + s.slot) limit 1
) p on true;

-- Customers
insert into customers (id, org_id, card_hash, email, outstanding_debt_cents, debt_failure_count, next_debt_retry_at) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-000000000001', 'ch_a1b2c3d4e5f60001', 'customer1@example.com', 0, 0, null),
  ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-000000000001', 'ch_a1b2c3d4e5f60002', null, 13500, 1, now() + interval '20 hours'),
  ('00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-000000000001', 'ch_a1b2c3d4e5f60003', null, 0, 0, null);

update customers set is_blacklisted = true, blacklist_reason = 'Repeated grab-and-run, 3 unpaid sessions',
  blacklisted_at = now() - interval '5 days', blacklisted_by = '00000000-0000-0000-0000-0000000000a1'
where id = '00000000-0000-0000-0000-0000000000c3';

-- Sample transactions over the last 7 days
insert into transactions (org_id, machine_id, customer_id, customer_card_hash, status, total_cents, currency, opened_at, closed_at, created_at)
select
  '00000000-0000-0000-0000-000000000001',
  (array['00000000-0000-0000-0000-0000000000m1','00000000-0000-0000-0000-0000000000m2','00000000-0000-0000-0000-0000000000m3'])[1 + (g % 3)]::uuid,
  '00000000-0000-0000-0000-0000000000c1',
  'ch_a1b2c3d4e5f60001',
  case when g % 11 = 0 then 'flagged'::transaction_status else 'completed'::transaction_status end,
  4500 + (g % 5) * 2500,
  'TRY',
  now() - (g || ' hours')::interval - interval '90 seconds',
  now() - (g || ' hours')::interval,
  now() - (g || ' hours')::interval
from generate_series(1, 120) g;

-- Items + anomalies for flagged transactions
insert into transaction_items (transaction_id, product_id, quantity, unit_price_cents, yolo_confidence, spatial_confidence, fused_confidence, detection_method)
select t.id, p.id, 1, 4500,
  case when t.status = 'flagged' then 0.55 else 0.93 end,
  case when t.status = 'flagged' then 0.60 else 1.00 end,
  case when t.status = 'flagged' then 0.57 else 0.958 end,
  'auto'
from transactions t
join lateral (select id from products where org_id = t.org_id order by random() limit 1) p on true
where t.org_id = '00000000-0000-0000-0000-000000000001';

insert into anomalies (transaction_id, machine_id, type, description, status, created_at)
select id, machine_id,
  (array['low_confidence','planogram_mismatch','weight_discrepancy','no_item_detected'])[1 + (extract(hour from created_at)::int % 4)]::anomaly_type,
  'Fused confidence below auto-charge threshold; manual review required.',
  'pending', created_at
from transactions where status = 'flagged';

-- Telemetry for the last 24h, every 30 min, machine 1
insert into machine_telemetry (machine_id, recorded_at, temp_celsius, door_status, wifi_rssi, pos_connected, edge_cpu_pct, edge_ram_pct)
select '00000000-0000-0000-0000-0000000000m1',
  now() - (g * interval '30 minutes'),
  4.0 + sin(g / 4.0) * 1.5,
  'closed', -52 - (g % 8), true,
  22 + (g % 30), 41 + (g % 20)
from generate_series(0, 47) g;

-- A pick list
insert into pick_lists (id, org_id, machine_id, assigned_to, status) values
  ('00000000-0000-0000-0000-0000000000l1', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000m1', '00000000-0000-0000-0000-0000000000a3', 'pending');

insert into pick_list_items (pick_list_id, product_id, slot_id, quantity_needed)
select '00000000-0000-0000-0000-0000000000l1', s.product_id, s.id, s.capacity - s.current_stock
from planogram_slots s
where s.planogram_id = '00000000-0000-0000-0000-0000000000p1' and s.capacity > s.current_stock;
