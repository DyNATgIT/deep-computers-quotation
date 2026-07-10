import type { Slot } from '@/types/inventory';
import type { CustomerProfile } from '@/types/suggestion';

/**
 * Per profile, which slots are RELEVANT.
 * The AI only receives stock for these categories — saves a LOT of tokens
 * (and prevents the AI from suggesting a printer for a gaming build).
 *
 * Note: LAPTOP is included in profiles where a laptop is a sensible
 * alternative to a desktop build (office, student, video editing).
 * Gaming sometimes uses gaming laptops but most enthusiasts prefer desktop.
 */
const RELEVANT_SLOTS: Record<CustomerProfile, Slot[]> = {
  OFFICE: [
    'LAPTOP',
    'PROCESSOR', 'MOTHERBOARD', 'RAM', 'SSD', 'HDD',
    'CABINET', 'SMPS', 'MONITOR', 'KEYBOARD', 'MOUSE', 'UPS', 'OTHER',
  ],
  GAMING: [
    'LAPTOP',
    'PROCESSOR', 'MOTHERBOARD', 'RAM', 'SSD', 'HDD', 'GRAPHIC CARD',
    'CABINET', 'SMPS', 'MONITOR', 'KEYBOARD', 'MOUSE', 'LIQUID COOLER', 'OTHER',
  ],
  VIDEO_EDITING: [
    'LAPTOP',
    'PROCESSOR', 'MOTHERBOARD', 'RAM', 'SSD', 'HDD', 'GRAPHIC CARD',
    'CABINET', 'SMPS', 'MONITOR', 'KEYBOARD', 'MOUSE', 'UPS', 'OTHER',
  ],
  STUDENT: [
    'LAPTOP',
    'PROCESSOR', 'MOTHERBOARD', 'RAM', 'SSD', 'HDD',
    'CABINET', 'SMPS', 'MONITOR', 'KEYBOARD', 'MOUSE', 'OTHER',
  ],
  WORKSTATION: [
    'LAPTOP',
    'PROCESSOR', 'MOTHERBOARD', 'RAM', 'SSD', 'HDD', 'GRAPHIC CARD',
    'CABINET', 'SMPS', 'MONITOR', 'KEYBOARD', 'MOUSE', 'UPS', 'OTHER',
  ],
  // CUSTOM = send everything; let the AI decide
  CUSTOM: [
    'LAPTOP',
    'PROCESSOR', 'MOTHERBOARD', 'RAM', 'SSD', 'HDD', 'GRAPHIC CARD',
    'CABINET', 'SMPS', 'MONITOR', 'KEYBOARD', 'MOUSE', 'LIQUID COOLER',
    'UPS', 'PRINTER', 'DVD WRITER', 'OTHER',
  ],
};

export function relevantSlotsFor(profile: CustomerProfile): Slot[] {
  return RELEVANT_SLOTS[profile];
}

/**
 * Trim large categories to the top N items by price (cheapest + most expensive
 * + a midrange sample), so we don't blow up the context window when there are
 * 200 RAM SKUs.
 */
export function trimByCategory<T extends { category: string | null; price: number }>(
  items: T[],
  maxPerCategory: number = 12,
): T[] {
  const byCat = new Map<string, T[]>();
  for (const item of items) {
    const key = item.category ?? '__uncategorized__';
    if (!byCat.has(key)) byCat.set(key, []);
    byCat.get(key)!.push(item);
  }

  const out: T[] = [];
  for (const [, arr] of byCat) {
    if (arr.length <= maxPerCategory) {
      out.push(...arr);
      continue;
    }
    const sorted = [...arr].sort((a, b) => a.price - b.price);
    const third = Math.floor(maxPerCategory / 3);
    const cheap = sorted.slice(0, third);
    const expensive = sorted.slice(-third);
    const midStart = Math.floor((sorted.length - (maxPerCategory - 2 * third)) / 2);
    const mid = sorted.slice(midStart, midStart + (maxPerCategory - 2 * third));
    out.push(...cheap, ...mid, ...expensive);
  }
  return out;
}
