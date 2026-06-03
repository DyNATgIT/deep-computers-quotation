/**
 * Tiny vanilla-JS confetti burst. ~40 colored particles, brand gradient palette.
 * Inspired by the celebration moments in interactive sites (Unseen, Audemars).
 * No dependencies. Auto-cleans up after 2s.
 */

const BRAND_COLORS = ['#E53935', '#7E57C2', '#1E88E5', '#06B6D4', '#10B981', '#F59E0B'];

export function celebrate(originX?: number, originY?: number) {
  if (typeof window === 'undefined') return;
  // Respect reduced motion preference
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const cx = originX ?? window.innerWidth / 2;
  const cy = originY ?? window.innerHeight / 3;

  const container = document.createElement('div');
  container.style.cssText = `
    position: fixed; left: 0; top: 0; width: 100vw; height: 100vh;
    pointer-events: none; z-index: 9999; overflow: hidden;
  `;
  document.body.appendChild(container);

  const PARTICLE_COUNT = 36;
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const p = document.createElement('div');
    const color = BRAND_COLORS[Math.floor(Math.random() * BRAND_COLORS.length)];
    const size = 6 + Math.random() * 6;
    const shape = Math.random() > 0.5 ? '50%' : '2px';
    const angle = (Math.PI * 2 * i) / PARTICLE_COUNT + (Math.random() - 0.5) * 0.4;
    const speed = 180 + Math.random() * 220;
    const dx = Math.cos(angle) * speed;
    const dy = Math.sin(angle) * speed - 80;       // slight upward bias
    const rotEnd = (Math.random() - 0.5) * 720;
    const duration = 900 + Math.random() * 700;

    p.style.cssText = `
      position: absolute;
      left: ${cx}px; top: ${cy}px;
      width: ${size}px; height: ${size}px;
      background: ${color};
      border-radius: ${shape};
      box-shadow: 0 2px 8px rgba(15,23,42,0.15);
      transform: translate(-50%, -50%);
      will-change: transform, opacity;
      opacity: 1;
    `;
    container.appendChild(p);

    p.animate(
      [
        { transform: 'translate(-50%, -50%) rotate(0deg)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 200}px)) rotate(${rotEnd}deg)`, opacity: 0 },
      ],
      {
        duration,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
        fill: 'forwards',
      },
    );
  }

  setTimeout(() => container.remove(), 2000);
}
