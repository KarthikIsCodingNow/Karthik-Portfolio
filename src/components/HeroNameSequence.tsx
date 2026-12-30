import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { DEFAULT_HERO_NAME_DRAWINGS } from '../v2/shared/customization';

/**
 * Inline hero headline Line 0 replacement ("Karthikeya Ganugula"):
 * Cycles rapidly through [drawing1, drawing2, drawing3, ..., actualText] x 3 loops
 * when entering the bio slide, then stops permanently on the actual headline text.
 * Replays only while actively hovered by a fine pointer, and immediately resets on leave.
 */
export function HeroNameSequence({
  text,
  drawings,
  active,
  immediate = false,
  darkSurface = false,
}: {
  text: string;
  drawings?: string[];
  active: boolean;
  immediate?: boolean;
  darkSurface?: boolean;
}) {
  const validDrawings =
    drawings && drawings.filter(Boolean).length > 0
      ? drawings.filter(Boolean)
      : DEFAULT_HERO_NAME_DRAWINGS;

  const loopLength = validDrawings.length + 1;
  const totalAutoFrames = 3 * loopLength;

  const [stepIdx, setStepIdx] = useState<number>(() => (immediate ? -1 : 0));
  const [hovered, setHovered] = useState(false);

  // Stop any active hover loop cleanly if slide deactivates or window loses focus
  useEffect(() => {
    if (!active) {
      setHovered(false);
    }
    const onWindowBlur = () => setHovered(false);
    window.addEventListener('blur', onWindowBlur);
    return () => window.removeEventListener('blur', onWindowBlur);
  }, [active]);

  // Auto-play 3 fast cycles on initial hero entrance, then lock strictly onto text (-1)
  useEffect(() => {
    if (!active || immediate) {
      setStepIdx(-1);
      return;
    }

    let cancelled = false;
    let frame = 0;
    setStepIdx(0);
    const interval = window.setInterval(() => {
      if (cancelled) return;
      frame += 1;
      if (frame >= totalAutoFrames - 1) {
        window.clearInterval(interval);
        setStepIdx(-1);
      } else {
        setStepIdx(frame);
      }
    }, 185);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      setStepIdx(-1);
    };
  }, [active, immediate, totalAutoFrames]);

  // Play cycle ONLY while pointer hovers inside this span; resets immediately on leave
  useEffect(() => {
    if (!hovered || !active) {
      return;
    }
    let cancelled = false;
    let hFrame = 0;
    setStepIdx(0);
    const interval = window.setInterval(() => {
      if (cancelled) return;
      hFrame += 1;
      setStepIdx(hFrame % loopLength);
    }, 235);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      setStepIdx(-1);
    };
  }, [hovered, active, loopLength]);

  const showingText = stepIdx < 0 || stepIdx % loopLength === validDrawings.length;
  const activeImgSrc = showingText
    ? null
    : validDrawings[stepIdx % loopLength] ?? validDrawings[0];

  return (
    <span
      className="folio-hero-name-inline"
      onPointerEnter={(e) => {
        if (e.pointerType !== 'touch' && active) setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      onPointerCancel={() => setHovered(false)}
      aria-label={text}
      title="Hover to animate handwritten name drawings"
    >
      {showingText || !activeImgSrc ? (
        <motion.span
          key="hero-name-text"
          className="folio-hero-name-text"
          initial={{ opacity: 0.55 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.09, ease: 'easeOut' }}
        >
          {text}
        </motion.span>
      ) : (
        <motion.span
          key={`hero-drawing-${activeImgSrc}`}
          className="folio-hero-name-drawing-wrap"
          initial={{ opacity: 0.45, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.08, ease: 'easeOut' }}
        >
          <img
            src={activeImgSrc}
            alt={text}
            draggable={false}
            className="folio-hero-name-inline-img"
            style={
              darkSurface
                ? { filter: 'invert(1) contrast(1.08)' }
                : undefined
            }
          />
        </motion.span>
      )}
    </span>
  );
}
