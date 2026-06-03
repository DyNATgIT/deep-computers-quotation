/**
 * Build UPI deep-link URIs and generate QR codes as data URLs.
 *
 * UPI URI spec (NPCI standard):
 *   upi://pay?pa=<UPI_ID>&pn=<NAME>&am=<AMOUNT>&cu=INR&tn=<NOTE>
 *
 *   pa = payee address (your UPI ID, required)
 *   pn = payee name (shown when scanning)
 *   am = amount (optional — omit for "any amount" QR)
 *   cu = currency (always INR for India)
 *   tn = transaction note (e.g. quotation number)
 *
 * Every UPI app (PhonePe, GPay, Paytm, BHIM, Amazon Pay) accepts this.
 */
import QRCode from 'qrcode';

export interface UpiLinkArgs {
  upiId: string;            // e.g. Q424157405@ybl
  payeeName?: string;       // e.g. "DEEP COMPUTERS"
  amount?: number;          // optional — omit for "any amount" static QR
  note?: string;            // e.g. "Quote DC-2026-0042"
  referenceId?: string;     // optional transaction ref
}

/**
 * Build a standard UPI URI. Returns null if upiId is empty/invalid.
 */
export function buildUpiUri(args: UpiLinkArgs): string | null {
  const upi = (args.upiId ?? '').trim();
  if (!upi || !upi.includes('@')) return null;

  const params: string[] = [];
  // Required
  params.push(`pa=${encodeURIComponent(upi)}`);
  if (args.payeeName) params.push(`pn=${encodeURIComponent(args.payeeName)}`);
  if (args.amount != null && args.amount > 0) {
    params.push(`am=${args.amount.toFixed(2)}`);
    params.push(`cu=INR`);
  }
  if (args.note) params.push(`tn=${encodeURIComponent(args.note.slice(0, 50))}`);
  if (args.referenceId) params.push(`tr=${encodeURIComponent(args.referenceId)}`);

  return `upi://pay?${params.join('&')}`;
}

/**
 * Generate a QR code as a base64 data URL (PNG).
 * Returns null on any failure — caller should silently skip if so.
 */
export async function generateUpiQrDataUrl(args: UpiLinkArgs, size = 300): Promise<string | null> {
  const uri = buildUpiUri(args);
  if (!uri) return null;
  try {
    return await QRCode.toDataURL(uri, {
      width: size,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0F172A',     // brand-ink for the dots
        light: '#FFFFFF',
      },
    });
  } catch {
    return null;
  }
}
