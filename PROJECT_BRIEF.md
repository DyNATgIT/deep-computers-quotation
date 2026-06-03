# Deep Computers — Quotation System

> **What this is:** A complete record of the project so any AI (or human dev)
> can pick up where we left off, even if the original chat is lost.
> Keep this file up to date — it's your portable brain.

---

## 🏪 The Business Context

- **Shop name:** Deep Computers
- **Location:** Bhopal, MP, India
- **GSTIN:** 23AAFPW3448R1ZZ
- **What they sell:** PC components (processors, RAM, SSDs, GPUs, peripherals)
- **Volume:** ~5–50 quotations per day
- **Owner:** Aayu (GitHub: DyNATgIT)
- **Previous workflow:** Paper-based quotations, hand-written

## 🎯 What This App Does (One Sentence)

> An AI-powered web app (and installable PWA) that turns a customer's vague
> request like "budget gaming PC, 50k" into a printable, GST-correct PDF
> quotation in under 60 seconds, pulling from TallyPrime stock.

---

## 🧰 Tech Stack

| Layer | Choice | Why |
|---|---|---|
| **Framework** | Next.js 14.2.15 (App Router) | SSR + API routes in one repo |
| **Language** | TypeScript (strict) | Type safety end-to-end |
| **Styling** | Tailwind CSS + custom design system | Premium light theme with glassmorphism |
| **UI Icons** | lucide-react | Consistent icon set |
| **Auth + DB** | Supabase (Postgres) | Free tier, RLS, magic links optional |
| **AI** | Google Gemini 2.5 Flash (free tier) | 500 req/day enough for shop volume |
| **PDF** | jsPDF + jspdf-autotable | Client-side, embeds real logo |
| **Excel parsing** | SheetJS (xlsx) | Reads TallyPrime exports |
| **Hosting** | Vercel (free tier) | Auto-deploys on git push |
| **Repo** | github.com/DyNATgIT/deep-computers-quotation | Private |
| **PWA features** | Service worker + Web Push + Camera (zxing) | Installable, offline, notifications, barcode scan |

---

## 🎨 Design Decisions Locked

- **Theme:** Light only (rejected dark)
- **Brand palette:** Red `#E53935` → Purple `#7E57C2` → Blue `#1E88E5` gradient (from logo)
- **Accent:** Cyan `#06B6D4` for AI moments
- **Surface style:** Glassmorphism (`rgba(255,255,255,0.72)` + 20px blur)
- **Fonts:** Inter (UI) + JetBrains Mono (numbers)
- **Background:** Mesh gradient + dot grid overlay
- **Animations:** Spring easing `cubic-bezier(0.16, 1, 0.3, 1)`
- **Logo:** `/public/dc-logo.jpg` — must always be present; original colors preserved

---

## 🗃️ Database Schema (Run Order)

Run these in **Supabase SQL Editor** in order. They're idempotent.

1. `supabase/schema.sql` — base: profiles, inventory, sync_log, RLS
2. `supabase/schema_day3.sql` — quotations, quotation_items, quote_counters
3. `supabase/schema_day5.sql` — shop_settings, stock_movements, dashboard view
4. `supabase/schema_day5b.sql` — gst_mode, external item flags
5. `supabase/schema_day5c.sql` — customer autocomplete view, delete policy
6. `supabase/schema_pwa.sql` — push_subscriptions

Key tables:
- `profiles` (user_id → email, role) — RLS by `is_admin()`
- `inventory` (item_name unique, category, qty, price)
- `quotations` (header) + `quotation_items` (lines, FK cascade)
- `shop_settings` (singleton row id=1, all branding)
- `stock_movements` (audit trail of every qty change)
- `push_subscriptions` (web push endpoints, FK user_id)

Key functions:
- `next_quote_number()` → returns `DC-2026-NNNN`, auto-increments per year
- `convert_quote_to_sale(quote_id, user_id, notes)` → atomic stock decrement
- `handle_new_user()` → trigger that creates profile on signup (first = admin)
- `is_admin()` → RLS helper

Key view:
- `v_dashboard_today` → today/month stats
- `v_customers` → distinct customers for autocomplete

---

## 🌳 Project Structure

