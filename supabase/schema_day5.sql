-- ============================================================
-- DEEP COMPUTERS — Day 5 Schema migration
-- Run this in Supabase → SQL Editor (after schema.sql and schema_day3.sql)
-- ============================================================

-- 1) SHOP SETTINGS (single-row, editable from /settings UI)
create table if not exists public.shop_settings (
  id int primary key default 1,
  shop_name text not null default 'DEEP COMPUTERS',
  tagline text default 'Sales · Service · Networking · AMC',
  address_line1 text default '163, Rama Complex, Near Axis Bank,',
  address_line2 text default 'Hoshangabad Road, Bhopal (MP) - 462026',
  phone text default '0755-4275365',
  mobile text default '',
  email text default '',
  gstin text default '23AAFPW3448R1ZZ',
  hsn_default text default '8471',
  bank_name text default '',
  bank_branch text default '',
  bank_account_no text default '',
  bank_ifsc text default '',
  authorised_for text default 'for DEEP COMPUTERS',
  terms text[] default array[
    'Prices quoted are valid for 7 days from the date of this quotation.',
    'Payment: 100% advance / on delivery (please confirm before order).',
    'Warranty: As per manufacturer''s standard policy.',
    'Goods once sold will not be taken back / exchanged.',
    'Delivery: Subject to stock availability at the time of order.',
    'Subject to BHOPAL jurisdiction only.'
  ],
  brand_footer text[] default array[
    'INTEL', 'AMD', 'NVIDIA', 'SAMSUNG', 'HP', 'DELL',
    'LENOVO', 'ASUS', 'GIGABYTE', 'CORSAIR', 'LOGITECH', 'EPSON'
  ],
  default_cgst_pct numeric(5,2) default 9,
  default_sgst_pct numeric(5,2) default 9,
  updated_at timestamptz default now(),
  updated_by uuid references auth.users(id),
  constraint shop_settings_singleton check (id = 1)
);

-- Seed the singleton row
insert into public.shop_settings (id) values (1) on conflict (id) do nothing;


-- 2) STOCK MOVEMENT LOG (audit trail for every quantity change)
do $$ begin
  if not exists (select 1 from pg_type where typname = 'stock_movement_kind') then
    create type stock_movement_kind as enum (
      'sale',         -- decremented because a quote was converted
      'purchase',     -- incremented (Tally sync brought in new stock)
      'adjustment',   -- manual correction
      'sync_set'      -- absolute set from a Tally sync
    );
  end if;
end $$;

create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  inventory_id uuid references public.inventory(id) on delete set null,
  item_name_snapshot text not null,
  kind stock_movement_kind not null,
  delta int not null,                          -- signed: +5 for purchase, -1 for sale
  qty_before int,
  qty_after int,
  quotation_id uuid references public.quotations(id) on delete set null,
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz default now()
);

create index if not exists idx_stock_movements_inv on public.stock_movements(inventory_id);
create index if not exists idx_stock_movements_created on public.stock_movements(created_at desc);
create index if not exists idx_stock_movements_quote on public.stock_movements(quotation_id);


-- 3) RPC: convert quotation → sale (atomic, transactional)
create or replace function public.convert_quote_to_sale(
  p_quotation_id uuid,
  p_user_id uuid,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_quote record;
  v_item record;
  v_inv record;
  v_qty_before int;
  v_qty_after int;
  v_decremented int := 0;
  v_skipped int := 0;
  v_warnings text[] := array[]::text[];
begin
  -- Lock the quotation row
  select * into v_quote from public.quotations where id = p_quotation_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Quotation not found');
  end if;

  if v_quote.status = 'accepted' then
    return jsonb_build_object('ok', false, 'error', 'Already converted to sale');
  end if;

  -- Walk each line, decrement stock atomically
  for v_item in
    select qi.*
    from public.quotation_items qi
    where qi.quotation_id = p_quotation_id
      and qi.inventory_id is not null
      and qi.quantity > 0
  loop
    -- Lock the inventory row
    select * into v_inv from public.inventory
      where id = v_item.inventory_id for update;

    if not found then
      v_warnings := array_append(v_warnings,
        format('Item "%s" no longer in inventory — skipped', v_item.item_name));
      v_skipped := v_skipped + 1;
      continue;
    end if;

    v_qty_before := v_inv.quantity;
    v_qty_after := v_qty_before - v_item.quantity;

    if v_qty_after < 0 then
      -- Allow negative stock but warn
      v_warnings := array_append(v_warnings,
        format('Negative stock for "%s": had %s, sold %s',
               v_inv.item_name, v_qty_before, v_item.quantity));
    end if;

    update public.inventory
      set quantity = v_qty_after,
          updated_at = now()
      where id = v_inv.id;

    insert into public.stock_movements (
      inventory_id, item_name_snapshot, kind, delta,
      qty_before, qty_after, quotation_id, notes, created_by
    ) values (
      v_inv.id, v_inv.item_name, 'sale', -v_item.quantity,
      v_qty_before, v_qty_after, p_quotation_id, p_notes, p_user_id
    );

    v_decremented := v_decremented + 1;
  end loop;

  -- Mark quotation accepted
  update public.quotations
    set status = 'accepted', updated_at = now()
    where id = p_quotation_id;

  return jsonb_build_object(
    'ok', true,
    'decremented', v_decremented,
    'skipped', v_skipped,
    'warnings', to_jsonb(v_warnings)
  );
end;
$$;


-- 4) DASHBOARD HELPERS (views for fast reads)
create or replace view public.v_dashboard_today as
  select
    count(*) filter (where date(created_at) = current_date) as today_count,
    count(*) filter (where date(created_at) = current_date and status = 'accepted') as today_sold,
    coalesce(sum(grand_total) filter (
      where date(created_at) = current_date and status = 'accepted'
    ), 0) as today_revenue,
    coalesce(sum(grand_total) filter (
      where date_trunc('month', created_at) = date_trunc('month', current_date)
        and status = 'accepted'
    ), 0) as month_revenue,
    count(*) filter (where status = 'draft') as open_drafts,
    count(*) filter (where status = 'sent') as pending_sent
  from public.quotations;


-- 5) ROW-LEVEL SECURITY
alter table public.shop_settings enable row level security;
alter table public.stock_movements enable row level security;

drop policy if exists "shop_settings_read_all" on public.shop_settings;
create policy "shop_settings_read_all" on public.shop_settings
  for select using (auth.role() = 'authenticated');

drop policy if exists "shop_settings_admin_update" on public.shop_settings;
create policy "shop_settings_admin_update" on public.shop_settings
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "stock_movements_read_auth" on public.stock_movements;
create policy "stock_movements_read_auth" on public.stock_movements
  for select using (auth.role() = 'authenticated');

-- Inserts only via the RPC (service role bypasses RLS anyway)
drop policy if exists "stock_movements_no_direct_write" on public.stock_movements;
create policy "stock_movements_no_direct_write" on public.stock_movements
  for insert with check (false);
