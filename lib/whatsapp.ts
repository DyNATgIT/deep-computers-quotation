/**
 * WhatsApp share helpers.
 *
 * Strategy:
 *  1. We CAN'T attach the PDF directly via wa.me link (WhatsApp doesn't support it).
 *  2. Instead we open WhatsApp with a pre-filled message that contains the quotation
 *     summary. The user then manually attaches the PDF (which we trigger to download
 *     first) using WhatsApp's normal attachment flow.
 *
 * This is the standard workflow Indian shops use.
 */

interface Item {
  slot: string;
  item_name: string;
  quantity: number;
  amount: number;
}

interface ShareData {
  customer_name: string;
  customer_phone?: string;
  quote_number?: string;
  items: Item[];
  grand_total: number;
  shop_name?: string;
  shop_phone?: string;
  gst_mode?: 'inclusive' | 'exclusive';
}

const fmt = (n: number) =>
  '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 0 });

/**
 * Build a WhatsApp-friendly text summary.
 */
export function buildWhatsAppMessage(data: ShareData): string {
  const lines: string[] = [];
  lines.push(`*Quotation* ${data.quote_number ? `(${data.quote_number})` : ''}`.trim());
  lines.push('');
  lines.push(`Dear ${data.customer_name},`);
  lines.push('');
  lines.push('Please find your quotation below:');
  lines.push('');

  data.items.forEach((item, i) => {
    if (!item.item_name || item.quantity <= 0) return;
    lines.push(`${i + 1}. ${item.item_name} × ${item.quantity}  —  ${fmt(item.amount)}`);
  });

  lines.push('');
  lines.push(`*Total: ${fmt(data.grand_total)}*${data.gst_mode === 'inclusive' ? ' (incl. GST)' : ' (+ GST)'}`);
  lines.push('');
  lines.push('Detailed PDF attached. 📎');
  lines.push('');
  lines.push(`Regards,`);
  lines.push(`*${data.shop_name ?? 'Deep Computers'}*`);
  if (data.shop_phone) lines.push(data.shop_phone);
  return lines.join('\n');
}

/**
 * Normalise an Indian phone number to WhatsApp format.
 * Strips spaces, dashes, +, parens. Adds 91 if missing.
 */
export function normalizePhone(raw: string | undefined | null): string {
  if (!raw) return '';
  let n = String(raw).replace(/[^\d]/g, '');
  if (n.length === 10) n = '91' + n;
  else if (n.length === 11 && n.startsWith('0')) n = '91' + n.slice(1);
  else if (n.length === 12 && n.startsWith('91')) { /* good */ }
  return n;
}

/**
 * Open WhatsApp with a pre-filled message.
 * Returns the URL used (useful for testing).
 */
export function openWhatsApp(data: ShareData): string {
  const phone = normalizePhone(data.customer_phone);
  const text = encodeURIComponent(buildWhatsAppMessage(data));
  // wa.me works on both mobile (opens app) and desktop (opens web.whatsapp.com)
  const url = phone
    ? `https://wa.me/${phone}?text=${text}`
    : `https://wa.me/?text=${text}`; // No phone → user picks the contact

  window.open(url, '_blank', 'noopener');
  return url;
}