```
deep-computers/
├── app/
│   ├── api/
│   │   ├── admin/users/route.ts
│   │   ├── customers/route.ts
│   │   ├── inventory/sync/route.ts
│   │   ├── push/subscribe/route.ts
│   │   ├── push/send/route.ts
│   │   ├── quotations/route.ts
│   │   ├── quotations/[id]/route.ts
│   │   ├── quotations/[id]/convert/route.ts
│   │   ├── quotations/[id]/delete/route.ts
│   │   ├── quotations/[id]/duplicate/route.ts
│   │   ├── quotations/[id]/status/route.ts
│   │   ├── settings/route.ts
│   │   └── suggest/route.ts
│   ├── admin/users/page.tsx
│   ├── auth/signout/route.ts
│   ├── dashboard/page.tsx
│   ├── inventory/page.tsx
│   ├── login/page.tsx
│   ├── quotation/page.tsx
│   ├── quotation/[id]/page.tsx
│   ├── quotation/history/page.tsx
│   ├── settings/page.tsx
│   ├── signup/page.tsx
│   ├── suggest/page.tsx
│   ├── globals.css
│   ├── layout.tsx
│   ├── manifest.ts             ← PWA manifest
│   └── page.tsx                ← redirects to /dashboard
├── components/
│   ├── AppShell.tsx            ← sidebar + topbar
│   ├── BarcodeScanner.tsx      ← camera scanner (zxing)
│   ├── InventoryTable.tsx
│   ├── Logo.tsx                ← uses /dc-logo.jpg
│   ├── NotificationToggle.tsx  ← push enable/disable
│   ├── PWAInstallPrompt.tsx    ← floating install banner
│   ├── TallyUploader.tsx
│   └── quotation/
│       ├── CustomerAutocomplete.tsx
│       ├── ItemFieldEditable.tsx  ← editable item field
│       ├── InventoryPicker.tsx    ← legacy (unused)
│       └── QuotationBuilder.tsx   ← the main screen, ~1000 lines
├── lib/
│   ├── ai/
│   │   ├── gemini.ts           ← model fallback chain
│   │   ├── inventory-filter.ts ← token optimization
│   │   ├── prompt.ts           ← system prompt + profile guidance
│   │   └── validator.ts        ← Zod schema + cross-check
│   ├── pdf/
│   │   ├── load-shop.ts
│   │   ├── quotation-pdf.ts    ← Modern & Clean style
│   │   └── shop-config.ts      ← compile-time defaults
│   ├── categorizer.ts          ← auto-detect PROCESSOR/RAM/etc
│   ├── number-to-words-in.ts   ← Indian Lakhs/Crores
│   ├── push.ts                 ← browser-side push
│   ├── push-server.ts          ← server-side push (low stock alerts)
│   ├── supabase-browser.ts
│   ├── supabase-server.ts      ← `await`-async cookies for Next 15 compat
│   ├── tally-parser.ts         ← robust Excel parser
│   └── whatsapp.ts             ← share helper
├── public/
│   ├── dc-logo.jpg             ← REAL logo, never lose this
│   ├── favicon.ico
│   ├── manifest.webmanifest    ← auto-generated by app/manifest.ts
│   ├── sw.js                   ← service worker
│   └── icons/
│       ├── icon-192.png, icon-512.png
│       ├── maskable-192.png, maskable-512.png
│       ├── apple-touch-icon.png
│       ├── shortcut-quote.png, shortcut-inventory.png
│       └── splash-iphone-*.png (5 sizes)
├── supabase/
│   └── schema*.sql (6 files, see "Database Schema")
├── types/
│   ├── inventory.ts            ← SLOTS array, InventoryRow
│   ├── quotation.ts            ← GstMode, QuotationRow, QuotationHeader
│   └── suggestion.ts           ← CustomerProfile, AI types
├── middleware.ts               ← auth gate, excludes PWA assets
├── .env.local                  ← secrets (NEVER commit)
├── .env.example                ← documents required env vars
├── package.json
├── tailwind.config.ts          ← brand colors, animations
└── PROJECT_BRIEF.md            ← THIS FILE
```

---

## 🔑 Environment Variables (in Vercel + .env.local)

```bash
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...     # SERVER ONLY, never expose

# Google Gemini
GEMINI_API_KEY=AIza...

# Push notifications (generate with: npx web-push generate-vapid-keys)
NEXT_PUBLIC_VAPID_PUBLIC_KEY=BAB...
VAPID_PRIVATE_KEY=...
VAPID_SUBJECT=mailto:admin@deepcomputers.in
```

---

## 🚀 Deployment Workflow

```bash
# Local dev
npm install
npm run dev        # http://localhost:3000

# Always before pushing:
npm run build      # catches type errors

# Deploy
git add -A
git commit -m "describe change"
git push           # Vercel auto-deploys in ~2 min
```

Custom domain setup: Vercel → Settings → Domains.

---

## ✅ Features Built (Complete)

### Core
- [x] TallyPrime Excel stock sync (auto-detects header, parses messy exports)
- [x] Auto-categorization (PROCESSOR / RAM / SSD / etc from item name regex)
- [x] AI configuration engine (Gemini, profile-based, stock-filtered)
- [x] Customer profiles: OFFICE / GAMING / VIDEO_EDITING / STUDENT / WORKSTATION / CUSTOM
- [x] Editable quotation builder with searchable inventory picker
- [x] Free-text item override (any row can have non-inventory items)
- [x] Two-way Rate ↔ Amount editing (qty × rate auto-recalculates either way)
- [x] GST inclusive/exclusive toggle (per quotation)
- [x] Lock row feature (protects from AI re-suggestion)
- [x] Customer autocomplete (suggests from past quotes)
- [x] Auto-generated quote numbers (DC-YYYY-NNNN, per-year counter)
- [x] PDF generation (Modern & Clean design with real logo)
- [x] WhatsApp share (opens with pre-filled message + PDF download)
- [x] Convert to Sale (atomic stock decrement via RPC, audit trail)
- [x] Quotation history with search
- [x] Duplicate quotation
- [x] Delete draft quotations
- [x] Dashboard (revenue today, month, low stock, recent quotes)
- [x] Multi-user auth (Supabase email/password)
- [x] User management (promote/demote admin)
- [x] Shop settings UI (edit branding without code)
- [x] Stock movement audit log

