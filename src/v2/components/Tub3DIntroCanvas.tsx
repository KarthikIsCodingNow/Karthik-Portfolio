import { useEffect, useRef } from 'react';
import type { SpheresRenderStyle, TubLogoFontId } from '../shared/customization';
import {
  clearScreenBallsSnapshot,
  updateScreenBallsSnapshot,
  type ScreenBallSample,
} from '../lib/ballCursorBridge';
import { drawLogoOnSphere, type LoadedSphereLogo } from '../lib/sphereLogoBake';
import { drawHanddrawnBall, loadHanddrawnBallSprites } from '../lib/handdrawnBalls';

interface TubBall3D {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  colorIndex: number;
  phase: number;
  escaped: boolean;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface ProjectedPoint {
  sx: number;
  sy: number;
  cz: number;
}

interface Tub3DIntroCanvasProps {
  sides: number;
  ballCount: number;
  seed: number;
  tubColor: string;
  tubLogoUrl?: string;
  tubLogoText?: string;
  tubLogoFont?: TubLogoFontId;
  renderStyle: SpheresRenderStyle;
  enableBallLogos?: boolean;
  useHanddrawnBalls?: boolean;
  customBallSprites?: string[];
  enableGyro?: boolean;
  skillLogos?: string[];
  bakedSkillLogos?: Record<string, string>;
  palette: string[];
  launching: boolean;
  roomLit?: boolean;
  onTriggerLaunch: () => void;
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

function sub3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function dot3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function normalize3(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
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
  return [14, 34, 73];
}

function shadeRgb(rgb: [number, number, number], factor: number): string {
  const r = Math.max(0, Math.min(255, Math.round(rgb[0] * factor)));
  const g = Math.max(0, Math.min(255, Math.round(rgb[1] * factor)));
  const b = Math.max(0, Math.min(255, Math.round(rgb[2] * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

function tintRgb(rgb: [number, number, number], whiteMix: number): string {
  const r = Math.round(rgb[0] + (255 - rgb[0]) * whiteMix);
  const g = Math.round(rgb[1] + (255 - rgb[1]) * whiteMix);
  const b = Math.round(rgb[2] + (255 - rgb[2]) * whiteMix);
  return `rgb(${r}, ${g}, ${b})`;
}

function sampleQuad3D(
  t0: Vec3,
  t1: Vec3,
  b0: Vec3,
  b1: Vec3,
  u: number,
  v: number
): Vec3 {
  const topX = t0.x + (t1.x - t0.x) * u;
  const topY = t0.y + (t1.y - t0.y) * u;
  const topZ = t0.z + (t1.z - t0.z) * u;

  const botX = b0.x + (b1.x - b0.x) * u;
  const botY = b0.y + (b1.y - b0.y) * u;
  const botZ = b0.z + (b1.z - b0.z) * u;

  return {
    x: topX + (botX - topX) * v,
    y: topY + (botY - topY) * v,
    z: topZ + (botZ - topZ) * v,
  };
}

export function Tub3DIntroCanvas({
  sides,
  ballCount,
  seed,
  tubColor,
  tubLogoUrl = '',
  tubLogoText = 'GK.',
  tubLogoFont = 'sf-rounded',
  renderStyle,
  enableBallLogos = false,
  useHanddrawnBalls = true,
  customBallSprites,
  enableGyro = true,
  skillLogos = [],
  bakedSkillLogos = {},
  palette,
  launching,
  roomLit = false,
  onTriggerLaunch,
  viewportSize,
}: Tub3DIntroCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const launchingRef = useRef(launching);
  const roomLitRef = useRef(roomLit);
  const paletteRef = useRef(palette);
  const tubColorRef = useRef(tubColor);
  const renderStyleRef = useRef(renderStyle);
  const enableLogosRef = useRef(enableBallLogos);
  const useHanddrawnBallsRef = useRef(useHanddrawnBalls);
  const ballSpritesRef = useRef<HTMLImageElement[]>([]);
  const enableGyroRef = useRef(enableGyro);
  const tubLogoTextRef = useRef(tubLogoText);
  const tubLogoFontRef = useRef(tubLogoFont);
  const loadedLogosRef = useRef<LoadedSphereLogo[]>([]);
  const loadedTubLogoRef = useRef<HTMLImageElement | null>(null);
  const launchImpulseAppliedRef = useRef(false);
  const ballsRef = useRef<TubBall3D[]>([]);
  const downPosRef = useRef<{ x: number; y: number } | null>(null);

  launchingRef.current = launching;
  roomLitRef.current = roomLit;
  paletteRef.current = palette;
  tubColorRef.current = tubColor;
  renderStyleRef.current = renderStyle;
  enableLogosRef.current = enableBallLogos;
  useHanddrawnBallsRef.current = useHanddrawnBalls;
  enableGyroRef.current = enableGyro;
  tubLogoTextRef.current = tubLogoText;
  tubLogoFontRef.current = tubLogoFont;

  useEffect(() => {
    if (!tubLogoUrl) {
      loadedTubLogoRef.current = null;
      return;
    }
    let active = true;
    const img = new Image();
    img.onload = () => {
      if (active) loadedTubLogoRef.current = img;
    };
    img.src = tubLogoUrl;
    return () => {
      active = false;
    };
  }, [tubLogoUrl]);

  const tubSkillLogosKey = skillLogos.filter(Boolean).join('|');
  const tubBakedLogosKey = JSON.stringify(bakedSkillLogos || {});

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
  }, [tubSkillLogosKey, tubBakedLogosKey]);

  const tubBallSpritesKey = (customBallSprites ?? []).filter(Boolean).join('|');
  useEffect(() => {
    let active = true;
    void loadHanddrawnBallSprites(customBallSprites).then((imgs) => {
      if (active) ballSpritesRef.current = imgs;
    });
    return () => {
      active = false;
    };
  }, [tubBallSpritesKey]);

  useEffect(() => {
    if (launching && !launchImpulseAppliedRef.current) {
      launchImpulseAppliedRef.current = true;
      const balls = ballsRef.current;
      for (let i = 0; i < balls.length; i++) {
        const b = balls[i];
        const radial = Math.hypot(b.x, b.y) || 1;
        b.escaped = true;
        b.vx = (b.x / radial) * (4 + (i % 5) * 1.3) + (Math.random() - 0.5) * 3;
        b.vy = (b.y / radial) * (3 + (i % 4) * 1.1) + (Math.random() - 0.5) * 2.5;
        b.vz = 17 + (i % 6) * 2.6 + Math.random() * 6;
      }
    }
    if (!launching) {
      launchImpulseAppliedRef.current = false;
    }
  }, [launching]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const n = Math.max(4, Math.min(16, Math.round(sides || 8)));
    const totalBalls = Math.max(18, Math.min(36, Math.round(ballCount || 22)));
    const rand = mulberry32(seed || 2026);

    const R_BOT = 84;
    const R_TOP = 104;
    const H_TUB = 110;

    const balls: TubBall3D[] = [];
    for (let i = 0; i < totalBalls; i++) {
      const layer = Math.floor(i / 7);
      const radius = 14 + rand() * 8;
      const angle = rand() * Math.PI * 2;
      const maxRadial = (R_TOP - radius - 10) * Math.sqrt(rand() * 0.88);
      const bz = Math.min(H_TUB + 6, 56 + layer * 19 + rand() * 14);
      balls.push({
        x: Math.cos(angle) * maxRadial,
        y: Math.sin(angle) * maxRadial,
        z: bz,
        vx: (rand() - 0.5) * 0.4,
        vy: (rand() - 0.5) * 0.4,
        vz: (rand() - 0.5) * 0.25,
        r: radius,
        colorIndex: i % Math.max(1, paletteRef.current.length),
        phase: rand() * Math.PI * 2,
        escaped: false,
      });
    }
    ballsRef.current = balls;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = 0;
    let dpr = 1;
    let animTime = 0;
    const pointer = {
      targetNx: 0,
      targetNz: 0,
      nx: 0,
      nz: 0,
      sx: -9999,
      sy: -9999,
      vx: 0,
      vy: 0,
      active: false,
    };

    const gyro = { gx: 0, gy: 0, active: false };
    const onDeviceOrientation = (ev: DeviceOrientationEvent) => {
      if (!enableGyroRef.current) return;
      if (typeof ev.gamma === 'number' && typeof ev.beta === 'number') {
        gyro.gx = Math.max(-1, Math.min(1, ev.gamma / 32));
        gyro.gy = Math.max(-1, Math.min(1, (ev.beta - 35) / 35));
        gyro.active = true;
      }
    };
    const isCoarseDevice = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
    if (isCoarseDevice && enableGyroRef.current) {
      window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true });
    }
    const requestGyroOnce = () => {
      if (!isCoarseDevice || !enableGyroRef.current) return;
      const DevOr = window.DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (DevOr && typeof DevOr.requestPermission === 'function') {
        DevOr.requestPermission().catch(() => {});
      }
    };
    canvasRef.current?.addEventListener('pointerdown', requestGyroOnce, { once: true, passive: true });

    const resize = () => {
      width = Math.max(320, viewportSize?.width ?? window.innerWidth);
      height = Math.max(320, viewportSize?.height ?? window.innerHeight);
      const isCompact = width <= 768 || window.matchMedia('(pointer: coarse)').matches;
      dpr = isCompact
        ? Math.min(window.devicePixelRatio || 1, 1.15)
        : Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const onPointerMove = (e: PointerEvent) => {
      pointer.targetNx = (e.clientX / Math.max(1, width) - 0.5) * 2;
      pointer.targetNz = (e.clientY / Math.max(1, height) - 0.5) * 2;
      pointer.vx = pointer.active ? e.clientX - pointer.sx : 0;
      pointer.vy = pointer.active ? e.clientY - pointer.sy : 0;
      pointer.sx = e.clientX;
      pointer.sy = e.clientY;
      pointer.active = true;
    };
    const onPointerLeave = () => {
      pointer.active = false;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave);

    const botVerts: Vec3[] = [];
    const topVerts: Vec3[] = [];
    for (let k = 0; k < n; k++) {
      const theta = -Math.PI / 2 + (k - 0.5) * ((Math.PI * 2) / n);
      botVerts.push({
        x: R_BOT * Math.cos(theta),
        y: R_BOT * Math.sin(theta),
        z: 0,
      });
      topVerts.push({
        x: R_TOP * Math.cos(theta),
        y: R_TOP * Math.sin(theta),
        z: H_TUB,
      });
    }

    const drawSphere = (
      sx: number,
      sy: number,
      sr: number,
      hex: string,
      is3D: boolean,
      logoIndex: number
    ) => {
      const imgs = loadedLogosRef.current;
      const hdSprites = ballSpritesRef.current;
      const canHanddrawn =
        useHanddrawnBallsRef.current && hdSprites.length > 0 && sr >= 9;

      if (canHanddrawn) {
        const sprite = hdSprites[logoIndex % hdSprites.length]!;
        const entry =
          enableLogosRef.current && imgs.length > 0
            ? imgs[logoIndex % imgs.length]
            : undefined;
        const spin = animTime * (logoIndex % 2 === 0 ? 0.9 : -0.9) + logoIndex;
        const yaw = Math.sin(animTime * 0.75 + logoIndex * 1.3) * 0.95;
        drawHanddrawnBall({
          ctx,
          sprite,
          hexColor: hex,
          x: sx,
          y: sy,
          r: sr,
          spinAngle: spin,
          yawAngle: yaw,
          is3D,
          logoEntry: entry,
        });
        return;
      }

      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      if (!is3D) {
        ctx.fillStyle = hex;
        ctx.fill();
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        const rgb = parseHexToRgb(hex);
        const grad = ctx.createRadialGradient(
          sx - sr * 0.34,
          sy - sr * 0.38,
          sr * 0.08,
          sx,
          sy,
          sr
        );
        grad.addColorStop(0, tintRgb(rgb, 0.72));
        grad.addColorStop(0.36, tintRgb(rgb, 0.16));
        grad.addColorStop(0.78, shadeRgb(rgb, 0.88));
        grad.addColorStop(1, shadeRgb(rgb, 0.36));
        ctx.fillStyle = grad;
        ctx.fill();
      }

      if (enableLogosRef.current && imgs.length > 0 && sr >= 9) {
        const entry = imgs[logoIndex % imgs.length];
        if (entry) {
          const spin = animTime * (logoIndex % 2 === 0 ? 0.9 : -0.9) + logoIndex;
          const yaw = Math.sin(animTime * 0.75 + logoIndex * 1.3) * 0.95;
          drawLogoOnSphere(ctx, entry, sx, sy, sr, is3D, yaw, spin);
        }
      }
    };

    const renderLoop = () => {
      ctx.clearRect(0, 0, width, height);
      animTime += 0.016;

      pointer.nx += (pointer.targetNx - pointer.nx) * 0.085;
      pointer.nz += (pointer.targetNz - pointer.nz) * 0.085;

      const isLaunching = launchingRef.current;
      const is3D = renderStyleRef.current === '3d';
      const solidRgb = parseHexToRgb(tubColorRef.current || '#0e2249');

      // Cursor as Eye/POV orbiting around the 3D tub
      const camYaw = -pointer.nx * 0.72;
      const camDistXY = 395;
      const camPos: Vec3 = {
        x: Math.sin(camYaw) * camDistXY,
        y: -Math.cos(camYaw) * camDistXY,
        z: Math.max(135, Math.min(390, 270 - pointer.nz * 115)),
      };
      const lookTarget: Vec3 = { x: 0, y: 0, z: 54 };
      const forward = normalize3(sub3(lookTarget, camPos));
      const worldUp: Vec3 = { x: 0, y: 0, z: 1 };
      const right = normalize3(cross3(forward, worldUp));
      const up = cross3(right, forward);
      const focal = Math.min(width, height) * 0.94;

      const project = (p: Vec3): ProjectedPoint => {
        const rel = sub3(p, camPos);
        const cx = dot3(rel, right);
        const cy = dot3(rel, up);
        const cz = Math.max(40, dot3(rel, forward));
        return {
          sx: width / 2 + (cx / cz) * focal,
          sy: height / 2 - (cy / cz) * focal,
          cz,
        };
      };

      // Interactive heavy-mass cursor scoop & strike physics (F = m * a)
      const cursorSpeed = Math.hypot(pointer.vx, pointer.vy);
      const CURSOR_MASS = 4400;
      if (!isLaunching && pointer.active) {
        for (let i = 0; i < balls.length; i++) {
          const b = balls[i];
          const p = project({ x: b.x, y: b.y, z: b.z });
          const sr = Math.max(5, (b.r / p.cz) * focal);
          const dxS = p.sx - pointer.sx;
          const dyS = p.sy - pointer.sy;
          const distS = Math.hypot(dxS, dyS) || 0.001;
          const scoopReach = sr + 52;

          if (distS < scoopReach) {
            const falloff = (scoopReach - distS) / scoopReach;
            const ballMass = b.r * b.r;
            const massFactor = (2 * CURSOR_MASS) / (CURSOR_MASS + ballMass);
            const repX = (dxS / distS) * falloff * 2.1 * massFactor;
            const repY = (dyS / distS) * falloff * 2.1 * massFactor;
            const swipeX = pointer.vx * 0.34 * falloff * massFactor + repX;
            const swipeUp = -pointer.vy * 0.38 * falloff * massFactor - repY;

            b.vx += right.x * swipeX + up.x * swipeUp;
            b.vy += right.y * swipeX + up.y * swipeUp;
            b.vz +=
              right.z * swipeX +
              up.z * swipeUp +
              (cursorSpeed > 3 ? Math.min(6.4, cursorSpeed * 0.22 * massFactor) : 0.7) * falloff;
          }
        }
      }

      // Game-tutorial micro-wiggle cue inviting interaction without text
      const pulseEnvelope = Math.pow(Math.max(0, Math.sin(animTime * 1.15)), 10);
      const wiggleRoll = isLaunching ? 0 : Math.sin(animTime * 12.5) * pulseEnvelope * 0.048;
      const wiggleLift = isLaunching ? 0 : pulseEnvelope * 5.5;

      const transformTubVert = (v: Vec3): Vec3 => {
        const cosR = Math.cos(wiggleRoll);
        const sinR = Math.sin(wiggleRoll);
        const cz = v.z - H_TUB * 0.45;
        return {
          x: v.x * cosR - cz * sinR,
          y: v.y,
          z: v.x * sinR + cz * cosR + H_TUB * 0.45 + wiggleLift,
        };
      };
      const curBotVerts = botVerts.map(transformTubVert);
      const curTopVerts = topVerts.map(transformTubVert);

      // Update ball simulation (inside tub vs scooped out onto darkroom XY floor)
      for (let i = 0; i < balls.length; i++) {
        const b = balls[i];
        b.phase += 0.03;

        if (isLaunching) {
          b.x += b.vx;
          b.y += b.vy;
          b.z += b.vz;
          b.vz *= 0.992;
          continue;
        }

        const rxy = Math.hypot(b.x, b.y) || 0.001;
        // Mark as escaped if ball has risen clearly above the rim while moving outside
        if (!b.escaped && b.z > H_TUB + 4 && rxy > R_TOP - b.r * 0.5) {
          b.escaped = true;
        }

        if (b.escaped) {
          // Gravity arc outside the tub onto darkroom XY floor (z = 0)
          b.vz -= 0.45;
          b.vx *= 0.985;
          b.vy *= 0.985;
          b.x += b.vx;
          b.y += b.vy;
          b.z += b.vz;

          // Keep outside balls from penetrating solid outer tub wall from outside
          const hFrac = Math.max(0, Math.min(1, b.z / H_TUB));
          const outerWallR = (R_BOT + (R_TOP - R_BOT) * hFrac) + b.r + 2;
          const curRxy = Math.hypot(b.x, b.y) || 0.001;
          if (b.z < H_TUB + b.r * 0.3 && curRxy < outerWallR) {
            const nx = b.x / curRxy;
            const ny = b.y / curRxy;
            b.x = nx * outerWallR;
            b.y = ny * outerWallR;
            b.vx += nx * 1.4;
            b.vy += ny * 1.4;
          }

          if (b.z < b.r) {
            b.z = b.r;
            b.vz = Math.abs(b.vz) * 0.62;
          }
          // Floor boundary clamping so scooped balls stay in camera view
          const maxFloor = 260;
          if (curRxy > maxFloor) {
            const nx = b.x / curRxy;
            const ny = b.y / curRxy;
            b.x = nx * maxFloor;
            b.y = ny * maxFloor;
            b.vx = -b.vx * 0.7;
            b.vy = -b.vy * 0.7;
          }
        } else {
          // Brimming inside the solid tub
          const restZ = 56 + (i % 4) * 14;
          b.vz -= 0.22;
          if (b.z < restZ && b.vz < 0.8) {
            b.vz += (restZ - b.z) * 0.16;
          }
          b.vx += Math.cos(b.phase) * 0.028 + (enableGyroRef.current && gyro.active ? gyro.gx * 0.36 : 0);
          b.vy += Math.sin(b.phase * 1.13) * 0.028 + (enableGyroRef.current && gyro.active ? gyro.gy * 0.36 : 0);
          b.vx *= 0.94;
          b.vy *= 0.94;
          b.vz *= 0.93;

          b.x += b.vx;
          b.y += b.vy;
          b.z += b.vz;

          const heightRatio = Math.max(0, Math.min(1, b.z / H_TUB));
          const tubWallRadius = (R_BOT + (R_TOP - R_BOT) * heightRatio) * Math.cos(Math.PI / n) - b.r - 4;
          const curRxy = Math.hypot(b.x, b.y) || 0.001;
          if (b.z < H_TUB && curRxy > tubWallRadius) {
            const nx = b.x / curRxy;
            const ny = b.y / curRxy;
            b.x = nx * tubWallRadius;
            b.y = ny * tubWallRadius;
            b.vx -= nx * 0.45;
            b.vy -= ny * 0.45;
          }
          if (b.z < b.r + 3) {
            b.z = b.r + 3;
            b.vz = Math.abs(b.vz) * 0.45;
          }
        }
      }

      if (!isLaunching) {
        for (let i = 0; i < balls.length; i++) {
          for (let j = i + 1; j < balls.length; j++) {
            const a = balls[i];
            const b = balls[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dz = b.z - a.z;
            const dist = Math.hypot(dx, dy, dz) || 0.001;
            const minDist = a.r + b.r + 1.5;
            if (dist < minDist) {
              const overlap = (minDist - dist) * 0.5;
              const nx = dx / dist;
              const ny = dy / dist;
              const nz = dz / dist;
              a.x -= nx * overlap;
              a.y -= ny * overlap;
              a.z -= nz * overlap;
              b.x += nx * overlap;
              b.y += ny * overlap;
              b.z += nz * overlap;
            }
          }
        }
      }

      pointer.vx *= 0.55;
      pointer.vy *= 0.55;

      // 1. Overhead Spotlight Cast Floor Shadow & Spotlight Pool on XY plane (z = 0)
      const isLit = roomLitRef.current;
      const originFloor = project({ x: 0, y: 0, z: 0 });
      const poolGrad = ctx.createRadialGradient(
        originFloor.sx,
        originFloor.sy + 14,
        12,
        originFloor.sx,
        originFloor.sy + 14,
        Math.min(width, height) * 0.38
      );
      poolGrad.addColorStop(0, isLit ? 'rgba(0, 0, 0, 0.14)' : 'rgba(255, 255, 255, 0.16)');
      poolGrad.addColorStop(0.58, isLit ? 'rgba(0, 0, 0, 0.04)' : 'rgba(255, 255, 255, 0.03)');
      poolGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = poolGrad;
      ctx.beginPath();
      ctx.ellipse(
        originFloor.sx,
        originFloor.sy + 14,
        Math.min(width, height) * 0.38,
        Math.min(width, height) * 0.14,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Grounded directional shadow cast directly under the overhead spotlight onto the XY floor
      const shadowScale = 1.24 + wiggleLift * 0.012;
      const spotShadowVerts = botVerts.map((v) =>
        project({
          x: v.x * shadowScale,
          y: v.y * shadowScale + 4,
          z: 0,
        })
      );
      ctx.save();
      ctx.filter = 'blur(12px)';
      ctx.beginPath();
      spotShadowVerts.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      });
      ctx.closePath();
      ctx.fillStyle = isLit ? 'rgba(0, 0, 0, 0.34)' : 'rgba(0, 0, 0, 0.72)';
      ctx.fill();
      ctx.restore();

      // Tight ambient occlusion contact shadow directly beneath the tub footprint
      const contactVerts = curBotVerts.map((v) => project({ x: v.x * 1.04, y: v.y * 1.04 + 2, z: 0 }));
      ctx.save();
      ctx.filter = 'blur(3px)';
      ctx.beginPath();
      contactVerts.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      });
      ctx.closePath();
      ctx.fillStyle = isLit ? 'rgba(0, 0, 0, 0.28)' : 'rgba(0, 0, 0, 0.62)';
      ctx.fill();
      ctx.restore();

      interface TubFace {
        index: number;
        b0: Vec3;
        b1: Vec3;
        t1: Vec3;
        t0: Vec3;
        pb0: ProjectedPoint;
        pb1: ProjectedPoint;
        pt1: ProjectedPoint;
        pt0: ProjectedPoint;
        centerCz: number;
        isFront: boolean;
        facingness: number;
      }

      const faces: TubFace[] = [];
      let minFrontCz = Infinity;
      for (let k = 0; k < n; k++) {
        const next = (k + 1) % n;
        const b0 = curBotVerts[k];
        const b1 = curBotVerts[next];
        const t1 = curTopVerts[next];
        const t0 = curTopVerts[k];

        const edgeH = sub3(b1, b0);
        const edgeV = sub3(t0, b0);
        const outward = normalize3(cross3(edgeH, edgeV));
        const faceCenter: Vec3 = {
          x: (b0.x + b1.x + t1.x + t0.x) * 0.25,
          y: (b0.y + b1.y + t1.y + t0.y) * 0.25,
          z: (b0.z + b1.z + t1.z + t0.z) * 0.25,
        };
        const toCam = normalize3(sub3(camPos, faceCenter));
        const facingness = dot3(outward, toCam);

        const pb0 = project(b0);
        const pb1 = project(b1);
        const pt1 = project(t1);
        const pt0 = project(t0);
        const centerCz = (pb0.cz + pb1.cz + pt1.cz + pt0.cz) * 0.25;
        if (facingness > 0 && centerCz < minFrontCz) minFrontCz = centerCz;

        faces.push({
          index: k,
          b0,
          b1,
          t1,
          t0,
          pb0,
          pb1,
          pt1,
          pt0,
          centerCz,
          isFront: facingness > 0,
          facingness,
        });
      }

      const colors = paletteRef.current;
      const projectedBalls = balls
        .map((b, idx) => {
          const p = project({ x: b.x, y: b.y, z: b.z });
          const sr = Math.max(3, (b.r / p.cz) * focal);
          const hex = colors[b.colorIndex % colors.length] || '#ff6100';
          return { b, idx, p, sr, hex };
        })
        .sort((a, b) => b.p.cz - a.p.cz);

      // Update screen-space ball bridge for dynamic contrasting cursor
      const bridgeSamples: ScreenBallSample[] = projectedBalls.map(({ p, sr, hex }) => ({
        x: p.sx,
        y: p.sy,
        r: sr,
        color: hex,
      }));
      updateScreenBallsSnapshot(bridgeSamples);

      // Escaped balls clearly BEHIND the tub silhouette
      for (const { b, idx, p, sr, hex } of projectedBalls) {
        if (!b.escaped || b.z > H_TUB + 2 || p.cz <= minFrontCz) continue;
        drawSphere(p.sx, p.sy, sr, hex, is3D, idx);
      }

      // 2. Interior dark floor + interior back walls of the solid tub
      const projBot = curBotVerts.map(project);
      ctx.beginPath();
      projBot.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      });
      ctx.closePath();
      ctx.fillStyle = shadeRgb(solidRgb, 0.32);
      ctx.fill();

