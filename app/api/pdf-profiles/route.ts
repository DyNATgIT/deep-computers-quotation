/**
 * GET  /api/pdf-profiles → list all profiles (any authenticated user)
 * PATCH /api/pdf-profiles  → update one profile by key (admin only)
 *   body: { key: 'dc' | 'dcp', updates: { firm_name?, address_line1?, ... } }
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  createSupabaseServerClient,
  createSupabaseAdminClient,
} from '@/lib/supabase-server';

export const runtime = 'nodejs';

// Fields the user can edit per profile (everything except id/key/created_at)
const UpdateSchema = z.object({
  key: z.string().min(1).max(20),
  updates: z.object({
    display_name: z.string().max(100).optional(),
    display_order: z.number().int().min(0).optional(),
    is_default: z.boolean().optional(),
    firm_name: z.string().max(200).optional(),
    tagline: z.string().max(200).optional().nullable(),
    address_line1: z.string().max(200).optional().nullable(),
    address_line2: z.string().max(200).optional().nullable(),
    phone: z.string().max(50).optional().nullable(),
    mobile: z.string().max(50).optional().nullable(),
    email: z.string().max(200).optional().nullable(),
    gstin: z.string().max(50).optional().nullable(),
    bank_name: z.string().max(100).optional().nullable(),
    bank_branch: z.string().max(200).optional().nullable(),
    bank_account_name: z.string().max(200).optional().nullable(),
    bank_account_no: z.string().max(50).optional().nullable(),
    bank_ifsc: z.string().max(20).optional().nullable(),
    upi_id: z.string().max(100).optional().nullable(),
    upi_payee_name: z.string().max(200).optional().nullable(),
    upi_show_on_pdf: z.boolean().optional(),
    authorised_for: z.string().max(200).optional().nullable(),
  }),
});

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { data, error } = await supabase
      .from('pdf_profiles')
      .select('*')
      .order('display_order', { ascending: true });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true, profiles: data ?? [] });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (e: any) {
    return NextResponse.json(
      { error: String(e?.message ?? e) },
      { status: 500 },
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    // Admin-only
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', userData.user.id)
      .maybeSingle();
    if (profile?.role !== 'admin') {
      return NextResponse.json({ error: 'Admin required' }, { status: 403 });
    }

    const body = await req.json();
    const parsed = UpdateSchema.parse(body);

    // If is_default is being set to true, clear it from other profiles first
    const admin = createSupabaseAdminClient();
    if (parsed.updates.is_default === true) {
      await admin
        .from('pdf_profiles')
        .update({ is_default: false })
        .neq('key', parsed.key);
    }

    const { error } = await admin
      .from('pdf_profiles')
      .update(parsed.updates)
      .eq('key', parsed.key);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (e: any) {
    return NextResponse.json(
      { error: String(e?.message ?? e) },
      { status: 500 },
    );
  }
}
