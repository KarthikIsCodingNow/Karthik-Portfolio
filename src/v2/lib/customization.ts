import {
  CUSTOMIZER_CATALOG,
  DEFAULT_SITE_CUSTOMIZATION,
  THEME_PRESETS,
  type SiteCustomizationConfig,
} from '../shared/customization';

export { CUSTOMIZER_CATALOG, DEFAULT_SITE_CUSTOMIZATION, THEME_PRESETS };

const UNIFIED_SF_STACK =
  "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', 'Helvetica Neue', Helvetica, Arial, sans-serif";

export function getV2CustomizationCssVars(config: SiteCustomizationConfig): Record<string, string> {
  const { colors, typography } = config;
  const displayMap: Record<string, string> = {
    'sf-pro': UNIFIED_SF_STACK,
    'plus-jakarta': UNIFIED_SF_STACK,
    inter: UNIFIED_SF_STACK,
    'instrument-serif': "'Instrument Serif', Georgia, serif",
    'cormorant-garamond': "'Cormorant Garamond', Georgia, serif",
    'archivo-black': "'Archivo Black', Impact, sans-serif",
    'space-mono': UNIFIED_SF_STACK,
    'jetbrains-mono': UNIFIED_SF_STACK,
  };
  const monoMap: Record<string, string> = {
    'sf-pro': UNIFIED_SF_STACK,
    'jetbrains-mono': UNIFIED_SF_STACK,
    'space-mono': UNIFIED_SF_STACK,
    'ibm-plex-mono': UNIFIED_SF_STACK,
  };

  const displayFont = displayMap[typography.displayFont] ?? UNIFIED_SF_STACK;
  const monoFont = monoMap[typography.monoFont] ?? UNIFIED_SF_STACK;
  const bossMap: Record<string, string> = {
    'sf-pro': UNIFIED_SF_STACK,
    'site-display': displayFont,
    'site-mono': monoFont,
    'instrument-serif': displayFont,
    'space-mono': displayFont,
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
    '--font-boss': bossMap[typography.bossFont ?? 'sf-pro'] ?? displayFont,
    '--bio-font-size': `${typography.heroScaleRem}rem`,
    '--subpage-gutter': `${typography.gridGutterPx}px`,
  };
}

export function applyCustomizationTokens(config: SiteCustomizationConfig): void {
  const root = document.documentElement;
  const vars = getV2CustomizationCssVars(config);
  for (const [k, v] of Object.entries(vars)) {
    root.style.setProperty(k, v);
  }
}
