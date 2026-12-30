import { AnimatePresence, motion, useSpring } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { AchievementItem, SiteCustomizationConfig } from '../shared/customization';
import { playUiClick, playUiTick } from '../../utils/soundHaptics';

function splitStackItems(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

const DISC_STEP_DEG = 45;

export function SkillsAchievementsModal({
  skills,
  sectionRoute = '/skills',
  onClose,
}: {
  skills: SiteCustomizationConfig['skills'];
  sectionRoute?: string;
  onClose: () => void;
}) {
  const categories = [
    {
      id: 'languages',
      label: skills.categoryLabels?.languages?.trim() || 'Languages',
      items: splitStackItems(skills.languages),
    },
    {
      id: 'fullStack',
      label: skills.categoryLabels?.fullStack?.trim() || 'Full Stack',
      items: splitStackItems(skills.systemsAndWeb),
    },
    {
      id: 'coreMl',
      label: skills.categoryLabels?.coreMl?.trim() || 'Core + ML',
      items: splitStackItems(skills.aiAndData),
    },
  ];

  const achievements: AchievementItem[] =
    skills.achievements && skills.achievements.length > 0
      ? skills.achievements
      : skills.competitiveProgramming
          .split('|')
          .map((s) => s.trim())
          .filter(Boolean)
          .map((text, idx) => ({
            id: `ach-legacy-${idx}`,
            text,
            imageUrl: '',
            linkUrl: '',
            linkLabel: '',
          }));

  const [activeIdx, setActiveIdx] = useState(0);
  const activeIdxRef = useRef(0);
  const discSpring = useSpring(0, { stiffness: 320, damping: 28, mass: 0.9 });
  const scrollCooldownUntilRef = useRef(0);
  const finalNotchSettledAtRef = useRef(0);
  const wheelAccumRef = useRef(0);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const bodyScrollRef = useRef<HTMLDivElement | null>(null);

  const selectPosition = useCallback(
    (nextIdx: number) => {
      const clamped = Math.max(0, Math.min(2, nextIdx));
      if (clamped !== activeIdxRef.current) {
        playUiTick();
        // Reset top stage position whenever stepping between disc topics
        if (bodyScrollRef.current && bodyScrollRef.current.scrollTop > 0) {
          bodyScrollRef.current.scrollTop = 0;
        }
        if (clamped === 2) {
          finalNotchSettledAtRef.current = performance.now() + 140;
        }
      }
      activeIdxRef.current = clamped;
      setActiveIdx(clamped);
      discSpring.set(-clamped * DISC_STEP_DEG);
    },
    [discSpring]
  );

  useEffect(() => {
    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        selectPosition(activeIdxRef.current + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        selectPosition(activeIdxRef.current - 1);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose, selectPosition]);

  // Strictly isolate wheel events from background slides:
  // Scroll 1: 0 -> 1 (-45deg), Scroll 2: 1 -> 2 (-90deg), and then cleanly scroll down into Achievements.
  useEffect(() => {
    const rootEl = backdropRef.current;
    if (!rootEl) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const dy = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(dy) < 2) return;

      const scroller = bodyScrollRef.current;
      const scrollTop = scroller?.scrollTop ?? 0;
      const currIdx = activeIdxRef.current;
      const now = performance.now();

      if (dy > 0) {
        if (currIdx < 2) {
          if (now < scrollCooldownUntilRef.current) return;
          wheelAccumRef.current = Math.max(0, wheelAccumRef.current) + dy;
          if (wheelAccumRef.current < 26) return;
          wheelAccumRef.current = 0;
          scrollCooldownUntilRef.current = now + 210;
          selectPosition(currIdx + 1);
          return;
        }
        if (now < finalNotchSettledAtRef.current) return;
        wheelAccumRef.current = 0;
        if (scroller) {
          scroller.scrollTop = Math.min(
            Math.max(0, scroller.scrollHeight - scroller.clientHeight),
            scrollTop + dy
          );
        }
      } else {
        if (scrollTop > 4 && scroller) {
          wheelAccumRef.current = 0;
          scroller.scrollTop = Math.max(0, scrollTop + dy);
          if (scroller.scrollTop <= 4) {
            scrollCooldownUntilRef.current = now + 150;
          }
          return;
        }
        if (currIdx > 0) {
          if (now < scrollCooldownUntilRef.current) return;
          wheelAccumRef.current = Math.min(0, wheelAccumRef.current) + dy;
          if (wheelAccumRef.current > -26) return;
          wheelAccumRef.current = 0;
          scrollCooldownUntilRef.current = now + 210;
          selectPosition(currIdx - 1);
        }
      }
    };

    rootEl.addEventListener('wheel', onWheel, { passive: false });
    return () => rootEl.removeEventListener('wheel', onWheel);
  }, [selectPosition]);

  const currentCat = categories[activeIdx] ?? categories[0]!;

  return (
    <div
      ref={backdropRef}
      className="rotary-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Skills & Achievements"
      onClick={onClose}
    >
      <div
        className="rotary-modal-shell skills-ach-modal-shell"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="rotary-modal-header">
          <div className="rotary-modal-title-group">
            <h2 className="rotary-modal-heading">Skills</h2>
            <span className="mono rotary-modal-counter">
              {currentCat.label}
            </span>
          </div>

          <div className="rotary-modal-actions">
            {sectionRoute && (
              <Link to={sectionRoute} className="rotary-fullpage-link" onClick={onClose}>
                Full Page ↗
              </Link>
            )}
            <button
              type="button"
              className="modal-close-circle"
              aria-label="Close Skills & Achievements popup"
              onClick={onClose}
            >
              ×
            </button>
          </div>
        </header>

        <div ref={bodyScrollRef} className="skills-ach-scroll-body">
          {/* Top Stage: Plain Left Rotating Disc + Etched Topic Names + Right Floating Topic Pills */}
          <section className="skills-disc-stage" aria-label="Interactive Tech Stack Disc">
            <div className="skills-disc-left-anchor">
              <motion.div
                className="skills-semicircle-disc"
                style={{ rotate: discSpring }}
              >
                {categories.map((cat, idx) => {
                  const spokeAngle = idx * DISC_STEP_DEG;
                  const isSel = idx === activeIdx;
                  const distNotches = Math.abs(idx - activeIdx);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      className={`skills-disc-etched-label${isSel ? ' is-selected' : ''}`}
                      style={{
                        transform: `translateY(-50%) rotate(${spokeAngle}deg) translateX(14px)`,
                        opacity: distNotches >= 2 ? 0.18 : undefined,
                      }}
                      onClick={() => {
                        playUiClick();
                        selectPosition(idx);
                      }}
                    >
                      <span>{cat.label}</span>
                    </button>
                  );
                })}
              </motion.div>
            </div>

            <div className="skills-floating-panel">
              <div className="skills-mobile-tabs" role="tablist" aria-label="Skill categories">
                {categories.map((cat, idx) => (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={idx === activeIdx}
                    className={`skills-step-pip${idx === activeIdx ? ' is-active' : ''}`}
                    onClick={() => {
                      playUiClick();
                      selectPosition(idx);
                    }}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={currentCat.id}
                  className="skills-floating-pills-wrap"
                  initial={{ opacity: 0, x: 16, scale: 0.97 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: -12, scale: 0.97 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                >
                  {currentCat.items.map((tech, idx) => (
                    <motion.span
                      key={`${currentCat.id}-${tech}`}
                      className="skills-floating-pill"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{
                        opacity: 1,
                        y: [0, idx % 2 === 0 ? -4 : 3.5, 0],
                      }}
                      transition={{
                        opacity: { duration: 0.2, delay: idx * 0.02 },
                        y: {
                          duration: 3.2 + (idx % 4) * 0.4,
                          repeat: Infinity,
                          ease: 'easeInOut',
                          delay: idx * 0.14,
                        },
                      }}
                      whileHover={{ scale: 1.06, y: -3 }}
                    >
                      {tech}
                    </motion.span>
                  ))}
                </motion.div>
              </AnimatePresence>
            </div>
          </section>

          {/* Bottom Achievements Section */}
          <section className="skills-achievements-section" aria-label="Achievements">
            <h3 className="skills-achievements-heading">Achievements</h3>
            <div className="skills-achievements-list">
              {achievements.map((ach) => {
                const hasImg = Boolean(ach.imageUrl?.trim());
                const hasLink = Boolean(ach.linkUrl?.trim());
                return (
                  <article
                    key={ach.id}
                    className={`skills-achievement-card${hasImg ? ' has-media' : ''}`}
                  >
                    <div className="skills-achievement-text-col">
                      <p className="skills-achievement-text">{ach.text}</p>
                      {hasLink && (
                        <a
                          href={ach.linkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="skills-achievement-link"
                        >
                          {ach.linkLabel?.trim() || 'View proof / details'} ↗
                        </a>
                      )}
                    </div>
                    {hasImg && (
                      <div className="skills-achievement-media-col">
                        <img
                          src={ach.imageUrl}
                          alt={ach.text.slice(0, 64)}
                          draggable={false}
                          className="skills-achievement-img"
                        />
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
