import {
  CUSTOMIZER_CATALOG,
  DEFAULT_SITE_CUSTOMIZATION,
  THEME_PRESETS,
  type SiteCustomizationConfig,
} from '../shared/customization';

export { CUSTOMIZER_CATALOG, DEFAULT_SITE_CUSTOMIZATION, THEME_PRESETS };

export function applyCustomizationTokens(config: SiteCustomizationConfig): void {
  const root = document.documentElement;
  const { colors, typography } = config;

  root.style.setProperty('--color-bg', colors.bgColor);
  root.style.setProperty('--color-surface', colors.surfaceColor);
  root.style.setProperty('--color-ink', colors.inkColor);
  root.style.setProperty('--color-ink-muted', colors.mutedInkColor);
  root.style.setProperty('--color-border', colors.borderColor);
  root.style.setProperty('--color-accent', colors.accentColor);
  root.style.setProperty('--color-orange', colors.ballPrimaryColor);
  root.style.setProperty('--color-blue', colors.ballSecondaryColor);
  root.style.setProperty('--color-red', colors.ballAccentColor);

  const displayMap: Record<string, string> = {
    'plus-jakarta': "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
    'instrument-serif': "'Instrument Serif', Georgia, serif",
    'space-mono': "'Space Mono', ui-monospace, monospace",
    'jetbrains-mono': "'JetBrains Mono', Menlo, monospace",
  };
  const monoMap: Record<string, string> = {
    'jetbrains-mono': "'JetBrains Mono', Menlo, monospace",
    'space-mono': "'Space Mono', ui-monospace, monospace",
  };

  const displayFont = displayMap[typography.displayFont] ?? displayMap['plus-jakarta'];
  const monoFont = monoMap[typography.monoFont] ?? monoMap['jetbrains-mono'];
  const bossMap: Record<string, string> = {
    'site-display': displayFont,
    'site-mono': monoFont,
    'instrument-serif': "'Instrument Serif', Georgia, serif",
    'space-mono': "'Space Mono', ui-monospace, monospace",
  };

  root.style.setProperty('--font-display', displayFont);
  root.style.setProperty('--font-body', displayFont);
  root.style.setProperty('--font-mono', monoFont);
  root.style.setProperty('--font-boss', bossMap[typography.bossFont ?? 'site-display'] ?? displayFont);
  root.style.setProperty('--bio-font-size', `${typography.heroScaleRem}rem`);
  root.style.setProperty('--subpage-gutter', `${typography.gridGutterPx}px`);
  root.style.setProperty(
    '--site-wallpaper-opacity',
    String(config.layout.wallpaperOpacity ?? 0.48)
  );
  window.dispatchEvent(new CustomEvent('portfolio:customization-updated', { detail: config }));
}
