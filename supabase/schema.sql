-- ============================================================
-- DEEP COMPUTERS — Day 1 Schema
-- ============================================================

-- 1) USERS & ROLES
do $$ begin
  if not exists (select 1 from pg_type where typname = 'user_role') then
    create type user_role as enum ('admin', 'salesperson');
  end if;
end $$;
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  role user_role not null default 'salesperson',
  created_at timestamptz default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, role)
  values (
    new.id,
    new.email,
    case when (select count(*) from public.profiles) = 0 then 'admin'::user_role
         else 'salesperson'::user_role end
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- 2) INVENTORY
create table if not exists public.inventory (
  id uuid primary key default gen_random_uuid(),
  item_name text not null unique,
  category text,
  brand text,
  price numeric(12, 2) not null default 0,
  quantity integer not null default 0,
  unit text default 'NOS',
  hsn_code text,
  last_synced_at timestamptz default now(),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_inventory_qty on public.inventory(quantity);
create index if not exists idx_inventory_category on public.inventory(category);
create index if not exists idx_inventory_search
  on public.inventory using gin (to_tsvector('english', item_name));


-- 3) SYNC AUDIT LOG
create table if not exists public.sync_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id),
  filename text,
  rows_inserted int default 0,
  rows_updated int default 0,
  rows_skipped int default 0,
  total_rows int default 0,
  notes text,
  created_at timestamptz default now()
);


-- 4) ROW-LEVEL SECURITY
alter table public.profiles enable row level security;
alter table public.inventory enable row level security;
alter table public.sync_log enable row level security;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists(
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

drop policy if exists "profiles_read_self" on public.profiles;
create policy "profiles_read_self" on public.profiles
  for select using (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_admin_update" on public.profiles;
create policy "profiles_admin_update" on public.profiles
  for update using (public.is_admin());

drop policy if exists "inventory_read_all" on public.inventory;
create policy "inventory_read_all" on public.inventory
  for select using (auth.role() = 'authenticated');

drop policy if exists "inventory_admin_write" on public.inventory;
create policy "inventory_admin_write" on public.inventory
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "sync_log_admin" on public.sync_log;
create policy "sync_log_admin" on public.sync_log
  for all using (public.is_admin()) with check (public.is_admin());


-- 5) HOUSEKEEPING
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_inventory_touch on public.inventory;
create trigger trg_inventory_touch
  before update on public.inventory
  for each row execute function public.touch_updated_at();