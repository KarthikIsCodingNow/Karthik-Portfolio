import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/archivo-black/400.css';
import '@fontsource/space-mono/400.css';
import '@fontsource/space-mono/700.css';
import './styles/tokens.css';
import './styles/app.css';

import { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import type { SiteCustomizationConfig } from './shared/customization';
import { ViscousCursor } from './components/ViscousCursor';
import { reportLoaderProgress } from '../components/PortfolioLoaderScreen';
import { usePortfolioData } from './lib/usePortfolioData';
import { AcademicsPage } from './pages/AcademicsPage';
import { AdminPage } from './pages/AdminPage';
import { CredentialsPage } from './pages/CredentialsPage';
import { HomePage } from './pages/HomePage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ResumePage } from './pages/ResumePage';
import { SkillsPage } from './pages/SkillsPage';

export interface V2AppProps {
  activeVersion: 'v1' | 'v2' | 'v3';
  onVersionSaved: (nextVersion: 'v1' | 'v2' | 'v3') => Promise<void>;
  onSwitchAdminUi: (ui: 'v1' | 'v2') => void;
}

function GlobalCursorLayer() {
  const location = useLocation();
  const { customization } = usePortfolioData();
  const [liveConfig, setLiveConfig] = useState<SiteCustomizationConfig>(customization);
  const [activeSlideId, setActiveSlideId] = useState<string>('bio');
  const [hammerSuspended, setHammerSuspended] = useState(false);

  useEffect(() => {
    setLiveConfig(customization);
  }, [customization]);

  useEffect(() => {
    const onCustomUpdate = (e: Event) => {
      const cfg = (e as CustomEvent<SiteCustomizationConfig>).detail;
      if (cfg) setLiveConfig(cfg);
    };
    const onHammerMode = (e: Event) => {
      setHammerSuspended(Boolean((e as CustomEvent<boolean>).detail));
    };
    const onSlideChange = (e: Event) => {
      const sid = (e as CustomEvent<string>).detail;
      if (sid) setActiveSlideId(sid);
    };
    window.addEventListener('portfolio:customization-updated', onCustomUpdate);
    window.addEventListener('portfolio:hammer-mode', onHammerMode);
    window.addEventListener('portfolio:slide-changed', onSlideChange);
    return () => {
      window.removeEventListener('portfolio:customization-updated', onCustomUpdate);
      window.removeEventListener('portfolio:hammer-mode', onHammerMode);
      window.removeEventListener('portfolio:slide-changed', onSlideChange);
    };
  }, []);

  useEffect(() => {
    if (location.pathname !== '/') {
      setHammerSuspended(false);
    }
  }, [location.pathname]);

  const effectiveSlide =
    location.pathname === '/' ? activeSlideId : location.pathname.replace('/', '') || 'bio';

  return (
    <ViscousCursor
      enabled={(liveConfig.layout.enableViscousCursor ?? true) && !hammerSuspended}
      activeSlideId={effectiveSlide}
      colors={liveConfig.colors}
    />
  );
}

function V2Telemetry() {
  const location = useLocation();
  return (
    <>
      <Analytics />
      <SpeedInsights framework="vite" route={location.pathname || '/'} />
    </>
  );
}

function RouteLoaderCompleter() {
  const location = useLocation();
  const { loading, customization } = usePortfolioData();

  useEffect(() => {
    if (location.pathname === '/' || location.pathname.startsWith('/admin')) return;
    if (!loading) {
      reportLoaderProgress({
        pct: 100,
        label: 'READY',
        colors: {
          bg: customization.colors.bgColor,
          ink: customization.colors.inkColor,
          accent: customization.colors.accentColor,
          surface: customization.colors.surfaceColor,
          loaderBgColor: customization.colors.loaderBgColor ?? '',
          loaderLogoUrl: customization.layout.loaderLogoUrl ?? '/doodles/logo-animation.png',
          loaderCaptionText: customization.layout.loaderCaptionText ?? 'all elements are hand-drawn',
          loaderCaptionPlacement: customization.layout.loaderCaptionPlacement ?? 'bottom-center',
          loaderCaptionFont: customization.layout.loaderCaptionFont ?? 'helvetica',
          loaderCaptionSizePx: customization.layout.loaderCaptionSizePx ?? 13,
          loaderCaptionRotation: customization.layout.loaderCaptionRotation ?? 0,
          loaderCaptionColor: customization.layout.loaderCaptionColor ?? '',
          version: 'v2',
        },
        ready: true,
      });
    }
  }, [location.pathname, loading, customization]);

  // Safety timeout for opened sub-tabs (/projects, /credentials, /skills, /academics, /resume)
  useEffect(() => {
    if (location.pathname === '/' || location.pathname.startsWith('/admin')) return;
    const t = window.setTimeout(() => {
      reportLoaderProgress({ pct: 100, label: 'READY', ready: true });
    }, 950);
    return () => window.clearTimeout(t);
  }, [location.pathname]);

  return null;
}

export function V2App({
  activeVersion,
  onVersionSaved,
  onSwitchAdminUi,
}: V2AppProps) {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('portfolio-v1');
    root.classList.add('portfolio-v2');
    document.title = 'Karthikeya Ganugula — Engineering & Systems';
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (icon) icon.href = '/favicon.svg';
    return () => {
      root.classList.remove('portfolio-v2', 'has-viscous-cursor');
    };
  }, []);

  return (
    <BrowserRouter>
      <V2Telemetry />
      <RouteLoaderCompleter />
      <GlobalCursorLayer />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/academics" element={<AcademicsPage />} />
        <Route path="/credentials" element={<CredentialsPage />} />
        <Route path="/skills" element={<SkillsPage />} />
        <Route path="/resume" element={<ResumePage />} />
        <Route
          path="/admin/*"
          element={
            <AdminPage
              activeVersion={activeVersion}
              onVersionSaved={onVersionSaved}
              onSwitchAdminUi={onSwitchAdminUi}
            />
          }
        />
        <Route
          path="*"
          element={
            <main
              id="main-content"
              className="subpage-shell"
              style={{
                display: 'grid',
                placeItems: 'center',
                textAlign: 'center',
                padding: '32px 20px',
              }}
            >
              <div className="craft-card" style={{ maxWidth: 460 }}>
                <span className="mono">404 // ROUTE NOT FOUND</span>
                <h1 className="subpage-title" style={{ marginTop: 8 }}>
                  Page Not Found
                </h1>
                <p className="subpage-subtitle" style={{ marginBottom: 20 }}>
                  The page you requested does not exist on this portfolio.
                </p>
                <a href="/" className="mono-pill-btn primary">
                  Return to Index ↗
                </a>
              </div>
            </main>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default V2App;
