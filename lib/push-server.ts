/**
 * Server-side push helpers (called from API routes after mutations).
 *
 * Strategy:
 *   - After Convert-to-Sale, check which items dropped to <= LOW_STOCK_THRESHOLD
 *   - For each, send a push to all subscribed admins
 */
import webpush from 'web-push';
import { createSupabaseAdminClient } from './supabase-server';

const LOW_STOCK_THRESHOLD = 3;

function configureWebPush(): boolean {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  const subj = process.env.VAPID_SUBJECT ?? 'mailto:admin@deepcomputers.in';
  if (!pub || !priv) return false;
  webpush.setVapidDetails(subj, pub, priv);
  return true;
}

async function sendToAdmins(payload: { title: string; body: string; url?: string; tag?: string }) {
  if (!configureWebPush()) {
    console.warn('[push] VAPID not configured, skipping notification');
    return;
  }
  const admin = createSupabaseAdminClient();

  // Get admin user IDs
  const { data: admins } = await admin.from('profiles').select('id').eq('role', 'admin');
  const adminIds = (admins ?? []).map((a) => a.id);
  if (adminIds.length === 0) return;

  // Get their push subscriptions
  const { data: subs } = await admin
    .from('push_subscriptions')
    .select('*')
    .in('user_id', adminIds);
  if (!subs || subs.length === 0) return;

  const deadEndpoints: string[] = [];
  await Promise.all(subs.map(async (sub: any) => {
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        JSON.stringify(payload),
      );
    } catch (e: any) {
      if (e?.statusCode === 410 || e?.statusCode === 404) {
        deadEndpoints.push(sub.endpoint);
      }
    }
  }));

  if (deadEndpoints.length > 0) {
    await admin.from('push_subscriptions').delete().in('endpoint', deadEndpoints);
  }
}

/**
 * After a sale, check if any items in the quotation dropped to/below threshold.
 * If so, fire a notification per item (or one combined if many).
 */
export async function fireLowStockAlertIfNeeded(quotationId: string) {
  const admin = createSupabaseAdminClient();

  // Get items in this quote with their current stock
  const { data: items } = await admin
    .from('quotation_items')
    .select('item_name, inventory_id, inventory:inventory_id(quantity)')
    .eq('quotation_id', quotationId)
    .not('inventory_id', 'is', null);

  if (!items || items.length === 0) return;

  const low = items.filter((i: any) => {
    const qty = i.inventory?.quantity ?? 999;
    return qty <= LOW_STOCK_THRESHOLD;
  });

  if (low.length === 0) return;

  if (low.length === 1) {
    const item = low[0] as any;
    const qty = item.inventory?.quantity ?? 0;
    await sendToAdmins({
      title: '⚠️ Low Stock Alert',
      body: `"${item.item_name}" is down to ${qty} unit${qty === 1 ? '' : 's'}.`,
      url: '/inventory',
      tag: `low-stock-${item.inventory_id}`,
    });
  } else {
    await sendToAdmins({
      title: '⚠️ Multiple Low Stock Items',
      body: `${low.length} items dropped below threshold after the last sale.`,
      url: '/inventory',
      tag: 'low-stock-batch',
    });
  }
}
