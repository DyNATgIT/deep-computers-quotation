# Day 5 — Final Day: Sales Conversion + Admin + Deployment

## ✅ What you have after Day 5

1. **🔄 Convert to Sale** — one click on accepted quote → decrements inventory atomically, logs every change
2. **📊 Dashboard** at `/dashboard` — today's revenue, monthly revenue, low-stock alerts, recent quotes
3. **⚙️ Settings page** at `/settings` — edit all shop branding (name, address, GST, terms, banks, brand strip) from the UI
4. **👥 User Management** at `/admin/users` — promote/demote staff, can't accidentally demote the last admin
5. **📉 Stock Movement Log** — every quantity change tracked (sale / purchase / adjustment / sync)
6. **🧮 Dashboard view** — fast aggregated stats via Postgres VIEW
7. **🚀 Vercel deployment** — production-ready in 10 minutes

## 🔄 The Convert-to-Sale flow

1. Customer accepts a quotation
2. Open the quote in the builder (or via history)
3. Click the amber **Convert to Sale** button
4. Confirm the popup
5. Behind the scenes — atomically (single Postgres transaction via the `convert_quote_to_sale` RPC):
   - Each line item's `inventory_id` is found
   - `inventory.quantity` is decremented by the line's `quantity`
   - A row is inserted into `stock_movements` recording the before/after qty, the user, the quote reference
   - The quotation status flips to `accepted`
6. The UI shows a green "Sold" badge instead of the convert button
7. From now on the AI won't suggest items that went to zero stock

### What if an item is deleted from inventory after the quote was made?
The line is **skipped** (with a warning in the success message). The remaining lines still decrement.

### What if I sell more than I have?
The system **allows negative stock** (so you can sell on backorder) but warns you. Tally sync can correct it next time.

### Can I undo a sale?
Not via the UI (that would be dangerous). If you really need to, run this SQL in Supabase:
```sql
update quotations set status = 'sent' where id = 'YOUR_QUOTE_ID';
-- Then for each item, reverse the stock movement:
update inventory set quantity = quantity + 1 where id = 'INV_ID';
```

## ⚙️ Settings page

Replaces the need to edit `lib/pdf/shop-config.ts` manually. The settings live in the `shop_settings` table (a singleton row, id=1).

When the PDF generator runs, it:
1. Calls `loadShopSettings(supabase)` → fetches the row
2. Falls back to compile-time defaults if the row doesn't exist
3. Renders the PDF with the loaded values

