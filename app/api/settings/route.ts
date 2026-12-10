/**
 * GET  /api/settings?key=dc   → load one PDF profile, shaped like the old shop_settings response
 * POST /api/settings?key=dc   → admin update of one PDF profile (body = full settings object)
 *
 * The `key` query param defaults to 'dc' for backwards compatibility.
 * Internally reads/writes `pdf_profiles` table.
 */
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient, createSupabaseAdminClient } from '@/lib/supabase-server';

export const runtime = 'nodejs';

const SettingsSchema = z.object({
  shop_name: z.string().min(1).max(200),
  tagline: z.string().max(300).optional().nullable(),
  address_line1: z.string().max(300).optional().nullable(),
  address_line2: z.string().max(300).optional().nullable(),
  phone: z.string().max(50).optional().nullable(),
  mobile: z.string().max(50).optional().nullable(),
  email: z.string().max(200).optional().nullable(),
  gstin: z.string().max(50).optional().nullable(),
  hsn_default: z.string().max(20).optional().nullable(),
  bank_name: z.string().max(200).optional().nullable(),
  bank_branch: z.string().max(200).optional().nullable(),
  bank_account_no: z.string().max(50).optional().nullable(),
  bank_ifsc: z.string().max(50).optional().nullable(),
  bank_account_type: z.string().max(50).optional().nullable(),
  authorised_for: z.string().max(200).optional().nullable(),
  terms: z.array(z.string().max(500)).max(20).optional(),
  brand_footer: z.array(z.string().max(50)).max(40).optional(),
  default_cgst_pct: z.number().min(0).max(100).optional(),
  default_sgst_pct: z.number().min(0).max(100).optional(),
  upi_id: z.string().max(100).optional().nullable(),
  upi_payee_name: z.string().max(100).optional().nullable(),
  upi_show_on_pdf: z.boolean().optional().nullable(),
  upi_show_amount_qr: z.boolean().optional().nullable(),
  customer_label: z.string().max(50).optional().nullable(),
});

/** Map a pdf_profiles row → the shop_settings shape the Settings UI expects. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function profileToSettings(row: any) {
  if (!row) return null;
  return {
    shop_name: row.firm_name ?? '',
    tagline: row.tagline ?? '',
    address_line1: row.address_line1 ?? '',
    address_line2: row.address_line2 ?? '',
    phone: row.phone ?? '',
    mobile: row.mobile ?? '',
    email: row.email ?? '',
    gstin: row.gstin ?? '',
    hsn_default: row.hsn_default ?? '8471',
    bank_name: row.bank_name ?? '',
    bank_branch: row.bank_branch ?? '',
    bank_account_no: row.bank_account_no ?? '',
    bank_ifsc: row.bank_ifsc ?? '',
    bank_account_type: row.bank_account_type ?? '',
    authorised_for: row.authorised_for ?? '',
    terms: row.terms ?? [],
    brand_footer: row.brand_footer ?? [],
    default_cgst_pct: Number(row.default_cgst_pct ?? 9),
    default_sgst_pct: Number(row.default_sgst_pct ?? 9),
    upi_id: row.upi_id ?? '',
    upi_payee_name: row.upi_payee_name ?? '',
    upi_show_on_pdf: row.upi_show_on_pdf ?? true,
    upi_show_amount_qr: row.upi_show_amount_qr ?? true,
    customer_label: row.customer_label ?? 'BILLED TO',
  };
}

/** Map the inbound Settings UI shape → pdf_profiles columns. */
function settingsToProfileUpdate(s: z.infer<typeof SettingsSchema>) {
  return {
    firm_name: s.shop_name,
    tagline: s.tagline ?? '',
    address_line1: s.address_line1 ?? '',
    address_line2: s.address_line2 ?? '',
    phone: s.phone ?? '',
    mobile: s.mobile ?? '',
    email: s.email ?? '',
    gstin: s.gstin ?? '',
    hsn_default: s.hsn_default ?? '8471',
    bank_name: s.bank_name ?? '',
    bank_branch: s.bank_branch ?? '',
    bank_account_name: s.shop_name,        // A/c name follows firm name
    bank_account_no: s.bank_account_no ?? '',
    bank_ifsc: s.bank_ifsc ?? '',
    bank_account_type: s.bank_account_type ?? '',
    authorised_for: s.authorised_for ?? `for ${s.shop_name}`,
    terms: s.terms ?? [],
    brand_footer: s.brand_footer ?? [],
    default_cgst_pct: s.default_cgst_pct ?? 9,
    default_sgst_pct: s.default_sgst_pct ?? 9,
    upi_id: s.upi_id ?? '',
    upi_payee_name: s.upi_payee_name ?? '',
    upi_show_on_pdf: s.upi_show_on_pdf ?? true,
    upi_show_amount_qr: s.upi_show_amount_qr ?? true,
    customer_label: s.customer_label || 'BILLED TO',
  };
}

export async function GET(req: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: user } = await supabase.auth.getUser();
    if (!user?.user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

    const url = new URL(req.url);
    const key = url.searchParams.get('key') || 'dc';

    const { data, error } = await supabase
      .from('pdf_profiles')
      .select('*')
      .eq('key', key)
      .maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json({ ok: true, settings: profileToSettings(data) });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (e: any) {
    return NextResponse.json(
      { error: 'Unexpected error', detail: String(e?.message ?? e) },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

    const { data: profile } = await supabase
      .from('profiles').select('role').eq('id', userData.user.id).maybeSingle();
    if (profile?.role !== 'admin') {
      return NextResponse.json({ error: 'Admin role required' }, { status: 403 });
    }

    const url = new URL(req.url);
    const key = url.searchParams.get('key') || 'dc';

    const body = await req.json();
    const parsed = SettingsSchema.parse(body);
    const updates = settingsToProfileUpdate(parsed);

    const admin = createSupabaseAdminClient();
    const { error } = await admin
      .from('pdf_profiles')
      .update(updates)
      .eq('key', key);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json({ ok: true });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (e: any) {
    return NextResponse.json(
      { error: 'Invalid request', detail: String(e?.message ?? e) },
      { status: 400 },
    );
  }
}
