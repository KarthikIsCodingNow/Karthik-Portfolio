import '@fontsource/archivo-black/400.css';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/space-mono/400.css';
import '@fontsource/space-mono/700.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import './styles/velvet-maroon.css';

import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { PublicPortfolioData, SiteCustomization } from './types/portfolio';
import { NavBar } from './components/NavBar';
import { CustomCursor } from './components/CustomCursor';
import { HomePage } from './pages/HomePage';
import {
  DEFAULT_CUSTOMIZATION,
  applyCustomizationToRoot,
} from './utils/customizerCatalog';

const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((mod) => ({ default: mod.AdminPage }))
);

const ResumePage = lazy(() =>
  import('./pages/ResumePage').then((mod) => ({ default: mod.ResumePage }))
);

export interface VersionedAppProps {
  activeVersion: 'v1' | 'v2' | 'v3';
  onVersionSaved: (nextVersion: 'v1' | 'v2' | 'v3') => Promise<void>;
  onSwitchAdminUi: (ui: 'v1' | 'v2') => void;
}

function normalizeRoute(fullPathWithSearch: string): string {
  const [pathname, search] = fullPathWithSearch.split('?');
  if (pathname === '/resume') {
    return search ? `/resume?${search}` : '/resume';
  }
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return search ? `${pathname}?${search}` : pathname;
  }
  return '/';
}

function isAdminLocation(route: string): boolean {
  const pathname = route.split('?')[0];
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

export const V1App: React.FC<VersionedAppProps> = ({
  activeVersion,
  onVersionSaved,
  onSwitchAdminUi,
}) => {
  const [route, setRoute] = useState<string>(() =>
    normalizeRoute(`${window.location.pathname}${window.location.search}`)
  );
  const [portfolioData, setPortfolioData] =
    useState<PublicPortfolioData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [liveCustomization, setLiveCustomization] =
    useState<SiteCustomization>(DEFAULT_CUSTOMIZATION);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('portfolio-v2', 'has-viscous-cursor');
    root.classList.add('portfolio-v1');
    document.title = 'KARTHIKEYA GANUGULA — AI/CV & SYSTEMS PORTFOLIO';
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (icon) icon.href = '/velvet-mark.svg';
    return () => {
      root.classList.remove('portfolio-v1');
    };
  }, []);

  const fetchPortfolio = useCallback(async () => {
    const maxAttempts = 2;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const res = await fetch('/data/portfolio.json', { cache: 'no-store' });
        if (!res.ok) {
          throw new Error('Failed to load portfolio data.');
        }
        const json = (await res.json()) as PublicPortfolioData;
        const mergedCustom = {
          ...DEFAULT_CUSTOMIZATION,
          ...(json.customization || {}),
        };
        json.customization = mergedCustom;
        setPortfolioData(json);
        setLiveCustomization(mergedCustom);
        applyCustomizationToRoot(mergedCustom);
        setLoadError(null);
        return;
      } catch {
        if (attempt < maxAttempts) {
          await new Promise((resolve) => window.setTimeout(resolve, 600));
          continue;
        }
        setLoadError('Unable to retrieve portfolio ledger.');
      }
    }
  }, []);

  useEffect(() => {
    fetchPortfolio();
  }, [fetchPortfolio]);

  useEffect(() => {
    applyCustomizationToRoot(liveCustomization);
  }, [liveCustomization]);

  useEffect(() => {
    const onPopState = () => {
      setRoute(
        normalizeRoute(`${window.location.pathname}${window.location.search}`)
      );
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleNavigate = useCallback((nextPath: string) => {
    const normalized = normalizeRoute(nextPath);
    const current = `${window.location.pathname}${window.location.search}`;
    if (current !== normalized) {
      window.history.pushState({}, '', normalized);
    }
    setRoute(normalized);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const onAdmin = isAdminLocation(route);
  const [routePath, routeSearch] = route.split('?');
  const onResume = routePath === '/resume';
  const resumeAutoPrint = new URLSearchParams(routeSearch || '').get('print') === '1';

  return (
    <>
      <Analytics />
      <SpeedInsights framework="vite" route={routePath || '/'} />
      <CustomCursor />
      <NavBar
        currentPath={route}
        onNavigate={handleNavigate}
        customization={liveCustomization}
      />
      {onAdmin ? (
        <Suspense
          fallback={
            <main className="vm-admin-shell">
              <div className="vm-container">
                <p className="font-mono-meta">LOADING ADMIN…</p>
              </div>
            </main>
          }
        >
          <AdminPage
            currentRoute={route}
            onNavigate={handleNavigate}
            onPortfolioUpdated={fetchPortfolio}
            onPreviewCustomization={setLiveCustomization}
            activeVersion={activeVersion}
            onVersionSaved={onVersionSaved}
            onSwitchAdminUi={onSwitchAdminUi}
          />
        </Suspense>
      ) : onResume ? (
        <Suspense
          fallback={
            <main className="vm-public-resume-page">
              <div className="vm-container" style={{ maxWidth: '880px' }}>
                <div className="vm-resume-status-card">
                  <p className="font-mono-meta" style={{ margin: 0 }}>
                    LOADING RESUME…
                  </p>
                </div>
              </div>
            </main>
          }
        >
          <ResumePage
            data={portfolioData}
            error={loadError}
            autoPrint={resumeAutoPrint}
            onNavigate={handleNavigate}
          />
        </Suspense>
      ) : (
        <HomePage
          data={portfolioData}
          error={loadError}
          onNavigate={handleNavigate}
        />
      )}
    </>
  );
};

export default V1App;
