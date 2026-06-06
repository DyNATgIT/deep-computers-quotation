/**
 * Modern & Clean PDF generator with UPI QR payment.
 *
 * Layout:
 *   ┌─ Thin gradient strip ─────────────────────────────┐
 *   │  [LOGO]  DEEP COMPUTERS         address · GSTIN   │
 *   ├───────────────────────────────────────────────────┤
 *   │              QUOTATION                            │
 *   │  BILLED TO …                       Date           │
 *   │                                                   │
 *   │  Items table                                      │
 *   │                                                   │
 *   │                          Subtotal   xx,xxx        │
 *   │                          CGST/SGST  xx,xxx        │
 *   │                          GRAND TOTAL  xx,xxx      │
 *   │                                                   │
 *   │  Amount in words                                  │
 *   │                                                   │
 *   │  ┌── Terms ──┐ ┌─ Scan to Pay ─┐ ┌── Signature ─┐│
 *   │  │  1. …     │ │ ▣ ▣ ▣  ▣ ▣ ▣ │ │  for SHOP    ││
 *   │  │  2. …     │ │ ₹45,000      │ │  ──────────  ││
 *   │  │  3. …     │ │ UPI: xxx@ybl │ │  Signatory   ││
 *   │  └───────────┘ └──────────────┘ └──────────────┘│
 *   │  Bank · A/c · IFSC                                │
 *   │  INTEL · AMD · NVIDIA · …                         │
 *   └───────────────────────────────────────────────────┘
 */

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { SHOP as DEFAULT_SHOP } from './shop-config';
import type { ShopSettings } from './load-shop';
import { numberToWordsIN } from '@/lib/number-to-words-in';
import { generateUpiQrDataUrl } from './upi-qr';

interface PdfRow {
  slot: string;
  item_name: string;
  description?: string | null;
  hsn_code?: string | null;
  quantity: number;
  unit_price: number;
  amount: number;
}

interface PdfHeader {
  quote_number?: string;
  customer_name: string;
  customer_address?: string;
  customer_phone?: string;
  customer_gst?: string;
  status?: string;
  cgst_pct: number;
  sgst_pct: number;
  discount: number;
  gst_mode?: 'inclusive' | 'exclusive';
  valid_until?: string | null;
  notes?: string;
  created_at?: string;
}

interface PdfData {
  header: PdfHeader;
  items: PdfRow[];
  totals: { subtotal: number; cgst: number; sgst: number; grand: number };
}

// ---- Module-level current shop (set per build) ----
let _SHOP: ShopSettings = DEFAULT_SHOP as ShopSettings;

// ---------- Colour palette ----------
const BRAND       = [15, 23, 42]    as [number, number, number];
const ACCENT_BLUE = [30, 136, 229]  as [number, number, number];
const ACCENT_RED  = [229, 57, 53]   as [number, number, number];
const PURPLE      = [126, 87, 194]  as [number, number, number];
const MUTED       = [100, 116, 139] as [number, number, number];
const BORDER      = [226, 232, 240] as [number, number, number];
const HAIRLINE    = [240, 243, 247] as [number, number, number];

const MARGIN_L = 12;
const MARGIN_R = 12;
const PAGE_W = 210;
const CONTENT_W = PAGE_W - MARGIN_L - MARGIN_R;

