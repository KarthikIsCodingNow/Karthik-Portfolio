import React, { useEffect, useState } from 'react';
import { SiteCustomization } from '../types/portfolio';

interface NavBarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  customization: SiteCustomization;
}

const TRACKED_SECTIONS = ['projects', 'certifications', 'skills', 'contact'] as const;
type TrackedSection = (typeof TRACKED_SECTIONS)[number];

export const NavBar: React.FC<NavBarProps> = ({
  currentPath,
  onNavigate,
  customization,
}) => {
  const pathname = currentPath.split('?')[0];
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/');
  const [activeSection, setActiveSection] = useState<TrackedSection | null>(null);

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
    onNavigate(target);
  };

  return (
    <header className="vm-nav-wrap">
      <a href="/" className="vm-nav-logo" onClick={(e) => go(e, '/')}>
        {customization.navLogoText}
      </a>

      <nav className="vm-nav-pill" aria-label="Primary navigation">
        {!isAdmin ? (
          <>
            <a
              href="#projects"
              className="vm-nav-pill-link"
              aria-current={activeSection === 'projects' ? 'page' : undefined}
            >
              {customization.navLinkSystems}
            </a>
            <a
              href="#certifications"
              className="vm-nav-pill-link"
              aria-current={activeSection === 'certifications' ? 'page' : undefined}
            >
              {customization.navLinkCredentials}
            </a>
            <a
              href="#skills"
              className="vm-nav-pill-link"
              aria-current={activeSection === 'skills' ? 'page' : undefined}
            >
              {customization.navLinkBenchmarks}
            </a>
            <a
              href="#contact"
              className="vm-nav-pill-link"
              aria-current={activeSection === 'contact' ? 'page' : undefined}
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
