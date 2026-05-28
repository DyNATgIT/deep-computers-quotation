# Day 2 — AI Configuration Engine

## ✅ What you have after Day 2

1. **Gemini 1.5 Flash integration** (free tier, generous quota)
2. **Battle-tested system prompt** — inventory-only, exact-name matching, JSON-only output
3. **5 customer profiles** + custom free-text mode
4. **JSON-mode responses** — `responseMimeType: 'application/json'` forces valid JSON
5. **Retry with exponential backoff** (3 attempts, smart skip on auth errors)
6. **Zod schema validation** of every AI response
7. **Cross-check against inventory** — catches hallucinated IDs, name drift, price drift, over-quantity
8. **Auto-normalize** — replaces any AI prices with canonical inventory prices
9. **Token optimization** — pre-filter by relevant slots + trim to 12 items per category
10. **`/suggest` page** — test the AI standalone before Day 3 builds the full quotation UI

## 🧪 How the AI engine works

```
User picks profile + budget + notes
            │
            ▼
   API: /api/suggest
            │
            ▼
   ┌────────────────────────┐
   │ 1. Auth check          │
   │ 2. Fetch in-stock      │ ← qty > 0, filtered by relevant slots
   │ 3. Trim per-category   │ ← max 12 items (cheap+mid+expensive)
   │ 4. Build prompts       │
   │ 5. Call Gemini         │ ← JSON mode, temp=0.2, max 3 retries
   │ 6. Parse + Zod check   │
   │ 7. Cross-check IDs     │ ← catch hallucinations
   │ 8. Normalize prices    │ ← use DB prices, not AI prices
   │ 9. Return to client    │
   └────────────────────────┘
```

## 🛡️ Why the AI can't hallucinate

| Risk                                       | Defence                                                    |
|--------------------------------------------|------------------------------------------------------------|
| AI invents a product not in your stock     | System prompt has explicit "INVENTORY-ONLY" rule           |
| AI returns text instead of JSON            | `responseMimeType: 'application/json'` forces JSON         |
| AI returns malformed JSON                  | `cleanJsonString()` strips fences, trailing commas, etc.   |
| AI returns invalid schema                  | Zod validation rejects it                                  |
| AI invents a price                         | Cross-check + normalize against DB price                   |
| AI invents an inventory_id                 | Cross-check rejects unknown IDs                            |
| AI uses an old item name                   | Cross-check + normalize against canonical name             |
| AI asks for 5 units when 2 in stock        | Cross-check + normalize cap to actual quantity             |
| Gemini API down / throttled                | 3 retries with exponential backoff                         |

## 📊 Token usage (free tier estimate)

- Average prompt: ~2-3K tokens (system + filtered inventory)
- Average response: ~1K tokens
- Free tier: 1M tokens/month
- ⇒ Roughly **200-300 quotations/day** within the free tier

## 🐛 Common issues

### "GEMINI_API_KEY is missing"
Get a free key at https://aistudio.google.com/apikey → paste in `.env.local` → restart `npm run dev`.

### "No in-stock items match this profile"
Either your inventory has 0 stock, or the categories don't match the profile's relevant slots. Check `/inventory` and make sure items have `category` set (not "Unset").

### AI suggests "Unset" category items
Edit `lib/categorizer.ts` to add more patterns for your specific item names, or set categories manually in the inventory upload preview.

### AI is suggesting expensive items even with a small budget
The prompt tells it to try to stay within budget. If the cheapest items in your stock exceed the budget, it'll suggest those anyway and flag `has_compromises: true`. Add cheaper SKUs to your Tally stock.

### "AI response failed schema validation"
Very rare — usually means Gemini ignored the format. The full raw response is logged in the API. Try again or paste the error and I'll tighten the prompt.

## 📦 What's next (Day 3)

The editable quotation form. It will:
- Pre-fill from `/api/suggest`
- Let you swap any AI pick from a searchable dropdown (live inventory)
- Let you manually override prices per-line
- Lock rows so AI re-runs don't overwrite manual picks
- Calculate GST live
- Save quotations to Supabase (history)
