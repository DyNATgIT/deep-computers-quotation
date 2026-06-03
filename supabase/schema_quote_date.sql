-- ============================================================
-- DEEP COMPUTERS — Editable quotation date
-- Run AFTER schema_pwa.sql
-- ============================================================

-- 1) Add an editable quote_date column (separate from created_at)
do $$ begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema='public'
      and table_name='quotations'
      and column_name='quote_date'
  ) then
    alter table public.quotations
      add column quote_date date not null default current_date;
  end if;
end $$;

-- 2) Backfill existing rows: quote_date = date part of created_at
update public.quotations
set quote_date = created_at::date
where quote_date = current_date
  and created_at::date <> current_date;

-- 3) Optional index for date-range filtering later
create index if not exists idx_quotations_quote_date
  on public.quotations(quote_date desc);
