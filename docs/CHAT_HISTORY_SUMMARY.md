# Chat History — Major Decisions & Milestones

> Chronological summary of every important decision we made during the build.
> Read this if you need to understand *why* things are the way they are.

---

## Day 1 — Foundation
**Goal:** Get TallyPrime stock into a database, set up auth.

- Chose **Next.js 14 App Router** over alternatives (Remix, vanilla React) because of integrated API routes and Vercel-native deployment.
- Chose **Supabase over Firebase** for the Postgres + RLS combo (relational fits inventory + quotations better than NoSQL).
- Built a **robust Tally Excel parser** (`lib/tally-parser.ts`) that auto-detects header rows, handles messy column names ("Particulars" vs "Item Name"), parses quantity strings like "5 NOS", strips Grand Total junk rows.
- Built **auto-categorization** (`lib/categorizer.ts`) — 15 regex rule sets to detect PROCESSOR / RAM / SSD / etc from item names.
- **Multi-user auth** with roles: first signup = admin, rest = salesperson. Trigger `handle_new_user()` enforces it.
- RLS on every table from day 1.

## Day 2 — AI Engine
**Goal:** Wire up Gemini to suggest configurations from live stock.

- Chose **Gemini 2.5 Flash** for free tier (500 req/day) over OpenAI (paid) and Claude (no India hosting).
- Built a **battle-tested system prompt** (`lib/ai/prompt.ts`) with strict rules: must use exact item names from inventory, must return JSON only, must respect compatibility.
- **Customer profiles**: OFFICE / GAMING / VIDEO_EDITING / STUDENT / WORKSTATION / CUSTOM. Each has per-slot guidance.
- **Token optimization** (`lib/ai/inventory-filter.ts`): pre-filter stock by relevant slots per profile (e.g. no GRAPHIC CARD in OFFICE) and trim to 12 items per category.
- **Zod validation** of AI response + **cross-check** against inventory IDs/prices/qty to catch hallucinations.
- **Model fallback chain** — if Gemini retires a model name, app auto-falls back to the next.
- **Retry with exponential backoff** for transient API errors.

## Day 3 — Quotation Builder
**Goal:** The screen you use every day.

- Built the **editable quotation table** with 14 slots.
- **Searchable inventory dropdowns** per row — type "i5" to find all matching CPUs in stock.
- **Lock row 🔒** feature — locked rows are protected from AI re-runs (key UX insight).
- **Live totals**: subtotal → discount → CGST + SGST → grand total.
- **"Amount in Words"** in Indian format (Lakhs/Crores) — `lib/number-to-words-in.ts`.
- **Auto-generated quote numbers** via SQL function `next_quote_number()` — atomic, per-year (DC-2026-NNNN).
- **Save Draft** vs **Save & Mark Sent**.
- Customer/quote schema with cascading delete on items.

## Day 4 — PDF Generator
**Goal:** Customer-facing output.

- Used **jsPDF + jspdf-autotable** for client-side generation (faster, no server cost).
- Initially built a **"Modern Clean"** style with subtle red→blue gradient header strip, hairline table, clean totals.
- Built **3 sample styles** later (Modern Clean / Bold Branded / Minimal Premium) — picked Modern Clean.
- **Indian formatting**: "Rs." prefix everywhere (more universal than ₹ in PDF fonts), Lakhs/Crores in words.
- **GST split** in CGST + SGST (intra-state default).
- **Brand strip footer**, T&C block, bank details, authorised signature line.
- **Real logo embedded** as base64 from `/public/dc-logo.jpg`.

## Day 5 — Sales Conversion + Admin + Deploy
**Goal:** Close the loop and ship.

