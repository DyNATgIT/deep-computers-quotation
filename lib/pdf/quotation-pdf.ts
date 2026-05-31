/**
 * Modern & Clean PDF generator.
 *
 * Aesthetic: refined typography, generous white space, subtle red→blue gradient
 * strip at top, clean hairline borders. Prints beautifully on any printer.
 *
 * Layout:
 *   ┌─ Thin gradient strip ─────────────────────────────┐
 *   │  [LOGO]  DEEP COMPUTERS         address · GSTIN   │
 *   │          tagline                                  │
 *   ├───────────────────────────────────────────────────┤
 *   │              QUOTATION                            │
 *   │            #DC-2026-0042 · 30 May 2026            │
 *   │                                                   │
 *   │  BILLED TO                                        │
 *   │  Customer name                                    │
 *   │  address, phone, gst                              │
 *   │                                                   │
 *   │  Items table (clean, hairline borders only)       │
 *   │                                                   │
 *   │                          Subtotal   xx,xxx        │
 *   │                          CGST       xx,xxx        │
 *   │                          SGST       xx,xxx        │
 *   │                          ──────────────           │
 *   │                          GRAND TOTAL  xx,xxx      │
 *   │                                                   │
 *   │  AMOUNT IN WORDS                                  │
 *   │  Rupees ... Only                                  │
 *   │                                                   │
 *   │  TERMS                       for DEEP COMPUTERS   │
 *   │  1. ...                      ─────────────        │
 *   │  2. ...                      Authorised Signatory │
 *   │  3. ...                                           │
 *   │                                                   │
 *   │  ─────────────────────────────────────────────────│
 *   │  Bank · A/c · IFSC                                │
 *   │  INTEL · AMD · NVIDIA · SAMSUNG · HP · ...        │
 *   └───────────────────────────────────────────────────┘
 */

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { SHOP as DEFAULT_SHOP } from './shop-config';
import type { ShopSettings } from './load-shop';
import { numberToWordsIN } from '@/lib/number-to-words-in';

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
const BRAND       = [15, 23, 42]    as [number, number, number]; // slate-900 — primary ink
const ACCENT_BLUE = [30, 136, 229]  as [number, number, number];
const ACCENT_RED  = [229, 57, 53]   as [number, number, number];
const PURPLE      = [126, 87, 194]  as [number, number, number];
const MUTED       = [100, 116, 139] as [number, number, number]; // slate-500
const FAINT       = [180, 188, 200] as [number, number, number]; // labels
const BORDER      = [226, 232, 240] as [number, number, number]; // slate-200
const HAIRLINE    = [240, 243, 247] as [number, number, number]; // very light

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

/** Draw a smooth horizontal gradient strip (red → purple → blue). */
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
  // Thin gradient accent strip at very top
  drawGradientStrip(doc, MARGIN_L, 8, CONTENT_W, 1.2);

  // Logo on left
  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'JPEG', MARGIN_L, 12, 22, 22);
    } catch {
      // Fallback if image fails
      drawLogoMonogram(doc, MARGIN_L, 12, 22);
    }
  } else {
    drawLogoMonogram(doc, MARGIN_L, 12, 22);
  }

  // Shop name + tagline
  doc.setFont('helvetica', 'bold').setFontSize(22).setTextColor(...BRAND);
  doc.text(_SHOP.name, MARGIN_L + 26, 20);
  doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...MUTED);
  doc.text(_SHOP.tagline, MARGIN_L + 26, 25);

  // Right side: contact details
  const right = PAGE_W - MARGIN_R;
  doc.setFontSize(8).setTextColor(...MUTED);
  doc.text(_SHOP.address.join(' '), right, 14, { align: 'right' });
  const contactLine = [`Ph: ${_SHOP.phone}`, _SHOP.mobile].filter(Boolean).join('  |  ');
  doc.text(contactLine, right, 18, { align: 'right' });
  if (_SHOP.email) doc.text(_SHOP.email, right, 22, { align: 'right' });
  doc.setFont('helvetica', 'bold');
  doc.text(`GSTIN: ${_SHOP.gstin}`, right, 26, { align: 'right' });

  // Hairline divider below header
  doc.setDrawColor(...BORDER).setLineWidth(0.2);
  doc.line(MARGIN_L, 44, PAGE_W - MARGIN_R, 44);
}

