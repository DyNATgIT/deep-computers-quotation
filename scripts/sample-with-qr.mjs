/**
 * Generates a sample PDF showcasing the new UPI QR layout.
 * Run: node scripts/sample-with-qr.mjs
 */
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import QRCode from 'qrcode';
import { writeFileSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

// Load logo
const logoBytes = readFileSync(join(ROOT, 'public', 'dc-logo.jpg'));
const logoBase64 = 'data:image/jpeg;base64,' + logoBytes.toString('base64');

const SHOP = {
  name: 'DEEP COMPUTERS',
  tagline: 'Sales · Service · Networking · AMC',
  address: ['163, Rama Complex, Near Axis Bank,', 'Hoshangabad Road, Bhopal (MP) - 462026'],
  phone: '0755-4275365', mobile: '+91-98XXXXXXXX', email: 'deepcomputers@example.com',
  gstin: '23AAFPW3448R1ZZ', hsn_default: '8471',
  bank: { name: 'Axis Bank', branch: 'Hoshangabad Road, Bhopal', account_no: 'XXXXXXXXXXX', ifsc: 'UTIB0000XXX' },
  authorised_for: 'for DEEP COMPUTERS',
  brand_footer: ['INTEL', 'AMD', 'NVIDIA', 'SAMSUNG', 'HP', 'DELL', 'LENOVO', 'ASUS', 'GIGABYTE', 'CORSAIR'],
  terms: [
    'Prices quoted are valid for 7 days from the date of this quotation.',
    'Payment: 100% advance / on delivery.',
    'Warranty: As per manufacturer\'s standard policy.',
    'Goods once sold will not be taken back / exchanged.',
    'Subject to BHOPAL jurisdiction only.',
  ],
  upi_id: 'Q424157405@ybl',
  upi_payee_name: 'DEEP COMPUTERS',
};

const DATA = {
  header: {
    quote_number: 'DC-2026-0042',
    customer_name: 'Rajesh Kumar Sharma',
    customer_address: 'Plot 45, MP Nagar Zone-II, Bhopal',
    customer_phone: '+91 98765 43210',
    customer_gst: '23ABCDE1234F1ZZ',
    cgst_pct: 9, sgst_pct: 9, discount: 0,
    created_at: new Date().toISOString(),
  },
  items: [
    { slot: 'PROCESSOR', item_name: 'Intel Core i5-14400F', hsn_code: '8471', quantity: 1, unit_price: 16500, amount: 16500 },
    { slot: 'MOTHERBOARD', item_name: 'Gigabyte H610M H DDR4', hsn_code: '8471', quantity: 1, unit_price: 8800, amount: 8800 },
    { slot: 'RAM', item_name: 'Corsair Vengeance 16GB DDR4', hsn_code: '8473', quantity: 1, unit_price: 3500, amount: 3500 },
    { slot: 'SSD', item_name: 'Samsung 980 NVMe 500GB', hsn_code: '8523', quantity: 1, unit_price: 4200, amount: 4200 },
    { slot: 'GRAPHIC CARD', item_name: 'Zotac GTX 1650 4GB', hsn_code: '8473', quantity: 1, unit_price: 12000, amount: 12000 },
    { slot: 'CABINET', item_name: 'Ant Esports ICE-130AG', hsn_code: '8473', quantity: 1, unit_price: 2200, amount: 2200 },
    { slot: 'SMPS', item_name: 'Cooler Master MWE 550W', hsn_code: '8504', quantity: 1, unit_price: 3800, amount: 3800 },
    { slot: 'MONITOR', item_name: 'LG 22MK430H 22" Full HD', hsn_code: '8528', quantity: 1, unit_price: 7500, amount: 7500 },
  ],
  totals: { subtotal: 58500, cgst: 5265, sgst: 5265, grand: 69030 },
};

const BRAND = [15, 23, 42], ACCENT_BLUE = [30, 136, 229], ACCENT_RED = [229, 57, 53], PURPLE = [126, 87, 194];
const MUTED = [100, 116, 139], BORDER = [226, 232, 240], HAIRLINE = [240, 243, 247];
const MARGIN_L = 12, MARGIN_R = 12, PAGE_W = 210, CONTENT_W = PAGE_W - MARGIN_L - MARGIN_R;

const fmtINR = (n) => n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtDate = (iso) => new Date(iso ?? Date.now()).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

const numberToWordsIN = (n) => {
  const ONES = ['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
  const TENS = ['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
  const two = (x) => x < 20 ? ONES[x] : TENS[Math.floor(x/10)] + (x%10 ? ' ' + ONES[x%10] : '');
  const three = (x) => { if (x === 0) return ''; const h = Math.floor(x/100), r = x%100; const p = []; if (h) p.push(ONES[h] + ' Hundred'); if (r) p.push(two(r)); return p.join(' '); };
  const r = Math.floor(n);
  const cr = Math.floor(r/10000000), lk = Math.floor((r%10000000)/100000), th = Math.floor((r%100000)/1000), hd = r%1000;
  const p = [];
  if (cr) p.push(two(cr) + ' Crore');
  if (lk) p.push(two(lk) + ' Lakh');
  if (th) p.push(two(th) + ' Thousand');
  if (hd) p.push(three(hd));
  return p.join(' ') + ' Only';
};

function drawGradientStrip(doc, x, y, w, h, strips = 80) {
  for (let i = 0; i < strips; i++) {
    const t = i / (strips - 1);
    let r, g, b;
    if (t < 0.5) { const tt = t*2; r = Math.round(229 + (126-229)*tt); g = Math.round(57 + (87-57)*tt); b = Math.round(53 + (194-53)*tt); }
    else { const tt = (t-0.5)*2; r = Math.round(126 + (30-126)*tt); g = Math.round(87 + (136-87)*tt); b = Math.round(194 + (229-194)*tt); }
    doc.setFillColor(r, g, b);
    doc.rect(x + (w/strips)*i, y, w/strips + 0.3, h, 'F');
  }
}

function buildUpiUri({ upiId, payeeName, amount, note }) {
  const params = [`pa=${encodeURIComponent(upiId)}`];
  if (payeeName) params.push(`pn=${encodeURIComponent(payeeName)}`);
  if (amount) { params.push(`am=${amount.toFixed(2)}`); params.push(`cu=INR`); }
  if (note) params.push(`tn=${encodeURIComponent(note)}`);
  return `upi://pay?${params.join('&')}`;
}

async function qrDataUrl(args) {
  return await QRCode.toDataURL(buildUpiUri(args), {
    width: 300, margin: 1, errorCorrectionLevel: 'M',
    color: { dark: '#0F172A', light: '#FFFFFF' },
  });
}

async function main() {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });

  // HEADER
  drawGradientStrip(doc, MARGIN_L, 8, CONTENT_W, 1.2);
  doc.addImage(logoBase64, 'JPEG', MARGIN_L, 12, 22, 22);
  doc.setFont('helvetica', 'bold').setFontSize(22).setTextColor(...BRAND);
  doc.text(SHOP.name, MARGIN_L + 26, 20);
  doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...MUTED);
  doc.text(SHOP.tagline, MARGIN_L + 26, 25);
  const right = PAGE_W - MARGIN_R;
  doc.setFontSize(8).setTextColor(...MUTED);
  doc.text(SHOP.address.join(' '), right, 14, { align: 'right' });
  doc.text(`Ph: ${SHOP.phone}  |  ${SHOP.mobile}`, right, 18, { align: 'right' });
  doc.text(SHOP.email, right, 22, { align: 'right' });
  doc.setFont('helvetica', 'bold');
  doc.text(`GSTIN: ${SHOP.gstin}`, right, 26, { align: 'right' });
  doc.setDrawColor(...BORDER).setLineWidth(0.2);
  doc.line(MARGIN_L, 44, PAGE_W - MARGIN_R, 44);

  // TITLE
  doc.setFont('helvetica', 'bold').setFontSize(13).setTextColor(...BRAND);
  doc.text('QUOTATION', PAGE_W / 2, 51, { align: 'center' });
  doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...MUTED);
  doc.text(`#${DATA.header.quote_number}  ·  ${fmtDate(DATA.header.created_at)}`, PAGE_W / 2, 55, { align: 'center' });

  // BILLED TO
  const custY = 62;
  doc.setFont('helvetica', 'normal').setFontSize(7).setTextColor(...MUTED);
  doc.text('BILLED TO', MARGIN_L, custY);
  doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(...BRAND);
  doc.text(DATA.header.customer_name, MARGIN_L, custY + 5);
  doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(60, 60, 60);
  doc.text(DATA.header.customer_address, MARGIN_L, custY + 10);
  doc.text(`Phone: ${DATA.header.customer_phone}`, MARGIN_L, custY + 14);
  doc.text(`GSTIN: ${DATA.header.customer_gst}`, MARGIN_L, custY + 18);
  doc.setFont('helvetica', 'italic').setFontSize(6.5).setTextColor(...MUTED);
  doc.text('GST will be added on top of prices below', MARGIN_L, custY + 25);

  // ITEMS
  autoTable(doc, {
    startY: 92,
    head: [['#', 'Slot', 'Description', 'HSN', 'Qty', 'Rate', 'Amount']],
    body: DATA.items.map((r, i) => [String(i+1), r.slot, r.item_name, r.hsn_code, r.quantity, fmtINR(r.unit_price), fmtINR(r.amount)]),
    theme: 'plain',
    margin: { left: MARGIN_L, right: MARGIN_R },
    styles: { fontSize: 9, cellPadding: 2.2, textColor: BRAND },
    headStyles: { fillColor: [245,247,251], textColor: MUTED, fontStyle: 'bold', fontSize: 7.5, cellPadding: 2.5, halign: 'left' },
    bodyStyles: { lineWidth: { bottom: 0.15 }, lineColor: HAIRLINE },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center', textColor: MUTED, fontSize: 8 },
      1: { cellWidth: 24, fontStyle: 'bold' },
      2: { cellWidth: 'auto' },
      3: { cellWidth: 14, halign: 'center', fontSize: 8, textColor: MUTED },
      4: { cellWidth: 12, halign: 'center' },
      5: { cellWidth: 22, halign: 'right' },
      6: { cellWidth: 26, halign: 'right', fontStyle: 'bold' },
    },
  });

  let y = doc.lastAutoTable.finalY + 4;
  const totalsX = PAGE_W - MARGIN_R - 70;
  const drawTotalRow = (label, val, bold = false, big = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(big ? 11 : 8.5);
    doc.setTextColor(...(big ? ACCENT_BLUE : (bold ? BRAND : MUTED)));
    doc.text(label, totalsX, y);
    doc.setTextColor(...(big ? ACCENT_BLUE : BRAND));
    doc.text(val, PAGE_W - MARGIN_R, y, { align: 'right' });
    y += 5;
  };
  drawTotalRow('Subtotal', fmtINR(DATA.totals.subtotal));
  drawTotalRow(`CGST (${DATA.header.cgst_pct}%)`, fmtINR(DATA.totals.cgst));
  drawTotalRow(`SGST (${DATA.header.sgst_pct}%)`, fmtINR(DATA.totals.sgst));
  doc.setDrawColor(...BORDER).setLineWidth(0.4);
  doc.line(totalsX, y - 2, PAGE_W - MARGIN_R, y - 2);
  y += 1;
  drawTotalRow('GRAND TOTAL', 'Rs. ' + fmtINR(DATA.totals.grand), true, true);
  y += 4;
  doc.setFont('helvetica', 'normal').setFontSize(7).setTextColor(...MUTED);
  doc.text('AMOUNT IN WORDS', MARGIN_L, y);
  doc.setFont('helvetica', 'italic').setFontSize(9.5).setTextColor(...BRAND);
  doc.text('Rupees ' + numberToWordsIN(DATA.totals.grand), MARGIN_L, y + 5);

  // === BOTTOM TRIO ===
  const trioY = Math.max(y + 14, 192);

  // Generate QRs
  const upiAmountQr = await qrDataUrl({ upiId: SHOP.upi_id, payeeName: SHOP.upi_payee_name, amount: DATA.totals.grand, note: `Quote ${DATA.header.quote_number}` });
  const upiStaticQr = await qrDataUrl({ upiId: SHOP.upi_id, payeeName: SHOP.upi_payee_name });

  const termsW = CONTENT_W * 0.40;
  const qrW = CONTENT_W * 0.30;
  const sigW = CONTENT_W - termsW - qrW - 4;

  // LEFT: Terms
  doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...BRAND);
  doc.text('TERMS & CONDITIONS', MARGIN_L, trioY);
  doc.setFont('helvetica', 'normal').setFontSize(7).setTextColor(60, 60, 60);
  let ty = trioY + 4;
  SHOP.terms.forEach((t, i) => {
    const lines = doc.splitTextToSize(`${i+1}.  ${t}`, termsW - 4);
    doc.text(lines, MARGIN_L, ty);
    ty += lines.length * 3.2;
  });

  // CENTER: QRs
  const qrX = MARGIN_L + termsW + 2;
  doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...ACCENT_BLUE);
  doc.text('SCAN TO PAY', qrX + qrW / 2, trioY, { align: 'center' });

  const sz = 22;
  const ax = qrX + qrW / 2 - sz - 1;
  doc.addImage(upiAmountQr, 'PNG', ax, trioY + 3, sz, sz);
  doc.setFont('helvetica', 'bold').setFontSize(6.5).setTextColor(...ACCENT_BLUE);
  doc.text('PAY EXACT AMOUNT', ax + sz / 2, trioY + 3 + sz + 2.5, { align: 'center' });

  const bx = qrX + qrW / 2 + 1;
  doc.addImage(upiStaticQr, 'PNG', bx, trioY + 3, sz, sz);
  doc.setFont('helvetica', 'bold').setFontSize(6.5).setTextColor(...MUTED);
  doc.text('PAY ANY AMOUNT', bx + sz / 2, trioY + 3 + sz + 2.5, { align: 'center' });

  const upiYBottom = trioY + 3 + sz + 6;
  doc.setFont('helvetica', 'normal').setFontSize(6.5).setTextColor(...MUTED);
  doc.text('UPI', qrX + qrW / 2, upiYBottom, { align: 'center' });
  doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...BRAND);
  doc.text(SHOP.upi_id, qrX + qrW / 2, upiYBottom + 3.5, { align: 'center' });
  doc.setFont('helvetica', 'normal').setFontSize(5.5).setTextColor(...MUTED);
  doc.text('PhonePe · GPay · Paytm · BHIM · Amazon Pay', qrX + qrW / 2, upiYBottom + 7, { align: 'center' });

  // RIGHT: Signature
  const sigX = MARGIN_L + termsW + qrW + 4;
  doc.setFont('helvetica', 'normal').setFontSize(7).setTextColor(...MUTED);
  doc.text('GST No.', sigX, trioY);
  doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...BRAND);
  doc.text(SHOP.gstin, sigX, trioY + 4);
  doc.setFont('helvetica', 'italic').setFontSize(8).setTextColor(...MUTED);
  doc.text(SHOP.authorised_for, sigX + sigW / 2, trioY + 28, { align: 'center' });
  doc.setDrawColor(180, 180, 180).setLineWidth(0.3);
  doc.line(sigX + 2, trioY + 42, sigX + sigW - 2, trioY + 42);
  doc.setFont('helvetica', 'bold').setFontSize(8.5).setTextColor(...BRAND);
  doc.text('Authorised Signatory', sigX + sigW / 2, trioY + 46, { align: 'center' });

  // FOOTER
  const pageH = doc.internal.pageSize.getHeight();
  doc.setFont('helvetica', 'normal').setFontSize(6.5).setTextColor(...MUTED);
  doc.text(`Bank: ${SHOP.bank.name} · ${SHOP.bank.branch} · A/c: ${SHOP.bank.account_no} · IFSC: ${SHOP.bank.ifsc}`, PAGE_W / 2, pageH - 14, { align: 'center' });
  doc.setDrawColor(...BORDER).setLineWidth(0.2);
  doc.line(MARGIN_L, pageH - 10, PAGE_W - MARGIN_R, pageH - 10);
  doc.setFont('helvetica', 'normal').setFontSize(6).setTextColor(150, 150, 150);
  doc.text(SHOP.brand_footer.join('   ·   '), PAGE_W / 2, pageH - 6, { align: 'center' });

  const out = join(ROOT, 'sample-with-qr.pdf');
  writeFileSync(out, Buffer.from(doc.output('arraybuffer')));
  console.log('✓ Generated', out);
}

main().catch(e => { console.error(e); process.exit(1); });
