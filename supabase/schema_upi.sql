-- ============================================================
-- DEEP COMPUTERS — UPI payment QR support
-- Run AFTER schema_quote_date.sql
-- ============================================================

-- Add UPI fields to shop_settings so the QR is editable from Settings UI
do $$ begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='shop_settings'
      and column_name='upi_id'
  ) then
    alter table public.shop_settings
      add column upi_id text default '',                    -- e.g. Q424157405@ybl
      add column upi_payee_name text default '',            -- shown when customer scans (defaults to shop_name)
      add column upi_show_on_pdf boolean default true,      -- master toggle to hide QR
      add column upi_show_amount_qr boolean default true;   -- dynamic amount QR
  end if;
end $$;

-- Seed with the existing PhonePe QR's UPI ID for Deep Computers (one-time)
update public.shop_settings
set
  upi_id = case when coalesce(upi_id, '') = '' then 'Q424157405@ybl' else upi_id end,
  upi_payee_name = case when coalesce(upi_payee_name, '') = '' then shop_name else upi_payee_name end
where id = 1;
