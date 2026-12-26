import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/archivo-black/400.css';
import '@fontsource/space-mono/400.css';
import '@fontsource/space-mono/700.css';
import '../../v2/styles/tokens.css';
import '../../v2/styles/app.css';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import type { PortfolioDataResponse } from '../../lib/types';
import {
  DEFAULT_SITE_CUSTOMIZATION,
  DEFAULT_SLIDE_ORDER,
  THEME_PRESETS,
  type SiteCustomizationConfig,
  type SlideId,
} from '../../v2/shared/customization';
import { getV2CustomizationCssVars } from '../../v2/lib/customization';
import { AcademicsPage } from '../../v2/pages/AcademicsPage';
import { CredentialsPage } from '../../v2/pages/CredentialsPage';
import { HomePage, type V2HomePreviewProps } from '../../v2/pages/HomePage';
import { ProjectsPage } from '../../v2/pages/ProjectsPage';
import { ResumePage } from '../../v2/pages/ResumePage';
import { SkillsPage } from '../../v2/pages/SkillsPage';
import { soundEngine } from '../../v3_3/audio/soundEngine';
import type { PocketPlateId } from '../settings/pocketSettings';

export interface PocketV2BannerProps {
  plateId: PocketPlateId;
  data: PortfolioDataResponse | null;
  loading: boolean;
  error: string | null;
  visible: boolean;
  nightMode?: boolean;
  bannerRect?: { left: number; top: number; width: number; height: number } | null;
  onSelectPlate: (id: PocketPlateId) => void;
  onClose: () => void;
}

function isLightHex(hex?: string): boolean {
  if (!hex || !hex.startsWith('#')) return true;
  const clean = hex.slice(1);
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0');
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45;
}

function mapPlateToSlideIndex(
  plateId: PocketPlateId,
  slideOrder: string[],
  customMap?: Record<string, string>
): number {
  const mappedId = customMap?.[plateId];
  if (mappedId) {
    const exactIdx = slideOrder.indexOf(mappedId);
    if (exactIdx >= 0) return exactIdx;
  }
  const findFirst = (candidates: string[], fallback: number): number => {
    for (const c of candidates) {
      const idx = slideOrder.indexOf(c);
      if (idx >= 0) return idx;
    }
    return Math.max(0, Math.min(slideOrder.length - 1, fallback));
  };
  switch (plateId) {
    case 'profile':
      return findFirst(['bio'], 0);
    case 'projects':
      return findFirst(['projects'], 2);
    case 'certifications':
      return findFirst(['credentials'], 4);
    case 'education':
      return findFirst(['academics', 'experience'], 3);
    case 'skills':
      return findFirst(['experience', 'skills', 'manifesto'], 1);
    case 'resume':
      return findFirst(['resume', 'contact'], 5);
    default:
      return 0;
  }
}

interface InnerRouterProps {
  previewProps: V2HomePreviewProps;
  visible: boolean;
  onClose: () => void;
  registerOuterBack?: (fn: (() => void) | null) => void;
}

