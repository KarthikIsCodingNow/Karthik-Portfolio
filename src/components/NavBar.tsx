import React, { useCallback, useEffect, useRef, useState } from 'react';
import { SiteCustomization } from '../types/portfolio';
import { TactileEngine } from '../lib/tactile/TactileEngine';

interface NavBarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  customization: SiteCustomization;
}

const TRACKED_SECTIONS = ['projects', 'certifications', 'skills', 'contact'] as const;
type TrackedSection = (typeof TRACKED_SECTIONS)[number];

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export const NavBar: React.FC<NavBarProps> = ({
  currentPath,
  onNavigate,
  customization,
}) => {
  const pathname = currentPath.split('?')[0];
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/');
  const isResume = pathname === '/resume';
  const [activeSection, setActiveSection] = useState<TrackedSection | null>(null);
  const [vp, setVp] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));
  const [pillVisible, setPillVisible] = useState<boolean>(
    () =>
      isAdmin ||
      isResume ||
      (typeof window !== 'undefined' &&
        window.scrollY > Math.max(220, Math.round(window.innerHeight * 0.42)))
  );
  const activeSectionRef = useRef<TrackedSection | null>(null);
  const scrollRafRef = useRef<number | null>(null);
  const progressRafRef = useRef<number | null>(null);
  const blurTimerRef = useRef<number | null>(null);
  const scrubbingRef = useRef<boolean>(false);
  const perimFrameRef = useRef<HTMLDivElement | null>(null);
  const pathTopLeftRef = useRef<SVGPathElement | null>(null);
  const pathTopRightRef = useRef<SVGPathElement | null>(null);
  const pathBottomLeftRef = useRef<SVGPathElement | null>(null);
  const pathBottomRightRef = useRef<SVGPathElement | null>(null);
  const scrubHitRef = useRef<HTMLDivElement | null>(null);
  const lastScrollTickRef = useRef(-1);

  useEffect(() => {
    if (isAdmin || isResume) {
      setPillVisible(true);
      return;
    }
    const syncVisibility = () => {
      const threshold = Math.max(220, Math.round(window.innerHeight * 0.42));
      setPillVisible(window.scrollY > threshold);
    };
    syncVisibility();
    const onNavStage = (evt: Event) => {
      const detail = (evt as CustomEvent<{ visible?: boolean }>).detail;
      if (detail && typeof detail.visible === 'boolean') {
        setPillVisible(detail.visible);
      }
    };
    window.addEventListener('scroll', syncVisibility, { passive: true });
    window.addEventListener('vm-hero-nav-visibility', onNavStage);
    return () => {
      window.removeEventListener('scroll', syncVisibility);
      window.removeEventListener('vm-hero-nav-visibility', onNavStage);
    };
  }, [isAdmin, isResume]);

  const stopMotionScroll = useCallback(() => {
    if (scrollRafRef.current !== null) {
      window.cancelAnimationFrame(scrollRafRef.current);
      scrollRafRef.current = null;
    }
    if (blurTimerRef.current !== null) {
      window.clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }
    document.querySelector('main.vm-public-main')?.classList.remove('vm-motion-scroll');
  }, []);

  useEffect(() => {
    return () => stopMotionScroll();
  }, [stopMotionScroll]);

  useEffect(() => {
    if (isAdmin || isResume) {
      activeSectionRef.current = null;
      setActiveSection(null);
      return;
    }

    const handleResize = () => {
      setVp({ w: window.innerWidth, h: window.innerHeight });
    };

    const updateActive = () => {
      if (progressRafRef.current !== null) return;
      progressRafRef.current = window.requestAnimationFrame(() => {
        progressRafRef.current = null;
        const docMaxScroll = Math.max(
          1,
          document.documentElement.scrollHeight - window.innerHeight
        );
        let completionScrollY = docMaxScroll;
        const ctaHeadingEl = document.querySelector<HTMLElement>(
          '#contact .vm-cta-heading'
        );
        if (
          ctaHeadingEl &&
          ctaHeadingEl.closest('.vm-accordion-collapse.is-open')
        ) {
          const ctaRect = ctaHeadingEl.getBoundingClientRect();
          if (ctaRect.height > 12) {
            const ctaCenterDocY =
              window.scrollY + ctaRect.top + ctaRect.height * 0.5;
            completionScrollY = Math.min(
              docMaxScroll,
              Math.max(1, ctaCenterDocY - window.innerHeight * 0.5)
            );
          }
        } else {
          const contactEl = document.getElementById('contact');
          if (contactEl) {
            const contactRect = contactEl.getBoundingClientRect();
            const contactMidDocY =
              window.scrollY +
              contactRect.top +
              Math.min(contactRect.height * 0.5, 160);
            completionScrollY = Math.min(
              docMaxScroll,
              Math.max(1, contactMidDocY - window.innerHeight * 0.5)
            );
          }
        }
        const pct = Math.max(0, Math.min(1, window.scrollY / completionScrollY));
        const dashOffset = (1 - pct).toFixed(4);

        if (pathTopLeftRef.current) {
          pathTopLeftRef.current.style.strokeDashoffset = dashOffset;
        }
        if (pathTopRightRef.current) {
          pathTopRightRef.current.style.strokeDashoffset = dashOffset;
        }
        if (pathBottomLeftRef.current) {
          pathBottomLeftRef.current.style.strokeDashoffset = dashOffset;
        }
        if (pathBottomRightRef.current) {
          pathBottomRightRef.current.style.strokeDashoffset = dashOffset;
        }
        if (perimFrameRef.current) {
          perimFrameRef.current.classList.toggle('is-complete', pct >= 0.992);
        }
        if (scrubHitRef.current) {
          const pctInt = Math.round(pct * 100);
          scrubHitRef.current.setAttribute('aria-valuenow', String(pctInt));
          const stepIdx = Math.floor(pctInt / 5);
          if (stepIdx !== lastScrollTickRef.current && (scrubbingRef.current || pctInt > 0)) {
            lastScrollTickRef.current = stepIdx;
            TactileEngine.selection();
          }
        }

        const markerY = window.innerHeight * 0.36;
        let current: TrackedSection | null = null;
        for (const id of TRACKED_SECTIONS) {
          const el = document.getElementById(id);
          if (!el) continue;
          const rect = el.getBoundingClientRect();
          if (rect.top <= markerY && rect.bottom > 80) {
            current = id;
          }
        }
        // If scrolled near the very bottom of the page, highlight contact
        if (
          window.innerHeight + window.scrollY >=
          document.documentElement.scrollHeight - 24
        ) {
          current = 'contact';
        }
        if (activeSectionRef.current !== current) {
          activeSectionRef.current = current;
          setActiveSection(current);
        }
      });
    };

    updateActive();
    window.addEventListener('scroll', updateActive, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('resize', updateActive, { passive: true });
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => updateActive())
        : null;
    ro?.observe(document.documentElement);
    return () => {
      if (progressRafRef.current !== null) {
        window.cancelAnimationFrame(progressRafRef.current);
        progressRafRef.current = null;
      }
      ro?.disconnect();
      window.removeEventListener('scroll', updateActive);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('resize', updateActive);
    };
  }, [isAdmin, isResume]);

  const scrubToClientX = (clientX: number, rect: DOMRect, smooth: boolean) => {
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const maxScroll = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    stopMotionScroll();
    window.scrollTo({
      top: Math.round(maxScroll * ratio),
      left: 0,
      behavior: smooth ? 'smooth' : 'instant',
    });
  };

  const go = (e: React.MouseEvent<HTMLAnchorElement>, target: string) => {
    e.preventDefault();
    stopMotionScroll();
    onNavigate(target);
  };

  const scrollToSection = (
    e: React.MouseEvent<HTMLAnchorElement>,
    sectionId: TrackedSection
  ) => {
    e.preventDefault();
    window.dispatchEvent(
      new CustomEvent('vm-open-section', { detail: { sectionId } })
    );
    window.requestAnimationFrame(() => {
      const targetEl = document.getElementById(sectionId);
      if (!targetEl) return;

      stopMotionScroll();
      window.history.replaceState(null, '', `#${sectionId}`);

      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const targetY = Math.max(
        0,
        Math.min(maxScroll, window.scrollY + targetEl.getBoundingClientRect().top)
      );

      if (reducedMotion) {
        window.scrollTo({ top: targetY, left: 0, behavior: 'instant' });
        return;
      }

      const startY = window.scrollY;
      const distance = targetY - startY;
      if (Math.abs(distance) < 4) {
        window.scrollTo({ top: targetY, left: 0, behavior: 'instant' });
        return;
      }

      const mainEl = document.querySelector('main.vm-public-main');
      mainEl?.classList.add('vm-motion-scroll');

      const duration = Math.min(760, Math.max(460, 420 + Math.abs(distance) * 0.08));
      const startTime = performance.now();
      let blurCleared = false;

      const cancelOnUserInput = () => {
        stopMotionScroll();
        window.removeEventListener('wheel', cancelOnUserInput);
        window.removeEventListener('touchstart', cancelOnUserInput);
      };
      window.addEventListener('wheel', cancelOnUserInput, { passive: true, once: true });
      window.addEventListener('touchstart', cancelOnUserInput, { passive: true, once: true });

      const step = (now: number) => {
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / duration);
        const eased = easeInOutCubic(t);
        window.scrollTo({ top: startY + distance * eased, left: 0, behavior: 'instant' });

        if (!blurCleared && t >= 0.84) {
          blurCleared = true;
          mainEl?.classList.remove('vm-motion-scroll');
        }

        if (t < 1) {
          scrollRafRef.current = window.requestAnimationFrame(step);
        } else {
          scrollRafRef.current = null;
          mainEl?.classList.remove('vm-motion-scroll');
          window.removeEventListener('wheel', cancelOnUserInput);
          window.removeEventListener('touchstart', cancelOnUserInput);
        }
      };

      scrollRafRef.current = window.requestAnimationFrame(step);
      blurTimerRef.current = window.setTimeout(() => {
        mainEl?.classList.remove('vm-motion-scroll');
      }, duration + 120);
    });
  };

  return (
    <>
      <header className="vm-nav-wrap">
        <a href="/" className="vm-nav-logo" onClick={(e) => go(e, '/')}>
          {customization.navLogoText}
        </a>

        <nav
          className={`vm-nav-pill ${pillVisible ? 'is-nav-visible' : 'is-nav-hidden'}`}
          aria-label="Primary navigation"
          aria-hidden={!pillVisible}
        >
          {!isAdmin && !isResume ? (
            <>
              <a
                href="#projects"
                className="vm-nav-pill-link"
                aria-current={activeSection === 'projects' ? 'page' : undefined}
                onClick={(e) => scrollToSection(e, 'projects')}
              >
                {customization.navLinkSystems}
              </a>
              <a
                href="#certifications"
                className="vm-nav-pill-link"
                aria-current={activeSection === 'certifications' ? 'page' : undefined}
                onClick={(e) => scrollToSection(e, 'certifications')}
              >
                {customization.navLinkCredentials}
              </a>
              <a
                href="#skills"
                className="vm-nav-pill-link"
                aria-current={activeSection === 'skills' ? 'page' : undefined}
                onClick={(e) => scrollToSection(e, 'skills')}
              >
                {customization.navLinkBenchmarks}
              </a>
              <a
                href="#contact"
                className="vm-nav-pill-link"
                aria-current={activeSection === 'contact' ? 'page' : undefined}
                onClick={(e) => scrollToSection(e, 'contact')}
              >
                {customization.navLinkContact}
              </a>
            </>
          ) : (
            <a
              href="/"
              className="vm-nav-pill-link"
              onClick={(e) => go(e, '/')}
            >
              Public Portfolio
            </a>
          )}
        </nav>
      </header>

      {!isAdmin && !isResume && customization.showBottomProgressBar !== false && (() => {
        const strokeW = Math.max(
          4,
          Math.min(24, Number(customization.bottomBarHeightPx ?? 10))
        );
        const ins = strokeW / 2;
        const w = Math.max(320, vp.w);
        const h = Math.max(320, vp.h);
        const r = Math.min(34, Math.max(18, Math.round(Math.min(w, h) * 0.032)));
        const k = r * 0.62;
        const x0 = ins;
        const x1 = w - ins;
        const y0 = ins;
        const y1 = h - ins;
        const midX = Math.round(w / 2);
        const midY = Math.round(h / 2);

        // 4 continuous cubic-Bezier squircle paths starting dark at top/bottom midpoints,
        // curving smoothly through squircle corners, and brightening to meet at left/right midpoints
        const dTopLeft = `M ${midX} ${y0} L ${x0 + r} ${y0} C ${x0 + r - k} ${y0}, ${x0} ${y0 + r - k}, ${x0} ${y0 + r} L ${x0} ${midY}`;
        const dTopRight = `M ${midX} ${y0} L ${x1 - r} ${y0} C ${x1 - r + k} ${y0}, ${x1} ${y0 + r - k}, ${x1} ${y0 + r} L ${x1} ${midY}`;
        const dBottomLeft = `M ${midX} ${y1} L ${x0 + r} ${y1} C ${x0 + r - k} ${y1}, ${x0} ${y1 - r + k}, ${x0} ${y1 - r} L ${x0} ${midY}`;
        const dBottomRight = `M ${midX} ${y1} L ${x1 - r} ${y1} C ${x1 - r + k} ${y1}, ${x1} ${y1 - r + k}, ${x1} ${y1 - r} L ${x1} ${midY}`;

        const dBgPerimeter = `M ${midX} ${y0} L ${x1 - r} ${y0} C ${x1 - r + k} ${y0}, ${x1} ${y0 + r - k}, ${x1} ${y0 + r} L ${x1} ${y1 - r} C ${x1} ${y1 - r + k}, ${x1 - r + k} ${y1}, ${x1 - r} ${y1} L ${x0 + r} ${y1} C ${x0 + r - k} ${y1}, ${x0} ${y1 - r + k}, ${x0} ${y1 - r} L ${x0} ${y0 + r} C ${x0} ${y0 + r - k}, ${x0 + r - k} ${y0}, ${x0 + r} ${y0} Z`;

        return (
          <div
            ref={perimFrameRef}
            className="vm-perimeter-frame"
            aria-hidden="true"
          >
            <svg
              className="vm-perim-svg"
              viewBox={`0 0 ${w} ${h}`}
              width={w}
              height={h}
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient
                  id="vmPerimTL"
                  gradientUnits="userSpaceOnUse"
                  x1={midX}
                  y1={y0}
                  x2={x0}
                  y2={midY}
                >
                  <stop offset="0%" stopColor="rgba(245, 239, 234, 0.24)" />
                  <stop offset="100%" stopColor="#ffffff" />
                </linearGradient>
                <linearGradient
                  id="vmPerimTR"
                  gradientUnits="userSpaceOnUse"
                  x1={midX}
                  y1={y0}
                  x2={x1}
                  y2={midY}
                >
                  <stop offset="0%" stopColor="rgba(245, 239, 234, 0.24)" />
                  <stop offset="100%" stopColor="#ffffff" />
                </linearGradient>
                <linearGradient
                  id="vmPerimBL"
                  gradientUnits="userSpaceOnUse"
                  x1={midX}
                  y1={y1}
                  x2={x0}
                  y2={midY}
                >
                  <stop offset="0%" stopColor="rgba(245, 239, 234, 0.24)" />
                  <stop offset="100%" stopColor="#ffffff" />
                </linearGradient>
                <linearGradient
                  id="vmPerimBR"
                  gradientUnits="userSpaceOnUse"
                  x1={midX}
                  y1={y1}
                  x2={x1}
                  y2={midY}
                >
                  <stop offset="0%" stopColor="rgba(245, 239, 234, 0.24)" />
                  <stop offset="100%" stopColor="#ffffff" />
                </linearGradient>
              </defs>

              <path
                d={dBgPerimeter}
                fill="none"
                stroke="rgba(245, 239, 234, 0.14)"
                strokeWidth={strokeW}
              />

              <path
                ref={pathTopLeftRef}
                className="vm-perim-path"
                d={dTopLeft}
                fill="none"
                stroke="url(#vmPerimTL)"
                strokeWidth={strokeW}
                strokeLinecap="butt"
                pathLength={1}
                strokeDasharray="1"
                strokeDashoffset="1"
              />
              <path
                ref={pathTopRightRef}
                className="vm-perim-path"
                d={dTopRight}
                fill="none"
                stroke="url(#vmPerimTR)"
                strokeWidth={strokeW}
                strokeLinecap="butt"
                pathLength={1}
                strokeDasharray="1"
                strokeDashoffset="1"
              />
              <path
                ref={pathBottomLeftRef}
                className="vm-perim-path"
                d={dBottomLeft}
                fill="none"
                stroke="url(#vmPerimBL)"
                strokeWidth={strokeW}
                strokeLinecap="butt"
                pathLength={1}
                strokeDasharray="1"
                strokeDashoffset="1"
              />
              <path
                ref={pathBottomRightRef}
                className="vm-perim-path"
                d={dBottomRight}
                fill="none"
                stroke="url(#vmPerimBR)"
                strokeWidth={strokeW}
                strokeLinecap="butt"
                pathLength={1}
                strokeDasharray="1"
                strokeDashoffset="1"
              />
            </svg>

            {/* Bottom interactive scrub hit region */}
            <div
              ref={scrubHitRef}
              className="vm-perim-scrub-hit"
              role="slider"
              aria-label="Page reading progress scrubber"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={0}
              tabIndex={0}
              title="Click or drag along the bottom edge to scrub through sections"
              onPointerDown={(e) => {
                scrubbingRef.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                scrubToClientX(
                  e.clientX,
                  e.currentTarget.getBoundingClientRect(),
                  false
                );
              }}
              onPointerMove={(e) => {
                if (!scrubbingRef.current) return;
                scrubToClientX(
                  e.clientX,
                  e.currentTarget.getBoundingClientRect(),
                  false
                );
              }}
              onPointerUp={(e) => {
                scrubbingRef.current = false;
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
              }}
            />
          </div>
        );
      })()}
    </>
  );
};
