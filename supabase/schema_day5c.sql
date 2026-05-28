-- ============================================================
-- DEEP COMPUTERS — Day 5c: Customer suggestions + delete policy
-- Run AFTER schema_day5b.sql
-- ============================================================

-- Distinct customers view for autocomplete (cheap, real-time)
create or replace view public.v_customers as
  select
    customer_name,
    max(customer_phone) filter (where coalesce(customer_phone, '') <> '') as customer_phone,
    max(customer_address) filter (where coalesce(customer_address, '') <> '') as customer_address,
    max(customer_gst) filter (where coalesce(customer_gst, '') <> '') as customer_gst,
    count(*) as quote_count,
    max(created_at) as last_quote_at
  from public.quotations
  where coalesce(customer_name, '') <> ''
  group by customer_name;

-- Index to speed up name search
create index if not exists idx_quotations_customer_name_lower
  on public.quotations (lower(customer_name));

-- Allow authenticated users to delete their own drafts (admins can delete any)
drop policy if exists "quotations_delete_admin" on public.quotations;
create policy "quotations_delete_own_or_admin" on public.quotations
  for delete using (
    public.is_admin() or (created_by = auth.uid() and status = 'draft')
  );
