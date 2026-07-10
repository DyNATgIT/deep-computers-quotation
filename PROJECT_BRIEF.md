# Deep Computers — Quotation System

> **What this is:** A complete record of the project so any AI (or human dev)
> can pick up where we left off, even if the original chat is lost.
> Keep this file up to date — it's your portable brain.

---

## 🏪 The Business Context

- **Shop name:** Deep Computers
- **Location:** Bhopal, MP, India
- **GSTIN:** 23AAFPW3448R1ZZ
- **UPI ID:** Q424157405@ybl (PhonePe)
- **What they sell:** PC components (processors, RAM, SSDs, GPUs, peripherals) + LAPTOPS
- **Volume:** ~5–50 quotations per day
- **Owner:** Aayu (GitHub: DyNATgIT, email: infinitodynat@gmail.com)
- **Previous workflow:** Paper-based quotations, hand-written

## 🎯 What This App Does (One Sentence)

> A web app (and installable PWA) that turns a customer's vague request like
> "budget gaming PC, 50k" into a printable, GST-correct PDF quotation in under
> 60 seconds, pulling from TallyPrime stock — with optional UPI QR for instant payment.

---

## 🧰 Tech Stack

| Layer | Choice | Why |
|---|---|---|
| **Framework** | Next.js 14.2.15 (App Router) | SSR + API routes in one repo. Locked at 14.2.15 — don't auto-upgrade to 15. |
| **Language** | TypeScript (strict) | Type safety end-to-end |
| **Styling** | Tailwind CSS + custom design system | Premium light theme with glassmorphism |
| **UI Icons** | lucide-react | Consistent icon set |
| **Auth + DB** | Supabase (Postgres) | Free tier, RLS, magic links optional |
| **AI** | Google Gemini 2.5 Flash (free tier) | 500 req/day enough for shop volume. Fallback chain to 2.5-flash-lite → flash-latest. |
| **PDF** | jsPDF 4.2.1 + jspdf-autotable 5 | Client-side, embeds real logo, paginated |
| **UPI QR** | qrcode 1.5 + @types/qrcode | NPCI-spec UPI deep links |
| **Excel parsing** | SheetJS (xlsx) | Reads TallyPrime exports |
| **Hosting** | Vercel (free tier) | Auto-deploys on git push |
| **Repo** | github.com/DyNATgIT/deep-computers-quotation | **Public** (no secrets committed) |
| **PWA features** | Service worker + Web Push + Camera (zxing) | Installable, offline, push notifications, barcode scan |
| **Push library** | web-push 3.6 + @types/web-push | VAPID-based, server-side sending |

---

## 🎨 Design Decisions Locked

