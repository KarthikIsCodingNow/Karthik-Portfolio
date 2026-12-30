import { AnimatePresence, motion, useSpring } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { AchievementItem, SiteCustomizationConfig } from '../shared/customization';
import { playUiClick, playUiTick } from '../../utils/soundHaptics';

function splitStackItems(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

const DISC_STEP_DEG = 40;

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
      indexLabel: '01',
      label: skills.categoryLabels?.languages?.trim() || 'Languages',
      items: splitStackItems(skills.languages),
    },
    {
      id: 'fullStack',
      indexLabel: '02',
      label: skills.categoryLabels?.fullStack?.trim() || 'Full Stack',
      items: splitStackItems(skills.systemsAndWeb),
    },
    {
      id: 'coreMl',
      indexLabel: '03',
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
  const discSpring = useSpring(0, { stiffness: 320, damping: 28, mass: 0.9 });
  const scrollCooldownRef = useRef(0);
  const bodyScrollRef = useRef<HTMLDivElement | null>(null);
  const discStageRef = useRef<HTMLDivElement | null>(null);

  const selectPosition = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(2, nextIdx));
    if (clamped !== activeIdx) {
      playUiTick();
    }
    setActiveIdx(clamped);
    // Counter-clockwise rotation brings lower spokes (index 1, 2) up into the 3-o'clock notch!
    discSpring.set(-clamped * DISC_STEP_DEG);
  };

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
        onClose();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        e.preventDefault();
        selectPosition(activeIdx + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault();
        selectPosition(activeIdx - 1);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [activeIdx, onClose]);

  // Detented counter-clockwise disc wheel inside top showcase stage:
  // Scrolling down steps 0 -> 1 -> 2, and once at Core + ML (2) hands off cleanly to Achievements scroll below.
  useEffect(() => {
    const stageEl = discStageRef.current;
    if (!stageEl) return;

    const onWheel = (e: WheelEvent) => {
      const scroller = bodyScrollRef.current;
      const scrollTop = scroller?.scrollTop ?? 0;
      const dy = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(dy) < 4) return;

      const atTopStage = scrollTop <= 18;
      if (!atTopStage) return;

      const scrollingDown = dy > 0;
      const scrollingUp = dy < 0;

      if ((scrollingDown && activeIdx < 2) || (scrollingUp && activeIdx > 0)) {
        e.preventDefault();
        e.stopPropagation();
        const now = performance.now();
        if (now - scrollCooldownRef.current < 240) return;
        scrollCooldownRef.current = now;
        selectPosition(activeIdx + (scrollingDown ? 1 : -1));
      }
    };

    stageEl.addEventListener('wheel', onWheel, { passive: false });
    return () => stageEl.removeEventListener('wheel', onWheel);
  }, [activeIdx]);

  const currentCat = categories[activeIdx] ?? categories[0]!;

  return (
    <div
      className="rotary-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Skills & Achievements"
      onClick={onClose}
    >
      <div
        className="rotary-modal-shell skills-ach-modal-shell"
        onClick={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
      >
        <header className="rotary-modal-header">
          <div className="rotary-modal-title-group">
            <h2 className="rotary-modal-heading">Skills &amp; Achievements</h2>
            <span className="mono rotary-modal-counter">
              ({activeIdx + 1}/3 · {currentCat.label})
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
          {/* Interactive Left Semi-Circular Rotating Disc + Floating Tech Pills */}
          <section ref={discStageRef} className="skills-disc-stage" aria-label="Interactive Tech Stack Disc">
            <div className="skills-disc-left-anchor">
              <motion.div
                className="skills-semicircle-disc"
                style={{ rotate: discSpring }}
              >
                <div className="skills-disc-hub" aria-hidden="true">
                  <span className="mono skills-disc-hub-idx">{currentCat.indexLabel}</span>
                </div>
                {categories.map((cat, idx) => {
                  const spokeAngle = idx * DISC_STEP_DEG;
                  const isSel = idx === activeIdx;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      className={`skills-disc-node${isSel ? ' is-selected' : ''}`}
                      style={{
                        transform: `rotate(${spokeAngle}deg) translateX(122px) rotate(${-spokeAngle}deg)`,
                      }}
                      onClick={() => {
                        playUiClick();
                        selectPosition(idx);
                      }}
                    >
                      <span className="mono skills-disc-node-num">{cat.indexLabel}</span>
                      <span className="skills-disc-node-text">{cat.label}</span>
                    </button>
                  );
                })}
              </motion.div>

              {/* Fixed horizontal pointer notch on the right edge of the semi-circle */}
              <div className="skills-disc-pointer" aria-hidden="true" />
            </div>

            <div className="skills-floating-panel">
              <div className="skills-floating-header">
                <div className="skills-step-pips">
                  {categories.map((cat, idx) => (
                    <button
                      key={cat.id}
                      type="button"
                      className={`skills-step-pip${idx === activeIdx ? ' is-active' : ''}`}
                      onClick={() => {
                        playUiClick();
                        selectPosition(idx);
                      }}
                    >
                      <span className="mono">{cat.indexLabel}</span>
                      <span>{cat.label}</span>
                    </button>
                  ))}
                </div>
                <span className="mono skills-scroll-cue">
                  Scroll or pick notch ↻
                </span>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={currentCat.id}
                  className="skills-floating-pills-wrap"
                  initial={{ opacity: 0, x: 20, scale: 0.96 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: -16, scale: 0.96 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                >
                  {currentCat.items.map((tech, idx) => (
                    <motion.span
                      key={`${currentCat.id}-${tech}`}
                      className="skills-floating-pill"
                      initial={{ opacity: 0, y: 12 }}
                      animate={{
                        opacity: 1,
                        y: [0, idx % 2 === 0 ? -5 : 4, 0],
                      }}
                      transition={{
                        opacity: { duration: 0.22, delay: idx * 0.025 },
                        y: {
                          duration: 3.1 + (idx % 4) * 0.45,
                          repeat: Infinity,
                          ease: 'easeInOut',
                          delay: idx * 0.14,
                        },
                      }}
                      whileHover={{ scale: 1.07, y: -4 }}
                    >
                      {tech}
                    </motion.span>
                  ))}
                </motion.div>
              </AnimatePresence>
            </div>
          </section>

          {/* Achievements Section peeking cleanly at the bottom edge of initial fold */}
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
