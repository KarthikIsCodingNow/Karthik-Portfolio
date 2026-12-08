import { motion, useMotionValue, useSpring } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import type { SiteCustomizationConfig } from '../shared/customization';
import { findContrastingCursorColors } from '../lib/ballCursorBridge';
import { applyMagneticSnap, type Point } from '../lib/physicalResistance';

interface ViscousCursorProps {
  enabled: boolean;
  activeSlideId: string;
  colors: SiteCustomizationConfig['colors'];
}

export function ViscousCursor({ enabled, activeSlideId, colors }: ViscousCursorProps) {
  const [finePointer, setFinePointer] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(pointer: fine)').matches : false
  );
  const [visible, setVisible] = useState(false);
  const [isScrolling, setIsScrolling] = useState(false);
  const [hoverKind, setHoverKind] = useState<'idle' | 'hovering' | 'clickable'>('idle');
  const [ballContrastColors, setBallContrastColors] = useState<{
    orbit: string;
    core: string;
  } | null>(null);

  const rawX = useMotionValue(-100);
  const rawY = useMotionValue(-100);

  // Crisp inertial core locked closely inside the orbit ring
  const coreX = useSpring(rawX, { stiffness: 820, damping: 38, mass: 0.18 });
  const coreY = useSpring(rawY, { stiffness: 820, damping: 38, mass: 0.18 });

  // Smooth trailing orbit ring (tight enough so the core never leaves the ring)
  const ringX = useSpring(rawX, { stiffness: 430, damping: 30, mass: 0.32 });
  const ringY = useSpring(rawY, { stiffness: 430, damping: 30, mass: 0.32 });

  const stretchX = useSpring(1, { stiffness: 360, damping: 26 });
  const stretchY = useSpring(1, { stiffness: 360, damping: 26 });
  const stretchAngle = useMotionValue(0);

  const visibleRef = useRef(false);
  const prevRef = useRef({ x: -100, y: -100 });
  const velMagRef = useRef(0);
  const magnetTargetRef = useRef<{ center: Point; radius: number } | null>(null);
  const lastColorCheckRef = useRef(0);

  useEffect(() => {
    const mq = window.matchMedia('(pointer: fine)');
    const onChange = () => setFinePointer(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!enabled || !finePointer) {
      document.documentElement.classList.remove('has-viscous-cursor');
      return;
    }
    document.documentElement.classList.add('has-viscous-cursor');

    let scrollTimer: number | undefined;
    let settleTimer: number | undefined;
    let rafId = 0;

    // Unified 60/120Hz display-link frame loop for target magnetism & sphere contrast sampling
    const pollFrame = (ts: number) => {
      const { x, y } = prevRef.current;
      if (x > 0 && y > 0) {
        velMagRef.current *= 0.82;
        const magTarget = magnetTargetRef.current;
        if (magTarget) {
          const snapped = applyMagneticSnap(
            { x, y },
            magTarget.center,
            magTarget.radius,
            0.34,
            velMagRef.current,
            22
          );
          rawX.set(snapped.x);
          rawY.set(snapped.y);
          if (Math.hypot(x - magTarget.center.x, y - magTarget.center.y) > magTarget.radius * 1.45) {
            magnetTargetRef.current = null;
          }
        }

        if (ts - lastColorCheckRef.current > 48) {
          lastColorCheckRef.current = ts;
          const next = findContrastingCursorColors(x, y, 150);
          setBallContrastColors((prev) => {
            if (!next && !prev) return prev;
            if (next && prev && next.orbit === prev.orbit && next.core === prev.core) return prev;
            return next;
          });
        }
      }
      rafId = requestAnimationFrame(pollFrame);
    };
    rafId = requestAnimationFrame(pollFrame);

    const onMove = (e: PointerEvent) => {
      if (!visibleRef.current) {
        visibleRef.current = true;
        setVisible(true);
        prevRef.current = { x: e.clientX, y: e.clientY };
        rawX.jump(e.clientX);
        rawY.jump(e.clientY);
        coreX.jump(e.clientX);
        coreY.jump(e.clientY);
        ringX.jump(e.clientX);
        ringY.jump(e.clientY);
      }
      const dx = e.clientX - prevRef.current.x;
      const dy = e.clientY - prevRef.current.y;
      prevRef.current = { x: e.clientX, y: e.clientY };

      const speed = Math.min(64, Math.hypot(dx, dy));
      velMagRef.current = speed;

      const target = e.target as HTMLElement | null;
      const magnetEl = target
        ? (target.closest(
            'a, button, [role="button"], .secret-hammer-roamer, .folio-minimap-ticks, .playing-card-link'
          ) as HTMLElement | null)
        : null;

      if (magnetEl) {
        const r = magnetEl.getBoundingClientRect();
        // Exclude giant slide frames so only crisp small/medium interactive buttons act as targets
        if (r.width > 0 && r.width < 320 && r.height > 0 && r.height < 180) {
          const center = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
          const radius = Math.max(38, Math.min(72, Math.max(r.width, r.height) * 0.72));
          magnetTargetRef.current = { center, radius };
        } else {
          magnetTargetRef.current = null;
        }
      }

      if (!magnetTargetRef.current) {
        rawX.set(e.clientX);
        rawY.set(e.clientY);
      } else {
        const snapped = applyMagneticSnap(
          { x: e.clientX, y: e.clientY },
          magnetTargetRef.current.center,
          magnetTargetRef.current.radius,
          0.34,
          speed,
          22
        );
        rawX.set(snapped.x);
        rawY.set(snapped.y);
      }

      const clampStretchSpd = Math.min(36, speed);
      if (clampStretchSpd > 3) {
        const stretch = 1 + clampStretchSpd * 0.006;
        const squash = 1 / Math.sqrt(stretch);
        stretchX.set(stretch);
        stretchY.set(squash);
        stretchAngle.set((Math.atan2(dy, dx) * 180) / Math.PI);
      }

      window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => {
        stretchX.set(1);
        stretchY.set(1);
      }, 65);

      if (!target) {
        setHoverKind('idle');
        return;
      }
      const isClickable = Boolean(
        target.closest(
          'a, button, input, select, textarea, [role="button"], .folio-frame, .folio-minimap-ticks'
        )
      );
      if (isClickable) {
        setHoverKind('clickable');
      } else if (target.closest('h1, h2, h3, p, .craft-card, .project-scramble-row')) {
        setHoverKind('hovering');
      } else {
        setHoverKind('idle');
      }
    };

    const onLeave = () => {
      visibleRef.current = false;
      setVisible(false);
    };

    const onScrollOrWheel = () => {
      setIsScrolling(true);
      window.clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(() => setIsScrolling(false), 180);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    window.addEventListener('scroll', onScrollOrWheel, { passive: true });
    window.addEventListener('wheel', onScrollOrWheel, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      document.documentElement.classList.remove('has-viscous-cursor');
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      window.removeEventListener('scroll', onScrollOrWheel);
      window.removeEventListener('wheel', onScrollOrWheel);
      window.clearTimeout(scrollTimer);
      window.clearTimeout(settleTimer);
    };
  }, [enabled, finePointer]);

  if (!enabled || !finePointer || !visible) return null;

  // Determine reactive orbit ring & core colors:
  // Nearest sphere takes priority with contrasting complementary hue so cursor stays vivid and never camouflages!
  let orbitColor = colors.inkColor;
  let coreColor = colors.inkColor;

  if (ballContrastColors) {
    orbitColor = ballContrastColors.orbit;
    coreColor = ballContrastColors.core;
  } else if (isScrolling) {
    orbitColor = colors.ballPrimaryColor;
    coreColor = colors.inkColor;
  } else if (hoverKind === 'clickable') {
    orbitColor = activeSlideId === 'manifesto' ? colors.inkColor : colors.accentColor;
    coreColor = orbitColor;
  } else if (hoverKind === 'hovering') {
    orbitColor = colors.ballSecondaryColor;
    coreColor = colors.inkColor;
  } else {
    if (activeSlideId === 'experience') orbitColor = colors.ballPrimaryColor;
    else if (activeSlideId === 'academics') orbitColor = colors.ballSecondaryColor;
    else if (activeSlideId === 'resume') orbitColor = colors.ballAccentColor;
    else orbitColor = colors.inkColor;
    coreColor = colors.inkColor;
  }

  const ringScale = isScrolling ? 1.32 : hoverKind === 'clickable' ? 0.78 : hoverKind === 'hovering' ? 1.14 : 1;

  return (
    <div className="viscous-cursor-layer" aria-hidden="true">
      {/* Trailing Reactive Orbit Ring */}
      <motion.div
        className="viscous-cursor-orbit"
        style={{
          x: ringX,
          y: ringY,
          translateX: '-50%',
          translateY: '-50%',
          borderColor: orbitColor,
        }}
        animate={{
          scale: ringScale,
          rotate: isScrolling ? 180 : 0,
        }}
        transition={{ type: 'spring', stiffness: 280, damping: 24 }}
      />

      {/* Viscous Liquid Droplet Core */}
      <motion.div
        className="viscous-cursor-core"
        style={{
          x: coreX,
          y: coreY,
          translateX: '-50%',
          translateY: '-50%',
          scaleX: stretchX,
          scaleY: stretchY,
          rotate: stretchAngle,
          backgroundColor: coreColor,
        }}
      />
    </div>
  );
}
