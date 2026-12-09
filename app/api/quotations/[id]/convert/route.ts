import { NextResponse } from 'next/server';
import { createSupabaseServerClient, createSupabaseAdminClient } from '@/lib/supabase-server';
import { fireSaleCompleted, fireLowStockAlertIfNeeded } from '@/lib/push-server';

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

    const body = await req.json().catch(() => ({}));
    const notes = typeof body?.notes === 'string' ? body.notes : null;

    // PERMISSION: only an admin or the quotation's creator may convert it to a sale.
    const { data: profile } = await supabase
      .from('profiles').select('role').eq('id', user.id).maybeSingle();
    const { data: quoteRow } = await supabase
      .from('quotations').select('created_by').eq('id', id).maybeSingle();
    const isOwner = quoteRow?.created_by === user.id;
    if (profile?.role !== 'admin' && !isOwner) {
      return NextResponse.json(
        { error: 'Only an admin or the quotation creator can convert it to a sale.' },
        { status: 403 },
      );
    }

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
    if (!data?.ok) {
      return NextResponse.json(
        { error: data?.error ?? 'Convert refused' },
        { status: 400 },
      );
    }

    // Fire sale-completed push to admins (best effort, non-blocking)
    (async () => {
      try {
        const { data: q } = await supabase
          .from('quotations')
          .select('quote_number, customer_name, grand_total')
          .eq('id', id)
          .single();
        if (q?.quote_number) {
          await fireSaleCompleted({
            quote_number: q.quote_number,
            customer_name: q.customer_name ?? 'Customer',
            grand_total: Number(q.grand_total ?? 0),
            decremented: Number(data.decremented ?? 0),
          });
        }
        // Low-stock alerts (fires only if items dropped to/below threshold)
        await fireLowStockAlertIfNeeded(id);
      } catch (e) {
        console.warn('[convert] push notification failed:', e);
      }
    })();

    return NextResponse.json({
      ok: true,
      decremented: data.decremented,
      skipped: data.skipped,
      external: data.external ?? 0,
      warnings: data.warnings ?? [],
    });
  } catch (e: any) {
    return NextResponse.json(
      { error: 'Unexpected error', detail: String(e?.message ?? e) },
      { status: 500 },
    );
  }
}
