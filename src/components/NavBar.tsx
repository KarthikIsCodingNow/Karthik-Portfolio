import React from 'react';
import { SiteCustomization } from '../types/portfolio';

interface NavBarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  customization: SiteCustomization;
}

export const NavBar: React.FC<NavBarProps> = ({
  currentPath,
  onNavigate,
  customization,
}) => {
  const pathname = currentPath.split('?')[0];
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/');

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
            <a href="#projects" className="vm-nav-pill-link">
              {customization.navLinkSystems}
            </a>
            <a href="#certifications" className="vm-nav-pill-link">
              {customization.navLinkCredentials}
            </a>
            <a href="#skills" className="vm-nav-pill-link">
              {customization.navLinkBenchmarks}
            </a>
            <a href="#contact" className="vm-nav-pill-link">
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