// ---------- Helpers ----------
function fmtINR(n: number): string {
  return n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtDate(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function drawGradientStrip(
  doc: jsPDF, x: number, y: number, w: number, h: number, strips = 80,
) {
  for (let i = 0; i < strips; i++) {
    const t = i / (strips - 1);
    let r: number, g: number, b: number;
    if (t < 0.5) {
      const tt = t * 2;
      r = Math.round(ACCENT_RED[0] + (PURPLE[0] - ACCENT_RED[0]) * tt);
      g = Math.round(ACCENT_RED[1] + (PURPLE[1] - ACCENT_RED[1]) * tt);
      b = Math.round(ACCENT_RED[2] + (PURPLE[2] - ACCENT_RED[2]) * tt);
    } else {
      const tt = (t - 0.5) * 2;
      r = Math.round(PURPLE[0] + (ACCENT_BLUE[0] - PURPLE[0]) * tt);
      g = Math.round(PURPLE[1] + (ACCENT_BLUE[1] - PURPLE[1]) * tt);
      b = Math.round(PURPLE[2] + (ACCENT_BLUE[2] - PURPLE[2]) * tt);
    }
    doc.setFillColor(r, g, b);
    doc.rect(x + (w / strips) * i, y, w / strips + 0.3, h, 'F');
  }
}

// ============================================================
//  HEADER BAND
// ============================================================
async function drawHeader(doc: jsPDF, logoDataUrl: string | null) {
  drawGradientStrip(doc, MARGIN_L, 8, CONTENT_W, 1.2);

  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'JPEG', MARGIN_L, 12, 22, 22);
    } catch {
      drawLogoMonogram(doc, MARGIN_L, 12, 22);
    }
  } else {
    drawLogoMonogram(doc, MARGIN_L, 12, 22);
  }

  // Two-tone serif wordmark: split shop name on first space.
  // Word 1 ("Deep") in blue serif bold, Word 2 ("Computers") in red serif bold-italic.
  const nameParts = _SHOP.name.trim().split(/\s+/);
  const word1 = nameParts[0] ?? _SHOP.name;
  const word2 = nameParts.slice(1).join(' ');
  const wordmarkY = 22;
  const wordmarkX = MARGIN_L + 26;

  doc.setFont('times', 'bold').setFontSize(22).setTextColor(...ACCENT_BLUE);
  doc.text(word1, wordmarkX, wordmarkY);
  if (word2) {
    const word1Width = doc.getTextWidth(word1);
    doc.setFont('times', 'bolditalic').setTextColor(...ACCENT_RED);
    doc.text(' ' + word2, wordmarkX + word1Width, wordmarkY);
  }

  // Tagline line 1: services (uppercase, letter-spaced for corporate feel)
  doc.setFont('helvetica', 'normal').setFontSize(6.5).setTextColor(...MUTED);
  doc.setCharSpace(0.6);
  doc.text(_SHOP.tagline.toUpperCase(), wordmarkX, wordmarkY + 4);
  doc.setCharSpace(0);
  // Tagline line 2: trust line (italic, slightly muted)
  doc.setFont('helvetica', 'italic').setFontSize(7).setTextColor(...MUTED);
  doc.text('Your trusted PC partner in Bhopal', wordmarkX, wordmarkY + 8);

  const right = PAGE_W - MARGIN_R;
  doc.setFontSize(8).setTextColor(...MUTED);
  doc.text(_SHOP.address.join(' '), right, 14, { align: 'right' });
  const contactLine = [`Ph: ${_SHOP.phone}`, _SHOP.mobile].filter(Boolean).join('  |  ');
  doc.text(contactLine, right, 18, { align: 'right' });
  if (_SHOP.email) doc.text(_SHOP.email, right, 22, { align: 'right' });
  doc.setFont('helvetica', 'bold');
  doc.text(`GSTIN: ${_SHOP.gstin}`, right, 26, { align: 'right' });

  doc.setDrawColor(...BORDER).setLineWidth(0.2);
  doc.line(MARGIN_L, 44, PAGE_W - MARGIN_R, 44);
}

function drawLogoMonogram(doc: jsPDF, x: number, y: number, size: number) {
  for (let i = 0; i < 20; i++) {
    const t = i / 19;
    const r = Math.round(ACCENT_RED[0] + (ACCENT_BLUE[0] - ACCENT_RED[0]) * t);
    const g = Math.round(ACCENT_RED[1] + (ACCENT_BLUE[1] - ACCENT_RED[1]) * t);
    const b = Math.round(ACCENT_RED[2] + (ACCENT_BLUE[2] - ACCENT_RED[2]) * t);
    doc.setFillColor(r, g, b);
    doc.rect(x + (size / 20) * i, y, size / 20 + 0.2, size, 'F');
  }
  doc.setFont('helvetica', 'bold').setFontSize(size * 0.45).setTextColor(255, 255, 255);
  doc.text('DC', x + size / 2, y + size * 0.62, { align: 'center' });
}

