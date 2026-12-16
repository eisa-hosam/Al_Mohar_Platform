import {useEffect, useState} from 'react';

interface CelebrationBurstProps {
  triggerKey: number;
  label?: string;
}

const CONFETTI_PIECES = Array.from({length: 28}, (_, i) => {
  const angle = -135 + (i / 27) * 90 + (i % 3) * 7;
  const dist = 90 + (i % 5) * 34;
  const rad = (angle * Math.PI) / 180;
  const tx = Math.round(Math.cos(rad) * dist);
  const ty = Math.round(Math.sin(rad) * dist - 20);
  const rot = (i % 2 === 0 ? 1 : -1) * (140 + (i % 4) * 75);
  const colors = [
    '#F59E0B',
    '#10B981',
    '#38BDF8',
    '#F97316',
    '#EAB308',
    '#2DD4BF',
  ];
  return {
    id: i,
    tx,
    ty,
    rot,
    delay: (i % 6) * 28,
    size: 6 + (i % 3) * 3,
    color: colors[i % colors.length],
    isCircle: i % 4 === 0,
  };
});

export default function CelebrationBurst({
  triggerKey,
  label,
}: CelebrationBurstProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (triggerKey <= 0) return;
    setVisible(true);
    const timer = window.setTimeout(() => {
      setVisible(false);
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [triggerKey]);

  if (!visible) return null;

  return (
    <div
      aria-live="polite"
      className="no-print pointer-events-none fixed inset-0 z-[70] flex items-center justify-center overflow-hidden"
    >
      <div key={triggerKey} className="relative flex items-center justify-center">
        {CONFETTI_PIECES.map((piece) => (
          <span
            key={piece.id}
            aria-hidden="true"
            className="animate-confetti-piece absolute block"
            style={
              {
                width: `${piece.size}px`,
                height: piece.isCircle ? `${piece.size}px` : `${piece.size * 1.45}px`,
                borderRadius: piece.isCircle ? '9999px' : '2px',
                backgroundColor: piece.color,
                animationDelay: `${piece.delay}ms`,
                '--tx': `${piece.tx}px`,
                '--ty': `${piece.ty}px`,
                '--rot': `${piece.rot}deg`,
              } as React.CSSProperties
            }
          />
        ))}
        {label && (
          <div className="animate-pop-in rounded-2xl border border-[var(--theme-accent)]/45 bg-[var(--theme-surface)]/95 px-5 py-2.5 text-sm font-bold text-[var(--theme-accent-light)] shadow-xl backdrop-blur-md">
            {label}
          </div>
        )}
      </div>
    </div>
  );
}
