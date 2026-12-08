import type { SiteCustomizationConfig } from '../shared/customization';

function parseHexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (clean.length === 6 && /^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return null;
}

function resolveColorToken(
  tokenOrHex: string | undefined,
  colors: SiteCustomizationConfig['colors'],
  fallbackHex: string
): [number, number, number] {
  const raw = (tokenOrHex || '').trim();
  const varMap: Record<string, string> = {
    'var(--color-bg)': colors.bgColor,
    'var(--color-surface)': colors.surfaceColor,
    'var(--color-ink)': colors.inkColor,
    'var(--color-ink-muted)': colors.mutedInkColor,
    'var(--color-border)': colors.borderColor,
    'var(--color-accent)': colors.accentColor,
    'var(--color-orange)': colors.ballPrimaryColor,
    'var(--color-blue)': colors.ballSecondaryColor,
    'var(--color-red)': colors.ballAccentColor,
    currentColor: colors.inkColor,
  };
  const resolved = varMap[raw] ?? raw;
  return (
    parseHexToRgb(resolved) ??
    parseHexToRgb(fallbackHex) ?? [23, 23, 23]
  );
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const chan = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * chan(r) + 0.7152 * chan(g) + 0.0722 * chan(b);
}

function wcagContrast(l1: number, l2: number): number {
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Ensures an icon foreground color maintains >= 3.8:1 contrast against the plane/circle
 * surface behind it; otherwise flips automatically to crisp ink or ivory/off-white.
 */
export function ensureIconContrast(
  preferredFg: string,
  surfaceBg: string,
  colors: SiteCustomizationConfig['colors']
): string {
  const bgRgb = resolveColorToken(surfaceBg, colors, colors.surfaceColor);
  const fgRgb = resolveColorToken(preferredFg, colors, colors.inkColor);
  const bgLum = relativeLuminance(bgRgb);
  const fgLum = relativeLuminance(fgRgb);

  if (wcagContrast(fgLum, bgLum) >= 3.8) {
    return preferredFg;
  }

  const inkRgb = resolveColorToken(colors.inkColor, colors, '#171717');
  const inkLum = relativeLuminance(inkRgb);
  if (wcagContrast(inkLum, bgLum) >= 4.5) {
    return colors.inkColor;
  }

  return bgLum > 0.36 ? '#141418' : '#f5f4ee';
}