/** Small gradient-square fallback if image fails to load */
function drawLogoMonogram(doc: jsPDF, x: number, y: number, size: number) {
  // Red→blue square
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
  // QUOTATION centered title
  doc.setFont('helvetica', 'bold').setFontSize(13).setTextColor(...BRAND);
  doc.text('QUOTATION', PAGE_W / 2, 51, { align: 'center' });
  doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...MUTED);
  doc.text(
    `#${h.quote_number ?? 'DRAFT'}  ·  ${fmtDate(h.created_at)}`,
    PAGE_W / 2, 55, { align: 'center' },
  );

  // BILLED TO block (left side)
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

  // VALID UNTIL on right side (if present)
  if (h.valid_until) {
    doc.setFont('helvetica', 'normal').setFontSize(7).setTextColor(...MUTED);
    doc.text('VALID UNTIL', PAGE_W - MARGIN_R, custY, { align: 'right' });
    doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(...BRAND);
    doc.text(fmtDate(h.valid_until), PAGE_W - MARGIN_R, custY + 5, { align: 'right' });
  }

  // GST mode note (small, italic)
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
    r.hsn_code || _SHOP.hsn_default,
    String(r.quantity),
    fmtINR(r.unit_price),
    fmtINR(r.amount),
  ]);

  autoTable(doc, {
    startY,
    head: [['#', 'Slot', 'Description', 'HSN', 'Qty', 'Rate', 'Amount']],
    body,
    theme: 'plain',
    margin: { left: MARGIN_L, right: MARGIN_R },
    styles: {
      fontSize: 9,
      cellPadding: 2.2,
      textColor: BRAND,
    },
    headStyles: {
      fillColor: [245, 247, 251],
      textColor: MUTED,
      fontStyle: 'bold',
      fontSize: 7.5,
      cellPadding: 2.5,
      halign: 'left',
    },
    bodyStyles: {
      lineWidth: { bottom: 0.15 },
      lineColor: HAIRLINE,
    },
    columnStyles: {
      0: { cellWidth: 8,  halign: 'center', textColor: MUTED, fontSize: 8 },
      1: { cellWidth: 24, fontStyle: 'bold' },
      2: { cellWidth: 'auto' },
      3: { cellWidth: 14, halign: 'center', fontSize: 8, textColor: MUTED },
      4: { cellWidth: 12, halign: 'center' },
      5: { cellWidth: 22, halign: 'right' },
      6: { cellWidth: 26, halign: 'right', fontStyle: 'bold' },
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

  // Thin divider above grand total
  doc.setDrawColor(...BORDER).setLineWidth(0.4);
  doc.line(totalsX, y - 2, PAGE_W - MARGIN_R, y - 2);
  y += 1;

  // GRAND TOTAL — bigger, blue
  drawTotalRow('GRAND TOTAL', 'Rs. ' + fmtINR(totals.grand), true, true);

  // Amount in words (left side)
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
//  TERMS + SIGNATURE
// ============================================================
function drawTermsAndSignature(doc: jsPDF, startY: number) {
  const y = Math.max(startY, 200);

  // T&C on left
  doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...BRAND);
  doc.text('TERMS & CONDITIONS', MARGIN_L, y);

  doc.setFont('helvetica', 'normal').setFontSize(7.2).setTextColor(60, 60, 60);
  let ty = y + 4;
  _SHOP.terms.forEach((t, i) => {
    const lines = doc.splitTextToSize(`${i + 1}.  ${t}`, CONTENT_W * 0.6);
    doc.text(lines, MARGIN_L, ty);
    ty += lines.length * 3.3;
  });

  // Signature block on right
  const sigX = PAGE_W - MARGIN_R - 55;
  const sigY = y + 8;
  doc.setFont('helvetica', 'italic').setFontSize(8).setTextColor(...MUTED);
  doc.text(_SHOP.authorised_for, sigX + 27.5, sigY, { align: 'center' });
  doc.setDrawColor(180, 180, 180).setLineWidth(0.3);
  doc.line(sigX, sigY + 18, sigX + 55, sigY + 18);
  doc.setFont('helvetica', 'bold').setFontSize(8.5).setTextColor(...BRAND);
  doc.text('Authorised Signatory', sigX + 27.5, sigY + 22, { align: 'center' });
}

// ============================================================
//  FOOTER (bank info + brand strip)
// ============================================================
function drawFooter(doc: jsPDF) {
  const pageH = doc.internal.pageSize.getHeight();

  // Bank info
  if (_SHOP.bank.name) {
    doc.setFont('helvetica', 'normal').setFontSize(6.5).setTextColor(...MUTED);
    const bankLine = [
      `Bank: ${_SHOP.bank.name}`,
      _SHOP.bank.branch,
      _SHOP.bank.account_no && `A/c: ${_SHOP.bank.account_no}`,
      _SHOP.bank.ifsc && `IFSC: ${_SHOP.bank.ifsc}`,
    ].filter(Boolean).join(' · ');
    doc.text(bankLine, PAGE_W / 2, pageH - 14, { align: 'center' });
  }

  // Hairline above brand strip
  doc.setDrawColor(...BORDER).setLineWidth(0.2);
  doc.line(MARGIN_L, pageH - 10, PAGE_W - MARGIN_R, pageH - 10);

  // Brand strip (tiny, gray)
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
  /** Pre-fetched logo data URL (avoids async fetch in browser) */
  logoDataUrl?: string | null;
}

export async function buildQuotationPDF(
  data: PdfData,
  opts: BuildOptions = {},
): Promise<jsPDF> {
  _SHOP = opts.shop ?? (DEFAULT_SHOP as ShopSettings);
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });

  // Load logo (browser only)
  const logo = opts.logoDataUrl !== undefined
    ? opts.logoDataUrl
    : await fetchLogoAsBase64();

  await drawHeader(doc, logo);
  const afterTitle = drawTitleAndCustomer(doc, data.header);
  const afterTable = drawItemsTable(doc, data.items, afterTitle + 4);
  const afterTotals = drawTotals(doc, data, afterTable + 2);
  drawTermsAndSignature(doc, afterTotals + 4);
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
