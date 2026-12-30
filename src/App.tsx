import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import {
  PortfolioLoaderScreen,
  saveLoaderThemeCache,
  type LoaderNumberFont,
  type LoaderNumberPosition,
  type V2LoaderMode,
} from './components/PortfolioLoaderScreen';
import { SoundToggleButton } from './components/SoundToggleButton';
import { useGlobalTactileDelegation } from './hooks/useTactile';

const V1App = lazy(() => import('./V1App'));
const V2App = lazy(() => import('./v2/V2App'));
const V3App = lazy(() => import('./V3App'));

type PortfolioVersion = 'v1' | 'v2' | 'v3';
type AdminUiVersion = 'v1' | 'v2';
type V3Iteration = 'v3.1' | 'v3.2' | 'v3.3' | 'v3.4';

function readQueryOverride(param: string): PortfolioVersion | null {
  const val = new URLSearchParams(window.location.search).get(param);
  return val === 'v1' || val === 'v2' || val === 'v3' ? val : null;
}

function readAdminQueryOverride(): AdminUiVersion | null {
  const val = new URLSearchParams(window.location.search).get('admin');
  return val === 'v1' || val === 'v2' ? val : null;
}

function readV3QueryOverride(): V3Iteration | null {
  const val = new URLSearchParams(window.location.search).get('preview');
  return val === 'v3.1' || val === 'v3.2' || val === 'v3.3' || val === 'v3.4'
    ? val
    : null;
}

function isSkiesPath(): boolean {
  const p = window.location.pathname;
  return p === '/skies' || p.startsWith('/skies/');
}

function isAdminPath(): boolean {
  const p = window.location.pathname;
  return p === '/admin' || p.startsWith('/admin/');
}

