import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient, createSupabaseAdminClient } from '@/lib/supabase-server';

export const runtime = 'nodejs';
export const maxDuration = 60;

const RowSchema = z.object({
  item_name: z.string().min(1).max(500),
  category: z.string().nullable(),
  brand: z.string().nullable(),
  price: z.number().nonnegative(),
  quantity: z.number().int(),
  unit: z.string().optional(),
  hsn_code: z.string().optional().nullable(),
});

const PayloadSchema = z.object({
  filename: z.string().optional(),
  rows: z.array(RowSchema).min(1).max(5000),
});

// Always send a JSON error response, even if the catch happens at the top.
function jsonError(message: string, status: number, detail?: unknown) {
  // eslint-disable-next-line no-console
  console.error(`[sync] ${status} ${message}`, detail ?? '');
  return NextResponse.json(
    {
      error: message,
      detail:
        detail instanceof Error
          ? { name: detail.name, message: detail.message, stack: detail.stack }
          : detail,
    },
    { status },
  );
}

export async function POST(req: NextRequest) {
  // eslint-disable-next-line no-console
  console.log('[sync] ▶ request received');

  try {
    // ---- 0) Env sanity check ----
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
      return jsonError(
        'Server misconfigured: NEXT_PUBLIC_SUPABASE_URL is missing. Check .env.local and restart `npm run dev`.',
        500,
      );
    }
    if (!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      return jsonError(
        'Server misconfigured: NEXT_PUBLIC_SUPABASE_ANON_KEY is missing.',
        500,
      );
    }
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return jsonError(
        'Server misconfigured: SUPABASE_SERVICE_ROLE_KEY is missing. Add it to .env.local and restart `npm run dev`.',
        500,
      );
    }
    console.log('[sync] ✓ env vars present');

    // ---- 1) Authenticate ----
    let userClient;
    try {
      userClient = await createSupabaseServerClient();
    } catch (e: any) {
      return jsonError('Failed to create Supabase server client', 500, e);
    }

    const { data: userData, error: authErr } = await userClient.auth.getUser();
    if (authErr) return jsonError('Auth check failed', 401, authErr);
    if (!userData?.user) return jsonError('Not authenticated. Please sign in again.', 401);
    const user = userData.user;
    console.log(`[sync] ✓ authenticated as ${user.email}`);

    // ---- 2) Authorize (admin only) ----
    const { data: profile, error: profileErr } = await userClient
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    if (profileErr) {
      return jsonError(
        `Profile lookup failed: ${profileErr.message}. Did you run supabase/schema.sql?`,
        500,
        profileErr,
      );
    }

    let admin;
    try {
      admin = createSupabaseAdminClient();
    } catch (e: any) {
      return jsonError('Failed to create Supabase admin client', 500, e);
    }

    if (!profile) {
      // Trigger may not have fired (or schema not fully applied) — auto-create.
      const { count, error: countErr } = await admin
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'admin');
      if (countErr) {
        return jsonError(`Could not count admins: ${countErr.message}`, 500, countErr);
      }

      const role = (count ?? 0) === 0 ? 'admin' : 'salesperson';
      const { error: insertErr } = await admin.from('profiles').insert({
        id: user.id,
        email: user.email ?? '',
        role,
      });
      if (insertErr) {
        return jsonError(
          `Could not auto-create profile: ${insertErr.message}`,
          500,
          insertErr,
        );
      }
      console.log(`[sync] ✓ auto-created profile with role=${role}`);
      if (role !== 'admin') {
        return jsonError(
          `You were registered as a salesperson. Run this in Supabase SQL Editor: update profiles set role='admin' where email='${user.email}';`,
          403,
        );
      }
    } else if (profile.role !== 'admin') {
      return jsonError(
        `Your role is "${profile.role}" — only admins can upload stock. Run this in Supabase SQL Editor: update profiles set role='admin' where email='${user.email}';`,
        403,
      );
    } else {
      console.log('[sync] ✓ user is admin');
    }

    // ---- 3) Parse + validate body ----
    let body: unknown;
    try {
      body = await req.json();
    } catch (e: any) {
      return jsonError('Invalid JSON body', 400, e);
    }

    let payload: z.infer<typeof PayloadSchema>;
    try {
      payload = PayloadSchema.parse(body);
    } catch (e: any) {
      return jsonError('Payload validation failed', 400, e?.errors ?? String(e));
    }
    console.log(`[sync] ✓ payload valid (${payload.rows.length} rows)`);

    // ---- 4) Upsert via service-role ----
    const names = payload.rows.map((r) => r.item_name);
    const { data: existing, error: existingErr } = await admin
      .from('inventory')
      .select('item_name')
      .in('item_name', names);
    if (existingErr) {
      return jsonError(`Pre-check failed: ${existingErr.message}`, 500, existingErr);
    }
    const existingSet = new Set((existing ?? []).map((r: any) => r.item_name));

    const upsertRows = payload.rows.map((r) => ({
      item_name: r.item_name,
      category: r.category,
      brand: r.brand,
      price: r.price,
      quantity: r.quantity,
      unit: r.unit ?? 'NOS',
      hsn_code: r.hsn_code ?? null,
      last_synced_at: new Date().toISOString(),
    }));

    const CHUNK = 500;
    for (let i = 0; i < upsertRows.length; i += CHUNK) {
      const slice = upsertRows.slice(i, i + CHUNK);
      const { error: upsertErr } = await admin
        .from('inventory')
        .upsert(slice, { onConflict: 'item_name' });
      if (upsertErr) {
        return jsonError(
          `Upsert failed at chunk ${i / CHUNK + 1}: ${upsertErr.message}`,
          500,
          upsertErr,
        );
      }
    }
    console.log('[sync] ✓ upsert complete');

    const inserted = payload.rows.filter((r) => !existingSet.has(r.item_name)).length;
    const updated = payload.rows.length - inserted;

    // ---- 5) Audit log (best-effort) ----
    try {
      await admin.from('sync_log').insert({
        user_id: user.id,
        filename: payload.filename ?? 'unknown.xlsx',
        rows_inserted: inserted,
        rows_updated: updated,
        rows_skipped: 0,
        total_rows: payload.rows.length,
      });
    } catch (e) {
      console.warn('[sync] audit-log insert failed (non-fatal):', e);
    }

    console.log(`[sync] ✅ done: +${inserted} ~${updated}`);
    return NextResponse.json({
      ok: true,
      inserted,
      updated,
      total: payload.rows.length,
    });
  } catch (e: any) {
    return jsonError('Unexpected server error', 500, e);
  }
}
