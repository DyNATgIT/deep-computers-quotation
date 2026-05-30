'use client';

import Image from 'next/image';
import clsx from 'clsx';

interface LogoProps {
  size?: number;
  showWordmark?: boolean;
  showSubtitle?: boolean;
  className?: string;
  variant?: 'full' | 'mark-only';
}

export default function Logo({
  size = 36,
  showWordmark = true,
  showSubtitle = false,
  className,
  variant = 'full',
}: LogoProps) {
  return (
    <div className={clsx('flex items-center gap-3', className)}>
      {/* Logo mark — original, untouched */}
      <div
        className="relative flex-shrink-0"
        style={{ width: size, height: size }}
      >
        <Image
          src="/dc-logo.jpg"
          alt="Deep Computers"
          width={size * 2}
          height={size * 2}
          className="object-contain"
          priority
        />
      </div>

      {/* Wordmark */}
      {showWordmark && variant === 'full' && (
        <div className="leading-tight">
          <div
            className="font-extrabold tracking-[-0.025em] text-gradient"
            style={{ fontSize: size * 0.42 }}
          >
            DEEP COMPUTERS
          </div>
          {showSubtitle && (
            <div
              className="text-ink-dim font-semibold uppercase tracking-[0.18em]"
              style={{ fontSize: size * 0.22, marginTop: 2 }}
            >
              Quotation System
            </div>
          )}
        </div>
      )}
    </div>
  );
}
