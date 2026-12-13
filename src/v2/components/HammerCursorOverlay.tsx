import { useEffect, useRef, useState } from 'react';
import { hammerRuntime } from '../lib/ballCursorBridge';
import { buildThemeOutlinedDataUrl, loadProcessedBossSprite } from '../lib/bossSprites';
import { playImpactHit, playWindSwoosh } from '../../utils/soundHaptics';

interface HammerCursorOverlayProps {
  active: boolean;
  variant?: 'normal' | '16bit';
  outlineOuterColor?: string;
  outlineInnerColor?: string;
  initialPoint?: { x: number; y: number } | null;
  dismissOnThrow?: boolean;
  onThrownAway?: () => void;
  onUnequip?: () => void;
}

export function HammerCursorOverlay({
  active,
  variant = 'normal',
  outlineOuterColor = '#171717',
  outlineInnerColor = '#ffff02',
  initialPoint = null,
  dismissOnThrow = false,
  onThrownAway,
  onUnequip,
}: HammerCursorOverlayProps) {
  const dismissOnThrowRef = useRef(dismissOnThrow);
  const onThrownAwayRef = useRef(onThrownAway);
  dismissOnThrowRef.current = dismissOnThrow;
  onThrownAwayRef.current = onThrownAway;
  const [visible, setVisible] = useState(false);
  const [spriteUrls, setSpriteUrls] = useState<{ normal: string; bit16: string }>({
    normal: '/bossfight/hammer_normal.png',
    bit16: '/bossfight/hammer_16bit.png',
  });

  const layerRef = useRef<HTMLDivElement | null>(null);
  const shadowWrapRef = useRef<HTMLDivElement | null>(null);
  const hammerWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let alive = true;
    void Promise.all([
      loadProcessedBossSprite('/bossfight/hammer_normal.png'),
      loadProcessedBossSprite('/bossfight/hammer_16bit.png'),
    ]).then(([normalSp, bitSp]) => {
      if (!alive) return;
      const outlinedNormal = buildThemeOutlinedDataUrl(
        normalSp,
        outlineOuterColor,
        outlineInnerColor,
        'hammer_normal'
      );
      setSpriteUrls({
        normal: outlinedNormal,
        bit16: bitSp.dataUrl,
      });
    });
    return () => {
      alive = false;
    };
  }, [outlineOuterColor, outlineInnerColor]);

  const stateRef = useRef({
    cursorX: -200,
    cursorY: -200,
    vx: 0,
    vy: 0,
    prevVx: 0,
    prevVy: 0,
    theta: 0.42, // radians from vertical upright; unrestricted 360° rotation around fulcrum!
    omega: 0,
    elevation: 1.0,
    elevVel: 0,
    smashTimer: 0,
    wiggleEnergy: 0,
    throwPhase: 'attached' as 'attached' | 'flying-out' | 'offscreen-wait' | 'returning',
    throwX: 0,
    throwY: 0,
    throwVx: 0,
    throwVy: 0,
    spinAngleRad: 0,
    spinVel: 0,
    exitEdgeX: -60,
    exitEdgeY: -60,
    exitWaitFrames: 0,
    returnT: 0,
    seenMove: false,
  });

  useEffect(() => {
    document.documentElement.classList.remove('has-hammer-cursor');

    if (!active) {
      hammerRuntime.active = false;
      hammerRuntime.headX = -9999;
      hammerRuntime.headY = -9999;
      hammerRuntime.speed = 0;
      hammerRuntime.smashing = false;
      hammerRuntime.thrownOut = false;
      setVisible(false);
      return;
    }

    const s = stateRef.current;
    s.throwPhase = 'attached';
    s.wiggleEnergy = 0;
    s.theta = 0.42;
    s.omega = 0;
    s.elevation = 1.0;
    s.elevVel = 0;
    s.smashTimer = 0;
    if (initialPoint) {
      s.cursorX = initialPoint.x;
      s.cursorY = initialPoint.y;
      s.seenMove = true;
      setVisible(true);
    } else if (s.cursorX > 0) {
      s.seenMove = true;
      setVisible(true);
    }
    hammerRuntime.active = true;
    hammerRuntime.thrownOut = false;

    const applyVisualTransform = (
      x: number,
      y: number,
      thetaRad: number,
      elev: number,
      thrown: boolean
    ) => {
      const hammerEl = hammerWrapRef.current;
      const shadowEl = shadowWrapRef.current;
      if (!hammerEl || !shadowEl) return;

      const deg = (thetaRad * 180) / Math.PI;
      const scale = 1 + (elev - 1) * 0.06;
      hammerEl.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -93%) rotate(${deg.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
      hammerEl.style.opacity = thrown ? '0.94' : '1';

      const shiftX = 4 + elev * 14;
      const shiftY = 6 + elev * 18;
      const blur = variant === '16bit' ? 0 : Math.round(2 + elev * 5);
      const shadowOp = Math.max(0.14, Math.min(0.45, 0.43 - elev * 0.16));
      shadowEl.style.transform = `translate3d(${(x + shiftX).toFixed(1)}px, ${(y + shiftY).toFixed(1)}px, 0) translate(-50%, -93%) rotate(${deg.toFixed(1)}deg) scale(${(scale * (1 + elev * 0.03)).toFixed(3)})`;
      shadowEl.style.opacity = shadowOp.toFixed(2);
      shadowEl.style.filter = `brightness(0) blur(${blur}px)`;
    };

    let lastClientX = s.cursorX;
    let lastClientY = s.cursorY;
    const touchDrag = {
      down: false,
      deliberate: false,
      startX: 0,
      startY: 0,
    };

    const launchHammerThrow = (cur: typeof stateRef.current, speed: number) => {
      const len = Math.max(1, speed);
      const launchSpd = Math.max(20, Math.min(34, len * 1.2));
      const dirX = speed > 2 ? cur.vx / len : Math.cos(cur.theta - Math.PI / 2);
      const dirY = speed > 2 ? cur.vy / len : Math.sin(cur.theta - Math.PI / 2);
      cur.throwVx = dirX * launchSpd;
      cur.throwVy = dirY * launchSpd - 6.5;
      cur.throwX = cur.cursorX;
      cur.throwY = cur.cursorY;
      cur.spinAngleRad = cur.theta;
      cur.spinVel = (cur.omega >= 0 ? 1 : -1) * Math.max(0.32, Math.abs(cur.omega) * 1.35);
      const edgeLeft = cur.throwVx < 0;
      const edgeTop = cur.throwVy < 0;
      cur.exitEdgeX = edgeLeft ? -60 : window.innerWidth + 60;
      cur.exitEdgeY = edgeTop ? -60 : window.innerHeight + 60;
      cur.throwPhase = 'flying-out';
      hammerRuntime.thrownOut = true;
      playWindSwoosh(true, 1.3);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        if (!touchDrag.down) return;
        const movedDist = Math.hypot(e.clientX - touchDrag.startX, e.clientY - touchDrag.startY);
        if (!touchDrag.deliberate) {
          if (movedDist < 10) return;
          touchDrag.deliberate = true;
          lastClientX = e.clientX;
          lastClientY = e.clientY;
        }
        if (!s.seenMove) {
          s.seenMove = true;
          setVisible(true);
        }
        s.cursorX = e.clientX;
        s.cursorY = e.clientY;
        return;
      }

      if (!s.seenMove) {
        s.seenMove = true;
        lastClientX = e.clientX;
        lastClientY = e.clientY;
        setVisible(true);
      }
      s.cursorX = e.clientX;
      s.cursorY = e.clientY;
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        const nearHammer =
          s.seenMove &&
          Math.hypot(e.clientX - s.cursorX, e.clientY - s.cursorY) <= 84;
        if (!nearHammer) {
          // Let touch gestures outside the hammer handle normal slide scrolling
          return;
        }
        touchDrag.down = true;
        touchDrag.deliberate = false;
        touchDrag.startX = e.clientX;
        touchDrag.startY = e.clientY;
        hammerRuntime.dragging = true;
        if (s.throwPhase !== 'attached') return;
        s.smashTimer = 18;
        s.omega += 0.16;
        s.elevVel = 0.08;
        hammerRuntime.smashing = true;
        playImpactHit(true, false);
        return;
      }

      if (!s.seenMove) {
        s.seenMove = true;
        setVisible(true);
      }
      s.cursorX = e.clientX;
      s.cursorY = e.clientY;
      lastClientX = e.clientX;
      lastClientY = e.clientY;
      if (s.throwPhase !== 'attached') return;
      s.smashTimer = 18;
      s.omega += 0.16;
      s.elevVel = 0.08;
      hammerRuntime.smashing = true;
    };

    const onUp = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      const wasDeliberate = touchDrag.deliberate;
      touchDrag.down = false;
      touchDrag.deliberate = false;
      hammerRuntime.dragging = false;
      if (wasDeliberate && s.throwPhase === 'attached') {
        const speed = Math.hypot(s.vx, s.vy);
        if (speed > 26 || s.wiggleEnergy > 7.5) {
          launchHammerThrow(s, speed);
        }
      }
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onUnequip?.();
      }
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('pointercancel', onUp, { passive: true });
    window.addEventListener('keydown', onKey);

    let rafId = 0;
    const loop = () => {
      const cur = stateRef.current;
      const w = window.innerWidth;
      const h = window.innerHeight;

      if (cur.throwPhase === 'attached') {
        // Strict fulcrum pivot locked right onto the visible cursor base (zero rubbery drift)
        const rawVx = cur.seenMove ? cur.cursorX - lastClientX : 0;
        const rawVy = cur.seenMove ? cur.cursorY - lastClientY : 0;
        lastClientX = cur.cursorX;
        lastClientY = cur.cursorY;

        cur.prevVx = cur.vx;
        cur.prevVy = cur.vy;
        cur.vx = rawVx;
        cur.vy = rawVy;

        const ax = cur.vx - cur.prevVx;
        const ay = cur.vy - cur.prevVy;
        const speed = Math.hypot(cur.vx, cur.vy);

        // Excess rapid thrashing / post-boss spinning check
        const dot = cur.vx * cur.prevVx + cur.vy * cur.prevVy;
        const reversingFast =
          speed > 11 && Math.hypot(cur.prevVx, cur.prevVy) > 8 && dot < -34;
        const highSpin = dismissOnThrowRef.current && Math.abs(cur.omega) > 0.34;
        if (reversingFast || speed > 60 || highSpin) {
          cur.wiggleEnergy +=
            (reversingFast ? 2.1 : 0) +
            Math.max(0, (speed - 46) * 0.085) +
            (highSpin ? 1.85 : 0);
        } else {
          cur.wiggleEnergy *= 0.89;
        }

        const throwThreshold = dismissOnThrowRef.current ? 11.5 : 17.5;
        if (cur.wiggleEnergy > throwThreshold) {
          const len = Math.max(1, speed);
          const launchSpd = Math.max(20, Math.min(34, len * 1.2));
          const dirX = speed > 2 ? cur.vx / len : Math.cos(cur.theta - Math.PI / 2);
          const dirY = speed > 2 ? cur.vy / len : Math.sin(cur.theta - Math.PI / 2);
          cur.throwVx = dirX * launchSpd;
          cur.throwVy = dirY * launchSpd - 6.5;
          cur.throwX = cur.cursorX;
          cur.throwY = cur.cursorY;
          cur.spinAngleRad = cur.theta;
          cur.spinVel = (cur.omega >= 0 ? 1 : -1) * Math.max(0.28, Math.min(0.52, Math.abs(cur.omega) * 1.4 + 0.28));
          cur.throwPhase = 'flying-out';
          hammerRuntime.active = false;
          hammerRuntime.smashing = false;
          hammerRuntime.thrownOut = true;
        } else {
          // Real un-clamped 360° fulcrum pendulum with downward gravity:
          // Pivot is at bottom of handle, head mass sits above at angle `theta`
          // Accelerating hand RIGHT creates counter-torque turning the top head LEFT (-ax * cos(theta))
          const clampedAx = Math.max(-28, Math.min(28, ax));
          const clampedAy = Math.max(-28, Math.min(28, ay));
          const inertialTorque =
            (-clampedAx * Math.cos(cur.theta) - clampedAy * Math.sin(cur.theta)) * 0.022;

          // Real downward gravity pulls heavy hammer head toward hanging downward (sin(theta) > 0 turns +)
          const gravityTorque = 0.024 * Math.sin(cur.theta);

          // Soft calm-state wrist poise only near steady rest so hammer feels carried, not frozen stiff
          const speedDamp = Math.max(0.08, 1 - speed * 0.045);
          const wristTorque = -0.015 * Math.sin(cur.theta - 0.36) * speedDamp;

          cur.omega = (cur.omega + inertialTorque + gravityTorque + wristTorque) * 0.94;
          cur.omega = Math.max(-0.55, Math.min(0.55, cur.omega));

          let targetElev = Math.min(1.42, 0.96 + speed * 0.011);
          if (cur.smashTimer > 0) {
            if (cur.smashTimer > 13) {
              cur.omega += 0.045;
              targetElev = 1.38;
            } else if (cur.smashTimer > 7) {
              cur.omega -= 0.16;
              targetElev = 0.12;
            } else {
              if (cur.smashTimer === 7) cur.omega *= -0.3;
              targetElev = 0.1 + (7 - cur.smashTimer) * 0.12;
            }
            cur.smashTimer -= 1;
            if (cur.smashTimer === 0) hammerRuntime.smashing = false;
          }

          cur.theta += cur.omega;
          // Normalize smoothly into [-PI, PI] for numerical tidiness without any bounce clamp
          if (cur.theta > Math.PI * 2) cur.theta -= Math.PI * 2;
          if (cur.theta < -Math.PI * 2) cur.theta += Math.PI * 2;

          cur.elevVel = (cur.elevVel + (targetElev - cur.elevation) * 0.24) * 0.72;
          cur.elevation = Math.max(0.06, Math.min(1.52, cur.elevation + cur.elevVel));

          const headOffset = variant === '16bit' ? 68 : 64;
          hammerRuntime.active = true;
          hammerRuntime.headX = cur.cursorX + Math.sin(cur.theta) * headOffset;
          hammerRuntime.headY = cur.cursorY - Math.cos(cur.theta) * headOffset;
          hammerRuntime.speed = speed + Math.abs(cur.omega) * 58;

          if (cur.seenMove) {
            applyVisualTransform(cur.cursorX, cur.cursorY, cur.theta, cur.elevation, false);
          }
        }
      } else if (cur.throwPhase === 'flying-out') {
        cur.throwVy += 0.45;
        cur.throwX += cur.throwVx;
        cur.throwY += cur.throwVy;
        cur.spinAngleRad += cur.spinVel;
        hammerRuntime.headX = -9999;
        hammerRuntime.headY = -9999;
        hammerRuntime.speed = 0;

        applyVisualTransform(cur.throwX, cur.throwY, cur.spinAngleRad, 1.48, true);

        if (
          cur.throwX < -84 ||
          cur.throwX > w + 84 ||
          cur.throwY < -84 ||
          cur.throwY > h + 84
        ) {
          if (dismissOnThrowRef.current) {
            cur.throwPhase = 'offscreen-wait';
            setVisible(false);
            hammerRuntime.active = false;
            hammerRuntime.thrownOut = true;
            onThrownAwayRef.current?.();
            return;
          }
          cur.exitEdgeX = Math.max(-54, Math.min(w + 54, cur.throwX));
          cur.exitEdgeY = Math.max(-54, Math.min(h + 54, cur.throwY));
          cur.throwPhase = 'offscreen-wait';
          cur.exitWaitFrames = 30;
        }
      } else if (cur.throwPhase === 'offscreen-wait') {
        cur.exitWaitFrames -= 1;
        if (cur.exitWaitFrames <= 0) {
          cur.throwPhase = 'returning';
          cur.returnT = 0;
        }
      } else if (cur.throwPhase === 'returning') {
        cur.returnT = Math.min(1, cur.returnT + 0.0155);
        const ease = 1 - Math.pow(1 - cur.returnT, 2.4);
        const rx = cur.exitEdgeX + (cur.cursorX - cur.exitEdgeX) * ease;
        const ry = cur.exitEdgeY + (cur.cursorY - cur.exitEdgeY) * ease;
        cur.spinAngleRad = cur.spinAngleRad * 0.9 + 0.36 * 0.1;

        applyVisualTransform(rx, ry, cur.spinAngleRad, 1.24 - ease * 0.24, true);

        if (cur.returnT >= 1) {
          cur.throwPhase = 'attached';
          cur.wiggleEnergy = 0;
          cur.theta = 0.36;
          cur.omega = 0;
          cur.elevation = 0.94;
          cur.elevVel = 0;
          cur.vx = 0;
          cur.vy = 0;
          lastClientX = cur.cursorX;
          lastClientY = cur.cursorY;
          hammerRuntime.active = true;
          hammerRuntime.thrownOut = false;
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      hammerRuntime.active = false;
      hammerRuntime.smashing = false;
      hammerRuntime.thrownOut = false;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKey);
    };
  }, [active, variant, onUnequip]);

  if (!active || !visible) return null;

  const size = variant === '16bit' ? 92 : 88;
  const imgSrc = variant === '16bit' ? spriteUrls.bit16 : spriteUrls.normal;

  return (
    <div
      ref={layerRef}
      aria-hidden="true"
      style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 10020 }}
    >
      {/* Dynamic Cast Surface Shadow Layer */}
      <div
        ref={shadowWrapRef}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          transformOrigin: '50% 93%',
          willChange: 'transform, opacity',
          opacity: 0.28,
        }}
      >
        <img
          src={imgSrc}
          alt=""
          draggable={false}
          style={{
            width: size,
            height: size,
            display: 'block',
            objectFit: 'contain',
            imageRendering: variant === '16bit' ? 'pixelated' : 'auto',
          }}
        />
      </div>

      {/* Foreground Weighted Hammer */}
      <div
        ref={hammerWrapRef}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          transformOrigin: '50% 93%',
          willChange: 'transform',
          filter:
            variant === '16bit'
              ? `drop-shadow(0 0 0 ${outlineInnerColor})`
              : 'drop-shadow(0 2px 3px rgba(0, 0, 0, 0.22))',
        }}
      >
        <img
          src={imgSrc}
          alt=""
          draggable={false}
          style={{
            width: size,
            height: size,
            display: 'block',
            objectFit: 'contain',
            imageRendering: variant === '16bit' ? 'pixelated' : 'auto',
            userSelect: 'none',
          }}
        />
      </div>
    </div>
  );
}
