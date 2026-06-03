/**
 * Generates 3 sample PDFs showcasing different visual styles.
 *  - sample-modern-clean.pdf
 *  - sample-bold-branded.pdf
 *  - sample-minimal-premium.pdf
 *
 * Run from project root:  node scripts/generate-pdf-samples.mjs
 */

import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

// ---- Load logo as base64 ---------------------------------
const logoBytes = readFileSync(join(ROOT, 'public', 'dc-logo.jpg'));
const logoBase64 = 'data:image/jpeg;base64,' + logoBytes.toString('base64');

// ---- Sample data ------------------------------------------
const SAMPLE = {
  header: {
    quote_number: 'DC-2026-0042',
    customer_name: 'Rajesh Kumar Sharma',
    customer_address: 'Plot 45, MP Nagar Zone-II, Bhopal',
    customer_phone: '+91 98765 43210',
    customer_gst: '23ABCDE1234F1ZZ',
    status: 'sent',
    cgst_pct: 9, sgst_pct: 9, discount: 0,
    gst_mode: 'exclusive',
    valid_until: null,
    created_at: new Date().toISOString(),
  },
  items: [
    { slot: 'PROCESSOR',   item_name: 'Intel Core i5-14400F',          hsn_code: '8471', quantity: 1, unit_price: 16500,  amount: 16500 },
    { slot: 'MOTHERBOARD', item_name: 'Gigabyte H610M H DDR4',         hsn_code: '8471', quantity: 1, unit_price: 8800,   amount: 8800 },
    { slot: 'RAM',         item_name: 'Corsair Vengeance 16GB DDR4',   hsn_code: '8473', quantity: 1, unit_price: 3500,   amount: 3500 },
    { slot: 'SSD',         item_name: 'Samsung 980 NVMe 500GB',        hsn_code: '8523', quantity: 1, unit_price: 4200,   amount: 4200 },
    { slot: 'GRAPHIC CARD',item_name: 'Zotac GTX 1650 4GB',            hsn_code: '8473', quantity: 1, unit_price: 12000,  amount: 12000 },
    { slot: 'CABINET',     item_name: 'Ant Esports ICE-130AG',         hsn_code: '8473', quantity: 1, unit_price: 2200,   amount: 2200 },
    { slot: 'SMPS',        item_name: 'Cooler Master MWE 550W',        hsn_code: '8504', quantity: 1, unit_price: 3800,   amount: 3800 },
    { slot: 'MONITOR',     item_name: 'LG 22MK430H 22" Full HD',       hsn_code: '8528', quantity: 1, unit_price: 7500,   amount: 7500 },
    { slot: 'KEYBOARD',    item_name: 'HP K500F Gaming Keyboard',      hsn_code: '8471', quantity: 1, unit_price: 1200,   amount: 1200 },
    { slot: 'MOUSE',       item_name: 'Logitech G102 Lightsync',       hsn_code: '8471', quantity: 1, unit_price: 1400,   amount: 1400 },
  ],
  totals: {
    subtotal: 61100,
    cgst: 5499,
    sgst: 5499,
    grand: 72098,
  },
};

const SHOP = {
  name: 'DEEP COMPUTERS',
  tagline: 'Sales · Service · Networking · AMC',
  address: ['163, Rama Complex, Near Axis Bank,', 'Hoshangabad Road, Bhopal (MP) - 462026'],
  phone: '0755-4275365',
  mobile: '+91-98XXXXXXXX',
  email: 'deepcomputers@example.com',
  gstin: '23AAFPW3448R1ZZ',
  bank: { name: 'Axis Bank', branch: 'Hoshangabad Road, Bhopal', account_no: 'XXXXXXXXXXX', ifsc: 'UTIB0000XXX' },
  authorised_for: 'for DEEP COMPUTERS',
  brand_footer: ['INTEL', 'AMD', 'NVIDIA', 'SAMSUNG', 'HP', 'DELL', 'LENOVO', 'ASUS', 'GIGABYTE', 'CORSAIR', 'LOGITECH', 'EPSON'],
  terms: [
    'Prices quoted are valid for 7 days from the date of this quotation.',
    'Payment: 100% advance / on delivery (please confirm before order).',
    "Warranty: As per manufacturer's standard policy.",
    'Goods once sold will not be taken back / exchanged.',
    'Delivery: Subject to stock availability at the time of order.',
    'Subject to BHOPAL jurisdiction only.',
  ],
};

