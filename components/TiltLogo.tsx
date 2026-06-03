'use client';

import Image from 'next/image';
import { useEffect, useRef } from 'react';

/**
 * Cursor-reactive floating logo. The logo subtly tilts toward the cursor.
 * Inspired by Unseen Studio + Cami Fereol's hover micro-interactions.
 * Respects `prefers-reduced-motion`.
 */
export default function TiltLogo({ size = 220 }: { size?: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const el = ref.current;
    if (!el) return;

    let rafId = 0;
    let targetX = 0, targetY = 0;
    let currentX = 0, currentY = 0;

    const onMouse = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      // Normalize cursor distance to a small tilt range (-12 to +12 deg)
      const dx = (e.clientX - cx) / window.innerWidth;
      const dy = (e.clientY - cy) / window.innerHeight;
      targetX = Math.max(-12, Math.min(12, -dy * 30));   // tilt X = cursor Y
      targetY = Math.max(-12, Math.min(12, dx * 30));    // tilt Y = cursor X
    };

    const tick = () => {
      // Smooth follow (lerp)
      currentX += (targetX - currentX) * 0.08;
      currentY += (targetY - currentY) * 0.08;
      el.style.transform = `perspective(1000px) rotateX(${currentX}deg) rotateY(${currentY}deg)`;
      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener('mousemove', onMouse, { passive: true });
    rafId = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('mousemove', onMouse);
      cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div className="relative flex justify-center" style={{ perspective: '1000px' }}>
      <div className="absolute inset-0 bg-gradient-brand opacity-30 blur-3xl rounded-full scale-75 animate-pulse-glow" />
      <div
        ref={ref}
        className="relative animate-float will-change-transform"
        style={{ transition: 'transform 0.1s ease-out' }}
      >
        <Image
          src="/dc-logo.jpg"
          alt="Deep Computers"
          width={size}
          height={size}
          className="object-contain"
          priority
        />
      </div>
    </div>
  );
}
