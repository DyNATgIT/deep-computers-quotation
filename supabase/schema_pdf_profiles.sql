-- ============================================================
-- ⚠️  PREREQUISITE: schema_day5.sql (creates shop_settings, used for seeding).
-- ➡️  NEXT STEP: run schema_unify_profiles.sql after this.
-- ============================================================
-- PDF Profiles — multi-firm support
--
-- Lets one app print quotations under different firm identities (different
-- name, address, GSTIN, bank, UPI). Used by shops with multiple legal entities.
--
-- - Internal app data (inventory, quotations, customers, history, totals)
--   stays SHARED across all profiles. Only the PDF output differs.
-- - Each quotation can store which profile it was printed under
--   (`quotations.pdf_profile_key`). Re-downloading reprints under the same firm.
-- - Per-device default lives in localStorage (no DB row needed).
--
-- Seeds 2 rows:
--   • 'dc'  — Deep Computers (populated from current shop_settings)
--   • 'dcp' — Deep Computers & Peripherals (blank; admin edits via Settings UI)
--
-- Run ONCE in Supabase SQL Editor. Idempotent.
-- ============================================================

create table if not exists public.pdf_profiles (
  id uuid primary key default gen_random_uuid(),
  key text unique not null,                  -- short stable ID: 'dc', 'dcp'
  display_name text not null,                -- 'Deep Computers' (shown in dropdown)
  display_order int not null default 0,
  is_default boolean not null default false, -- one profile is THE default for brand-new quotes (overridden per-device via localStorage)

  -- Header
  firm_name text not null default '',        -- full legal name printed in PDF wordmark
  tagline text default '',                   -- line 1 under wordmark
  address_line1 text default '',
  address_line2 text default '',
  phone text default '',
  mobile text default '',
  email text default '',
  gstin text default '',

  -- Bank
  bank_name text default '',
  bank_branch text default '',
  bank_account_name text default '',
  bank_account_no text default '',
  bank_ifsc text default '',

  -- UPI
  upi_id text default '',
  upi_payee_name text default '',
  upi_show_on_pdf boolean default true,

  -- Signature line
  authorised_for text default '',

  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_pdf_profiles_key on public.pdf_profiles (key);

comment on table public.pdf_profiles is
  'Multiple PDF identities (firms) — internal app data stays shared, only the printed output changes per profile.';

-- ---------------- Add pdf_profile_key to quotations ----------------
-- Each quote remembers which firm it was printed under. Null = use default profile.

alter table public.quotations
  add column if not exists pdf_profile_key text;

comment on column public.quotations.pdf_profile_key is
  'Which pdf_profile this quote was printed under. Null = profile not chosen yet (use default). References pdf_profiles.key.';

-- ---------------- Seed the 2 default profiles ----------------
-- 'dc' is seeded from current shop_settings so the existing Deep Computers
-- PDF is byte-identical after migration. 'dcp' is blank — admin fills via UI.

do $$
declare
  s record;
begin
  -- Load current shop_settings into a record (for seeding 'dc')
  select * into s from public.shop_settings where id = 1 limit 1;

  -- Seed 'dc' — Deep Computers (default)
  insert into public.pdf_profiles (
    key, display_name, display_order, is_default,
    firm_name, tagline, address_line1, address_line2,
    phone, mobile, email, gstin,
    bank_name, bank_branch, bank_account_name, bank_account_no, bank_ifsc,
    upi_id, upi_payee_name, upi_show_on_pdf,
    authorised_for
  )
  values (
    'dc',
    'Deep Computers',
    1,
    true,
    coalesce(s.shop_name, 'DEEP COMPUTERS'),
    coalesce(s.tagline, 'Sales · Service · Networking · AMC'),
    coalesce(s.address_line1, ''),
    coalesce(s.address_line2, ''),
    coalesce(s.phone, ''),
    coalesce(s.mobile, ''),
    coalesce(s.email, ''),
    coalesce(s.gstin, ''),
    coalesce(s.bank_name, ''),
    coalesce(s.bank_branch, ''),
    coalesce(s.shop_name, 'DEEP COMPUTERS'),     -- account name defaults to firm name
    coalesce(s.bank_account_no, ''),
    coalesce(s.bank_ifsc, ''),
    coalesce(s.upi_id, ''),
    coalesce(s.upi_payee_name, coalesce(s.shop_name, 'DEEP COMPUTERS')),
    coalesce(s.upi_show_on_pdf, true),
    coalesce(s.authorised_for, 'for DEEP COMPUTERS')
  )
  on conflict (key) do nothing;

  -- Seed 'dcp' — Deep Computers & Peripherals (blank, admin fills via Settings UI)
  insert into public.pdf_profiles (
    key, display_name, display_order, is_default,
    firm_name, tagline, address_line1, address_line2,
    phone, mobile, email, gstin,
    bank_name, bank_branch, bank_account_name, bank_account_no, bank_ifsc,
    upi_id, upi_payee_name, upi_show_on_pdf,
    authorised_for
  )
  values (
    'dcp',
    'Deep Computers & Peripherals',
    2,
    false,
    'DEEP COMPUTERS & PERIPHERALS',
    'Sales · Service · Networking · AMC',
    '', '', '', '', '', '',                    -- address/phone/email/gstin: admin fills
    '', '', 'DEEP COMPUTERS & PERIPHERALS', '', '',  -- bank: admin fills
    '', 'DEEP COMPUTERS & PERIPHERALS', true,        -- UPI: admin fills
    'for DEEP COMPUTERS & PERIPHERALS'
  )
  on conflict (key) do nothing;
end $$;

-- ---------------- RLS ----------------
alter table public.pdf_profiles enable row level security;

drop policy if exists "pdf_profiles_read_all" on public.pdf_profiles;
create policy "pdf_profiles_read_all" on public.pdf_profiles
  for select using (auth.role() = 'authenticated');

drop policy if exists "pdf_profiles_admin_write" on public.pdf_profiles;
create policy "pdf_profiles_admin_write" on public.pdf_profiles
  for all
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------- updated_at trigger ----------------
create or replace function public.touch_pdf_profiles_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_pdf_profiles_updated_at on public.pdf_profiles;
create trigger trg_pdf_profiles_updated_at
  before update on public.pdf_profiles
  for each row execute function public.touch_pdf_profiles_updated_at();
