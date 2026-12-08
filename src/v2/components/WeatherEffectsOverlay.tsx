import { type MotionValue } from 'framer-motion';
import { useEffect, useRef } from 'react';
import type { WeatherModeId } from '../shared/customization';

interface WeatherEffectsOverlayProps {
  enabled: boolean;
  mode: WeatherModeId;
  intensity?: number;
  glowIntensity?: number;
  ambientGlow?: boolean;
  slideIndexMotion?: MotionValue<number>;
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
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);

    const resize = () => {
      width = Math.max(320, window.innerWidth);
      height = Math.max(320, window.innerHeight);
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
        ? Math.round(86 * mult)
        : mode === 'fireflies'
        ? Math.round(40 * mult)
        : Math.round(48 * mult);

    const spawnParticle = (randomY: boolean): WeatherParticle => {
      const randX = Math.random() * (width + 160) - 80;
      const randY = randomY ? Math.random() * height : -28 - Math.random() * 90;

      if (mode === 'fall') {
        return {
          x: randX,
          y: randY,
          vx: 0.45 + Math.random() * 1.2,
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
          x: randX,
          y: randY,
          vx: 0.75 + Math.random() * 1.35,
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

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.flutterPhase += p.flutterSpeed + Math.abs(slideWindX) * 0.008;

        if (!reducedMotion) {
          if (mode === 'fireflies') {
            p.vx += (Math.random() - 0.5) * 0.04 + slideWindX * 0.015;
            p.vy += (Math.random() - 0.5) * 0.04;
            p.vx = Math.max(-3.5, Math.min(3.5, p.vx * 0.985));
            p.vy = Math.max(-1.6, Math.min(1.6, p.vy));
            p.x = (p.x + p.vx + width) % width;
            p.y = (p.y + p.vy + height) % height;
          } else {
            const gustResponse = mode === 'rain' ? 0.35 : 1;
            p.x += p.vx + totalWindX * gustResponse + Math.sin(p.flutterPhase) * (mode === 'rain' ? 0 : 0.85);
            p.y += p.vy * (0.78 + mult * 0.22) - slideLiftY * 0.16 * (0.5 + (i % 5) * 0.15);
            p.rot += p.rotSpeed + slideWindX * 0.012;

            // Wrap seamlessly when blown off left/right by rapid slide winds
            if (p.x > width + 90) p.x = -70;
            else if (p.x < -90) p.x = width + 70;

            if (p.y > height + 36 || p.y < -120) {
              if (mode === 'rain' && p.y > height) {
                splashes.push({ x: p.x, y: height - 4, r: 2, alpha: 0.55 });
              }
              particles[i] = spawnParticle(false);
              continue;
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
          ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
          ctx.shadowBlur = 4;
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
          ctx.shadowColor = 'rgba(14, 116, 144, 0.45)';
          ctx.shadowBlur = 6 * glowMult;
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

      if (!reducedMotion) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [enabled, mode, intensity, glowIntensity, ambientGlow]);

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
