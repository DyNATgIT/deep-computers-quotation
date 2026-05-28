import { NextResponse } from 'next/server';
import { createSupabaseServerClient, createSupabaseAdminClient } from '@/lib/supabase-server';

export const runtime = 'nodejs';

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> | { id: string } },
) {
  try {
    const { id } = await Promise.resolve(params);

    const supabase = await createSupabaseServerClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }
    const user = userData.user;

    const admin = createSupabaseAdminClient();

    // Fetch original quotation
    const { data: orig, error: origErr } = await admin
      .from('quotations').select('*').eq('id', id).single();
    if (origErr || !orig) {
      return NextResponse.json({ error: 'Original quotation not found' }, { status: 404 });
    }

    // Fetch original items
    const { data: origItems, error: itemsErr } = await admin
      .from('quotation_items').select('*').eq('quotation_id', id);
    if (itemsErr) {
      return NextResponse.json({ error: itemsErr.message }, { status: 500 });
    }

    // Generate new quote number
    const { data: qn, error: qnErr } = await admin.rpc('next_quote_number');
    if (qnErr) {
      return NextResponse.json({ error: `Could not generate quote number: ${qnErr.message}` }, { status: 500 });
    }

    // Insert duplicate header (status reset to draft, new number, new creator, new timestamps)
    const { id: _omitId, quote_number: _omitQn, created_at: _omitCa, updated_at: _omitUa, created_by: _omitCb, status: _omitS, ...headerRest } = orig;
    void _omitId; void _omitQn; void _omitCa; void _omitUa; void _omitCb; void _omitS;

    const { data: newQuote, error: insertErr } = await admin
      .from('quotations')
      .insert({
        ...headerRest,
        quote_number: qn,
        status: 'draft',
        created_by: user.id,
      })
      .select('id, quote_number')
      .single();
    if (insertErr) {
      return NextResponse.json({ error: insertErr.message }, { status: 500 });
    }

    // Duplicate items
    if (origItems && origItems.length > 0) {
      const newItems = origItems.map((i: any) => {
        const { id: _omit, quotation_id: _omit2, created_at: _omit3, ...rest } = i;
        void _omit; void _omit2; void _omit3;
        return { ...rest, quotation_id: newQuote.id };
      });
      const { error: itemInsErr } = await admin.from('quotation_items').insert(newItems);
      if (itemInsErr) {
        return NextResponse.json({ error: itemInsErr.message }, { status: 500 });
      }
    }

    return NextResponse.json({
      ok: true,
      id: newQuote.id,
      quote_number: newQuote.quote_number,
    });
  } catch (e: any) {
    return NextResponse.json(
      { error: 'Unexpected error', detail: String(e?.message ?? e) },
      { status: 500 },
    );
  }
}
