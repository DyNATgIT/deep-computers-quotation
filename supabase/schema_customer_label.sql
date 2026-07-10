-- ============================================================
-- ⚠️  PREREQUISITE: schema_pdf_profiles.sql (creates the pdf_profiles table).
-- ============================================================
-- Adds `customer_label` to pdf_profiles. The text shown above the
-- customer name in the PDF (default: "BILLED TO"). Each firm can
-- override it (e.g. DCP uses "TO").
-- Idempotent. Run once in Supabase SQL Editor.
-- ============================================================

alter table public.pdf_profiles
  add column if not exists customer_label text not null default 'BILLED TO';

comment on column public.pdf_profiles.customer_label is
  'Text shown above the customer name in the PDF (e.g. "BILLED TO", "TO", "ESTIMATE FOR").';
