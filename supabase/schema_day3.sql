-- ============================================================
-- DEEP COMPUTERS — Day 3 Schema migration
-- Run this in Supabase → SQL Editor (after schema.sql)
-- ============================================================

-- 1) QUOTATION STATUS ENUM
do $$ begin
  if not exists (select 1 from pg_type where typname = 'quotation_status') then
    create type quotation_status as enum ('draft', 'sent', 'accepted', 'rejected', 'expired');
  end if;
end $$;


-- 2) QUOTATIONS (header)
create table if not exists public.quotations (
  id uuid primary key default gen_random_uuid(),
  quote_number text unique not null,           -- e.g. "DC-2026-0042"

  -- Customer details
  customer_name text not null,
  customer_address text,
  customer_phone text,
  customer_gst text,

  -- Meta
  status quotation_status not null default 'draft',
  profile text,                                 -- OFFICE / GAMING / etc.
  budget numeric(12, 2),
  notes text,                                   -- internal notes

  -- Money
  subtotal numeric(12, 2) not null default 0,
  cgst_pct numeric(5, 2) not null default 9,
  sgst_pct numeric(5, 2) not null default 9,
  cgst_amount numeric(12, 2) not null default 0,
  sgst_amount numeric(12, 2) not null default 0,
  discount numeric(12, 2) not null default 0,
  grand_total numeric(12, 2) not null default 0,

  -- Audit
  created_by uuid references auth.users(id),
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  valid_until date
);

create index if not exists idx_quotations_status on public.quotations(status);
create index if not exists idx_quotations_created on public.quotations(created_at desc);
create index if not exists idx_quotations_customer on public.quotations(customer_name);


-- 3) QUOTATION ITEMS (line items)
create table if not exists public.quotation_items (
  id uuid primary key default gen_random_uuid(),
  quotation_id uuid not null references public.quotations(id) on delete cascade,
  slot text not null,                           -- PROCESSOR, RAM, etc.
  position int not null default 0,              -- row order in the PDF
  inventory_id uuid references public.inventory(id) on delete set null,
  item_name text not null,                      -- snapshot, in case inventory item is renamed/deleted
  description text,                             -- optional extra text
  hsn_code text,
  quantity int not null default 1,
  unit_price numeric(12, 2) not null default 0,
  amount numeric(12, 2) not null default 0,     -- quantity * unit_price (denormalized for fast totals)
  locked boolean not null default false,        -- if true, AI suggestions won't overwrite this row
  ai_reason text,                                -- why the AI picked this
  created_at timestamptz default now()
);

create index if not exists idx_quotation_items_quotation on public.quotation_items(quotation_id);


-- 4) QUOTE-NUMBER SEQUENCE GENERATOR
-- Format: DC-YYYY-NNNN, resets per year
create table if not exists public.quote_counters (
  year int primary key,
  last_n int not null default 0
);

create or replace function public.next_quote_number()
returns text
language plpgsql
security definer set search_path = public
as $$
declare
  yr int := extract(year from now())::int;
  n int;
begin
  insert into public.quote_counters (year, last_n)
  values (yr, 1)
  on conflict (year) do update set last_n = quote_counters.last_n + 1
  returning last_n into n;

  return 'DC-' || yr::text || '-' || lpad(n::text, 4, '0');
end;
$$;


-- 5) ROW-LEVEL SECURITY
alter table public.quotations enable row level security;
alter table public.quotation_items enable row level security;
alter table public.quote_counters enable row level security;

-- Quotations: authenticated users can read all, only creator/admin can edit
drop policy if exists "quotations_read_all" on public.quotations;
create policy "quotations_read_all" on public.quotations
  for select using (auth.role() = 'authenticated');

drop policy if exists "quotations_insert_auth" on public.quotations;
create policy "quotations_insert_auth" on public.quotations
  for insert with check (auth.role() = 'authenticated' and created_by = auth.uid());

drop policy if exists "quotations_update_own_or_admin" on public.quotations;
create policy "quotations_update_own_or_admin" on public.quotations
  for update using (created_by = auth.uid() or public.is_admin());

drop policy if exists "quotations_delete_admin" on public.quotations;
create policy "quotations_delete_admin" on public.quotations
  for delete using (public.is_admin());

-- Quotation items follow quotation permissions (any auth user can read; insert/update if they own the parent)
drop policy if exists "qitems_read_all" on public.quotation_items;
create policy "qitems_read_all" on public.quotation_items
  for select using (auth.role() = 'authenticated');

drop policy if exists "qitems_write_own_or_admin" on public.quotation_items;
create policy "qitems_write_own_or_admin" on public.quotation_items
  for all using (
    exists (
      select 1 from public.quotations q
      where q.id = quotation_id
        and (q.created_by = auth.uid() or public.is_admin())
    )
  ) with check (
    exists (
      select 1 from public.quotations q
      where q.id = quotation_id
        and (q.created_by = auth.uid() or public.is_admin())
    )
  );

-- Quote counters: server-only
drop policy if exists "quote_counters_none" on public.quote_counters;
create policy "quote_counters_none" on public.quote_counters
  for all using (false) with check (false);


-- 6) UPDATED_AT TRIGGER
drop trigger if exists trg_quotations_touch on public.quotations;
create trigger trg_quotations_touch
  before update on public.quotations
  for each row execute function public.touch_updated_at();
