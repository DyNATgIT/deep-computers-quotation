/**
 * Color palette per inventory slot.
 *
 * Each component category gets a distinct hue so the eye can scan a
 * 14-row quotation table by color alone — you spot the GPU row without
 * reading any text. Tiny dot accents only; doesn't dominate the design.
 *
 * Inspired by My Mind (https://mymind.com) — categorize info by intent.
 */
import type { Slot } from '@/types/inventory';

export interface SlotColor {
  /** Tailwind classes for the pill background */
  bg: string;
  /** Tailwind classes for the pill text */
  text: string;
  /** Border color */
  border: string;
  /** Solid dot color (e.g. for hover indicators) */
  dot: string;
}

// Carefully chosen — soft, distinct, no two adjacent hues clash.
// All work on white background and pass AA contrast.
export const SLOT_COLORS: Record<Slot, SlotColor> = {
  LAPTOP:        { bg: 'bg-pink-50',    text: 'text-pink-700',    border: 'border-pink-200',    dot: 'bg-pink-500'    },
  PROCESSOR:     { bg: 'bg-blue-50',    text: 'text-blue-700',    border: 'border-blue-200',    dot: 'bg-blue-500'    },
  MOTHERBOARD:   { bg: 'bg-indigo-50',  text: 'text-indigo-700',  border: 'border-indigo-200',  dot: 'bg-indigo-500'  },
  RAM:           { bg: 'bg-violet-50',  text: 'text-violet-700',  border: 'border-violet-200',  dot: 'bg-violet-500'  },
  SSD:           { bg: 'bg-cyan-50',    text: 'text-cyan-700',    border: 'border-cyan-200',    dot: 'bg-cyan-500'    },
  HDD:           { bg: 'bg-teal-50',    text: 'text-teal-700',    border: 'border-teal-200',    dot: 'bg-teal-500'    },
  'GRAPHIC CARD':{ bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', dot: 'bg-emerald-500' },
  CABINET:       { bg: 'bg-slate-50',   text: 'text-slate-700',   border: 'border-slate-200',   dot: 'bg-slate-500'   },
  SMPS:          { bg: 'bg-amber-50',   text: 'text-amber-700',   border: 'border-amber-200',   dot: 'bg-amber-500'   },
  MONITOR:       { bg: 'bg-fuchsia-50', text: 'text-fuchsia-700', border: 'border-fuchsia-200', dot: 'bg-fuchsia-500' },
  KEYBOARD:      { bg: 'bg-stone-50',   text: 'text-stone-700',   border: 'border-stone-200',   dot: 'bg-stone-500'   },
  MOUSE:         { bg: 'bg-stone-50',   text: 'text-stone-700',   border: 'border-stone-200',   dot: 'bg-stone-500'   },
  SPEAKER:       { bg: 'bg-rose-50',    text: 'text-rose-700',    border: 'border-rose-200',    dot: 'bg-rose-500'    },
  'LIQUID COOLER': { bg: 'bg-teal-50',  text: 'text-teal-700',   border: 'border-teal-200',   dot: 'bg-teal-500'   },
  UPS:           { bg: 'bg-yellow-50',  text: 'text-yellow-700',  border: 'border-yellow-200',  dot: 'bg-yellow-500'  },
  PRINTER:       { bg: 'bg-sky-50',     text: 'text-sky-700',     border: 'border-sky-200',     dot: 'bg-sky-500'     },
  'DVD WRITER':  { bg: 'bg-neutral-50', text: 'text-neutral-700', border: 'border-neutral-200', dot: 'bg-neutral-500' },
  OTHER:         { bg: 'bg-gray-50',    text: 'text-gray-600',    border: 'border-gray-200',    dot: 'bg-gray-400'    },
};

export function slotColor(slot: string | null | undefined): SlotColor {
  if (!slot || !(slot in SLOT_COLORS)) return SLOT_COLORS.OTHER;
  return SLOT_COLORS[slot as Slot];
}