const numberToWordsIN = (n) => {
  const ONES = ['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
  const TENS = ['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
  const two = (x) => x < 20 ? ONES[x] : TENS[Math.floor(x/10)] + (x%10 ? ' ' + ONES[x%10] : '');
  const three = (x) => { if (x === 0) return ''; const h = Math.floor(x/100), r = x%100; const p = []; if (h) p.push(ONES[h] + ' Hundred'); if (r) p.push(two(r)); return p.join(' '); };
  if (n === 0) return 'Zero Only';
  const r = Math.floor(n);
  const cr = Math.floor(r/10000000), lk = Math.floor((r%10000000)/100000), th = Math.floor((r%100000)/1000), hd = r%1000;
  const p = [];
  if (cr) p.push(two(cr) + ' Crore');
  if (lk) p.push(two(lk) + ' Lakh');
  if (th) p.push(two(th) + ' Thousand');
  if (hd) p.push(three(hd));
  return p.join(' ') + ' Only';
};

const fmtINR = (n) => n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtDate = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

const MARGIN_L = 12;
const MARGIN_R = 12;
const PAGE_W = 210;
const CONTENT_W = PAGE_W - MARGIN_L - MARGIN_R;

// ====================================================================
// STYLE 1 — MODERN & CLEAN
// Subtle gradient header band, generous spacing, clean typography
// ====================================================================
function buildModernClean(data) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const BRAND = [15, 23, 42];        // slate-900
  const ACCENT_BLUE = [30, 136, 229];
  const ACCENT_RED = [229, 57, 53];
  const MUTED = [100, 116, 139];
  const BORDER = [226, 232, 240];

  // --- Subtle gradient header (red→blue using two filled rects) ---
  const headerH = 32;
  // Simulate gradient by drawing many vertical strips
  const strips = 80;
  for (let i = 0; i < strips; i++) {
    const t = i / (strips - 1);
    // blend ACCENT_RED → 7E57C2 → ACCENT_BLUE
    let r, g, b;
    if (t < 0.5) {
      const tt = t * 2;
      r = Math.round(229 + (126-229)*tt);
      g = Math.round(57 + (87-57)*tt);
      b = Math.round(53 + (194-53)*tt);
    } else {
      const tt = (t - 0.5) * 2;
      r = Math.round(126 + (30-126)*tt);
      g = Math.round(87 + (136-87)*tt);
      b = Math.round(194 + (229-194)*tt);
    }
    doc.setFillColor(r, g, b);
    doc.rect(MARGIN_L + (CONTENT_W/strips)*i, 8, CONTENT_W/strips + 0.3, 1.2, 'F');
  }

  // Logo
  doc.addImage(logoBase64, 'JPEG', MARGIN_L, 12, 22, 22);

  // Shop name
  doc.setFont('helvetica', 'bold').setFontSize(22).setTextColor(...BRAND);
  doc.text(SHOP.name, MARGIN_L + 26, 20);
  doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...MUTED);
  doc.text(SHOP.tagline, MARGIN_L + 26, 25);

  // Right header info
  const right = PAGE_W - MARGIN_R;
  doc.setFontSize(8).setTextColor(...MUTED);
  doc.text(SHOP.address.join(' '), right, 14, { align: 'right' });
  doc.text(`Ph: ${SHOP.phone}  |  ${SHOP.mobile}`, right, 18, { align: 'right' });
  doc.text(`${SHOP.email}`, right, 22, { align: 'right' });
  doc.setFont('helvetica', 'bold');
  doc.text(`GSTIN: ${SHOP.gstin}`, right, 26, { align: 'right' });

  // Bottom thin line under header
  doc.setDrawColor(...BORDER).setLineWidth(0.2);
  doc.line(MARGIN_L, 44, PAGE_W - MARGIN_R, 44);

  // ---- QUOTATION title centered ----
  doc.setFont('helvetica', 'bold').setFontSize(13).setTextColor(...BRAND);
  doc.text('QUOTATION', PAGE_W / 2, 51, { align: 'center' });
  doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...MUTED);
  doc.text(`#${data.header.quote_number}  ·  ${fmtDate(data.header.created_at)}`, PAGE_W / 2, 55, { align: 'center' });

  // ---- Customer block — two columns, no card border ----
  const custY = 62;
  doc.setFont('helvetica', 'normal').setFontSize(7).setTextColor(...MUTED);
  doc.text('BILLED TO', MARGIN_L, custY);
  doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(...BRAND);
  doc.text(data.header.customer_name, MARGIN_L, custY + 5);
  doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(60,60,60);
  doc.text(data.header.customer_address, MARGIN_L, custY + 10);
  doc.text(`Phone: ${data.header.customer_phone}`, MARGIN_L, custY + 14);
  if (data.header.customer_gst) doc.text(`GSTIN: ${data.header.customer_gst}`, MARGIN_L, custY + 18);

  // Items table
  const tableBody = data.items.map((r, i) => [
    String(i + 1), r.slot, r.item_name, r.hsn_code, r.quantity, fmtINR(r.unit_price), fmtINR(r.amount),
  ]);
  autoTable(doc, {
    startY: 88,
    head: [['#', 'Slot', 'Description', 'HSN', 'Qty', 'Rate', 'Amount']],
    body: tableBody,
    theme: 'plain',
    margin: { left: MARGIN_L, right: MARGIN_R },
    styles: { fontSize: 9, cellPadding: 2.2, textColor: BRAND, lineColor: BORDER, lineWidth: 0.1 },
    headStyles: {
      fillColor: [245, 247, 251],
      textColor: MUTED,
      fontStyle: 'bold',
      fontSize: 7.5,
      cellPadding: 2.5,
      halign: 'left',
      lineWidth: { bottom: 0.4 },
      lineColor: BORDER,
    },
    bodyStyles: { lineWidth: { bottom: 0.15 }, lineColor: [240, 243, 247] },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center', textColor: MUTED },
      1: { cellWidth: 24, fontStyle: 'bold' },
      2: { cellWidth: 'auto' },
      3: { cellWidth: 14, halign: 'center', fontSize: 8, textColor: MUTED },
      4: { cellWidth: 12, halign: 'center' },
      5: { cellWidth: 22, halign: 'right' },
      6: { cellWidth: 26, halign: 'right', fontStyle: 'bold' },
    },
  });

  let y = doc.lastAutoTable.finalY + 4;

  // ---- Totals — clean right-aligned, no card ----
  const totals = data.totals;
  const totalsX = PAGE_W - MARGIN_R - 70;
  const rowH = 5;

  const drawTotalRow = (label, value, bold = false, big = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(big ? 11 : 8.5);
    doc.setTextColor(...(big ? ACCENT_BLUE : (bold ? BRAND : MUTED)));
    doc.text(label, totalsX, y);
    doc.setTextColor(...(big ? ACCENT_BLUE : BRAND));
    doc.text(value, PAGE_W - MARGIN_R, y, { align: 'right' });
    y += rowH;
  };

  drawTotalRow('Subtotal', fmtINR(totals.subtotal));
  drawTotalRow(`CGST (${data.header.cgst_pct}%)`, fmtINR(totals.cgst));
  drawTotalRow(`SGST (${data.header.sgst_pct}%)`, fmtINR(totals.sgst));
  // Thin divider
  doc.setDrawColor(...BORDER).setLineWidth(0.4);
  doc.line(totalsX, y - 2, PAGE_W - MARGIN_R, y - 2);
  y += 1;
  drawTotalRow('GRAND TOTAL', 'Rs. ' + fmtINR(totals.grand), true, true);

  // Amount in words
  y += 6;
  doc.setFont('helvetica', 'normal').setFontSize(7).setTextColor(...MUTED);
  doc.text('AMOUNT IN WORDS', MARGIN_L, y);
  doc.setFont('helvetica', 'italic').setFontSize(9.5).setTextColor(...BRAND);
  const wordsLines = doc.splitTextToSize('Rupees ' + numberToWordsIN(totals.grand), CONTENT_W - 80);
  doc.text(wordsLines, MARGIN_L, y + 5);

  // ---- T&C block ----
  y = Math.max(y + 18, 200);
  doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...BRAND);
  doc.text('TERMS & CONDITIONS', MARGIN_L, y);
  doc.setFont('helvetica', 'normal').setFontSize(7.2).setTextColor(60,60,60);
  let ty = y + 4;
  SHOP.terms.forEach((t, i) => {
    const lines = doc.splitTextToSize(`${i + 1}.  ${t}`, CONTENT_W * 0.6);
    doc.text(lines, MARGIN_L, ty);
    ty += lines.length * 3.3;
  });

  // ---- Signature block — right aligned ----
  const sigX = PAGE_W - MARGIN_R - 55;
  const sigY = y + 8;
  doc.setFont('helvetica', 'italic').setFontSize(8).setTextColor(...MUTED);
  doc.text(SHOP.authorised_for, sigX + 27.5, sigY, { align: 'center' });
  doc.setDrawColor(180, 180, 180).setLineWidth(0.3);
  doc.line(sigX, sigY + 18, sigX + 55, sigY + 18);
  doc.setFont('helvetica', 'bold').setFontSize(8.5).setTextColor(...BRAND);
  doc.text('Authorised Signatory', sigX + 27.5, sigY + 22, { align: 'center' });

  // ---- Bank info — small bottom strip ----
  const pageH = doc.internal.pageSize.getHeight();
  doc.setFont('helvetica', 'normal').setFontSize(6.5).setTextColor(...MUTED);
  doc.text(
    `Bank: ${SHOP.bank.name} · ${SHOP.bank.branch} · A/c: ${SHOP.bank.account_no} · IFSC: ${SHOP.bank.ifsc}`,
    PAGE_W / 2, pageH - 14, { align: 'center' },
  );

  // ---- Subtle brand strip ----
  doc.setDrawColor(...BORDER).setLineWidth(0.2);
  doc.line(MARGIN_L, pageH - 10, PAGE_W - MARGIN_R, pageH - 10);
  doc.setFont('helvetica', 'normal').setFontSize(6).setTextColor(150, 150, 150);
  doc.text(SHOP.brand_footer.join('   ·   '), PAGE_W / 2, pageH - 6, { align: 'center' });

  return doc;
}

