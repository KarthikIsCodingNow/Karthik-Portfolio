import { motion, useMotionValue, useSpring } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import type { SiteCustomizationConfig } from '../shared/customization';
import { findContrastingCursorColors } from '../lib/ballCursorBridge';
import { applyMagneticSnap, type Point } from '../lib/physicalResistance';

interface ViscousCursorProps {
  enabled: boolean;
  activeSlideId: string;
  colors: SiteCustomizationConfig['colors'];
  fallbackBgHex?: string;
}

function parseCssColorLuminance(raw: string): number | null {
  if (!raw || raw === 'transparent') return null;
  const rgbaMatch = raw.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.]+))?\s*\)/i);
  if (rgbaMatch) {
    const alpha = rgbaMatch[4] !== undefined ? Number(rgbaMatch[4]) : 1;
    if (alpha < 0.12) return null;
    const r = Number(rgbaMatch[1]) / 255;
    const g = Number(rgbaMatch[2]) / 255;
    const b = Number(rgbaMatch[3]) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const clean = raw.replace('#', '').trim();
  if (clean.length === 3 || clean.length === 6) {
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
    const r = parseInt(full.slice(0, 2), 16) / 255;
    const g = parseInt(full.slice(2, 4), 16) / 255;
    const b = parseInt(full.slice(4, 6), 16) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  return null;
}

function hexLuminance(hex?: string): number {
  return parseCssColorLuminance(hex || '') ?? 0.9;
}

function sampleSurfaceLuminanceAt(x: number, y: number, fallbackHex?: string): number {
  if (typeof document === 'undefined') return hexLuminance(fallbackHex);
  const stack = document.elementsFromPoint(x, y);
  for (const el of stack) {
    if (el.classList.contains('viscous-cursor-layer')) continue;
    let cur: Element | null = el;
    while (cur && cur !== document.documentElement) {
      const style = window.getComputedStyle(cur);
      const lum = parseCssColorLuminance(style.backgroundColor);
      if (lum !== null) return lum;
      cur = cur.parentElement;
    }
  }
  return hexLuminance(fallbackHex);
}

export function ViscousCursor({ enabled, activeSlideId, colors, fallbackBgHex }: ViscousCursorProps) {
  const [finePointer, setFinePointer] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(pointer: fine)').matches : false
  );
  const [visible, setVisible] = useState(false);
  const [isScrolling, setIsScrolling] = useState(false);
  const [hoverKind, setHoverKind] = useState<'idle' | 'hovering' | 'clickable'>('idle');
  const [surfaceLum, setSurfaceLum] = useState<number>(() => hexLuminance(fallbackBgHex || colors.bgColor));
  const [ballContrastColors, setBallContrastColors] = useState<{
    orbit: string;
    core: string;
  } | null>(null);

  const rawX = useMotionValue(-100);
  const rawY = useMotionValue(-100);

  const coreX = useSpring(rawX, { stiffness: 820, damping: 38, mass: 0.18 });
  const coreY = useSpring(rawY, { stiffness: 820, damping: 38, mass: 0.18 });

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
  const fallbackRef = useRef(fallbackBgHex || colors.bgColor);
  fallbackRef.current = fallbackBgHex || colors.bgColor;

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
          const lum = sampleSurfaceLuminanceAt(x, y, fallbackRef.current);
          setSurfaceLum((prevLum) => (Math.abs(prevLum - lum) > 0.04 ? lum : prevLum));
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

  const overLightSurface = surfaceLum >= 0.45;
  const inkIsLight = hexLuminance(colors.inkColor) >= 0.45;
  const highContrastInk = overLightSurface
    ? inkIsLight
      ? '#111111'
      : colors.inkColor
    : inkIsLight
      ? colors.inkColor
      : '#f8fafc';
  const accentLum = hexLuminance(colors.accentColor);
  const accentSafe =
    overLightSurface && accentLum > 0.55
      ? '#111111'
      : !overLightSurface && accentLum < 0.35
        ? '#facc15'
        : colors.accentColor;

  let orbitColor = highContrastInk;
  let coreColor = highContrastInk;

  if (ballContrastColors) {
    const orbLum = hexLuminance(ballContrastColors.orbit);
    const coreLum = hexLuminance(ballContrastColors.core);
    orbitColor = overLightSurface && orbLum > 0.52 ? '#111111' : ballContrastColors.orbit;
    coreColor = overLightSurface && coreLum > 0.52 ? '#111111' : ballContrastColors.core;
  } else if (hoverKind === 'clickable') {
    orbitColor = activeSlideId === 'manifesto' ? '#111111' : accentSafe;
    coreColor = highContrastInk;
  } else if (isScrolling || hoverKind === 'hovering') {
    const candLum = hexLuminance(colors.ballSecondaryColor);
    orbitColor =
      overLightSurface && candLum > 0.52
        ? highContrastInk
        : !overLightSurface && candLum < 0.38
          ? highContrastInk
          : colors.ballSecondaryColor;
    coreColor = highContrastInk;
  }

  const ringHalo = overLightSurface
    ? '0 0 0 1.5px rgba(255, 255, 255, 0.88), 0 2px 6px rgba(0, 0, 0, 0.16)'
    : '0 0 0 1.5px rgba(0, 0, 0, 0.82), 0 2px 8px rgba(0, 0, 0, 0.42)';
  const ringScale = isScrolling ? 1.32 : hoverKind === 'clickable' ? 0.78 : hoverKind === 'hovering' ? 1.14 : 1;

  return (
    <div className="viscous-cursor-layer" aria-hidden="true">
      <motion.div
        className="viscous-cursor-orbit"
        style={{
          x: ringX,
          y: ringY,
          translateX: '-50%',
          translateY: '-50%',
          borderColor: orbitColor,
          boxShadow: ringHalo,
        }}
        animate={{
          scale: ringScale,
          rotate: isScrolling ? 180 : 0,
        }}
        transition={{ type: 'spring', stiffness: 280, damping: 24 }}
      />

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
          boxShadow: ringHalo,
        }}
      />
    </div>
  );
}
