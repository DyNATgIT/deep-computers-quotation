import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import { callGemini } from '@/lib/ai/gemini';
import { buildSystemPrompt, buildUserPrompt } from '@/lib/ai/prompt';
import {
  SuggestionResponseSchema,
  cleanJsonString,
  crossCheckAgainstInventory,
  normalizeAgainstInventory,
} from '@/lib/ai/validator';
import { relevantSlotsFor, trimByCategory } from '@/lib/ai/inventory-filter';
import { CUSTOMER_PROFILES } from '@/types/suggestion';

export const runtime = 'nodejs';
export const maxDuration = 60;

const RequestSchema = z.object({
  profile: z.enum(CUSTOMER_PROFILES),
  budget: z.number().int().positive().optional(),
  notes: z.string().max(2000).optional(),
});

function jsonError(message: string, status: number, detail?: unknown) {
  // eslint-disable-next-line no-console
  console.error(`[suggest] ${status} ${message}`, detail ?? '');
  return NextResponse.json(
    {
      error: message,
      detail:
        detail instanceof Error
          ? { name: detail.name, message: detail.message }
          : detail,
    },
    { status },
  );
}

export async function POST(req: NextRequest) {
  // eslint-disable-next-line no-console
  console.log('[suggest] ▶ request received');

  try {
    if (!process.env.GEMINI_API_KEY) {
      return jsonError(
        'GEMINI_API_KEY is missing. Get a free key at https://aistudio.google.com/apikey and add it to .env.local, then restart `npm run dev`.',
        500,
      );
    }

    // 1) Auth
    const userClient = await createSupabaseServerClient();
    const { data: userData, error: authErr } = await userClient.auth.getUser();
    if (authErr || !userData?.user) {
      return jsonError('Not authenticated. Please sign in.', 401, authErr);
    }
    console.log(`[suggest] ✓ user ${userData.user.email}`);

    // 2) Validate body
    let body: unknown;
    try {
      body = await req.json();
    } catch (e) {
      return jsonError('Invalid JSON body', 400, e);
    }

    let payload: z.infer<typeof RequestSchema>;
    try {
      payload = RequestSchema.parse(body);
    } catch (e: any) {
      return jsonError('Request validation failed', 400, e?.errors ?? String(e));
    }
    console.log(`[suggest] ✓ profile=${payload.profile} budget=${payload.budget ?? 'none'}`);

    // 3) Fetch available stock (qty > 0 only)
    const relevant = relevantSlotsFor(payload.profile);
    const { data: stock, error: stockErr } = await userClient
      .from('inventory')
      .select('id, item_name, category, brand, price, quantity')
      .gt('quantity', 0)
      .in('category', relevant);

    if (stockErr) {
      return jsonError(`Inventory fetch failed: ${stockErr.message}`, 500, stockErr);
    }
    if (!stock || stock.length === 0) {
      return jsonError(
        'No in-stock items match this profile. Sync your Tally export first or check the inventory page.',
        400,
      );
    }
    console.log(`[suggest] ✓ ${stock.length} in-stock items match profile`);

    // 4) Trim per-category to control token usage
    const trimmed = trimByCategory(stock, 12);
    console.log(`[suggest] ✓ trimmed to ${trimmed.length} items for AI context`);

    // 5) Build prompts + call Gemini
    const systemPrompt = buildSystemPrompt();
    const userPrompt = buildUserPrompt({
      profile: payload.profile,
      budget: payload.budget,
      notes: payload.notes,
      inventory: trimmed,
    });

    let geminiResult;
    try {
      geminiResult = await callGemini({ systemPrompt, userPrompt });
    } catch (e: any) {
      return jsonError(`AI call failed: ${e.message}`, 502, e);
    }
    console.log(
      `[suggest] ✓ Gemini responded in ${geminiResult.durationMs}ms (${geminiResult.attempts} attempt(s))`,
    );

    // 6) Parse + validate JSON
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(cleanJsonString(geminiResult.text));
    } catch (e: any) {
      return jsonError(
        'AI returned malformed JSON. This is rare with responseMimeType=json — try again.',
        502,
        { rawTextPreview: geminiResult.text.slice(0, 500), error: e.message },
      );
    }

    let validated;
    try {
      validated = SuggestionResponseSchema.parse(parsedJson);
    } catch (e: any) {
      return jsonError(
        'AI response failed schema validation',
        502,
        { issues: e?.errors, raw: parsedJson },
      );
    }

    // 7) Cross-check against actual inventory & normalize
    const inventoryById = new Map(
      trimmed.map((item) => [
        item.id,
        { item_name: item.item_name, price: item.price, quantity: item.quantity },
      ]),
    );
    const issues = crossCheckAgainstInventory(validated, inventoryById);
    const normalized = normalizeAgainstInventory(validated, inventoryById);

    if (issues.length > 0) {
      console.warn('[suggest] cross-check warnings:', issues);
    }

    console.log(`[suggest] ✅ done — ${normalized.items.length} items, total ₹${normalized.total_price}`);

    return NextResponse.json({
      ok: true,
      suggestion: normalized,
      meta: {
        candidate_items: trimmed.length,
        ai_model: geminiResult.model,
        ai_attempts: geminiResult.attempts,
        ai_duration_ms: geminiResult.durationMs,
        validation_warnings: issues,
      },
    });
  } catch (e: any) {
    return jsonError('Unexpected server error', 500, e);
  }
}
