-- ============================================
-- Warehouse Management App - Supabase Schema
-- Run this in Supabase SQL Editor
-- ============================================

-- Enable UUID generation
create extension if not exists "uuid-ossp";

-- ============================================
-- PROFILES (extends Supabase auth.users)
-- ============================================
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text not null,
  full_name text not null,
  role text not null check (role in (
    'admin', 'warehouse_manager', 'warehouse_staff',
    'maintenance_manager', 'maintenance_staff', 'maintenance_trusted'
  )),
  pin text,
  is_active boolean default true,
  created_at timestamptz default now()
);

alter table public.profiles enable row level security;

create policy "Users can view all profiles"
  on public.profiles for select using (true);

create policy "Admins can manage profiles"
  on public.profiles for all using (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

create policy "Users can update own profile"
  on public.profiles for update using (auth.uid() = id);

-- ============================================
-- CATEGORIES
-- ============================================
create table public.categories (
  id uuid default uuid_generate_v4() primary key,
  name text not null unique,
  created_at timestamptz default now()
);

alter table public.categories enable row level security;

create policy "Anyone can view categories"
  on public.categories for select using (true);

create policy "Admins and warehouse managers can manage categories"
  on public.categories for all using (
    exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'warehouse_manager'))
  );

-- ============================================
-- ITEMS
-- ============================================
create table public.items (
  id uuid default uuid_generate_v4() primary key,
  name text not null,
  description text,
  image_url text,
  quantity integer not null default 0,
  unit_type text not null default 'piece',
  category_id uuid references public.categories(id) on delete set null,
  low_stock_threshold integer not null default 5,
  created_at timestamptz default now()
);

alter table public.items enable row level security;

create policy "Anyone can view items"
  on public.items for select using (true);

create policy "Admins and warehouse managers can manage items"
  on public.items for all using (
    exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'warehouse_manager'))
  );

-- ============================================
-- LOCATIONS
-- ============================================
create table public.locations (
  id uuid default uuid_generate_v4() primary key,
  name text not null,
  description text,
  created_by uuid references public.profiles(id),
  created_at timestamptz default now()
);

alter table public.locations enable row level security;

create policy "Anyone can view locations"
  on public.locations for select using (true);

create policy "Authorized roles can manage locations"
  on public.locations for all using (
    exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'warehouse_manager', 'maintenance_manager'))
  );

-- ============================================
-- ORDERS
-- ============================================
create table public.orders (
  id uuid default uuid_generate_v4() primary key,
  order_number text not null unique,
  ordered_by uuid references public.profiles(id) not null,
  location_id uuid references public.locations(id) not null,
  status text not null default 'pending_approval' check (status in (
    'pending_approval', 'approved', 'rejected', 'picking', 'ready', 'collected', 'cancelled'
  )),
  approved_by uuid references public.profiles(id),
  approved_at timestamptz,
  picked_by uuid references public.profiles(id),
  collected_at timestamptz,
  notes text,
  created_at timestamptz default now()
);

alter table public.orders enable row level security;

create policy "Users can view relevant orders"
  on public.orders for select using (true);

create policy "Maintenance staff can create orders"
  on public.orders for insert with check (auth.uid() = ordered_by);

create policy "Authorized roles can update orders"
  on public.orders for update using (
    auth.uid() = ordered_by or
    exists (select 1 from public.profiles where id = auth.uid() and role in (
      'admin', 'warehouse_manager', 'warehouse_staff', 'maintenance_manager'
    ))
  );

-- ============================================
-- ORDER ITEMS
-- ============================================
create table public.order_items (
  id uuid default uuid_generate_v4() primary key,
  order_id uuid references public.orders(id) on delete cascade not null,
  item_id uuid references public.items(id) not null,
  quantity_requested integer not null,
  quantity_picked integer
);

alter table public.order_items enable row level security;

create policy "Anyone can view order items"
  on public.order_items for select using (true);

create policy "Users can insert order items"
  on public.order_items for insert with check (true);

create policy "Authorized roles can update order items"
  on public.order_items for update using (
    exists (select 1 from public.profiles where id = auth.uid() and role in (
      'admin', 'warehouse_manager', 'warehouse_staff'
    ))
  );

-- ============================================
-- ACTIVITY LOGS
-- ============================================
create table public.activity_logs (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) not null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb,
  created_at timestamptz default now()
);

alter table public.activity_logs enable row level security;

create policy "Admins and managers can view logs"
  on public.activity_logs for select using (
    exists (select 1 from public.profiles where id = auth.uid() and role in (
      'admin', 'warehouse_manager', 'maintenance_manager'
    ))
  );

create policy "System can insert logs"
  on public.activity_logs for insert with check (true);

-- ============================================
-- STOCK ALERTS
-- ============================================
create table public.stock_alerts (
  id uuid default uuid_generate_v4() primary key,
  item_id uuid references public.items(id) on delete cascade not null,
  acknowledged boolean default false,
  created_at timestamptz default now()
);

alter table public.stock_alerts enable row level security;

create policy "Authorized roles can view alerts"
  on public.stock_alerts for select using (
    exists (select 1 from public.profiles where id = auth.uid() and role in (
      'admin', 'warehouse_manager', 'warehouse_staff'
    ))
  );

create policy "System can manage alerts"
  on public.stock_alerts for all using (true);

-- ============================================
-- FUNCTIONS
-- ============================================

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', 'New User'),
    coalesce(new.raw_user_meta_data->>'role', 'maintenance_staff')
  );
  return new;
end;
$$ language plpgsql security definer;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Generate order number
create or replace function public.generate_order_number()
returns trigger as $$
declare
  next_num integer;
begin
  select coalesce(max(cast(substring(order_number from 5) as integer)), 0) + 1
  into next_num
  from public.orders;
  new.order_number := 'ORD-' || lpad(next_num::text, 5, '0');
  return new;
end;
$$ language plpgsql;

create or replace trigger set_order_number
  before insert on public.orders
  for each row execute procedure public.generate_order_number();

-- Check low stock and create alert
create or replace function public.check_low_stock()
returns trigger as $$
begin
  if new.quantity <= new.low_stock_threshold then
    insert into public.stock_alerts (item_id)
    values (new.id)
    on conflict do nothing;
  end if;
  return new;
end;
$$ language plpgsql;

create or replace trigger on_item_stock_change
  after update of quantity on public.items
  for each row execute procedure public.check_low_stock();

-- ============================================
-- SEED DATA (for development)
-- ============================================

-- Insert default categories
insert into public.categories (name) values
  ('Electrical'),
  ('Plumbing'),
  ('Hardware'),
  ('Safety Equipment'),
  ('Cleaning Supplies'),
  ('Tools'),
  ('Paint & Finishing'),
  ('HVAC'),
  ('Lighting'),
  ('General');

-- Insert sample locations
-- (These will need a valid created_by UUID after first admin is created)
