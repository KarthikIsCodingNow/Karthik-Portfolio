import { animate, motion, useMotionValue, type MotionValue } from 'framer-motion';
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { applyMagneticDetent1D, applyRubberBand } from '../lib/physicalResistance';
import { TactileEngine } from '../../lib/tactile/TactileEngine';

interface MinimapProps {
  mode: 'index' | 'routes';
  tickCount?: number;
  trackerX?: MotionValue<number>;
  currentIndex?: number;
  totalSlides?: number;
  onSeekProgress?: (ratio: number) => void;
}

export function Minimap({
  mode,
  tickCount = 18,
  trackerX,
  currentIndex = 0,
  totalSlides = 8,
  onSeekProgress,
}: MinimapProps) {
  const clampedTicks = Math.max(8, Math.min(30, Math.round(tickCount)));
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef<{ active: boolean; lastX: number; lastTime: number; vx: number }>({
    active: false,
    lastX: 0,
    lastTime: 0,
    vx: 0,
  });
  const overscrollX = useMotionValue(0);
  const overscrollAnimRef = useRef<{ stop: () => void } | null>(null);
  const lastTickIdxRef = useRef(-1);

  const seekFromClientX = (clientX: number) => {
    if (!trackRef.current || !onSeekProgress) return;
    const rect = trackRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;

    const rawOffset = clientX - rect.left;
    // Boundary rubber-banding if user drags past either end of the ruler
    if (rawOffset < 0) {
      overscrollX.set(applyRubberBand(rawOffset, rect.width, 0.55));
      onSeekProgress(0);
      return;
    }
    if (rawOffset > rect.width) {
      overscrollX.set(applyRubberBand(rawOffset - rect.width, rect.width, 0.55));
      onSeekProgress(1);
      return;
    }

    overscrollX.set(0);
    // Target magnetism toward nearest tick notch with breakaway velocity bypass
    const rawRatio = rawOffset / rect.width;
    const tickSpacing = 1 / Math.max(1, clampedTicks - 1);
    const tickIdx = Math.round(rawRatio / tickSpacing);
    if (tickIdx !== lastTickIdxRef.current) {
      lastTickIdxRef.current = tickIdx;
      TactileEngine.selection();
    }
    const nearestTick = tickIdx * tickSpacing;
    const ratio = applyMagneticDetent1D(
      rawRatio,
      nearestTick,
      tickSpacing * 0.36,
      0.32,
      Math.abs(draggingRef.current.vx),
      16
    );
    onSeekProgress(Math.min(1, Math.max(0, ratio)));
  };

  const releaseOverscroll = () => {
    const vx = draggingRef.current.vx;
    draggingRef.current.active = false;
    if (Math.abs(overscrollX.get()) > 0.5) {
      overscrollAnimRef.current?.stop();
      overscrollAnimRef.current = animate(overscrollX, 0, {
        type: 'spring',
        stiffness: 350,
        damping: 32,
        mass: 1,
        velocity: Math.max(-1400, Math.min(1400, vx * 45)),
      });
    }
  };

  if (mode === 'routes') {
    return (
      <div className="subpage-back-wrap">
        <Link to="/" className="subpage-back-link">
          ← Index
        </Link>
      </div>
    );
  }

  const pctValue =
    totalSlides > 1 ? Math.round((currentIndex / (totalSlides - 1)) * 100) : 0;

  return (
    <div className="folio-minimap-wrap" aria-label="Interactive scroll progress slider">
      <motion.div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label="Slide position slider"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pctValue}
        aria-valuetext={`Slide ${currentIndex + 1} of ${totalSlides}`}
        className="folio-minimap-ticks interactive-slider"
        style={{ x: overscrollX }}
        onKeyDown={(e) => {
          if (!onSeekProgress) return;
          const denom = Math.max(1, totalSlides - 1);
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
            e.preventDefault();
            onSeekProgress(Math.min(1, (currentIndex + 1) / denom));
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
            e.preventDefault();
            onSeekProgress(Math.max(0, (currentIndex - 1) / denom));
          } else if (e.key === 'Home') {
            e.preventDefault();
            onSeekProgress(0);
          } else if (e.key === 'End') {
            e.preventDefault();
            onSeekProgress(1);
          }
        }}
        onPointerDown={(e) => {
          overscrollAnimRef.current?.stop();
          draggingRef.current = {
            active: true,
            lastX: e.clientX,
            lastTime: performance.now(),
            vx: 0,
          };
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          seekFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          const d = draggingRef.current;
          if (!d.active) return;
          const now = performance.now();
          const dt = Math.max(8, now - d.lastTime);
          d.vx = ((e.clientX - d.lastX) / dt) * 16;
          d.lastX = e.clientX;
          d.lastTime = now;
          seekFromClientX(e.clientX);
        }}
        onPointerUp={releaseOverscroll}
        onPointerCancel={releaseOverscroll}
      >
        {Array.from({ length: clampedTicks }).map((_, idx) => (
          <span key={idx} className="folio-tick-line" />
        ))}
        {trackerX && (
          <motion.div
            className="folio-minimap-tracker"
            style={{ x: trackerX }}
          />
        )}
      </motion.div>
    </div>
  );
}
