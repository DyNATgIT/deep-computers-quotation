-- Additive per-profile PDF settings used by custom firm templates.
-- Safe to run more than once; does not change existing profile values.

alter table public.pdf_profiles
  add column if not exists bank_account_type text default '',
  add column if not exists logo_url text default '',
  add column if not exists pdf_template text not null default 'standard';

comment on column public.pdf_profiles.bank_account_type is
  'Bank account type saved with the profile; not printed on quotation PDFs by default.';
comment on column public.pdf_profiles.logo_url is
  'Optional public asset path for this profile’s PDF logo.';
comment on column public.pdf_profiles.pdf_template is
  'PDF template selector; standard is the existing layout, doctor-pc is the custom Doctor PC layout.';
