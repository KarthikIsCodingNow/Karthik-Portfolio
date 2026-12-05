import React, { useEffect, useRef, useState } from 'react';

type AvatarPose =
  | 'spawn'
  | 'flyRight'
  | 'hover'
  | 'transit'
  | 'flyLeft'
  | 'scrollDown'
  | 'scrollUp'
  | 'celebrate';

const POSE_SRC: Record<AvatarPose, string> = {
  spawn: '/kartavatar/spawn-jump.png',
  flyRight: '/kartavatar/flying-right.png',
  hover: '/kartavatar/hovering.png',
  transit: '/kartavatar/dynamic-transit.png',
  flyLeft: '/kartavatar/flying-left.png',
  scrollDown: '/kartavatar/scroll-down.png',
  scrollUp: '/kartavatar/scroll-up.png',
  celebrate: '/kartavatar/celebration.png',
};

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'flame' | 'smoke' | 'streak';
  angle?: number;
}

interface KartAvatarCompanionProps {
  enabled: boolean;
}

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));

export const KartAvatarCompanion: React.FC<KartAvatarCompanionProps> = ({
  enabled,
}) => {
  const [active, setActive] = useState(false);
  const spriteWrapRef = useRef<HTMLDivElement | null>(null);
  const poseImgRefs = useRef<Partial<Record<AvatarPose, HTMLImageElement | null>>>({});
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') {
      setActive(false);
      return;
    }
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const sync = () => setActive(!reduced?.matches);
    sync();
    reduced?.addEventListener('change', sync);
    return () => reduced?.removeEventListener('change', sync);
  }, [enabled]);

  useEffect(() => {
    if (!active) return;

    const cvs = canvasRef.current;
    const spriteWrapEl = spriteWrapRef.current;
    if (!cvs || !spriteWrapEl) return;

    const applyVisiblePose = (pose: AvatarPose) => {
      for (const key of Object.keys(POSE_SRC) as AvatarPose[]) {
        const el = poseImgRefs.current[key];
        if (el) {
          el.classList.toggle('is-active', key === pose);
        }
      }
    };
    applyVisiblePose('spawn');

    let viewW = window.innerWidth;
    let viewH = window.innerHeight;
    const sizeCanvas = () => {
      viewW = window.innerWidth;
      viewH = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cvs.width = Math.max(1, Math.round(viewW * dpr));
      cvs.height = Math.max(1, Math.round(viewH * dpr));
      const c = cvs.getContext('2d');
      c?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    sizeCanvas();

    const getHeroDividerTarget = () => {
      const divider = document.querySelector('.vm-hero-meta-row');
      const rect = divider?.getBoundingClientRect();
      const targetX = clamp(viewW * 0.78, viewW * 0.72, viewW - 68);
      const targetY =
        rect && rect.top > 120 && rect.top < viewH
          ? clamp(rect.top - 52, 90, viewH - 96)
          : clamp(viewH * 0.68, 120, viewH - 110);
      return { x: targetX, y: targetY };
    };

    const initialLand = getHeroDividerTarget();
    let x = viewW + 96;
    let y = Math.max(96, initialLand.y - 120);
    let vx = 0;
    let vy = 0;

    let cursorX = initialLand.x;
    let cursorY = initialLand.y;
    let hasPointerMoved = false;
    let activeSide: 'left' | 'right' = 'right';

    let lastScrollY = window.scrollY;
    let scrollPulse = 0; // + down, - up
    let celebrateUntil = performance.now() + 1750;
    const spawnStartedAt = performance.now();
    const SPAWN_JUMP_MS = 1050;

    let currentPose: AvatarPose = 'spawn';
    const particles: Particle[] = [];
    let rafId = 0;
    let prevTs: number | null = null;

    const getAccentHex = () => {
      const val = getComputedStyle(document.documentElement)
        .getPropertyValue('--accent')
        .trim();
      return val || '#E07A5F';
    };
    let accentHex = getAccentHex();

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') {
        return;
      }
      hasPointerMoved = true;
      cursorX = e.clientX;
      cursorY = e.clientY;
      // Enforce forbidden center 40% (30%..70%): snap resting side to left or right 30% band
      activeSide = cursorX < viewW * 0.5 ? 'left' : 'right';
    };

    const onScroll = () => {
      const curY = window.scrollY;
      const delta = curY - lastScrollY;
      lastScrollY = curY;
      if (Math.abs(delta) > 1.5) {
        scrollPulse = clamp(delta * 0.45, -18, 18);
      }
      const contactEl = document.getElementById('contact');
      if (contactEl) {
        const rect = contactEl.getBoundingClientRect();
        if (rect.top < viewH * 0.6 && Math.abs(delta) < 6) {
          celebrateUntil = Math.max(celebrateUntil, performance.now() + 550);
        }
      }
    };

    const onClick = (e: MouseEvent) => {
      const el = e.target instanceof Element ? e.target : null;
      if (el?.closest('.vm-pill-cta, .vm-nav-pill-link, .vm-accordion-header')) {
        celebrateUntil = performance.now() + 850;
        accentHex = getAccentHex();
      }
    };

    window.addEventListener('resize', sizeCanvas, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('click', onClick, { passive: true });

    const emitParticles = (
      pose: AvatarPose,
      px: number,
      py: number,
      velX: number,
      velY: number,
      movingFast: boolean
    ) => {
      if (particles.length > 72) return;
      const nozzleX =
        pose === 'flyLeft'
          ? px + 26
          : pose === 'flyRight' || pose === 'transit'
            ? px - 28
            : px - (velX > 0 ? 12 : -4);
      const nozzleY = py + 16;

      // Jetpack flame sparks
      if (movingFast || pose === 'spawn' || pose === 'scrollUp' || pose === 'scrollDown' || Math.random() < 0.42) {
        particles.push({
          x: nozzleX + (Math.random() - 0.5) * 10,
          y: nozzleY + (Math.random() - 0.5) * 8,
          vx: -velX * 0.12 + (Math.random() - 0.5) * 45,
          vy: (pose === 'scrollDown' ? -95 : 70) + (Math.random() - 0.5) * 35,
          size: movingFast ? 4 + Math.random() * 4 : 2.5 + Math.random() * 2.5,
          alpha: 0.9,
          life: 0,
          maxLife: movingFast ? 0.34 : 0.25,
          kind: 'flame',
        });
      }

      // Billowing smoke puffs
      if (movingFast || Math.abs(scrollPulse) > 2 || Math.random() < 0.25) {
        particles.push({
          x: nozzleX + (Math.random() - 0.5) * 14,
          y: nozzleY + 6 + (Math.random() - 0.5) * 10,
          vx: -velX * 0.08 + (Math.random() - 0.5) * 28,
          vy: (pose === 'scrollDown' ? -55 : 42) + (Math.random() - 0.5) * 20,
          size: movingFast ? 7 + Math.random() * 6 : 5 + Math.random() * 4,
          alpha: 0.42,
          life: 0,
          maxLife: 0.52,
          kind: 'smoke',
        });
      }

      // Dynamic motion-blur speed streaks during middle corridor crossing or scroll dive
      if (movingFast || Math.abs(scrollPulse) > 3.5) {
        particles.push({
          x: px + (Math.random() - 0.5) * 28,
          y: py + (Math.random() - 0.5) * 36,
          vx: -velX * 0.22,
          vy: -velY * 0.2,
          size: 18 + Math.random() * 22,
          alpha: 0.48,
          life: 0,
          maxLife: 0.22,
          kind: 'streak',
          angle: Math.atan2(velY || scrollPulse * 8, velX || 0.01),
        });
      }
    };

    const step = (ts: number) => {
      if (prevTs === null) prevTs = ts;
      const dt = Math.min(0.04, Math.max(0.008, (ts - prevTs) / 1000));
      prevTs = ts;

      const elapsedSpawn = ts - spawnStartedAt;
      const isSpawning = elapsedSpawn < SPAWN_JUMP_MS;

      let targetX: number;
      let targetY: number;

      if (isSpawning) {
        const t = clamp(elapsedSpawn / SPAWN_JUMP_MS, 0, 1);
        const eased = 1 - Math.pow(1 - t, 3);
        const arcLift = Math.sin(t * Math.PI) * 115;
        const land = getHeroDividerTarget();
        targetX = viewW + 90 + (land.x - (viewW + 90)) * eased;
        targetY = (land.y - 90) + (90) * eased - arcLift;
        vx = (targetX - x) / dt;
        vy = (targetY - y) / dt;
        x = targetX;
        y = targetY;
      } else {
        const sidePad = viewW < 640 ? 34 : 58;
        const leftMax = Math.max(sidePad + 10, viewW * 0.26);
        const rightMin = Math.min(viewW - sidePad - 10, viewW * 0.74);

        if (hasPointerMoved) {
          targetX =
            activeSide === 'left'
              ? clamp(cursorX, sidePad, leftMax)
              : clamp(cursorX, rightMin, viewW - sidePad);
          const bobY = Math.sin(ts * 0.0032) * 7;
          targetY = clamp(cursorY, 108, viewH - 96) + bobY;
        } else {
          const land = getHeroDividerTarget();
          targetX = clamp(land.x, rightMin, viewW - sidePad);
          targetY = land.y + Math.sin(ts * 0.0032) * 6;
        }

        // Smooth jetpack spring physics across corridors
        const stiffness = 7.8;
        const damping = 0.8;
        const ax = (targetX - x) * stiffness;
        const ay = (targetY - y) * stiffness;
        vx = (vx + ax * dt) * Math.pow(damping, dt * 60 * 0.18);
        vy = (vy + ay * dt) * Math.pow(damping, dt * 60 * 0.18);
        x += vx * dt;
        y += vy * dt;
      }

      scrollPulse *= Math.pow(0.84, dt * 60);
      if (Math.abs(scrollPulse) < 0.15) scrollPulse = 0;

      // Determine crisp expressive sprite pose
      const speed = Math.hypot(vx, vy);
      const inCenterFlyover = x > viewW * 0.3 && x < viewW * 0.7;
      let nextPose: AvatarPose = 'hover';
      if (isSpawning) {
        nextPose = 'spawn';
      } else if (scrollPulse > 2.2) {
        nextPose = 'scrollDown';
      } else if (scrollPulse < -2.2) {
        nextPose = 'scrollUp';
      } else if (inCenterFlyover || Math.abs(vx) > 165) {
        if (vx > 290) nextPose = 'transit';
        else if (vx >= 0) nextPose = 'flyRight';
        else nextPose = 'flyLeft';
      } else if (ts < celebrateUntil) {
        nextPose = 'celebrate';
      }

      if (nextPose !== currentPose) {
        currentPose = nextPose;
        applyVisiblePose(nextPose);
      }

      const movingFast = speed > 170 || inCenterFlyover;
      emitParticles(nextPose, x, y, vx, vy, movingFast);

      // Update and render jetpack particles + motion blur trails
      const ctx = cvs.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, viewW, viewH);
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.life += dt;
          if (p.life >= p.maxLife) {
            particles.splice(i, 1);
            continue;
          }
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          const progress = p.life / p.maxLife;
          const alpha = p.alpha * (1 - progress);

          ctx.save();
          ctx.globalAlpha = Math.max(0, alpha);
          if (p.kind === 'smoke') {
            ctx.fillStyle = '#F5EFEA';
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * (0.7 + progress * 0.9), 0, Math.PI * 2);
            ctx.fill();
          } else if (p.kind === 'flame') {
            ctx.fillStyle = progress < 0.4 ? '#FCD34D' : accentHex;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * (1 - progress * 0.45), 0, Math.PI * 2);
            ctx.fill();
          } else if (p.kind === 'streak') {
            ctx.strokeStyle = accentHex;
            ctx.lineWidth = 2;
            ctx.lineCap = 'round';
            const ang = p.angle || 0;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - Math.cos(ang) * p.size, p.y - Math.sin(ang) * p.size);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      const tilt =
        nextPose === 'scrollDown'
          ? 12
          : nextPose === 'scrollUp'
            ? -8
            : clamp(vx * 0.025, -14, 14);
      spriteWrapEl.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${tilt.toFixed(1)}deg)`;
      spriteWrapEl.style.filter = movingFast
        ? `drop-shadow(${(-vx * 0.015).toFixed(1)}px 0 6px var(--accent))`
        : 'drop-shadow(0 8px 14px rgba(0, 0, 0, 0.35))';

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', sizeCanvas);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('click', onClick);
    };
  }, [active]);

  if (!active) return null;

  return (
    <div className="vm-kartavatar-layer" aria-hidden="true">
      <canvas ref={canvasRef} className="vm-kartavatar-canvas" />
      <div ref={spriteWrapRef} className="vm-kartavatar-sprite-wrap">
        {(Object.keys(POSE_SRC) as AvatarPose[]).map((poseKey) => (
          <img
            key={poseKey}
            ref={(el) => {
              poseImgRefs.current[poseKey] = el;
            }}
            src={POSE_SRC[poseKey]}
            alt=""
            className={`vm-kartavatar-sprite ${poseKey === 'spawn' ? 'is-active' : ''}`}
            decoding="async"
          />
        ))}
      </div>
    </div>
  );
};
