import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useSpring,
  useTransform,
  type MotionValue,
} from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleDot, Cylinder, List } from 'lucide-react';
import { applyMagneticDetent1D, applyRubberBand } from '../lib/physicalResistance';
import type { ObjectListMode } from '../shared/customization';
import { playUiClick, playUiPop, playUiTick } from '../../utils/soundHaptics';

export interface RotaryDialItem {
  id: string;
  tag: string;
  title: string;
  subtitle?: string;
  summary: string;
  meta?: string;
  chips?: string[];
  linkUrl?: string;
  linkLabel?: string;
  cardActionLabel?: string;
  imageUrl?: string;
  imageStyle?: React.CSSProperties;
  pdfUrl?: string;
  internalRoute?: string;
}

interface RotaryDialModalProps {
  sectionTitle: string;
  sectionRoute?: string;
  items: RotaryDialItem[];
  adaptiveImageRatio?: boolean;
  displayMode?: ObjectListMode;
  innerRadius?: number;
  cardForwardZ?: number;
  tiltDeg?: number;
  activeZoneDeg?: number;
  stiffness?: number;
  onClose: () => void;
}

function shortestAngularDelta(itemAngle: number, dialAngle: number): number {
  let diff = ((itemAngle + dialAngle + 180) % 360) - 180;
  if (diff < -180) diff += 360;
  return diff;
}

function DialHingedCard({
  item,
  index,
  count,
  innerRadius,
  activeZoneDeg,
  adaptiveImageRatio,
  dialRotation,
  isActive,
  onSelect,
  onReadMore,
}: {
  item: RotaryDialItem;
  index: number;
  count: number;
  innerRadius: number;
  activeZoneDeg: number;
  adaptiveImageRatio: boolean;
  dialRotation: MotionValue<number>;
  isActive: boolean;
  onSelect: () => void;
  onReadMore: () => void;
}) {
  const stepDeg = 360 / Math.max(1, count);
  const baseAngle = index * stepDeg;

  const hingeRotateX = useTransform(dialRotation, (rot) => {
    const dist = Math.abs(shortestAngularDelta(baseAngle, rot));
    if (dist >= activeZoneDeg) return 0;
    const t = 1 - dist / activeZoneDeg;
    const smooth = t * t * (3 - 2 * t);
    return -90 * smooth;
  });

  // Lift active upright card off the platter (+52px Z) and recess neighbor cards (-16px Z)
  // so 3D depth sorting never lets adjacent cards slice through Validation / Read more buttons.
  const cardLiftZ = useTransform(dialRotation, (rot) => {
    const dist = Math.abs(shortestAngularDelta(baseAngle, rot));
    if (dist >= activeZoneDeg) return -16;
    const t = 1 - dist / activeZoneDeg;
    const smooth = t * t * (3 - 2 * t);
    return -16 + smooth * 68;
  });

  const opacity = useTransform(dialRotation, (rot) => {
    const dist = Math.abs(shortestAngularDelta(baseAngle, rot));
    if (dist <= activeZoneDeg * 0.55) return 1;
    if (dist >= 108) return 0;
    return 0.52 + 0.48 * Math.max(0, 1 - dist / 108);
  });

  const zIndex = useTransform(dialRotation, (rot) => {
    const dist = Math.abs(shortestAngularDelta(baseAngle, rot));
    return Math.round(140 - dist * 0.5);
  });

  return (
    <div
      className="rotary-dial-slot"
      style={{
        transform: `rotateZ(${baseAngle}deg) translateY(-${innerRadius}px)`,
      }}
    >
      <motion.div
        role="button"
        tabIndex={0}
        className={`rotary-hinged-card ${isActive ? 'active' : 'cue-card'}`}
        style={{
          rotateX: hingeRotateX,
          z: cardLiftZ,
          opacity,
          zIndex,
        }}
        whileHover={{ y: isActive ? 0 : -8 }}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect();
          }
        }}
      >
        <div className="playing-card-head">
          <span className="mono playing-card-tag">{item.tag}</span>
          <h4 className="playing-card-title">{item.title}</h4>
        </div>

        <div
          className={`playing-card-media ${adaptiveImageRatio ? 'adaptive-media' : ''}`}
          onClick={(e) => {
            if (isActive && item.pdfUrl) {
              e.stopPropagation();
              onReadMore();
            }
          }}
          style={isActive && item.pdfUrl ? { cursor: 'pointer' } : undefined}
          title={isActive && item.pdfUrl ? 'Inspect Certificate' : undefined}
        >
          {item.imageUrl ? (
            <img src={item.imageUrl} alt={item.title} draggable={false} style={item.imageStyle} />
          ) : (
            <div className="playing-card-placeholder">
              <span className="mono" style={{ fontSize: '0.68rem', opacity: 0.78 }}>
                {item.subtitle || 'SPECIMEN'}
              </span>
              {item.chips && item.chips.length > 0 && (
                <span className="mono" style={{ fontSize: '0.62rem', opacity: 0.65 }}>
                  {item.chips.slice(0, 2).join(' · ')}
                </span>
              )}
            </div>
          )}
        </div>

        <div
          className="playing-card-actions"
          style={isActive ? undefined : { opacity: 0, pointerEvents: 'none' }}
        >
          {item.linkUrl ? (
            <a
              href={item.linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="playing-card-link"
              onClick={(e) => e.stopPropagation()}
            >
              {item.cardActionLabel || 'Repo'} ↗
            </a>
          ) : item.internalRoute ? (
            <Link
              to={item.internalRoute}
              className="playing-card-link"
              onClick={(e) => e.stopPropagation()}
            >
              Open →
            </Link>
          ) : (
            <span
              className="mono"
              style={{
                fontSize: '0.6rem',
                opacity: 0.65,
                maxWidth: '94px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                display: 'inline-block',
              }}
              title={item.meta || 'ARCHIVE'}
            >
              {item.meta || 'ARCHIVE'}
            </span>
          )}

          <button
            type="button"
            className="playing-card-readmore"
            onClick={(e) => {
              e.stopPropagation();
              onSelect();
              onReadMore();
            }}
          >
            Read more
          </button>
        </div>
      </motion.div>
    </div>
  );
}