const EmbeddedV2RouterShell: React.FC<InnerRouterProps> = ({
  previewProps,
  visible,
  onClose,
  registerOuterBack,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const innerDismissRef = useRef<(() => boolean) | null>(null);

  // When island plate changes externally or banner closes/opens, return to turntable root
  useEffect(() => {
    if (location.pathname !== '/') {
      navigate('/', { replace: true });
    }
  }, [previewProps.slideIndex, previewProps.resetSignal]);

  const stepBackOrClose = useCallback(() => {
    soundEngine.playMenuClick();
    if (innerDismissRef.current?.()) {
      return;
    }
    if (location.pathname !== '/') {
      navigate('/');
      return;
    }
    onClose();
  }, [location.pathname, navigate, onClose]);

  useEffect(() => {
    registerOuterBack?.(stepBackOrClose);
    return () => registerOuterBack?.(null);
  }, [registerOuterBack, stepBackOrClose]);

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        stepBackOrClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, false);
    return () => window.removeEventListener('keydown', onKeyDown, false);
  }, [visible, stepBackOrClose]);

  const hydratedPreviewProps = useMemo<V2HomePreviewProps>(
    () => ({
      ...previewProps,
      registerDismissStep: (fn) => {
        innerDismissRef.current = fn;
      },
    }),
    [previewProps]
  );

  const v2Custom =
    (previewProps.data.customization as typeof DEFAULT_SITE_CUSTOMIZATION | undefined) ??
    DEFAULT_SITE_CUSTOMIZATION;
  const subpageVars = useMemo(
    () => getV2CustomizationCssVars(v2Custom) as React.CSSProperties,
    [v2Custom]
  );

  return (
    <div className="v34-embedded-v2-scope" style={subpageVars}>
      {/* Compact Top-Right Screen Frame Controls (Back to Slides / Close TV Banner) */}
      <div
        style={{
          position: 'absolute',
          top: 10,
          right: 12,
          zIndex: 95,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
        }}
      >
        {location.pathname !== '/' && (
          <button
            type="button"
            onClick={() => {
              soundEngine.playMenuClick();
              navigate('/');
            }}
            style={{
              height: 28,
              padding: '0 11px',
              borderRadius: 999,
              border: '1.5px solid var(--color-ink)',
              background: 'var(--color-surface)',
              color: 'var(--color-ink)',
              fontFamily: 'var(--font-mono)',
              fontSize: 11,
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 3px 10px rgba(0,0,0,0.14)',
            }}
          >
            ← Back to Slides
          </button>
        )}
        <button
          type="button"
          aria-label="Back to slide or return to islands"
          title="Back to slide / Return to islands (Esc)"
          onClick={stepBackOrClose}
          style={{
            width: 28,
            height: 28,
            borderRadius: 999,
            border: '1.5px solid var(--color-ink)',
            background: 'var(--color-surface)',
            color: 'var(--color-ink)',
            fontWeight: 800,
            fontSize: 15,
            lineHeight: 1,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            boxShadow: '0 3px 10px rgba(0,0,0,0.14)',
          }}
        >
          ×
        </button>
      </div>

      <Routes>
        <Route path="/" element={<HomePage previewProps={hydratedPreviewProps} />} />
        <Route
          path="/projects"
          element={
            <div className="v34-embedded-subpage-scroll">
              <ProjectsPage />
            </div>
          }
        />
        <Route
          path="/academics"
          element={
            <div className="v34-embedded-subpage-scroll">
              <AcademicsPage />
            </div>
          }
        />
        <Route
          path="/credentials"
          element={
            <div className="v34-embedded-subpage-scroll">
              <CredentialsPage />
            </div>
          }
        />
        <Route
          path="/skills"
          element={
            <div className="v34-embedded-subpage-scroll">
              <SkillsPage />
            </div>
          }
        />
        <Route
          path="/resume"
          element={
            <div className="v34-embedded-subpage-scroll">
              <ResumePage />
            </div>
          }
        />
        <Route path="*" element={<HomePage previewProps={hydratedPreviewProps} />} />
      </Routes>
    </div>
  );
};

/**
 * Live Portfolio-V2 Interactive Exhibition Inside the V3.4 3D World-Space Banner:
 * Renders authentic V2 (`HomePage` + clickable subpages, rotary dial & weather effects)
 * inside the elevated 3D exhibition screen bezel — with physics balls, Hammer, and Oni
 * battle disabled per V3.4 architecture.
 */
