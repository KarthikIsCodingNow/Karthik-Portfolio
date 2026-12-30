import { type MotionValue } from 'framer-motion';
import { useEffect, useRef } from 'react';
import type { SpheresPhysicsMode, SpheresRenderStyle } from '../shared/customization';
import {
  clearScreenBallsSnapshot,
  hammerRuntime,
  updateScreenBallsSnapshot,
  type ScreenBallSample,
} from '../lib/ballCursorBridge';
import { drawLogoOnSphere, type LoadedSphereLogo } from '../lib/sphereLogoBake';
import { drawHanddrawnBall, loadHanddrawnBallSprites } from '../lib/handdrawnBalls';
import { preloadBossSprites } from '../lib/bossSprites';
import { playImpactHit } from '../../utils/soundHaptics';

interface ShardParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  rotVel: number;
  skew: number;
  color: string;
  alpha: number;
}

interface BreakRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  alpha: number;
  cracks: number[];
}

interface SphereBody {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  mass: number;
  colorIndex: number;
  orbitPhase: number;
  orbitSpeed: number;
  spinAngle: number;
  spinVel: number;
  yawAngle: number;
  yawVel: number;
  revolvePhase: number;
  revolveSpeed: number;
  spawnRatioX: number;
  logoIndex: number;
  leaving: boolean;
}

interface BackgroundSpheresCanvasProps {
  enabled: boolean;
  count: number;
  opacity: number;
  seed: number;
  palette: string[];
  physicsMode: SpheresPhysicsMode;
  renderStyle: SpheresRenderStyle;
  enableSandClockProgress: boolean;
  enableBallLogos?: boolean;
  useHanddrawnBalls?: boolean;
  customBallSprites?: string[];
  skillLogos?: string[];
  bakedSkillLogos?: Record<string, string>;
  totalSlides: number;
  scrollProgress: MotionValue<number>;
  evaporate?: boolean;
  introLocked?: boolean;
  burstNonce?: number;
  resetShardsNonce?: number;
  onSphereBreak?: (fractureProgress: number) => void;
  onTriggerBossFight?: () => void;
  viewportSize?: { width: number; height: number };
}

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function parseHexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (clean.length === 6) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return [23, 23, 23];
}

function tintHex(rgb: [number, number, number], whiteMix: number): string {
  const r = Math.round(rgb[0] + (255 - rgb[0]) * whiteMix);
  const g = Math.round(rgb[1] + (255 - rgb[1]) * whiteMix);
  const b = Math.round(rgb[2] + (255 - rgb[2]) * whiteMix);
  return `rgb(${r}, ${g}, ${b})`;
}

