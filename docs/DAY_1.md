# Day 1 — Tally Sync + Inventory + Auth

## ✅ What you have after Day 1

1. **Multi-user auth** (email + password) via Supabase
   - First signup → admin
   - Subsequent signups → salesperson
   - RLS enforced on every table
2. **TallyPrime Excel parser** that handles real-world export quirks
3. **Drag & drop uploader** with preview + per-row editing before commit
4. **Inventory table** — searchable, filterable, with stock value totals
5. **Audit log** — every sync recorded in `sync_log` table
6. **Auto-categorization** — item names → PROCESSOR / RAM / SSD / etc.
7. **Auto-brand detection** — Intel, AMD, Samsung, Corsair, …

## 🧪 How the parser handles Tally weirdness

| Tally Export Quirk                                   | How we handle it                                       |
|------------------------------------------------------|--------------------------------------------------------|
| Header row isn't row 1                                | `detectHeader()` scans first 25 rows                   |
| "Particulars" instead of "Item Name"                  | Column alias map (`COL_ALIASES`)                       |
| "Closing Qty" instead of "Quantity"                   | Column alias map                                       |
| Quantity formatted as `"5 NOS"` (qty + unit string)   | `parseQuantity()` regex                                |
| Rates with `₹` or `,` or "Cr"/"Dr"                    | `parseMoney()` strips them                             |
| Grand Total / Opening Balance rows at the end         | `isJunkRow()` filter                                   |
| Missing Rate column (only Value present)              | Infers `rate = value / qty`                            |
| Items already in DB                                   | Upsert on `item_name` (unique)                         |
| Same item, different price                            | Updated in place (you keep current price)              |
| Item with 0 stock                                     | Imported but flagged (AI won't suggest it)             |

## 🔐 Security model

| Action                          | Anonymous | Salesperson | Admin |
|---------------------------------|-----------|-------------|-------|
| View login page                 | ✅        | ✅          | ✅    |
| Read inventory                  | ❌        | ✅          | ✅    |
| Upload Tally export             | ❌        | ❌          | ✅    |
| Edit prices in DB               | ❌        | ❌          | ✅    |
| Create quotation (Day 3)        | ❌        | ✅          | ✅    |
| View sync log                   | ❌        | ❌          | ✅    |

Enforced by:
1. **Middleware** (`middleware.ts`) → redirects unauthenticated users to `/login`
2. **API route** (`/api/inventory/sync`) → checks role before upsert
3. **Row-Level Security** (Postgres) → defense in depth, even if API fails

## 🐛 Common issues

### "Could not find a recognizable header row"
Your Tally export probably doesn't have "Item Name" or "Particulars" as a column. Open the file manually and check — you can add aliases in `lib/tally-parser.ts → COL_ALIASES`.

### "Admin role required" on upload
Only the first user who signs up is an admin. To promote a salesperson:
```sql
update profiles set role = 'admin' where email = 'you@example.com';
```

### Categories all show "Unset"
Your item names don't match any rule in `lib/categorizer.ts`. Add patterns there, or just set categories manually in the preview table before confirming.

## 📦 What's next (Day 2)

The AI engine. It will:
- Read `inventory` where `quantity > 0`
- Pre-filter by category to save tokens
- Send to Gemini with the System Prompt
- Validate response with Zod
- Map results back to your 14 quotation slots
