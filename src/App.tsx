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

function normalizeRoute(fullPathWithSearch: string): string {
  const [pathname, search] = fullPathWithSearch.split('?');
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return search ? `${pathname}?${search}` : pathname;
  }
  return '/';
}

function isAdminLocation(route: string): boolean {
  const pathname = route.split('?')[0];
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

export const App: React.FC = () => {
  const [route, setRoute] = useState<string>(() =>
    normalizeRoute(`${window.location.pathname}${window.location.search}`)
  );
  const [portfolioData, setPortfolioData] =
    useState<PublicPortfolioData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [liveCustomization, setLiveCustomization] =
    useState<SiteCustomization>(DEFAULT_CUSTOMIZATION);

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
  const routePath = route.split('?')[0] || '/';

  return (
    <>
      <Analytics />
      <SpeedInsights framework="vite" route={routePath} />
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
