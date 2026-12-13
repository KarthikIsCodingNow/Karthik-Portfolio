import React, { useEffect, useState } from 'react';

export interface LoaderThemeColors {
  bg: string;
  ink: string;
  accent: string;
  surface?: string;
}

const THEME_CACHE_KEY = 'kg_loader_theme_v1';

export function saveLoaderThemeCache(colors: LoaderThemeColors): void {
  try {
    localStorage.setItem(THEME_CACHE_KEY, JSON.stringify(colors));
  } catch {
    // Ignore storage errors
  }
}

export function readLoaderThemeCache(): LoaderThemeColors {
  try {
    const raw = localStorage.getItem(THEME_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LoaderThemeColors>;
      if (parsed.bg && parsed.ink && parsed.accent) {
        return {
          bg: parsed.bg,
          ink: parsed.ink,
          accent: parsed.accent,
          surface: parsed.surface,
        };
      }
    }
  } catch {
    // Ignore storage errors
  }
  return {
    bg: '#161616',
    ink: '#ededed',
    accent: '#ff6100',
    surface: '#1c1c1c',
  };
}

interface PortfolioLoaderScreenProps {
  ready?: boolean;
  colors?: LoaderThemeColors;
  label?: string;
  onFadeComplete?: () => void;
}

export const PortfolioLoaderScreen: React.FC<PortfolioLoaderScreenProps> = ({
  ready = false,
  colors,
  label = 'INITIALIZING PORTFOLIO ARCHIVE',
  onFadeComplete,
}) => {
  const palette = colors ?? readLoaderThemeCache();
  const [pct, setPct] = useState(12);
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    let raf = 0;
    let cancelled = false;
    const start = performance.now();

    const step = (now: number) => {
      if (cancelled) return;
      const elapsed = now - start;
      setPct((prev) => {
        if (ready) {
          const next = Math.min(100, prev + Math.max(4, (100 - prev) * 0.24));
          return next >= 99.4 ? 100 : next;
        }
        // Smooth asymptotic climb up to 88% while waiting for data & fonts
        const target = Math.min(88, 12 + 76 * (1 - Math.exp(-elapsed / 650)));
        return Math.max(prev, target);
      });
      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [ready]);

  useEffect(() => {
    if (!ready || pct < 100) return;
    const t1 = window.setTimeout(() => setFadingOut(true), 120);
    const t2 = window.setTimeout(() => onFadeComplete?.(), 520);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [ready, pct, onFadeComplete]);

  const roundedPct = Math.round(pct);
  const stageText =
    roundedPct >= 100
      ? 'READY'
      : roundedPct >= 80
        ? 'CALIBRATING CANVAS & FONTS'
        : roundedPct >= 45
          ? 'WARMING MEDIA ASSETS'
          : label;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        background: palette.bg,
        color: palette.ink,
        opacity: fadingOut ? 0 : 1,
        pointerEvents: fadingOut ? 'none' : 'auto',
        transition: 'opacity 400ms cubic-bezier(0.22, 1, 0.36, 1), background-color 280ms ease',
      }}
    >
      <div style={{ width: 'min(360px, 86vw)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'baseline',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: '11px',
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
          }}
        >
          <span style={{ opacity: 0.78 }}>{stageText}</span>
          <span style={{ fontWeight: 700, color: palette.accent }}>{roundedPct}%</span>
        </div>

        <div
          style={{
            width: '100%',
            height: '6px',
            borderRadius: '9999px',
            background: 'rgba(128, 128, 128, 0.22)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${roundedPct}%`,
              height: '100%',
              borderRadius: '9999px',
              background: palette.accent,
              transition: 'width 90ms linear',
            }}
          />
        </div>
      </div>
    </div>
  );
};
