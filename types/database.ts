export type UserRole =
  | 'admin'
  | 'warehouse_manager'
  | 'warehouse_staff'
  | 'maintenance_manager'
  | 'maintenance_staff'
  | 'maintenance_trusted';

export type OrderStatus =
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'picking'
  | 'ready'
  | 'collected'
  | 'cancelled';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  pin?: string;
  is_active: boolean;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  created_at: string;
}

export interface Item {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  quantity: number;
  unit_type: string;
  category_id: string | null;
  low_stock_threshold: number;
  created_at: string;
  category?: Category;
}

export interface Location {
  id: string;
  name: string;
  description: string | null;
  created_by: string;
  created_at: string;
}

export interface Order {
  id: string;
  order_number: string;
  ordered_by: string;
  location_id: string;
  status: OrderStatus;
  approved_by: string | null;
  approved_at: string | null;
  picked_by: string | null;
  collected_at: string | null;
  notes: string | null;
  created_at: string;
  // Joined fields
  ordered_by_profile?: Profile;
  approved_by_profile?: Profile;
  picked_by_profile?: Profile;
  location?: Location;
  order_items?: OrderItem[];
}

export interface OrderItem {
  id: string;
  order_id: string;
  item_id: string;
  quantity_requested: number;
  quantity_picked: number | null;
  item?: Item;
}

export interface ActivityLog {
  id: string;
  user_id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
  user?: Profile;
}

export interface StockAlert {
  id: string;
  item_id: string;
  acknowledged: boolean;
  created_at: string;
  item?: Item;
}

// Supabase Database type helper
export interface Database {
  public: {
    Tables: {
      profiles: { Row: Profile; Insert: Partial<Profile>; Update: Partial<Profile> };
      categories: { Row: Category; Insert: Partial<Category>; Update: Partial<Category> };
      items: { Row: Item; Insert: Partial<Item>; Update: Partial<Item> };
      locations: { Row: Location; Insert: Partial<Location>; Update: Partial<Location> };
      orders: { Row: Order; Insert: Partial<Order>; Update: Partial<Order> };
      order_items: { Row: OrderItem; Insert: Partial<OrderItem>; Update: Partial<OrderItem> };
      activity_logs: { Row: ActivityLog; Insert: Partial<ActivityLog>; Update: Partial<ActivityLog> };
      stock_alerts: { Row: StockAlert; Insert: Partial<StockAlert>; Update: Partial<StockAlert> };
    };
    Views: {};
    Functions: {};
    Enums: {};
  };
}