// ============================================================
//  QUOTATION TITLE + CUSTOMER BLOCK
// ============================================================
function drawTitleAndCustomer(doc: jsPDF, h: PdfHeader): number {
  doc.setFont('helvetica', 'bold').setFontSize(13).setTextColor(...BRAND);
  doc.text('QUOTATION', PAGE_W / 2, 51, { align: 'center' });
  doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...MUTED);
  doc.text(fmtDate(h.created_at), PAGE_W / 2, 55, { align: 'center' });

  const custY = 62;
  doc.setFont('helvetica', 'normal').setFontSize(7).setTextColor(...MUTED);
  doc.text('BILLED TO', MARGIN_L, custY);

  doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(...BRAND);
  doc.text(h.customer_name || '—', MARGIN_L, custY + 5);

  doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(60, 60, 60);
  let y = custY + 10;
  if (h.customer_address) {
    const lines = doc.splitTextToSize(h.customer_address, CONTENT_W * 0.55);
    doc.text(lines, MARGIN_L, y);
    y += lines.length * 3.6;
  }
  if (h.customer_phone) { doc.text(`Phone: ${h.customer_phone}`, MARGIN_L, y); y += 4; }
  if (h.customer_gst)   { doc.text(`GSTIN: ${h.customer_gst}`,  MARGIN_L, y); y += 4; }

  if (h.valid_until) {
    doc.setFont('helvetica', 'normal').setFontSize(7).setTextColor(...MUTED);
    doc.text('VALID UNTIL', PAGE_W - MARGIN_R, custY, { align: 'right' });
    doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(...BRAND);
    doc.text(fmtDate(h.valid_until), PAGE_W - MARGIN_R, custY + 5, { align: 'right' });
  }

  if (h.gst_mode === 'inclusive') {
    doc.setFont('helvetica', 'italic').setFontSize(6.5).setTextColor(...MUTED);
    doc.text('Prices below are inclusive of GST', MARGIN_L, Math.max(y, custY + 22));
  } else {
    doc.setFont('helvetica', 'italic').setFontSize(6.5).setTextColor(...MUTED);
    doc.text('GST will be added on top of prices below', MARGIN_L, Math.max(y, custY + 22));
  }

  return Math.max(y, custY + 25) + 2;
}

