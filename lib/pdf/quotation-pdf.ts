/**
 * Pixel-perfect quotation PDF generator.
 *
 * Layout (A4, units = mm):
 *   ┌─────────────────────────────────────────────────────┐
 *   │  [LOGO BOX]   DEEP COMPUTERS              [ QUOTE ] │  ← Header band
 *   │               address / phone / GST                 │
 *   ├─────────────────────────────────────────────────────┤
 *   │  M/s [name]                       Quote # | Date    │  ← Customer block
 *   │  Address                                            │
 *   │  Phone                                              │
 *   ├─────────────────────────────────────────────────────┤
 *   │  S.No | Description       | HSN | Qty | Rate | Amt  │  ← Items table
 *   │  ...                                                │
 *   ├─────────────────────────────────────────────────────┤
 *   │  Amount in words: ...                  Subtotal     │  ← Totals
 *   │                                        CGST/SGST    │
 *   │                                        ──────────   │
 *   │                                        GRAND TOTAL  │
 *   ├─────────────────────────────────────────────────────┤
 *   │  Terms & Conditions          GST No · Bank details  │  ← Footer band
 *   │                                                     │
 *   │                              for DEEP COMPUTERS     │
 *   │                              ─────────────────      │
 *   │                              Authorised Signature   │
 *   ├─────────────────────────────────────────────────────┤
 *   │  INTEL · AMD · NVIDIA · ... (brand strip)           │
 *   └─────────────────────────────────────────────────────┘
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

// ---------- Module-level current shop (set per build) ----------
let _SHOP: ShopSettings = DEFAULT_SHOP as ShopSettings;

// ---------- Colours ----------
const COL = {
  brand: [15, 23, 42] as [number, number, number],          // slate-900
  accent: [37, 99, 235] as [number, number, number],        // blue-600
  border: [203, 213, 225] as [number, number, number],      // slate-300
  rowAlt: [248, 250, 252] as [number, number, number],      // slate-50
  muted: [100, 116, 139] as [number, number, number],       // slate-500
};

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

// ============================================================
//  HEADER BAND
// ============================================================
function drawHeader(doc: jsPDF) {
  // Outer header background
  doc.setFillColor(...COL.brand);
  doc.rect(MARGIN_L, 10, CONTENT_W, 22, 'F');

  // Logo box (left) — solid accent square with "DC" monogram
  doc.setFillColor(...COL.accent);
  doc.rect(MARGIN_L + 2, 12, 18, 18, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('DC', MARGIN_L + 11, 23, { align: 'center' });

  // Shop name
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(_SHOP.name, MARGIN_L + 24, 19);

  // Tagline
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(200, 200, 200);
  doc.text(_SHOP.tagline, MARGIN_L + 24, 24);

  // Address / phone / GST on right side of header band
  doc.setFontSize(7.5);
  doc.setTextColor(220, 220, 220);
  const right = PAGE_W - MARGIN_R - 2;
  doc.text(_SHOP.address.join(' '), right, 15, { align: 'right' });
  doc.text(`Ph: ${_SHOP.phone}  |  ${_SHOP.mobile}`, right, 19, { align: 'right' });
  doc.text(`Email: ${_SHOP.email}`, right, 23, { align: 'right' });
  doc.text(`GSTIN: ${_SHOP.gstin}`, right, 27, { align: 'right' });

  // "QUOTATION" badge band
  doc.setFillColor(...COL.accent);
  doc.rect(MARGIN_L, 32, CONTENT_W, 7, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('QUOTATION', PAGE_W / 2, 37, { align: 'center' });
}

// ============================================================
//  CUSTOMER BLOCK
// ============================================================
function drawCustomerBlock(doc: jsPDF, h: PdfHeader): number {
  const top = 42;
  const boxHeight = 26;

  doc.setDrawColor(...COL.border);
  doc.setLineWidth(0.2);
  doc.rect(MARGIN_L, top, CONTENT_W, boxHeight);

  // Vertical divider (left 65% = customer, right 35% = meta)
  const divX = MARGIN_L + CONTENT_W * 0.65;
  doc.line(divX, top, divX, top + boxHeight);

  // ----- Customer side -----
  doc.setTextColor(...COL.muted);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text('CUSTOMER (M/s)', MARGIN_L + 2, top + 4);

  doc.setTextColor(...COL.brand);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(h.customer_name || '—', MARGIN_L + 2, top + 10);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  if (h.customer_address) {
    const addrLines = doc.splitTextToSize(h.customer_address, divX - MARGIN_L - 4);
    doc.text(addrLines, MARGIN_L + 2, top + 14);
  }
  if (h.customer_phone) {
    doc.text(`Phone: ${h.customer_phone}`, MARGIN_L + 2, top + 22);
  }
  if (h.customer_gst) {
    doc.text(`GSTIN: ${h.customer_gst}`, MARGIN_L + 2, top + 26 - 1);
  }

  // ----- Meta side -----
  const mx = divX + 2;
  doc.setTextColor(...COL.muted);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);

  doc.text('QUOTATION #', mx, top + 4);
  doc.setTextColor(...COL.brand);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(h.quote_number ?? 'DRAFT', mx, top + 9);

  doc.setTextColor(...COL.muted);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text('DATE', mx, top + 14);
  doc.setTextColor(...COL.brand);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(fmtDate(h.created_at), mx, top + 19);

  if (h.valid_until) {
    doc.setTextColor(...COL.muted);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.text('VALID UNTIL', mx, top + 23);
    doc.setTextColor(...COL.brand);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(fmtDate(h.valid_until), mx, top + 27 - 1);
  }

  return top + boxHeight + 4;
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
    head: [['#', 'Slot', 'Description of Product', 'HSN', 'Qty', 'Rate (₹)', 'Amount (₹)']],
    body,
    theme: 'grid',
    margin: { left: MARGIN_L, right: MARGIN_R },
    styles: {
      fontSize: 8.5,
      cellPadding: 1.8,
      lineColor: COL.border,
      lineWidth: 0.15,
      textColor: COL.brand,
    },
    headStyles: {
      fillColor: COL.brand,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'center',
    },
    alternateRowStyles: { fillColor: COL.rowAlt },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },                  // #
      1: { cellWidth: 22, fontStyle: 'bold' },                // Slot
      2: { cellWidth: 'auto' },                                // Description
      3: { cellWidth: 16, halign: 'center' },                  // HSN
      4: { cellWidth: 12, halign: 'center' },                  // Qty
      5: { cellWidth: 22, halign: 'right' },                   // Rate
      6: { cellWidth: 26, halign: 'right', fontStyle: 'bold' },// Amount
    },
    didDrawPage: () => {
      // re-draw header on continuation pages? Skip for now (most quotes fit one page).
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (doc as any).lastAutoTable.finalY + 2;
}

// ============================================================
//  TOTALS BLOCK
// ============================================================
function drawTotals(doc: jsPDF, data: PdfData, startY: number): number {
  const { totals, header } = data;
  const isInclusive = header.gst_mode === 'inclusive';

  // Right-aligned totals card
  const cardW = 80;
  const cardX = PAGE_W - MARGIN_R - cardW;
  const rowH = 5.5;
  const padY = 2;

  const rows: Array<[string, string, boolean?]> = [];
  if (isInclusive) {
    rows.push(['Gross (incl. GST)', fmtINR(totals.subtotal + totals.cgst + totals.sgst)]);
    if (header.discount > 0) rows.push(['Discount', '− ' + fmtINR(header.discount)]);
    rows.push(['Taxable value', fmtINR(totals.subtotal)]);
    rows.push([`CGST (${header.cgst_pct}%) incl.`, fmtINR(totals.cgst)]);
    rows.push([`SGST (${header.sgst_pct}%) incl.`, fmtINR(totals.sgst)]);
  } else {
    rows.push(['Subtotal', fmtINR(totals.subtotal)]);
    if (header.discount > 0) rows.push(['Discount', '− ' + fmtINR(header.discount)]);
    rows.push([`CGST (${header.cgst_pct}%)`, fmtINR(totals.cgst)]);
    rows.push([`SGST (${header.sgst_pct}%)`, fmtINR(totals.sgst)]);
  }
  rows.push(['GRAND TOTAL', '₹ ' + fmtINR(totals.grand), true]);

  const cardH = rows.length * rowH + padY * 2;

  // Card border
  doc.setDrawColor(...COL.brand);
  doc.setLineWidth(0.3);
  doc.rect(cardX, startY, cardW, cardH);

  // Rows
  rows.forEach((r, i) => {
    const y = startY + padY + (i + 1) * rowH - 1.5;
    const isGrand = !!r[2];

    if (isGrand) {
      doc.setFillColor(...COL.brand);
      doc.rect(cardX, y - rowH + 1.5, cardW, rowH, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
    } else {
      doc.setTextColor(...COL.brand);
      doc.setFont('helvetica', i === rows.length - 2 ? 'bold' : 'normal');
      doc.setFontSize(8.5);
    }
    doc.text(r[0], cardX + 2, y);
    doc.text(r[1], cardX + cardW - 2, y, { align: 'right' });
  });

  // Amount in words (left side, aligned with totals card)
  doc.setTextColor(...COL.muted);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text('AMOUNT IN WORDS', MARGIN_L, startY + 3);

  doc.setTextColor(...COL.brand);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  const wordsLines = doc.splitTextToSize(
    'Rs. ' + numberToWordsIN(totals.grand),
    cardX - MARGIN_L - 4,
  );
  doc.text(wordsLines, MARGIN_L, startY + 8);

  return startY + cardH + 4;
}

// ============================================================
//  FOOTER (T&C + signature + brand strip)
// ============================================================
function drawFooter(doc: jsPDF, startY: number) {
  const pageH = doc.internal.pageSize.getHeight();
  const brandStripH = 8;
  const signBlockH = 22;

  // ----- Terms & Conditions box (left side) -----
  const tcBoxW = CONTENT_W * 0.62;
  const tcBoxX = MARGIN_L;
  const tcBoxY = startY;
  const tcBoxH = pageH - tcBoxY - brandStripH - 4;

  doc.setDrawColor(...COL.border);
  doc.setLineWidth(0.15);
  doc.rect(tcBoxX, tcBoxY, tcBoxW, tcBoxH);

  doc.setTextColor(...COL.muted);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('TERMS & CONDITIONS', tcBoxX + 2, tcBoxY + 4);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...COL.brand);
  let ty = tcBoxY + 8;
  _SHOP.terms.forEach((t, i) => {
    const lines = doc.splitTextToSize(`${i + 1}. ${t}`, tcBoxW - 4);
    doc.text(lines, tcBoxX + 2, ty);
    ty += lines.length * 3.2;
  });

  // ----- Bank details (under T&Cs if space) -----
  if (ty + 14 < tcBoxY + tcBoxH) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('BANK DETAILS', tcBoxX + 2, ty + 3);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.text(
      `${_SHOP.bank.name}, ${_SHOP.bank.branch}  |  A/c: ${_SHOP.bank.account_no}  |  IFSC: ${_SHOP.bank.ifsc}`,
      tcBoxX + 2,
      ty + 7,
    );
  }

  // ----- Signature block (right side) -----
  const sigX = MARGIN_L + tcBoxW + 3;
  const sigW = CONTENT_W - tcBoxW - 3;
  const sigY = startY;

  doc.setDrawColor(...COL.border);
  doc.rect(sigX, sigY, sigW, tcBoxH);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...COL.muted);
  doc.text('GST No.', sigX + 2, sigY + 4);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COL.brand);
  doc.text(_SHOP.gstin, sigX + 2, sigY + 8);

  // Signature line at bottom of the right box
  const lineY = sigY + tcBoxH - signBlockH + 6;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.5);
  doc.setTextColor(...COL.muted);
  doc.text(_SHOP.authorised_for, sigX + sigW / 2, lineY, { align: 'center' });

  doc.setDrawColor(...COL.brand);
  doc.setLineWidth(0.3);
  const lineGap = 12;
  doc.line(sigX + 4, lineY + lineGap, sigX + sigW - 4, lineY + lineGap);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COL.brand);
  doc.text('Authorised Signatory', sigX + sigW / 2, lineY + lineGap + 4, { align: 'center' });

  // ----- Brand strip at very bottom -----
  const stripY = pageH - brandStripH - 2;
  doc.setFillColor(...COL.brand);
  doc.rect(MARGIN_L, stripY, CONTENT_W, brandStripH, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(220, 220, 220);
  const brands = _SHOP.brand_footer.join('   ·   ');
  doc.text(brands, PAGE_W / 2, stripY + brandStripH / 2 + 1, { align: 'center' });
}

// ============================================================
//  PUBLIC API
// ============================================================
export interface BuildOptions {
  /** If true, returns a Blob URL for printing. If false, triggers download. */
  asBlobUrl?: boolean;
  /** Override shop branding (loaded from DB). Falls back to compile-time defaults. */
  shop?: ShopSettings;
}

