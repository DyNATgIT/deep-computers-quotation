import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase-server';

export const runtime = 'nodejs';

const StatusSchema = z.object({
  status: z.enum(['draft', 'sent', 'rejected', 'expired']),
});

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

    const body = await req.json();
    const parsed = StatusSchema.parse(body);

    // Sold-quote lock: an accepted (sold) quotation's status is immutable.
    // Downgrading it to draft would allow re-converting and double-decrementing stock.
    const { data: current } = await supabase
      .from('quotations')
      .select('status')
      .eq('id', id)
      .single();
    if (!current) {
      return NextResponse.json({ error: 'Quotation not found' }, { status: 404 });
    }
    if (current.status === 'accepted') {
      return NextResponse.json(
        { error: 'This quotation is already converted to a sale and is locked.' },
        { status: 409 },
      );
    }

    const { error } = await supabase
      .from('quotations')
      .update({ status: parsed.status })
      .eq('id', id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json(
      { error: 'Unexpected error', detail: String(e?.message ?? e) },
      { status: 500 },
    );
  }
}
