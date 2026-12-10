import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient, createSupabaseAdminClient } from '@/lib/supabase-server';
import { SLOTS } from '@/types/inventory';
import { fireNewQuoteSaved } from '@/lib/push-server';

export const runtime = 'nodejs';
export const maxDuration = 30;

function jsonError(message: string, status: number, detail?: unknown) {
  console.error(`[quotations] ${status} ${message}`, detail ?? '');
  return NextResponse.json(
    {
      error: message,
      detail: detail instanceof Error ? { message: detail.message } : detail,
    },
    { status },
  );
}

const ItemSchema = z.object({
  slot: z.enum(SLOTS),
  position: z.number().int(),
  inventory_id: z.string().uuid().nullable(),
  item_name: z.string().min(1).max(500),
  description: z.string().optional().nullable(),
  hsn_code: z.string().optional().nullable(),
  quantity: z.number().int().min(0),
  unit_price: z.number().nonnegative(),
  amount: z.number().nonnegative(),
  locked: z.boolean().default(false),
  ai_reason: z.string().nullable().optional(),
  is_external: z.boolean().default(false),
  supplier_name: z.string().max(200).optional().nullable(),
  supplier_cost: z.number().nonnegative().optional().nullable(),
});

const SaveSchema = z.object({
  id: z.string().uuid().optional(),                // present = update; absent = create
  header: z.object({
    customer_name: z.string().min(1).max(200),
    customer_address: z.string().max(500).optional().default(''),
    customer_phone: z.string().max(50).optional().default(''),
    customer_gst: z.string().max(50).optional().default(''),
    // 'accepted' is deliberately NOT settable here — only the convert RPC may
    // mark a quote sold (it also decrements stock). Blocks fake-sale records.
    status: z.enum(['draft', 'sent', 'rejected', 'expired']).default('draft'),
    profile: z.string().nullable().optional(),
    budget: z.number().nullable().optional(),
    notes: z.string().max(2000).optional().default(''),
    valid_until: z.string().nullable().optional(),
    cgst_pct: z.number().min(0).max(100).default(9),
    sgst_pct: z.number().min(0).max(100).default(9),
    discount: z.number().nonnegative().default(0),
    gst_mode: z.enum(['inclusive', 'exclusive']).default('exclusive'),
    show_gst_breakdown: z.boolean().default(true),
    pdf_profile_key: z.string().min(1).max(20).optional().nullable(),
    quote_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),  // YYYY-MM-DD; frozen after sale
  }),
  items: z.array(ItemSchema).min(1).max(50),
});

