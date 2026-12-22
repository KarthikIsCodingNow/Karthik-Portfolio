import React, { useEffect, useRef, useState } from 'react';

export interface LoaderThemeColors {
  bg: string;
  ink: string;
  accent: string;
  surface?: string;
  spherePalette?: string[];
  version?: 'v1' | 'v2';
}

export type LoaderVariant = 'bar' | 'ballpit';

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
          spherePalette: Array.isArray(parsed.spherePalette) ? parsed.spherePalette : undefined,
          version: parsed.version === 'v2' || parsed.version === 'v1' ? parsed.version : undefined,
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

interface LoaderBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  colorIdx: number;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 128,
      parseInt(clean[1] + clean[1], 16) || 128,
      parseInt(clean[2] + clean[2], 16) || 128,
    ];
  }
  if (clean.length >= 6) {
    return [
      parseInt(clean.slice(0, 2), 16) || 128,
      parseInt(clean.slice(2, 4), 16) || 128,
      parseInt(clean.slice(4, 6), 16) || 128,
    ];
  }
  return [255, 97, 0];
}

function mixRgb(a: [number, number, number], b: [number, number, number], t: number): string {
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}

const BallpitLoaderCanvas: React.FC<{ pct: number; palette: LoaderThemeColors }> = ({
  pct,
  palette,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pctRef = useRef(pct);
  const paletteRef = useRef(palette);
  pctRef.current = pct;
  paletteRef.current = palette;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };
    resize();
    window.addEventListener('resize', resize);

    const isMobile = width < 768;
    const minR = isMobile ? 18 : 24;
    const maxR = isMobile ? 34 : 48;
    const avgR = (minR + maxR) * 0.5;
    const balls: LoaderBall[] = [];

    const getColors = (): string[] => {
      const p = paletteRef.current;
      const list = p.spherePalette?.filter((c) => /^#[0-9a-fA-F]{3,8}$/.test(c)) ?? [];
      if (list.length >= 2) return list;
      return [p.accent, p.surface || p.ink, p.accent, p.ink];
    };

    const spawnBall = () => {
      const r = minR + Math.random() * (maxR - minR);
      const x = r + Math.random() * Math.max(1, width - r * 2);
      const y = -r - Math.random() * 48;
      balls.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 140,
        vy: 180 + Math.random() * 240,
        r,
        colorIdx: Math.floor(Math.random() * 12),
      });
    };

    let rafId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.004, (now - lastTs) / 1000));
      lastTs = now;

      const maxBalls = Math.max(
        70,
        Math.min(185, Math.round((width * height) / (Math.PI * avgR * avgR * 1.12)))
      );
      const targetCount = Math.ceil((Math.max(0, Math.min(100, pctRef.current)) / 100) * maxBalls);
      const spawnCap = pctRef.current >= 98 ? 8 : 4;
      let spawned = 0;
      while (balls.length < targetCount && spawned < spawnCap) {
        spawnBall();
        spawned += 1;
      }

      if (!reducedMotion) {
        const gravity = 2400;
        for (let i = 0; i < balls.length; i++) {
          const b = balls[i]!;
          b.vy += gravity * dt;
          b.vx *= 0.994;
          b.vy *= 0.996;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
        }

        // Solver passes for floor/wall containment & ball-to-ball stacking
        for (let iter = 0; iter < 3; iter++) {
          for (let i = 0; i < balls.length; i++) {
            const a = balls[i]!;
            if (a.x < a.r) {
              a.x = a.r;
              a.vx = Math.abs(a.vx) * 0.35;
            } else if (a.x > width - a.r) {
              a.x = width - a.r;
              a.vx = -Math.abs(a.vx) * 0.35;
            }
            if (a.y > height - a.r) {
              a.y = height - a.r;
              a.vy = -Math.abs(a.vy) * 0.22;
              a.vx *= 0.92;
            }

            for (let j = i + 1; j < balls.length; j++) {
              const b = balls[j]!;
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const minDist = a.r + b.r;
              const distSq = dx * dx + dy * dy;
              if (distSq < minDist * minDist && distSq > 0.0001) {
                const dist = Math.sqrt(distSq);
                const nx = dx / dist;
                const ny = dy / dist;
                const overlap = (minDist - dist) * 0.5;
                a.x -= nx * overlap;
                a.y -= ny * overlap;
                b.x += nx * overlap;
                b.y += ny * overlap;

                const rvx = b.vx - a.vx;
                const rvy = b.vy - a.vy;
                const velAlongNormal = rvx * nx + rvy * ny;
                if (velAlongNormal < 0) {
                  const impulse = -(1 + 0.24) * velAlongNormal * 0.5;
                  a.vx -= impulse * nx;
                  a.vy -= impulse * ny;
                  b.vx += impulse * nx;
                  b.vy += impulse * ny;
                }
              }
            }
          }
        }
      } else {
        // Reduced motion: place balls directly in a neat bottom-up grid
        const cols = Math.max(4, Math.floor(width / (avgR * 2)));
        const cellW = width / cols;
        for (let i = 0; i < balls.length; i++) {
          const b = balls[i]!;
          const col = i % cols;
          const row = Math.floor(i / cols);
          b.x = col * cellW + cellW * 0.5;
          b.y = height - b.r - row * (avgR * 1.65);
        }
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const colors = getColors();
      const white: [number, number, number] = [255, 255, 255];
      const dark: [number, number, number] = [10, 10, 14];

      for (let i = 0; i < balls.length; i++) {
        const b = balls[i]!;
        if (b.y + b.r < -10 || b.y - b.r > height + 10) continue;

        const baseHex = colors[b.colorIdx % colors.length]!;
        const rgb = hexToRgb(baseHex);
        const grad = ctx.createRadialGradient(
          b.x - b.r * 0.32,
          b.y - b.r * 0.34,
          b.r * 0.08,
          b.x,
          b.y,
          b.r
        );
        grad.addColorStop(0, mixRgb(rgb, white, 0.55));
        grad.addColorStop(0.55, mixRgb(rgb, white, 0.05));
        grad.addColorStop(1, mixRgb(rgb, dark, 0.42));

        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
      }}
    />
  );
};