Changes take effect **immediately** for any new PDF generated. Existing PDFs are not regenerated automatically (they're snapshots).

## 👥 User Management

- Only admins can access `/admin/users` or `/settings`
- Admins can promote any salesperson to admin
- Admins can demote any other admin (except the last one — the API refuses this)
- New signups always come in as `salesperson` (except the very first user, who becomes admin)

## 📊 Dashboard metrics

The `v_dashboard_today` view computes (in real time):
- Today's count of quotes (any status)
- Today's count of accepted quotes (= sales)
- Today's revenue (sum of grand_total for accepted today)
- This month's revenue
- Open drafts
- Pending sent (waiting for customer reply)

Low-stock alerts query `inventory` directly: `quantity > 0 AND quantity <= 3`.

---

## 🚀 Vercel Deployment Guide

### Prerequisites
- A Vercel account (free): https://vercel.com/signup
- A GitHub account (free): https://github.com/signup
- Your Supabase project URL + anon key + service role key
- Your Gemini API key

### Step 1 — Push your code to GitHub

```bash
cd C:\Users\Aayu\deep-computers
git init
git add .
git commit -m "Initial commit"
```

Then on GitHub:
1. Click **New repository** → name it `deep-computers` → **Private**
2. Don't add README/license/gitignore (they exist)
3. Copy the "push existing repository" commands and run them:

```bash
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/deep-computers.git
git push -u origin main
```

### Step 2 — Import to Vercel

1. Go to https://vercel.com/new
2. **Import** your `deep-computers` repo
3. Vercel auto-detects Next.js — leave the defaults
4. Click **Environment Variables** and add **all four**:
   ```
   NEXT_PUBLIC_SUPABASE_URL        =  https://xxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY   =  eyJ...
   SUPABASE_SERVICE_ROLE_KEY       =  eyJ...
   GEMINI_API_KEY                  =  AIza...
   ```
5. Click **Deploy**

### Step 3 — First deploy (~2 minutes)

When it finishes, you get a URL like `https://deep-computers-yourusername.vercel.app`.

### Step 4 — Custom domain (optional)

- Vercel → your project → **Settings → Domains** → Add Domain
- Buy a domain (Namecheap, Cloudflare, Google Domains)
- Add the CNAME records Vercel shows you
- Free SSL is automatic

### Step 5 — Update Supabase redirect URLs

In Supabase:
- **Authentication → URL Configuration**
- Add your Vercel URL to **Redirect URLs**: `https://your-project.vercel.app/**`

### Step 6 — Test in production

Open your Vercel URL, log in, generate a quotation, download PDF — should work identically to localhost.

### Future updates

After the initial setup, deploying updates is just:
```bash
git add .
git commit -m "Updated something"
git push
```
Vercel auto-deploys every push to `main` in ~1 minute.

---

## 💾 Backup Strategy

### Automatic (Supabase free tier)
Supabase keeps daily backups for **7 days** on the free tier. Find them at:
- Supabase Dashboard → your project → **Database → Backups**
- One-click restore to any of the last 7 days

### Manual export (for monthly archives)
In the Supabase SQL Editor, run:
```sql
-- Export all your data to CSV via the UI
-- (Table Editor → ⋯ menu → "Export as CSV")
```
Tables to back up monthly:
- `inventory` (your stock catalog)
- `quotations` + `quotation_items` (your sales history)
- `shop_settings` (your branding config)
- `stock_movements` (your audit trail)

### Local Excel backup
For inventory, you can also just keep your **TallyPrime** as the master — re-uploading the latest Tally export anytime will sync everything.

---

## 🎓 Quick Reference

### File locations for common tweaks

| Want to change…              | Edit this file                                      |
|------------------------------|-----------------------------------------------------|
| AI system prompt             | `lib/ai/prompt.ts`                                  |
| Categorization rules         | `lib/categorizer.ts`                                |
| PDF layout (header/footer)   | `lib/pdf/quotation-pdf.ts`                          |
| Shop branding                | `/settings` page (UI)                               |
| Customer profiles for AI     | `types/suggestion.ts` + `lib/ai/inventory-filter.ts`|
| Quote number format          | `next_quote_number()` SQL function                  |

### Common SQL queries

```sql
-- Most sold items this month
select item_name_snapshot, sum(abs(delta)) as sold
from stock_movements
where kind = 'sale' and created_at >= date_trunc('month', now())
group by item_name_snapshot
order by sold desc limit 10;

-- Customers with multiple quotes
select customer_name, count(*) as quotes
from quotations
group by customer_name
having count(*) > 1
order by quotes desc;

-- Total revenue by month
select date_trunc('month', created_at) as month, sum(grand_total) as revenue
from quotations
where status = 'accepted'
group by month order by month desc;
```

---

## 🎉 You're done!

You now have a complete production-ready system:
- ✅ Tally Prime stock sync (Day 1)
- ✅ AI configuration engine (Day 2)
- ✅ Editable quotation builder (Day 3)
- ✅ Pixel-perfect PDFs (Day 4)
- ✅ Sales tracking, dashboard, admin (Day 5)

Total lines of code: ~3,000 TypeScript + 400 SQL.
Hosting cost: **₹0/month** (free tiers cover hundreds of quotations/day).

Open-source friendly. No vendor lock-in. Everything is yours.

🚀 **Go make some quotations!**
