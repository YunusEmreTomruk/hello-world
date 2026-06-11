// Supabase database types.
// Regenerate with: npx supabase gen types typescript --local > types/database.ts
// Hand-maintained until a live project is linked; keep in sync with supabase/migrations.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type UserRole = 'super_admin' | 'master_admin' | 'route_operator' | 'restocker' | 'viewer';
export type MachineStatus = 'online' | 'offline' | 'maintenance' | 'alert';
export type DoorStatus = 'open' | 'closed';
export type TransactionStatus =
  | 'completed'
  | 'flagged'
  | 'pending_review'
  | 'charged_manual'
  | 'refunded';
export type DetectionMethod = 'auto' | 'manual_override';
export type AnomalyType =
  | 'low_confidence'
  | 'planogram_mismatch'
  | 'weight_discrepancy'
  | 'no_item_detected';
export type AnomalyStatus = 'pending' | 'resolved_charged' | 'resolved_dismissed' | 'escalated';
export type InventoryEventType = 'sale' | 'restock' | 'adjustment' | 'damaged' | 'promotional';
export type PickListStatus = 'pending' | 'in_progress' | 'completed';
export type RouteStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
export type SentryTriggerType = 'motion' | 'manual' | 'door_tamper';
export type SavedViewPage = 'transactions' | 'inventory' | 'anomalies';
export type NotificationEventType =
  | 'temp_breach'
  | 'machine_offline'
  | 'anomaly_queue_depth'
  | 'debt_failure'
  | 'low_stock';
export type PayoutStatus = 'processing' | 'paid' | 'failed';

export type Organization = {
  id: string;
  name: string;
  stripe_account_id: string | null;
  plan: string;
  currency: string;
  default_locale: string;
  onboarding_state: Json;
  created_at: string;
}

export type Profile = {
  id: string;
  org_id: string;
  email: string;
  full_name: string | null;
  role: UserRole;
  avatar_url: string | null;
  timezone: string;
  locale: string;
  theme: string;
  notification_prefs: Json;
  is_active: boolean;
  last_active_at: string | null;
  created_at: string;
}

export type Machine = {
  id: string;
  org_id: string;
  name: string;
  serial_number: string;
  location_name: string | null;
  lat: number | null;
  lng: number | null;
  status: MachineStatus;
  firmware_version: string | null;
  ip_address: string | null;
  max_temp_celsius: number;
  min_wifi_rssi: number;
  anomaly_alert_depth: number;
  is_decommissioned: boolean;
  last_heartbeat_at: string | null;
  created_at: string;
}

export type MachineTelemetry = {
  id: number;
  machine_id: string;
  recorded_at: string;
  temp_celsius: number | null;
  door_status: DoorStatus | null;
  wifi_rssi: number | null;
  pos_connected: boolean | null;
  edge_cpu_pct: number | null;
  edge_ram_pct: number | null;
}

export type Product = {
  id: string;
  org_id: string;
  sku: string;
  name: string;
  brand: string | null;
  category: string | null;
  weight_g: number | null;
  width_mm: number | null;
  height_mm: number | null;
  depth_mm: number | null;
  barcode: string | null;
  image_url: string | null;
  cost_cents: number | null;
  is_trained: boolean;
  created_at: string;
}

