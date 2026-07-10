-- ============================================================
-- ⚠️  PREREQUISITE: schema_day3.sql (creates the quotations table).
-- ============================================================
-- Adds the `show_gst_breakdown` boolean column to quotations.
-- Default TRUE so all existing rows show GST breakdown (backwards-compatible).
-- When FALSE, the PDF totals block shows ONLY the Grand Total
-- (no Subtotal / CGST / SGST lines).
--
-- Run ONCE in Supabase SQL Editor. Idempotent.
-- ============================================================

alter table public.quotations
  add column if not exists show_gst_breakdown boolean not null default true;

comment on column public.quotations.show_gst_breakdown is
  'If false, PDF totals block hides Subtotal/CGST/SGST and shows only Grand Total. Default true.';
