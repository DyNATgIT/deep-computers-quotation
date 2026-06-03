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
  authorised_for: z.string().max(200).optional().nullable(),
  terms: z.array(z.string().max(500)).max(20).optional(),
  brand_footer: z.array(z.string().max(50)).max(40).optional(),
  default_cgst_pct: z.number().min(0).max(100).optional(),
  default_sgst_pct: z.number().min(0).max(100).optional(),
  // UPI fields
  upi_id: z.string().max(100).optional().nullable(),
  upi_payee_name: z.string().max(100).optional().nullable(),
  upi_show_on_pdf: z.boolean().optional(),
  upi_show_amount_qr: z.boolean().optional(),
});

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: user } = await supabase.auth.getUser();
    if (!user?.user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

    const { data, error } = await supabase
      .from('shop_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json({ ok: true, settings: data });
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
    const user = userData.user;

    const { data: profile } = await supabase
      .from('profiles').select('role').eq('id', user.id).maybeSingle();
    if (profile?.role !== 'admin') {
      return NextResponse.json({ error: 'Admin role required' }, { status: 403 });
    }

    const body = await req.json();
    const parsed = SettingsSchema.parse(body);

    const admin = createSupabaseAdminClient();
    const { error } = await admin
      .from('shop_settings')
      .update({ ...parsed, updated_at: new Date().toISOString(), updated_by: user.id })
      .eq('id', 1);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json(
      { error: 'Invalid request', detail: String(e?.message ?? e) },
      { status: 400 },
    );
  }
}
