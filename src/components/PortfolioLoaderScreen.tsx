import React, { useEffect, useRef, useState } from 'react';
import { drawHanddrawnBall, loadHanddrawnBallSprites } from '../v2/lib/handdrawnBalls';

export type V2LoaderMode = 'liquid' | 'balls-3d' | 'balls-2d';
export type LoaderNumberPosition =
  | 'center'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'bottom-center';
export type LoaderNumberFont =
  | 'helvetica'
  | 'space-mono'
  | 'jetbrains-mono'
  | 'archivo-black'
  | 'instrument-serif'
  | 'plus-jakarta';

export interface LoaderThemeColors {
  bg: string;
  ink: string;
  accent: string;
  surface?: string;
  spherePalette?: string[];
  version?: 'v1' | 'v2' | 'v3';
  v2LoaderMode?: V2LoaderMode;
  loaderNumberPosition?: LoaderNumberPosition;
  loaderNumberPlacement?: LoaderNumberPosition;
  loaderNumberFont?: LoaderNumberFont;
  loaderShowLogoAnimation?: boolean;
  loaderWaterBlurPx?: number;
  loaderNumberSizePx?: number;
  loaderNumberRotation?: number;
  loaderNumberColor?: string;
  loaderBgColor?: string;
  loaderLogoUrl?: string;
  loaderLogoScale?: number;
  loaderLogoRotation?: number;
  loaderLogoColor?: string;
  loaderLogoX?: number;
  loaderLogoY?: number;
  loaderCaptionText?: string;
  loaderCaptionPlacement?: LoaderNumberPosition;
  loaderCaptionFont?: LoaderNumberFont;
  loaderCaptionSizePx?: number;
  loaderCaptionRotation?: number;
  loaderCaptionColor?: string;
  useHanddrawnBalls?: boolean;
  customBallSprites?: string[];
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
          version:
            parsed.version === 'v3' || parsed.version === 'v2' || parsed.version === 'v1'
              ? parsed.version
              : undefined,
          v2LoaderMode:
            parsed.v2LoaderMode === 'liquid' ||
            parsed.v2LoaderMode === 'balls-2d' ||
            parsed.v2LoaderMode === 'balls-3d'
              ? parsed.v2LoaderMode
              : undefined,
          loaderNumberPosition: parsed.loaderNumberPosition,
          loaderNumberPlacement: parsed.loaderNumberPlacement,
          loaderNumberFont: parsed.loaderNumberFont,
          loaderShowLogoAnimation: parsed.loaderShowLogoAnimation,
          loaderWaterBlurPx: parsed.loaderWaterBlurPx,
          loaderNumberSizePx: parsed.loaderNumberSizePx,
          loaderNumberRotation: parsed.loaderNumberRotation,
          loaderNumberColor: parsed.loaderNumberColor,
          loaderBgColor: parsed.loaderBgColor,
          loaderLogoUrl: parsed.loaderLogoUrl,
          loaderLogoScale: parsed.loaderLogoScale,
          loaderLogoRotation: parsed.loaderLogoRotation,
          loaderLogoColor: parsed.loaderLogoColor,
          loaderLogoX: parsed.loaderLogoX,
          loaderLogoY: parsed.loaderLogoY,
          loaderCaptionText: parsed.loaderCaptionText,
          loaderCaptionPlacement: parsed.loaderCaptionPlacement,
          loaderCaptionFont: parsed.loaderCaptionFont,
          loaderCaptionSizePx: parsed.loaderCaptionSizePx,
          loaderCaptionRotation: parsed.loaderCaptionRotation,
          loaderCaptionColor: parsed.loaderCaptionColor,
          useHanddrawnBalls: parsed.useHanddrawnBalls,
          customBallSprites: parsed.customBallSprites,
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
    version: 'v2',
    v2LoaderMode: 'liquid',
    loaderNumberSizePx: 216,
  };
}

