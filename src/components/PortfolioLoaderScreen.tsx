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

export function reportLoaderProgress(detail: {
  pct?: number;
  label?: string;
  colors?: LoaderThemeColors;
  ready?: boolean;
}): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('portfolio:loader-progress', { detail }));
}

export function preloadImagesWithProgress(
  urls: string[],
  onProgress: (loaded: number, total: number) => void,
  timeoutMs = 5500
): Promise<void> {
  const unique = Array.from(new Set(urls.filter(Boolean)));
  if (unique.length === 0) {
    onProgress(1, 1);
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    let settled = 0;
    let finished = false;
    const total = unique.length;

    const finish = () => {
      if (finished) return;
      finished = true;
      resolve();
    };

    const timer = window.setTimeout(finish, timeoutMs);

    const markOne = () => {
      settled += 1;
      onProgress(settled, total);
      if (settled >= total) {
        window.clearTimeout(timer);
        finish();
      }
    };

    for (const url of unique) {
      const img = new Image();
      img.onload = markOne;
      img.onerror = markOne;
      img.src = url;
    }
  });
}

interface PortfolioLoaderScreenProps {
  onFadeComplete?: () => void;
}

export const PortfolioLoaderScreen: React.FC<PortfolioLoaderScreenProps> = ({
  onFadeComplete,
}) => {
  const [palette, setPalette] = useState<LoaderThemeColors>(() => readLoaderThemeCache());
  const [pct, setPct] = useState(8);
  const [ready, setReady] = useState(false);
  const [label, setLabel] = useState('INITIALIZING PORTFOLIO ARCHIVE');
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const onProgress = (e: Event) => {
      const detail = (
        e as CustomEvent<{
          pct?: number;
          label?: string;
          colors?: LoaderThemeColors;
          ready?: boolean;
        }>
      ).detail;
      if (!detail) return;
      if (detail.colors) {
        setPalette(detail.colors);
        saveLoaderThemeCache(detail.colors);
      }
      if (detail.label) setLabel(detail.label);
      if (typeof detail.pct === 'number') {
        // Monotonic: never go backwards to 0
        setPct((prev) => Math.max(prev, Math.min(100, detail.pct!)));
      }
      if (detail.ready) {
        setPct(100);
        setReady(true);
      }
    };
    window.addEventListener('portfolio:loader-progress', onProgress);
    return () => window.removeEventListener('portfolio:loader-progress', onProgress);
  }, []);

  useEffect(() => {
    if (ready) return;
    const id = window.setInterval(() => {
      setPct((prev) => (prev < 24 ? Math.min(24, prev + 2) : prev));
    }, 90);
    return () => window.clearInterval(id);
  }, [ready]);

  useEffect(() => {
    if (!ready || pct < 100) return;
    const t1 = window.setTimeout(() => setFadingOut(true), 120);
    const t2 = window.setTimeout(() => onFadeComplete?.(), 540);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [ready, pct, onFadeComplete]);

  const roundedPct = Math.round(pct);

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
        transition: 'opacity 420ms cubic-bezier(0.22, 1, 0.36, 1), background-color 280ms ease',
      }}
    >
      <div style={{ width: 'min(360px, 86vw)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'baseline',
            fontFamily: "var(--font-mono, 'JetBrains Mono', 'Space Mono', monospace)",
            fontSize: '11px',
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
          }}
        >
          <span style={{ opacity: 0.78 }}>{roundedPct >= 100 ? 'READY' : label}</span>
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
              transition: 'width 140ms ease-out',
            }}
          />
        </div>
      </div>
    </div>
  );
};
