import type {PlatformTheme} from './types';

function hexToRgb(hex: string): {r: number; g: number; b: number} | null {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return null;
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
  return {r, g, b};
}

function getRelativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return (
    0.2126 * toLinear(rgb.r) +
    0.7152 * toLinear(rgb.g) +
    0.0722 * toLinear(rgb.b)
  );
}

export function applyPlatformTheme(theme: PlatformTheme): void {
  const root = document.documentElement;
  root.style.setProperty('--theme-bg', theme.bg);
  root.style.setProperty('--theme-bg-secondary', theme.bgSecondary);
  root.style.setProperty('--theme-surface', theme.surface);
  root.style.setProperty('--theme-card', theme.card);
  root.style.setProperty('--theme-accent', theme.accent);
  root.style.setProperty('--theme-accent-light', theme.accentLight);
  root.style.setProperty('--theme-text', theme.text);
  root.style.setProperty('--theme-text-muted', theme.textMuted);

  const accentLum = getRelativeLuminance(theme.accent);
  const accentContrast = accentLum > 0.36 ? '#1E293B' : '#ffffff';
  root.style.setProperty('--theme-accent-contrast', accentContrast);

  const isModernClassic = theme.presetId === 'modern-classic';
  root.style.setProperty('--theme-cta', isModernClassic ? '#F97316' : theme.accent);
  root.style.setProperty(
    '--theme-cta-hover',
    isModernClassic ? '#EA580C' : theme.accent,
  );
  root.style.setProperty(
    '--theme-cta-contrast',
    isModernClassic ? '#ffffff' : accentContrast,
  );

  const bgLum = getRelativeLuminance(theme.bg);
  const dangerColor = bgLum > 0.45 ? '#b3261e' : '#f28b82';
  root.style.setProperty('--theme-danger', dangerColor);
}
