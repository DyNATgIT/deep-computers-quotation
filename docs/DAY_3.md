# Day 3 — Editable Quotation Builder

## ✅ What you have after Day 3

1. **Full Quotation Builder** at `/quotation`
2. **Customer details** section (name, address, phone, GST, internal notes)
3. **AI Assistant** panel — one click fills the 14 standard slots from `/api/suggest`
4. **Searchable inventory dropdowns** per row — type "i5" to find all CPUs in stock
5. **Manual price overrides** — every rate is editable
6. **🔒 Lock row** — locked rows are protected from AI re-runs
7. **Add / remove / reset rows** — flexibility for non-standard configurations
8. **Live totals**: subtotal → discount → CGST + SGST → grand total
9. **"Amount in words"** in Indian format (Lakhs/Crores)
10. **Save Draft** or **Save & Mark Sent** — both write to Supabase
11. **Auto-generated quote numbers** — DC-YYYY-NNNN, resets per year
12. **Quotation history** at `/quotation/history` — search + filter
13. **Edit existing** at `/quotation/[id]` — full round-trip
14. **Schema** with proper RLS, cascade deletes, and indexes

## 🧪 The "Lock row" workflow

This is the killer feature. Scenario:

1. Customer wants a gaming PC. You click **AI Suggest** — fills all 14 slots
2. You agree with most picks, but want a specific Corsair RAM the AI didn't pick
3. Manually swap the RAM via the searchable dropdown
4. Click the 🔒 icon on that row → it turns amber
5. Click **AI Suggest** again with a different budget/profile
6. Every row updates EXCEPT your locked RAM row ✅

The locked-row logic is enforced in `runAI()`:
```ts
const idx = next.findIndex((r) => r.slot === sg.slot && !r.locked);
if (idx === -1) continue;  // skip — row is locked or no matching slot
```

## 🧾 Quote number generation

Format: `DC-YYYY-NNNN`. Generated server-side by the `next_quote_number()`
SQL function — atomically increments the per-year counter, so no race conditions
even if two salespeople save at the same instant.

## 🔢 Indian number-to-words

The `numberToWordsIN()` utility handles:
- Up to crores (1 Cr = 10 million)
- Paise (decimals)
- Negative amounts
- Zero

Tested with values like 45000 → "Forty Five Thousand Only", 12500000 → "One Crore Twenty Five Lakh Only".

## 💾 Data model

```
quotations (header)
├── id
├── quote_number (DC-2026-0001)
├── customer_* (name, address, phone, gst)
├── status (draft / sent / accepted / rejected / expired)
├── subtotal, cgst_amount, sgst_amount, grand_total
├── created_by (auth.users.id)
└── created_at

quotation_items (lines, cascade delete)
├── id
├── quotation_id  →  quotations.id
├── slot, position
├── inventory_id  →  inventory.id  (nullable on inventory delete)
├── item_name (snapshot)
├── quantity, unit_price, amount
├── locked (boolean)
└── ai_reason (text)
```

The `item_name` is **snapshotted** — even if you delete the inventory item later, old quotations still display correctly.

## 🐛 Troubleshooting

### "Customer name is required"
Empty customer_name. Fill it in the top section.

### "Add at least one line item before saving"
All rows are empty. Either use AI Suggest or pick at least one item manually.

### "Could not generate quote number"
The `next_quote_number()` RPC isn't installed. Re-run `supabase/schema_day3.sql`.

### AI suggestion replaces my manual picks
You forgot to lock them with the 🔒 button. Lock rows you want to preserve before clicking AI Suggest again.

### Saved quotation has 0 amount
Check that `quantity > 0` and `unit_price > 0` for each row. Empty rows are stripped at save time.

## 📦 What's next (Day 4)

The PDF generator. It will:
- Render this quotation as a PDF matching your Deep Computers letterhead
- Include all your branding, GST number, terms & conditions
- Use the "Amount in words" line
- Show CGST / SGST split correctly
- Add brand logos footer (Intel, Samsung, HP, etc.)
- Add a "Download PDF" button next to "Save"
