import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  FileText,
  Mail,
  Phone,
  X,
} from 'lucide-react';
import { PublicPortfolioData } from '../types/portfolio';
import { RotatingScrollIndicator } from './RotatingScrollIndicator';
import {
  FloatingProfileDock,
  GeniePhase,
  HeroPortraitStage,
} from './HeroPortraitGenie';
import {
  GitHubIcon,
  InstagramIcon,
  LeetCodeIcon,
  LinkedInIcon,
} from './SocialBrandIcons';

interface PortfolioSectionsProps {
  data: PublicPortfolioData;
  onNavigate: (path: string) => void;
  disableScrollGenie?: boolean;
}

type SectionKey = 'projects' | 'certifications' | 'skills' | 'contact';

const SECTION_KEYS: SectionKey[] = [
  'projects',
  'certifications',
  'skills',
  'contact',
];

function isSafeHttpUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isSafeMediaOrHttpUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/media/')) return true;
  return isSafeHttpUrl(url);
}

function splitTags(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function splitMarqueeTokens(raw: string): string[] {
  const parts = raw
    .split('•')
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [raw.trim()].filter(Boolean);
}

function renderKineticLines(
  line1: string,
  line2: string | undefined,
  animateReveal: boolean
): React.ReactNode {
  const lines = [line1, line2].filter((l): l is string => Boolean(l && l.trim()));
  let wordCounter = 0;

  return lines.map((line, lineIdx) => {
    const words = line.trim().split(/\s+/);
    return (
      <React.Fragment key={`line-${lineIdx}`}>
        {lineIdx > 0 && <br />}
        {words.map((word, wIdx) => {
          const idx = wordCounter++;
          return (
            <React.Fragment key={`w-${lineIdx}-${wIdx}`}>
              {wIdx > 0 && ' '}
              <span className="vm-hero-word-mask">
                <span
                  className={`vm-hero-word ${animateReveal ? 'is-kinetic' : ''}`}
                  style={{ '--word-idx': idx } as React.CSSProperties}
                >
                  {word}
                </span>
              </span>
            </React.Fragment>
          );
        })}
      </React.Fragment>
    );
  });
}

/**
 * Adapts macOS Dock cosine-wave magnification for vertical Projects & Certifications lists:
 * items start compact/tiny (scale 0.86), track pointer or reading scroll position at 60fps
 * along a bell-shaped cosine curve, and spring smoothly back when left.
 */
function useDockMagnification(
  listRef: React.RefObject<HTMLDivElement | null>,
  isOpen: boolean
) {
  useEffect(() => {
    const container = listRef.current;
    if (!container || typeof window === 'undefined') return;

    const reducedMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches;
    const items = Array.from(
      container.querySelectorAll<HTMLElement>('.vm-service-card, .vm-benchmark-row')
    );

    const applyRest = (smooth: boolean) => {
      for (const item of items) {
        item.style.transition = smooth
          ? 'transform 0.2s cubic-bezier(0.25, 1, 0.5, 1), opacity 0.22s ease, filter 0.22s ease'
          : 'none';
        item.style.transform = '';
        item.style.opacity = '';
        item.style.filter = '';
        item.classList.remove('is-dock-focused');
      }
    };

    if (!isOpen || reducedMotion || coarsePointer) {
      applyRest(false);
      return;
    }

    const baseScale = 0.85;
    const maxScale = 1.05;
    let pointerInside = false;
    let lastClientY = window.innerHeight * 0.45;
    let rafId = 0;

    const updateWave = (focusY: number, instant: boolean) => {
      const computed = items.map((item) => {
        const rect = item.getBoundingClientRect();
        if (rect.height <= 0) {
          return { item, valid: false, bell: 0, insideCard: false, focused: false };
        }
        const centerY = rect.top + rect.height / 2;
        const rawDist = Math.abs(focusY - centerY);
        const insideCard = focusY >= rect.top && focusY <= rect.bottom;
        const effectiveDist = insideCard ? rawDist * 0.28 : rawDist;
        const effectRange = Math.max(225, rect.height * 0.92);
        const bell =
          effectiveDist < effectRange
            ? Math.cos(((effectiveDist / effectRange) * Math.PI) / 2)
            : 0;
        const focused = insideCard || bell > 0.68;
        return { item, valid: true, bell, insideCard, focused };
      });

      const hasFocused = computed.some((entry) => entry.valid && entry.focused);
      if (!pointerInside && !hasFocused) {
        applyRest(true);
        return;
      }

      for (const entry of computed) {
        const { item, valid, bell, focused } = entry;
        if (!valid) continue;
        item.style.transition = instant
          ? 'none'
          : 'transform 0.2s cubic-bezier(0.25, 1, 0.5, 1), opacity 0.22s ease, filter 0.22s ease';

        const scale = baseScale + (maxScale - baseScale) * bell;
        item.style.transform = `scale(${scale.toFixed(4)})`;

        if (focused) {
          item.style.opacity = '1';
          item.style.filter = 'blur(0px)';
          item.classList.add('is-dock-focused');
        } else {
          const blurPx = hasFocused ? Math.max(1.2, (1 - bell * 0.55) * 2.4) : 0;
          item.style.opacity = String((0.58 + 0.28 * bell).toFixed(3));
          item.style.filter = blurPx > 0 ? `blur(${blurPx.toFixed(2)}px)` : 'blur(0px)';
          item.classList.remove('is-dock-focused');
        }
      }
    };

    // Start items compact when accordion expands; gently reveal any centered item in reading focus
    applyRest(false);

    const onMouseMove = (e: MouseEvent) => {
      pointerInside = true;
      lastClientY = e.clientY;
      updateWave(lastClientY, true);
    };

    const onMouseLeave = () => {
      pointerInside = false;
      applyRest(true);
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const focusY = pointerInside ? lastClientY : window.innerHeight * 0.44;
        const cRect = container.getBoundingClientRect();
        if (cRect.bottom > 60 && cRect.top < window.innerHeight - 60) {
          updateWave(focusY, pointerInside);
        } else if (!pointerInside) {
          applyRest(true);
        }
      });
    };

    container.addEventListener('mousemove', onMouseMove);
    container.addEventListener('mouseleave', onMouseLeave);
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      container.removeEventListener('mousemove', onMouseMove);
      container.removeEventListener('mouseleave', onMouseLeave);
      window.removeEventListener('scroll', onScroll);
    };
  }, [listRef, isOpen]);
}

