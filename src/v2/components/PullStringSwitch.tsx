import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { useEffect, useRef } from 'react';
import { applyRubberBand } from '../lib/physicalResistance';

interface PullStringSwitchProps {
  lit: boolean;
  onToggle: () => void;
}

const PULL_MIN = 0;
const PULL_MAX = 56;
const PULL_TRIGGER = 24;

export function PullStringSwitch({ lit, onToggle }: PullStringSwitchProps) {
  const pullY = useMotionValue(0);
  const cordScaleY = useTransform(pullY, (y) => 1 + y / 215);

  const dragRef = useRef<{
    active: boolean;
    startY: number;
    lastY: number;
    lastTime: number;
    velocityY: number;
    triggered: boolean;
  }>({
    active: false,
    startY: 0,
    lastY: 0,
    lastTime: 0,
    velocityY: 0,
    triggered: false,
  });
  const releaseAnimRef = useRef<{ stop: () => void } | null>(null);
  const onToggleRef = useRef(onToggle);
  onToggleRef.current = onToggle;

  const triggerPullHintBounce = () => {
    releaseAnimRef.current?.stop();
    pullY.set(16);
    releaseAnimRef.current = animate(pullY, 0, {
      type: 'spring',
      stiffness: 360,
      damping: 32,
      mass: 1,
    });
  };

  useEffect(() => {
    const onWinMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d.active) return;

      const now = performance.now();
      const dtSec = Math.max(0.004, (now - d.lastTime) / 1000);
      d.velocityY = ((e.clientY - d.lastY) / dtSec) * 0.45;
      d.lastY = e.clientY;
      d.lastTime = now;

      const rawDy = e.clientY - d.startY;
      // 1:1 tracking within [0, PULL_MAX], Apple hyperbolic rubber-banding past either bound
      const dampedDy =
        rawDy < PULL_MIN
          ? PULL_MIN + applyRubberBand(rawDy - PULL_MIN, 90, 0.55)
          : rawDy > PULL_MAX
          ? PULL_MAX + applyRubberBand(rawDy - PULL_MAX, 130, 0.55)
          : rawDy;

      pullY.set(dampedDy);
      if (!d.triggered && dampedDy >= PULL_TRIGGER) {
        d.triggered = true;
        onToggleRef.current();
      }
    };

    const onWinUp = () => {
      const d = dragRef.current;
      if (!d.active) return;
      const wasTriggered = d.triggered;
      const releaseVel = d.velocityY;
      d.active = false;
      d.triggered = false;

      if (!wasTriggered && Math.abs(pullY.get()) < 8) {
        triggerPullHintBounce();
      } else {
        releaseAnimRef.current?.stop();
        releaseAnimRef.current = animate(pullY, 0, {
          type: 'spring',
          stiffness: 350,
          damping: 32,
          mass: 1,
          velocity: Math.max(-1800, Math.min(1800, releaseVel)),
        });
      }
    };

    window.addEventListener('pointermove', onWinMove, { passive: true });
    window.addEventListener('pointerup', onWinUp);
    window.addEventListener('pointercancel', onWinUp);

    return () => {
      releaseAnimRef.current?.stop();
      window.removeEventListener('pointermove', onWinMove);
      window.removeEventListener('pointerup', onWinUp);
      window.removeEventListener('pointercancel', onWinUp);
    };
  }, [pullY]);

  const handlePointerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    releaseAnimRef.current?.stop();
    dragRef.current = {
      active: true,
      startY: e.clientY - pullY.get(),
      lastY: e.clientY,
      lastTime: performance.now(),
      velocityY: 0,
      triggered: false,
    };
  };

  return (
    <motion.div
      className={`pull-switch-wrap ${!lit ? 'wiggle-cue' : ''}`}
      initial={{ y: -24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: -120, opacity: 0 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="pull-switch-socket" aria-hidden="true">
        <span className={`pull-switch-bulb ${lit ? 'lit' : ''}`} />
      </div>

      {/* Stationary generous grab hitbox so cursor never glitches or fights moving bounds */}
      <div
        role="switch"
        tabIndex={0}
        aria-checked={lit}
        aria-label={lit ? 'Pull cord downward to darken room' : 'Pull cord downward to light up room'}
        className="pull-switch-cord-zone"
        onPointerDown={handlePointerDown}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            onToggle();
          } else if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            triggerPullHintBounce();
          }
        }}
      >
        <motion.div
          className="pull-switch-string"
          style={{
            scaleY: cordScaleY,
            transformOrigin: 'top center',
            background: lit ? 'rgba(20, 20, 24, 0.78)' : 'rgba(255, 255, 255, 0.78)',
          }}
        />
        <motion.div
          className="pull-switch-bead"
          style={{
            y: pullY,
            background: lit ? '#171717' : '#f3f2eb',
            borderColor: lit ? '#f3f2eb' : '#171717',
          }}
        >
          <span className="pull-bead-grip" />
          <span className="pull-bead-grip" />
        </motion.div>
      </div>
    </motion.div>
  );
}