// ============================================================
//  ITEMS TABLE
// ============================================================
function drawItemsTable(doc: jsPDF, items: PdfRow[], startY: number): number {
  const body = items.map((r, i) => [
    String(i + 1),
    r.slot,
    r.description ? `${r.item_name}\n${r.description}` : r.item_name,
    String(r.quantity),
    fmtINR(r.unit_price),
    fmtINR(r.amount),
  ]);

  autoTable(doc, {
    startY,
    head: [['#', 'Slot', 'Description', 'Qty', 'Rate', 'Amount']],
    body,
    theme: 'plain',
    margin: { left: MARGIN_L, right: MARGIN_R },
    styles: { fontSize: 9, cellPadding: 2.2, textColor: BRAND },
    headStyles: {
      fillColor: [245, 247, 251],
      textColor: MUTED,
      fontStyle: 'bold',
      fontSize: 7.5,
      cellPadding: 2.5,
      halign: 'left',
    },
    bodyStyles: { lineWidth: { bottom: 0.15 }, lineColor: HAIRLINE },
    columnStyles: {
      0: { cellWidth: 8,  halign: 'center', textColor: MUTED, fontSize: 8 },
      1: { cellWidth: 24, fontStyle: 'bold' },
      2: { cellWidth: 'auto' },
      3: { cellWidth: 12, halign: 'center' },
      4: { cellWidth: 22, halign: 'right' },
      5: { cellWidth: 26, halign: 'right', fontStyle: 'bold' },
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (doc as any).lastAutoTable.finalY + 4;
}

// ============================================================
//  TOTALS BLOCK
// ============================================================
function drawTotals(doc: jsPDF, data: PdfData, startY: number): number {
  const { totals, header } = data;
  const isInclusive = header.gst_mode === 'inclusive';

  let y = startY;
  const totalsX = PAGE_W - MARGIN_R - 70;
  const rowH = 5;

  const drawTotalRow = (label: string, value: string, bold = false, big = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(big ? 11 : 8.5);
    doc.setTextColor(...(big ? ACCENT_BLUE : (bold ? BRAND : MUTED)));
    doc.text(label, totalsX, y);
    doc.setTextColor(...(big ? ACCENT_BLUE : BRAND));
    doc.text(value, PAGE_W - MARGIN_R, y, { align: 'right' });
    y += rowH;
  };

  if (isInclusive) {
    drawTotalRow('Gross (incl. GST)', fmtINR(totals.subtotal + totals.cgst + totals.sgst));
    if (header.discount > 0) drawTotalRow('Discount', '\u2212 ' + fmtINR(header.discount));
    drawTotalRow('Taxable value', fmtINR(totals.subtotal));
    drawTotalRow(`CGST (${header.cgst_pct}%) incl.`, fmtINR(totals.cgst));
    drawTotalRow(`SGST (${header.sgst_pct}%) incl.`, fmtINR(totals.sgst));
  } else {
    drawTotalRow('Subtotal', fmtINR(totals.subtotal));
    if (header.discount > 0) drawTotalRow('Discount', '\u2212 ' + fmtINR(header.discount));
    drawTotalRow(`CGST (${header.cgst_pct}%)`, fmtINR(totals.cgst));
    drawTotalRow(`SGST (${header.sgst_pct}%)`, fmtINR(totals.sgst));
  }

  doc.setDrawColor(...BORDER).setLineWidth(0.4);
  doc.line(totalsX, y - 2, PAGE_W - MARGIN_R, y - 2);
  y += 1;

  drawTotalRow('GRAND TOTAL', 'Rs. ' + fmtINR(totals.grand), true, true);

  y += 4;
  doc.setFont('helvetica', 'normal').setFontSize(7).setTextColor(...MUTED);
  doc.text('AMOUNT IN WORDS', MARGIN_L, y);
  doc.setFont('helvetica', 'italic').setFontSize(9.5).setTextColor(...BRAND);
  const wordsLines = doc.splitTextToSize(
    'Rupees ' + numberToWordsIN(totals.grand),
    CONTENT_W - 80,
  );
  doc.text(wordsLines, MARGIN_L, y + 5);

  return y + wordsLines.length * 4 + 8;
}

// ============================================================
//  BOTTOM TRIO: Terms (left) — UPI QRs (center) — Signature (right)
// ============================================================
function drawBottomTrio(
  doc: jsPDF,
  startY: number,
  upiAmountQr: string | null,
  upiStaticQr: string | null,
) {
  let y = Math.max(startY, 178);

  // ===== ROW 1: Terms & Conditions (FULL WIDTH — no truncation) =====
  doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...BRAND);
  doc.text('TERMS & CONDITIONS', MARGIN_L, y);

  doc.setFont('helvetica', 'normal').setFontSize(7).setTextColor(60, 60, 60);
  let ty = y + 4;
  _SHOP.terms.forEach((t, i) => {
    const lines = doc.splitTextToSize(`${i + 1}.  ${t}`, CONTENT_W - 4);
    doc.text(lines, MARGIN_L, ty);
    ty += lines.length * 3.2;
  });

  y = ty + 5; // start row 2 below terms with 5mm gap

  // ===== ROW 2: QR (left) + Signature (right) =====
  const hasQr = !!(upiAmountQr || upiStaticQr);
  const qrColW = hasQr ? CONTENT_W * 0.45 : 0;
  const sigColW = CONTENT_W - qrColW - (hasQr ? 4 : 0);

  if (hasQr) {
    const qrX = MARGIN_L;
    const qrTop = y;

    doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...ACCENT_BLUE);
    doc.text('SCAN TO PAY', qrX + qrColW / 2, qrTop, { align: 'center' });

    const bothQrs = !!(upiAmountQr && upiStaticQr);
    const sz = bothQrs ? 24 : 28;

    if (bothQrs) {
      const ax = qrX + qrColW / 2 - sz - 2;
      doc.addImage(upiAmountQr!, 'PNG', ax, qrTop + 3, sz, sz);
      doc.setFont('helvetica', 'bold').setFontSize(6.5).setTextColor(...ACCENT_BLUE);
      doc.text('PAY EXACT AMOUNT', ax + sz / 2, qrTop + 3 + sz + 2.5, { align: 'center' });

      const bx = qrX + qrColW / 2 + 2;
      doc.addImage(upiStaticQr!, 'PNG', bx, qrTop + 3, sz, sz);
      doc.setFont('helvetica', 'bold').setFontSize(6.5).setTextColor(...MUTED);
      doc.text('PAY ANY AMOUNT', bx + sz / 2, qrTop + 3 + sz + 2.5, { align: 'center' });
    } else {
      const qr = (upiAmountQr ?? upiStaticQr)!;
      const xx = qrX + qrColW / 2 - sz / 2;
      doc.addImage(qr, 'PNG', xx, qrTop + 3, sz, sz);
    }

    const upiYBottom = qrTop + 3 + (bothQrs ? 24 + 6 : 28 + 3);
    if (_SHOP.upi_id) {
      doc.setFont('helvetica', 'normal').setFontSize(6.5).setTextColor(...MUTED);
      doc.text('UPI', qrX + qrColW / 2, upiYBottom, { align: 'center' });
      doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...BRAND);
      doc.text(_SHOP.upi_id, qrX + qrColW / 2, upiYBottom + 3.5, { align: 'center' });

      doc.setFont('helvetica', 'normal').setFontSize(5.5).setTextColor(...MUTED);
      doc.text('PhonePe · GPay · Paytm · BHIM · Amazon Pay', qrX + qrColW / 2, upiYBottom + 7, { align: 'center' });
    }
  }

  // ===== Signature (right) — GST REMOVED (already in header) =====
  const sigX = MARGIN_L + qrColW + (hasQr ? 4 : 0);
  const sigBottomY = y + 26;
  doc.setFont('helvetica', 'italic').setFontSize(8).setTextColor(...MUTED);
  doc.text(_SHOP.authorised_for, sigX + sigColW / 2, sigBottomY, { align: 'center' });
  doc.setDrawColor(180, 180, 180).setLineWidth(0.3);
  doc.line(sigX + 4, sigBottomY + 14, sigX + sigColW - 4, sigBottomY + 14);
  doc.setFont('helvetica', 'bold').setFontSize(8.5).setTextColor(...BRAND);
  doc.text('Authorised Signatory', sigX + sigColW / 2, sigBottomY + 18, { align: 'center' });
}

