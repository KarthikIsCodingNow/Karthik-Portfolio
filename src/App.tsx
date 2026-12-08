import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';

const V1App = lazy(() => import('./V1App'));
const V2App = lazy(() => import('./v2/V2App'));

type PortfolioVersion = 'v1' | 'v2';

function readQueryOverride(param: string): PortfolioVersion | null {
  const val = new URLSearchParams(window.location.search).get(param);
  return val === 'v1' || val === 'v2' ? val : null;
}

function isAdminPath(): boolean {
  const p = window.location.pathname;
  return p === '/admin' || p.startsWith('/admin/');
}

export const App: React.FC = () => {
  const [activeVersion, setActiveVersion] = useState<PortfolioVersion | null>(() => {
    const preview = readQueryOverride('preview');
    const adminUi = isAdminPath() ? readQueryOverride('admin') : null;
    return adminUi || preview || null;
  });
  const [adminUiOverride, setAdminUiOverride] = useState<PortfolioVersion | null>(() =>
    readQueryOverride('admin')
  );
  const [previewOverride, setPreviewOverride] = useState<PortfolioVersion | null>(() =>
    readQueryOverride('preview')
  );
  const [onAdminRoute, setOnAdminRoute] = useState<boolean>(() => isAdminPath());

  const syncLocationState = useCallback(() => {
    setOnAdminRoute(isAdminPath());
    setPreviewOverride(readQueryOverride('preview'));
    const adminParam = readQueryOverride('admin');
    if (adminParam) setAdminUiOverride(adminParam);
  }, []);

  const fetchActiveVersion = useCallback(async () => {
    try {
      const res = await fetch('/data/portfolio.json', { cache: 'no-store' });
      if (res.ok) {
        const json = (await res.json()) as { activeVersion?: string };
        setActiveVersion(json.activeVersion === 'v2' ? 'v2' : 'v1');
        return;
      }
    } catch {
      // Fall back to v1 if initial probe fails
    }
    setActiveVersion((prev) => prev ?? 'v1');
  }, []);

  useEffect(() => {
    void fetchActiveVersion();
  }, [fetchActiveVersion]);

  useEffect(() => {
    const origPushState = window.history.pushState.bind(window.history);
    const origReplaceState = window.history.replaceState.bind(window.history);
    const notify = () => syncLocationState();

    window.history.pushState = (...args) => {
      origPushState(...args);
      notify();
    };
    window.history.replaceState = (...args) => {
      origReplaceState(...args);
      notify();
    };
    window.addEventListener('popstate', notify);
    return () => {
      window.history.pushState = origPushState;
      window.history.replaceState = origReplaceState;
      window.removeEventListener('popstate', notify);
    };
  }, [syncLocationState]);

  const handleVersionSaved = useCallback(async (nextVersion: PortfolioVersion) => {
    setActiveVersion(nextVersion);
  }, []);

  const handleSwitchAdminUi = useCallback((ui: PortfolioVersion) => {
    setAdminUiOverride(ui);
    const url = new URL(window.location.href);
    url.searchParams.set('admin', ui);
    window.history.replaceState({}, '', `${url.pathname}${url.search}`);
  }, []);

  if (!activeVersion) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          fontSize: '12px',
          letterSpacing: '0.12em',
        }}
      >
        LOADING PORTFOLIO...
      </div>
    );
  }

  const effectiveVersion: PortfolioVersion = onAdminRoute
    ? adminUiOverride ?? activeVersion
    : previewOverride ?? activeVersion;

  return (
    <Suspense
      fallback={
        <div
          style={{
            minHeight: '100vh',
            display: 'grid',
            placeItems: 'center',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: '12px',
            letterSpacing: '0.12em',
          }}
        >
          LOADING PORTFOLIO...
        </div>
      }
    >
      {effectiveVersion === 'v2' ? (
        <V2App
          activeVersion={activeVersion}
          onVersionSaved={handleVersionSaved}
          onSwitchAdminUi={handleSwitchAdminUi}
        />
      ) : (
        <V1App
          activeVersion={activeVersion}
          onVersionSaved={handleVersionSaved}
          onSwitchAdminUi={handleSwitchAdminUi}
        />
      )}
    </Suspense>
  );
};

export default App;
