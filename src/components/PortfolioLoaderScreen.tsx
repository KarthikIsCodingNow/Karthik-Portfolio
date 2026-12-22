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
  mass: number;
  colorIdx: number;
  phase: number;
  age: number;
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

function tintRgb(rgb: [number, number, number], amt: number): string {
  const r = Math.round(rgb[0] + (255 - rgb[0]) * amt);
  const g = Math.round(rgb[1] + (255 - rgb[1]) * amt);
  const b = Math.round(rgb[2] + (255 - rgb[2]) * amt);
  return `rgb(${r}, ${g}, ${b})`;
}

function shadeRgb(rgb: [number, number, number], amt: number): string {
  const r = Math.round(rgb[0] * (1 - amt));
  const g = Math.round(rgb[1] * (1 - amt));
  const b = Math.round(rgb[2] * (1 - amt));
  return `rgb(${r}, ${g}, ${b})`;
}

function rgbaFromHex(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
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
      width = Math.max(320, window.innerWidth);
      height = Math.max(320, window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };
    resize();
    window.addEventListener('resize', resize);

    const pointer = { x: -9999, y: -9999, vx: 0, vy: 0, active: false };
    const onPointerMove = (e: PointerEvent) => {
      pointer.vx = e.clientX - (pointer.active ? pointer.x : e.clientX);
      pointer.vy = e.clientY - (pointer.active ? pointer.y : e.clientY);
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };
    const onPointerLeave = () => {
      pointer.active = false;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave);

    const balls: LoaderBall[] = [];
    let spawnIndex = 0;
    let spawnBudget = 0;
    let smoothPct = Math.max(0, pctRef.current);

    const getColors = (): string[] => {
      const p = paletteRef.current;
      const list = p.spherePalette?.filter((c) => /^#[0-9a-fA-F]{3,8}$/.test(c)) ?? [];
      if (list.length >= 2) return list;
      return [p.accent, p.surface || p.ink, p.accent, p.ink];
    };

    const spawnBall = () => {
      const base = Math.min(width, height);
      const isCompact = width <= 768;
      const minR = isCompact ? 16 : Math.max(18, base * 0.024);
      const maxR = isCompact ? 30 : Math.min(44, base * 0.044);
      const r = minR + Math.random() * (maxR - minR);

      // Golden-ratio horizontal distribution so balls fill evenly across the width
      const phi = 0.618033988749895;
      const lane = (spawnIndex * phi + (Math.random() - 0.5) * 0.08 + 1) % 1;
      spawnIndex += 1;

      const x = r + lane * Math.max(1, width - r * 2);
      const y = -r - Math.random() * 26;
      balls.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 1.4,
        vy: 2.2 + Math.random() * 2.1,
        r,
        mass: r * r,
        colorIdx: spawnIndex % 12,
        phase: Math.random() * Math.PI * 2,
        age: 0,
      });
    };

    let rafId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.004, (now - lastTs) / 1000));
      const dt60 = dt * 60;
      lastTs = now;

      // Smoothly ease visual progress toward reported pct so spawning is progressive & fluid
      const targetPct = Math.max(0, Math.min(100, pctRef.current));
      const easeAlpha = 1 - Math.exp(-6.5 * dt);
      smoothPct += (targetPct - smoothPct) * easeAlpha;
      if (targetPct >= 100 && smoothPct > 99.4) smoothPct = 100;

      const base = Math.min(width, height);
      const isCompact = width <= 768;
      const avgR = isCompact ? 23 : Math.min(36, Math.max(22, base * 0.034));
      const maxBalls = Math.max(
        68,
        Math.min(190, Math.round((width * height) / (Math.PI * avgR * avgR * 1.08)))
      );
      const targetCount = Math.ceil((smoothPct / 100) * maxBalls);

      const deficit = targetCount - balls.length;
      if (deficit > 0) {
        // Fluid emission rate proportional to deficit so balls cascade smoothly without bursts
        const rate = Math.max(14, deficit * 3.4);
        spawnBudget += rate * dt;
        const maxPerFrame = targetPct >= 98 ? 4 : 2;
        let spawned = 0;
        while (spawnBudget >= 1 && balls.length < targetCount && spawned < maxPerFrame) {
          spawnBall();
          spawnBudget -= 1;
          spawned += 1;
        }
      }

      if (!reducedMotion) {
        const gravity = 0.36 * dt60;
        const dragX = Math.pow(0.986, dt60);
        const dragY = Math.pow(0.992, dt60);
        const cursorMass = 4400;

        for (let i = 0; i < balls.length; i++) {
          const b = balls[i]!;
          b.age += dt;
          b.phase += 0.025 * dt60;
          b.vy += gravity;
          if (b.y < height * 0.55) {
            b.vx += Math.sin(b.phase) * 0.022 * dt60;
          }

          if (pointer.active) {
            const dx = b.x - pointer.x;
            const dy = b.y - pointer.y;
            const dist = Math.hypot(dx, dy) || 1;
            const reach = b.r + 100;
            if (dist < reach) {
              const t = (reach - dist) / reach;
              const smoothCurve = t * t;
              const massFactor = (2 * cursorMass) / (cursorMass + b.mass);
              const push = Math.min(1.6, smoothCurve * 1.1 * massFactor) * dt60;
              b.vx += (dx / dist) * push + Math.max(-3.5, Math.min(3.5, pointer.vx * 0.055)) * smoothCurve;
              b.vy += (dy / dist) * push + Math.max(-3.5, Math.min(3.5, pointer.vy * 0.055)) * smoothCurve;
            }
          }

          b.vx *= dragX;
          b.vy *= dragY;

          const speed = Math.hypot(b.vx, b.vy);
          if (speed > 14) {
            b.vx = (b.vx / speed) * 14;
            b.vy = (b.vy / speed) * 14;
          }

          b.x += b.vx * dt60;
          b.y += b.vy * dt60;
        }

        // Calm, mass-weighted multi-pass solver (prevents jitter in the settled pile)
        const floorY = height - 2;
        for (let iter = 0; iter < 5; iter++) {
          for (let i = 0; i < balls.length; i++) {
            const a = balls[i]!;
            if (a.x < a.r) {
              a.x = a.r;
              if (a.vx < 0) a.vx = -a.vx * 0.25;
            } else if (a.x > width - a.r) {
              a.x = width - a.r;
              if (a.vx > 0) a.vx = -a.vx * 0.25;
            }
            if (a.y > floorY - a.r) {
              a.y = floorY - a.r;
              if (a.vy > 0) a.vy = -a.vy * 0.16;
              a.vx *= 0.94;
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
                const totalMass = a.mass + b.mass;
                const wA = b.mass / totalMass;
                const wB = a.mass / totalMass;
                const overlap = (minDist - dist) * 0.44;
                a.x -= nx * overlap * wA;
                a.y -= ny * overlap * wA;
                b.x += nx * overlap * wB;
                b.y += ny * overlap * wB;

                if (iter === 0) {
                  const rvx = b.vx - a.vx;
                  const rvy = b.vy - a.vy;
                  const velAlongNormal = rvx * nx + rvy * ny;
                  if (velAlongNormal < -0.05) {
                    const impulse = -(1 + 0.14) * velAlongNormal;
                    a.vx -= impulse * nx * wA;
                    a.vy -= impulse * ny * wA;
                    b.vx += impulse * nx * wB;
                    b.vy += impulse * ny * wB;
                  }
                }
              }
            }
          }
        }
      } else {
        const cols = Math.max(4, Math.floor(width / (avgR * 2)));
        const cellW = width / cols;
        for (let i = 0; i < balls.length; i++) {
          const b = balls[i]!;
          const col = i % cols;
          const row = Math.floor(i / cols);
          b.age = 1;
          b.x = col * cellW + cellW * 0.5;
          b.y = height - b.r - row * (avgR * 1.65);
        }
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Subtle rising atmospheric wash behind the spheres
      const p = paletteRef.current;
      const fillTop = height * (1 - smoothPct / 100);
      const washGrad = ctx.createLinearGradient(0, Math.max(0, fillTop - 80), 0, height);
      washGrad.addColorStop(0, rgbaFromHex(p.accent, 0));
      washGrad.addColorStop(1, rgbaFromHex(p.accent, 0.08));
      ctx.fillStyle = washGrad;
      ctx.fillRect(0, 0, width, height);

      const colors = getColors();

      for (let i = 0; i < balls.length; i++) {
        const b = balls[i]!;
        if (b.y + b.r < -12 || b.y - b.r > height + 12) continue;

        const entryT = Math.min(1, b.age / 0.24);
        const easedEntry = 1 - Math.pow(1 - entryT, 3);
        const drawR = b.r * (0.72 + 0.28 * easedEntry);

        const baseHex = colors[b.colorIdx % colors.length] || p.accent;
        const rgb = hexToRgb(baseHex);
        const grad = ctx.createRadialGradient(
          b.x - drawR * 0.3,
          b.y - drawR * 0.34,
          drawR * 0.08,
          b.x,
          b.y,
          drawR
        );
        grad.addColorStop(0, tintRgb(rgb, 0.56));
        grad.addColorStop(0.45, baseHex);
        grad.addColorStop(1, shadeRgb(rgb, 0.62));

        ctx.globalAlpha = 0.94 * easedEntry;
        ctx.beginPath();
        ctx.arc(b.x, b.y, drawR, 0, Math.PI * 2);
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
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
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
  const [displayPct, setDisplayPct] = useState(8);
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

  // Smoothly interpolate displayed percentage so the counter & ball stream progress fluidly
  const displayPctRef = useRef(8);
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (now - last) / 1000));
      last = now;
      const cur = displayPctRef.current;
      const diff = pct - cur;
      if (Math.abs(diff) < 0.2) {
        displayPctRef.current = pct;
        setDisplayPct(pct);
        return;
      }
      const next = cur + diff * (1 - Math.exp(-7 * dt));
      displayPctRef.current = next;
      setDisplayPct(next);
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [pct]);

  useEffect(() => {
    if (!ready || displayPct < 99.5) return;
    const settleDelay = activeVariant === 'ballpit' ? 380 : 120;
    const t1 = window.setTimeout(() => setFadingOut(true), settleDelay);
    const t2 = window.setTimeout(() => onFadeComplete?.(), settleDelay + 460);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [ready, displayPct, activeVariant, onFadeComplete]);

  const roundedPct = Math.round(activeVariant === 'ballpit' ? displayPct : pct);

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
        transition: 'opacity 460ms cubic-bezier(0.22, 1, 0.36, 1), background-color 280ms ease',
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
              padding: '20px 32px',
              borderRadius: '22px',
              background: rgbaFromHex(palette.surface || palette.bg, 0.72),
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
              border: `1px solid ${rgbaFromHex(palette.ink, 0.14)}`,
              boxShadow: '0 18px 48px rgba(0, 0, 0, 0.2)',
              fontFamily: "var(--font-mono, 'JetBrains Mono', 'Space Mono', monospace)",
              textAlign: 'center',
              color: palette.ink,
            }}
          >
            <span
              style={{
                fontSize: 'clamp(30px, 5vw, 44px)',
                fontWeight: 700,
                lineHeight: 1,
                letterSpacing: '-0.03em',
                fontVariantNumeric: 'tabular-nums',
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
                opacity: 0.82,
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
