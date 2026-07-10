import { z } from 'zod';
import { SLOTS } from '@/types/inventory';

/**
 * Slot value coercion — accepts any string, maps unknown values to 'OTHER'.
 * Defensive: if the SLOTS enum ever loses a value (e.g. legacy SPEAKER),
 * previously-saved AI responses that reference it will still validate.
 */
const SlotEnum = z.preprocess(
  (val) => {
    if (typeof val !== 'string') return val;
    const upper = val.toUpperCase().trim();
    return (SLOTS as readonly string[]).includes(upper) ? upper : 'OTHER';
  },
  z.enum(SLOTS),
);

export const SuggestedItemSchema = z.object({
  slot: SlotEnum,
  item_name: z.string().nullable(),
  inventory_id: z.string().nullable(),
  unit_price: z.number().nonnegative(),
  quantity: z.number().int().min(0),
  reason: z.string(),
  warning: z.string().nullable().optional(),
});

export const SuggestionResponseSchema = z.object({
  configuration_name: z.string(),
  items: z.array(SuggestedItemSchema),
  total_price: z.number().nonnegative(),
  expert_note: z.string(),
  empty_slots: z.array(SlotEnum),
  has_compromises: z.boolean(),
});

export type SuggestionResponseParsed = z.infer<typeof SuggestionResponseSchema>;

/**
 * Strip common LLM artifacts that break JSON.parse:
 *  - ```json ... ``` code fences
 *  - leading/trailing prose
 *  - trailing commas
 */
export function cleanJsonString(raw: string): string {
  let s = raw.trim();

  // Strip ```json ... ``` or ``` ... ``` fences
  const fenceMatch = s.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenceMatch) s = fenceMatch[1].trim();

  // If still has prose before/after, extract the largest {...} block
  const first = s.indexOf('{');
  const last = s.lastIndexOf('}');
  if (first >= 0 && last > first) {
    s = s.slice(first, last + 1);
  }

  // Remove trailing commas before } or ]
  s = s.replace(/,(\s*[}\]])/g, '$1');

  return s;
}

/**
 * Cross-check the AI's suggestions against the inventory we sent.
 * Returns a list of issues — empty array means clean.
 */
export function crossCheckAgainstInventory(
  response: SuggestionResponseParsed,
  inventoryById: Map<string, { item_name: string; price: number; quantity: number }>,
): string[] {
  const issues: string[] = [];

  for (const item of response.items) {
    // Skip empty slots — those are intentional
    if (item.item_name === null || item.inventory_id === null) continue;

    const inv = inventoryById.get(item.inventory_id);
    if (!inv) {
      issues.push(
        `Hallucinated ID for slot ${item.slot}: "${item.inventory_id}" not in inventory`,
      );
      continue;
    }
    if (inv.item_name !== item.item_name) {
      issues.push(
        `Name mismatch for ${item.slot}: AI said "${item.item_name}" but inventory id ${item.inventory_id} is "${inv.item_name}"`,
      );
    }
    if (item.quantity > inv.quantity) {
      issues.push(
        `Over-quantity for ${item.slot}: AI asked for ${item.quantity}, only ${inv.quantity} in stock`,
      );
    }
    // Price drift > 5% is suspicious (AI maybe invented a price)
    if (inv.price > 0 && Math.abs(item.unit_price - inv.price) / inv.price > 0.05) {
      issues.push(
        `Price drift for ${item.slot}: AI used ₹${item.unit_price}, inventory says ₹${inv.price}`,
      );
    }
  }

  return issues;
}

/**
 * After validation, replace any drifted prices/names with the canonical
 * inventory values so the quotation is always correct.
 */
export function normalizeAgainstInventory(
  response: SuggestionResponseParsed,
  inventoryById: Map<string, { item_name: string; price: number; quantity: number }>,
): SuggestionResponseParsed {
  const items = response.items.map((item) => {
    if (!item.inventory_id) return item;
    const inv = inventoryById.get(item.inventory_id);
    if (!inv) return item;
    return {
      ...item,
      item_name: inv.item_name,        // canonical name
      unit_price: inv.price,           // canonical price
      quantity: Math.min(item.quantity, inv.quantity),
    };
  });

  const total_price = items.reduce(
    (sum, i) => sum + (i.inventory_id ? i.unit_price * i.quantity : 0),
    0,
  );

  return { ...response, items, total_price };
}