      const backFaces = faces.filter((f) => !f.isFront).sort((a, b) => b.centerCz - a.centerCz);
      for (const f of backFaces) {
        ctx.beginPath();
        ctx.moveTo(f.pb0.sx, f.pb0.sy);
        ctx.lineTo(f.pb1.sx, f.pb1.sy);
        ctx.lineTo(f.pt1.sx, f.pt1.sy);
        ctx.lineTo(f.pt0.sx, f.pt0.sy);
        ctx.closePath();

        ctx.fillStyle = shadeRgb(solidRgb, 0.4 + Math.abs(f.facingness) * 0.22);
        ctx.fill();
        ctx.strokeStyle = shadeRgb(solidRgb, 0.34);
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      // 3. Inside-tub balls drawn before solid front faces so rim occludes lower balls
      for (const { b, idx, p, sr, hex } of projectedBalls) {
        if (b.escaped || b.z > H_TUB + 2) continue;
        drawSphere(p.sx, p.sy, sr, hex, is3D, idx);
      }

      // 4. Solid Opaque Exterior Front Faces of the Tub matching theme tubColor (no white outline)
      const frontFaces = faces.filter((f) => f.isFront).sort((a, b) => b.centerCz - a.centerCz);
      for (const f of frontFaces) {
        ctx.beginPath();
        ctx.moveTo(f.pb0.sx, f.pb0.sy);
        ctx.lineTo(f.pb1.sx, f.pb1.sy);
        ctx.lineTo(f.pt1.sx, f.pt1.sy);
        ctx.lineTo(f.pt0.sx, f.pt0.sy);
        ctx.closePath();

        const lightFactor = f.index === 0 ? 1.0 : 0.72 + Math.max(0, f.facingness) * 0.28;
        ctx.fillStyle = shadeRgb(solidRgb, lightFactor);
        ctx.fill();
        // Self-shaded subtle seam edge matching solid wall tone (zero white outlines)
        ctx.strokeStyle = shadeRgb(solidRgb, lightFactor * 0.88);
        ctx.lineWidth = 0.9;
        ctx.stroke();

        if (f.index === 0 && f.facingness > 0.08) {
          const logoInk = '#f3f2eb';
          // Affine-project the 2D emblem directly onto the 3D slanted front quad basis so it never counter-rotates awkwardly
          const pC = project(sampleQuad3D(f.t0, f.t1, f.b0, f.b1, 0.5, 0.51));
          const pR = project(sampleQuad3D(f.t0, f.t1, f.b0, f.b1, 0.85, 0.51));
          const pD = project(sampleQuad3D(f.t0, f.t1, f.b0, f.b1, 0.5, 0.84));

          const baseW = 140;
          const baseH = 110;
          const ux = (pR.sx - pC.sx) / (0.35 * baseW);
          const uy = (pR.sy - pC.sy) / (0.35 * baseW);
          const vx = (pD.sx - pC.sx) / (0.33 * baseH);
          const vy = (pD.sy - pC.sy) / (0.33 * baseH);

          ctx.save();
          ctx.transform(ux, uy, vx, vy, pC.sx, pC.sy);

          const customLogo = loadedTubLogoRef.current;
          if (customLogo && customLogo.complete && customLogo.naturalWidth > 0) {
            const maxW = 92;
            const maxH = 74;
            const aspect = customLogo.naturalWidth / Math.max(1, customLogo.naturalHeight);
            let dw = maxW;
            let dh = dw / aspect;
            if (dh > maxH) {
              dh = maxH;
              dw = dh * aspect;
            }
            ctx.drawImage(customLogo, -dw / 2, -dh / 2, dw, dh);
          } else {
            const labelText = (tubLogoTextRef.current || 'GK.').trim() || 'GK.';
            const fontFamilyMap: Record<TubLogoFontId, string> = {
              'sf-rounded':
                'ui-rounded, "SF Pro Rounded", "Nunito", "Varela Round", "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif',
              'plus-jakarta': '"Plus Jakarta Sans", -apple-system, sans-serif',
              inter: '"Inter", -apple-system, BlinkMacSystemFont, sans-serif',
              'instrument-serif': '"Instrument Serif", Georgia, serif',
              'cormorant-garamond': '"Cormorant Garamond", Georgia, serif',
              'archivo-black': '"Archivo Black", Impact, sans-serif',
              'space-mono': '"Space Mono", ui-monospace, monospace',
              'jetbrains-mono': '"JetBrains Mono", Menlo, monospace',
              'ibm-plex-mono': '"IBM Plex Mono", Menlo, monospace',
            };
            const chosenFamily = fontFamilyMap[tubLogoFontRef.current] ?? fontFamilyMap['sf-rounded'];
            // Proportional sizing responsive to both tub polygon count (N) and glyph string length
            const lenScale = Math.min(1, 3.2 / Math.max(2, labelText.length));
            const sideScale = Math.max(0.75, Math.min(1.15, 8 / Math.max(4, n)));
            const fontSize = Math.round(48 * lenScale * sideScale);
            ctx.font = `700 ${fontSize}px ${chosenFamily}`;
            ctx.fillStyle = logoInk;
            ctx.textBaseline = 'middle';
            ctx.textAlign = 'center';
            ctx.fillText(labelText, 0, 2);
          }

          ctx.restore();
        }
      }

      // 5. Subtle self-toned top rim lip (no harsh white border)
      const projTop = curTopVerts.map(project);
      ctx.beginPath();
      projTop.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      });
      ctx.closePath();
      ctx.strokeStyle = shadeRgb(solidRgb, 1.18 + pulseEnvelope * 0.16);
      ctx.lineWidth = 1.6 + pulseEnvelope * 0.5;
      ctx.stroke();

      // 6. Foreground / scooped / launching balls above rim or in front of tub
      for (const { b, idx, p, sr, hex } of projectedBalls) {
        const isForegroundEscaped = b.escaped && (b.z > H_TUB + 2 || p.cz <= minFrontCz);
        const isHighInside = !b.escaped && b.z > H_TUB + 2;
        if (!isForegroundEscaped && !isHighInside) continue;
        if (p.sy + sr < -120 || p.sy - sr > height + 120) continue;
        drawSphere(p.sx, p.sy, sr, hex, is3D, idx);
      }

      rafId = requestAnimationFrame(renderLoop);
    };

    rafId = requestAnimationFrame(renderLoop);

    return () => {
      cancelAnimationFrame(rafId);
      clearScreenBallsSnapshot();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('deviceorientation', onDeviceOrientation);
    };
  }, [sides, ballCount, seed, viewportSize?.width, viewportSize?.height]);

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={(e) => {
        downPosRef.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={(e) => {
        const down = downPosRef.current;
        downPosRef.current = null;
        if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8) {
          onTriggerLaunch();
        }
      }}
      aria-label={`Enter portfolio (${sides}-sided 3D KG. tub)`}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        cursor: 'pointer',
        zIndex: 4,
      }}
    />
  );
}
