import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import {
  PortfolioLoaderScreen,
  saveLoaderThemeCache,
} from './components/PortfolioLoaderScreen';
import { SoundToggleButton } from './components/SoundToggleButton';
import { useGlobalTactileDelegation } from './hooks/useTactile';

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
  const [loaderDismissed, setLoaderDismissed] = useState<boolean>(() => isAdminPath() || window.location.pathname === '/resume');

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
        const json = (await res.json()) as {
          activeVersion?: string;
          customization?: { primaryBg?: string; secondaryBg?: string; accentColor?: string };
          customizationV2?: {
            colors?: {
              bgColor?: string;
              inkColor?: string;
              accentColor?: string;
              surfaceColor?: string;
              ballPrimaryColor?: string;
              ballSecondaryColor?: string;
              ballAccentColor?: string;
            };
          };
        };
        const nextVer: PortfolioVersion = json.activeVersion === 'v2' ? 'v2' : 'v1';
        if (nextVer === 'v2' && json.customizationV2?.colors?.bgColor) {
          const c = json.customizationV2.colors;
          const spherePalette = [
            c.ballPrimaryColor,
            c.ballSecondaryColor,
            c.ballAccentColor,
            c.accentColor,
          ].filter((v): v is string => Boolean(v));
          saveLoaderThemeCache({
            bg: c.bgColor || '#161616',
            ink: c.inkColor || '#ededed',
            accent: c.accentColor || '#ff6100',
            surface: c.surfaceColor,
            spherePalette: spherePalette.length > 0 ? spherePalette : undefined,
            version: 'v2',
          });
        } else if (json.customization?.primaryBg) {
          saveLoaderThemeCache({
            bg: json.customization.primaryBg,
            ink: json.customization.secondaryBg || '#F5EFEA',
            accent: json.customization.accentColor || '#D96B43',
            version: 'v1',
          });
        }
        setActiveVersion(nextVer);
        return;
      }
    } catch {
      // Fall back to v1 if initial probe fails
    }
    setActiveVersion((prev) => prev ?? 'v1');
  }, []);

  useGlobalTactileDelegation();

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
    return !loaderDismissed ? (
      <PortfolioLoaderScreen
        variant={previewOverride === 'v2' ? 'ballpit' : undefined}
        onFadeComplete={() => setLoaderDismissed(true)}
      />
    ) : null;
  }

  const effectiveVersion: PortfolioVersion = onAdminRoute
    ? adminUiOverride ?? activeVersion
    : previewOverride ?? activeVersion;

  return (
    <>
      {!loaderDismissed && !onAdminRoute && (
        <PortfolioLoaderScreen
          variant={effectiveVersion === 'v2' ? 'ballpit' : 'bar'}
          onFadeComplete={() => setLoaderDismissed(true)}
        />
      )}
      <Suspense fallback={null}>
        {!onAdminRoute && <SoundToggleButton />}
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
    </>
  );
};

export default App;