- **Convert to Sale** button → atomic SQL transaction via `convert_quote_to_sale()` RPC. Decrements inventory, logs to `stock_movements`, flips quotation to `accepted`.
- **Stock movement audit log** — every quantity change tracked (who, when, why, quote ref).
- **Dashboard** at `/dashboard` — KPIs (today/month revenue, sales, drafts) + low-stock alerts + recent quotes.
- **Settings page** at `/settings` — edit shop branding (name, address, GST, terms, bank, brand strip) from UI without code edits.
- **User management** at `/admin/users` — promote/demote, with safety (can't demote last admin).
- **Vercel deployment**:
  - First deploy hit several issues: folder name typo (`quotation` vs `quotations`), missed `await` on async function, missing types export, stale GitHub commit not pushed.
  - All resolved by clean redeploys with cache wipe.
  - **Lesson learned**: always `npm run build` locally first.

## Day 5b — Customer-Requested Tweaks
- Added **GST inclusive/exclusive toggle** per quotation (most customers prefer all-inclusive prices).
- Made **Amount column editable** — back-solves Rate when user types Amount directly.
- Added **external item support** (initially with "External" badge + supplier info, later simplified to just free-text editing with no customer-facing indication).

## Day 5c — High-Impact Polish
- **WhatsApp share button** — downloads PDF + opens WhatsApp with pre-filled message.
- **Customer autocomplete** — `v_customers` view, suggests phone/address from past quotes.
- **Duplicate quotation** — clone an old quote for repeat customers.
- **Delete draft** — finally a way to remove clutter from history.

## UI Redesign #1 (Failed Direction)
- Tried **dark mode with glassmorphism + electric cyan accents** (per Midjourney-style brief).
- Generated full design system, deployed.
- **User feedback**: "Sorry, I want light theme."
- Reverted everything.

## UI Redesign #2 (Light Mode, Current)
- **Light theme** with mesh gradient background + dot grid overlay.
- **Brand gradient buttons** (red → purple → blue).
- **Glassmorphic cards** (rgba 0.72 white + 20px blur + saturation).
- **Inter** typography + JetBrains Mono for numbers.
- **Spring animations** (cubic-bezier(0.16, 1, 0.3, 1)) on everything.
- **Premium sidebar** with active gradient bar + animated AI dot.
- **Login page** with split-screen, floating logo with glow, ambient background blobs.
- **Dashboard** with bento grid + KPI cards with hover glow halo.
- **Greeting**: "Good day, [morning/afternoon/evening]" with gradient text.
- **AI hero card** with gradient border + floating blur orbs.

## PDF Polish
- Generated 3 sample styles for comparison: Modern Clean / Bold Branded / Minimal Premium.
- Picked **Modern Clean** as best fit.
- Refined to embed real logo (instead of "DC" monogram).
- Made all PDF helpers async (logo loaded via fetch + base64).
- Updated all callers to `await`.

## "Apply Decision Maker to Yourself" Exercise
- User shared a "Decision Maker" skill prompt for building sharp visual briefs.
- Applied it self-critically to the project.
- Honest verdict: app **looks great but lacks a sharp opinion** about what it's for. Built features, didn't cut. Six decisions:
  1. **Feeling**: should be "relief of being faster than the customer expected"
  2. **Audience**: shop owner mid-conversation, needs screen to do thinking
  3. **Hero object**: should be the empty quote form with cursor focused (not the dashboard)
  4. **Job verb**: **outpace**
  5. **Cut**: 30% of current app is noise (dashboard charts, decorative gradients)
  6. **3-sec memory**: "I clicked twice and a PDF appeared while the customer was still talking"
- User said "what we have is great for now" — kept the polish, noted insights for v2.

## PWA Conversion
**Goal:** Make it installable as an app.

- **Web app manifest** (`app/manifest.ts`) with shortcuts, theme color, icons.
- **Icons generated** from logo at all sizes (192, 512, maskable, apple-touch, iOS splashes for 5 device sizes) using ImageMagick.
- **Service worker** (`public/sw.js`) with cache strategies:
  - Cache-first for static assets + images
  - Network-first for API GETs (offline = read cached)
  - Network-only for mutations (no offline writes — too risky for stock)
  - Offline fallback HTML page
- **Install prompt component** (`PWAInstallPrompt`) — handles Android `beforeinstallprompt` + iOS manual instructions modal. Dismiss persists 7 days.
- **Push notifications** — VAPID-based via `web-push` library:
  - `/api/push/subscribe` — register endpoint
  - `/api/push/send` — admin-only broadcast
  - Auto-fires **low-stock alerts** from `convert-to-sale` endpoint (items at qty ≤3 trigger push to all admin subscribers)
- **Barcode scanner** (`components/BarcodeScanner.tsx`) — zxing-based, opens camera (back preferred on mobile), reads EAN/UPC/Code128/QR. UI added to inventory page. Wiring to inventory `barcode` column left as next step.

---

## Future Considered, Not Built

- Custom domain (e.g. quotations.deepcomputers.in)
- Quote expiry auto-mark (cron job)
- GST filing CSV export (GSTR-1 / GSTR-3B)
- Customer-facing approval link
- Service/repair job tracking
- Real-time Tally ODBC bridge (replaces manual Excel)
- Cmd+K quick search
- Mobile app via React Native or Capacitor (PWA chosen instead — same outcome, far less work)

---

## Counted Iterations on Hard Bugs

| Bug | # of cycles to fix |
|---|---|
| Vercel deploy failures | 5 (folder name, await, types, push, env vars) |
| Service worker registration | 1 (middleware was redirecting `/sw.js`) |
| jsPDF + JPEG renderer | 1 (skip image when rendering PNG previews) |
| Next 15 async cookies | 2 (forgot awaits in some routes) |
| ESLint config conflict | 1 (`eslint-config-next` mismatch with Next 14) |

---

## Repo Stats (approximate)

- ~17,000 lines of TypeScript
- ~600 lines of SQL
- 61 .tsx/.ts files
- 6 schema migrations
- 19 routes (mix of pages + API)
- ₹0/month hosting cost (Vercel free + Supabase free + Gemini free)