// --------- POST: create or update a quotation ---------
export async function POST(req: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authErr } = await supabase.auth.getUser();
    if (authErr || !userData?.user) return jsonError('Not authenticated', 401, authErr);
    const user = userData.user;

    let body: unknown;
    try { body = await req.json(); } catch (e) { return jsonError('Invalid JSON', 400, e); }

    let payload: z.infer<typeof SaveSchema>;
    try { payload = SaveSchema.parse(body); }
    catch (e: any) { return jsonError('Validation failed', 400, e?.errors ?? String(e)); }

    // Compute totals (respects gst_mode)
    const totalGstPct = payload.header.cgst_pct + payload.header.sgst_pct;
    const lineSum = payload.items.reduce((s, i) => s + i.amount, 0);
    let subtotal: number, cgst_amount: number, sgst_amount: number, grand_total: number;
    if (payload.header.gst_mode === 'inclusive') {
      // Prices already contain GST; reverse-calculate the base
      const gross = Math.max(0, lineSum - payload.header.discount);
      const base = gross / (1 + totalGstPct / 100);
      subtotal = +base.toFixed(2);
      cgst_amount = +(base * payload.header.cgst_pct / 100).toFixed(2);
      sgst_amount = +(base * payload.header.sgst_pct / 100).toFixed(2);
      grand_total = +gross.toFixed(2);
    } else {
      subtotal = lineSum;
      const afterDiscount = Math.max(0, subtotal - payload.header.discount);
      cgst_amount = +(afterDiscount * payload.header.cgst_pct / 100).toFixed(2);
      sgst_amount = +(afterDiscount * payload.header.sgst_pct / 100).toFixed(2);
      grand_total = +(afterDiscount + cgst_amount + sgst_amount).toFixed(2);
    }

    const admin = createSupabaseAdminClient();
    let quotationId = payload.id;

    if (!quotationId) {
      // ----- CREATE -----
      // Generate quote number via RPC
      const { data: qn, error: qnErr } = await admin.rpc('next_quote_number');
      if (qnErr) return jsonError(`Could not generate quote number: ${qnErr.message}`, 500, qnErr);

      const { data: created, error: insertErr } = await admin
        .from('quotations')
        .insert({
          quote_number: qn,
          ...payload.header,
          subtotal,
          cgst_amount,
          sgst_amount,
          grand_total,
          created_by: user.id,
        })
        .select('id, quote_number')
        .single();
      if (insertErr) return jsonError(`Create failed: ${insertErr.message}`, 500, insertErr);
      quotationId = created.id;
    } else {
      // ----- UPDATE -----
      // Fetch existing status to enforce the sold-quote lock
      const { data: existing, error: existErr } = await admin
        .from('quotations')
        .select('status')
        .eq('id', quotationId)
        .single();

      if (existErr || !existing) {
        return jsonError('Quotation not found', 404, existErr);
      }

      // SOLD-QUOTE LOCK: once converted to a sale, the quotation is immutable.
      // Allowing edits would let it be re-saved as draft and re-converted,
      // decrementing stock a second time. Use Duplicate to create a new one.
      if (existing.status === 'accepted') {
        return jsonError(
          'This quotation is already converted to a sale and is locked. Use Duplicate to create a new quotation.',
          409,
        );
      }

      const safeHeader = { ...payload.header };

      const { error: updErr } = await admin
        .from('quotations')
        .update({
          ...safeHeader,
          subtotal,
          cgst_amount,
          sgst_amount,
          grand_total,
        })
        .eq('id', quotationId);
      if (updErr) return jsonError(`Update failed: ${updErr.message}`, 500, updErr);

      // Clear existing items (simpler than diffing for now)
      const { error: delErr } = await admin
        .from('quotation_items')
        .delete()
        .eq('quotation_id', quotationId);
      if (delErr) return jsonError(`Could not clear old items: ${delErr.message}`, 500, delErr);
    }

    // Insert items
    const itemRows = payload.items.map((i) => ({
      quotation_id: quotationId,
      slot: i.slot,
      position: i.position,
      inventory_id: i.inventory_id,
      item_name: i.item_name,
      description: i.description ?? null,
      hsn_code: i.hsn_code ?? null,
      quantity: i.quantity,
      unit_price: i.unit_price,
      amount: i.amount,
      locked: i.locked,
      ai_reason: i.ai_reason ?? null,
      is_external: i.is_external ?? false,
      supplier_name: i.supplier_name ?? null,
      supplier_cost: i.supplier_cost ?? null,
    }));

    const { error: itemsErr } = await admin.from('quotation_items').insert(itemRows);
    if (itemsErr) return jsonError(`Could not insert items: ${itemsErr.message}`, 500, itemsErr);

    // Fetch the final saved row to return
    const { data: final } = await admin
      .from('quotations')
      .select('id, quote_number, status, grand_total, created_at')
      .eq('id', quotationId)
      .single();

    // Fire push notification to admins (best effort, non-blocking)
    if (final?.quote_number) {
      const userEmail = userData?.user?.email ?? null;
      fireNewQuoteSaved({
        quote_number: final.quote_number,
        customer_name: payload.header.customer_name,
        grand_total: Number(final.grand_total ?? 0),
        created_by_email: userEmail,
      }).catch((e) => console.warn('[quotations] push notify failed:', e));
    }

    return NextResponse.json({ ok: true, quotation: final });
  } catch (e: any) {
    return jsonError('Unexpected server error', 500, e);
  }
}

// --------- GET: paginated quotation history ---------
const HISTORY_PAGE_SIZE = 100;

export async function GET(req: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authErr } = await supabase.auth.getUser();
    if (authErr || !userData?.user) return jsonError('Not authenticated', 401, authErr);

    const offset = Number(req.nextUrl.searchParams.get('offset') ?? '0');
    if (
      !Number.isSafeInteger(offset) ||
      offset < 0 ||
      offset > Number.MAX_SAFE_INTEGER - HISTORY_PAGE_SIZE
    ) {
      return jsonError('Invalid quotation history offset', 400);
    }

    const { data, error, count } = await supabase
      .from('quotations')
      .select('id, quote_number, customer_name, status, grand_total, created_at', { count: 'exact' })
      // Stable secondary sort prevents equal timestamps from shuffling between pages.
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(offset, offset + HISTORY_PAGE_SIZE - 1);
    if (error) return jsonError(`Fetch failed: ${error.message}`, 500, error);

    const quotations = data ?? [];
    const total = count ?? null;
    const hasMore = total !== null
      ? offset + quotations.length < total
      : quotations.length === HISTORY_PAGE_SIZE;

    return NextResponse.json({
      ok: true,
      quotations,
      total,
      hasMore,
      nextOffset: hasMore ? offset + quotations.length : null,
    });
  } catch (e: any) {
    return jsonError('Unexpected server error', 500, e);
  }
}
