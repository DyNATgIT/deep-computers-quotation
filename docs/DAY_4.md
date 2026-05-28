# Day 4 — Pixel-Perfect PDF Generator

## ✅ What you have after Day 4

1. **`lib/pdf/quotation-pdf.ts`** — the full PDF engine
2. **`lib/pdf/shop-config.ts`** — single source of truth for your branding
3. **3 new actions** in the QuotationBuilder:
   - **Preview** — opens an in-app modal with a live PDF preview
   - **Download PDF** — saves with auto-named filename (`DC-2026-0001_CustomerName.pdf`)
   - **Print** — opens system print dialog
4. **History page** also gets one-click Download / Print per row
5. **Indian formatting** everywhere (`Rs.` prefix, Lakhs/Crores in words)

## 🎨 Layout

The PDF is built with hand-positioned blocks (not just AutoTable) so it
matches a professional letterhead:

```
┌─── HEADER BAND (dark) ────────────────────────────────────┐
│  [DC]  DEEP COMPUTERS         address | phone | GST       │
│        Sales · Service · …                                │
├─── QUOTATION badge (accent) ──────────────────────────────┤
├─── CUSTOMER block ────────────┬─── META block ────────────┤
│  M/s name                     │  Quote #                  │
│  address                      │  Date                     │
│  phone, GST                   │  Valid until              │
├─── ITEMS TABLE ───────────────────────────────────────────┤
│  #  Slot  Description  HSN  Qty  Rate  Amount             │
├─── TOTALS ────────────────────────────────────────────────┤
│  Amount in words …            │   Subtotal                │
│                               │   CGST / SGST             │
│                               │   GRAND TOTAL (dark)      │
├─── FOOTER ────────────────────┬───────────────────────────┤
│  Terms & Conditions           │   GST No                  │
│  Bank details                 │                           │
│                               │   for DEEP COMPUTERS      │
│                               │   ─────────────────       │
│                               │   Authorised Signatory    │
├─── BRAND STRIP (dark) ────────────────────────────────────┤
│   INTEL · AMD · NVIDIA · SAMSUNG · HP · DELL · …          │
└───────────────────────────────────────────────────────────┘
```

## ⚙️ How to rebrand

Edit `lib/pdf/shop-config.ts`:
- `name` — shop name in big bold text
- `tagline` — line below the name
- `address` — array of lines (rendered as one wrapped line in header)
- `phone`, `mobile`, `email`, `gstin` — top-right header info
- `bank` — bottom-left bank details
- `brand_footer` — comma-joined into the bottom strip
- `terms` — array of T&C bullet points (auto-numbered)

No code changes needed. Restart `npm run dev` after editing.

## 📐 Customization tips

### Want a real logo image instead of "DC" monogram?
1. Convert your logo to a small PNG (≤ 200×200 px, ideally transparent)
2. Convert it to base64: https://www.base64-image.de/
3. In `quotation-pdf.ts` → `drawHeader()`, replace the monogram block with:
   ```ts
   doc.addImage('data:image/png;base64,iVBORw0...', 'PNG', MARGIN_L + 2, 12, 18, 18);
   ```

### Want different colours?
Edit the `COL` constant at the top of `quotation-pdf.ts`:
- `COL.brand` — dark navy band colour (default `[15, 23, 42]` = slate-900)
- `COL.accent` — quote badge + logo box (default `[37, 99, 235]` = blue-600)

### Want CGST/SGST → IGST (inter-state customers)?
Currently CGST + SGST are split 50/50 from the configured total (default 9+9). For IGST, set CGST_pct=0 and SGST_pct=18, OR add an IGST_pct field to the schema (small change).

## 🧪 Testing checklist

- [ ] PDF opens cleanly in Adobe Reader / browser viewer
- [ ] Customer name with very long text doesn't overflow
- [ ] Quotation with 14 items fits one page
- [ ] Quotation with 20+ items wraps to page 2
- [ ] Grand total of ₹1,25,000 shows "One Lakh Twenty Five Thousand Only"
- [ ] Discount > 0 shows the discount line
- [ ] GSTIN displayed in header AND in footer
- [ ] Brand strip readable at bottom
- [ ] Print dialog opens via the Print button
- [ ] History page download produces same PDF as builder download

## 🐛 Common issues

### "addImage" / autoTable not a function
`npm install` didn't pick up the new deps. Run:
```bash
npm install jspdf jspdf-autotable
```

### Numbers show as "₹" garbled
The Helvetica font in jsPDF doesn't support the ₹ glyph in all viewers.
We use `Rs.` in the "Amount in Words" line for max compatibility. If you
want ₹ to render reliably, you'd need to embed a custom Unicode font
(adds ~80 KB to the bundle — happy to do this in Day 5 if needed).

### Print opens but doesn't auto-trigger print dialog
Browser popup blocker. Allow popups for localhost.

### PDF looks blurry on screen
That's just the in-app iframe preview. Download the PDF and open it in
Adobe Reader / Chrome PDF viewer for the true output.

## 📦 What's next (Day 5)

The last day:
- **Auth polish** — invite-only signup, user management page for admin
- **Stock decrement** — "Convert quotation → sale" button reduces inventory
- **Settings page** — edit shop config from the UI (instead of editing code)
- **Deploy to Vercel** — production-ready deployment guide
- **Backup strategy** — automated Supabase backups