export const App: React.FC = () => {
  const [activeVersion, setActiveVersion] = useState<PortfolioVersion | null>(() => {
    const preview = readQueryOverride('preview');
    const adminUi = isAdminPath() ? readAdminQueryOverride() : null;
    return adminUi || preview || null;
  });
  const [adminUiOverride, setAdminUiOverride] = useState<AdminUiVersion | null>(() =>
    readAdminQueryOverride()
  );
  const [previewOverride, setPreviewOverride] = useState<PortfolioVersion | null>(() =>
    readQueryOverride('preview')
  );
  const [v3PreviewOverride, setV3PreviewOverride] = useState<V3Iteration | null>(() =>
    readV3QueryOverride()
  );
  const [onAdminRoute, setOnAdminRoute] = useState<boolean>(() => isAdminPath());
  const [onSkiesRoute, setOnSkiesRoute] = useState<boolean>(() => isSkiesPath());
  const [loaderDismissed, setLoaderDismissed] = useState<boolean>(
    () =>
      isAdminPath() ||
      window.location.pathname === '/resume' ||
      isSkiesPath() ||
      readQueryOverride('preview') === 'v3' ||
      readV3QueryOverride() !== null
  );

  const syncLocationState = useCallback(() => {
    const admin = isAdminPath();
    const skies = isSkiesPath();
    const v3Preview = readV3QueryOverride();
    const preview = readQueryOverride('preview');
    setOnAdminRoute(admin);
    setOnSkiesRoute(skies);
    setPreviewOverride(preview);
    setV3PreviewOverride(v3Preview);
    if (skies || preview === 'v3' || v3Preview !== null) {
      setLoaderDismissed(true);
    }
    const adminParam = readAdminQueryOverride();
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
              loaderBgColor?: string;
            };
            layout?: {
              v2LoaderMode?: V2LoaderMode;
              loaderNumberPosition?: LoaderNumberPosition;
              loaderNumberPlacement?: LoaderNumberPosition;
              loaderNumberFont?: LoaderNumberFont;
              loaderShowLogoAnimation?: boolean;
              loaderWaterBlurPx?: number;
              loaderNumberSizePx?: number;
              loaderNumberRotation?: number;
              loaderNumberColor?: string;
              loaderLogoScale?: number;
              loaderLogoRotation?: number;
              loaderLogoColor?: string;
              loaderLogoX?: number;
              loaderLogoY?: number;
              useHanddrawnBalls?: boolean;
              spheresRenderStyle?: '2d' | '3d';
            };
            assets?: {
              customBallSprites?: string[];
            };
          };
        };
        const nextVer: PortfolioVersion =
          json.activeVersion === 'v3' ? 'v3' : json.activeVersion === 'v2' ? 'v2' : 'v1';
        const commonLoaderPos = json.customizationV2?.layout?.loaderNumberPosition ?? 'center';
        const commonLoaderPlacement = json.customizationV2?.layout?.loaderNumberPlacement ?? 'bottom-right';
        const commonLoaderFont = json.customizationV2?.layout?.loaderNumberFont ?? 'helvetica';
        if (nextVer === 'v2' && json.customizationV2?.colors?.bgColor) {
          const c = json.customizationV2.colors;
          const l = json.customizationV2.layout;
          const v2LoaderMode: V2LoaderMode =
            l?.v2LoaderMode ?? (l?.spheresRenderStyle === '2d' ? 'balls-2d' : 'liquid');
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
            v2LoaderMode,
            loaderNumberPosition: commonLoaderPos,
            loaderNumberPlacement: commonLoaderPlacement,
            loaderNumberFont: commonLoaderFont,
            loaderShowLogoAnimation: l?.loaderShowLogoAnimation ?? true,
            loaderWaterBlurPx: l?.loaderWaterBlurPx ?? 1.8,
            loaderNumberSizePx: l?.loaderNumberSizePx ?? 216,
            loaderNumberRotation: l?.loaderNumberRotation ?? 0,
            loaderNumberColor: l?.loaderNumberColor ?? '',
            loaderBgColor: c.loaderBgColor ?? '',
            loaderLogoScale: l?.loaderLogoScale ?? 1,
            loaderLogoRotation: l?.loaderLogoRotation ?? 0,
            loaderLogoColor: l?.loaderLogoColor ?? '',
            loaderLogoX: l?.loaderLogoX ?? 50,
            loaderLogoY: l?.loaderLogoY ?? 48,
            useHanddrawnBalls: l?.useHanddrawnBalls ?? true,
            customBallSprites: json.customizationV2?.assets?.customBallSprites,
          });
        } else if (nextVer === 'v1' && json.customization?.primaryBg) {
          saveLoaderThemeCache({
            bg: json.customization.primaryBg,
            ink: json.customization.secondaryBg || '#F5EFEA',
            accent: json.customization.accentColor || '#D96B43',
            version: 'v1',
            loaderNumberPosition: commonLoaderPos,
            loaderNumberFont: commonLoaderFont,
          });
        } else if (nextVer === 'v3') {
          saveLoaderThemeCache({
            bg: '#a2e7ec',
            ink: '#16333d',
            accent: '#f6d438',
            version: 'v3',
            loaderNumberPosition: commonLoaderPos,
            loaderNumberFont: commonLoaderFont,
          });
          setLoaderDismissed(true);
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

  const handleSwitchAdminUi = useCallback((ui: AdminUiVersion) => {
    setAdminUiOverride(ui);
    const url = new URL(window.location.href);
    url.searchParams.set('admin', ui);
    window.history.replaceState({}, '', `${url.pathname}${url.search}`);
  }, []);

  if (!onAdminRoute && (onSkiesRoute || v3PreviewOverride !== null || previewOverride === 'v3')) {
    return (
      <Suspense fallback={null}>
        <V3App iteration={v3PreviewOverride ?? 'v3.4'} />
      </Suspense>
    );
  }

  if (!activeVersion) {
    return !loaderDismissed ? (
      <PortfolioLoaderScreen
        variant={previewOverride === 'v2' ? 'ballpit' : undefined}
        onFadeComplete={() => setLoaderDismissed(true)}
      />
    ) : null;
  }

  if (!onAdminRoute && !previewOverride && activeVersion === 'v3') {
    return (
      <Suspense fallback={null}>
        <V3App iteration="v3.4" />
      </Suspense>
    );
  }

  const effectiveAdminUi: AdminUiVersion =
    adminUiOverride ?? (activeVersion === 'v1' ? 'v1' : 'v2');
  const effectiveVersion: AdminUiVersion = onAdminRoute
    ? effectiveAdminUi
    : previewOverride === 'v2'
    ? 'v2'
    : previewOverride === 'v1'
    ? 'v1'
    : activeVersion === 'v2'
    ? 'v2'
    : 'v1';

  return (
    <>
      {!loaderDismissed && !onAdminRoute && (
        <PortfolioLoaderScreen
          variant={effectiveVersion === 'v2' ? 'ballpit' : 'bar'}
          onFadeComplete={() => setLoaderDismissed(true)}
        />
      )}
      <Suspense fallback={null}>
        {!onAdminRoute && (
          <SoundToggleButton
            style={
              effectiveVersion === 'v1'
                ? { top: 'auto', bottom: '18px', right: '18px' }
                : undefined
            }
          />
        )}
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
