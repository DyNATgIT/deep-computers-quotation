-- ============================================================
-- DEEP COMPUTERS — Day 5b: GST modes + External items
-- Run AFTER schema_day5.sql
-- ============================================================

-- 1) GST mode on quotations (inclusive vs exclusive)
do $$ begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='quotations' and column_name='gst_mode'
  ) then
    alter table public.quotations
      add column gst_mode text not null default 'exclusive'
      check (gst_mode in ('inclusive', 'exclusive'));
  end if;
end $$;


-- 2) External item flag + supplier info on quotation_items
do $$ begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='quotation_items' and column_name='is_external'
  ) then
    alter table public.quotation_items
      add column is_external boolean not null default false,
      add column supplier_name text,
      add column supplier_cost numeric(12, 2);
  end if;
end $$;


-- 3) Update the convert-to-sale RPC so it SKIPS external items
--    (we don't have them in inventory, so nothing to decrement)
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
  v_external int := 0;
  v_warnings text[] := array[]::text[];
begin
  select * into v_quote from public.quotations where id = p_quotation_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Quotation not found');
  end if;

  if v_quote.status = 'accepted' then
    return jsonb_build_object('ok', false, 'error', 'Already converted to sale');
  end if;

  for v_item in
    select qi.*
    from public.quotation_items qi
    where qi.quotation_id = p_quotation_id
      and qi.quantity > 0
  loop
    -- External items don't affect inventory
    if v_item.is_external then
      v_external := v_external + 1;
      continue;
    end if;

    if v_item.inventory_id is null then
      v_skipped := v_skipped + 1;
      v_warnings := array_append(v_warnings,
        format('Item "%s" has no inventory link \u2014 skipped (mark as External if intentional)', v_item.item_name));
      continue;
    end if;

    select * into v_inv from public.inventory
      where id = v_item.inventory_id for update;

    if not found then
      v_warnings := array_append(v_warnings,
        format('Item "%s" no longer in inventory \u2014 skipped', v_item.item_name));
      v_skipped := v_skipped + 1;
      continue;
    end if;

    v_qty_before := v_inv.quantity;
    v_qty_after := v_qty_before - v_item.quantity;

    if v_qty_after < 0 then
      v_warnings := array_append(v_warnings,
        format('Negative stock for "%s": had %s, sold %s',
               v_inv.item_name, v_qty_before, v_item.quantity));
    end if;

    update public.inventory
      set quantity = v_qty_after, updated_at = now()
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

  update public.quotations
    set status = 'accepted', updated_at = now()
    where id = p_quotation_id;

  return jsonb_build_object(
    'ok', true,
    'decremented', v_decremented,
    'skipped', v_skipped,
    'external', v_external,
    'warnings', to_jsonb(v_warnings)
  );
end;
$$;
