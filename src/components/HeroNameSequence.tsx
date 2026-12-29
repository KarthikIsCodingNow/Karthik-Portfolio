import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';

const NAME_ITERATIONS = [
  { src: '/doodles/name-neat.png', alt: 'Karthikeya Ganugula (handwritten 1)' },
  { src: '/doodles/name-bold.png', alt: 'Karthikeya Ganugula (handwritten 2)' },
  { src: '/doodles/signature.png', alt: 'Karthikeya Signature' },
] as const;

/**
 * Top-left hero name animation: reveals the three processed handwritten
 * name variations sequentially on initial hero arrival, notifies parent so the
 * bio lines appear right afterward, and cycles cleanly through all three on hover.
 */
export function HeroNameSequence({
  active,
  immediate = false,
  darkSurface = false,
  onSequenceComplete,
}: {
  active: boolean;
  immediate?: boolean;
  darkSurface?: boolean;
  onSequenceComplete?: () => void;
}) {
  const [phaseIdx, setPhaseIdx] = useState<number>(immediate ? 2 : 0);
  const [sequenceFinished, setSequenceFinished] = useState<boolean>(immediate);
  const [hovered, setHovered] = useState(false);

  // Initial 3-step sequential play once hero enters viewport
  useEffect(() => {
    if (!active) return;
    if (immediate) {
      setPhaseIdx(2);
      setSequenceFinished(true);
      onSequenceComplete?.();
      return;
    }

    setPhaseIdx(0);
    setSequenceFinished(false);

    const t1 = window.setTimeout(() => setPhaseIdx(1), 540);
    const t2 = window.setTimeout(() => setPhaseIdx(2), 1080);
    const t3 = window.setTimeout(() => {
      setSequenceFinished(true);
      onSequenceComplete?.();
    }, 1520);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [active, immediate]);

  // Continuous cycling across the 3 writings while hovered (just like the animated GK logo)
  useEffect(() => {
    if (!hovered) {
      if (sequenceFinished) setPhaseIdx(2);
      return;
    }
    const id = window.setInterval(() => {
      setPhaseIdx((prev) => (prev + 1) % NAME_ITERATIONS.length);
    }, 520);
    return () => window.clearInterval(id);
  }, [hovered, sequenceFinished]);

  const current = NAME_ITERATIONS[phaseIdx] ?? NAME_ITERATIONS[2];

  return (
    <div
      className="folio-hero-name-sequence"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      tabIndex={0}
      role="img"
      aria-label="Karthikeya Ganugula"
      title="Hover to replay handwritten name iterations"
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={current.src}
          className="folio-hero-name-frame"
          initial={{ opacity: 0, clipPath: 'inset(0 100% 0 0)', scale: 0.96 }}
          animate={{ opacity: 1, clipPath: 'inset(0 0% 0 0)', scale: hovered ? 1.04 : 1 }}
          exit={{ opacity: 0, y: -4, scale: 0.97 }}
          transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
        >
          <img
            src={current.src}
            alt={current.alt}
            draggable={false}
            className="folio-hero-name-img"
            style={
              darkSurface
                ? { filter: 'invert(1) contrast(1.08) drop-shadow(0 2px 8px rgba(0,0,0,0.4))' }
                : undefined
            }
          />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
