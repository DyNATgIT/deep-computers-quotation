'use client';

import clsx from 'clsx';
import { slotColor } from '@/lib/slot-colors';

interface Props {
  slot: string | null | undefined;
  size?: 'sm' | 'md';
  showDot?: boolean;
  className?: string;
}

/**
 * Color-coded category pill. Inspired by My Mind — color = quick category recognition.
 */
export default function SlotPill({ slot, size = 'sm', showDot = true, className }: Props) {
  const c = slotColor(slot);
  const display = slot ?? 'UNSET';

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 font-semibold tracking-wider uppercase border',
        size === 'sm'
          ? 'text-[10px] px-2 py-0.5 rounded-full'
          : 'text-xs px-2.5 py-1 rounded-md',
        c.bg, c.text, c.border,
        className,
      )}
    >
      {showDot && <span className={clsx('w-1.5 h-1.5 rounded-full', c.dot)} />}
      {display}
    </span>
  );
}
