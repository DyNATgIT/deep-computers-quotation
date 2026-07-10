import type { Slot } from '@/types/inventory';

/**
 * Each rule has:
 *  - slot: the canonical category
 *  - patterns: regexes (case-insensitive) — first match wins
 *
 * Order matters: more specific rules go first.
 * (e.g. "RYZEN 5 5600G PROCESSOR" must match PROCESSOR, not GRAPHIC CARD.)
 */
const RULES: { slot: Slot; patterns: RegExp[] }[] = [
  // --- Laptops (highest priority — "Lenovo ThinkPad i5" should NOT be categorized as PROCESSOR) ---
  {
    slot: 'LAPTOP',
    patterns: [
      /\blaptop\b/i,
      /\bnotebook\b/i,
      /\bultrabook\b/i,
      /\b(thinkpad|ideapad|legion|yoga|thinkbook)\b/i,           // Lenovo
      /\b(inspiron|latitude|vostro|xps|alienware|precision)\b/i, // Dell
      /\b(pavilion|envy|elitebook|probook|omen|victus|spectre)\b/i, // HP
      /\b(macbook)\b/i,                                          // Apple
      /\b(zenbook|vivobook|tuf gaming|rog (zephyrus|strix|flow))\b/i, // ASUS
      /\b(swift|aspire|nitro|predator|spin|travelmate)\b/i,      // Acer
      /\b(katana|stealth|raider|cyborg|crosshair|sword)\b/i,     // MSI laptop lines
      /\b(galaxy book)\b/i,                                      // Samsung
    ],
  },
  // --- Processors ---
  {
    slot: 'PROCESSOR',
    patterns: [
      /\b(processor|cpu)\b/i,
      /\bcore\s*i[3579]\b/i,
      /\bryzen\s*[3579]\b/i,
      /\bpentium\b|\bceleron\b|\bxeon\b|\bathlon\b/i,
      /\bi[3579]-\d{4,5}/i, // i5-12400
    ],
  },
  // --- Motherboards ---
  {
    slot: 'MOTHERBOARD',
    patterns: [
      /\b(motherboard|mainboard|mobo)\b/i,
      /\b(h\d{2,3}|b\d{2,3}|z\d{2,3}|x\d{2,3}|a\d{2,3})\s*(m|mh|m-?k|chipset)?\b/i, // H610, B660M
      /\b(asus|gigabyte|msi|asrock|biostar)\s+(prime|tuf|rog|aorus|pro)/i,
    ],
  },
  // --- RAM ---
  {
    slot: 'RAM',
    patterns: [
      /\b(ram|memory|dimm|sodimm)\b/i,
      /\b(ddr[345])\b/i,
      /\b\d+\s*gb\s*(ddr|udimm|sodimm)/i,
    ],
  },
  // --- SSD ---
  {
    slot: 'SSD',
    patterns: [
      /\bssd\b/i,
      /\bnvme\b/i,
      /\bm\.?2\b/i,
      /\b(sata|nvme)\s*ssd\b/i,
    ],
  },
  // --- HDD ---
  {
    slot: 'HDD',
    patterns: [
      /\bhdd\b/i,
      /\bhard\s*disk\b/i,
      /\b\d+\s*tb\s*(sata|hdd|barracuda|blue|black|purple|red)\b/i,
      /\bbarracuda|wd\s*(blue|black|red|purple|green)\b/i,
    ],
  },
  // --- Graphics Cards ---
  {
    slot: 'GRAPHIC CARD',
    patterns: [
      /\b(graphic|graphics|gpu|video\s*card)\b/i,
      /\b(rtx|gtx|radeon|rx)\s*\d{3,4}/i,
      /\b(nvidia|geforce)\b/i,
    ],
  },
  // --- Cabinet ---
  {
    slot: 'CABINET',
    patterns: [
      /\b(cabinet|case|chassis|tower)\b/i,
      /\b(atx|matx|micro\s*atx|itx)\s*case\b/i,
    ],
  },
  // --- SMPS / PSU ---
  {
    slot: 'SMPS',
    patterns: [
      /\b(smps|psu|power\s*supply)\b/i,
      /\b\d{3,4}\s*w(att)?\b.*\b(supply|psu|smps|gold|bronze|platinum)\b/i,
    ],
  },
  // --- Monitor ---
  {
    slot: 'MONITOR',
    patterns: [
      /\b(monitor|display|led|lcd)\b/i,
      /\b\d{2}(\.\d)?\s*(inch|"|in)\s*(monitor|display|led|lcd)?/i,
    ],
  },
  // --- Keyboard ---
  {
    slot: 'KEYBOARD',
    patterns: [/\bkeyboard\b/i, /\bkb\b/i],
  },
  // --- Mouse ---
  {
    slot: 'MOUSE',
    patterns: [/\bmouse\b/i, /\bmice\b/i],
  },
  // --- Liquid Cooler / AIO (replaces the legacy SPEAKER slot in new workflows) ---
  {
    slot: 'LIQUID COOLER',
    patterns: [
      /\bliquid\s*cooler\b/i,
      /\bwater\s*cool(er|ing)?\b/i,
      /\baio\b/i,
      /\bcpu\s*cooler\b/i,
      /\bradiator\b/i,
      // Brand + product families
      /\b(corsair)\s+(icue|h\d{2,3}i|hydro|elite|capellix)\b/i,
      /\b(nzxt)\s+kraken\b/i,
      /\barctic\s+liquid\s+freezer\b/i,
      /\blian\s*li\s+galahad\b/i,
      /\b(deepcool)\s+(lt|ls|castle|gammaxx|assassin)\b/i,
      /\bcooler\s*master\s+(master\s*liquid|ml\d{3})\b/i,
      /\basus\s+rog\s+(ryuo|ryujin)\b/i,
      /\bevga\s+clc\b/i,
      /\bthermaltake\s+(th\d{3}|water)\b/i,
      /\bmsi\s+(meg|mag)\s+coreliquid\b/i,
    ],
  },
  // --- UPS ---
  {
    slot: 'UPS',
    patterns: [/\bups\b/i, /\b(uninterruptible|battery\s*backup)\b/i],
  },
  // --- Printer ---
  {
    slot: 'PRINTER',
    patterns: [
      /\bprinter\b/i,
      /\b(laserjet|deskjet|inkjet|ecotank)\b/i,
    ],
  },
  // --- DVD ---
  {
    slot: 'DVD WRITER',
    patterns: [/\bdvd\s*(writer|drive|rw|burner)?\b/i, /\bodd\b/i],
  },
];

const BRAND_PATTERNS: { brand: string; rx: RegExp }[] = [
  { brand: 'Intel',     rx: /\bintel\b/i },
  { brand: 'AMD',       rx: /\bamd|ryzen|athlon\b/i },
  { brand: 'NVIDIA',    rx: /\b(nvidia|geforce|rtx|gtx)\b/i },
  { brand: 'ASUS',      rx: /\basus\b/i },
  { brand: 'Gigabyte',  rx: /\bgigabyte|aorus\b/i },
  { brand: 'MSI',       rx: /\bmsi\b/i },
  { brand: 'ASRock',    rx: /\basrock\b/i },
  { brand: 'Corsair',   rx: /\bcorsair\b/i },
  { brand: 'Kingston',  rx: /\bkingston|hyperx|fury\b/i },
  { brand: 'G.Skill',   rx: /\bg\.?skill\b/i },
  { brand: 'Crucial',   rx: /\bcrucial\b/i },
  { brand: 'Samsung',   rx: /\bsamsung\b/i },
  { brand: 'WD',        rx: /\bwd|western\s*digital\b/i },
  { brand: 'Seagate',   rx: /\bseagate|barracuda\b/i },
  { brand: 'HP',        rx: /\bhp|hewlett\b/i },
  { brand: 'Dell',      rx: /\bdell\b/i },
  { brand: 'Lenovo',    rx: /\blenovo\b/i },
  { brand: 'Logitech',  rx: /\blogitech\b/i },
  { brand: 'Zebronics', rx: /\bzebronics|zeb\b/i },
  { brand: 'iBall',     rx: /\biball\b/i },
  { brand: 'Cooler Master', rx: /\bcooler\s*master\b/i },
  { brand: 'Antec',     rx: /\bantec\b/i },
  { brand: 'APC',       rx: /\bapc\b/i },
  { brand: 'Microtek',  rx: /\bmicrotek\b/i },
  { brand: 'Epson',     rx: /\bepson\b/i },
  { brand: 'Canon',     rx: /\bcanon\b/i },
  { brand: 'Brother',   rx: /\bbrother\b/i },
];

export function detectCategory(itemName: string): Slot | null {
  if (!itemName) return null;
  for (const rule of RULES) {
    if (rule.patterns.some((rx) => rx.test(itemName))) return rule.slot;
  }
  return null;
}

export function detectBrand(itemName: string): string | null {
  if (!itemName) return null;
  for (const b of BRAND_PATTERNS) {
    if (b.rx.test(itemName)) return b.brand;
  }
  return null;
}
