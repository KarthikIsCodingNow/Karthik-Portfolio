import React, { useCallback, useEffect, useRef, useState } from 'react';
import { SiteCustomization } from '../types/portfolio';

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
  const [activeSection, setActiveSection] = useState<TrackedSection | null>(null);
  const [pillVisible, setPillVisible] = useState<boolean>(
    () =>
      isAdmin ||
      (typeof window !== 'undefined' &&
        window.scrollY > Math.max(220, Math.round(window.innerHeight * 0.42)))
  );
  const scrollRafRef = useRef<number | null>(null);
  const blurTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (isAdmin) {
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
  }, [isAdmin]);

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
    if (isAdmin) {
      setActiveSection(null);
      return;
    }

    const updateActive = () => {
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
      setActiveSection(current);
    };

    updateActive();
    window.addEventListener('scroll', updateActive, { passive: true });
    window.addEventListener('resize', updateActive, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateActive);
      window.removeEventListener('resize', updateActive);
    };
  }, [isAdmin]);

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
    <header className="vm-nav-wrap">
      <a href="/" className="vm-nav-logo" onClick={(e) => go(e, '/')}>
        {customization.navLogoText}
      </a>

      <nav
        className={`vm-nav-pill ${pillVisible ? 'is-nav-visible' : 'is-nav-hidden'}`}
        aria-label="Primary navigation"
        aria-hidden={!pillVisible}
      >
        {!isAdmin ? (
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
  );
};
