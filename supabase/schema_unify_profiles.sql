-- ============================================================
-- ⚠️  PREREQUISITE: schema_pdf_profiles.sql MUST have been run first.
--     This file assumes the pdf_profiles table already exists.
-- ============================================================
-- OPTION 2 MIGRATION — Unify shop_settings into pdf_profiles
--
-- Goal: pdf_profiles becomes the SINGLE source of truth for all firm
-- branding (shop name, address, GSTIN, bank, UPI, terms, brand footer,
-- HSN default, default GST rates). shop_settings is dropped.
--
-- Steps:
--   1. Add columns to pdf_profiles for fields that previously only lived
--      in shop_settings (terms, brand_footer, hsn_default, default_cgst_pct,
--      default_sgst_pct).
--   2. Copy current shop_settings.id=1 row → pdf_profiles 'dc' (overwriting
--      whatever stale data was seeded earlier).
--   3. Drop the shop_settings table.
--
-- Run ONCE in Supabase SQL Editor AFTER schema_pdf_profiles.sql.
-- ============================================================

-- ---------------- 1. Add missing per-profile columns ----------------

alter table public.pdf_profiles
  add column if not exists hsn_default text default '8471',
  add column if not exists default_cgst_pct numeric(5,2) default 9,
  add column if not exists default_sgst_pct numeric(5,2) default 9,
  add column if not exists upi_show_amount_qr boolean default true,
  add column if not exists terms text[] default array[
    'Prices quoted are valid for 7 days from the date of this quotation.',
    'Payment: 100% advance / on delivery (please confirm before order).',
    'Warranty: As per manufacturer''s standard policy.',
    'Goods once sold will not be taken back / exchanged.',
    'Delivery: Subject to stock availability at the time of order.',
    'Subject to BHOPAL jurisdiction only.'
  ],
  add column if not exists brand_footer text[] default array[
    'INTEL', 'AMD', 'NVIDIA', 'SAMSUNG', 'HP', 'DELL',
    'LENOVO', 'ASUS', 'GIGABYTE', 'CORSAIR', 'LOGITECH', 'EPSON'
  ];

-- ---------------- 2. Copy current shop_settings.id=1 → pdf_profiles 'dc' ----------------
-- Only runs if shop_settings table still exists (idempotent — re-running is safe).

do $$
declare
  s record;
begin
  -- Skip silently if shop_settings already gone
  if not exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'shop_settings'
  ) then
    raise notice 'shop_settings already dropped — skipping copy';
    return;
  end if;

  -- Load current row
  execute 'select * from public.shop_settings where id = 1 limit 1' into s;
  if s is null then
    raise notice 'No shop_settings row found — skipping copy';
    return;
  end if;

  -- Overwrite pdf_profiles.dc with the live shop_settings values.
  -- This refreshes whatever stale data was seeded when schema_pdf_profiles ran.
  update public.pdf_profiles set
    firm_name         = coalesce(s.shop_name, firm_name),
    tagline           = coalesce(s.tagline, tagline),
    address_line1     = coalesce(s.address_line1, address_line1),
    address_line2     = coalesce(s.address_line2, address_line2),
    phone             = coalesce(s.phone, phone),
    mobile            = coalesce(s.mobile, mobile),
    email             = coalesce(s.email, email),
    gstin             = coalesce(s.gstin, gstin),
    hsn_default       = coalesce(s.hsn_default, hsn_default),
    bank_name         = coalesce(s.bank_name, bank_name),
    bank_branch       = coalesce(s.bank_branch, bank_branch),
    bank_account_name = coalesce(s.shop_name, bank_account_name),   -- A/c name = firm name
    bank_account_no   = coalesce(s.bank_account_no, bank_account_no),
    bank_ifsc         = coalesce(s.bank_ifsc, bank_ifsc),
    authorised_for    = coalesce(s.authorised_for, authorised_for),
    terms             = case when array_length(s.terms, 1) > 0 then s.terms else terms end,
    brand_footer      = case when array_length(s.brand_footer, 1) > 0 then s.brand_footer else brand_footer end,
    default_cgst_pct  = coalesce(s.default_cgst_pct, default_cgst_pct),
    default_sgst_pct  = coalesce(s.default_sgst_pct, default_sgst_pct),
    upi_id            = coalesce(s.upi_id, upi_id),
    upi_payee_name    = coalesce(s.upi_payee_name, upi_payee_name),
    upi_show_on_pdf   = coalesce(s.upi_show_on_pdf, upi_show_on_pdf),
    upi_show_amount_qr = coalesce(s.upi_show_amount_qr, upi_show_amount_qr),
    updated_at        = now()
  where key = 'dc';

  raise notice 'Copied shop_settings → pdf_profiles.dc';
end $$;

-- ---------------- 3. Drop shop_settings ----------------
-- Comment out this line if you want to keep shop_settings as a backup
-- for a few days. After confirming everything works, uncomment and re-run.

drop table if exists public.shop_settings cascade;
