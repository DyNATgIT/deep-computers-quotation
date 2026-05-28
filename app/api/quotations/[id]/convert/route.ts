import { NextResponse } from 'next/server';
import { createSupabaseServerClient, createSupabaseAdminClient } from '@/lib/supabase-server';

export const runtime = 'nodejs';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> | { id: string } },
) {
  try {
    const { id } = await Promise.resolve(params);

    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authErr } = await supabase.auth.getUser();
    if (authErr || !userData?.user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }
    const user = userData.user;

    // Anyone authenticated can convert their own quote;
    // admin can convert any quote.
    const body = await req.json().catch(() => ({}));
    const notes = typeof body?.notes === 'string' ? body.notes : null;

    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.rpc('convert_quote_to_sale', {
      p_quotation_id: id,
      p_user_id: user.id,
      p_notes: notes,
    });

    if (error) {
      return NextResponse.json(
        { error: `Convert failed: ${error.message}`, detail: error },
        { status: 500 },
      );
    }
    // RPC returns jsonb { ok, decremented, skipped, warnings, error? }
    if (!data?.ok) {
      return NextResponse.json(
        { error: data?.error ?? 'Convert refused' },
        { status: 400 },
      );
    }

    return NextResponse.json({
      ok: true,
      decremented: data.decremented,
      skipped: data.skipped,
      warnings: data.warnings ?? [],
    });
  } catch (e: any) {
    return NextResponse.json(
      { error: 'Unexpected error', detail: String(e?.message ?? e) },
      { status: 500 },
    );
  }
}
