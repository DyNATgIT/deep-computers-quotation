/**
 * Canonical component categories used everywhere:
 *  - Tally parser → categorizes raw item names into these
 *  - AI engine → fills a quotation slot-by-slot
 *  - PDF generator → renders rows in this order
 */
export const SLOTS = [
  'LAPTOP',
  'PROCESSOR',
  'MOTHERBOARD',
  'RAM',
  'SSD',
  'HDD',
  'GRAPHIC CARD',
  'CABINET',
  'SMPS',
  'MONITOR',
  'KEYBOARD',
  'MOUSE',
  'SPEAKER',      // legacy — kept for old data; hidden from new dropdowns
  'LIQUID COOLER',
  'UPS',
  'PRINTER',
  'DVD WRITER',
  'OTHER',
] as const;

export type Slot = (typeof SLOTS)[number];

export interface InventoryRow {
  id?: string;
  item_name: string;
  category: Slot | null;
  brand: string | null;
  price: number;
  quantity: number;
  unit?: string | null;
  hsn_code?: string | null;
  last_synced_at?: string;
}

export interface ParsedTallyRow {
  item_name: string;
  category: Slot | null;
  brand: string | null;
  price: number;
  quantity: number;
  unit: string;
  /** Issues found while parsing — surfaced in the preview UI */
  warnings: string[];
  /** True if this row will be skipped (missing required fields) */
  skip: boolean;
}

export interface SyncResult {
  inserted: number;
  updated: number;
  skipped: number;
  total: number;
  errors: string[];
}