export function reportLoaderProgress(detail: {
  pct?: number;
  label?: string;
  colors?: LoaderThemeColors;
  ready?: boolean;
}): void {
  if (typeof window === 'undefined') return;
  if (detail.ready) {
    (window as Window & { __portfolioLoaderReady?: boolean }).__portfolioLoaderReady = true;
  }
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

function rgbToHex(r: number, g: number, b: number): string {
  const clampByte = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clampByte(r), clampByte(g), clampByte(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixHex(hexA: string, hexB: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(hexA);
  const [br, bg, bb] = hexToRgb(hexB);
  const ratio = Math.max(0, Math.min(1, t));
  return rgbToHex(
    ar + (br - ar) * ratio,
    ag + (bg - ag) * ratio,
    ab + (bb - ab) * ratio
  );
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Computes a lighter secondary tint from any theme color so the filling
 * animation (`theme color` over `secondary lighter theme color`) works on all themes.
 */
function deriveLighterSecondaryThemeColor(bgHex: string, inkHex?: string): string {
  const lum = relativeLuminance(bgHex);
  if (lum < 0.22) {
    return mixHex(bgHex, inkHex && relativeLuminance(inkHex) > 0.6 ? inkHex : '#ffffff', 0.22);
  }
  if (lum < 0.65) {
    return mixHex(bgHex, '#ffffff', 0.34);
  }
  return mixHex(bgHex, '#ffffff', 0.56);
}

function readableInkFor(bgHex: string, preferredA?: string, preferredB?: string): string {
  const bgLum = relativeLuminance(bgHex);
  const candidates = [preferredA, preferredB, '#ffffff', '#111113'].filter(
    (c): c is string => Boolean(c)
  );
  let best = candidates[0] || '#111113';
  let bestRatio = 0;
  for (const cand of candidates) {
    const lum = relativeLuminance(cand);
    const ratio = (Math.max(bgLum, lum) + 0.05) / (Math.min(bgLum, lum) + 0.05);
    if (ratio > bestRatio) {
      bestRatio = ratio;
      best = cand;
    }
  }
  return best;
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

export function resolveLoaderFontFamily(font?: LoaderNumberFont): string {
  switch (font) {
    case 'space-mono':
      return "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Helvetica Neue', Helvetica, Arial, sans-serif";
    case 'jetbrains-mono':
      return "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Helvetica Neue', Helvetica, Arial, sans-serif";
    case 'archivo-black':
      return "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Helvetica Neue', Helvetica, Arial, sans-serif";
    case 'instrument-serif':
      return "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Helvetica Neue', Helvetica, Arial, sans-serif";
    case 'plus-jakarta':
      return "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Helvetica Neue', Helvetica, Arial, sans-serif";
    case 'helvetica':
    default:
      return "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', 'Helvetica Neue', Helvetica, Arial, sans-serif";
  }
}

export function resolveLoaderFlexAlignment(pos?: LoaderNumberPosition): {
  alignItems: 'center' | 'flex-start' | 'flex-end';
  justifyContent: 'center' | 'flex-start' | 'flex-end';
} {
  switch (pos) {
    case 'top-left':
      return { alignItems: 'flex-start', justifyContent: 'flex-start' };
    case 'top-right':
      return { alignItems: 'flex-start', justifyContent: 'flex-end' };
    case 'bottom-left':
      return { alignItems: 'flex-end', justifyContent: 'flex-start' };
    case 'bottom-right':
      return { alignItems: 'flex-end', justifyContent: 'flex-end' };
    case 'bottom-center':
      return { alignItems: 'flex-end', justifyContent: 'center' };
    case 'center':
    default:
      return { alignItems: 'center', justifyContent: 'center' };
  }
}

const BallpitLoaderCanvas: React.FC<{
  pct: number;
  palette: LoaderThemeColors;
  render2d: boolean;
}> = ({ pct, palette, render2d }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pctRef = useRef(pct);
  const paletteRef = useRef(palette);
  const render2dRef = useRef(render2d);
  const ballSpritesRef = useRef<HTMLImageElement[]>([]);
  pctRef.current = pct;
  paletteRef.current = palette;
  render2dRef.current = render2d;

  const spriteUrlsKey = (palette.customBallSprites ?? []).filter(Boolean).join('|');
  useEffect(() => {
    let active = true;
    void loadHanddrawnBallSprites(palette.customBallSprites).then((imgs) => {
      if (active) ballSpritesRef.current = imgs;
    });
    return () => {
      active = false;
    };
  }, [spriteUrlsKey]);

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
      const pRect = canvas.parentElement?.getBoundingClientRect();
      width = Math.max(320, Math.ceil(pRect?.width || window.innerWidth));
      height = Math.max(320, Math.ceil(pRect?.height || window.innerHeight));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = '100%';
      canvas.style.height = '100%';
    };
    resize();
    window.addEventListener('resize', resize);
    window.visualViewport?.addEventListener('resize', resize);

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

      const p = paletteRef.current;
      const fillTop = height * (1 - smoothPct / 100);
      const washGrad = ctx.createLinearGradient(0, Math.max(0, fillTop - 80), 0, height);
      washGrad.addColorStop(0, rgbaFromHex(p.accent, 0));
      washGrad.addColorStop(1, rgbaFromHex(p.accent, 0.08));
      ctx.fillStyle = washGrad;
      ctx.fillRect(0, 0, width, height);

      const colors = getColors();
      const flatMode = render2dRef.current;

      for (let i = 0; i < balls.length; i++) {
        const b = balls[i]!;
        if (b.y + b.r < -12 || b.y - b.r > height + 12) continue;

        const entryT = Math.min(1, b.age / 0.24);
        const easedEntry = 1 - Math.pow(1 - entryT, 3);
        const drawR = b.r * (0.72 + 0.28 * easedEntry);

        const baseHex = colors[b.colorIdx % colors.length] || p.accent;
        ctx.globalAlpha = 0.94 * easedEntry;
        const hdSprites = ballSpritesRef.current;
        if ((p.useHanddrawnBalls ?? true) && hdSprites.length > 0 && drawR >= 10) {
          drawHanddrawnBall({
            ctx,
            sprite: hdSprites[b.colorIdx % hdSprites.length]!,
            hexColor: baseHex,
            x: b.x,
            y: b.y,
            r: drawR,
            spinAngle: b.phase * 0.4,
            is3D: !flatMode,
          });
          continue;
        }
        ctx.beginPath();
        ctx.arc(b.x, b.y, drawR, 0, Math.PI * 2);

        if (flatMode) {
          ctx.fillStyle = baseHex;
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = rgbaFromHex(p.ink, 0.16);
          ctx.stroke();
        } else {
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
          ctx.fillStyle = grad;
          ctx.fill();
        }
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.visualViewport?.removeEventListener('resize', resize);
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

/**
 * Bottle / tank liquid-fill fluid simulation for V2 loader (no bubbles):
 * 96 coupled 1D shallow-water spring columns with pointer slosh ripples.
 */
const LiquidTankLoaderCanvas: React.FC<{ pct: number; palette: LoaderThemeColors }> = ({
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
      const pRect = canvas.parentElement?.getBoundingClientRect();
      width = Math.max(320, Math.ceil(pRect?.width || window.innerWidth));
      height = Math.max(320, Math.ceil(pRect?.height || window.innerHeight));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = '100%';
      canvas.style.height = '100%';
    };
    resize();
    window.addEventListener('resize', resize);
    window.visualViewport?.addEventListener('resize', resize);

    const cols = 96;
    const disp = new Float32Array(cols);
    const vel = new Float32Array(cols);
    const leftD = new Float32Array(cols);
    const rightD = new Float32Array(cols);

    const splashAt = (clientX: number, strength: number) => {
      const idx = Math.max(1, Math.min(cols - 2, Math.round((clientX / Math.max(1, width)) * (cols - 1))));
      vel[idx] += strength;
      vel[idx - 1] += strength * 0.55;
      vel[idx + 1] += strength * 0.55;
    };

    const onPointerMove = (e: PointerEvent) => {
      const surfaceY = height * (1 - pctRef.current / 100);
      if (Math.abs(e.clientY - surfaceY) < 90) {
        splashAt(e.clientX, 180);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      splashAt(e.clientX, 520);
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });

    let smoothPct = Math.max(0, pctRef.current);
    let clock = 0;
    let rafId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.004, (now - lastTs) / 1000));
      lastTs = now;
      clock += dt;

      const prevPct = smoothPct;
      const targetPct = Math.max(0, Math.min(100, pctRef.current));
      smoothPct += (targetPct - smoothPct) * (1 - Math.exp(-5.4 * dt));
      if (targetPct >= 100 && smoothPct > 99.4) smoothPct = 100;

      const fillRate = Math.max(0, smoothPct - prevPct);
      const baseLineY = height * (1 - smoothPct / 100);

      if (!reducedMotion) {
        // Slosh agitation proportional to active filling speed
        if (fillRate > 0.02) {
          const edgeIdx = Math.floor(((Math.sin(clock * 4.3) * 0.4 + 0.5) * (cols - 4)) + 2);
          vel[edgeIdx] += Math.min(260, fillRate * 380);
        }

        const k = 28.0;
        const damping = 1.9;
        const spread = 0.24;
        for (let i = 0; i < cols; i++) {
          const targetSlosh =
            Math.sin(clock * 2.4 + i * 0.19) * (3.6 + fillRate * 24) +
            Math.cos(clock * 3.7 - i * 0.31) * 1.8;
          const force = -k * (disp[i]! - targetSlosh) - damping * vel[i]!;
          vel[i]! += force * dt;
          disp[i]! += vel[i]! * dt;
        }
        for (let pass = 0; pass < 3; pass++) {
          for (let i = 0; i < cols; i++) {
            if (i > 0) {
              leftD[i] = spread * (disp[i]! - disp[i - 1]!);
              vel[i - 1]! += leftD[i]! * 18 * dt;
            }
            if (i < cols - 1) {
              rightD[i] = spread * (disp[i]! - disp[i + 1]!);
              vel[i + 1]! += rightD[i]! * 18 * dt;
            }
          }
          for (let i = 0; i < cols; i++) {
            if (i > 0) disp[i - 1]! += leftD[i]!;
            if (i < cols - 1) disp[i + 1]! += rightD[i]!;
          }
        }
      }

      const p = paletteRef.current;
      const liquidHex =
        (p.spherePalette && p.spherePalette[0]) || p.accent || '#056ff7';
      const secondaryLiquidHex =
        (p.spherePalette && p.spherePalette[1]) || p.accent || '#ff6100';
      const [lr, lg, lb] = hexToRgb(liquidHex);

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Subtle bottle glass inner rim lighting
      const bottleRim = ctx.createLinearGradient(0, 0, width, 0);
      bottleRim.addColorStop(0, rgbaFromHex(p.ink, 0.08));
      bottleRim.addColorStop(0.06, 'rgba(255,255,255,0)');
      bottleRim.addColorStop(0.94, 'rgba(255,255,255,0)');
      bottleRim.addColorStop(1, rgbaFromHex(p.ink, 0.08));
      ctx.fillStyle = bottleRim;
      ctx.fillRect(0, 0, width, height);

      // Back secondary depth wave
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let i = 0; i < cols; i++) {
        const x = (i / (cols - 1)) * width;
        const backOffset = reducedMotion ? 0 : Math.sin(clock * 1.9 + i * 0.22 + 1.4) * 6;
        const y = Math.min(height, Math.max(-8, baseLineY - disp[i]! * 0.45 + backOffset));
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = rgbaFromHex(secondaryLiquidHex, 0.48);
      ctx.fill();

      // Main vibrant liquid volume
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let i = 0; i < cols; i++) {
        const x = (i / (cols - 1)) * width;
        const y = Math.min(height, Math.max(-10, baseLineY + disp[i]!));
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      const liqGrad = ctx.createLinearGradient(0, Math.max(0, baseLineY - 12), 0, height);
      liqGrad.addColorStop(0, tintRgb([lr, lg, lb], 0.05));
      liqGrad.addColorStop(0.45, `rgba(${lr}, ${lg}, ${lb}, 0.98)`);
      liqGrad.addColorStop(1, shadeRgb([lr, lg, lb], 0.16));
      ctx.fillStyle = liqGrad;
      ctx.fill();

      // Meniscus surface highlight stroke
      ctx.beginPath();
      for (let i = 0; i < cols; i++) {
        const x = (i / (cols - 1)) * width;
        const y = Math.min(height, Math.max(-10, baseLineY + disp[i]!));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = rgbaFromHex('#ffffff', 0.56);
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.restore();
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.visualViewport?.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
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
  previewOverride?: {
    palette: LoaderThemeColors;
    pct?: number;
    onMoveLogo?: (nextX: number, nextY: number) => void;
  };
}

export const PortfolioLoaderScreen: React.FC<PortfolioLoaderScreenProps> = ({
  variant,
  onFadeComplete,
  previewOverride,
}) => {
  const isAdminPreview = Boolean(previewOverride);
  const [paletteState, setPalette] = useState<LoaderThemeColors>(() => readLoaderThemeCache());
  const palette = previewOverride?.palette ?? paletteState;
  const [pctState, setPct] = useState(0);
  const pct = previewOverride?.pct ?? pctState;
  const [displayPct, setDisplayPct] = useState(previewOverride?.pct ?? 0);
  const [ready, setReady] = useState(() =>
    !isAdminPreview &&
    typeof window !== 'undefined' &&
    Boolean((window as Window & { __portfolioLoaderReady?: boolean }).__portfolioLoaderReady)
  );
  const [fadingOut, setFadingOut] = useState(false);
  const buoySpanRefA = useRef<HTMLSpanElement | null>(null);
  const buoySpanRefB = useRef<HTMLSpanElement | null>(null);
  const loaderRootRef = useRef<HTMLDivElement | null>(null);
  const logoDragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    w: number;
    h: number;
  } | null>(null);

  const activeVariant: LoaderVariant =
    variant ?? (palette.version === 'v2' ? 'ballpit' : 'bar');

  useEffect(() => {
    if (isAdminPreview) return;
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
      if (typeof detail.pct === 'number') {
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
    if (isAdminPreview || ready) return;
    const id = window.setInterval(() => {
      setPct((prev) => {
        if (prev >= 95) return prev;
        const step = prev < 45 ? 1.85 : prev < 75 ? 0.72 : 0.24;
        return Math.min(95, Number((prev + step).toFixed(2)));
      });
    }, 120);
    // Hard safety net: never hang at 95 on slow mobile assets or new-tab subroutes
    const failSafe = window.setTimeout(() => {
      setPct(100);
      setReady(true);
    }, 5200);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(failSafe);
    };
  }, [isAdminPreview, ready]);

  const displayPctRef = useRef(0);
  useEffect(() => {
    if (isAdminPreview) {
      setDisplayPct(pct);
      return;
    }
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
    if (isAdminPreview || !ready || displayPct < 99.5) return;
    const settleDelay = activeVariant === 'ballpit' ? 160 : 120;
    const t1 = window.setTimeout(() => setFadingOut(true), settleDelay);
    const t2 = window.setTimeout(() => onFadeComplete?.(), settleDelay + 360);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [ready, displayPct, activeVariant, onFadeComplete]);

  // Gravity + Archimedes Buoyancy + Fluid Wave Drag solver for the bold loading numeral:
  // `[0]` drops onto dry floor under gravity, then floats buoyantly upward as the liquid rises toward 100.
  const latestFillRef = useRef(0);
  latestFillRef.current = Math.max(0, Math.min(100, displayPct));

  useEffect(() => {
    const showLogoAnim =
      activeVariant === 'ballpit' && (palette.loaderShowLogoAnimation ?? true);
    const resolvedPlacement =
      palette.loaderNumberPlacement ?? (activeVariant === 'ballpit' ? 'bottom-right' : palette.loaderNumberPosition ?? 'center');
    const isFlushCornerLogoLayout = showLogoAnim && resolvedPlacement !== 'center';
    const isFluidNumeral =
      !isFlushCornerLogoLayout &&
      (activeVariant === 'bar' ||
        (activeVariant === 'ballpit' && (palette.v2LoaderMode ?? 'liquid') === 'liquid'));
    if (!isFluidNumeral) {
      if (buoySpanRefA.current) buoySpanRefA.current.style.transform = '';
      if (buoySpanRefB.current) buoySpanRefB.current.style.transform = '';
      return;
    }

    const vhInit = typeof window !== 'undefined' ? window.innerHeight || 800 : 800;
    const estH = Math.min(190, Math.max(76, vhInit * 0.18));
    // Start above bottom so `[0]` visibly falls under gravity to the floor before liquid lifts it
    let yTop = Math.max(24, vhInit - estH * 2.35);
    let vy = 0;
    let rotDeg = -2.5;
    let vRot = 0;
    let simTime = 0;
    let lastTs = performance.now();
    let raf = 0;

    const stepBuoyancy = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.004, (now - lastTs) / 1000));
      lastTs = now;
      simTime += dt;

      const elA = buoySpanRefA.current;
      const elB = buoySpanRefB.current;
      const vh = typeof window !== 'undefined' ? window.innerHeight || 800 : 800;
      const numH = Math.max(56, elA?.offsetHeight || elB?.offsetHeight || estH);
      const fillFrac = Math.max(0, Math.min(1, latestFillRef.current / 100));
      const surfaceY = vh * (1 - fillFrac);

      const floorTop = vh - numH - 22;
      const ceilingTop = 18;
      const numBottom = yTop + numH * 0.92;

      // Submerged depth below rising meniscus drives upward Archimedes buoyancy force
      const submergedPx = Math.max(0, numBottom - surfaceY);
      const submergedFrac = Math.min(1.32, submergedPx / Math.max(24, numH * 0.68));

      const gravity = 2350;
      const buoyancy = submergedFrac * 3950;
      const waveRipple = Math.sin(simTime * 2.7) * 145 * Math.min(1, submergedFrac);
      const netAccY = gravity - buoyancy + waveRipple;

      vy += netAccY * dt;
      // Viscous hydrodynamic fluid drag + subtle air drag
      const fluidDrag = Math.exp(-(0.85 + Math.min(1.1, submergedFrac) * 7.4) * dt);
      vy *= fluidDrag;
      yTop += vy * dt;

      if (yTop >= floorTop) {
        yTop = floorTop;
        if (vy > 0) vy = -vy * 0.24;
        if (Math.abs(vy) < 18) vy = 0;
      } else if (yTop < ceilingTop) {
        yTop = ceilingTop;
        if (vy < 0) vy = -vy * 0.18;
      }

      // Hydrodynamic pitch/tilt from fluid wave slope & impact vs settling flat on dry ground
      const onDryGround = yTop >= floorTop - 2 && submergedFrac < 0.08;
      const targetRot = onDryGround
        ? 0
        : Math.cos(simTime * 2.25) * 3.8 * Math.min(1, submergedFrac) - vy * 0.0085;
      const rotAcc = (targetRot - rotDeg) * 42 - vRot * 6.5;
      vRot += rotAcc * dt;
      rotDeg = Math.max(-12, Math.min(12, rotDeg + vRot * dt));

      const tx = `translate3d(0, ${yTop.toFixed(1)}px, 0) rotate(${rotDeg.toFixed(2)}deg)`;
      if (elA) elA.style.transform = tx;
      if (elB) elB.style.transform = tx;

      raf = window.requestAnimationFrame(stepBuoyancy);
    };

    raf = window.requestAnimationFrame(stepBuoyancy);
    return () => window.cancelAnimationFrame(raf);
  }, [activeVariant, palette.v2LoaderMode]);

  const clampedFillPct = Math.max(0, Math.min(100, displayPct));
  const twoDigitV1 = String(Math.min(99, Math.round(clampedFillPct))).padStart(2, '0');
  const v2BigNum = String(Math.max(0, Math.min(100, Math.round(clampedFillPct))));

  const effectiveBg = palette.loaderBgColor?.trim() || palette.bg;
  const v1LighterBase = deriveLighterSecondaryThemeColor(effectiveBg, palette.ink);
  const v1BaseInk = readableInkFor(v1LighterBase, effectiveBg, palette.ink);
  const v1FillInk = readableInkFor(effectiveBg, palette.ink, '#ffffff');

  const loaderFontCss = resolveLoaderFontFamily(palette.loaderNumberFont);
  const resolvedPlacement: LoaderNumberPosition =
    palette.loaderNumberPlacement ??
    (activeVariant === 'ballpit' ? 'bottom-right' : palette.loaderNumberPosition ?? 'center');
  const loaderFlex = resolveLoaderFlexAlignment(resolvedPlacement);
  const v2Mode: V2LoaderMode = palette.v2LoaderMode ?? 'liquid';
  const showLogoAnim = palette.loaderShowLogoAnimation ?? true;
  const waterBlurPx = palette.loaderWaterBlurPx ?? (showLogoAnim ? 1.8 : 0);
  const numSizePx = palette.loaderNumberSizePx ?? 216;
  const numRotation = palette.loaderNumberRotation ?? 0;
  const logoScale = palette.loaderLogoScale ?? 1;
  const logoRotation = palette.loaderLogoRotation ?? 0;
  const logoX = palette.loaderLogoX ?? 50;
  const logoY = palette.loaderLogoY ?? 48;
  const logoSrc = palette.loaderLogoUrl?.trim() || '/doodles/logo-animation.png';
  const captionText =
    palette.loaderCaptionText === undefined ? 'all elements are hand-drawn' : palette.loaderCaptionText.trim();
  const captionFlex = resolveLoaderFlexAlignment(palette.loaderCaptionPlacement ?? 'bottom-center');
  const captionFontCss = resolveLoaderFontFamily(palette.loaderCaptionFont ?? 'helvetica');
  const captionSizePx = palette.loaderCaptionSizePx ?? 13;
  const captionRotation = palette.loaderCaptionRotation ?? 0;
  const captionColor = palette.loaderCaptionColor?.trim() || '';
  const liquidDominantBg =
    v2Mode === 'liquid' && clampedFillPct > 48
      ? (palette.spherePalette?.[0] || palette.accent)
      : effectiveBg;
  const v2TextInk =
    palette.loaderNumberColor?.trim() ||
    readableInkFor(liquidDominantBg, palette.ink, '#ffffff');
  const centerSampleBg =
    v2Mode === 'liquid' && clampedFillPct > 45
      ? (palette.spherePalette?.[0] || palette.accent)
      : effectiveBg;
  const isDarkCenter = relativeLuminance(centerSampleBg) < 0.42;

  if (activeVariant === 'ballpit') {
    const isFluidBuoyant = v2Mode === 'liquid';
    const flushCorner = showLogoAnim && resolvedPlacement !== 'center';
    return (
      <div
        ref={loaderRootRef}
        role="status"
        aria-live="polite"
        style={{
          position: isAdminPreview ? 'absolute' : 'fixed',
          inset: 0,
          width: '100%',
          height: isAdminPreview ? '100%' : '100dvh',
          minHeight: '100%',
          zIndex: isAdminPreview ? 20 : 99999,
          display: 'flex',
          padding: flushCorner
            ? '4px clamp(12px, 1.8vw, 24px) clamp(10px, 1.8vh, 20px) 12px'
            : isFluidBuoyant
              ? '0 clamp(24px, 5vw, 56px)'
              : 'clamp(24px, 5vw, 56px)',
          alignItems: flushCorner || !isFluidBuoyant ? loaderFlex.alignItems : 'flex-start',
          justifyContent: loaderFlex.justifyContent,
          background: effectiveBg,
          color: v2TextInk,
          overflow: 'hidden',
          opacity: fadingOut ? 0 : 1,
          pointerEvents: fadingOut ? 'none' : 'auto',
          transition: 'opacity 460ms cubic-bezier(0.22, 1, 0.36, 1), background-color 280ms ease',
        }}
      >
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: '-16px',
            filter: waterBlurPx > 0 ? `blur(${waterBlurPx}px)` : undefined,
            transform: waterBlurPx > 0 ? 'scale(1.03)' : undefined,
            pointerEvents: 'none',
            transition: 'filter 180ms ease',
          }}
        >
          {isFluidBuoyant ? (
            <LiquidTankLoaderCanvas pct={pct} palette={palette} />
          ) : (
            <BallpitLoaderCanvas pct={pct} palette={palette} render2d={v2Mode === 'balls-2d'} />
          )}
        </div>

        {/* Foreground Animated GK Stick-Figure Doodle */}
        {showLogoAnim && (
          <div
            onPointerDown={(e) => {
              if (!previewOverride?.onMoveLogo || !loaderRootRef.current) return;
              e.preventDefault();
              e.stopPropagation();
              const rect = loaderRootRef.current.getBoundingClientRect();
              logoDragRef.current = {
                active: true,
                pointerId: e.pointerId,
                startX: e.clientX,
                startY: e.clientY,
                origX: logoX,
                origY: logoY,
                w: Math.max(120, rect.width),
                h: Math.max(120, rect.height),
              };
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
            }}
            onPointerMove={(e) => {
              const st = logoDragRef.current;
              if (!st?.active || st.pointerId !== e.pointerId || !previewOverride?.onMoveLogo) return;
              const nx = Math.max(5, Math.min(95, Number((st.origX + ((e.clientX - st.startX) / st.w) * 100).toFixed(1))));
              const ny = Math.max(5, Math.min(95, Number((st.origY + ((e.clientY - st.startY) / st.h) * 100).toFixed(1))));
              previewOverride.onMoveLogo(nx, ny);
            }}
            onPointerUp={(e) => {
              if (logoDragRef.current?.pointerId === e.pointerId) logoDragRef.current = null;
            }}
            onPointerCancel={() => {
              logoDragRef.current = null;
            }}
            style={{
              position: 'absolute',
              left: `${logoX}%`,
              top: `${logoY}%`,
              width: isAdminPreview ? 'clamp(120px, 28%, 220px)' : 'clamp(150px, 26vw, 290px)',
              aspectRatio: '1 / 1',
              transform: `translate(-50%, -50%) scale(${logoScale}) rotate(${logoRotation}deg)`,
              zIndex: 4,
              pointerEvents: previewOverride?.onMoveLogo ? 'auto' : 'none',
              cursor: previewOverride?.onMoveLogo ? 'grab' : 'default',
              outline: previewOverride?.onMoveLogo ? '1.5px dashed rgba(37, 99, 235, 0.72)' : 'none',
              borderRadius: previewOverride?.onMoveLogo ? 12 : 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {palette.loaderLogoColor?.trim() ? (
              <div
                aria-label="Loading GK doodle animation"
                style={{
                  width: '100%',
                  height: '100%',
                  backgroundColor: palette.loaderLogoColor.trim(),
                  WebkitMaskImage: `url(${logoSrc})`,
                  maskImage: `url(${logoSrc})`,
                  WebkitMaskSize: 'contain',
                  maskSize: 'contain',
                  WebkitMaskRepeat: 'no-repeat',
                  maskRepeat: 'no-repeat',
                  WebkitMaskPosition: 'center',
                  maskPosition: 'center',
                }}
              />
            ) : (
              <img
                src={logoSrc}
                alt="Loading animation"
                draggable={false}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                  filter: isDarkCenter ? 'invert(1) contrast(1.08)' : undefined,
                  transition: 'filter 220ms ease',
                  pointerEvents: 'none',
                }}
              />
            )}
          </div>
        )}

        {captionText && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 5,
              display: 'flex',
              alignItems: captionFlex.alignItems,
              justifyContent: captionFlex.justifyContent,
              padding: isAdminPreview ? '12px 18px' : 'clamp(16px, 2.8vh, 30px) clamp(20px, 4vw, 48px)',
              pointerEvents: 'none',
            }}
          >
            <span
              style={{
                fontFamily: captionFontCss,
                fontSize: isAdminPreview
                  ? `${Math.max(9, Math.round(captionSizePx * 0.72))}px`
                  : `${captionSizePx}px`,
                fontWeight: 500,
                letterSpacing: '0.02em',
                color: captionColor || v2TextInk,
                opacity: 0.78,
                transform: captionRotation !== 0 ? `rotate(${captionRotation}deg)` : undefined,
                userSelect: 'none',
                textAlign: 'center',
                transition: 'color 220ms ease',
              }}
            >
              {captionText}
            </span>
          </div>
        )}

        <span
          ref={buoySpanRefA}
          style={{
            position: 'relative',
            zIndex: 3,
            display: 'inline-block',
            transformOrigin: '50% 50%',
            willChange: 'transform',
            transform: flushCorner && numRotation !== 0 ? `rotate(${numRotation}deg)` : undefined,
            fontFamily: loaderFontCss,
            fontSize: flushCorner
              ? `clamp(${Math.max(64, Math.round(numSizePx * 0.34))}px, ${Math.min(20, Math.round(numSizePx * 0.14))}vw, ${numSizePx}px)`
              : 'clamp(72px, 16vw, 180px)',
            fontWeight: 700,
            lineHeight: flushCorner ? 0.92 : 0.94,
            letterSpacing: '-0.05em',
            fontVariantNumeric: 'tabular-nums',
            userSelect: 'none',
            color: v2TextInk,
            transition: 'color 220ms ease',
          }}
        >
          {v2BigNum}
        </span>
      </div>
    );
  }

  // V1 Loader: Primary theme color filling cleanly from bottom up + gravity/buoyancy floating two-digit numeral
  const bottomClipPct = 100 - clampedFillPct;
  const v1TextAlignStyle: React.CSSProperties = {
    position: 'fixed',
    inset: 0,
    display: 'flex',
    padding: '0 clamp(24px, 5vw, 56px)',
    alignItems: 'flex-start',
    justifyContent: loaderFlex.justifyContent,
    pointerEvents: 'none',
  };
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100dvh',
        minHeight: '100%',
        zIndex: 99999,
        background: v1LighterBase,
        overflow: 'hidden',
        opacity: fadingOut ? 0 : 1,
        pointerEvents: fadingOut ? 'none' : 'auto',
        transition: 'opacity 460ms cubic-bezier(0.22, 1, 0.36, 1), background-color 240ms ease',
      }}
    >
      {/* Rising theme fill */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: `${clampedFillPct}%`,
          background: effectiveBg,
        }}
      />

      {/* Top unfilled half of buoyant floating two-digit numeral */}
      <div style={{ ...v1TextAlignStyle, zIndex: 2 }}>
        <span
          ref={buoySpanRefA}
          style={{
            display: 'inline-block',
            transformOrigin: '50% 60%',
            willChange: 'transform',
            fontFamily: loaderFontCss,
            fontSize: 'clamp(80px, 18vw, 200px)',
            fontWeight: 700,
            lineHeight: 0.9,
            letterSpacing: '-0.05em',
            fontVariantNumeric: 'tabular-nums',
            userSelect: 'none',
            color: v1BaseInk,
          }}
        >
          {twoDigitV1}
        </span>
      </div>

      {/* Filled half clipped seamlessly across full viewport */}
      <div
        aria-hidden="true"
        style={{
          ...v1TextAlignStyle,
          zIndex: 3,
          clipPath: `inset(${bottomClipPct}% 0 0 0)`,
        }}
      >
        <span
          ref={buoySpanRefB}
          style={{
            display: 'inline-block',
            transformOrigin: '50% 60%',
            willChange: 'transform',
            fontFamily: loaderFontCss,
            fontSize: 'clamp(80px, 18vw, 200px)',
            fontWeight: 700,
            lineHeight: 0.9,
            letterSpacing: '-0.05em',
            fontVariantNumeric: 'tabular-nums',
            userSelect: 'none',
            color: v1FillInk,
          }}
        >
          {twoDigitV1}
        </span>
      </div>
    </div>
  );
};
