/**
 * Server-side push helpers (called from API routes after mutations).
 *
 * Strategy:
 *   - After Convert-to-Sale, check which items dropped to <= LOW_STOCK_THRESHOLD
 *   - For each, send a push to all subscribed admins
 */
import webpush from 'web-push';
import { createSupabaseAdminClient } from './supabase-server';

const LOW_STOCK_THRESHOLD = 10;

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

/**
 * Push admins when a NEW quotation is saved (by anyone, including themselves).
 * Useful for shop owners tracking what staff is selling in real-time.
 */
export async function fireNewQuoteSaved(opts: {
  quote_number: string;
  customer_name: string;
  grand_total: number;
  created_by_email?: string | null;
}) {
  const total = Number(opts.grand_total).toLocaleString('en-IN', {
    minimumFractionDigits: 0, maximumFractionDigits: 0,
  });
  const by = opts.created_by_email ? ` by ${opts.created_by_email.split('@')[0]}` : '';
  await sendToAdmins({
    title: '📝 New Quotation',
    body: `${opts.quote_number} · ${opts.customer_name} · Rs. ${total}${by}`,
    url: '/quotation/history',
    tag: `new-quote-${opts.quote_number}`,
  });
}

/**
 * Push admins when a quotation is converted to a SALE.
 * Celebratory moment — track shop activity remotely.
 */
export async function fireSaleCompleted(opts: {
  quote_number: string;
  customer_name: string;
  grand_total: number;
  decremented: number;
}) {
  const total = Number(opts.grand_total).toLocaleString('en-IN', {
    minimumFractionDigits: 0, maximumFractionDigits: 0,
  });
  await sendToAdmins({
    title: '💰 Sale Completed',
    body: `${opts.quote_number} · ${opts.customer_name} · Rs. ${total} (${opts.decremented} items)`,
    url: '/quotation/history',
    tag: `sale-${opts.quote_number}`,
  });
}

/**
 * Send a test push to the CURRENT user only (for the "Send test" button in Settings).
 */
export async function sendTestPushToUser(userId: string) {
  if (!configureWebPush()) {
    throw new Error('VAPID keys not configured on server. Add NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT to env.');
  }
  const admin = createSupabaseAdminClient();
  const { data: subs } = await admin
    .from('push_subscriptions')
    .select('*')
    .eq('user_id', userId);
  if (!subs || subs.length === 0) {
    return { sent: 0, message: 'No subscribed devices found for this user. Enable notifications first.' };
  }
  let sent = 0;
  const dead: string[] = [];
  await Promise.all(subs.map(async (sub: any) => {
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        JSON.stringify({
          title: '🔔 Deep Computers — Test',
          body: 'Push notifications are working perfectly. You\'ll see real alerts for low stock and sales.',
          url: '/settings',
          tag: 'test-push',
        }),
      );
      sent++;
    } catch (e: any) {
      if (e?.statusCode === 410 || e?.statusCode === 404) dead.push(sub.endpoint);
    }
  }));
  if (dead.length > 0) {
    await admin.from('push_subscriptions').delete().in('endpoint', dead);
  }
  return { sent, message: sent === 0 ? 'All your subscriptions were stale and have been cleaned up. Re-enable notifications.' : `Sent to ${sent} device(s).` };
}
