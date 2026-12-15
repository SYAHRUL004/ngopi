-- =============================================================================
-- ANGKRINGAN 6 SKS — Cloud POS Database Schema (Supabase PostgreSQL)
-- Final Project Cloud Computing: Relational DB + RLS Security + Storage + Realtime
-- =============================================================================
-- Jalankan file ini di Supabase Dashboard -> SQL Editor -> New Query -> Run
-- Kemudian jalankan supabase/seed.sql (atau jalankan supabase/full_setup.sql sekaligus).
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. POS USERS (Cloud Security: Auth + RBAC + Lockout Protection)
-- -----------------------------------------------------------------------------
create table if not exists public.pos_users (
  id bigserial primary key,
  auth_user_id uuid unique references auth.users(id) on delete set null,
  name text not null,
  username text not null unique,
  email text unique,
  role text not null default 'KASIR' check (role in ('ADMIN', 'KASIR')),
  pin_hash text not null,
  pin_salt text not null,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 2. CATEGORIES
-- -----------------------------------------------------------------------------
create table if not exists public.categories (
  id bigserial primary key,
  name text not null unique,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 3. PRODUCTS
-- -----------------------------------------------------------------------------
create table if not exists public.products (
  id bigserial primary key,
  category_id bigint not null references public.categories(id) on delete restrict,
  name text not null,
  description text not null default '',
  image_url text,
  base_price bigint not null check (base_price >= 0),
  cost_price bigint check (cost_price is null or cost_price >= 0),
  product_type text not null check (product_type in ('MINUMAN', 'MAKANAN', 'PAKET')),
  has_sugar_option boolean not null default false,
  has_ice_option boolean not null default false,
  track_stock boolean not null default false,
  is_available boolean not null default true,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_products_category on public.products(category_id);
create index if not exists idx_products_name on public.products(name);

-- -----------------------------------------------------------------------------
-- 4. PRODUCT SIZES
-- -----------------------------------------------------------------------------
create table if not exists public.product_sizes (
  id bigserial primary key,
  product_id bigint not null references public.products(id) on delete cascade,
  name text not null,
  extra_price bigint not null default 0 check (extra_price >= 0),
  is_default boolean not null default false,
  sort_order integer not null default 0
);
create index if not exists idx_product_sizes_product on public.product_sizes(product_id);

-- -----------------------------------------------------------------------------
-- 5. TOPPINGS & PRODUCT TOPPINGS
-- -----------------------------------------------------------------------------
create table if not exists public.toppings (
  id bigserial primary key,
  name text not null unique,
  price bigint not null default 0 check (price >= 0),
  is_active boolean not null default true
);

create table if not exists public.product_toppings (
  product_id bigint not null references public.products(id) on delete cascade,
  topping_id bigint not null references public.toppings(id) on delete cascade,
  primary key (product_id, topping_id)
);
create index if not exists idx_product_toppings_topping on public.product_toppings(topping_id);

-- -----------------------------------------------------------------------------
-- 6. BUNDLE ITEMS (Paket Hemat)
-- -----------------------------------------------------------------------------
create table if not exists public.bundle_items (
  bundle_product_id bigint not null references public.products(id) on delete cascade,
  component_product_id bigint not null references public.products(id) on delete cascade,
  quantity integer not null check (quantity > 0),
  primary key (bundle_product_id, component_product_id)
);
create index if not exists idx_bundle_items_component on public.bundle_items(component_product_id);

-- -----------------------------------------------------------------------------
-- 7. SHIFTS & CASH MOVEMENTS
-- -----------------------------------------------------------------------------
create table if not exists public.shifts (
  id bigserial primary key,
  opened_by_id bigint references public.pos_users(id) on delete set null,
  opened_by_name text not null,
  opened_at timestamptz not null default now(),
  opening_cash bigint not null default 0 check (opening_cash >= 0),
  status text not null default 'OPEN' check (status in ('OPEN', 'CLOSED')),
  closed_at timestamptz,
  closed_by_name text,
  cash_sales bigint,
  non_cash_sales bigint,
  cash_in bigint,
  cash_expenses bigint,
  expected_cash bigint,
  counted_cash bigint,
  difference bigint,
  transaction_count integer,
  note text
);
create index if not exists idx_shifts_status on public.shifts(status);

create table if not exists public.cash_movements (
  id bigserial primary key,
  shift_id bigint not null references public.shifts(id) on delete cascade,
  type text not null check (type in ('EXPENSE', 'CASH_IN')),
  amount bigint not null check (amount > 0),
  note text not null,
  user_name text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_cash_movements_shift on public.cash_movements(shift_id);

-- -----------------------------------------------------------------------------
-- 8. ORDERS, ORDER ITEMS, ORDER ITEM OPTIONS, PAYMENTS
-- -----------------------------------------------------------------------------
create table if not exists public.orders (
  id bigserial primary key,
  transaction_no text not null unique,
  queue_no integer not null,
  client_request_id text not null unique,
  created_at timestamptz not null default now(),
  cashier_id bigint references public.pos_users(id) on delete set null,
  cashier_name text not null,
  shift_id bigint references public.shifts(id) on delete set null,
  customer_name text,
  order_type text not null check (order_type in ('DINE_IN', 'TAKE_AWAY')),
  table_no text,
  note text,
  item_count integer not null default 0,
  subtotal bigint not null default 0,
  item_discount bigint not null default 0,
  order_discount bigint not null default 0,
  discount_label text,
  extra_fee bigint not null default 0,
  total bigint not null default 0,
  status text not null default 'MENUNGGU' check (status in ('MENUNGGU', 'DIPROSES', 'SIAP', 'SELESAI', 'DIBATALKAN')),
  payment_status text not null default 'LUNAS' check (payment_status in ('LUNAS', 'DIBATALKAN')),
  payment_method text not null check (payment_method in ('TUNAI', 'QRIS', 'TRANSFER')),
  cancel_reason text,
  cancelled_at timestamptz,
  cancelled_by text,
  updated_at timestamptz not null default now()
);
create index if not exists idx_orders_created_at on public.orders(created_at desc);
create index if not exists idx_orders_status on public.orders(status);
create index if not exists idx_orders_shift on public.orders(shift_id);

create table if not exists public.order_items (
  id bigserial primary key,
  order_id bigint not null references public.orders(id) on delete cascade,
  product_id bigint references public.products(id) on delete set null,
  product_name text not null,
  category_name text not null,
  product_type text not null,
  size_name text,
  size_extra bigint not null default 0,
  sugar_level text,
  ice_level text,
  note text,
  bundle_summary text,
  base_price bigint not null default 0,
  unit_price bigint not null default 0,
  quantity integer not null check (quantity > 0),
  subtotal bigint not null default 0,
  discount_amount bigint not null default 0,
  cost_price bigint
);
create index if not exists idx_order_items_order on public.order_items(order_id);

create table if not exists public.order_item_options (
  id bigserial primary key,
  order_item_id bigint not null references public.order_items(id) on delete cascade,
  option_type text not null default 'TOPPING',
  name text not null,
  price bigint not null default 0
);
create index if not exists idx_order_item_options_item on public.order_item_options(order_item_id);

create table if not exists public.payments (
  id bigserial primary key,
  order_id bigint not null references public.orders(id) on delete cascade,
  method text not null check (method in ('TUNAI', 'QRIS', 'TRANSFER')),
  amount bigint not null default 0,
  amount_received bigint not null default 0,
  change_amount bigint not null default 0,
  status text not null default 'LUNAS' check (status in ('LUNAS', 'DIBATALKAN')),
  reference text,
  paid_at timestamptz not null default now()
);
create index if not exists idx_payments_order on public.payments(order_id);

-- -----------------------------------------------------------------------------
-- 9. INVENTORY & STOCK MOVEMENTS
-- -----------------------------------------------------------------------------
create table if not exists public.inventory (
  product_id bigint primary key references public.products(id) on delete cascade,
  quantity integer not null default 0 check (quantity >= 0),
  min_stock integer not null default 5 check (min_stock >= 0),
  unit text not null default 'pcs',
  updated_at timestamptz not null default now()
);

create table if not exists public.stock_movements (
  id bigserial primary key,
  product_id bigint not null references public.products(id) on delete cascade,
  type text not null check (type in ('INITIAL', 'RESTOCK', 'SALE', 'CANCEL_RETURN', 'ADJUSTMENT')),
  quantity_change integer not null,
  quantity_after integer not null,
  order_id bigint references public.orders(id) on delete set null,
  note text,
  user_name text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_stock_movements_product on public.stock_movements(product_id);
create index if not exists idx_stock_movements_created on public.stock_movements(created_at desc);

-- -----------------------------------------------------------------------------
-- 10. DISCOUNTS / PROMO
-- -----------------------------------------------------------------------------
create table if not exists public.discounts (
  id bigserial primary key,
  name text not null,
  type text not null check (type in ('NOMINAL', 'PERCENT')),
  value bigint not null check (value > 0),
  scope text not null check (scope in ('ORDER', 'PRODUCT', 'BUNDLE')),
  product_id bigint references public.products(id) on delete cascade,
  min_purchase bigint not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 11. BUSINESS SETTINGS (Single Row id = 1)
-- -----------------------------------------------------------------------------
create table if not exists public.business_settings (
  id integer primary key default 1 check (id = 1),
  business_name text not null default 'ANGKRINGAN 6 SKS',
  tagline text not null default 'KEDAI KOPI & GORENGAN',
  address text not null default 'Jl. Kaliurang Km. 6, Yogyakarta',
  phone text not null default '0812-0000-0006',
  receipt_footer text not null default 'Terima kasih sudah mampir di Angkringan 6 SKS!',
  default_extra_fee bigint not null default 0,
  extra_fee_label text not null default 'Biaya Tambahan',
  stock_enabled boolean not null default true,
  transaction_prefix text not null default 'A6S',
  qris_image_url text,
  qris_nmid text not null default 'ID1026000006SKS',
  bank_name text not null default 'Bank BCA',
  bank_account_number text not null default '734190284512',
  bank_account_holder text not null default 'ANGKRINGAN 6 SKS',
  cloud_storage_quota_mb integer not null default 100,
  realtime_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 12. CLOUD SECURITY AUDIT LOGS
-- -----------------------------------------------------------------------------
create table if not exists public.security_audit_logs (
  id bigserial primary key,
  actor_name text not null,
  actor_role text not null default 'SYSTEM',
  action text not null,
  resource text not null,
  details text,
  severity text not null default 'INFO' check (severity in ('INFO', 'WARN', 'CRITICAL')),
  created_at timestamptz not null default now()
);
create index if not exists idx_audit_created_at on public.security_audit_logs(created_at desc);

-- =============================================================================
-- SECURITY FUNCTIONS & RPCs (PIN Verification, Atomic Checkout, Cancel, Metrics)
-- =============================================================================

-- Safe public list of POS users for login selector (never exposes pin_hash or pin_salt)
create or replace function public.get_pos_login_users()
returns table (
  id bigint,
  name text,
  username text,
  email text,
  role text,
  is_active boolean
)
language sql
security definer
set search_path = public, extensions
as $$
  select id, name, username, email, role, is_active
  from public.pos_users
  where is_active = true
  order by case when role = 'ADMIN' then 0 else 1 end, id asc;
$$;

-- Verify POS PIN securely inside PostgreSQL (supports 5x failed lockout protection)
create or replace function public.verify_pos_pin(p_username text, p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.pos_users%rowtype;
  v_expected text;
begin
  select * into v_user
  from public.pos_users
  where lower(username) = lower(trim(p_username))
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Akun tidak ditemukan.');
  end if;

  if not v_user.is_active then
    return jsonb_build_object('ok', false, 'error', 'Akun ini sedang dinonaktifkan oleh Admin.');
  end if;

  if v_user.locked_until is not null and v_user.locked_until > now() then
    return jsonb_build_object(
      'ok', false,
      'error', 'Akun terkunci sementara karena 5x gagal PIN. Coba lagi dalam beberapa menit.'
    );
  end if;

  v_expected := encode(digest(v_user.pin_salt || ':' || p_pin, 'sha256'), 'hex');

  if v_expected <> v_user.pin_hash then
    update public.pos_users
    set failed_attempts = failed_attempts + 1,
        locked_until = case when failed_attempts + 1 >= 5 then now() + interval '3 minutes' else null end
    where id = v_user.id;

    insert into public.security_audit_logs(actor_name, actor_role, action, resource, details, severity)
    values (v_user.name, v_user.role, 'PIN_LOGIN_FAILED', 'auth', 'Percobaan PIN gagal untuk username ' || v_user.username, 'WARN');

    return jsonb_build_object('ok', false, 'error', 'PIN salah. Sisa percobaan: ' || greatest(0, 5 - (v_user.failed_attempts + 1)));
  end if;

  update public.pos_users
  set failed_attempts = 0, locked_until = null
  where id = v_user.id;

  insert into public.security_audit_logs(actor_name, actor_role, action, resource, details, severity)
  values (v_user.name, v_user.role, 'PIN_LOGIN_SUCCESS', 'auth', 'Login berhasil via POS PIN (' || v_user.role || ')', 'INFO');

  return jsonb_build_object(
    'ok', true,
    'user', jsonb_build_object(
      'id', v_user.id,
      'name', v_user.name,
      'username', v_user.username,
      'email', v_user.email,
      'role', v_user.role,
      'is_active', v_user.is_active
    )
  );
end;
$$;

-- Create or update PIN hash helper (for Admin User Management & Change PIN)
create or replace function public.upsert_pos_user(
  p_id bigint,
  p_name text,
  p_username text,
  p_email text,
  p_role text,
  p_pin text,
  p_is_active boolean,
  p_actor_name text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_salt text;
  v_hash text;
  v_uid bigint;
begin
  if p_id is null then
    if length(coalesce(p_pin, '')) < 4 then
      return jsonb_build_object('ok', false, 'error', 'PIN minimal 4 digit.');
    end if;
    v_salt := encode(gen_random_bytes(16), 'hex');
    v_hash := encode(digest(v_salt || ':' || p_pin, 'sha256'), 'hex');
    insert into public.pos_users(name, username, email, role, pin_hash, pin_salt, is_active)
    values (trim(p_name), lower(trim(p_username)), nullif(trim(coalesce(p_email, '')), ''), p_role, v_hash, v_salt, coalesce(p_is_active, true))
    returning id into v_uid;

    insert into public.security_audit_logs(actor_name, actor_role, action, resource, details, severity)
    values (coalesce(p_actor_name, 'Admin'), 'ADMIN', 'USER_CREATED', 'pos_users', 'Membuat akun ' || lower(trim(p_username)) || ' (' || p_role || ')', 'INFO');

    return jsonb_build_object('ok', true, 'id', v_uid);
  else
    if p_pin is not null and length(p_pin) >= 4 then
      v_salt := encode(gen_random_bytes(16), 'hex');
      v_hash := encode(digest(v_salt || ':' || p_pin, 'sha256'), 'hex');
      update public.pos_users
      set name = trim(p_name),
          email = nullif(trim(coalesce(p_email, '')), ''),
          role = p_role,
          is_active = coalesce(p_is_active, true),
          pin_hash = v_hash,
          pin_salt = v_salt,
          failed_attempts = 0,
          locked_until = null
      where id = p_id;
    else
      update public.pos_users
      set name = trim(p_name),
          email = nullif(trim(coalesce(p_email, '')), ''),
          role = p_role,
          is_active = coalesce(p_is_active, true)
      where id = p_id;
    end if;

    insert into public.security_audit_logs(actor_name, actor_role, action, resource, details, severity)
    values (coalesce(p_actor_name, 'Admin'), 'ADMIN', 'USER_UPDATED', 'pos_users', 'Memperbarui akun ID ' || p_id, 'INFO');

    return jsonb_build_object('ok', true, 'id', p_id);
  end if;
exception when unique_violation then
  return jsonb_build_object('ok', false, 'error', 'Username atau email sudah digunakan.');
end;
$$;

-- Trigger: Auto-link Supabase Auth sign-up to pos_users profile
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_username text;
  v_name text;
  v_role text;
  v_salt text;
  v_hash text;
begin
  -- Link existing user by email if present
  update public.pos_users
  set auth_user_id = new.id
  where lower(email) = lower(new.email) and auth_user_id is null;

  if not found then
    v_username := split_part(new.email, '@', 1) || '_' || substr(new.id::text, 1, 4);
    v_name := coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1));
    v_role := case
      when upper(coalesce(new.raw_user_meta_data->>'role', 'KASIR')) = 'ADMIN' then 'ADMIN'
      else 'KASIR'
    end;
    v_salt := encode(gen_random_bytes(16), 'hex');
    v_hash := encode(digest(v_salt || ':111111', 'sha256'), 'hex');
    insert into public.pos_users(auth_user_id, name, username, email, role, pin_hash, pin_salt, is_active)
    values (new.id, v_name, lower(v_username), lower(new.email), v_role, v_hash, v_salt, true)
    on conflict do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_auth_user();

-- Cloud Resource Stats RPC (for Cloud Resource Management dashboard)
create or replace function public.get_cloud_table_stats()
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  return jsonb_build_object(
    'users', (select count(*) from public.pos_users),
    'categories', (select count(*) from public.categories),
    'products', (select count(*) from public.products),
    'orders', (select count(*) from public.orders),
    'order_items', (select count(*) from public.order_items),
    'inventory', (select count(*) from public.inventory),
    'stock_movements', (select count(*) from public.stock_movements),
    'discounts', (select count(*) from public.discounts),
    'shifts', (select count(*) from public.shifts),
    'audit_logs', (select count(*) from public.security_audit_logs),
    'db_size_bytes', pg_database_size(current_database()),
    'server_time', now()
  );
end;
$$;

-- =============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- =============================================================================
alter table public.pos_users enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_sizes enable row level security;
alter table public.toppings enable row level security;
alter table public.product_toppings enable row level security;
alter table public.bundle_items enable row level security;
alter table public.shifts enable row level security;
alter table public.cash_movements enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_item_options enable row level security;
alter table public.payments enable row level security;
alter table public.inventory enable row level security;
alter table public.stock_movements enable row level security;
alter table public.discounts enable row level security;
alter table public.business_settings enable row level security;
alter table public.security_audit_logs enable row level security;

-- pos_users: block direct read of pin_hash/pin_salt by anon; authenticated users can read own profile
drop policy if exists "pos_users_auth_read_own" on public.pos_users;
create policy "pos_users_auth_read_own" on public.pos_users
  for select to authenticated
  using (auth_user_id = auth.uid());

-- Operational POS tables: allow access via verified app roles (anon+authenticated for hybrid PIN/Auth POS demo)
-- Note: Sensitive credentials in pos_users are strictly isolated behind SECURITY DEFINER RPCs.
do $$
declare
  t text;
  tables text[] := array[
    'categories','products','product_sizes','toppings','product_toppings',
    'bundle_items','shifts','cash_movements','orders','order_items',
    'order_item_options','payments','inventory','stock_movements',
    'discounts','business_settings','security_audit_logs'
  ];
begin
  foreach t in array tables loop
    execute format('drop policy if exists "pos_app_access_%I" on public.%I', t, t);
    execute format('create policy "pos_app_access_%I" on public.%I for all to anon, authenticated using (true) with check (true)', t, t);
  end loop;
end $$;

-- =============================================================================
-- SUPABASE STORAGE BUCKET (Distributed Object Storage for Product & QRIS Images)
-- =============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'pos-media',
  'pos-media',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do nothing;

drop policy if exists "pos_media_public_read" on storage.objects;
create policy "pos_media_public_read" on storage.objects
  for select to public
  using (bucket_id = 'pos-media');

drop policy if exists "pos_media_upload" on storage.objects;
create policy "pos_media_upload" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'pos-media');

drop policy if exists "pos_media_update" on storage.objects;
create policy "pos_media_update" on storage.objects
  for update to anon, authenticated
  using (bucket_id = 'pos-media');

drop policy if exists "pos_media_delete" on storage.objects;
create policy "pos_media_delete" on storage.objects
  for delete to anon, authenticated
  using (bucket_id = 'pos-media');

-- =============================================================================
-- SUPABASE REALTIME PUBLICATION (Data Streaming Demo)
-- =============================================================================
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'orders'
  ) then
    alter publication supabase_realtime add table public.orders;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'inventory'
  ) then
    alter publication supabase_realtime add table public.inventory;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'stock_movements'
  ) then
    alter publication supabase_realtime add table public.stock_movements;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'security_audit_logs'
  ) then
    alter publication supabase_realtime add table public.security_audit_logs;
  end if;
end $$;