interface PortfolioLoaderScreenProps {
  variant?: LoaderVariant;
  onFadeComplete?: () => void;
}

export const PortfolioLoaderScreen: React.FC<PortfolioLoaderScreenProps> = ({
  variant,
  onFadeComplete,
}) => {
  const [palette, setPalette] = useState<LoaderThemeColors>(() => readLoaderThemeCache());
  const [pct, setPct] = useState(8);
  const [ready, setReady] = useState(false);
  const [label, setLabel] = useState('INITIALIZING PORTFOLIO ARCHIVE');
  const [fadingOut, setFadingOut] = useState(false);

  const activeVariant: LoaderVariant =
    variant ?? (palette.version === 'v2' ? 'ballpit' : 'bar');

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
        setPalette((prev) => {
          const merged = { ...prev, ...detail.colors };
          saveLoaderThemeCache(merged);
          return merged;
        });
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
    const settleDelay = activeVariant === 'ballpit' ? 300 : 120;
    const t1 = window.setTimeout(() => setFadingOut(true), settleDelay);
    const t2 = window.setTimeout(() => onFadeComplete?.(), settleDelay + 420);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [ready, pct, activeVariant, onFadeComplete]);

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
        overflow: 'hidden',
        opacity: fadingOut ? 0 : 1,
        pointerEvents: fadingOut ? 'none' : 'auto',
        transition: 'opacity 420ms cubic-bezier(0.22, 1, 0.36, 1), background-color 280ms ease',
      }}
    >
      {activeVariant === 'ballpit' ? (
        <>
          <BallpitLoaderCanvas pct={pct} palette={palette} />
          <div
            style={{
              position: 'relative',
              zIndex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '8px',
              padding: '18px 28px',
              borderRadius: '20px',
              background: 'rgba(18, 18, 20, 0.64)',
              backdropFilter: 'blur(14px)',
              WebkitBackdropFilter: 'blur(14px)',
              border: '1px solid rgba(255, 255, 255, 0.14)',
              boxShadow: '0 16px 40px rgba(0, 0, 0, 0.28)',
              fontFamily: "var(--font-mono, 'JetBrains Mono', 'Space Mono', monospace)",
              textAlign: 'center',
              color: '#f5f5f5',
            }}
          >
            <span
              style={{
                fontSize: 'clamp(28px, 5vw, 42px)',
                fontWeight: 700,
                lineHeight: 1,
                letterSpacing: '-0.02em',
                color: palette.accent,
              }}
            >
              {roundedPct}%
            </span>
            <span
              style={{
                fontSize: '11px',
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                opacity: 0.86,
              }}
            >
              {roundedPct >= 100 ? 'READY' : label}
            </span>
          </div>
        </>
      ) : (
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
      )}
    </div>
  );
};