// ============================================================
//  FOOTER (bank info + brand strip)
// ============================================================
function drawFooter(doc: jsPDF) {
  const pageH = doc.internal.pageSize.getHeight();

  // ===== Bank details highlighted strip (more prominent) =====
  if (_SHOP.bank.name) {
    const stripY = pageH - 20;
    const stripH = 8.5;
    // Soft blue tint background
    doc.setFillColor(235, 244, 255);
    doc.rect(MARGIN_L, stripY, CONTENT_W, stripH, 'F');
    // Thin accent border on left edge
    doc.setFillColor(...ACCENT_BLUE);
    doc.rect(MARGIN_L, stripY, 1, stripH, 'F');

    // Label
    doc.setFont('helvetica', 'bold').setFontSize(6.5).setTextColor(...ACCENT_BLUE);
    doc.setCharSpace(0.5);
    doc.text('BANK DETAILS', MARGIN_L + 3, stripY + 3);
    doc.setCharSpace(0);

    // Value line — bigger, darker, bold key/value pairs
    const parts: string[] = [];
    parts.push(_SHOP.bank.name);
    if (_SHOP.bank.branch) parts.push(_SHOP.bank.branch);
    if (_SHOP.bank.account_name) parts.push(`A/c Name: ${_SHOP.bank.account_name}`);
    if (_SHOP.bank.account_no) parts.push(`A/c No: ${_SHOP.bank.account_no}`);
    if (_SHOP.bank.ifsc) parts.push(`IFSC: ${_SHOP.bank.ifsc}`);

    doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...BRAND);
    doc.text(parts.join('  ·  '), MARGIN_L + 3, stripY + 6.5);
  }

  // Brand footer strip (at very bottom)
  doc.setFont('helvetica', 'normal').setFontSize(6).setTextColor(150, 150, 150);
  doc.text(_SHOP.brand_footer.join('   ·   '), PAGE_W / 2, pageH - 6, { align: 'center' });
}