export type Planogram = {
  id: string;
  machine_id: string;
  name: string;
  is_active: boolean;
  is_template: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export type PlanogramSlot = {
  id: string;
  planogram_id: string;
  product_id: string | null;
  shelf_index: number;
  slot_index: number;
  y_min_px: number | null;
  y_max_px: number | null;
  x_min_px: number | null;
  x_max_px: number | null;
  capacity: number;
  current_stock: number;
  reorder_point: number;
}

export type Price = {
  id: string;
  org_id: string;
  product_id: string;
  machine_id: string | null;
  price_cents: number;
  currency: string;
  discount_pct: number | null;
  valid_from: string;
  valid_to: string | null;
}

export type Customer = {
  id: string;
  org_id: string;
  external_user_id: string | null;
  card_hash: string;
  email: string | null;
  is_blacklisted: boolean;
  blacklist_reason: string | null;
  blacklisted_at: string | null;
  blacklisted_by: string | null;
  outstanding_debt_cents: number;
  debt_failure_count: number;
  next_debt_retry_at: string | null;
  created_at: string;
}

export type Transaction = {
  id: string;
  org_id: string;
  machine_id: string;
  customer_id: string | null;
  customer_card_hash: string | null;
  status: TransactionStatus;
  total_cents: number;
  currency: string;
  stripe_payment_intent_id: string | null;
  opened_at: string | null;
  closed_at: string | null;
  created_at: string;
}

export type TransactionItem = {
  id: string;
  transaction_id: string;
  product_id: string | null;
  quantity: number;
  unit_price_cents: number;
  yolo_confidence: number | null;
  spatial_confidence: number | null;
  fused_confidence: number | null;
  detection_method: DetectionMethod;
}

export type Anomaly = {
  id: string;
  transaction_id: string | null;
  machine_id: string;
  type: AnomalyType;
  description: string | null;
  clip_url: string | null;
  status: AnomalyStatus;
  resolution_note: string | null;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
}

export type InventoryEvent = {
  id: number;
  machine_id: string;
  product_id: string | null;
  slot_id: string | null;
  event_type: InventoryEventType;
  quantity_delta: number;
  quantity_after: number;
  performed_by: string | null;
  notes: string | null;
  created_at: string;
}

export type RouteRow = {
  id: string;
  org_id: string;
  name: string;
  assigned_to: string | null;
  stop_order: string[];
  scheduled_date: string | null;
  status: RouteStatus;
  created_at: string;
}

export type PickList = {
  id: string;
  org_id: string;
  machine_id: string;
  route_id: string | null;
  generated_at: string;
  assigned_to: string | null;
  status: PickListStatus;
}

export type PickListItem = {
  id: string;
  pick_list_id: string;
  product_id: string;
  slot_id: string | null;
  quantity_needed: number;
  quantity_loaded: number;
  is_confirmed: boolean;
}

export type SentryEvent = {
  id: string;
  machine_id: string;
  triggered_at: string;
  clip_url: string | null;
  trigger_type: SentryTriggerType;
  acknowledged_by: string | null;
  acknowledged_at: string | null;
}

export type SavedView = {
  id: string;
  profile_id: string;
  page: SavedViewPage;
  name: string;
  filters: Json;
  is_pinned: boolean;
  is_default: boolean;
  created_at: string;
}

export type MaintenanceSession = {
  id: string;
  machine_id: string;
  opened_by: string | null;
  opened_at: string;
  closed_at: string | null;
  notes: string | null;
}

export type NotificationRow = {
  id: string;
  org_id: string;
  profile_id: string | null;
  event_type: NotificationEventType;
  title: string;
  body: string | null;
  href: string | null;
  read_at: string | null;
  created_at: string;
}

export type Payout = {
  id: string;
  org_id: string;
  amount_cents: number;
  currency: string;
  status: PayoutStatus;
  stripe_transfer_id: string | null;
  initiated_by: string | null;
  created_at: string;
}

export type CompetitorPrice = {
  id: string;
  org_id: string;
  product_id: string;
  competitor_name: string;
  price_cents: number;
  noted_by: string | null;
  created_at: string;
}

export type ActivityEvent = {
  id: number;
  org_id: string;
  machine_id: string | null;
  actor_id: string | null;
  event_type: string;
  summary: string;
  metadata: Json;
  created_at: string;
}

type Rel = {
  foreignKeyName: string;
  columns: string[];
  isOneToOne?: boolean;
  referencedRelation: string;
  referencedColumns: string[];
};

type TableShape<Row, Rels extends Rel[] = []> = {
  Row: Row;
  Insert: Partial<Row>;
  Update: Partial<Row>;
  Relationships: Rels;
};

type FK<Col extends string, Ref extends string> = {
  foreignKeyName: `${string}_${Col}_fkey`;
  columns: [Col];
  isOneToOne: false;
  referencedRelation: Ref;
  referencedColumns: ['id'];
};

export type Database = {
  public: {
    Tables: {
      organizations: TableShape<Organization>;
      profiles: TableShape<Profile, [FK<'org_id', 'organizations'>]>;
      machines: TableShape<Machine, [FK<'org_id', 'organizations'>]>;
      machine_telemetry: TableShape<MachineTelemetry, [FK<'machine_id', 'machines'>]>;
      products: TableShape<Product, [FK<'org_id', 'organizations'>]>;
      planograms: TableShape<
        Planogram,
        [FK<'machine_id', 'machines'>, FK<'created_by', 'profiles'>]
      >;
      planogram_slots: TableShape<
        PlanogramSlot,
        [FK<'planogram_id', 'planograms'>, FK<'product_id', 'products'>]
      >;
      prices: TableShape<
        Price,
        [FK<'org_id', 'organizations'>, FK<'product_id', 'products'>, FK<'machine_id', 'machines'>]
      >;
      customers: TableShape<
        Customer,
        [FK<'org_id', 'organizations'>, FK<'blacklisted_by', 'profiles'>]
      >;
      transactions: TableShape<
        Transaction,
        [
          FK<'org_id', 'organizations'>,
          FK<'machine_id', 'machines'>,
          FK<'customer_id', 'customers'>,
        ]
      >;
      transaction_items: TableShape<
        TransactionItem,
        [FK<'transaction_id', 'transactions'>, FK<'product_id', 'products'>]
      >;
      anomalies: TableShape<
        Anomaly,
        [
          FK<'transaction_id', 'transactions'>,
          FK<'machine_id', 'machines'>,
          FK<'resolved_by', 'profiles'>,
        ]
      >;
      inventory_events: TableShape<
        InventoryEvent,
        [
          FK<'machine_id', 'machines'>,
          FK<'product_id', 'products'>,
          FK<'slot_id', 'planogram_slots'>,
          FK<'performed_by', 'profiles'>,
        ]
      >;
      routes: TableShape<
        RouteRow,
        [FK<'org_id', 'organizations'>, FK<'assigned_to', 'profiles'>]
      >;
      pick_lists: TableShape<
        PickList,
        [
          FK<'org_id', 'organizations'>,
          FK<'machine_id', 'machines'>,
          FK<'route_id', 'routes'>,
          FK<'assigned_to', 'profiles'>,
        ]
      >;
      pick_list_items: TableShape<
        PickListItem,
        [
          FK<'pick_list_id', 'pick_lists'>,
          FK<'product_id', 'products'>,
          FK<'slot_id', 'planogram_slots'>,
        ]
      >;
      sentry_events: TableShape<
        SentryEvent,
        [FK<'machine_id', 'machines'>, FK<'acknowledged_by', 'profiles'>]
      >;
      saved_views: TableShape<SavedView, [FK<'profile_id', 'profiles'>]>;
      maintenance_sessions: TableShape<
        MaintenanceSession,
        [FK<'machine_id', 'machines'>, FK<'opened_by', 'profiles'>]
      >;
      notifications: TableShape<
        NotificationRow,
        [FK<'org_id', 'organizations'>, FK<'profile_id', 'profiles'>]
      >;
      payouts: TableShape<
        Payout,
        [FK<'org_id', 'organizations'>, FK<'initiated_by', 'profiles'>]
      >;
      competitor_prices: TableShape<
        CompetitorPrice,
        [
          FK<'org_id', 'organizations'>,
          FK<'product_id', 'products'>,
          FK<'noted_by', 'profiles'>,
        ]
      >;
      activity_events: TableShape<
        ActivityEvent,
        [
          FK<'org_id', 'organizations'>,
          FK<'machine_id', 'machines'>,
          FK<'actor_id', 'profiles'>,
        ]
      >;
    };
    Views: Record<string, never>;
    Functions: {
      get_effective_price: {
        Args: { p_product: string; p_machine: string };
        Returns: number;
      };
    };
    Enums: {
      user_role: UserRole;
      machine_status: MachineStatus;
      transaction_status: TransactionStatus;
      anomaly_type: AnomalyType;
      anomaly_status: AnomalyStatus;
    };
  };
}