### PWA
- [x] Web app manifest with icons + shortcuts
- [x] Service worker (offline-capable, cache strategies per asset type)
- [x] Install prompt (Android beforeinstallprompt + iOS manual hint)
- [x] iOS splash screens (5 device sizes)
- [x] Push notification subscription flow (VAPID-based)
- [x] Low-stock auto-alerts (fires on convert-to-sale)
- [x] Barcode scanner UI (zxing-based, ready to wire to inventory)

---

## 🎯 Known Pending Items (Not Built)

These are intentionally not built yet — pick them up when needed:

- [ ] Barcode column in inventory + scan-to-lookup wiring
- [ ] Custom domain (e.g. quotations.deepcomputers.in)
- [ ] Quote expiry auto-mark (cron to flip `sent` → `expired` after valid_until)
- [ ] GST filing CSV export (GSTR-1 / GSTR-3B format)
- [ ] Customer-facing approval link (customer clicks "Accept" online)
- [ ] Service / repair job tracking
- [ ] Real-time Tally ODBC bridge (replaces manual Excel upload)
- [ ] Quick search Cmd+K (across customers, quotes, items)

---

## 🐛 Gotchas & Lessons Learned

1. **`createSupabaseServerClient()` is async.** Next 15 changed `cookies()` to return a Promise. Always `await` it. If you see `cookieStore.get is not a function`, you missed an await.

2. **API routes must return JSON, never HTML.** The middleware was redirecting unauthenticated API calls to `/login` which returned HTML, breaking client-side `res.json()`. Fixed: middleware returns `NextResponse.json({error}, {status: 401})` for `/api/*` paths.

3. **Folder names matter.** `app/api/quotation` (singular) is different from `app/api/quotations` (plural). Routes resolve from folder names. If you see 404s on what looks like a working endpoint, check folder spelling.

4. **`page.tsx` and `route.ts` can't coexist** in the same `app/` folder. You'll get a parallel-routes compile error.

5. **jsPDF + JPEG logo crashes node-canvas renderers.** If you need to render PDFs server-side (not just generate them), strip the logo first. Browser is fine.

6. **Gemini model names get retired.** `gemini-1.5-flash` was renamed to `gemini-2.5-flash`. The code has a fallback chain to handle future retirements automatically. Override via `GEMINI_MODEL` env var.

7. **Supabase redirect URLs.** After deploying to a new domain (Vercel URL or custom), add `https://your-domain/**` to Supabase → Authentication → URL Configuration → Redirect URLs. Otherwise login loops.

8. **Service workers MUST be served from origin.** Don't proxy `/sw.js` through middleware. The matcher in `middleware.ts` explicitly excludes it.

9. **PWA install on iOS requires Safari.** Chrome on iOS doesn't support it. The install prompt component detects iOS and shows manual instructions instead.

10. **VAPID keys must be the same across all environments.** Generate them once with `npx web-push generate-vapid-keys`, then add to both `.env.local` and Vercel env vars. Changing them invalidates all existing push subscriptions.

11. **First user becomes admin automatically.** The `handle_new_user()` trigger checks `count(*) from profiles` and gives the first user `admin`, everyone else `salesperson`. To promote later: `update profiles set role='admin' where email='x@y.com';`

12. **Always `npm run build` before `git push`.** Vercel runs the same build. If it fails locally it'll fail there too. Saves 2-3 minutes per cycle.

---

## 🔄 If This Chat Is Lost — How To Resume

### Option A: Use the AI handoff prompt
Open `AI_HANDOFF_PROMPT.md` in this folder, copy its contents, paste into a
fresh chat with any AI tool. It'll catch up instantly.

### Option B: Just share this file
Drag and drop `PROJECT_BRIEF.md` into a new AI chat. Modern AI tools can read
it directly.

### Option C: Reference the codebase
Point any AI at the GitHub repo. Most tools (Claude, Cursor, Copilot, GPT) can
read GitHub repos directly when given a URL.

---

## 📞 Quick Reference

| Need | Where |
|---|---|
| Live app | (your-project).vercel.app |
| GitHub repo | github.com/DyNATgIT/deep-computers-quotation |
| Supabase dashboard | app.supabase.com |
| Vercel dashboard | vercel.com/dashboard |
| AI Studio (Gemini keys) | aistudio.google.com/apikey |
| Web Push docs | web.dev/articles/push-notifications-overview |

---

_Last updated: 2026-05-31. Update this file whenever you make significant changes._