// ============================================================
//  LOGO LOADING (browser-side fetch + base64)
// ============================================================
async function fetchLogoAsBase64(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  try {
    const res = await fetch('/dc-logo.jpg');
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result as string);
      r.onerror = reject;
      r.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

// ============================================================
//  PUBLIC API
// ============================================================
export interface BuildOptions {
  asBlobUrl?: boolean;
  shop?: ShopSettings;
  logoDataUrl?: string | null;
}

export async function buildQuotationPDF(
  data: PdfData,
  opts: BuildOptions = {},
): Promise<jsPDF> {
  _SHOP = opts.shop ?? (DEFAULT_SHOP as ShopSettings);
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });

  // Load logo
  const logo = opts.logoDataUrl !== undefined
    ? opts.logoDataUrl
    : await fetchLogoAsBase64();

  // Build UPI QRs (parallel)
  const showQr = _SHOP.upi_show_on_pdf !== false && !!_SHOP.upi_id;
  const showAmountQr = showQr && _SHOP.upi_show_amount_qr !== false && data.totals.grand > 0;
  const note = data.header.quote_number ? `Quote ${data.header.quote_number}` : undefined;

  const [upiAmountQr, upiStaticQr] = await Promise.all([
    showAmountQr
      ? generateUpiQrDataUrl({
          upiId: _SHOP.upi_id,
          payeeName: _SHOP.upi_payee_name || _SHOP.name,
          amount: data.totals.grand,
          note,
        }, 300)
      : Promise.resolve(null),
    showQr
      ? generateUpiQrDataUrl({
          upiId: _SHOP.upi_id,
          payeeName: _SHOP.upi_payee_name || _SHOP.name,
          // no amount = open amount QR
        }, 300)
      : Promise.resolve(null),
  ]);

  await drawHeader(doc, logo);
  const afterTitle = drawTitleAndCustomer(doc, data.header);
  const afterTable = drawItemsTable(doc, data.items, afterTitle + 4);
  const afterTotals = drawTotals(doc, data, afterTable + 2);
  drawBottomTrio(doc, afterTotals + 4, upiAmountQr, upiStaticQr);
  drawFooter(doc);

  return doc;
}

export async function downloadQuotationPDF(
  data: PdfData, filename?: string, shop?: ShopSettings,
) {
  const doc = await buildQuotationPDF(data, { shop });
  const safeName = (data.header.customer_name || 'quotation')
    .replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 40);
  const fname = filename ?? `${data.header.quote_number ?? 'DRAFT'}_${safeName}.pdf`;
  doc.save(fname);
}

export async function printQuotationPDF(data: PdfData, shop?: ShopSettings) {
  const doc = await buildQuotationPDF(data, { shop });
  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);
  const w = window.open(url, '_blank');
  if (w) {
    w.addEventListener('load', () => {
      setTimeout(() => w.print(), 250);
    });
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function previewBlobUrl(
  data: PdfData, shop?: ShopSettings,
): Promise<string> {
  const doc = await buildQuotationPDF(data, { shop });
  const blob = doc.output('blob');
  return URL.createObjectURL(blob);
}
