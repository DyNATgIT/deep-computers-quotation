# 🤖 AI Handoff Prompt — Copy & Paste This Into Any New Chat

> **How to use:** When you start a new chat with any AI assistant (Claude,
> ChatGPT, Cursor, Gemini, etc.), open this file, **copy everything below the
> dashed line**, and paste it as your first message. The AI will instantly
> know your project's full context.

---

Hi! I'm continuing work on a project called **Deep Computers Quotation System** — a Next.js 14 web app + PWA built for my computer shop in Bhopal, India.

## Project Snapshot

**What it does:** AI-powered quotation generator. Customer walks in, I type "gaming PC, 50k", AI picks parts from my live TallyPrime stock, I tweak, print PDF, share on WhatsApp. Replaces a paper form. Currently live on Vercel.

**Volume:** ~5–50 quotations per day at the shop.

**Status:** Fully deployed and working. Just shipped PWA support (installable on Android/iPhone, offline-capable, push notifications, barcode scanner ready).

## Tech Stack (locked, don't change without strong reason)

- **Framework:** Next.js 14.2.15, App Router, TypeScript strict
- **Styling:** Tailwind CSS, light theme with glassmorphism, brand gradient (red `#E53935` → purple `#7E57C2` → blue `#1E88E5` from my logo)
- **Database/Auth:** Supabase (Postgres + RLS)
- **AI:** Google Gemini 2.5 Flash (free tier, 500 req/day)
- **PDF:** jsPDF + jspdf-autotable (Modern & Clean style, embeds real logo)
- **Hosting:** Vercel (free tier, auto-deploy on `git push`)
- **Repo:** `github.com/DyNATgIT/deep-computers-quotation` (private)
- **PWA:** Custom service worker, web push (VAPID), zxing barcode scanner

## Database (Supabase)

Tables: `profiles`, `inventory`, `quotations`, `quotation_items`, `quote_counters`, `shop_settings`, `stock_movements`, `sync_log`, `push_subscriptions`. RLS enabled everywhere with `is_admin()` helper. Key RPCs: `next_quote_number()`, `convert_quote_to_sale()`.

## Conventions I Follow

1. **Always `npm run build` locally before `git push`** — Vercel runs same build, catching errors there wastes 2 min.
2. **All `createSupabaseServerClient()` calls must be `await`-ed** (Next 15 made cookies async; this is the #1 source of build errors).
3. **API routes must always return JSON** (never HTML) — the middleware enforces this. Unauthenticated `/api/*` returns `{error}` 401, not a redirect.
4. **`page.tsx` and `route.ts` cannot coexist** in same folder — Next.js compile error.
5. **The logo file at `public/dc-logo.jpg` is sacred** — never replace, regenerate, or restyle it. It's the original brand asset.
6. **Free-tier-only stack** — no paid services unless explicitly asked.
7. **Light theme only** (rejected dark mode after testing).
8. **Indian number formatting** — use `toLocaleString('en-IN')`, "Lakhs/Crores" in words via `lib/number-to-words-in.ts`.

## Folder Map

```
app/         ← Next.js routes (pages + API)
app/api/     ← All API endpoints
components/  ← React components (sidebar in AppShell, big one is QuotationBuilder)
lib/         ← Business logic: ai/, pdf/, push, whatsapp, supabase clients
public/      ← dc-logo.jpg, icons/, sw.js, manifest
supabase/    ← schema*.sql migrations (run in order)
types/       ← TypeScript shared types
middleware.ts ← Auth gate + PWA asset exclusions
```

## What I Need Your Help With

[👉 REPLACE THIS LINE with your actual request, e.g. "Add a quote expiry feature" or "Help me debug why PDF download fails on iOS"]

## Critical Files To Read First

If you need full context, look at these in order:
1. `PROJECT_BRIEF.md` — full project doc with every decision
2. `package.json` — exact dependencies + versions
3. `components/quotation/QuotationBuilder.tsx` — the main screen (~1000 lines)
4. `lib/ai/prompt.ts` — AI system prompt
5. `lib/pdf/quotation-pdf.ts` — PDF generator
6. `supabase/schema*.sql` — full DB schema

## How I Want You To Respond

- **Be direct, no fluff.** I'm not a beginner, I built this app.
- **Always run `npm run build` mentally before suggesting code** — catch type errors.
- **If I ask for a feature, ask 1–3 clarifying questions BEFORE building** if there's ambiguity.
- **Show me the diff/changes**, not the full file rewrite, unless I ask.
- **Don't add new dependencies without asking** — bundle size matters.
- **Don't change my design system** (Tailwind config, globals.css) without showing me first.
- **Indian English / India context** — INR ₹, GST, GSTIN, Bhopal, en-IN locale.

Ready when you are. What do you need to know first?

---

## Optional: Extra Context Files

If the AI needs more depth, share these alongside this prompt:

- `PROJECT_BRIEF.md` (full ~400-line project doc)
- `docs/CHAT_HISTORY_SUMMARY.md` (chronological log of major decisions we made)
- `package.json` (exact dep versions)
- Any specific file related to your question