- **Theme:** Light only (rejected dark)
- **Brand palette:** Red `#E53935` → Purple `#7E57C2` → Blue `#1E88E5` gradient (from logo)
- **Accent:** Cyan `#06B6D4` for AI moments
- **Surface style:** Glassmorphism (`rgba(255,255,255,0.72)` + 20px blur)
- **Fonts:** Inter (UI) + JetBrains Mono for numbers; **Times serif** for PDF wordmark only
- **Background:** Mesh gradient + dot grid overlay
- **Animations:** Spring easing `cubic-bezier(0.16, 1, 0.3, 1)`
- **Logo:** `/public/dc-logo.jpg` — must always be present; original colors preserved
- **PDF wordmark:** "Deep" Times Bold blue + "Computers" Times Bold-Italic red
- **No AI branding visible** — "AI Suggest" stays (it's the feature name), but no "powered by Gemini" / "crafted in Bhopal" copy

---

## 🗃️ Database Schema (Run Order)

Run these in **Supabase SQL Editor** in order. They're idempotent, but
**order matters** — later migrations depend on tables created earlier.

1. `supabase/schema.sql` — base: profiles, inventory, sync_log, RLS, `is_admin()`
2. `supabase/schema_day3.sql` — quotations, quotation_items, quote_counters, `next_quote_number()` RPC
3. `supabase/schema_day5.sql` — shop_settings, stock_movements, dashboard view, `convert_quote_to_sale()` RPC
4. `supabase/schema_day5b.sql` — gst_mode, external item flags
5. `supabase/schema_day5c.sql` — customer autocomplete view, delete policy
6. `supabase/schema_pwa.sql` — push_subscriptions table
7. `supabase/schema_quote_date.sql` — quote_date column on quotations
8. `supabase/schema_upi.sql` — upi_id, upi_payee_name, upi_show_on_pdf cols + seeds `Q424157405@ybl`
9. `supabase/schema_show_gst.sql` — `show_gst_breakdown` column (per-quote GST-visibility toggle)
10. `supabase/schema_pdf_profiles.sql` — creates `pdf_profiles` table (multi-firm support) + seeds 'dc' and 'dcp'
11. `supabase/schema_unify_profiles.sql` — **PREREQUISITE: run #10 first.** Copies `shop_settings.id=1` → `pdf_profiles.dc`, drops legacy `shop_settings` table
12. `supabase/schema_customer_label.sql` — `customer_label` column on pdf_profiles (e.g. "BILLED TO" / "TO")

**Fresh install shortcut:** run 1 → 12 in order, then sign up as the first user (auto-becomes admin), then go to Settings and fill in your firm details for both profiles.

Key tables:
- `profiles` (user_id → email, role) — RLS by `is_admin()`
- `inventory` (item_name unique, category, qty, price)
- `quotations` (header, includes quote_date + gst_mode) + `quotation_items` (lines, FK cascade)
- `shop_settings` (singleton row id=1, all branding + UPI)
- `stock_movements` (audit trail of every qty change)
- `push_subscriptions` (web push endpoints, FK user_id, self-cleans dead endpoints)

Key functions:
- `next_quote_number()` → returns `DC-2026-NNNN`, auto-increments per year
- `convert_quote_to_sale(quote_id, user_id, notes)` → atomic stock decrement
- `handle_new_user()` → trigger that creates profile on signup (first = admin)
- `is_admin()` → RLS helper

Key views:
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
│   │   ├── push/send/route.ts          ← admin broadcast
│   │   ├── push/test/route.ts          ← test push to self (June 2026)
│   │   ├── quotations/route.ts          ← POST fires fireNewQuoteSaved
│   │   ├── quotations/[id]/route.ts
│   │   ├── quotations/[id]/convert/route.ts  ← fires fireSaleCompleted
│   │   ├── quotations/[id]/delete/route.ts
│   │   ├── quotations/[id]/duplicate/route.ts
│   │   ├── quotations/[id]/status/route.ts
│   │   ├── settings/route.ts
│   │   └── suggest/route.ts
│   ├── admin/users/page.tsx
│   ├── auth/signout/route.ts
│   ├── dashboard/page.tsx
│   ├── inventory/page.tsx               ← BarcodeScanner wired here
│   ├── login/page.tsx                   ← TiltLogo + "outpace" tagline
│   ├── quotation/page.tsx
│   ├── quotation/[id]/page.tsx
│   ├── quotation/history/page.tsx       ← status bar accent edge
│   ├── settings/page.tsx                ← NotificationToggle lives here
│   ├── signup/page.tsx
│   ├── suggest/page.tsx
│   ├── globals.css
│   ├── layout.tsx                       ← PWAInstallPrompt mounted here
│   ├── manifest.ts                      ← PWA manifest
│   └── page.tsx                         ← redirects to /dashboard
├── components/
│   ├── AppShell.tsx                     ← sidebar + topbar (no "Crafted in Bhopal" anymore)
│   ├── BarcodeScanner.tsx               ← camera scanner (zxing)
│   ├── InventoryTable.tsx
│   ├── Logo.tsx                         ← uses /dc-logo.jpg, used in sidebar
│   ├── NotificationToggle.tsx          ← push enable/disable + Send test button
│   ├── PWAInstallPrompt.tsx             ← Android banner + iOS instructions
│   ├── SlotPill.tsx                     ← colored pill (used in quotation builder)
│   ├── TallyUploader.tsx
│   ├── TiltLogo.tsx                     ← cursor-reactive 3D tilt (login page only)
│   └── quotation/
│       ├── CustomerAutocomplete.tsx
│       ├── ItemFieldEditable.tsx        ← editable item field
│       ├── InventoryPicker.tsx          ← legacy (unused)
│       └── QuotationBuilder.tsx         ← main screen, ~1000 lines, fires confetti on Convert
├── lib/
│   ├── ai/
│   │   ├── gemini.ts                    ← model fallback chain
│   │   ├── inventory-filter.ts          ← token optimization (LAPTOP in all profiles)
│   │   ├── prompt.ts                    ← system prompt + profile guidance, rule 9 = prefer LAPTOP
│   │   └── validator.ts                 ← Zod schema + cross-check
│   ├── pdf/
│   │   ├── load-shop.ts
│   │   ├── quotation-pdf.ts             ← Modern Clean, two-tone serif, paginated, single UPI QR
│   │   ├── shop-config.ts               ← compile-time defaults (incl. UPI ID)
│   │   └── upi-qr.ts                    ← UPI URI + QR data URL generator
│   ├── categorizer.ts                   ← auto-detect PROCESSOR/RAM/etc/LAPTOP
│   ├── confetti.ts                      ← 36-particle brand burst on Convert to Sale
│   ├── number-to-words-in.ts            ← Indian Lakhs/Crores
│   ├── push.ts                          ← browser-side push (subscribe, unsubscribe)
│   ├── push-server.ts                   ← fireNewQuoteSaved, fireSaleCompleted, sendTestPushToUser
│   ├── slot-colors.ts                   ← per-slot color palette (used by SlotPill)
│   ├── supabase-browser.ts
│   ├── supabase-server.ts               ← `await`-async cookies for Next 15 compat
│   ├── tally-parser.ts                  ← robust Excel parser
│   └── whatsapp.ts                      ← share helper
├── public/
│   ├── dc-logo.jpg                      ← REAL logo, never lose this
│   ├── favicon.ico
│   ├── manifest.webmanifest             ← auto-generated by app/manifest.ts
│   ├── sw.js                            ← service worker (cache strategies + push handler)
│   └── icons/
│       ├── icon-192.png, icon-512.png
│       ├── maskable-192.png, maskable-512.png
│       ├── apple-touch-icon.png
│       ├── shortcut-quote.png, shortcut-inventory.png
│       └── splash-iphone-*.png (5 sizes)
├── supabase/
│   └── schema*.sql (8 files, see "Database Schema")
├── types/
│   ├── inventory.ts                     ← SLOTS array (LAPTOP first), InventoryRow
│   ├── quotation.ts                     ← GstMode, QuotationRow, QuotationHeader (incl. quote_date)
│   └── suggestion.ts                    ← CustomerProfile, AI types
├── middleware.ts                        ← auth gate, excludes PWA assets
├── .env.local                           ← secrets (NEVER commit, in .gitignore)
├── .env.example                         ← documents required env vars
├── package.json
├── tailwind.config.ts                   ← brand colors, animations
└── PROJECT_BRIEF.md                     ← THIS FILE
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
# Optional override; defaults to gemini-2.5-flash
# GEMINI_MODEL=gemini-2.5-flash

# Push notifications (generate with: npx web-push generate-vapid-keys)
NEXT_PUBLIC_VAPID_PUBLIC_KEY=BAB...
VAPID_PRIVATE_KEY=...
VAPID_SUBJECT=mailto:infinitodynat@gmail.com
```

All three sets are live in Vercel as of June 2026 — Production, Preview, Development.

---

## 🚀 Deployment Workflow

```bash
# Local dev
npm install
npm run dev        # http://localhost:3000

# Always before pushing:
npm run build      # catches type errors

# Deploy
git add -A         # ⚠️ use -A not -am; -am skips untracked files
git commit -m "describe change"
git push           # Vercel auto-deploys in ~2 min
```

Custom domain setup: Vercel → Settings → Domains.

**Rollback:** `git reset --hard <hash> && git push --force` (Vercel redeploys previous in 1 min).

---

## ✅ Features Built (Complete, deployed live)

### Core
- [x] TallyPrime Excel stock sync (auto-detects header, parses messy exports)
- [x] Auto-categorization (PROCESSOR / RAM / SSD / etc / **LAPTOP** from item name regex)
- [x] AI configuration engine (Gemini, profile-based, stock-filtered, prefers LAPTOP for all-in-one)
- [x] Customer profiles: OFFICE / GAMING / VIDEO_EDITING / STUDENT / WORKSTATION / CUSTOM
- [x] Editable quotation builder with searchable inventory picker
- [x] **Color slot pills** (LAPTOP pink, CPU blue, RAM violet, etc.) — clickable to change slot
- [x] **Confetti celebration** on Convert to Sale
- [x] Free-text item override (any row can have non-inventory items)
- [x] Two-way Rate ↔ Amount editing (qty × rate auto-recalculates either way)
- [x] GST inclusive/exclusive toggle (per quotation)
- [x] **Editable quote date** (locks after sale)
- [x] Lock row feature (protects from AI re-suggestion)
- [x] Customer autocomplete (suggests from past quotes)
- [x] Auto-generated quote numbers (DC-YYYY-NNNN, per-year counter)
- [x] **PDF generation** — Modern Clean style:
  - Real logo
  - Two-tone serif wordmark (Deep blue + Computers red italic)
  - Two-line tagline (services + "Your trusted PC partner in Bhopal")
  - Date-only top (no DRAFT, no quote number printed)
  - Items table without HSN column
  - Single UPI QR card on right of terms block
  - Compact bottom-right signature
  - 5-column bank details strip with blue accent
  - **Paginated** — long quotes auto-split, bottom block appears only on last page
- [x] WhatsApp share (opens with pre-filled message + PDF download)
- [x] Convert to Sale (atomic stock decrement via RPC, audit trail)
- [x] Quotation history with search + colored status bars (gray=draft, blue=sent, green=accepted)
- [x] Duplicate quotation
- [x] Delete draft quotations
- [x] Dashboard (revenue today, month, low stock, recent quotes)
- [x] Multi-user auth (Supabase email/password)
- [x] User management (promote/demote admin)
- [x] Shop settings UI (edit branding + UPI without code)
- [x] Stock movement audit log

### PWA
- [x] Web app manifest with icons + shortcuts
- [x] Service worker (offline-capable, cache strategies per asset type)
- [x] Install prompt (Android beforeinstallprompt + iOS manual hint, 7-day dismiss)
- [x] iOS splash screens (5 device sizes)
- [x] **Push notification subscription flow (VAPID-based, LIVE)**
- [x] **New quotation saved → push to all admins**
- [x] **Sale completed → push to all admins**
- [x] **"Send test" button** in Settings (verifies pipeline per device)
- [x] Barcode scanner UI (zxing-based, ready to wire to inventory)

### Removed / Disabled
- ❌ Low-stock auto-alerts (disabled at user request — helper still exists in `lib/push-server.ts`, just not called)
- ❌ "AI · Crafted in Bhopal" branding (cleaned out)
- ❌ HSN column on PDF (still stored in DB)

---

## 🎯 Known Pending Items (Not Built)

These are intentionally not built yet — pick them up when needed:

- [ ] Barcode column in inventory + scan-to-lookup wiring (UI shipped, business logic not)
- [ ] AI learning from past sold quotes (recommended waiting 2–3 weeks for data; Option A from chat history)
- [ ] Customer follow-up reminders (quote sent 7+ days → push + WhatsApp deep link)
- [ ] Daily sales summary push (9pm cron via Vercel cron jobs)
- [ ] Custom domain (e.g. quotations.deepcomputers.in)
- [ ] Quote expiry auto-mark (cron to flip `sent` → `expired` after valid_until)
- [ ] GST filing CSV export (GSTR-1 / GSTR-3B format) — HSN data is preserved for this
- [ ] Customer-facing approval link (customer clicks "Accept" online)
- [ ] Service / repair job tracking
- [ ] Real-time Tally ODBC bridge (replaces manual Excel upload) — user said "fine for now"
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

13. **`git commit -am` does NOT stage untracked files.** Use `git add -A` first, then `git commit -m`. Caught this when PWA files were "committed" but never reached GitHub — 40 untracked files left behind.

14. **`Record<Slot, SlotColor>` must cover every slot.** When you add a new slot (like LAPTOP), every Record<Slot, ...> typed object across the codebase needs an entry. TS will catch it via "Property X is missing" error — listen to it.

15. **PWA install banner shows once per 7 days max.** `DISMISS_DAYS = 7` in `PWAInstallPrompt.tsx`. Once the user dismisses or installs, banner hides for a week. Don't try to "fix" the disappearance — it's intentional.

16. **Service worker first-visit feels laggy.** SW caches everything in background → competes with UI. Subsequent loads are faster. Don't bypass SW; just wait it out.

17. **HTML mock previews lie.** When showing PDF design options, always use the real `jsPDF` library + your real `qrcode` package — not HTML approximations. HTML at "px" units misrepresents A4 dimensions (mm) and renders smooth gradients/fonts that jsPDF can't match.

18. **Pagination requires reserved bottom space + last-page check.** autoTable can paginate the table, but it doesn't know about your footer. Use `margin.bottom: 30` to reserve space, then in the orchestrator: `if (afterTotals + RESERVED_FOR_BOTTOM > pageH) { doc.addPage(); afterTotals = 20; }` before drawing the closing matter.

19. **Don't run `npm audit fix --force`.** It will try to upgrade Next.js 14 → 15 and break the build. The "vulnerabilities" warning is in dev/build tooling, not your runtime. Ignore unless you have a specific advisory to act on.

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
read GitHub repos directly when given a URL: `github.com/DyNATgIT/deep-computers-quotation`

---

## 📞 Quick Reference

| Need | Where |
|---|---|
| Live app | https://deep-computers-quotation.vercel.app |
| GitHub repo | github.com/DyNATgIT/deep-computers-quotation |
| Supabase dashboard | app.supabase.com |
| Vercel dashboard | vercel.com/dashboard |
| AI Studio (Gemini keys) | aistudio.google.com/apikey |
| Web Push docs | web.dev/articles/push-notifications-overview |
| UPI URI spec | npci.org.in/PDF/upi/upi-linking-specs |

---

_Last updated: 2026-06-06. Update this file whenever you make significant changes._
