import React, { useCallback, useEffect, useState } from 'react';
import { PublicPortfolioData, SiteCustomization } from './types/portfolio';
import { NavBar } from './components/NavBar';
import { HomePage } from './pages/HomePage';
import { AdminPage } from './pages/AdminPage';
import {
  DEFAULT_CUSTOMIZATION,
  applyCustomizationToRoot,
} from './utils/customizerCatalog';

export const App: React.FC = () => {
  const [path, setPath] = useState<string>(() =>
    window.location.pathname === '/admin' ? '/admin' : '/'
  );
  const [portfolioData, setPortfolioData] =
    useState<PublicPortfolioData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [liveCustomization, setLiveCustomization] =
    useState<SiteCustomization>(DEFAULT_CUSTOMIZATION);

  const fetchPortfolio = useCallback(async () => {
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
    } catch {
      setLoadError('Unable to retrieve portfolio ledger.');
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
      setPath(window.location.pathname === '/admin' ? '/admin' : '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleNavigate = useCallback((nextPath: string) => {
    const normalized = nextPath === '/admin' ? '/admin' : '/';
    if (window.location.pathname !== normalized) {
      window.history.pushState({}, '', normalized);
    }
    setPath(normalized);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  return (
    <>
      <NavBar
        currentPath={path}
        onNavigate={handleNavigate}
        customization={liveCustomization}
      />
      {path === '/admin' ? (
        <AdminPage
          onNavigate={handleNavigate}
          onPortfolioUpdated={fetchPortfolio}
          onPreviewCustomization={setLiveCustomization}
        />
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
