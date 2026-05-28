# Deep Computers — Quotation System

AI-powered PC component quotation generator with Tally Prime stock sync.

## 📅 Build Status

| Day | Module                          | Status        |
|-----|---------------------------------|---------------|
| 1   | Tally Excel Parser + Inventory  | ✅ DONE       |
| 2   | AI Configuration Engine         | ⏳ Next       |
| 3   | Editable Quotation UI           | ⏳ Pending    |
| 4   | PDF Generator                   | ⏳ Pending    |
| 5   | Auth + Save Quotations + Deploy | ⏳ Pending    |

---

## 🚀 Day 1 — Quick Start

### 1. Install dependencies

```bash
cd deep-computers
npm install
```

### 2. Set up Supabase

1. Create a project at https://supabase.com
2. Open the **SQL Editor** and run the contents of `supabase/schema.sql`
3. Open the **Authentication → Providers** panel and enable **Email**
4. Copy your **Project URL**, **anon key**, and **service role key**

### 3. Create `.env.local`

```bash
cp .env.example .env.local
```

Fill in:
```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGc...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGc...        # server-only, keep secret
GEMINI_API_KEY=AIza...                       # used in Day 2
```

### 4. Run dev server

```bash
npm run dev
```

Open http://localhost:3000/inventory

### 5. Test the Tally upload

1. In TallyPrime: `Gateway of Tally → Stock Summary → Alt+E (Export) → Format: Excel`
2. Open the resulting `.xlsx`
3. Drop it on the upload zone at `/inventory`
4. Preview → Confirm → Stock is now in Supabase ✅

---

## 🧱 Architecture

```
Tally Prime (Desktop)
       │
       ▼  (Manual export)
   Excel .xlsx
       │
       ▼  (Upload UI)
  Parser (lib/tally-parser.ts)
       │
       ▼  (Preview + Confirm)
   Supabase (inventory table)
       │
       ▼  (Day 2)
   Gemini AI ← filters quantity > 0
       │
       ▼
  Quotation Form (editable)
       │
       ▼  (Day 4)
   PDF Output
```

## 📂 File Map

- `lib/supabase-browser.ts` — client-side Supabase
- `lib/supabase-server.ts` — server-side Supabase (uses service role)
- `lib/tally-parser.ts` — **the heart of Day 1**: robust .xlsx → JSON parser
- `lib/categorizer.ts` — auto-detects PROCESSOR / RAM / etc. from item name
- `types/inventory.ts` — shared types
- `app/inventory/page.tsx` — upload + table view
- `components/TallyUploader.tsx` — drag-drop uploader with preview
- `components/InventoryTable.tsx` — searchable, editable stock table
- `app/api/inventory/sync/route.ts` — server endpoint for upsert
- `supabase/schema.sql` — DB schema + RLS policies + roles
