// Standalone script to generate a sample PDF for visual inspection
// Run with:  node scripts/sample-pdf.mjs
// Output:    sample-quotation.pdf in the project root.
import { writeFileSync } from 'node:fs';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';

// Use tsx/esbuild-loader so we can import .ts files directly.
// Fallback: compile manually first. For simplicity here we just import the .js builds.

// Minimal inline version of buildQuotationPDF for sample purposes
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

const doc = new jsPDF({ unit: 'mm', format: 'a4' });
doc.setFont('helvetica', 'bold').setFontSize(18);
doc.text('DEEP COMPUTERS — sample (use the in-app preview for the real layout)', 10, 20);
autoTable(doc, {
  startY: 30,
  head: [['#', 'Item', 'Qty', 'Rate', 'Amount']],
  body: [
    ['1', 'Intel Core i5 12400', '1', '15000', '15000'],
    ['2', 'Gigabyte H610 DDR4', '1', '8500', '8500'],
    ['3', 'Corsair 16GB DDR4', '1', '3500', '3500'],
  ],
});
writeFileSync('sample-quotation.pdf', Buffer.from(doc.output('arraybuffer')));
console.log('Wrote sample-quotation.pdf');
