import { type MotionValue } from 'framer-motion';
import { useEffect, useRef } from 'react';
import { getHeroStickerCollider, getScreenBallsSnapshot } from '../lib/ballCursorBridge';
import type { WeatherModeId } from '../shared/customization';

interface WeatherEffectsOverlayProps {
  enabled: boolean;
  mode: WeatherModeId;
  intensity?: number;
  glowIntensity?: number;
  ambientGlow?: boolean;
  slideIndexMotion?: MotionValue<number>;
  viewportSize?: { width: number; height: number };
}

interface WeatherParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  rotSpeed: number;
  flutterPhase: number;
  flutterSpeed: number;
  color: string;
  alpha: number;
  settled: boolean;
  settledAge: number;
  maxSettledAge: number;
  restOffsetY: number;
  settledOnSticker?: boolean;
  stickerRelX?: number;
  stickerRelY?: number;
}

interface RainSplash {
  x: number;
  y: number;
  r: number;
  alpha: number;
}

const FALL_LEAF_PALETTE = ['#ea580c', '#d97706', '#b91c1c', '#b45309', '#f59e0b'];
const SAKURA_PALETTE = ['#f472b6', '#fb7185', '#fbcfe8', '#fda4af'];

export function WeatherEffectsOverlay({
  enabled,
  mode,
  intensity = 1.1,
  glowIntensity = 1.2,
  ambientGlow = true,
  slideIndexMotion,
  viewportSize,
}: WeatherEffectsOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const slideMotionRef = useRef(slideIndexMotion);
  slideMotionRef.current = slideIndexMotion;

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = viewportSize?.width ?? window.innerWidth;
    let height = viewportSize?.height ?? window.innerHeight;
    const isCoarseMobile =
      width <= 768 || window.matchMedia('(pointer: coarse)').matches;
    const dpr = isCoarseMobile ? 1 : Math.min(window.devicePixelRatio || 1, 1.75);

    const resize = () => {
      width = Math.max(320, viewportSize?.width ?? window.innerWidth);
      height = Math.max(320, viewportSize?.height ?? window.innerHeight);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const mult = Math.max(0.3, Math.min(2.0, intensity));
    const glowMult = Math.max(0.2, Math.min(2.0, glowIntensity));
    const baseCount =
      mode === 'rain'
        ? Math.round(110 * mult)
        : mode === 'snow'
        ? Math.round((isCoarseMobile ? 42 : 86) * mult)
        : mode === 'fireflies'
        ? Math.round((isCoarseMobile ? 20 : 40) * mult)
        : Math.round((isCoarseMobile ? 22 : 48) * mult);

    const spawnParticle = (randomY: boolean): WeatherParticle => {
      const randX = Math.max(12, Math.min(width - 12, Math.random() * width));
      const randY = randomY ? Math.random() * (height - 16) : 4 + Math.random() * 18;
      const baseProps = {
        settled: false,
        settledAge: 0,
        maxSettledAge: 11 + Math.random() * 8,
        restOffsetY: Math.random() * 10,
        settledOnSticker: false,
        stickerRelX: 0,
        stickerRelY: 0,
      };

      if (mode === 'fall') {
        return {
          ...baseProps,
          x: randX,
          y: randY,
          vx: (Math.random() - 0.35) * 1.3,
          vy: 1.25 + Math.random() * 1.55,
          size: 10 + Math.random() * 9,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.055,
          flutterPhase: Math.random() * Math.PI * 2,
          flutterSpeed: 0.032 + Math.random() * 0.032,
          color: FALL_LEAF_PALETTE[Math.floor(Math.random() * FALL_LEAF_PALETTE.length)],
          alpha: 0.78 + Math.random() * 0.22,
        };
      }
      if (mode === 'cherry-blossom') {
        return {
          ...baseProps,
          x: randX,
          y: randY,
          vx: (Math.random() - 0.3) * 1.35,
          vy: 1.05 + Math.random() * 1.25,
          size: 7 + Math.random() * 6,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.055,
          flutterPhase: Math.random() * Math.PI * 2,
          flutterSpeed: 0.035 + Math.random() * 0.03,
          color: SAKURA_PALETTE[Math.floor(Math.random() * SAKURA_PALETTE.length)],
          alpha: 0.78 + Math.random() * 0.22,
        };
      }
      if (mode === 'snow') {
        return {
          ...baseProps,
          x: randX,
          y: randY,
          vx: (Math.random() - 0.5) * 0.55,
          vy: 1.05 + Math.random() * 1.8,
          size: 4 + Math.random() * 5.5,
          rot: Math.random() * Math.PI,
          rotSpeed: (Math.random() - 0.5) * 0.025,
          flutterPhase: Math.random() * Math.PI * 2,
          flutterSpeed: 0.024 + Math.random() * 0.022,
          color: '#f0f9ff',
          alpha: 0.65 + Math.random() * 0.35,
        };
      }
      if (mode === 'rain') {
        return {
          ...baseProps,
          x: randX,
          y: randY,
          vx: -2.1 - Math.random() * 1.0,
          vy: 13 + Math.random() * 7,
          size: 14 + Math.random() * 14,
          rot: 0,
          rotSpeed: 0,
          flutterPhase: 0,
          flutterSpeed: 0,
          color: '#7dd3fc',
          alpha: 0.34 + Math.random() * 0.36,
        };
      }
      return {
        ...baseProps,
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.6,
        vy: (Math.random() - 0.5) * 0.5,
        size: 3 + Math.random() * 2.8,
        rot: 0,
        rotSpeed: 0,
        flutterPhase: Math.random() * Math.PI * 2,
        flutterSpeed: 0.04 + Math.random() * 0.035,
        color: Math.random() > 0.35 ? '#fde047' : '#a3e635',
        alpha: 0.5 + Math.random() * 0.5,
      };
    };

    const particles: WeatherParticle[] = Array.from({ length: baseCount }, () =>
      spawnParticle(true)
    );
    const splashes: RainSplash[] = [];

    const pointer = { x: -9999, y: -9999, vx: 0, vy: 0, active: false };
    const onPointerMove = (e: PointerEvent) => {
      pointer.vx = pointer.active ? e.clientX - pointer.x : 0;
      pointer.vy = pointer.active ? e.clientY - pointer.y : 0;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };
    const onPointerLeave = () => {
      pointer.active = false;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave);

    let time = 0;
    let rafId = 0;
    let prevSlideIdx = slideMotionRef.current?.get() ?? 0;
    let slideWindX = 0;
    let slideLiftY = 0;

    const renderFrame = () => {
      ctx.clearRect(0, 0, width, height);
      time += 0.016;

      // Slide movement wind coupling: sweeping slides generates real air gusts pushing particles!
      const currSlideIdx = slideMotionRef.current?.get() ?? prevSlideIdx;
      const slideDelta = currSlideIdx - prevSlideIdx;
      prevSlideIdx = currSlideIdx;
      if (Math.abs(slideDelta) > 0.0005) {
        slideWindX += -slideDelta * 58;
        slideLiftY += Math.min(8, Math.abs(slideDelta) * 24);
      }
      slideWindX *= 0.91;
      slideLiftY *= 0.9;
      slideWindX = Math.max(-24, Math.min(24, slideWindX));

      // Dramatic directional lighting rays directly painted on atmospheric canvas
      if (ambientGlow) {
        ctx.save();
        if (mode === 'fall') {
          const g = ctx.createLinearGradient(0, 0, width * 0.8, height * 0.85);
          g.addColorStop(0, `rgba(245, 158, 11, ${(0.18 * glowMult).toFixed(3)})`);
          g.addColorStop(0.5, `rgba(217, 119, 6, ${(0.08 * glowMult).toFixed(3)})`);
          g.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, width, height);
        } else if (mode === 'snow') {
          const g = ctx.createRadialGradient(width * 0.5, 0, 40, width * 0.5, height * 0.3, Math.max(width, height) * 0.9);
          g.addColorStop(0, `rgba(186, 230, 253, ${(0.24 * glowMult).toFixed(3)})`);
          g.addColorStop(0.6, `rgba(56, 189, 248, ${(0.08 * glowMult).toFixed(3)})`);
          g.addColorStop(1, 'rgba(15, 23, 42, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, width, height);
        } else if (mode === 'rain') {
          ctx.fillStyle = `rgba(15, 23, 42, ${Math.min(0.42, 0.18 * glowMult).toFixed(3)})`;
          ctx.fillRect(0, 0, width, height);
        } else if (mode === 'cherry-blossom') {
          const g = ctx.createLinearGradient(width * 0.15, 0, width * 0.85, height);
          g.addColorStop(0, `rgba(251, 207, 232, ${(0.22 * glowMult).toFixed(3)})`);
          g.addColorStop(0.55, `rgba(244, 114, 182, ${(0.08 * glowMult).toFixed(3)})`);
          g.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, width, height);
        } else if (mode === 'fireflies') {
          ctx.fillStyle = `rgba(15, 23, 42, ${Math.min(0.32, 0.14 * glowMult).toFixed(3)})`;
          ctx.fillRect(0, 0, width, height);
        }
        ctx.restore();
      }

      const ambientBreeze =
        mode === 'fall'
          ? (Math.sin(time * 0.55) * 0.9 + Math.cos(time * 0.22) * 0.6 + 0.45) * mult
          : mode === 'cherry-blossom'
          ? (Math.sin(time * 0.65) * 0.95 + 0.55) * mult
          : mode === 'snow'
          ? Math.sin(time * 0.45) * 0.55 * mult
          : 0;

      const totalWindX = ambientBreeze + slideWindX;
      const screenBalls = getScreenBallsSnapshot();
      const pointerSpeed = Math.hypot(pointer.vx, pointer.vy);
      let settledCount = 0;
      for (let i = 0; i < particles.length; i++) {
        if (particles[i].settled) settledCount++;
      }

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!p.settled) {
          p.flutterPhase += p.flutterSpeed + Math.abs(slideWindX) * 0.008;
        }

        if (!reducedMotion) {
          if (mode === 'fireflies') {
            p.vx += (Math.random() - 0.5) * 0.04 + slideWindX * 0.015;
            p.vy += (Math.random() - 0.5) * 0.04;
            if (pointer.active) {
              const dx = p.x - pointer.x;
              const dy = p.y - pointer.y;
              const dist = Math.hypot(dx, dy) || 1;
              if (dist < 110) {
                const push = ((110 - dist) / 110) * 0.45;
                p.vx += (dx / dist) * push;
                p.vy += (dy / dist) * push;
              }
            }
            p.vx = Math.max(-3.5, Math.min(3.5, p.vx * 0.985));
            p.vy = Math.max(-1.6, Math.min(1.6, p.vy));
            p.x = Math.max(8, Math.min(width - 8, p.x + p.vx));
            p.y = Math.max(8, Math.min(height - 8, p.y + p.vy));
          } else if (mode === 'rain') {
            p.x += p.vx + totalWindX * 0.35;
            p.y += p.vy * (0.78 + mult * 0.22);
            if (p.x > width - 4) p.x = 6;
            else if (p.x < 4) p.x = width - 6;
            if (p.y >= height - 4) {
              splashes.push({ x: p.x, y: height - 4, r: 2, alpha: 0.55 });
              particles[i] = spawnParticle(false);
              continue;
            }
          } else {
            const floorY = height - 4 - p.size * 0.42 - p.restOffsetY;
            const settleSupported = mode === 'fall' || mode === 'cherry-blossom' || mode === 'snow';

            // Pointer wake & gust interaction (affects both falling and settled particles)
            if (pointer.active) {
              const dx = p.x - pointer.x;
              const dy = p.y - pointer.y;
              const dist = Math.hypot(dx, dy) || 1;
              const reach = p.settled ? 88 : 74;
              if (dist < reach) {
                const falloff = (reach - dist) / reach;
                const kick = falloff * (1.8 + Math.min(8, pointerSpeed * 0.25));
                p.vx += (dx / dist) * kick * 0.7 + pointer.vx * 0.14 * falloff;
                p.vy -= kick * (p.settled ? 1.05 : 0.45) - pointer.vy * 0.08 * falloff;
                p.rotSpeed += (Math.random() - 0.5) * 0.08 * falloff;
                if (p.settled) {
                  p.settled = false;
                  p.settledAge = 0;
                }
              }
            }

            // Sphere collision / aerodynamic wake interaction
            for (let bIdx = 0; bIdx < screenBalls.length; bIdx++) {
              const ball = screenBalls[bIdx];
              const dx = p.x - ball.x;
              const dy = p.y - ball.y;
              const reach = ball.r + p.size * 0.75 + 6;
              if (Math.abs(dx) > reach || Math.abs(dy) > reach) continue;
              const dist = Math.hypot(dx, dy) || 1;
              if (dist < reach) {
                const overlap = reach - dist;
                const nx = dx / dist;
                const ny = dy / dist;
                p.x += nx * Math.min(6, overlap * 0.55);
                p.y += ny * Math.min(6, overlap * 0.55);
                p.vx += nx * 1.15;
                p.vy -= Math.max(0.9, Math.abs(ny) * 1.8);
                p.rotSpeed += nx * 0.04;
                if (p.settled) {
                  p.settled = false;
                  p.settledAge = 0;
                }
              }
            }

            const sticker = getHeroStickerCollider();

            // Release sticker-rested particles cleanly as soon as slide moves or gust disturbs them
            if (p.settledOnSticker) {
              if (
                !sticker.active ||
                Math.abs(slideWindX) > 1.35 ||
                slideLiftY > 0.9 ||
                p.settledAge > Math.min(7.5, p.maxSettledAge)
              ) {
                p.settled = false;
                p.settledOnSticker = false;
                p.settledAge = 0;
                p.vx += slideWindX * 0.25 + (Math.random() - 0.5) * 1.4;
                p.vy = -0.6 + Math.random() * 0.9;
              } else {
                p.x = sticker.left + (p.stickerRelX ?? 0.5) * sticker.width;
                p.y = sticker.top + (p.stickerRelY ?? 0.5) * sticker.height;
              }
            }

            // Slide gusts can also lift settled particles gently off the bottom
            if (p.settled && !p.settledOnSticker && (Math.abs(slideWindX) > 2.2 || slideLiftY > 1.5)) {
              p.settled = false;
              p.settledAge = 0;
              p.vx += slideWindX * 0.22;
              p.vy -= 1.6 + Math.random() * 2.2;
            }

            if (p.settled) {
              p.settledAge += 0.016;
              // Gently recycle oldest settled particles if pile gets dense or after resting
              const excessPile = settledCount > Math.round(particles.length * 0.58);
              if (p.settledAge > p.maxSettledAge || (excessPile && p.settledAge > 4.5)) {
                p.alpha -= 0.025;
                if (p.alpha <= 0.04) {
                  particles[i] = spawnParticle(false);
                  settledCount = Math.max(0, settledCount - 1);
                  continue;
                }
              }
            } else {
              const terminalVy =
                mode === 'fall'
                  ? (1.2 + (i % 5) * 0.22) * (0.8 + mult * 0.2)
                  : mode === 'cherry-blossom'
                  ? (1.0 + (i % 5) * 0.18) * (0.8 + mult * 0.2)
                  : (1.0 + (i % 5) * 0.24) * (0.8 + mult * 0.2);

              // Gentle gravity pulling back toward terminal descent after being kicked up
              p.vy += (terminalVy - p.vy) * 0.045;
              p.vx += (totalWindX * 0.22 - p.vx) * 0.035;
              p.x += p.vx + Math.sin(p.flutterPhase) * 0.72;
              p.y += p.vy - slideLiftY * 0.14 * (0.5 + (i % 5) * 0.12);
              p.rot += p.rotSpeed + slideWindX * 0.01;
              p.rotSpeed *= 0.985;

              // Keep strictly inside viewport boundaries (never leave off-screen)
              const margin = Math.max(6, p.size * 0.55);
              if (p.x > width - margin) {
                p.x = width - margin;
                p.vx = -Math.abs(p.vx) * 0.55;
              } else if (p.x < margin) {
                p.x = margin;
                p.vx = Math.abs(p.vx) * 0.55;
              }
              if (p.y < margin) {
                p.y = margin;
                p.vy = Math.abs(p.vy) * 0.4;
              }

              // Solid PNG Hero Sticker collision (leaves/petals/snowflakes land & rest until slide moves)
              if (
                settleSupported &&
                p.vy > 0 &&
                sticker.active &&
                sticker.gridW > 0 &&
                sticker.gridH > 0 &&
                p.x >= sticker.left &&
                p.x <= sticker.left + sticker.width &&
                p.y >= sticker.top &&
                p.y <= sticker.top + sticker.height
              ) {
                const relX = (p.x - sticker.left) / sticker.width;
                const relY = (p.y - sticker.top) / sticker.height;
                const gx = Math.min(sticker.gridW - 1, Math.max(0, Math.floor(relX * sticker.gridW)));
                const gy = Math.min(sticker.gridH - 1, Math.max(0, Math.floor(relY * sticker.gridH)));
                const hereSolid = sticker.alphaMask[gy * sticker.gridW + gx] === 1;
                const aboveSolid = gy > 0 && sticker.alphaMask[(gy - 1) * sticker.gridW + gx] === 1;
                if (hereSolid && !aboveSolid) {
                  p.vy = 0;
                  p.vx = 0;
                  p.rotSpeed = 0;
                  p.settled = true;
                  p.settledOnSticker = true;
                  p.stickerRelX = relX;
                  p.stickerRelY = Math.max(0, relY - 0.012);
                  p.settledAge = 0;
                }
              }

              if (settleSupported && !p.settled && p.y >= floorY) {
                p.y = floorY;
                p.vy = 0;
                p.vx *= 0.35;
                p.rotSpeed *= 0.2;
                p.settled = true;
                p.settledOnSticker = false;
                p.settledAge = 0;
              }
            }
          }
        }

        ctx.save();
        if (mode === 'fall' || mode === 'cherry-blossom') {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.scale(1, 0.42 + 0.58 * Math.abs(Math.cos(p.flutterPhase)));
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;
          if (!isCoarseMobile) {
            ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
            ctx.shadowBlur = 4;
          }
          ctx.beginPath();
          ctx.moveTo(0, -p.size);
          ctx.quadraticCurveTo(p.size * 0.88, -p.size * 0.12, 0, p.size);
          ctx.quadraticCurveTo(-p.size * 0.88, -p.size * 0.12, 0, -p.size);
          ctx.fill();
          ctx.lineWidth = 0.95;
          ctx.strokeStyle = mode === 'fall' ? 'rgba(69, 26, 3, 0.5)' : 'rgba(190, 24, 93, 0.35)';
          ctx.stroke();
        } else if (mode === 'snow') {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = p.alpha;
          // Crisp dark fringe + luminous ice core guarantees visibility on light AND dark canvases
          if (!isCoarseMobile) {
            ctx.shadowColor = 'rgba(14, 116, 144, 0.45)';
            ctx.shadowBlur = 6 * glowMult;
          }
          if (p.size >= 5.5) {
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 1.6;
            for (let k = 0; k < 3; k++) {
              ctx.rotate(Math.PI / 3);
              ctx.beginPath();
              ctx.moveTo(-p.size, 0);
              ctx.lineTo(p.size, 0);
              ctx.stroke();
            }
          } else {
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(0, 0, p.size * 0.72, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (mode === 'rain') {
          ctx.globalAlpha = p.alpha;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + (p.vx + totalWindX * 0.35) * 1.4, p.y + p.size);
          ctx.stroke();
        } else {
          const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(p.flutterPhase));
          ctx.globalAlpha = Math.min(1, p.alpha * pulse * Math.max(0.8, glowMult * 0.85));
          const rad = p.size * (4.5 + glowMult * 1.5);
          const grad = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, rad);
          grad.addColorStop(0, '#ffffff');
          grad.addColorStop(0.28, p.color);
          grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Draw & step rain splashes
      for (let i = splashes.length - 1; i >= 0; i--) {
        const sp = splashes[i];
        sp.r += 0.9;
        sp.alpha -= 0.05;
        if (sp.alpha <= 0) {
          splashes.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = sp.alpha;
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, sp.r * 1.6, sp.r * 0.45, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      pointer.vx *= 0.6;
      pointer.vy *= 0.6;

      if (!reducedMotion) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [enabled, mode, intensity, glowIntensity, ambientGlow, viewportSize?.width, viewportSize?.height]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 42,
        pointerEvents: 'none',
      }}
    />
  );
}