// ====================================================================
// STYLE 2 — BOLD & BRANDED
// Full-color header, colored totals card, gradient accents
// ====================================================================
function buildBoldBranded(data) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const BRAND = [15, 23, 42];
  const RED = [229, 57, 53];
  const PURPLE = [126, 87, 194];
  const BLUE = [30, 136, 229];
  const MUTED = [100, 116, 139];
  const LIGHT = [248, 250, 252];

  // --- Bold gradient header band (taller) ---
  const strips = 200;
  for (let i = 0; i < strips; i++) {
    const t = i / (strips - 1);
    let r, g, b;
    if (t < 0.5) {
      const tt = t * 2;
      r = Math.round(229 + (126-229)*tt);
      g = Math.round(57 + (87-57)*tt);
      b = Math.round(53 + (194-53)*tt);
    } else {
      const tt = (t - 0.5) * 2;
      r = Math.round(126 + (30-126)*tt);
      g = Math.round(87 + (136-87)*tt);
      b = Math.round(194 + (229-194)*tt);
    }
    doc.setFillColor(r, g, b);
    doc.rect(0 + (PAGE_W/strips)*i, 0, PAGE_W/strips + 0.3, 38, 'F');
  }

  // Logo on white plate
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(MARGIN_L, 8, 26, 26, 3, 3, 'F');
  doc.addImage(logoBase64, 'JPEG', MARGIN_L + 2, 10, 22, 22);

  // Shop name in white
  doc.setFont('helvetica', 'bold').setFontSize(24).setTextColor(255, 255, 255);
  doc.text(SHOP.name, MARGIN_L + 30, 19);
  doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(255, 255, 255);
  doc.text(SHOP.tagline, MARGIN_L + 30, 24);

  // Right info
  const right = PAGE_W - MARGIN_R;
  doc.setFontSize(7.5).setTextColor(245, 245, 250);
  doc.text(SHOP.address.join(' '), right, 12, { align: 'right' });
  doc.text(`Ph: ${SHOP.phone}  |  ${SHOP.mobile}`, right, 16, { align: 'right' });
  doc.text(`${SHOP.email}`, right, 20, { align: 'right' });
  doc.setFont('helvetica', 'bold').setFontSize(8);
  doc.text(`GSTIN: ${SHOP.gstin}`, right, 25, { align: 'right' });

  // QUOTATION badge bottom of header
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(MARGIN_L, 30, 60, 7, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...BRAND);
  doc.text(`QUOTATION  ·  ${data.header.quote_number}`, MARGIN_L + 3, 35);

  // Date pill on right
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(PAGE_W - MARGIN_R - 50, 30, 50, 7, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...BRAND);
  doc.text(`Date: ${fmtDate(data.header.created_at)}`, PAGE_W - MARGIN_R - 3, 35, { align: 'right' });

  // ---- Customer block — bold card ----
  const custY = 44;
  doc.setFillColor(...LIGHT);
  doc.roundedRect(MARGIN_L, custY, CONTENT_W, 22, 2, 2, 'F');
  doc.setFont('helvetica', 'bold').setFontSize(7).setTextColor(...PURPLE);
  doc.text('BILLED TO', MARGIN_L + 3, custY + 5);
  doc.setFont('helvetica', 'bold').setFontSize(12).setTextColor(...BRAND);
  doc.text(data.header.customer_name, MARGIN_L + 3, custY + 11);
  doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(60, 60, 60);
  doc.text(`${data.header.customer_address}  ·  ${data.header.customer_phone}`, MARGIN_L + 3, custY + 16);
  if (data.header.customer_gst) doc.text(`GSTIN: ${data.header.customer_gst}`, MARGIN_L + 3, custY + 20);

  // Items table with brand colors
  const tableBody = data.items.map((r, i) => [
    String(i + 1), r.slot, r.item_name, r.hsn_code, r.quantity, fmtINR(r.unit_price), fmtINR(r.amount),
  ]);
  autoTable(doc, {
    startY: 70,
    head: [['#', 'Slot', 'Description', 'HSN', 'Qty', 'Rate', 'Amount']],
    body: tableBody,
    theme: 'grid',
    margin: { left: MARGIN_L, right: MARGIN_R },
    styles: { fontSize: 8.5, cellPadding: 2, textColor: BRAND, lineColor: [220, 225, 235], lineWidth: 0.15 },
    headStyles: {
      fillColor: BRAND, textColor: [255,255,255],
      fontStyle: 'bold', fontSize: 8.5, halign: 'center',
    },
    alternateRowStyles: { fillColor: [250, 251, 254] },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 24, fontStyle: 'bold', textColor: PURPLE },
      2: { cellWidth: 'auto' },
      3: { cellWidth: 14, halign: 'center', fontSize: 7.5, textColor: MUTED },
      4: { cellWidth: 12, halign: 'center' },
      5: { cellWidth: 22, halign: 'right' },
      6: { cellWidth: 26, halign: 'right', fontStyle: 'bold' },
    },
  });

  let y = doc.lastAutoTable.finalY + 4;

  // ---- Totals — colored card with gradient banner for grand total ----
  const totals = data.totals;
  const cardW = 80;
  const cardX = PAGE_W - MARGIN_R - cardW;
  const rows = [
    ['Subtotal', fmtINR(totals.subtotal), false],
    [`CGST (${data.header.cgst_pct}%)`, fmtINR(totals.cgst), false],
    [`SGST (${data.header.sgst_pct}%)`, fmtINR(totals.sgst), false],
  ];

  // Light bg
  doc.setFillColor(...LIGHT);
  doc.roundedRect(cardX, y, cardW, rows.length * 5 + 4, 2, 2, 'F');

  let ry = y + 5;
  rows.forEach(([label, val]) => {
    doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...MUTED);
    doc.text(label, cardX + 3, ry);
    doc.setTextColor(...BRAND);
    doc.text(val, cardX + cardW - 3, ry, { align: 'right' });
    ry += 5;
  });

  // Gradient grand total banner
  y = ry + 1;
  for (let i = 0; i < strips; i++) {
    const t = i / (strips - 1);
    let r, g, b;
    if (t < 0.5) {
      const tt = t * 2;
      r = Math.round(229 + (126-229)*tt);
      g = Math.round(57 + (87-57)*tt);
      b = Math.round(53 + (194-53)*tt);
    } else {
      const tt = (t - 0.5) * 2;
      r = Math.round(126 + (30-126)*tt);
      g = Math.round(87 + (136-87)*tt);
      b = Math.round(194 + (229-194)*tt);
    }
    doc.setFillColor(r, g, b);
    doc.rect(cardX + (cardW/strips)*i, y, cardW/strips + 0.3, 8, 'F');
  }
  doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(255, 255, 255);
  doc.text('GRAND TOTAL', cardX + 3, y + 5);
  doc.setFontSize(11);
  doc.text('Rs. ' + fmtINR(totals.grand), cardX + cardW - 3, y + 5, { align: 'right' });

  // ---- Amount in words on left ----
  doc.setFont('helvetica', 'bold').setFontSize(7).setTextColor(...PURPLE);
  doc.text('AMOUNT IN WORDS', MARGIN_L, doc.lastAutoTable.finalY + 8);
  doc.setFont('helvetica', 'italic').setFontSize(9.5).setTextColor(...BRAND);
  const wordsLines = doc.splitTextToSize('Rupees ' + numberToWordsIN(totals.grand), cardX - MARGIN_L - 4);
  doc.text(wordsLines, MARGIN_L, doc.lastAutoTable.finalY + 13);

  y += 18;

  // ---- T&C ----
  y = Math.max(y, 205);
  doc.setFillColor(...LIGHT);
  doc.roundedRect(MARGIN_L, y, CONTENT_W * 0.62, 38, 2, 2, 'F');
  doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...PURPLE);
  doc.text('TERMS & CONDITIONS', MARGIN_L + 3, y + 5);
  doc.setFont('helvetica', 'normal').setFontSize(6.8).setTextColor(60, 60, 60);
  let ty = y + 9;
  SHOP.terms.forEach((t, i) => {
    const lines = doc.splitTextToSize(`${i + 1}.  ${t}`, CONTENT_W * 0.6 - 6);
    doc.text(lines, MARGIN_L + 3, ty);
    ty += lines.length * 3.1;
  });

  // Signature card
  const sigX = MARGIN_L + CONTENT_W * 0.65;
  const sigW = CONTENT_W * 0.35;
  doc.setFillColor(...LIGHT);
  doc.roundedRect(sigX, y, sigW, 38, 2, 2, 'F');
  doc.setFont('helvetica', 'bold').setFontSize(7).setTextColor(...PURPLE);
  doc.text('GST No.', sigX + 3, y + 5);
  doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...BRAND);
  doc.text(SHOP.gstin, sigX + 3, y + 9);

  doc.setFont('helvetica', 'italic').setFontSize(7.5).setTextColor(...MUTED);
  doc.text(SHOP.authorised_for, sigX + sigW/2, y + 22, { align: 'center' });
  doc.setDrawColor(...BRAND).setLineWidth(0.3);
  doc.line(sigX + 4, y + 30, sigX + sigW - 4, y + 30);
  doc.setFont('helvetica', 'bold').setFontSize(8.5).setTextColor(...BRAND);
  doc.text('Authorised Signatory', sigX + sigW/2, y + 34, { align: 'center' });

  // ---- Bank strip ----
  const pageH = doc.internal.pageSize.getHeight();
  doc.setFont('helvetica', 'normal').setFontSize(6.5).setTextColor(255, 255, 255);
  doc.setFillColor(...BRAND);
  doc.rect(0, pageH - 16, PAGE_W, 16, 'F');
  doc.text(
    `Bank: ${SHOP.bank.name} · ${SHOP.bank.branch} · A/c: ${SHOP.bank.account_no} · IFSC: ${SHOP.bank.ifsc}`,
    PAGE_W / 2, pageH - 11, { align: 'center' },
  );
  doc.setFontSize(6).setTextColor(180, 200, 230);
  doc.text(SHOP.brand_footer.join('  ·  '), PAGE_W / 2, pageH - 5, { align: 'center' });

  return doc;
}