export function buildQuotationPDF(data: PdfData, opts: BuildOptions = {}): jsPDF {
  _SHOP = opts.shop ?? (DEFAULT_SHOP as ShopSettings);
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });

  drawHeader(doc);
  const afterCust = drawCustomerBlock(doc, data.header);
  const afterTable = drawItemsTable(doc, data.items, afterCust);
  const afterTotals = drawTotals(doc, data, afterTable);
  drawFooter(doc, afterTotals + 2);

  return doc;
}

export function downloadQuotationPDF(data: PdfData, filename?: string, shop?: ShopSettings) {
  const doc = buildQuotationPDF(data, { shop });
  const safeName = (data.header.customer_name || 'quotation')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 40);
  const fname = filename ?? `${data.header.quote_number ?? 'DRAFT'}_${safeName}.pdf`;
  doc.save(fname);
}

export function printQuotationPDF(data: PdfData, shop?: ShopSettings) {
  const doc = buildQuotationPDF(data, { shop });
  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);
  const w = window.open(url, '_blank');
  if (w) {
    w.addEventListener('load', () => {
      setTimeout(() => w.print(), 250);
    });
  }
  // Revoke after a minute to avoid leak
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function previewBlobUrl(data: PdfData, shop?: ShopSettings): string {
  const doc = buildQuotationPDF(data, { shop });
  const blob = doc.output('blob');
  return URL.createObjectURL(blob);
}