export const PocketV2Banner: React.FC<PocketV2BannerProps> = ({
  plateId,
  data,
  loading,
  error,
  visible,
  nightMode = false,
  bannerRect,
  onClose,
}) => {
  const normalizedData = useMemo<PortfolioDataResponse>(() => {
    const baseV2 = (data?.customizationV2 ?? data?.customization ?? DEFAULT_SITE_CUSTOMIZATION) as unknown as SiteCustomizationConfig;
    let resolvedV2: SiteCustomizationConfig = baseV2;
    if (nightMode && isLightHex(baseV2.colors?.bgColor)) {
      resolvedV2 = {
        ...baseV2,
        colors: {
          ...THEME_PRESETS['nocturne-dark'].colors,
          accentColor: baseV2.colors?.accentColor || THEME_PRESETS['nocturne-dark'].colors.accentColor,
        },
      };
    }
    const compatV2 = resolvedV2 as unknown as NonNullable<PortfolioDataResponse['customization']>;
    return {
      ...(data ?? {
        profile: null,
        cgpaHistory: [],
        certificates: [],
        projects: [],
      }),
      customization: compatV2,
      customizationV2: compatV2,
    };
  }, [data, nightMode]);

  const outerBackFnRef = useRef<(() => void) | null>(null);
  const [resetSignal, setResetSignal] = useState(0);
  useEffect(() => {
    setResetSignal((n) => n + 1);
  }, [plateId, visible]);

  const v3Layout = normalizedData.customization?.layout as
    | {
        v3SlideOrder?: SlideId[];
        slideOrder?: SlideId[];
        v3IslandSlideMap?: Record<string, string>;
      }
    | undefined;

  const slideOrder = useMemo<SlideId[]>(() => {
    const rawV3 = v3Layout?.v3SlideOrder;
    const rawV2 = v3Layout?.slideOrder;
    if (Array.isArray(rawV3) && rawV3.length >= 2) return rawV3;
    if (Array.isArray(rawV2) && rawV2.length >= 2) return rawV2;
    return [...DEFAULT_SLIDE_ORDER];
  }, [v3Layout]);

  const slideIndex = useMemo(
    () => mapPlateToSlideIndex(plateId, slideOrder, v3Layout?.v3IslandSlideMap),
    [plateId, slideOrder, v3Layout?.v3IslandSlideMap]
  );

  const frameSize = useMemo(
    () => ({
      width: Math.max(320, Math.round(bannerRect?.width ?? 980)),
      height: Math.max(220, Math.round(bannerRect?.height ?? 560)),
    }),
    [bannerRect?.width, bannerRect?.height]
  );

  return (
    <div
      className={`v2p-banner-dock${visible ? ' is-visible' : ''}${bannerRect ? ' is-screen-aligned' : ''}`}
      role={visible ? 'dialog' : undefined}
      aria-modal={visible ? true : undefined}
      aria-hidden={!visible}
      aria-label="Live Portfolio V2 Exhibition Banner"
      style={
        visible
          ? undefined
          : {
              opacity: 0,
              visibility: 'hidden',
              pointerEvents: 'none',
            }
      }
      onClick={() => {
        if (!visible) return;
        if (outerBackFnRef.current) outerBackFnRef.current();
        else onClose();
      }}
    >
      <div
        className="v2p-banner-panel v2s-shell"
        style={
          bannerRect
            ? {
                position: 'fixed',
                left: `${bannerRect.left}px`,
                top: `${bannerRect.top}px`,
                width: `${bannerRect.width}px`,
                height: `${bannerRect.height}px`,
                maxWidth: 'none',
                maxHeight: 'none',
                margin: 0,
                padding: 0,
                overflow: 'visible',
                borderRadius: '10px',
              }
            : {
                width: 'min(92vw, 1080px)',
                height: 'min(78vh, 640px)',
                padding: 0,
                overflow: 'visible',
                borderRadius: '10px',
              }
        }
        onClick={(e) => e.stopPropagation()}
      >
        {loading && !data ? (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'grid',
              placeItems: 'center',
              fontFamily: 'var(--font-mono)',
              fontSize: 13,
              background: '#ededed',
              color: '#171717',
            }}
          >
            Loading Portfolio V2 Experience...
          </div>
        ) : error && !data ? (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              background: '#ededed',
              color: '#b91c1c',
            }}
          >
            <p style={{ margin: 0, fontWeight: 700 }}>{error}</p>
            <button type="button" onClick={onClose} style={{ padding: '6px 14px', cursor: 'pointer' }}>
              Return to Islands
            </button>
          </div>
        ) : (
          <MemoryRouter initialEntries={['/']}>
            <EmbeddedV2RouterShell
              visible={visible}
              registerOuterBack={(fn) => {
                outerBackFnRef.current = fn;
              }}
              previewProps={{
                data: normalizedData as unknown as V2HomePreviewProps['data'],
                slideIndex,
                showIntro: false,
                embeddedBanner: true,
                resetSignal,
                useV3SlideOrder: slideOrder,
                viewportSize: frameSize,
                onCloseEmbedded: onClose,
              }}
              onClose={onClose}
            />
          </MemoryRouter>
        )}
      </div>
    </div>
  );
};
