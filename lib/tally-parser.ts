/**
 * Tally Prime Excel Parser
 * --------------------------------------------------------------
 * TallyPrime "Stock Summary → Export to Excel" produces a sheet
 * that is NOT a clean table. It typically looks like:
 *
 *   Row 1:  [Company Name spanning all cols]
 *   Row 2:  [Stock Summary]
 *   Row 3:  [1-Apr-2025 to 31-Mar-2026]
 *   Row 4:  (blank)
 *   Row 5:  [Particulars | Quantity | Rate | Value]   <-- real header
 *   Row 6+: data rows
 *   Last:   [Grand Total | ... ]
 *
 * This parser:
 *   1. Auto-detects the real header row
 *   2. Normalises Tally's quirky column names ("Particulars", "Closing Qty"…)
 *   3. Strips group/total rows
 *   4. Returns clean ParsedTallyRow[] with per-row warnings
 */

import * as XLSX from 'xlsx';
import type { ParsedTallyRow, Slot } from '@/types/inventory';
import { detectBrand, detectCategory } from './categorizer';

// ----- Column aliases (lowercased, trimmed) ------------------------
const COL_ALIASES: Record<keyof ColumnMap, string[]> = {
  item_name: [
    'item name', 'particulars', 'name of item', 'stock item',
    'item', 'description',
  ],
  quantity: [
    'quantity', 'qty', 'closing qty', 'closing quantity',
    'closing balance', 'closing stock', 'balance',
  ],
  rate: [
    'rate', 'price', 'unit price', 'cost', 'mrp', 'sale price',
  ],
  value: [
    'value', 'amount', 'total', 'closing value',
  ],
  unit: [
    'unit', 'uom', 'units',
  ],
  hsn: [
    'hsn', 'hsn code', 'hsn/sac',
  ],
};

interface ColumnMap {
  item_name: number;
  quantity: number;
  rate: number;
  value: number;
  unit: number;
  hsn: number;
}

const REQUIRED_COLS: (keyof ColumnMap)[] = ['item_name', 'quantity'];

// ----- Helpers -----------------------------------------------------

