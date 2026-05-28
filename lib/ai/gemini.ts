import { GoogleGenerativeAI } from '@google/generative-ai';

/**
 * Model selection — ordered fallback chain.
 *
 * As of Q2 2026, gemini-1.5-* models are RETIRED. Current free-tier models:
 *   - gemini-2.5-flash       — recommended (10 RPM, 500 RPD free)
 *   - gemini-2.5-flash-lite  — cheapest, slightly less capable
 *
 * You can override with GEMINI_MODEL env var, e.g.:
 *   GEMINI_MODEL=gemini-2.5-flash
 *
 * If the primary model returns 404, we fall through the list automatically,
 * so the app keeps working when Google retires a model in the future.
 */
function modelChain(): string[] {
  const override = process.env.GEMINI_MODEL?.trim();
  const chain = [
    'gemini-2.5-flash',
    'gemini-2.5-flash-lite',
    'gemini-flash-latest',
  ];
  if (override) return [override, ...chain.filter((m) => m !== override)];
  return chain;
}

export interface CallOptions {
  systemPrompt: string;
  userPrompt: string;
  /** Max attempts PER MODEL before falling through to the next (default 2) */
  maxAttempts?: number;
}

export interface CallResult {
  text: string;
  model: string;
  attempts: number;
  durationMs: number;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function isModelNotFound(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /404|not found|is not supported for generateContent/i.test(msg);
}

function isPermanentAuthError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /api key|API_KEY|invalid|401|403|permission/i.test(msg);
}

/**
 * Call Gemini with:
 *   - JSON response mode (forces valid JSON output)
 *   - per-model retry with exponential backoff
 *   - automatic fallback to next model on 404 (so app survives model retirements)
 *   - low temperature (0.2) for deterministic-ish output
 */
export async function callGemini(opts: CallOptions): Promise<CallResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is missing. Get a free key at https://aistudio.google.com/apikey and add it to .env.local',
    );
  }

  const maxAttempts = opts.maxAttempts ?? 2;
  const models = modelChain();
  const start = Date.now();
  const genAI = new GoogleGenerativeAI(apiKey);

  const errors: string[] = [];

  for (const modelName of models) {
    const model = genAI.getGenerativeModel({
      model: modelName,
      systemInstruction: opts.systemPrompt,
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 4096,
        responseMimeType: 'application/json',
      },
    });

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const result = await model.generateContent(opts.userPrompt);
        const text = result.response.text();
        if (!text || text.trim().length === 0) {
          throw new Error('Empty response from Gemini');
        }
        return {
          text,
          model: modelName,
          attempts: attempt,
          durationMs: Date.now() - start,
        };
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);

        // Hard-stop on auth errors — no point retrying anything
        if (isPermanentAuthError(e)) {
          throw new Error(`Gemini auth error: ${msg}`);
        }

        // 404 / model retired → skip remaining attempts on this model, try next
        if (isModelNotFound(e)) {
          errors.push(`${modelName}: ${msg}`);
          break;
        }

        // Other errors (rate limit, transient network, etc.) → backoff & retry
        if (attempt === maxAttempts) {
          errors.push(`${modelName} (after ${attempt} attempts): ${msg}`);
          break;
        }
        await sleep(500 * Math.pow(3, attempt - 1));
      }
    }
  }

  throw new Error(
    `Gemini call failed on all models. Tried:\n${errors.map((e) => '  - ' + e).join('\n')}`,
  );
}
