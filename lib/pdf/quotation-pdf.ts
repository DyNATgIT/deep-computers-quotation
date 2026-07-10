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
  show_gst_breakdown?: boolean;          // default true; if false, hide Subtotal/CGST/SGST and show only Grand Total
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

  // Two-tone serif wordmark.
  // Split rule: if the firm name contains " & ", split there (e.g. "Deep Computers" + "& Peripherals").
  //             otherwise split on the first space (e.g. "Deep" + "Computers").
  // First part = blue Times Bold. Second part = red Times Bold-Italic.
  // Auto-shrinks font size down from 22pt so the wordmark never overlaps the right-side address block.
  const name = _SHOP.name.trim();
  let word1: string;
  let word2: string;
  const ampIdx = name.indexOf(' & ');
  if (ampIdx > 0) {
    word1 = name.slice(0, ampIdx);
    word2 = name.slice(ampIdx + 1); // keeps the leading space before '&'
  } else {
    const parts = name.split(/\s+/);
    word1 = parts[0] ?? name;
    word2 = parts.slice(1).join(' ');
  }
  const wordmarkY = 22;
  const wordmarkX = MARGIN_L + 26;

  // Available horizontal width for the wordmark:
  // from wordmarkX up to where the right-side address column begins (~75mm wide).
  const RIGHT_COL_MIN_WIDTH = 75;
  const maxWordmarkW = PAGE_W - MARGIN_R - wordmarkX - RIGHT_COL_MIN_WIDTH;

  // Pick the largest font size from 22 → 11 that fits the full "word1 + space + word2".
  let fontSize = 22;
  doc.setFont('times', 'bold').setFontSize(fontSize);
  const measure = () => {
    doc.setFont('times', 'bold').setFontSize(fontSize);
    const w1w = doc.getTextWidth(word1);
    doc.setFont('times', 'bolditalic').setFontSize(fontSize);
    const w2w = word2 ? doc.getTextWidth((word2.startsWith(' ') ? '' : ' ') + word2) : 0;
    return w1w + w2w;
  };
  while (measure() > maxWordmarkW && fontSize > 11) {
    fontSize -= 0.5;
  }

  // Render with the chosen size
  doc.setFont('times', 'bold').setFontSize(fontSize).setTextColor(...ACCENT_BLUE);
  doc.text(word1, wordmarkX, wordmarkY);
  if (word2) {
    const word1Width = doc.getTextWidth(word1);
    doc.setFont('times', 'bolditalic').setFontSize(fontSize).setTextColor(...ACCENT_RED);
    const sep = word2.startsWith(' ') ? '' : ' ';
    doc.text(sep + word2, wordmarkX + word1Width, wordmarkY);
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
  doc.text(_SHOP.customer_label || 'BILLED TO', MARGIN_L, custY);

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
    r.description ? `${r.item_name}
${r.description}` : r.item_name,
    String(r.quantity),
    fmtINR(r.unit_price),
    fmtINR(r.amount),
  ]);

  autoTable(doc, {
    startY,
    head: [['#', 'Slot', 'Description', 'Qty', 'Rate', 'Amount']],
    body,
    theme: 'plain',
    // Reserve 30mm at bottom so autoTable paginates BEFORE running into the
    // footer/totals/QR area. Pagination on subsequent pages picks up from y=20.
    margin: { left: MARGIN_L, right: MARGIN_R, top: 20, bottom: 30 },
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
      1: { cellWidth: 32, fontStyle: 'bold' },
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
  const showBreakdown = header.show_gst_breakdown !== false; // default true (backwards-compat)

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

  if (showBreakdown) {
    if (isInclusive) {
      drawTotalRow('Gross (incl. GST)', fmtINR(totals.subtotal + totals.cgst + totals.sgst), true);
      if (header.discount > 0) drawTotalRow('Discount', '\u2212 ' + fmtINR(header.discount));
      drawTotalRow('Taxable value', fmtINR(totals.subtotal), true);
      drawTotalRow(`CGST (${header.cgst_pct}%) incl.`, fmtINR(totals.cgst));
      drawTotalRow(`SGST (${header.sgst_pct}%) incl.`, fmtINR(totals.sgst));
    } else {
      drawTotalRow('Subtotal', fmtINR(totals.subtotal), true);
      if (header.discount > 0) drawTotalRow('Discount', '\u2212 ' + fmtINR(header.discount));
      drawTotalRow(`CGST (${header.cgst_pct}%)`, fmtINR(totals.cgst));
      drawTotalRow(`SGST (${header.sgst_pct}%)`, fmtINR(totals.sgst));
    }
  } else if (header.discount > 0) {
    // Even when GST is hidden, show discount if applied — customer needs to see why total differs
    drawTotalRow('Discount', '\u2212 ' + fmtINR(header.discount));
  }

  if (showBreakdown || header.discount > 0) {
    doc.setDrawColor(...BORDER).setLineWidth(0.4);
    doc.line(totalsX, y - 2, PAGE_W - MARGIN_R, y - 2);
    y += 1;
  }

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
//  BOTTOM BLOCK: Terms (left) + QR (right, matched height) + compact Signature
// ============================================================
function drawBottomBlock(
  doc: jsPDF,
  startY: number,
  upiStaticQr: string | null,
) {
  let y = startY;
  const hasQr = !!upiStaticQr;

  // ----- Layout: Terms left ~65%, QR card right ~35% -----
  const qrColW = hasQr ? 50 : 0;
  const gap = hasQr ? 6 : 0;
  const termsW = CONTENT_W - qrColW - gap;

  // ----- Terms (left) -----
  doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...BRAND);
  doc.text('TERMS & CONDITIONS', MARGIN_L, y);
  doc.setFont('helvetica', 'normal').setFontSize(7).setTextColor(60, 60, 60);
  let ty = y + 4;
  _SHOP.terms.forEach((t, i) => {
    const lines = doc.splitTextToSize(`${i + 1}.  ${t}`, termsW - 4);
    doc.text(lines, MARGIN_L, ty);
    ty += lines.length * 3.2;
  });

  // ----- QR card (right) -----
  if (hasQr) {
    const qrX = MARGIN_L + termsW + gap;
    const qrCardY = y - 2;
    // Match height to terms block (min 48mm)
    const qrCardH = Math.max(ty - y + 4, 48);

    doc.setFillColor(250, 252, 254);
    doc.rect(qrX, qrCardY, qrColW, qrCardH, 'F');
    doc.setDrawColor(...BORDER).setLineWidth(0.3);
    doc.rect(qrX, qrCardY, qrColW, qrCardH, 'S');
    doc.setFillColor(...ACCENT_BLUE);
    doc.rect(qrX, qrCardY, qrColW, 0.8, 'F');

    const cx = qrX + qrColW / 2;
    doc.setFont('helvetica', 'bold').setFontSize(7).setTextColor(...ACCENT_BLUE);
    doc.setCharSpace(0.5);
    doc.text('SCAN TO PAY', cx, qrCardY + 5, { align: 'center' });
    doc.setCharSpace(0);

    const qrSz = 30;
    doc.addImage(upiStaticQr!, 'PNG', cx - qrSz / 2, qrCardY + 8, qrSz, qrSz);

    if (_SHOP.upi_id) {
      doc.setFont('helvetica', 'normal').setFontSize(6).setTextColor(...MUTED);
      doc.text('UPI', cx, qrCardY + 8 + qrSz + 3, { align: 'center' });
      doc.setFont('helvetica', 'bold').setFontSize(7.5).setTextColor(...BRAND);
      doc.text(_SHOP.upi_id, cx, qrCardY + 8 + qrSz + 6.5, { align: 'center' });
    }
  }

  // ----- Compact signature (bottom right, after both columns) -----
  const blockBottom = hasQr
    ? Math.max(ty, y - 2 + Math.max(ty - y + 4, 48))
    : ty;
  const sigY = blockBottom + 10;
  const sigLineLen = 60;
  const sigLineX = PAGE_W - MARGIN_R - sigLineLen;
  const sigCx = sigLineX + sigLineLen / 2;

  doc.setFont('helvetica', 'italic').setFontSize(7.5).setTextColor(...MUTED);
  doc.text(_SHOP.authorised_for, sigCx, sigY - 1.5, { align: 'center' });
  doc.setDrawColor(180, 180, 180).setLineWidth(0.3);
  doc.line(sigLineX, sigY, PAGE_W - MARGIN_R, sigY);
  doc.setFont('helvetica', 'bold').setFontSize(7.5).setTextColor(...BRAND);
  doc.text('Authorised Signatory', sigCx, sigY + 3.5, { align: 'center' });
}

// ============================================================
//  FOOTER (bank info + brand strip)
// ============================================================
function drawFooter(doc: jsPDF) {
  const pageH = doc.internal.pageSize.getHeight();

  // ===== Bank details card (grid layout) =====
  if (_SHOP.bank.name) {
    const cardY = pageH - 22;
    const cardH = 13;
    // Card background — soft blue
    doc.setFillColor(239, 246, 255);
    doc.rect(MARGIN_L, cardY, CONTENT_W, cardH, 'F');
    // Accent left edge
    doc.setFillColor(...ACCENT_BLUE);
    doc.rect(MARGIN_L, cardY, 1.2, cardH, 'F');

    // Title
    doc.setFont('helvetica', 'bold').setFontSize(7).setTextColor(...ACCENT_BLUE);
    doc.setCharSpace(0.5);
    doc.text('BANK DETAILS', MARGIN_L + 4, cardY + 4);
    doc.setCharSpace(0);

    // Build columns dynamically (skip empty fields). Each gets its own slot.
    const cols: Array<{ label: string; value: string; flex: number }> = [];
    if (_SHOP.bank.name)         cols.push({ label: 'BANK',         value: _SHOP.bank.name,         flex: 1.1 });
    if (_SHOP.bank.branch)       cols.push({ label: 'BRANCH',       value: _SHOP.bank.branch,       flex: 1.4 });
    if (_SHOP.bank.account_name) cols.push({ label: 'A/C NAME',     value: _SHOP.bank.account_name, flex: 1.2 });
    if (_SHOP.bank.account_no)   cols.push({ label: 'A/C NO',       value: _SHOP.bank.account_no,   flex: 1.4 });
    if (_SHOP.bank.ifsc)         cols.push({ label: 'IFSC',         value: _SHOP.bank.ifsc,         flex: 1.0 });

    if (cols.length > 0) {
      // After "BANK DETAILS" title there is some space; distribute cols across remaining width.
      const titleEndX = MARGIN_L + 30;
      const gridX = titleEndX;
      const gridW = CONTENT_W - (titleEndX - MARGIN_L) - 2;

      // ----- Content-aware width allocation -----
      // Measure each value's natural width at the target font (8pt) and proportion the columns to actual need.
      // Combine with a 'flex' floor so short columns don't collapse to nothing.
      doc.setFont('helvetica', 'bold').setFontSize(8);
      const measured = cols.map((c) => ({
        ...c,
        naturalW: doc.getTextWidth(c.value) + 6, // +6 padding for label start + breathing room
      }));
      const MIN_COL_W = 18; // mm; below this a column gets cramped
      const totalNatural = measured.reduce((s, c) => s + Math.max(c.naturalW, MIN_COL_W * c.flex), 0);

      let cx = gridX;
      measured.forEach((c, i) => {
        // Each column gets its natural share of the available grid
        const proportional = (Math.max(c.naturalW, MIN_COL_W * c.flex) / totalNatural) * gridW;
        const colW = proportional;

        // Label
        doc.setFont('helvetica', 'bold').setFontSize(5.5).setTextColor(...MUTED);
        doc.setCharSpace(0.4);
        doc.text(c.label, cx, cardY + 4);
        doc.setCharSpace(0);

        // Value — shrink font aggressively to fit, with truncation as last resort
        let valueFont = 8;
        doc.setFont('helvetica', 'bold').setTextColor(...BRAND);
        doc.setFontSize(valueFont);
        const maxValueW = colW - 2;
        while (doc.getTextWidth(c.value) > maxValueW && valueFont > 5) {
          valueFont -= 0.5;
          doc.setFontSize(valueFont);
        }
        // If still too wide even at 5pt, truncate with ellipsis (prevents overlap into next column)
        let displayValue = c.value;
        if (doc.getTextWidth(displayValue) > maxValueW) {
          while (displayValue.length > 3 && doc.getTextWidth(displayValue + '…') > maxValueW) {
            displayValue = displayValue.slice(0, -1);
          }
          displayValue = displayValue + '…';
        }
        doc.text(displayValue, cx, cardY + 9);

        // Vertical separator
        if (i < cols.length - 1) {
          doc.setDrawColor(210, 220, 235).setLineWidth(0.2);
          doc.line(cx + colW - 1, cardY + 2.5, cx + colW - 1, cardY + cardH - 2.5);
        }
        cx += colW;
      });
    }
  }

  // ===== Brand footer strip (very bottom) =====
  doc.setFont('helvetica', 'normal').setFontSize(6).setTextColor(150, 150, 150);
  doc.text(_SHOP.brand_footer.join('   ·   '), PAGE_W / 2, pageH - 5, { align: 'center' });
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

  // Build static UPI QR (any-amount). One QR is cleaner than two.
  const showQr = _SHOP.upi_show_on_pdf !== false && !!_SHOP.upi_id;
  const upiStaticQr = showQr
    ? await generateUpiQrDataUrl({
        upiId: _SHOP.upi_id,
        payeeName: _SHOP.upi_payee_name || _SHOP.name,
        // no amount = open QR (customer types amount in their UPI app)
      }, 300)
    : null;

  await drawHeader(doc, logo);
  const afterTitle = drawTitleAndCustomer(doc, data.header);
  const afterTable = drawItemsTable(doc, data.items, afterTitle + 4);
  let afterTotals = drawTotals(doc, data, afterTable + 2);

  // ----- Reserve room for bottom block + bank strip. If too close to footer,
  //       add a new page so the closing matter never overlaps anything. -----
  const RESERVED_FOR_BOTTOM = 75; // mm needed for terms + QR + sig + bank + brand strip
  const pageH = doc.internal.pageSize.getHeight();
  if (afterTotals + RESERVED_FOR_BOTTOM > pageH) {
    doc.addPage();
    afterTotals = 20; // top margin on new page
  }

  drawBottomBlock(doc, afterTotals + 4, upiStaticQr);
  drawFooter(doc);

  return doc;
}

/**
 * Build the PDF and return it as a { blob, filename } tuple for use with
 * navigator.share() or manual clipboard handling. Does NOT trigger a download.
 */
export async function buildQuotationPDFBlob(
  data: PdfData, filename?: string, shop?: ShopSettings,
): Promise<{ blob: Blob; filename: string }> {
  const doc = await buildQuotationPDF(data, { shop });
  const safeName = (data.header.customer_name || 'quotation')
    .replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 40);
  const fname = filename ?? `${data.header.quote_number ?? 'DRAFT'}_${safeName}.pdf`;
  return { blob: doc.output('blob'), filename: fname };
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
