/**
 * Send a push notification to all subscribed admins.
 *
 * Use cases (call this from server actions or cron jobs):
 *  - Low stock alert (auto-fired when convert-to-sale drops qty below threshold)
 *  - Manual broadcast from admin
 *
 * For local dev: requires VAPID keys in .env.local
 *   Generate with: npx web-push generate-vapid-keys
 *   Then add to .env.local:
 *     NEXT_PUBLIC_VAPID_PUBLIC_KEY=...
 *     VAPID_PRIVATE_KEY=...
 *     VAPID_SUBJECT=mailto:you@example.com
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import webpush from 'web-push';
import { createSupabaseServerClient, createSupabaseAdminClient } from '@/lib/supabase-server';

export const runtime = 'nodejs';

const SendSchema = z.object({
  title: z.string().min(1).max(100),
  body: z.string().min(1).max(300),
  url: z.string().optional(),
  tag: z.string().optional(),
  /** If set, only send to admins. Otherwise all subscribed users. */
  adminsOnly: z.boolean().optional().default(false),
});

function configureWebPush() {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  const subj = process.env.VAPID_SUBJECT ?? 'mailto:admin@deepcomputers.in';
  if (!pub || !priv) {
    throw new Error(
      'VAPID keys missing. Generate with: npx web-push generate-vapid-keys, then add NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT to .env.local',
    );
  }
  webpush.setVapidDetails(subj, pub, priv);
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }
    // Only admins can broadcast
    const { data: profile } = await supabase
      .from('profiles').select('role').eq('id', userData.user.id).maybeSingle();
    if (profile?.role !== 'admin') {
      return NextResponse.json({ error: 'Admin required' }, { status: 403 });
    }

    const body = await req.json();
    const payload = SendSchema.parse(body);

    configureWebPush();
    const admin = createSupabaseAdminClient();

    // Fetch target subscriptions
    let query = admin.from('push_subscriptions').select('*');
    if (payload.adminsOnly) {
      const { data: admins } = await admin.from('profiles').select('id').eq('role', 'admin');
      const adminIds = (admins ?? []).map((a) => a.id);
      query = query.in('user_id', adminIds);
    }
    const { data: subs, error: subsErr } = await query;
    if (subsErr) return NextResponse.json({ error: subsErr.message }, { status: 500 });
    if (!subs || subs.length === 0) {
      return NextResponse.json({ ok: true, sent: 0, message: 'No subscribers' });
    }

    let sent = 0;
    let failed = 0;
    const deadEndpoints: string[] = [];

    await Promise.all(subs.map(async (sub: any) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify({
            title: payload.title,
            body: payload.body,
            url: payload.url,
            tag: payload.tag,
          }),
        );
        sent++;
      } catch (e: any) {
        failed++;
        // Clean up dead subscriptions (410 Gone, 404)
        if (e?.statusCode === 410 || e?.statusCode === 404) {
          deadEndpoints.push(sub.endpoint);
        }
      }
    }));

    if (deadEndpoints.length > 0) {
      await admin.from('push_subscriptions').delete().in('endpoint', deadEndpoints);
    }

    return NextResponse.json({ ok: true, sent, failed, cleaned: deadEndpoints.length });
  } catch (e: any) {
    return NextResponse.json(
      { error: String(e?.message ?? e) },
      { status: 500 },
    );
  }
}
