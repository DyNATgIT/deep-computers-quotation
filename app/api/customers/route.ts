import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase-server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const q = (req.nextUrl.searchParams.get('q') ?? '').trim();

    let query = supabase
      .from('v_customers')
      .select('*')
      .order('last_quote_at', { ascending: false })
      .limit(20);

    if (q) {
      query = query.ilike('customer_name', `%${q}%`);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true, customers: data ?? [] });
  } catch (e: any) {
    return NextResponse.json(
      { error: 'Unexpected error', detail: String(e?.message ?? e) },
      { status: 500 },
    );
  }
}