function norm(s: unknown): string {
  return String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Tally exports quantities like "5 NOS" or "10.000 PCS".
 * Extract the numeric part; return 0 if unparseable.
 */
function parseQuantity(raw: unknown): { qty: number; unit: string } {
  if (raw === null || raw === undefined || raw === '') return { qty: 0, unit: '' };
  if (typeof raw === 'number') return { qty: raw, unit: '' };
  const s = String(raw).trim();
  const m = s.match(/(-?[\d,]+(?:\.\d+)?)\s*([A-Za-z]+)?/);
  if (!m) return { qty: 0, unit: '' };
  const qty = parseFloat(m[1].replace(/,/g, ''));
  const unit = (m[2] ?? '').toUpperCase();
  return { qty: isFinite(qty) ? qty : 0, unit };
}

function parseMoney(raw: unknown): number {
  if (raw === null || raw === undefined || raw === '') return 0;
  if (typeof raw === 'number') return raw;
  // Strip ₹, Rs., commas, "Cr"/"Dr" suffixes
  const s = String(raw).replace(/[₹$,]/g, '').replace(/\b(cr|dr)\b/gi, '').trim();
  const n = parseFloat(s);
  return isFinite(n) ? n : 0;
}

/**
 * Scan the first ~20 rows to find the header row.
 * A row is the header if at least 2 of its cells match known column aliases
 * AND the required columns (item_name, quantity) are present.
 */
function detectHeader(rows: unknown[][]): { headerRow: number; map: ColumnMap } | null {
  const maxScan = Math.min(rows.length, 25);
  for (let r = 0; r < maxScan; r++) {
    const row = rows[r] || [];
    const map: Partial<ColumnMap> = {};

    for (let c = 0; c < row.length; c++) {
      const cell = norm(row[c]);
      if (!cell) continue;
      for (const key of Object.keys(COL_ALIASES) as (keyof ColumnMap)[]) {
        if (map[key] !== undefined) continue;
        if (COL_ALIASES[key].some((alias) => cell === alias || cell.includes(alias))) {
          map[key] = c;
        }
      }
    }

    const hasAllRequired = REQUIRED_COLS.every((k) => map[k] !== undefined);
    if (hasAllRequired) {
      // Fill missing optional cols with -1
      const fullMap: ColumnMap = {
        item_name: map.item_name!,
        quantity: map.quantity!,
        rate: map.rate ?? -1,
        value: map.value ?? -1,
        unit: map.unit ?? -1,
        hsn: map.hsn ?? -1,
      };
      return { headerRow: r, map: fullMap };
    }
  }
  return null;
}

/** Rows like "Grand Total", "Opening Balance", section headers — skip. */
function isJunkRow(name: string): boolean {
  const n = name.toLowerCase().trim();
  if (!n) return true;
  return /^(grand\s*total|total|opening\s*balance|closing\s*balance|sub\s*total|primary)/i.test(n);
}

// ----- Main entry --------------------------------------------------

export interface ParseOptions {
  /** Override auto-detected sheet name */
  sheetName?: string;
  /** Treat items with quantity 0 as warnings (default true) */
  warnOnZeroStock?: boolean;
  /** If true, infer rate from value/qty when rate is missing */
  inferRateFromValue?: boolean;
}

export interface ParseReport {
  rows: ParsedTallyRow[];
  detectedHeaderRow: number;
  detectedColumns: ColumnMap;
  sheetName: string;
  fileWarnings: string[];
  stats: {
    total: number;
    valid: number;
    skipped: number;
    zeroStock: number;
    uncategorized: number;
  };
}

export async function parseTallyExcel(
  fileBuffer: ArrayBuffer,
  opts: ParseOptions = {},
): Promise<ParseReport> {
  const { warnOnZeroStock = true, inferRateFromValue = true } = opts;
  const fileWarnings: string[] = [];

  const workbook = XLSX.read(fileBuffer, { type: 'array', cellDates: false });
  const sheetName = opts.sheetName ?? workbook.SheetNames[0];
  if (!workbook.Sheets[sheetName]) {
    throw new Error(`Sheet "${sheetName}" not found. Available: ${workbook.SheetNames.join(', ')}`);
  }

  const sheet = workbook.Sheets[sheetName];
  const raw = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw: true,
    blankrows: false,
  });

  const detected = detectHeader(raw);
  if (!detected) {
    throw new Error(
      'Could not find a recognizable header row. Expected columns like ' +
      '"Item Name" / "Particulars" and "Quantity" / "Closing Qty". ' +
      'Make sure you exported from TallyPrime → Stock Summary → Export → Excel.',
    );
  }

  const { headerRow, map } = detected;
  if (map.rate === -1 && map.value === -1) {
    fileWarnings.push('No Rate or Value column found — all prices will default to 0. You\'ll need to set them manually.');
  } else if (map.rate === -1) {
    fileWarnings.push('No Rate column found — inferring rate from Value ÷ Quantity.');
  }

  const dataRows = raw.slice(headerRow + 1);
  const out: ParsedTallyRow[] = [];
  let zeroStock = 0;
  let uncategorized = 0;
  let skipped = 0;

  for (const row of dataRows) {
    const rawName = row[map.item_name];
    const item_name = String(rawName ?? '').trim();
    if (!item_name || isJunkRow(item_name)) {
      // silently drop empty/summary rows (don't count as skipped)
      continue;
    }

    const warnings: string[] = [];
    const { qty, unit: parsedUnit } = parseQuantity(row[map.quantity]);

    const rateRaw = map.rate >= 0 ? parseMoney(row[map.rate]) : 0;
    const valueRaw = map.value >= 0 ? parseMoney(row[map.value]) : 0;
    let price = rateRaw;
    if (!price && inferRateFromValue && valueRaw && qty) {
      price = valueRaw / qty;
      warnings.push(`Rate inferred from Value÷Qty: ₹${price.toFixed(2)}`);
    }

    const unit =
      (map.unit >= 0 ? String(row[map.unit] ?? '').trim() : '') ||
      parsedUnit ||
      'NOS';

    const category = detectCategory(item_name) as Slot | null;
    const brand = detectBrand(item_name);

    if (!category) {
      uncategorized++;
      warnings.push('Could not auto-detect category. You can set it manually after import.');
    }
    if (qty <= 0 && warnOnZeroStock) {
      zeroStock++;
      warnings.push('Zero stock — will not be suggested by AI until restocked.');
    }
    if (price === 0) {
      warnings.push('Price is 0 — set it before generating a quotation.');
    }

    const hsn_code = map.hsn >= 0 ? String(row[map.hsn] ?? '').trim() : '';

    out.push({
      item_name,
      category,
      brand,
      price: Math.round(price * 100) / 100,
      quantity: Math.round(qty),
      unit,
      warnings,
      skip: false,
    });
  }

  return {
    rows: out,
    detectedHeaderRow: headerRow,
    detectedColumns: map,
    sheetName,
    fileWarnings,
    stats: {
      total: out.length,
      valid: out.length - skipped,
      skipped,
      zeroStock,
      uncategorized,
    },
  };
}