export const PortfolioSections: React.FC<PortfolioSectionsProps> = ({
  data,
  onNavigate,
  disableScrollGenie = false,
}) => {
  const [expandedProjectImage, setExpandedProjectImage] = useState<{
    src: string;
    title: string;
    meta: string;
    repoUrl?: string;
  } | null>(null);
  const [policyOpen, setPolicyOpen] = useState(false);

  const [geniePhase, setGeniePhase] = useState<GeniePhase>(() =>
    typeof window !== 'undefined' && window.scrollY > 40 ? 'docked' : 'hero'
  );
  const [animateInitialTitle] = useState<boolean>(
    () => typeof window !== 'undefined' && window.scrollY <= 40
  );

  // Accordion section states — stacked side headings open smoothly via intent dwell or manual arrow
  const [openSections, setOpenSections] = useState<Record<SectionKey, boolean>>({
    projects: false,
    certifications: false,
    skills: false,
    contact: false,
  });

  // Deterministic Contact flight sequence state (fly down from right pill -> bob -> lineup)
  const [contactVisible, setContactVisible] = useState(false);
  const [pillOrigins, setPillOrigins] = useState<
    Record<string, { x: number; y: number }>
  >({});

  const dockTargetRef = useRef<HTMLDivElement | null>(null);
  const heroTitleRef = useRef<HTMLHeadingElement | null>(null);
  const projectsListRef = useRef<HTMLDivElement | null>(null);
  const certsListRef = useRef<HTMLDivElement | null>(null);
  const skillsListRef = useRef<HTMLDivElement | null>(null);
  const contactChannelsRef = useRef<HTMLDivElement | null>(null);
  const pointerYRef = useRef<number | null>(null);
  const dwellTimerRef = useRef<number>(0);
  const manualClosedRef = useRef<Partial<Record<SectionKey, number>>>({});

  useDockMagnification(projectsListRef, openSections.projects);
  useDockMagnification(certsListRef, openSections.certifications);
  useDockMagnification(skillsListRef, openSections.skills);

  const { profile, cgpaHistory, certificates, projects, customization } = data;
  const hasHeroBanner = isSafeMediaOrHttpUrl(customization.heroBannerUrl);
  const heroRevealLabel =
    customization.heroRevealText?.trim() ||
    'CS MAJOR · AI & COMPUTER VISION SYSTEMS';

  // Listen to explicit nav pill section opens (#projects, #certifications, #skills, #contact)
  useEffect(() => {
    const onNavOpen = (evt: Event) => {
      const detail = (evt as CustomEvent<{ sectionId?: SectionKey }>).detail;
      const target = detail?.sectionId;
      if (!target || !SECTION_KEYS.includes(target)) return;
      setOpenSections((prev) => ({ ...prev, [target]: true }));
      delete manualClosedRef.current[target];
    };
    window.addEventListener('vm-open-section', onNavOpen);
    return () => window.removeEventListener('vm-open-section', onNavOpen);
  }, []);

  // Modal Escape key cleanup
  useEffect(() => {
    if (!expandedProjectImage && !policyOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExpandedProjectImage(null);
        setPolicyOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [expandedProjectImage, policyOpen]);

  // Helper to manually toggle section accordion
  const toggleSection = useCallback((key: SectionKey) => {
    setOpenSections((prev) => {
      const nextVal = !prev[key];
      if (!nextVal) {
        manualClosedRef.current[key] = performance.now();
      } else {
        delete manualClosedRef.current[key];
      }
      return { ...prev, [key]: nextVal };
    });
  }, []);

  // Intent-based dwell detector + Contact bobbing/lineup transition detector
  useEffect(() => {
    const evaluateIntent = () => {
      const scrollY = window.scrollY;
      const viewH = window.innerHeight;
      if (scrollY < 160) return;

      const gazeY =
        pointerYRef.current !== null &&
        pointerYRef.current > 60 &&
        pointerYRef.current < viewH - 40
          ? pointerYRef.current
          : viewH * 0.42;

      let bestKey: SectionKey | null = null;
      let bestScore = Infinity;

      for (const key of SECTION_KEYS) {
        const el = document.getElementById(key);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.bottom < 40 || rect.top > viewH - 20) continue;

        const headerCenter = rect.top + Math.min(rect.height * 0.35, 110);
        const pointerInside = gazeY >= rect.top - 16 && gazeY <= rect.bottom + 16;
        const dist = pointerInside
          ? Math.abs(gazeY - headerCenter) * 0.55
          : Math.abs(viewH * 0.42 - headerCenter) + 120;

        if (dist < bestScore) {
          bestScore = dist;
          bestKey = key;
        }
      }

      if (bestKey) {
        const dismissedAt = manualClosedRef.current[bestKey];
        if (dismissedAt && performance.now() - dismissedAt < 5000) {
          return;
        }
        setOpenSections((prev) =>
          prev[bestKey!] ? prev : { ...prev, [bestKey!]: true }
        );
      }
    };

    const syncContactPhase = () => {
      const contactEl = document.getElementById('contact');
      if (!contactEl) return;
      const rect = contactEl.getBoundingClientRect();
      const viewH = window.innerHeight;
      const entered = rect.top < viewH * 0.86 && rect.bottom > 80;
      const farAbove = rect.top > viewH * 1.15;
      if (entered) {
        setContactVisible(true);
      } else if (farAbove) {
        setContactVisible(false);
      }
    };

    const scheduleDwell = (delayMs = 460) => {
      window.clearTimeout(dwellTimerRef.current);
      dwellTimerRef.current = window.setTimeout(() => {
        evaluateIntent();
      }, delayMs);
    };

    const onScroll = () => {
      syncContactPhase();
      scheduleDwell(480);
    };

    const onPointerMove = (e: PointerEvent) => {
      pointerYRef.current = e.clientY;
      scheduleDwell(360);
    };

    syncContactPhase();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    return () => {
      window.clearTimeout(dwellTimerRef.current);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, []);

  const handleHeroWheelButtonClick = () => {
    setOpenSections((prev) => ({ ...prev, projects: true }));
    window.requestAnimationFrame(() => {
      const el = document.getElementById('projects');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  };

  const formattedCgpa =
    profile.current_cgpa !== null && profile.current_cgpa !== undefined
      ? `${profile.current_cgpa.toFixed(2)} / ${profile.cgpa_scale}`
      : 'IN PROGRESS (2024–2028)';

  const heroKickerText =
    customization.heroKicker.trim() ||
    `${profile.full_name} · ${profile.degree} · ${profile.institution}`;

  const footerText =
    customization.footerNote.trim() ||
    `© 2026 ${profile.full_name.toUpperCase()} · ${profile.location.toUpperCase()} · ${customization.contactPhone} · ${customization.contactEmail.toUpperCase()}`;

  const row1Tokens = splitMarqueeTokens(customization.marqueeRow1);
  const row2Tokens = splitMarqueeTokens(customization.marqueeRow2);
  const sanitizedTel = customization.contactPhone.replace(/[^+\d]/g, '');
  const mailHref = `mailto:${encodeURIComponent(
    customization.contactEmail
  )}?subject=${encodeURIComponent(`Connecting with ${profile.full_name}`)}`;

  const contactChannels: Array<{
    id: string;
    label: string;
    href: string;
    external?: boolean;
    slotClass: string;
    icon: React.ReactNode;
  }> = [
    ...(isSafeHttpUrl(customization.linkedinUrl)
      ? [
          {
            id: 'linkedin',
            label: 'LINKEDIN',
            href: customization.linkedinUrl,
            external: true,
            slotClass: 'vm-contact-slot-1',
            icon: <LinkedInIcon size={20} />,
          },
        ]
      : []),
    ...(isSafeHttpUrl(customization.leetcodeUrl)
      ? [
          {
            id: 'leetcode',
            label: 'LEETCODE',
            href: customization.leetcodeUrl,
            external: true,
            slotClass: 'vm-contact-slot-2',
            icon: <LeetCodeIcon size={20} />,
          },
        ]
      : []),
    ...(isSafeHttpUrl(customization.githubUrl)
      ? [
          {
            id: 'github',
            label: 'GITHUB',
            href: customization.githubUrl,
            external: true,
            slotClass: 'vm-contact-slot-3',
            icon: <GitHubIcon size={20} />,
          },
        ]
      : []),
    ...(isSafeHttpUrl(customization.instagramUrl)
      ? [
          {
            id: 'instagram',
            label: 'INSTAGRAM',
            href: customization.instagramUrl,
            external: true,
            slotClass: 'vm-contact-slot-4',
            icon: <InstagramIcon size={20} />,
          },
        ]
      : []),
    {
      id: 'email',
      label: 'EMAIL',
      href: mailHref,
      slotClass: 'vm-contact-slot-5',
      icon: <Mail size={20} />,
    },
    {
      id: 'call',
      label: 'CALL',
      href: `tel:${sanitizedTel}`,
      slotClass: 'vm-contact-slot-6',
      icon: <Phone size={20} />,
    },
  ];

  const hideRailForContact = contactVisible && openSections.contact;

  // Measure live right-pill button coordinates ONCE on entry into Contact for 1-to-1 physical handoff
  useEffect(() => {
    if (!hideRailForContact) {
      return;
    }
    const chEl = contactChannelsRef.current;
    const railEl = document.getElementById('vm-hero-rail');
    if (!chEl || !railEl) return;

    const chRect = chEl.getBoundingClientRect();
    const chCenterX = chRect.left + chRect.width / 2;
    const chCenterY = chRect.top + chRect.height / 2;
    const nextOrigins: Record<string, { x: number; y: number }> = {};

    const buttons = railEl.querySelectorAll<HTMLElement>('[data-rail-channel]');
    buttons.forEach((btn) => {
      const id = btn.getAttribute('data-rail-channel');
      if (!id) return;
      const bRect = btn.getBoundingClientRect();
      nextOrigins[id] = {
        x: Math.round(bRect.left + bRect.width / 2 - chCenterX),
        y: Math.round(bRect.top + bRect.height / 2 - chCenterY),
      };
    });

    if (Object.keys(nextOrigins).length > 0) {
      setPillOrigins(nextOrigins);
    }
  }, [hideRailForContact]);

  return (
    <main className="vm-public-main">
      {/* FLOATING TOP-RIGHT PROFILE CIRCLE + PILL SOCIAL DOCK */}
      <FloatingProfileDock
        customization={customization}
        fullName={profile.full_name}
        contactPhone={customization.contactPhone}
        showPortraitInCircle={geniePhase === 'docked'}
        railExpanded={geniePhase === 'docked'}
        hideRailForContact={hideRailForContact}
        publicResume={data.publicResume}
        onNavigate={onNavigate}
        dockTargetRef={dockTargetRef}
      />

      {/* 1. TYPOGRAPHIC HERO SECTION */}
      <section className="vm-hero" aria-label="Introduction">
        {hasHeroBanner && (
          <div className="vm-hero-banner-wrap" aria-hidden="true">
            <img
              src={customization.heroBannerUrl}
              alt=""
              className="vm-hero-banner-img"
            />
            <div className="vm-hero-banner-scrim" />
          </div>
        )}

        <div className="vm-container vm-hero-inner">
          <div className="vm-hero-stage">
            <div
              className={`vm-hero-center ${
                geniePhase === 'hero' ? '' : 'is-genie-hidden'
              }`}
            >
              <span className="vm-hero-kicker">{heroKickerText}</span>
              <div className="vm-hero-title-wrap">
                <div
                  className={`vm-hero-title vm-hero-title-glow ${
                    animateInitialTitle ? 'is-kinetic-glow' : ''
                  }`}
                  aria-hidden="true"
                >
                  {customization.heroTitleLine1}
                  {customization.heroTitleLine2 ? (
                    <>
                      <br />
                      {customization.heroTitleLine2}
                    </>
                  ) : null}
                </div>
                <h1 ref={heroTitleRef} className="vm-hero-title">
                  {renderKineticLines(
                    customization.heroTitleLine1,
                    customization.heroTitleLine2,
                    animateInitialTitle
                  )}
                </h1>
              </div>
            </div>

            <div
              className={`vm-hero-scroll-reveal ${
                geniePhase === 'docked' ? 'is-visible' : ''
              }`}
              aria-hidden={geniePhase !== 'docked'}
            >
              <span className="vm-hero-reveal-kicker">FOCUS &amp; MAJOR</span>
              <p className="vm-hero-reveal-text">{heroRevealLabel}</p>
            </div>

            <HeroPortraitStage
              customization={customization}
              fullName={profile.full_name}
              dockTargetRef={dockTargetRef}
              titleRef={heroTitleRef}
              phase={geniePhase}
              onPhaseChange={setGeniePhase}
              disableScrollGenie={disableScrollGenie}
            />
          </div>

          <div className="vm-hero-meta-row">
            <div className="vm-meta-col-left">
              <p className="vm-meta-heading">
                {customization.heroLocationLabel}
              </p>
              <p className="vm-meta-sub">
                CGPA: {formattedCgpa} · XII: {profile.inter_score || '94.90%'} · X: {profile.school_score || '95.83%'}
              </p>
            </div>

            <button
              type="button"
              className="vm-scroll-indicator-btn"
              aria-label="Advance hero stage or scroll to Projects"
              onClick={handleHeroWheelButtonClick}
            >
              <RotatingScrollIndicator ringText={customization.scrollRingText} />
            </button>

            <div className="vm-meta-col-right">
              <p className="vm-meta-heading">{profile.availability_status}</p>
              <p className="vm-meta-sub">{customization.heroRightSub}</p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. SKEWED MULTI-COLOR MARQUEE SECTION */}
      <section id="marquee" className="vm-marquee-band" aria-label="Capabilities marquee">
        <div className="vm-marquee-track vm-marquee-forward">
          {[0, 1].map((dup) => (
            <div
              key={`r1-${dup}`}
              className="vm-marquee-segment"
              aria-hidden={dup === 1}
            >
              {row1Tokens.map((tok, i) => (
                <React.Fragment key={`r1-${dup}-${i}`}>
                  <span
                    className={`vm-marquee-token vm-marquee-text-primary vm-marquee-tone-${i % 4}`}
                  >
                    {tok}
                  </span>
                  <span className="vm-marquee-sep" aria-hidden="true">
                    •
                  </span>
                </React.Fragment>
              ))}
            </div>
          ))}
        </div>

        <div className="vm-marquee-track vm-marquee-reverse">
          {[0, 1].map((dup) => (
            <div
              key={`r2-${dup}`}
              className="vm-marquee-segment"
              aria-hidden={dup === 1}
            >
              {row2Tokens.map((tok, i) => (
                <React.Fragment key={`r2-${dup}-${i}`}>
                  <span
                    className={`vm-marquee-token vm-marquee-text-muted vm-marquee-tone-${(i + 2) % 4}`}
                  >
                    {tok}
                  </span>
                  <span className="vm-marquee-sep" aria-hidden="true">
                    •
                  </span>
                </React.Fragment>
              ))}
            </div>
          ))}
        </div>
      </section>

      {/* 3. DROPDOWN SECTION: EXPERIENCE & PROJECTS */}
      <section
        id="projects"
        className="vm-section-alabaster vm-dropdown-section"
        aria-labelledby="projects-heading"
      >
        <div className="vm-container">
          <button
            type="button"
            className="vm-accordion-header"
            aria-expanded={openSections.projects}
            onClick={() => toggleSection('projects')}
          >
            <div className="vm-accordion-title-group">
              <span className="vm-section-kicker">
                {customization.systemsKicker}
              </span>
              <h2 id="projects-heading" className="vm-section-title">
                {customization.systemsHeading}
              </h2>
            </div>
            <div className="vm-accordion-right">
              <p className="vm-section-sub vm-accordion-sub">{profile.objective}</p>
              <span
                className={`vm-accordion-arrow ${
                  openSections.projects ? 'is-open' : ''
                }`}
                aria-hidden="true"
              >
                <ChevronDown size={22} />
              </span>
            </div>
          </button>

          <div
            className={`vm-accordion-collapse ${
              openSections.projects ? 'is-open' : ''
            }`}
          >
            <div className="vm-accordion-inner">
              <div
                ref={projectsListRef}
                className="vm-card-list-light vm-dock-card-list"
              >
                {/* Featured Internship Card */}
                <article className="vm-service-card">
                  <div className="vm-card-index">
                    {customization.internshipIndex}
                  </div>
                  <div>
                    <h3 className="vm-card-title vm-card-title-7vw">
                      {customization.internshipTitle}
                    </h3>
                    <p className="vm-card-meta-line">
                      {customization.internshipMeta}
                    </p>
                    <p className="vm-card-body">
                      {customization.internshipSummary}
                    </p>
                    <div className="vm-tag-row">
                      {splitTags(customization.internshipTags).map((tag) => (
                        <span key={tag} className="vm-pill-tag">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="vm-card-arrow" aria-hidden="true">
                    <ArrowRight size={36} />
                  </div>
                </article>

                {projects.map((project, idx) => {
                  const projectImgSrc = project.image_name
                    ? `/media/projects/${encodeURIComponent(project.image_name)}`
                    : '';
                  const hasRepo = isSafeHttpUrl(project.repo_url);

                  return (
                    <article
                      key={project.id}
                      className={`vm-service-card vm-service-card-with-media ${
                        hasRepo ? 'vm-card-clickable' : ''
                      }`}
                      role={hasRepo ? 'link' : undefined}
                      tabIndex={hasRepo ? 0 : undefined}
                      title={hasRepo ? `Open ${project.title} repository` : undefined}
                      onClick={
                        hasRepo
                          ? () => {
                              window.open(
                                project.repo_url,
                                '_blank',
                                'noopener,noreferrer'
                              );
                            }
                          : undefined
                      }
                      onKeyDown={
                        hasRepo
                          ? (e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                window.open(
                                  project.repo_url,
                                  '_blank',
                                  'noopener,noreferrer'
                                );
                              }
                            }
                          : undefined
                      }
                    >
                      <div className="vm-card-index">
                        {String(idx + 1).padStart(2, '0')}
                      </div>
                      <div>
                        <h3 className="vm-card-title">{project.title}</h3>
                        <p className="vm-card-meta-line">
                          {project.category} · {project.metric} · {project.period}
                        </p>
                        <p className="vm-card-body">{project.summary}</p>
                        <div className="vm-tag-row">
                          {splitTags(project.stack).map((tech) => (
                            <span key={tech} className="vm-pill-tag">
                              {tech}
                            </span>
                          ))}
                        </div>
                      </div>
                      {projectImgSrc || hasRepo ? (
                        <div className="vm-card-media-col">
                          {projectImgSrc && (
                            <button
                              type="button"
                              className="vm-project-thumb-btn"
                              aria-label={`View full image for ${project.title}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setExpandedProjectImage({
                                  src: projectImgSrc,
                                  title: project.title,
                                  meta: `${project.category} · ${project.period}`,
                                  repoUrl: hasRepo ? project.repo_url : undefined,
                                });
                              }}
                            >
                              <img
                                src={projectImgSrc}
                                alt={`${project.title} visual preview`}
                                className="vm-project-thumb"
                              />
                            </button>
                          )}
                          {hasRepo && (
                            <a
                              href={project.repo_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="vm-pill-tag vm-pill-tag-action vm-media-action-btn"
                              onClick={(e) => e.stopPropagation()}
                            >
                              OPEN PROJECT <ArrowUpRight size={12} />
                            </a>
                          )}
                        </div>
                      ) : (
                        <div className="vm-card-arrow" aria-hidden="true">
                          <ArrowRight size={36} />
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PROJECT IMAGE BLURRED LIGHTBOX MODAL */}
      {expandedProjectImage && (
        <div
          className="vm-lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`${expandedProjectImage.title} full image preview`}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setExpandedProjectImage(null);
            }
          }}
        >
          <div className="vm-lightbox-frame">
            <div className="vm-lightbox-head">
              <div>
                <div
                  className="font-mono-meta"
                  style={{ fontSize: '11px', opacity: 0.78 }}
                >
                  {expandedProjectImage.meta}
                </div>
                <strong className="font-mono-meta" style={{ fontSize: '14px' }}>
                  {expandedProjectImage.title}
                </strong>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                {expandedProjectImage.repoUrl && (
                  <a
                    href={expandedProjectImage.repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="vm-btn-pill-light"
                  >
                    OPEN PROJECT{' '}
                    <ArrowUpRight size={13} style={{ marginLeft: '4px' }} />
                  </a>
                )}
                <button
                  type="button"
                  aria-label="Close image popup"
                  className="vm-btn-pill-light vm-btn-pill-outline-light"
                  onClick={() => setExpandedProjectImage(null)}
                >
                  <X size={14} style={{ marginRight: '4px' }} />
                  ESC
                </button>
              </div>
            </div>
            <img
              src={expandedProjectImage.src}
              alt={`${expandedProjectImage.title} full preview`}
              className="vm-lightbox-img"
            />
          </div>
        </div>
      )}

      {/* 4. DROPDOWN SECTION: CERTIFICATIONS, CGPA & ACADEMICS */}
      <section
        id="certifications"
        className="vm-section-maroon vm-dropdown-section"
        aria-labelledby="certifications-heading"
      >
        <div className="vm-container">
          <button
            type="button"
            className="vm-accordion-header vm-accordion-header-dark"
            aria-expanded={openSections.certifications}
            onClick={() => toggleSection('certifications')}
          >
            <div className="vm-accordion-title-group">
              <span className="vm-section-kicker">
                {customization.credentialsKicker}
              </span>
              <h2 id="certifications-heading" className="vm-section-title">
                {customization.credentialsHeading}
              </h2>
            </div>
            <div className="vm-accordion-right">
              <span className="vm-accordion-count">
                CGPA {formattedCgpa} · {certificates.length} CREDENTIALS
              </span>
              <span
                className={`vm-accordion-arrow vm-accordion-arrow-dark ${
                  openSections.certifications ? 'is-open' : ''
                }`}
                aria-hidden="true"
              >
                <ChevronDown size={22} />
              </span>
            </div>
          </button>

          <div
            className={`vm-accordion-collapse ${
              openSections.certifications ? 'is-open' : ''
            }`}
          >
            <div className="vm-accordion-inner">
              <div
                ref={certsListRef}
                className="vm-card-list-maroon vm-dock-card-list"
              >
                {/* University + Live CGPA */}
                <article className="vm-service-card vm-service-card-maroon">
                  <div className="vm-card-index">EDU</div>
                  <div>
                    <h3 className="vm-card-title">{profile.degree}</h3>
                    <p className="vm-card-meta-line">
                      {profile.institution} · {profile.graduation_year} ·{' '}
                      {profile.current_semester}
                    </p>
                    <div className="vm-tag-row">
                      <span className="vm-pill-tag vm-pill-tag-light">
                        CGPA: {formattedCgpa}
                      </span>
                      <span className="vm-pill-tag vm-pill-tag-light">
                        {profile.inter_institution || 'Sr Junior College'} (
                        {profile.inter_board || 'XII BIEAP'}):{' '}
                        {profile.inter_score || '94.90%'} (
                        {profile.inter_year || '2024'})
                      </span>
                      <span className="vm-pill-tag vm-pill-tag-light">
                        {profile.school_institution || "Nri's Indian Springs"} (
                        {profile.school_board || 'X BSEAP'}):{' '}
                        {profile.school_score || '95.83%'} (
                        {profile.school_year || '2022'})
                      </span>
                    </div>
                  </div>
                  <div className="vm-card-arrow" aria-hidden="true">
                    <ArrowRight size={36} />
                  </div>
                </article>

                {/* Semester CGPA History Entries */}
                {cgpaHistory.map((entry, idx) => (
                  <article
                    key={entry.id}
                    className="vm-service-card vm-service-card-maroon"
                  >
                    <div className="vm-card-index">
                      G{String(idx + 1).padStart(2, '0')}
                    </div>
                    <div>
                      <h3 className="vm-card-title">{entry.semester_label}</h3>
                      <p className="vm-card-meta-line">
                        RECORDED {entry.recorded_date}
                        {entry.credits ? ` · ${entry.credits} CREDITS` : ''}
                      </p>
                      {entry.notes && <p className="vm-card-body">{entry.notes}</p>}
                      <div className="vm-tag-row">
                        <span className="vm-pill-tag vm-pill-tag-light">
                          SGPA: {entry.sgpa.toFixed(2)}
                        </span>
                        <span className="vm-pill-tag vm-pill-tag-light">
                          CUMULATIVE CGPA: {entry.cgpa.toFixed(2)}
                        </span>
                      </div>
                    </div>
                    <div className="vm-card-arrow" aria-hidden="true">
                      <ArrowRight size={36} />
                    </div>
                  </article>
                ))}

                {/* Certificates & Badges */}
                {certificates.map((cert, idx) => {
                  const fileHref = cert.file_name
                    ? `/media/certificates/${encodeURIComponent(cert.file_name)}`
                    : '';
                  const logoSrc = cert.logo_name
                    ? `/media/logos/${encodeURIComponent(cert.logo_name)}`
                    : '';
                  const hasLink = isSafeHttpUrl(cert.credential_url);

                  return (
                    <article
                      key={cert.id}
                      className="vm-service-card vm-service-card-maroon vm-service-card-with-media"
                    >
                      <div className="vm-card-index">
                        C{String(idx + 1).padStart(2, '0')}
                      </div>
                      <div>
                        <h3 className="vm-card-title">{cert.title}</h3>
                        <p className="vm-card-meta-line">
                          {cert.kind} · {cert.issuer} · {cert.issued_date}
                          {cert.credential_id ? ` · ID: ${cert.credential_id}` : ''}
                        </p>
                        {cert.description && (
                          <p className="vm-card-body">{cert.description}</p>
                        )}

                        <div className="vm-tag-row">
                          {splitTags(cert.skills).map((skill) => (
                            <span
                              key={skill}
                              className="vm-pill-tag vm-pill-tag-light"
                            >
                              {skill}
                            </span>
                          ))}
                        </div>
                      </div>
                      {logoSrc || fileHref || hasLink ? (
                        <div className="vm-card-media-col vm-card-media-col-cert">
                          {logoSrc &&
                            (fileHref ? (
                              <a
                                href={fileHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="vm-cert-preview-link"
                                aria-label={`Open ${cert.title} PDF`}
                                title={`Open ${cert.title} PDF`}
                              >
                                <img
                                  src={logoSrc}
                                  alt={`${cert.title} preview`}
                                  className="vm-cert-preview-img"
                                />
                              </a>
                            ) : (
                              <img
                                src={logoSrc}
                                alt={`${cert.title} preview`}
                                className="vm-cert-preview-img"
                              />
                            ))}
                          <div className="vm-cert-media-actions">
                            {fileHref && (
                              <a
                                href={fileHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="vm-pill-tag vm-pill-tag-light-action vm-media-action-btn"
                              >
                                <FileText size={12} />
                                {cert.file_mime === 'application/pdf'
                                  ? 'OPEN PDF'
                                  : 'OPEN FILE'}
                              </a>
                            )}
                            {hasLink && (
                              <a
                                href={cert.credential_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="vm-pill-tag vm-pill-tag-light-action vm-media-action-btn"
                              >
                                VERIFY LINK <ArrowUpRight size={12} />
                              </a>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="vm-card-arrow" aria-hidden="true">
                          <ArrowRight size={36} />
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. DROPDOWN SECTION: SKILLS & VERIFIED BENCHMARKS */}
      <section
        id="skills"
        className="vm-section-alabaster vm-dropdown-section"
        aria-labelledby="skills-heading"
      >
        <div className="vm-container">
          <button
            type="button"
            className="vm-accordion-header"
            aria-expanded={openSections.skills}
            onClick={() => toggleSection('skills')}
          >
            <div className="vm-accordion-title-group">
              <span className="vm-section-kicker">
                {customization.benchmarksKicker}
              </span>
              <h2 id="skills-heading" className="vm-section-title">
                {customization.benchmarksHeading}
              </h2>
            </div>
            <div className="vm-accordion-right">
              <p className="vm-section-sub vm-accordion-sub">
                {customization.benchmarksSub}
              </p>
              <span
                className={`vm-accordion-arrow ${
                  openSections.skills ? 'is-open' : ''
                }`}
                aria-hidden="true"
              >
                <ChevronDown size={22} />
              </span>
            </div>
          </button>

          <div
            className={`vm-accordion-collapse ${
              openSections.skills ? 'is-open' : ''
            }`}
          >
            <div className="vm-accordion-inner">
              <div
                ref={skillsListRef}
                className="vm-card-list-light vm-dock-card-list vm-benchmark-dock-list"
              >
                <div className="vm-benchmark-row">
                  <span className="vm-benchmark-label">LANGUAGES</span>
                  <span className="vm-benchmark-desc">
                    JavaScript, TypeScript, C Programming, Python, Java, HTML5, CSS
                  </span>
                  <span className="vm-benchmark-val">CORE</span>
                </div>
                <div className="vm-benchmark-row">
                  <span className="vm-benchmark-label">AI / VISION</span>
                  <span className="vm-benchmark-desc">
                    Machine Learning, Computer Vision, TensorFlow, PyTorch, OpenCV,
                    Algorithms, Data Structures
                  </span>
                  <span className="vm-benchmark-val">ML + CV</span>
                </div>
                <div className="vm-benchmark-row">
                  <span className="vm-benchmark-label">WEB / TOOLING</span>
                  <span className="vm-benchmark-desc">
                    React, Next.js, Node.js, Express, MongoDB, Supabase, Git, GitHub,
                    Vercel, VS Code, Adobe After Effects, UI &amp; UX Design
                  </span>
                  <span className="vm-benchmark-val">STACK</span>
                </div>
                <div className="vm-benchmark-row">
                  <span className="vm-benchmark-label">INDIA BOOK OF RECORDS</span>
                  <span className="vm-benchmark-desc">
                    Completed all 8 levels of Hindi language examinations (Prathama
                    to advanced levels) by age 11; equivalent Sanskrit language exams
                  </span>
                  <span className="vm-benchmark-val">8 / 8</span>
                </div>
                <div className="vm-benchmark-row">
                  <span className="vm-benchmark-label">MARTIAL ARTS &amp; CHESS</span>
                  <span className="vm-benchmark-desc">
                    Chess (National Level), Karate (2nd Place State, Nationals
                    Selection), Taekwondo (1st Place AP Inter-School), Badminton,
                    Swimming, Drawing
                  </span>
                  <span className="vm-benchmark-val">NATIONALS</span>
                </div>
                <div className="vm-benchmark-row">
                  <span className="vm-benchmark-label">10K MARATHON</span>
                  <span className="vm-benchmark-desc">
                    Completed 10K endurance run
                  </span>
                  <span className="vm-benchmark-val">8:12 / KM</span>
                </div>
                <div className="vm-benchmark-row">
                  <span className="vm-benchmark-label">TYPING VELOCITY</span>
                  <span className="vm-benchmark-desc">Sustained keyboard speed</span>
                  <span className="vm-benchmark-val">60 WPM</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. DROPDOWN CTA SECTION: FLOATING WATER-BOB -> HORIZONTAL LINEUP CHANNELS & FOOTER */}
      <footer id="contact" className="vm-cta-section vm-dropdown-section">
        <div className="vm-container">
          <button
            type="button"
            className="vm-accordion-header vm-accordion-header-dark"
            aria-expanded={openSections.contact}
            onClick={() => toggleSection('contact')}
          >
            <div className="vm-accordion-title-group">
              <span className="vm-section-kicker">
                04 // CONNECT &amp; COLLABORATE
              </span>
              <h2 className="vm-section-title">CONTACT</h2>
            </div>
            <div className="vm-accordion-right">
              <span className="vm-accordion-count">
                {customization.contactEmail}
              </span>
              <span
                className={`vm-accordion-arrow vm-accordion-arrow-dark ${
                  openSections.contact ? 'is-open' : ''
                }`}
                aria-hidden="true"
              >
                <ChevronDown size={22} />
              </span>
            </div>
          </button>

          <div
            className={`vm-accordion-collapse ${
              openSections.contact ? 'is-open' : ''
            }`}
          >
            <div className="vm-accordion-inner">
              <div className="vm-cta-center vm-cta-stage">
                <h2 className="vm-cta-heading">
                  {customization.ctaLine1}
                  {customization.ctaLine2 ? (
                    <>
                      <br />
                      {customization.ctaLine2}
                    </>
                  ) : null}
                </h2>

                {/* Deterministic GPU-only sequence: live right pill -> fly down around LET'S BUILD -> lineup */}
                <div
                  ref={contactChannelsRef}
                  className={`vm-contact-channels ${
                    hideRailForContact
                      ? 'is-contact-dispatching'
                      : 'is-contact-idle'
                  }`}
                  style={
                    {
                      '--ch-count': contactChannels.length,
                    } as React.CSSProperties
                  }
                  aria-label="Contact and social channels"
                >
                  {contactChannels.map((ch, idx) => {
                    const pillOrigin = pillOrigins[ch.id];
                    return (
                      <a
                        key={ch.id}
                        href={ch.href}
                        target={ch.external ? '_blank' : undefined}
                        rel={ch.external ? 'noopener noreferrer' : undefined}
                        className={`vm-contact-float-item ${ch.slotClass} vm-contact-bob-${idx % 3}`}
                        style={
                          {
                            '--ch-idx': idx,
                            ...(pillOrigin
                              ? {
                                  '--pill-x': `${pillOrigin.x}px`,
                                  '--pill-y': `${pillOrigin.y}px`,
                                }
                              : {}),
                          } as React.CSSProperties
                        }
                      >
                        <span className="vm-contact-float-circle">{ch.icon}</span>
                        <span className="vm-contact-float-label">{ch.label}</span>
                      </a>
                    );
                  })}
                </div>

                <div className="vm-cta-actions">
                  <a
                    href={`mailto:${customization.contactEmail}`}
                    className="vm-pill-cta"
                  >
                    {customization.ctaPrimaryLabel} <ArrowUpRight size={16} />
                  </a>
                  <a
                    href="/admin"
                    className="vm-pill-cta vm-pill-cta-outline"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('/admin');
                    }}
                  >
                    {customization.ctaSecondaryLabel}
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div className="vm-footer">
            <span className="vm-footer-meta">{footerText}</span>

            <nav className="vm-footer-links" aria-label="Footer social links">
              {isSafeHttpUrl(customization.linkedinUrl) && (
                <a
                  href={customization.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vm-footer-link"
                >
                  LINKEDIN ↗
                </a>
              )}
              {isSafeHttpUrl(customization.githubUrl) && (
                <a
                  href={customization.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vm-footer-link"
                >
                  GITHUB ↗
                </a>
              )}
              {isSafeHttpUrl(customization.leetcodeUrl) && (
                <a
                  href={customization.leetcodeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vm-footer-link"
                >
                  LEETCODE ↗
                </a>
              )}
              {isSafeHttpUrl(customization.instagramUrl) && (
                <a
                  href={customization.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vm-footer-link"
                >
                  INSTAGRAM ↗
                </a>
              )}
              {isSafeHttpUrl(customization.kaggleUrl) && (
                <a
                  href={customization.kaggleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vm-footer-link"
                >
                  KAGGLE ↗
                </a>
              )}
              {isSafeHttpUrl(customization.codechefUrl) && (
                <a
                  href={customization.codechefUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vm-footer-link"
                >
                  CODECHEF ↗
                </a>
              )}
              <a
                href="/admin"
                className="vm-footer-link"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/admin');
                }}
              >
                ADMIN
              </a>
              <button
                type="button"
                className="vm-footer-link vm-footer-link-btn"
                onClick={() => setPolicyOpen(true)}
              >
                PRIVACY &amp; REPO POLICY
              </button>
            </nav>
          </div>

          <div className="vm-footer-policy-bar">
            <span>
              OPEN-SOURCE USAGE POLICY: ALL PUBLIC REPOSITORIES ARE SHARED FOR
              LEARNING, REVIEW, AND ATTRIBUTION-PRESERVING REFERENCE ONLY —
              WHOLESALE COPYING OR PLAGIARIZING WORK WITHOUT LICENSE COMPLIANCE IS
              PROHIBITED.
            </span>
          </div>
        </div>
      </footer>

      {/* PRIVACY & OPEN-SOURCE USAGE POLICY MODAL */}
      {policyOpen && (
        <div
          className="vm-lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Privacy and Open-Source Repository Usage Policy"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setPolicyOpen(false);
            }
          }}
        >
          <div className="vm-lightbox-frame vm-policy-modal">
            <div className="vm-lightbox-head">
              <div>
                <div
                  className="font-mono-meta"
                  style={{ fontSize: '11px', color: 'var(--accent)' }}
                >
                  LEGAL &amp; ETHICAL DISCLOSURE
                </div>
                <strong className="font-mono-meta" style={{ fontSize: '15px' }}>
                  PRIVACY &amp; OPEN-SOURCE REPOSITORY POLICY
                </strong>
              </div>
              <button
                type="button"
                className="vm-btn-pill-light vm-btn-pill-outline-light"
                onClick={() => setPolicyOpen(false)}
              >
                <X size={14} style={{ marginRight: '4px' }} />
                CLOSE (ESC)
              </button>
            </div>
            <div className="vm-policy-body">
              <div>
                <h3 className="vm-policy-subhead">
                  1. RIGHTFUL OPEN-SOURCE USAGE
                </h3>
                <p>
                  Public source repositories linked from this portfolio are
                  published by <strong>{profile.full_name}</strong> for
                  educational review, recruiter/engineering evaluation, and
                  legitimate open-source collaboration under each
                  repository&apos;s declared license terms.
                </p>
                <p>
                  You must <strong>not</strong> copy, clone, strip copyright or
                  attribution notices, re-brand, or pass off any project,
                  codebase, UI design, or documentation from these repositories
                  as your own original work in academic submissions, interviews,
                  or commercial products.
                </p>
              </div>
              <div>
                <h3 className="vm-policy-subhead">2. PRIVACY &amp; ZERO TRACKING</h3>
                <p>
                  This site collects zero third-party advertising cookies or
                  behavioral analytics profiles. Only strictly necessary
                  security cookies (`HttpOnly`, `SameSite=Strict`) are issued
                  when authenticating into the Admin Vault.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