function shadeHex(rgb: [number, number, number], factor: number): string {
  const r = Math.max(0, Math.min(255, Math.round(rgb[0] * factor)));
  const g = Math.max(0, Math.min(255, Math.round(rgb[1] * factor)));
  const b = Math.max(0, Math.min(255, Math.round(rgb[2] * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

export function BackgroundSpheresCanvas({
  enabled,
  count,
  opacity,
  seed,
  palette,
  physicsMode = 'magnet',
  renderStyle = '3d',
  enableSandClockProgress = true,
  enableBallLogos = false,
  useHanddrawnBalls = true,
  customBallSprites,
  skillLogos = [],
  bakedSkillLogos = {},
  totalSlides = 8,
  scrollProgress,
  evaporate = false,
  introLocked = false,
  burstNonce = 0,
  resetShardsNonce = 0,
  onSphereBreak,
  onTriggerBossFight,
  viewportSize,
}: BackgroundSpheresCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paletteRef = useRef(palette);
  const opacityRef = useRef(opacity);
  const introLockedRef = useRef(introLocked);
  const evaporateRef = useRef(evaporate);
  const modeRef = useRef<SpheresPhysicsMode>(physicsMode);
  const renderStyleRef = useRef<SpheresRenderStyle>(renderStyle);
  const sandClockRef = useRef(enableSandClockProgress);
  const enableLogosRef = useRef(enableBallLogos);
  const useHanddrawnBallsRef = useRef(useHanddrawnBalls);
  const ballSpritesRef = useRef<HTMLImageElement[]>([]);
  const loadedLogosRef = useRef<LoadedSphereLogo[]>([]);
  const totalSlidesRef = useRef(totalSlides);
  const scrollProgressMotionRef = useRef(scrollProgress);
  const onBreakRef = useRef(onSphereBreak);
  const onBossRef = useRef(onTriggerBossFight);
  const spheresRef = useRef<SphereBody[]>([]);
  const shardsRef = useRef<ShardParticle[]>([]);
  const ringsRef = useRef<BreakRing[]>([]);
  const brokenCountRef = useRef(0);
  const peakBallCountRef = useRef(0);
  const bossTriggeredRef = useRef(false);
  const nextIdRef = useRef(1);

  paletteRef.current = palette;
  opacityRef.current = opacity;
  introLockedRef.current = introLocked;
  evaporateRef.current = evaporate;
  modeRef.current = physicsMode;
  renderStyleRef.current = renderStyle;
  sandClockRef.current = enableSandClockProgress;
  enableLogosRef.current = enableBallLogos;
  useHanddrawnBallsRef.current = useHanddrawnBalls;
  totalSlidesRef.current = Math.max(2, totalSlides);
  scrollProgressMotionRef.current = scrollProgress;
  onBreakRef.current = onSphereBreak;
  onBossRef.current = onTriggerBossFight;

  useEffect(() => {
    brokenCountRef.current = 0;
    peakBallCountRef.current = 0;
    bossTriggeredRef.current = false;
    shardsRef.current = [];
    ringsRef.current = [];
    onBreakRef.current?.(0);
  }, [resetShardsNonce]);

  const skillLogosKey = skillLogos.filter(Boolean).join('|');
  const bakedLogosKey = JSON.stringify(bakedSkillLogos || {});

  useEffect(() => {
    let active = true;
    const list: LoadedSphereLogo[] = [];
    for (const url of skillLogos) {
      if (!url) continue;
      const bakedUrl = bakedSkillLogos?.[url];
      const img = new Image();
      let triedFallback = false;
      img.onload = () => {
        if (!active) return;
        if (!list.some((item) => item.img === img)) {
          list.push({ img, isBakedSheet: Boolean(bakedUrl && !triedFallback) });
        }
      };
      img.onerror = () => {
        if (!active || triedFallback || !bakedUrl) return;
        triedFallback = true;
        img.src = url;
      };
      img.src = bakedUrl || url;
    }
    loadedLogosRef.current = list;
    return () => {
      active = false;
      loadedLogosRef.current = [];
    };
  }, [skillLogosKey, bakedLogosKey]);

  const ballSpritesKey = (customBallSprites ?? []).filter(Boolean).join('|');
  useEffect(() => {
    let active = true;
    void loadHanddrawnBallSprites(customBallSprites).then((imgs) => {
      if (active) ballSpritesRef.current = imgs;
    });
    return () => {
      active = false;
    };
  }, [ballSpritesKey]);

  // Initial slide-1 burst when launching upward out of the 3D KG. tub
  useEffect(() => {
    if (burstNonce <= 0) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const cx = w / 2;
    const cy = h * 0.54;
    const slides = Math.max(2, totalSlidesRef.current);
    const densityScale = 0.72 + Math.max(4, Math.min(32, count)) / 24;
    const poolSize = Math.max(104, Math.min(210, Math.round(((w * h) / 7200) * densityScale)));
    const initialCount = sandClockRef.current
      ? Math.max(12, Math.round(poolSize / slides))
      : Math.max(10, Math.min(48, count * 2));

    const rand = mulberry32((seed || 2026) + burstNonce * 17);
    const base = Math.min(w, h);
    const list: SphereBody[] = [];

    for (let i = 0; i < initialCount; i++) {
      const r = Math.max(15, Math.min(44, base * (0.024 + rand() * 0.022)));
      const spread = ((i / Math.max(1, initialCount)) - 0.5) * Math.PI * 1.15;
      list.push({
        id: nextIdRef.current++,
        x: cx + (rand() - 0.5) * 68,
        y: cy + (rand() - 0.5) * 24,
        vx: Math.sin(spread) * (7 + rand() * 6),
        vy: -(16 + rand() * 11),
        r,
        mass: r * r,
        colorIndex: Math.floor(rand() * Math.max(1, paletteRef.current.length)),
        orbitPhase: rand() * Math.PI * 2,
        orbitSpeed: (rand() > 0.5 ? 1 : -1) * (0.005 + rand() * 0.006),
        spinAngle: (rand() - 0.5) * 0.8,
        spinVel: (rand() > 0.5 ? 1 : -1) * (0.012 + rand() * 0.016),
        yawAngle: (rand() - 0.5) * Math.PI * 1.4,
        yawVel: (rand() > 0.5 ? 1 : -1) * (0.014 + rand() * 0.018),
        revolvePhase: rand() * Math.PI * 2,
        revolveSpeed: (rand() > 0.5 ? 1 : -1) * (0.009 + rand() * 0.012),
        spawnRatioX: 0.06 + rand() * 0.88,
        logoIndex: Math.floor(rand() * 1000),
        leaving: false,
      });
    }
    spheresRef.current = list;
  }, [burstNonce, count, seed]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !enabled) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rand = mulberry32(seed || 2026);

    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = 0;

    const pointer = { x: -9999, y: -9999, vx: 0, vy: 0, active: false };
    const spheres = spheresRef.current;

    const computePoolSize = (w: number, h: number) => {
      const densityScale = 0.72 + Math.max(4, Math.min(32, count)) / 24;
      const isCompact = w <= 768 || window.matchMedia('(pointer: coarse)').matches;
      const rawPool = Math.round(((w * h) / (isCompact ? 11500 : 7200)) * densityScale);
      return isCompact
        ? Math.max(28, Math.min(46, rawPool))
        : Math.max(104, Math.min(210, rawPool));
    };

    const spawnNewBall = (fromTop: boolean): SphereBody => {
      const base = Math.min(width, height);
      const r = Math.max(15, Math.min(44, base * (0.023 + rand() * 0.022)));
      const sx = 0.05 + rand() * 0.9;
      return {
        id: nextIdRef.current++,
        x: sx * width,
        y: fromTop ? -r - rand() * 26 : (0.14 + rand() * 0.72) * height,
        vx: (rand() - 0.5) * 1.8,
        vy: fromTop ? 2.8 + rand() * 3.5 : (rand() - 0.5) * 1.2,
        r,
        mass: r * r,
        colorIndex: Math.floor(rand() * Math.max(1, paletteRef.current.length)),
        orbitPhase: rand() * Math.PI * 2,
        orbitSpeed: (rand() > 0.5 ? 1 : -1) * (0.004 + rand() * 0.006),
        spinAngle: (rand() - 0.5) * 0.8,
        spinVel: (rand() > 0.5 ? 1 : -1) * (0.012 + rand() * 0.016),
        yawAngle: (rand() - 0.5) * Math.PI * 1.4,
        yawVel: (rand() > 0.5 ? 1 : -1) * (0.014 + rand() * 0.018),
        revolvePhase: rand() * Math.PI * 2,
        revolveSpeed: (rand() > 0.5 ? 1 : -1) * (0.009 + rand() * 0.012),
        spawnRatioX: sx,
        logoIndex: Math.floor(rand() * 1000),
        leaving: false,
      };
    };

    const resize = () => {
      width = Math.max(320, viewportSize?.width ?? window.innerWidth);
      height = Math.max(320, viewportSize?.height ?? window.innerHeight);
      const isCompact = width <= 768 || window.matchMedia('(pointer: coarse)').matches;
      const dpr = isCompact
        ? Math.min(window.devicePixelRatio || 1, 1.1)
        : Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      for (const b of spheres) {
        b.x = Math.max(b.r, Math.min(width - b.r, b.x));
        if (!b.leaving) {
          b.y = Math.min(height - b.r, b.y);
        }
      }
    };

    resize();
    window.addEventListener('resize', resize);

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

    const onPointerDown = (e: PointerEvent) => {
      const CURSOR_MASS = 4400;
      for (const b of spheres) {
        const dx = b.x - e.clientX;
        const dy = b.y - e.clientY;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < 310) {
          const massFactor = (2 * CURSOR_MASS) / (CURSOR_MASS + b.mass);
          const impulse = ((310 - dist) / 310) * 11.5 * massFactor;
          b.vx += (dx / dist) * impulse;
          b.vy += (dy / dist) * impulse - 4.2 * massFactor;
        }
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('pointerdown', onPointerDown, { passive: true });

    const renderFrame = () => {
      ctx.clearRect(0, 0, width, height);
      const colors = paletteRef.current;
      const alpha = Math.max(0.1, Math.min(1, opacityRef.current));
      const isCoarseRender =
        width <= 768 ||
        (typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches);
      // Mobile always renders simple 2D spheres without logos for silky 60fps; desktop obeys Admin settings
      const is3D = isCoarseRender ? false : renderStyleRef.current === '3d';
      const logos = loadedLogosRef.current;
      const drawLogos = !isCoarseRender && enableLogosRef.current && logos.length > 0;
      ctx.globalAlpha = introLockedRef.current ? 0 : alpha;

      const snapshot: ScreenBallSample[] = [];
      for (const b of spheres) {
        const hex = colors[b.colorIndex % colors.length] || '#171717';
        const drawR = is3D
          ? b.r * (1 + Math.sin(b.revolvePhase) * 0.065)
          : b.r;
        if (!introLockedRef.current) {
          snapshot.push({ x: b.x, y: b.y, r: drawR, color: hex });
        }

        const hdSprites = ballSpritesRef.current;
        const useHanddrawn =
          !isCoarseRender &&
          useHanddrawnBallsRef.current &&
          hdSprites.length > 0 &&
          drawR >= 10;

        if (useHanddrawn) {
          const sprite = hdSprites[b.id % hdSprites.length]!;
          const logoEntry =
            drawLogos && drawR >= 10
              ? logos[b.logoIndex % logos.length]
              : undefined;
          drawHanddrawnBall({
            ctx,
            sprite,
            hexColor: hex,
            x: b.x,
            y: b.y,
            r: drawR,
            spinAngle: b.spinAngle,
            yawAngle: b.yawAngle,
            is3D,
            logoEntry,
          });
        } else {
          ctx.beginPath();
          ctx.arc(b.x, b.y, drawR, 0, Math.PI * 2);

          if (!is3D) {
            ctx.fillStyle = hex;
            ctx.fill();
          } else {
            const rgb = parseHexToRgb(hex);
            const grad = ctx.createRadialGradient(
              b.x - drawR * 0.3,
              b.y - drawR * 0.34,
              drawR * 0.08,
              b.x,
              b.y,
              drawR
            );
            grad.addColorStop(0, tintHex(rgb, 0.56));
            grad.addColorStop(0.45, hex);
            grad.addColorStop(1, shadeHex(rgb, 0.62));
            ctx.fillStyle = grad;
            ctx.fill();
          }

          if (drawLogos && drawR >= 10) {
            const logoEntry = logos[b.logoIndex % logos.length];
            if (logoEntry) {
              drawLogoOnSphere(
                ctx,
                logoEntry,
                b.x,
                b.y,
                drawR,
                is3D,
                b.yawAngle,
                b.spinAngle
              );
            }
          }
        }
      }

      // Draw fracture shockwaves & crack lines
      for (const ring of ringsRef.current) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, ring.alpha);
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        for (const ang of ring.cracks) {
          ctx.beginPath();
          ctx.moveTo(ring.x + Math.cos(ang) * (ring.r * 0.25), ring.y + Math.sin(ang) * (ring.r * 0.25));
          ctx.lineTo(ring.x + Math.cos(ang) * (ring.r * 1.15), ring.y + Math.sin(ang) * (ring.r * 1.15));
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw tumbling angular sphere fracture wedges
      for (const sh of shardsRef.current) {
        ctx.save();
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.rot);
        ctx.globalAlpha = Math.max(0, sh.alpha);
        ctx.fillStyle = sh.color;
        ctx.beginPath();
        ctx.moveTo(-sh.size * 0.85, -sh.size * 0.45);
        ctx.lineTo(sh.size * (0.9 + sh.skew * 0.3), -sh.size * 0.25);
        ctx.lineTo(sh.size * 0.35, sh.size * 0.78);
        ctx.lineTo(-sh.size * 0.55, sh.size * 0.4);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.restore();
      }
      if (!introLockedRef.current && !isCoarseNow) {
        updateScreenBallsSnapshot(snapshot);
      }
      ctx.globalAlpha = 1;
    };

    const isCoarseNow = width <= 768 || window.matchMedia('(pointer: coarse)').matches;

    const stepPhysics = () => {
      if (introLockedRef.current) {
        rafId = 0;
        return;
      }

      // Mobile always uses simple non-interactive ballpit; desktop obeys Admin physicsMode
      const mode: SpheresPhysicsMode = isCoarseNow ? 'ballpit' : modeRef.current;
      const isEvaporating = evaporateRef.current;
      const useSandClock = sandClockRef.current;
      const rawProg = Math.max(0, Math.min(1, scrollProgressMotionRef.current.get()));
      const slides = Math.max(2, totalSlidesRef.current);

      // Continuous slide-by-slide fill (or 0 target when evaporating at finale!)
      const fillRatio = (1 + rawProg * (slides - 1)) / slides;
      const fullPool = computePoolSize(width, height);
      const rawTargetCount = isEvaporating
        ? 0
        : useSandClock
        ? Math.max(6, Math.round(fillRatio * fullPool))
        : Math.max(8, Math.min(isCoarseNow ? 20 : 64, count * 2));
      const targetCount = rawTargetCount;

      // Step & cull shatter shards and impact shockwaves
      const rings = ringsRef.current;
      for (let i = rings.length - 1; i >= 0; i--) {
        const rg = rings[i];
        rg.r += (rg.maxR - rg.r) * 0.26 + 2.2;
        rg.alpha -= 0.065;
        if (rg.alpha <= 0) rings.splice(i, 1);
      }

      const shards = shardsRef.current;
      for (let i = shards.length - 1; i >= 0; i--) {
        const sh = shards[i];
        sh.vy += 0.42;
        sh.vx *= 0.985;
        sh.x += sh.vx;
        sh.y += sh.vy;
        sh.rot += sh.rotVel;
        sh.alpha -= 0.022;
        if (sh.alpha <= 0 || sh.y > height + 60) {
          shards.splice(i, 1);
        }
      }

      // Pause auto-refilling while the secret hammer is actively breaking balls
      const activeList = spheres.filter((b) => !b.leaving);
      const leavingList = spheres.filter((b) => b.leaving);

      if (hammerRuntime.active) {
        peakBallCountRef.current = Math.max(
          peakBallCountRef.current,
          activeList.length + brokenCountRef.current
        );
      }

      if (isEvaporating) {
        for (const b of spheres) {
          b.leaving = true;
        }
      } else if (!hammerRuntime.active && activeList.length < targetCount) {
        const deficit = targetCount - activeList.length;
        const stepAdd = Math.min(4, deficit);
        for (let k = 0; k < stepAdd; k++) {
          if (leavingList.length > 0) {
            const rev = leavingList.pop()!;
            rev.leaving = false;
            rev.vy = Math.max(2, rev.vy + 4);
          } else {
            spheres.push(spawnNewBall(useSandClock && !isCoarseNow));
          }
        }
      } else if (activeList.length > targetCount) {
        let excess = activeList.length - targetCount;
        for (let i = spheres.length - 1; i >= 0 && excess > 0; i--) {
          if (!spheres[i].leaving) {
            spheres[i].leaving = true;
            spheres[i].vy = Math.min(spheres[i].vy, -3.5);
            excess--;
          }
        }
      }

      const bottomFloorY = height - 4;
      const CURSOR_MASS = 4400;

      for (let i = spheres.length - 1; i >= 0; i--) {
        const b = spheres[i];
        b.orbitPhase += b.orbitSpeed;
        b.revolvePhase += b.revolveSpeed;
        const rollDelta = b.vx / Math.max(14, b.r);
        if (renderStyleRef.current === '2d') {
          b.spinAngle += b.spinVel + rollDelta * 0.65;
        } else {
          b.yawAngle += b.yawVel + rollDelta * 0.72;
          if (b.yawAngle > Math.PI) b.yawAngle -= Math.PI * 2;
          if (b.yawAngle < -Math.PI) b.yawAngle += Math.PI * 2;
          b.spinAngle += b.spinVel * 0.55 + (b.vy / Math.max(14, b.r)) * 0.25;
        }

        // Secret Hammer Destruction Check
        if (
          hammerRuntime.active &&
          !b.leaving &&
          (hammerRuntime.speed > 1.8 || hammerRuntime.smashing)
        ) {
          const hdx = b.x - hammerRuntime.headX;
          const hdy = b.y - hammerRuntime.headY;
          if (Math.hypot(hdx, hdy) < b.r + 42) {
            const hex = paletteRef.current[b.colorIndex % paletteRef.current.length] || '#ff6100';
            const impactAng = Math.atan2(b.y - hammerRuntime.headY, b.x - hammerRuntime.headX);
            rings.push({
              x: b.x,
              y: b.y,
              r: b.r * 0.45,
              maxR: b.r * 2.15 + 16,
              color: hex,
              alpha: 0.9,
              cracks: Array.from({ length: 6 }, (_, c) => (c / 6) * Math.PI * 2 + Math.random() * 0.35),
            });
            for (let s = 0; s < 14; s++) {
              const ang = (s / 14) * Math.PI * 2 + Math.random() * 0.35;
              const spd = 4.5 + Math.random() * 8.5;
              shards.push({
                x: b.x + Math.cos(ang) * (b.r * 0.38),
                y: b.y + Math.sin(ang) * (b.r * 0.38),
                vx: Math.cos(ang) * spd + Math.cos(impactAng) * 2.4,
                vy: Math.sin(ang) * spd + Math.sin(impactAng) * 2.4 - 2.6,
                size: Math.max(4, b.r * (0.22 + Math.random() * 0.18)),
                rot: Math.random() * Math.PI * 2,
                rotVel: (Math.random() - 0.5) * 0.38,
                skew: Math.random() - 0.5,
                color: s % 5 === 0 ? '#ffffff' : hex,
                alpha: 1,
              });
            }
            spheres.splice(i, 1);
            brokenCountRef.current += 1;
            if (brokenCountRef.current >= 1) {
              preloadBossSprites();
            }
            playImpactHit(true, false);

            const neededToTrigger = Math.max(6, Math.ceil(peakBallCountRef.current * 0.72));
            const progress = Math.min(1, brokenCountRef.current / neededToTrigger);
            onBreakRef.current?.(progress);

            if (
              !bossTriggeredRef.current &&
              (brokenCountRef.current >= neededToTrigger || spheres.filter((s) => !s.leaving).length <= 2)
            ) {
              bossTriggeredRef.current = true;
              onBreakRef.current?.(1);
              onBossRef.current?.();
            }
            continue;
          }
        }

        if (b.leaving) {
          // Reverse sand-clock or finale evaporation mist floating gently upward & shrinking
          if (isEvaporating) {
            b.vy -= 0.45;
            b.vx += Math.sin(b.orbitPhase * 2) * 0.14;
            b.r *= 0.985;
            b.vy = Math.max(-11, b.vy);
          } else {
            b.vy -= 1.25;
            b.vy = Math.max(-18, b.vy);
          }
          b.vx *= 0.96;
          b.x += b.vx;
          b.y += b.vy;
          if (b.y + b.r < -28 || b.r < 1.5) {
            spheres.splice(i, 1);
          }
          continue;
        }

        if (isCoarseNow) {
          // Simple non-interactive 2D ball pit on mobile: balls fall into place smoothly without pointer/O(N^2) load
          const restY = Math.min(bottomFloorY - b.r, (0.58 + ((b.id % 17) / 16) * 0.36) * height);
          if (b.y < restY) {
            b.vy = Math.min(9.5, b.vy + 0.42);
            b.y = Math.min(restY, b.y + b.vy);
          } else {
            b.vy = 0;
            b.y = restY + Math.sin(b.orbitPhase) * 1.4;
          }
          continue;
        }

        if (mode === 'magnet') {
          // Heavenly bodies: repelling magnets that rotate & revolve smoothly in orbits
          const revAmpX = renderStyleRef.current === '3d' ? 46 : 26;
          const revAmpY = renderStyleRef.current === '3d' ? 28 : 16;
          const targetX =
            b.spawnRatioX * width +
            Math.cos(b.revolvePhase) * revAmpX +
            Math.cos(b.orbitPhase) * 18;
          const bandHeight = useSandClock ? Math.max(0.16, fillRatio) * 0.88 : 0.78;
          const minYFrac = Math.max(0.06, 0.94 - bandHeight);
          const normSlot = (b.id % 17) / 16;
          const targetY =
            (minYFrac + normSlot * bandHeight) * height +
            Math.sin(b.revolvePhase * 1.15) * revAmpY +
            Math.sin(b.orbitPhase * 1.1) * 12;

          b.vx += (targetX - b.x) * 0.0024;
          b.vy += (targetY - b.y) * 0.011;
          b.vx *= 0.96;
          b.vy *= 0.94;
        } else if (mode === 'ballpit') {
          // Simple ball pit: continuous downward gravity + subtle orbital swirl in 3D
          b.vy += 0.44;
          if (renderStyleRef.current === '3d') {
            b.vx += Math.cos(b.revolvePhase) * 0.035;
          }
          b.vx *= 0.985;
          b.vy *= 0.992;
        } else {
          // Pogo-Stick mode: strong gravity + rhythmic vertical pogo-spring hops
          b.vy += 0.54;
          if (b.y + b.r >= bottomFloorY && b.vy > 0) {
            b.y = bottomFloorY - b.r;
            b.vy = -(8.5 + (b.id % 5) * 1.6);
            b.vx += Math.sin(b.revolvePhase) * 0.85;
          }
          b.vx *= 0.985;
          b.vy *= 0.994;
        }

        // Smooth heavy-mass cursor wake physics (desktop only; non-interactive on mobile)
        if (!isCoarseNow && pointer.active) {
          const dx = b.x - pointer.x;
          const dy = b.y - pointer.y;
          const dist = Math.hypot(dx, dy) || 1;
          const reach = b.r + (mode === 'magnet' ? 145 : 105);
          if (dist < reach) {
            const t = (reach - dist) / reach;
            const smoothCurve = t * t;
            const massFactor = (2 * CURSOR_MASS) / (CURSOR_MASS + b.mass);
            const radialPush = Math.min(2.2, smoothCurve * 1.45 * massFactor);
            const wakeVx = Math.max(-5, Math.min(5, pointer.vx * 0.075 * massFactor * smoothCurve));
            const wakeVy = Math.max(-5, Math.min(5, pointer.vy * 0.075 * massFactor * smoothCurve));
            b.vx += (dx / dist) * radialPush + wakeVx;
            b.vy += (dy / dist) * radialPush + wakeVy;
          }
        }

        const maxSpeed = 16;
        const speed = Math.hypot(b.vx, b.vy);
        if (speed > maxSpeed) {
          b.vx = (b.vx / speed) * maxSpeed;
          b.vy = (b.vy / speed) * maxSpeed;
        }

        b.x += b.vx;
        b.y += b.vy;

        // Container walls (allow entering from above if y < 0; clamp bottom/left/right)
        if (b.x - b.r < 0) {
          b.x = b.r;
          b.vx = Math.abs(b.vx) * 0.65;
        } else if (b.x + b.r > width) {
          b.x = width - b.r;
          b.vx = -Math.abs(b.vx) * 0.65;
        }
        if (b.y + b.r > bottomFloorY) {
          b.y = bottomFloorY - b.r;
          const restitution = mode === 'ballpit' ? 0.2 : mode === 'pogo' ? 0.88 : 0.48;
          b.vy = -Math.abs(b.vy) * restitution;
          if (mode === 'ballpit') {
            b.vx *= 0.94; // smooth floor rolling friction
          }
        }
      }

      // Smooth multi-pass relaxation solver (desktop only; mobile balls stay non-interactive in place)
      const solverPasses = isCoarseNow ? 0 : mode === 'ballpit' ? 4 : 2;
      for (let pass = 0; pass < solverPasses; pass++) {
        for (let i = 0; i < spheres.length; i++) {
          const a = spheres[i];
          if (a.leaving) continue;
          for (let j = i + 1; j < spheres.length; j++) {
            const b = spheres[j];
            if (b.leaving) continue;

            const dx = b.x - a.x;
            const maxInteract = a.r + b.r + (mode === 'magnet' ? 62 : 2);
            if (Math.abs(dx) > maxInteract) continue;
            const dy = b.y - a.y;
            if (Math.abs(dy) > maxInteract) continue;
            const distSq = dx * dx + dy * dy;
            if (distSq > maxInteract * maxInteract) continue;

            const dist = Math.sqrt(distSq) || 0.001;
            const nx = dx / dist;
            const ny = dy / dist;

            if (mode === 'magnet' && pass === 0) {
              const field = a.r + b.r + 62;
              const t = (field - dist) / field;
              const magForce = t * t * 0.24;
              a.vx -= nx * magForce;
              a.vy -= ny * magForce;
              b.vx += nx * magForce;
              b.vy += ny * magForce;
            }

            const minDist = a.r + b.r + (mode === 'ballpit' ? 1 : 3);
            if (dist < minDist) {
              const overlap = (minDist - dist) * 0.48;
              const totalMass = a.mass + b.mass;

              a.x -= nx * overlap * (b.mass / totalMass);
              a.y -= ny * overlap * (b.mass / totalMass);
              b.x += nx * overlap * (a.mass / totalMass);
              b.y += ny * overlap * (a.mass / totalMass);

              if (pass === 0) {
                const rvx = b.vx - a.vx;
                const rvy = b.vy - a.vy;
                const velAlongNormal = rvx * nx + rvy * ny;
                if (velAlongNormal < -0.45) {
                  const restitution = mode === 'ballpit' ? 0.22 : mode === 'pogo' ? 0.85 : 0.48;
                  const impulse = (-(1 + restitution) * velAlongNormal) / (1 / a.mass + 1 / b.mass);
                  a.vx -= (impulse / a.mass) * nx;
                  a.vy -= (impulse / a.mass) * ny;
                  b.vx += (impulse / b.mass) * nx;
                  b.vy += (impulse / b.mass) * ny;

                  if (mode === 'pogo' && Math.abs(ny) > 0.5) {
                    if (a.y < b.y) a.vy = Math.min(a.vy, -6.5);
                    else b.vy = Math.min(b.vy, -6.5);
                  }
                }
              }
            }
          }
        }
      }

      pointer.vx *= 0.6;
      pointer.vy *= 0.6;

      renderFrame();
      rafId = requestAnimationFrame(stepPhysics);
    };

    if (introLocked) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      clearScreenBallsSnapshot();
      return () => {
        window.removeEventListener('resize', resize);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerleave', onPointerLeave);
        window.removeEventListener('pointerdown', onPointerDown);
      };
    }

    if (reducedMotion) {
      renderFrame();
    } else {
      rafId = requestAnimationFrame(stepPhysics);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [enabled, count, seed, introLocked, viewportSize?.width, viewportSize?.height]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      className="folio-bg-spheres"
      aria-hidden="true"
    />
  );
}