function CylinderStandingCard({
  item,
  index,
  count,
  cylinderRadius,
  adaptiveImageRatio,
  dialRotation,
  isActive,
  onSelect,
  onReadMore,
}: {
  item: RotaryDialItem;
  index: number;
  count: number;
  cylinderRadius: number;
  adaptiveImageRatio: boolean;
  dialRotation: MotionValue<number>;
  isActive: boolean;
  onSelect: () => void;
  onReadMore: () => void;
}) {
  const stepDeg = 360 / Math.max(1, count);
  const baseAngle = index * stepDeg;

  const opacity = useTransform(dialRotation, (rot) => {
    const dist = Math.abs(shortestAngularDelta(baseAngle, rot));
    if (dist <= 30) return 1;
    if (dist >= 95) return 0;
    return Math.max(0, 1 - (dist - 30) / 65);
  });

  const zIndex = useTransform(dialRotation, (rot) => {
    const dist = Math.abs(shortestAngularDelta(baseAngle, rot));
    return Math.round(180 - dist * 0.8);
  });

  const pointerEvents = useTransform(dialRotation, (rot) => {
    const dist = Math.abs(shortestAngularDelta(baseAngle, rot));
    return dist < 88 ? 'auto' : 'none';
  });

  return (
    <motion.div
      role="button"
      tabIndex={0}
      className={`rotary-cylinder-card ${isActive ? 'active' : ''}`}
      style={{
        transform: `rotateY(${baseAngle}deg) translateZ(${cylinderRadius}px)`,
        opacity,
        zIndex,
        pointerEvents,
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (isActive) {
          playUiPop();
          onReadMore();
        } else {
          playUiClick();
          onSelect();
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
    >
      <div className="playing-card-head">
        <span className="mono playing-card-tag">{item.tag}</span>
        <h4 className="playing-card-title">{item.title}</h4>
      </div>
      <div
        className={`playing-card-media ${adaptiveImageRatio ? 'adaptive-media' : ''}`}
        onClick={(e) => {
          if (isActive && item.pdfUrl) {
            e.stopPropagation();
            playUiClick();
            window.open(item.pdfUrl, '_blank', 'noopener,noreferrer');
          }
        }}
        style={isActive && item.pdfUrl ? { cursor: 'pointer' } : undefined}
        title={isActive && item.pdfUrl ? 'Open PDF' : undefined}
      >
        {item.imageUrl ? (
          <img src={item.imageUrl} alt={item.title} draggable={false} style={item.imageStyle} />
        ) : (
          <div className="playing-card-media-placeholder">
            <span className="mono">{item.subtitle || item.tag}</span>
          </div>
        )}
      </div>
      <div className="playing-card-foot">
        <button
          type="button"
          className="playing-card-readmore"
          onClick={(e) => {
            e.stopPropagation();
            playUiPop();
            onSelect();
            onReadMore();
          }}
        >
          Read more
        </button>
      </div>
    </motion.div>
  );
}

export function RotaryDialModal({
  sectionTitle,
  sectionRoute,
  items,
  adaptiveImageRatio = true,
  displayMode = 'flat-circle',
  innerRadius = 128,
  cardForwardZ = 130,
  tiltDeg = 67,
  activeZoneDeg = 42,
  stiffness = 280,
  onClose,
}: RotaryDialModalProps) {
  const safeItems = items.length > 0 ? items : [];
  const count = Math.max(1, safeItems.length);
  const stepDeg = 360 / count;

  const [activeIdx, setActiveIdx] = useState(0);
  const [expandedItem, setExpandedItem] = useState<RotaryDialItem | null>(null);
  const [viewMode, setViewMode] = useState<ObjectListMode>(displayMode);
  useEffect(() => {
    setViewMode(displayMode);
  }, [displayMode]);
  const [stageDims, setStageDims] = useState<{ width: number; height: number }>({
    width: 640,
    height: 520,
  });

  const shellRef = useRef<HTMLDivElement | null>(null);
  const stageBoxRef = useRef<HTMLDivElement | null>(null);
  const targetRotRef = useRef(0);
  const rawRot = useMotionValue(0);
  const dialRotation = useSpring(rawRot, { stiffness: Math.max(300, stiffness), damping: 32, mass: 1 });
  const stageBounceX = useMotionValue(0);

  const stageDragRef = useRef<{
    active: boolean;
    dragged: boolean;
    startX: number;
    lastX: number;
    lastTime: number;
    velDegPerSec: number;
    startRot: number;
  }>({
    active: false,
    dragged: false,
    startX: 0,
    lastX: 0,
    lastTime: 0,
    velDegPerSec: 0,
    startRot: 0,
  });
  const knobRef = useRef<HTMLDivElement | null>(null);
  const knobDragRef = useRef<{
    active: boolean;
    lastAngle: number;
    lastTime: number;
    velDegPerSec: number;
  }>({
    active: false,
    lastAngle: 0,
    lastTime: 0,
    velDegPerSec: 0,
  });
  const snapTimerRef = useRef<number | undefined>(undefined);
  const rotAnimRef = useRef<{ stop: () => void } | null>(null);
  const bounceAnimRef = useRef<{ stop: () => void } | null>(null);

  // Completely lock background document scrolling while sub-section modal is open
  useEffect(() => {
    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    const el = stageBoxRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 40 && r.height > 40) {
        setStageDims({ width: r.width, height: r.height });
      }
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [viewMode]);

  const isNarrowStage = stageDims.width <= 540;
  const effectiveInnerRadius = isNarrowStage
    ? Math.min(innerRadius, 152)
    : innerRadius;
  // Fit the standing front card cleanly inside the stage without clipping top headers or overflowing the bottom edge
  const dialScale = Math.min(
    0.94,
    Math.max(0.46, (stageDims.width - 36) / 540),
    Math.max(0.46, (stageDims.height - 28) / 425)
  );
  const plateMarginTop = Math.round(
    stageDims.height * 0.34 + (isNarrowStage ? 124 : 146) * dialScale
  );

  const snapToIndex = (idx: number, releaseVelocity = 0) => {
    const snappedRot = -idx * stepDeg;
    targetRotRef.current = snappedRot;
    rotAnimRef.current?.stop();
    rotAnimRef.current = animate(rawRot, snappedRot, {
      type: 'spring',
      stiffness: 340,
      damping: 32,
      mass: 1,
      velocity: Math.max(-1600, Math.min(1600, releaseVelocity)),
    });
    const wrapped = ((idx % count) + count) % count;
    setActiveIdx(wrapped);
  };

  const snapToNearest = (releaseVelocity = 0) => {
    const curr = rawRot.get();
    const projected = curr + releaseVelocity * 0.085;
    const nearestStep = Math.round(-projected / stepDeg);
    snapToIndex(nearestStep, releaseVelocity);
  };

  useMotionValueEvent(dialRotation, 'change', (rot) => {
    const nearest = Math.round(-rot / stepDeg);
    const wrapped = ((nearest % count) + count) % count;
    if (wrapped !== activeIdx) {
      setActiveIdx(wrapped);
      playUiTick();
    }
  });

  // Native non-passive wheel listener scoped strictly to the modal shell so scroll never leaks to main slides
  useEffect(() => {
    const shell = shellRef.current;
    if (!shell) return;

    const onWheelIsolated = (e: WheelEvent) => {
      e.stopPropagation();
      if (expandedItem || viewMode === 'list') return;
      e.preventDefault();

      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const next = targetRotRef.current - delta * 0.28;
      targetRotRef.current = next;
      rawRot.set(next);

      window.clearTimeout(snapTimerRef.current);
      snapTimerRef.current = window.setTimeout(() => {
        snapToNearest();
      }, 120);
    };

    shell.addEventListener('wheel', onWheelIsolated, { passive: false });
    return () => {
      shell.removeEventListener('wheel', onWheelIsolated);
    };
  }, [expandedItem, count, stepDeg, viewMode]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (expandedItem) {
          setExpandedItem(null);
        } else {
          onClose();
        }
      } else if (!expandedItem && e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        const currStep = Math.round(-targetRotRef.current / stepDeg);
        snapToIndex(currStep + 1);
      } else if (!expandedItem && e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        const currStep = Math.round(-targetRotRef.current / stepDeg);
        snapToIndex(currStep - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.clearTimeout(snapTimerRef.current);
    };
  }, [count, stepDeg, onClose, expandedItem]);

  const handleStagePointerDown = (e: React.PointerEvent) => {
    rotAnimRef.current?.stop();
    bounceAnimRef.current?.stop();
    stageDragRef.current = {
      active: true,
      dragged: false,
      startX: e.clientX,
      lastX: e.clientX,
      lastTime: performance.now(),
      velDegPerSec: 0,
      startRot: targetRotRef.current,
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent) => {
    const d = stageDragRef.current;
    if (!d.active) return;
    const now = performance.now();
    const dtSec = Math.max(0.005, (now - d.lastTime) / 1000);
    const deltaDeg = (e.clientX - d.lastX) * 0.45;
    d.velDegPerSec = deltaDeg / dtSec;
    d.lastX = e.clientX;
    d.lastTime = now;

    const dx = e.clientX - d.startX;
    if (!d.dragged && Math.abs(dx) > 6) {
      d.dragged = true;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    if (d.dragged) {
      // Single-item lists resist via Apple rubber-banding; multi-item carousels gain target magnetism near card detents
      if (count <= 1) {
        const clampedX = applyRubberBand(dx, 320, 0.55);
        stageBounceX.set(clampedX);
      } else {
        const rawNext = d.startRot + dx * 0.45;
        const nearestStepDeg = Math.round(rawNext / stepDeg) * stepDeg;
        const magnetized = applyMagneticDetent1D(
          rawNext,
          nearestStepDeg,
          stepDeg * 0.26,
          0.3,
          Math.abs(deltaDeg),
          14
        );
        targetRotRef.current = magnetized;
        rawRot.set(magnetized);
      }
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent) => {
    const d = stageDragRef.current;
    if (!d.active) return;
    if (d.dragged) {
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // ignore release if not captured
      }
      if (count <= 1) {
        bounceAnimRef.current?.stop();
        bounceAnimRef.current = animate(stageBounceX, 0, {
          type: 'spring',
          stiffness: 350,
          damping: 32,
          mass: 1,
          velocity: Math.max(-1400, Math.min(1400, d.velDegPerSec * 1.4)),
        });
      } else {
        snapToNearest(d.velDegPerSec);
      }
    }
    d.active = false;
    d.dragged = false;
  };

  const getKnobAngle = (clientX: number, clientY: number): number => {
    const el = knobRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
  };

  const handleKnobPointerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    rotAnimRef.current?.stop();
    knobDragRef.current = {
      active: true,
      lastAngle: getKnobAngle(e.clientX, e.clientY),
      lastTime: performance.now(),
      velDegPerSec: 0,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleKnobPointerMove = (e: React.PointerEvent) => {
    const k = knobDragRef.current;
    if (!k.active) return;
    const now = performance.now();
    const dtSec = Math.max(0.005, (now - k.lastTime) / 1000);
    const angle = getKnobAngle(e.clientX, e.clientY);
    let delta = angle - k.lastAngle;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    k.lastAngle = angle;
    k.lastTime = now;
    k.velDegPerSec = delta / dtSec;

    const rawNext = targetRotRef.current + delta;
    const nearestStepDeg = Math.round(rawNext / stepDeg) * stepDeg;
    const magnetized = applyMagneticDetent1D(
      rawNext,
      nearestStepDeg,
      stepDeg * 0.24,
      0.28,
      Math.abs(delta),
      12
    );
    targetRotRef.current = magnetized;
    rawRot.set(magnetized);
  };

  const handleKnobPointerUp = () => {
    const k = knobDragRef.current;
    if (!k.active) return;
    k.active = false;
    snapToNearest(k.velDegPerSec);
  };

  const bringCardToPov = (idx: number) => {
    const currStep = Math.round(-targetRotRef.current / stepDeg);
    const currMod = ((currStep % count) + count) % count;
    let delta = idx - currMod;
    if (delta > count / 2) delta -= count;
    if (delta < -count / 2) delta += count;
    snapToIndex(currStep + delta);
  };

  return (
    <motion.div
      className="rotary-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={sectionTitle}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
      onClick={onClose}
    >
      <motion.div
        ref={shellRef}
        className="rotary-modal-shell"
        initial={{ y: '100vh', opacity: 0.25 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: '100vh', opacity: 0 }}
        transition={{ type: 'spring', stiffness: 210, damping: 28, mass: 0.8 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="rotary-modal-header">
          <h2 style={{ margin: 0, fontSize: '1.55rem', letterSpacing: '-0.02em' }}>
            {sectionTitle}{' '}
            <span className="mono" style={{ color: 'var(--gray11)', fontSize: '0.88rem' }}>
              ({activeIdx + 1}/{count})
            </span>
          </h2>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <div
              role="group"
              aria-label="Switch display mode"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '3px',
                borderRadius: '9999px',
                border: '1px solid var(--color-border)',
                background: 'var(--color-surface)',
              }}
            >
              <button
                type="button"
                data-tactile="selection"
                onClick={() => setViewMode('flat-circle')}
                title="Flat Circle Dial"
                aria-label="Flat Circle Dial"
                aria-pressed={viewMode === 'flat-circle'}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: '9999px',
                  border: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  background: viewMode === 'flat-circle' ? 'var(--color-ink)' : 'transparent',
                  color: viewMode === 'flat-circle' ? 'var(--color-surface)' : 'var(--color-ink)',
                }}
              >
                <CircleDot size={14} />
              </button>
              <button
                type="button"
                data-tactile="selection"
                onClick={() => setViewMode('cylinder')}
                title="Standing Polygon Cylinder"
                aria-label="Standing Polygon Cylinder"
                aria-pressed={viewMode === 'cylinder'}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: '9999px',
                  border: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  background: viewMode === 'cylinder' ? 'var(--color-ink)' : 'transparent',
                  color: viewMode === 'cylinder' ? 'var(--color-surface)' : 'var(--color-ink)',
                }}
              >
                <Cylinder size={14} />
              </button>
              <button
                type="button"
                data-tactile="selection"
                onClick={() => setViewMode('list')}
                title="Classic List View"
                aria-label="Classic List View"
                aria-pressed={viewMode === 'list'}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: '9999px',
                  border: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  background: viewMode === 'list' ? 'var(--color-ink)' : 'transparent',
                  color: viewMode === 'list' ? 'var(--color-surface)' : 'var(--color-ink)',
                }}
              >
                <List size={14} />
              </button>
            </div>
            {sectionRoute && (
              <Link to={sectionRoute} className="mono-pill-btn">
                Full Page ↗
              </Link>
            )}
            <button
              type="button"
              className="modal-close-circle"
              aria-label="Close rotary view"
              onClick={onClose}
            >
              ×
            </button>
          </div>
        </div>

        {/* Closer Magnified Oblique 3D Stage / Standing Polygon Cylinder / List */}
        {viewMode === 'list' ? (
          <div className="rotary-list-view">
            {safeItems.map((item, idx) => (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                className={`rotary-list-card ${idx === activeIdx ? 'active' : ''}`}
                onClick={() => {
                  playUiPop();
                  setActiveIdx(idx);
                  setExpandedItem(item);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveIdx(idx);
                    setExpandedItem(item);
                  }
                }}
              >
                <div className={`rotary-list-media ${adaptiveImageRatio ? 'adaptive-media' : ''}`}>
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.title} style={item.imageStyle} />
                  ) : (
                    <span className="mono" style={{ opacity: 0.65 }}>{item.tag}</span>
                  )}
                </div>
                <div className="rotary-list-body">
                  <span className="mono" style={{ fontSize: '0.68rem', color: 'var(--gray11)' }}>{item.tag}</span>
                  <h4 style={{ margin: '2px 0 4px', fontSize: '1.05rem' }}>{item.title}</h4>
                  {item.subtitle && <div className="mono" style={{ fontSize: '0.72rem', opacity: 0.75 }}>{item.subtitle}</div>}
                  <p style={{ margin: '6px 0 0', fontSize: '0.84rem', opacity: 0.85, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {item.summary}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
        <motion.div
          ref={stageBoxRef}
          className="rotary-stage"
          style={{ x: stageBounceX }}
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerCancel={handleStagePointerUp}
        >
          {viewMode === 'cylinder' ? (() => {
            const cylRadius = Math.max(
              220,
              Math.min(
                1400,
                Math.round((count * 310) / (2 * Math.PI)) + Math.max(0, innerRadius - 128) * 2.2
              )
            );
            const cylScale = Math.min(
              1,
              Math.max(0.56, Math.min(stageDims.width / 640, (stageDims.height - 28) / 410))
            );
            return (
              <div
                className="rotary-cylinder-scene"
                style={{
                  transform: `scale(${cylScale.toFixed(3)})`,
                }}
              >
                <motion.div
                  className="rotary-cylinder-carousel"
                  style={{ z: -cylRadius + Math.round(cardForwardZ * 1.1), rotateY: dialRotation }}
                >
                  {safeItems.map((item, idx) => (
                    <CylinderStandingCard
                      key={item.id}
                      item={item}
                      index={idx}
                      count={count}
                      cylinderRadius={cylRadius}
                      adaptiveImageRatio={adaptiveImageRatio}
                      dialRotation={dialRotation}
                      isActive={idx === activeIdx}
                      onSelect={() => bringCardToPov(idx)}
                      onReadMore={() => setExpandedItem(item)}
                    />
                  ))}
                </motion.div>
              </div>
            );
          })() : (
          <div
            className="rotary-plate-tilt"
            style={{
              marginTop: plateMarginTop + Math.round(Math.max(0, effectiveInnerRadius - 128) * 0.52 * dialScale),
              transform: `translateZ(${Math.round((28 + cardForwardZ) * dialScale)}px) scale(${dialScale.toFixed(3)}) rotateX(${tiltDeg}deg)`,
            }}
          >
            <motion.div
              className="rotary-invisible-plate"
              style={{ rotateZ: dialRotation }}
            >
              {safeItems.map((item, idx) => (
                <DialHingedCard
                  key={item.id}
                  item={item}
                  index={idx}
                  count={count}
                  innerRadius={effectiveInnerRadius}
                  activeZoneDeg={activeZoneDeg}
                  adaptiveImageRatio={adaptiveImageRatio}
                  dialRotation={dialRotation}
                  isActive={idx === activeIdx}
                  onSelect={() => bringCardToPov(idx)}
                  onReadMore={() => setExpandedItem(item)}
                />
              ))}
            </motion.div>
          </div>
          )}
        </motion.div>
        )}

        {/* Tactile Physical Dial Control with Game-Like Mount Nudge Cue */}
        {viewMode !== 'list' && (
        <div className="rotary-dial-controls">
          <button
            type="button"
            className="mono-pill-btn"
            onClick={() => snapToIndex(Math.round(-targetRotRef.current / stepDeg) - 1)}
            aria-label="Previous card"
          >
            ←
          </button>

          <div
            ref={knobRef}
            className="rotary-physical-knob cue-dial"
            aria-label="Rotary plate dial"
            onPointerDown={handleKnobPointerDown}
            onPointerMove={handleKnobPointerMove}
            onPointerUp={handleKnobPointerUp}
            onPointerCancel={handleKnobPointerUp}
          >
            <motion.div
              className="rotary-knob-rotor"
              style={{ rotate: dialRotation }}
            >
              <span className="rotary-knob-marker" />
            </motion.div>
          </div>

          <button
            type="button"
            className="mono-pill-btn"
            onClick={() => snapToIndex(Math.round(-targetRotRef.current / stepDeg) + 1)}
            aria-label="Next card"
          >
            →
          </button>
        </div>
        )}
      </motion.div>

      {/* 16:9 Expanded Full-Details Card Popup when clicking "Read more" */}
      <AnimatePresence>
        {expandedItem && (
          <motion.div
            className="card-16x9-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={(e) => {
              e.stopPropagation();
              setExpandedItem(null);
            }}
          >
            <motion.article
              className="card-16x9-modal"
              initial={{ scale: 0.78, opacity: 0, y: 18 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.82, opacity: 0, y: 12 }}
              transition={{ type: 'spring', stiffness: 360, damping: 32, mass: 0.45 }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="modal-close-circle card-16x9-close"
                aria-label="Close full details"
                onClick={() => setExpandedItem(null)}
              >
                ×
              </button>

              <div className={`card-16x9-media ${adaptiveImageRatio ? 'adaptive-media' : ''}`}>
                {expandedItem.imageUrl ? (
                  expandedItem.pdfUrl ? (
                    <a
                      href={expandedItem.pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="card-16x9-media-link"
                      title="Open certificate PDF"
                      aria-label={`Open ${expandedItem.title} PDF`}
                    >
                      <img src={expandedItem.imageUrl} alt={expandedItem.title} style={expandedItem.imageStyle} />
                    </a>
                  ) : (
                    <img src={expandedItem.imageUrl} alt={expandedItem.title} style={expandedItem.imageStyle} />
                  )
                ) : (
                  <div className="card-16x9-fallback">
                    <span className="mono">{expandedItem.tag}</span>
                    <h3>{expandedItem.title}</h3>
                    {expandedItem.subtitle && (
                      <span className="mono" style={{ opacity: 0.7 }}>
                        {expandedItem.subtitle}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="card-16x9-body">
                <div>
                  <span className="mono" style={{ color: 'var(--gray11)', fontSize: '0.72rem' }}>
                    {expandedItem.tag} {expandedItem.subtitle ? `· ${expandedItem.subtitle}` : ''}
                  </span>
                  <h2 style={{ margin: '6px 0 10px', fontSize: '1.55rem', letterSpacing: '-0.02em', lineHeight: 1.15 }}>
                    {expandedItem.title}
                  </h2>
                  <p style={{ margin: 0, color: 'var(--gray11)', lineHeight: 1.62, fontSize: '0.96rem' }}>
                    {expandedItem.summary}
                  </p>
                  {expandedItem.meta && (
                    <p className="mono" style={{ margin: '12px 0 0', fontSize: '0.76rem' }}>
                      {expandedItem.meta}
                    </p>
                  )}
                  {expandedItem.chips && expandedItem.chips.length > 0 && (
                    <div className="tag-row" style={{ marginTop: '14px' }}>
                      {expandedItem.chips.map((chip) => (
                        <span key={chip} className="folio-tag">
                          {chip}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', paddingTop: '12px' }}>
                  {expandedItem.linkUrl && (
                    <a
                      href={expandedItem.linkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mono-pill-btn primary"
                    >
                      {expandedItem.linkLabel || 'Open Repository'} ↗
                    </a>
                  )}
                  {expandedItem.pdfUrl && (
                    <a
                      href={expandedItem.pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mono-pill-btn primary"
                    >
                      Inspect PDF ↗
                    </a>
                  )}
                  {expandedItem.internalRoute && (
                    <Link to={expandedItem.internalRoute} className="mono-pill-btn primary">
                      {expandedItem.linkLabel || 'Open View'} →
                    </Link>
                  )}
                </div>
              </div>
            </motion.article>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