// ====================================================================
// STYLE 3 — MINIMAL PREMIUM
// Apple/Stripe style: lots of white space, hairlines, tiny accents
// ====================================================================
function buildMinimalPremium(data) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const INK = [10, 10, 20];
  const MUTED = [120, 130, 145];
  const FAINT = [180, 188, 200];
  const HAIRLINE = [232, 235, 240];
  const RED = [229, 57, 53];
  const BLUE = [30, 136, 229];

  // ---- Minimal header — logo + name on one line ----
  doc.addImage(logoBase64, 'JPEG', MARGIN_L, 14, 18, 18);
  doc.setFont('helvetica', 'bold').setFontSize(15).setTextColor(...INK);
  doc.text(SHOP.name, MARGIN_L + 22, 22);
  doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...MUTED);
  doc.text(SHOP.tagline, MARGIN_L + 22, 27);

  // Right info — minimal
  const right = PAGE_W - MARGIN_R;
  doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...INK);
  doc.text(SHOP.phone, right, 16, { align: 'right' });
  doc.setTextColor(...MUTED);
  doc.text(SHOP.email, right, 20, { align: 'right' });
  doc.text(`GSTIN  ${SHOP.gstin}`, right, 24, { align: 'right' });

  // Hairline divider
  doc.setDrawColor(...HAIRLINE).setLineWidth(0.15);
  doc.line(MARGIN_L, 38, PAGE_W - MARGIN_R, 38);

  // ---- HUGE quotation title (Apple/Stripe style) ----
  doc.setFont('helvetica', 'bold').setFontSize(28).setTextColor(...INK);
  doc.text('Quotation', MARGIN_L, 54);

  // Tiny gradient dot accent next to title
  doc.setFillColor(...RED); doc.circle(MARGIN_L + 49, 50.5, 1.2, 'F');
  doc.setFillColor(...BLUE); doc.circle(MARGIN_L + 52.5, 50.5, 1.2, 'F');

  // Quote # + date — tiny mono-style line
  doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...MUTED);
  doc.text(`${data.header.quote_number}  ·  ${fmtDate(data.header.created_at)}`, MARGIN_L, 60);

  // ---- Customer — minimal, left aligned ----
  doc.setFont('helvetica', 'normal').setFontSize(7).setTextColor(...FAINT);
  doc.text('BILLED TO', MARGIN_L, 72);
  doc.setFont('helvetica', 'bold').setFontSize(12).setTextColor(...INK);
  doc.text(data.header.customer_name, MARGIN_L, 78);
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...MUTED);
  doc.text(data.header.customer_address, MARGIN_L, 83);
  doc.text(`${data.header.customer_phone}${data.header.customer_gst ? '  ·  GSTIN ' + data.header.customer_gst : ''}`, MARGIN_L, 87);

  // ---- Items — borderless table, just hairlines ----
  const tableBody = data.items.map((r, i) => [
    String(i + 1).padStart(2, '0'), r.item_name, r.slot, r.quantity, fmtINR(r.unit_price), fmtINR(r.amount),
  ]);
  autoTable(doc, {
    startY: 100,
    head: [['', 'DESCRIPTION', 'CATEGORY', 'QTY', 'RATE', 'AMOUNT']],
    body: tableBody,
    theme: 'plain',
    margin: { left: MARGIN_L, right: MARGIN_R },
    styles: { fontSize: 9, cellPadding: 2.8, textColor: INK },
    headStyles: {
      textColor: FAINT, fontStyle: 'bold', fontSize: 6.8,
      cellPadding: { top: 0, right: 2.8, bottom: 4, left: 2.8 },
      halign: 'left',
    },
    bodyStyles: { lineWidth: { bottom: 0.1 }, lineColor: HAIRLINE },
    columnStyles: {
      0: { cellWidth: 8, halign: 'left', fontSize: 7.5, textColor: FAINT, fontStyle: 'normal' },
      1: { cellWidth: 'auto', fontStyle: 'bold' },
      2: { cellWidth: 28, fontSize: 8, textColor: MUTED },
      3: { cellWidth: 12, halign: 'center' },
      4: { cellWidth: 24, halign: 'right', textColor: MUTED },
      5: { cellWidth: 28, halign: 'right', fontStyle: 'bold' },
    },
  });

  let y = doc.lastAutoTable.finalY + 8;
  const totals = data.totals;
  const totalsX = PAGE_W - MARGIN_R - 65;

  // Subtle totals — no card, just right-aligned text
  const drawRow = (label, val, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(bold ? 9 : 8.5);
    doc.setTextColor(...(bold ? INK : MUTED));
    doc.text(label, totalsX, y);
    doc.setTextColor(...INK);
    doc.text(val, PAGE_W - MARGIN_R, y, { align: 'right' });
    y += 5.5;
  };
  drawRow('Subtotal', fmtINR(totals.subtotal));
  drawRow(`CGST  ${data.header.cgst_pct}%`, fmtINR(totals.cgst));
  drawRow(`SGST  ${data.header.sgst_pct}%`, fmtINR(totals.sgst));

  doc.setDrawColor(...HAIRLINE).setLineWidth(0.2);
  doc.line(totalsX, y - 2, PAGE_W - MARGIN_R, y - 2);
  y += 2;

  // Grand total — bigger, no color
  doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...FAINT);
  doc.text('TOTAL', totalsX, y);
  doc.setFontSize(15).setTextColor(...INK);
  doc.text('Rs. ' + fmtINR(totals.grand), PAGE_W - MARGIN_R, y + 1, { align: 'right' });

  // Tiny gradient bar accent under the total
  for (let i = 0; i < 60; i++) {
    const t = i / 59;
    let r, g, b;
    if (t < 0.5) { const tt = t * 2; r = Math.round(229 + (126-229)*tt); g = Math.round(57 + (87-57)*tt); b = Math.round(53 + (194-53)*tt); }
    else { const tt = (t - 0.5) * 2; r = Math.round(126 + (30-126)*tt); g = Math.round(87 + (136-87)*tt); b = Math.round(194 + (229-194)*tt); }
    doc.setFillColor(r, g, b);
    doc.rect(PAGE_W - MARGIN_R - 40 + (40/60)*i, y + 3, 40/60 + 0.3, 0.8, 'F');
  }

  // Amount in words — italic, subtle
  y += 14;
  doc.setFont('helvetica', 'normal').setFontSize(6.5).setTextColor(...FAINT);
  doc.text('AMOUNT IN WORDS', MARGIN_L, y);
  doc.setFont('helvetica', 'italic').setFontSize(9.5).setTextColor(...INK);
  const wordsLines = doc.splitTextToSize('Rupees ' + numberToWordsIN(totals.grand), CONTENT_W - 70);
  doc.text(wordsLines, MARGIN_L, y + 5);

  // ---- T&C — single line per item, tiny ----
  y = Math.max(y + 18, 215);
  doc.setFont('helvetica', 'bold').setFontSize(7).setTextColor(...FAINT);
  doc.text('TERMS', MARGIN_L, y);
  doc.setFont('helvetica', 'normal').setFontSize(7).setTextColor(...MUTED);
  let ty = y + 4;
  SHOP.terms.forEach((t, i) => {
    const lines = doc.splitTextToSize(`${i + 1}.  ${t}`, CONTENT_W * 0.6);
    doc.text(lines, MARGIN_L, ty);
    ty += lines.length * 3.1;
  });

  // ---- Signature — minimal right ----
  const sigX = PAGE_W - MARGIN_R - 55;
  doc.setDrawColor(...HAIRLINE).setLineWidth(0.4);
  doc.line(sigX, y + 18, sigX + 55, y + 18);
  doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...MUTED);
  doc.text(SHOP.authorised_for, sigX + 27.5, y + 22, { align: 'center' });
  doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...INK);
  doc.text('Authorised Signatory', sigX + 27.5, y + 26, { align: 'center' });

  // ---- Bottom — just a thin hairline + tiny mono brand line ----
  const pageH = doc.internal.pageSize.getHeight();
  doc.setDrawColor(...HAIRLINE).setLineWidth(0.15);
  doc.line(MARGIN_L, pageH - 14, PAGE_W - MARGIN_R, pageH - 14);
  doc.setFont('helvetica', 'normal').setFontSize(6).setTextColor(...FAINT);
  doc.text(`Bank ${SHOP.bank.name}  ·  A/c ${SHOP.bank.account_no}  ·  IFSC ${SHOP.bank.ifsc}`, MARGIN_L, pageH - 10);
  doc.text(SHOP.brand_footer.join('  ·  '), PAGE_W / 2, pageH - 6, { align: 'center' });

  return doc;
}

// ----------------------------------------------------------
// Generate all 3
// ----------------------------------------------------------
console.log('Generating PDF samples...');

const styles = [
  { name: 'modern-clean', build: buildModernClean },
  { name: 'bold-branded', build: buildBoldBranded },
  { name: 'minimal-premium', build: buildMinimalPremium },
];

for (const { name, build } of styles) {
  const doc = build(SAMPLE);
  const out = join(ROOT, `sample-${name}.pdf`);
  writeFileSync(out, Buffer.from(doc.output('arraybuffer')));
  console.log(`✓ ${out}`);
}

console.log('\nDone! Open the 3 PDFs to compare.');
