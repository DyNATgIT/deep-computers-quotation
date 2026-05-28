import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase-server';

export const runtime = 'nodejs';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> | { id: string } }) {
  try {
    const { id } = await Promise.resolve(params);
    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authErr } = await supabase.auth.getUser();
    if (authErr || !userData?.user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { data: header, error: hErr } = await supabase
      .from('quotations')
      .select('*')
      .eq('id', id)
      .single();
    if (hErr) return NextResponse.json({ error: hErr.message }, { status: 404 });

    const { data: items, error: iErr } = await supabase
      .from('quotation_items')
      .select('*')
      .eq('quotation_id', id)
      .order('position', { ascending: true });
    if (iErr) return NextResponse.json({ error: iErr.message }, { status: 500 });

    return NextResponse.json({ ok: true, header, items: items ?? [] });
  } catch (e: any) {
    return NextResponse.json({ error: 'Unexpected error', detail: String(e?.message ?? e) }, { status: 500 });
  }
}
