import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { DEFAULT_HERO_NAME_DRAWINGS } from '../v2/shared/customization';

/**
 * Inline hero headline Line 0 replacement ("Karthikeya Ganugula"):
 * Cycles rapidly through [drawing1, drawing2, drawing3, ..., actualText] x 3 loops
 * when entering the bio slide, lands & rests on the actual headline text, and replays
 * across the drawings whenever hovered/focused.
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

  // Frame sequence for 1 loop: [drawing0, drawing1, ..., text]
  const loopLength = validDrawings.length + 1;
  // 3 rapid iterations ending on `text`: last frame index = 3 * loopLength - 1
  const totalAutoFrames = 3 * loopLength;

  const [stepIdx, setStepIdx] = useState<number>(() =>
    immediate ? -1 : 0
  );
  const [hovered, setHovered] = useState(false);

  // Auto-play 3 fast cycles on initial hero entrance, then lock on actual headline text (-1)
  useEffect(() => {
    if (!active || immediate) {
      setStepIdx(-1);
      return;
    }

    let frame = 0;
    setStepIdx(0);
    const interval = window.setInterval(() => {
      frame += 1;
      if (frame >= totalAutoFrames - 1) {
        window.clearInterval(interval);
        setStepIdx(-1); // Rest on actual headline text ("Karthikeya Ganugula")
      } else {
        setStepIdx(frame);
      }
    }, 185);

    return () => window.clearInterval(interval);
  }, [active, immediate, totalAutoFrames]);

  // Continuous cycling across drawings while hovered; lands back on actual text on blur/leave
  useEffect(() => {
    if (!hovered) {
      return;
    }
    let hFrame = 0;
    setStepIdx(0);
    const interval = window.setInterval(() => {
      hFrame += 1;
      setStepIdx(hFrame % loopLength);
    }, 240);
    return () => {
      window.clearInterval(interval);
      setStepIdx(-1);
    };
  }, [hovered, loopLength]);

  const showingText = stepIdx < 0 || stepIdx % loopLength === validDrawings.length;
  const activeImgSrc = showingText
    ? null
    : validDrawings[stepIdx % loopLength] ?? validDrawings[0];

  return (
    <span
      className="folio-hero-name-inline"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      tabIndex={0}
      aria-label={text}
      title="Hover to animate handwritten name drawings"
    >
      <AnimatePresence mode="wait" initial={false}>
        {showingText || !activeImgSrc ? (
          <motion.span
            key="hero-name-text"
            className="folio-hero-name-text"
            initial={{ opacity: 0.25, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0.15, y: -6 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
          >
            {text}
          </motion.span>
        ) : (
          <motion.span
            key={`hero-drawing-${activeImgSrc}`}
            className="folio-hero-name-drawing-wrap"
            initial={{ opacity: 0.3, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0.15, scale: 0.97 }}
            transition={{ duration: 0.12, ease: 'easeOut' }}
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
      </AnimatePresence>
    </span>
  );
}
