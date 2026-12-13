import {
  CUSTOMIZER_CATALOG,
  DEFAULT_SITE_CUSTOMIZATION,
  THEME_PRESETS,
  type SiteCustomizationConfig,
} from '../shared/customization';

export { CUSTOMIZER_CATALOG, DEFAULT_SITE_CUSTOMIZATION, THEME_PRESETS };

export function getV2CustomizationCssVars(config: SiteCustomizationConfig): Record<string, string> {
  const { colors, typography } = config;
  const displayMap: Record<string, string> = {
    'plus-jakarta': "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
    inter: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
    'instrument-serif': "'Instrument Serif', Georgia, serif",
    'cormorant-garamond': "'Cormorant Garamond', Georgia, serif",
    'archivo-black': "'Archivo Black', Impact, sans-serif",
    'space-mono': "'Space Mono', ui-monospace, monospace",
    'jetbrains-mono': "'JetBrains Mono', Menlo, monospace",
  };
  const monoMap: Record<string, string> = {
    'jetbrains-mono': "'JetBrains Mono', Menlo, monospace",
    'space-mono': "'Space Mono', ui-monospace, monospace",
    'ibm-plex-mono': "'IBM Plex Mono', ui-monospace, monospace",
  };

  const displayFont = displayMap[typography.displayFont] ?? displayMap['plus-jakarta'];
  const monoFont = monoMap[typography.monoFont] ?? monoMap['jetbrains-mono'];
  const bossMap: Record<string, string> = {
    'site-display': displayFont,
    'site-mono': monoFont,
    'instrument-serif': "'Instrument Serif', Georgia, serif",
    'space-mono': "'Space Mono', ui-monospace, monospace",
  };

  return {
    '--color-bg': colors.bgColor,
    '--color-surface': colors.surfaceColor,
    '--color-ink': colors.inkColor,
    '--color-ink-muted': colors.mutedInkColor,
    '--color-border': colors.borderColor,
    '--color-accent': colors.accentColor,
    '--color-orange': colors.ballPrimaryColor,
    '--color-blue': colors.ballSecondaryColor,
    '--color-red': colors.ballAccentColor,
    '--font-display': displayFont,
    '--font-body': displayFont,
    '--font-mono': monoFont,
    '--font-boss': bossMap[typography.bossFont ?? 'site-display'] ?? displayFont,
    '--bio-font-size': `${typography.heroScaleRem}rem`,
    '--subpage-gutter': `${typography.gridGutterPx}px`,
    '--site-wallpaper-opacity': String(config.layout.wallpaperOpacity ?? 0.48),
  };
}

export function applyCustomizationTokens(config: SiteCustomizationConfig): void {
  const root = document.documentElement;
  const vars = getV2CustomizationCssVars(config);
  for (const [prop, val] of Object.entries(vars)) {
    root.style.setProperty(prop, val);
  }
  window.dispatchEvent(new CustomEvent('portfolio:customization-updated', { detail: config }));
}
