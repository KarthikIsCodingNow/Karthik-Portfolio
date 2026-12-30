import {
  animate,
  AnimatePresence,
  motion,
  MotionConfig,
  useMotionValue,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'framer-motion';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  BUILTIN_SLIDE_BITMAP_ICONS,
  DEFAULT_BUILTIN_SLIDE_DOODLES,
  DEFAULT_SLIDE_ORDER,
  resolveBuiltinSlideDefaults,
  type BuiltinSlideId,
  type CustomSlideItem,
  type ObjectListMode,
  type SlideId,
  type SlideMetaConfig,
} from '../shared/customization';
import { AnimatedLogoBadge } from '../../components/AnimatedLogoBadge';
import { BackgroundSpheresCanvas } from '../components/BackgroundSpheresCanvas';
import { LinkedInBrandIcon } from '../components/BrandIcons';
import { HammerCursorOverlay } from '../components/HammerCursorOverlay';
import { HeroNameSequence } from '../../components/HeroNameSequence';
import { preloadBossSprites } from '../lib/bossSprites';
import { Minimap } from '../components/Minimap';
import { OniBossBattle } from '../components/OniBossBattle';
import { PixelBitmapIcon } from '../components/PixelBitmapIcon';
import { PullStringSwitch } from '../components/PullStringSwitch';
import { RotaryDialModal, type RotaryDialItem } from '../components/RotaryDialModal';
import { SkillsAchievementsModal } from '../components/SkillsAchievementsModal';
import { SlideDoodleLayer } from '../components/SlideDoodleLayer';
import { SlideIconGlyph, SlidePresetDecoration } from '../components/SlideVisualDecoration';
import { Tub3DIntroCanvas } from '../components/Tub3DIntroCanvas';
import { WeatherEffectsOverlay } from '../components/WeatherEffectsOverlay';
import { loadProcessedBossSprite } from '../lib/bossSprites';
import {
  clearHeroStickerCollider,
  samplePngStickerMask,
  updateHeroStickerCollider,
} from '../lib/ballCursorBridge';
import { ensureIconContrast } from '../lib/contrastColor';
import {
  applyCustomizationTokens,
  DEFAULT_SITE_CUSTOMIZATION,
  getV2CustomizationCssVars,
} from '../lib/customization';
import { hammerRuntime } from '../lib/ballCursorBridge';
import { applyMagneticDetent1D, applyRubberBand } from '../lib/physicalResistance';
import type { PortfolioDataResponse } from '../lib/types';
import { ResumeSheetPreview } from '../../components/ResumeSheetPreview';
import {
  preloadImagesWithProgress,
  reportLoaderProgress,
} from '../../components/PortfolioLoaderScreen';
import { playUiClick, playUiPop } from '../../utils/soundHaptics';

const SCROLL_PER_STEP = 744;

function clamp(val: number, range: [number, number]): number {
  const [min, max] = range;
  return Math.min(Math.max(val, min), max);
}

function ClipReveal({
  children,
  delay = 0,
  y = 100,
  variant,
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  variant?: 'offset';
}) {
  return (
    <motion.span className="folio-clip-reveal" data-variant={variant}>
      <motion.span
        initial={{ y }}
        animate={{ y: 0 }}
        transition={{
          y: {
            type: 'spring',
            stiffness: 240,
            damping: 32,
            mass: 0.1,
            restSpeed: 1e-4,
            restDelta: 1e-4,
            delay: delay ? delay + 0.2 : 0.2,
          },
        }}
      >
        {children}
      </motion.span>
    </motion.span>
  );
}

function isHexDark(hex?: string): boolean {
  if (!hex) return false;
  const clean = hex.trim().replace('#', '');
  if (clean.length !== 3 && clean.length !== 6) return false;
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum < 0.44;
}

interface TurntableSlotProps {
  slotIndex: number;
  slideId?: string;
  activeIndex: MotionValue<number>;
  stageScale: MotionValue<number>;
  turntableRadius: number;
  thetaStep: number;
  cardWidth: number;
  cardHeight: number;
  variant?: 'default' | 'main' | 'slide';
  label?: string;
  color?: string;
  slideMeta?: SlideMetaConfig;
  isFinale?: boolean;
  fullscreenAll?: boolean;
  doodleEditable?: boolean;
  onMoveDoodle?: (slideId: string, nextX: number, nextY: number) => void;
  onTransformDoodle?: (slideId: string, patch: Partial<SlideMetaConfig>) => void;
  onFocusFrame?: (slotIndex: number) => void;
  onActivate?: () => void;
  slideMultiplier?: number;
  children: ReactNode;
}

function TurntableSlot({
  slotIndex,
  slideId = '',
  activeIndex,
  stageScale,
  turntableRadius,
  thetaStep,
  cardWidth,
  cardHeight,
  variant = 'default',
  label,
  color,
  slideMeta,
  isFinale = false,
  fullscreenAll = false,
  doodleEditable = false,
  onMoveDoodle,
  onTransformDoodle,
  onFocusFrame,
  onActivate,
  slideMultiplier = 1,
  children,
}: TurntableSlotProps) {
  const x = useTransform(activeIndex, (curr) => {
    if (turntableRadius <= 0) return 0;
    const theta = (slotIndex - curr) * thetaStep;
    return turntableRadius * Math.sin(theta);
  });

  const y = useTransform(activeIndex, (curr) => {
    if (turntableRadius <= 0) {
      return (slotIndex - curr) * (cardHeight + 48);
    }
    const theta = (slotIndex - curr) * thetaStep;
    return turntableRadius * (1 - Math.cos(theta));
  });

  const rotate = useTransform(activeIndex, (curr) => {
    if (turntableRadius <= 0) return 0;
    const theta = (slotIndex - curr) * thetaStep;
    return (theta * 180) / Math.PI;
  });

  const opacity = useTransform(activeIndex, (curr) => {
    if (turntableRadius <= 0) {
      const absDelta = Math.abs(slotIndex - curr);
      if (absDelta <= 0.55) return 1;
      if (absDelta >= 0.92) return 0;
      return 1 - (absDelta - 0.55) / 0.37;
    }
    const absTheta = Math.abs((slotIndex - curr) * thetaStep);
    if (absTheta <= 1.25) return 1;
    if (absTheta >= 1.7) return 0;
    return 1 - (absTheta - 1.25) / (1.7 - 1.25);
  });

  const zIndex = useTransform(activeIndex, (curr) =>
    Math.round(50 - Math.abs(slotIndex - curr) * 5)
  );

  const inverseScale = useTransform(stageScale, (s) => 1 / s);
  const labelTop = useTransform(stageScale, (s) => -28 / s);

  // Dolly-Zoom Physics:
  // As the card turns off-center, the card shrinks while text scales up dramatically;
  // As the card settles into viewer POV, the card magnifies while text zooms down cleanly to 1.0 full legibility!
  const dollyScale = useTransform(activeIndex, (curr) => {
    const dist = clamp(Math.abs(curr - slotIndex), [0, 0.72]);
    const t = Math.sin((dist / 0.72) * (Math.PI / 2));
    return 1 + t * 0.85 * slideMultiplier;
  });

  const compactRatio = clamp(cardWidth / 1200, [0.42, 1]);
  const dollyX = useTransform(activeIndex, (curr) => {
    const delta = slotIndex - curr;
    return delta * 150 * slideMultiplier * compactRatio;
  });
  const [slotHovered, setSlotHovered] = useState(false);

  const handleClick = () => {
    const curr = activeIndex.get();
    if (Math.abs(curr - slotIndex) > 0.35) {
      onFocusFrame?.(slotIndex);
      return;
    }
    onActivate?.();
  };

  const metaRecord = slideMeta;
  const displayLabel = metaRecord?.label?.trim() || label;
  const resolvedSurfaceColor = metaRecord?.bgColor?.trim() || color;
  const surfaceIsDark = resolvedSurfaceColor?.startsWith('#') ? isHexDark(resolvedSurfaceColor) : false;
  const finaleLabelOpacity = useTransform(activeIndex, (curr) => {
    if (!isFinale && !fullscreenAll) return 1;
    const dist = Math.abs(curr - slotIndex);
    return dist < 0.25 ? clamp(dist / 0.25, [0, 1]) : 1;
  });

  const innerContent = (
    <>
      {displayLabel && !metaRecord?.hideLabel && (
        <motion.div
          className="folio-label"
          style={{ scale: inverseScale, top: labelTop, opacity: finaleLabelOpacity }}
        >
          {displayLabel}
        </motion.div>
      )}
      <div
        className="folio-sheet-surface"
        data-sheet="true"
        style={resolvedSurfaceColor ? { background: resolvedSurfaceColor } : undefined}
        onFocus={() => onFocusFrame?.(slotIndex)}
        onMouseDown={(e) => e.preventDefault()}
      >
        {!metaRecord?.hideDecoration && (
          <SlidePresetDecoration
            element={metaRecord?.element}
            accentColor={metaRecord?.accentColor || 'var(--color-accent)'}
          />
        )}
        {!metaRecord?.hideIcon &&
          !(metaRecord?.doodleUrl && metaRecord?.doodleAsIcon) &&
          metaRecord?.icon &&
          metaRecord.icon !== 'none' && (
            <div style={{ position: 'absolute', top: 32, left: 38, zIndex: 4, pointerEvents: 'none' }}>
              <SlideIconGlyph
                icon={metaRecord.icon}
                size={34}
                color={metaRecord.accentColor || 'var(--color-ink)'}
              />
            </div>
          )}
        {!(slideId === 'manifesto' && !doodleEditable) && (
          variant === 'slide' ? (
            <motion.div
              style={{
                position: 'absolute',
                inset: 0,
                pointerEvents: doodleEditable ? 'auto' : 'none',
                scale: dollyScale,
                x: dollyX,
                transformOrigin: 'center center',
                zIndex: doodleEditable ? 25 : 6,
              }}
            >
              <SlideDoodleLayer
                slideId={slideId}
                meta={metaRecord}
                baseSizePx={Math.max(96, Math.round(cardWidth * 0.16))}
                surfaceIsDark={surfaceIsDark}
                editable={doodleEditable}
                parentHovered={slotHovered}
                onMove={onMoveDoodle}
                onTransform={onTransformDoodle}
              />
            </motion.div>
          ) : (
            <SlideDoodleLayer
              slideId={slideId}
              meta={metaRecord}
              baseSizePx={Math.max(96, Math.round(cardWidth * 0.16))}
              surfaceIsDark={surfaceIsDark}
              editable={doodleEditable}
              parentHovered={slotHovered}
              onMove={onMoveDoodle}
              onTransform={onTransformDoodle}
            />
          )
        )}
        {metaRecord?.extraCtaText?.trim() && (
          metaRecord.extraCtaUrl?.trim() ? (
            <a
              href={metaRecord.extraCtaUrl.trim()}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              style={{
                position: 'absolute',
                right: 32,
                bottom: 24,
                zIndex: 8,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '7px 14px',
                borderRadius: 999,
                border: '1.5px solid var(--color-ink)',
                background: metaRecord.accentColor || 'var(--color-accent)',
                color: 'var(--color-ink)',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.82rem',
                fontWeight: 700,
                textDecoration: 'none',
              }}
            >
              <span>{metaRecord.extraCtaText.trim()}</span>
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          ) : (
            <span
              style={{
                position: 'absolute',
                right: 32,
                bottom: 24,
                zIndex: 8,
                padding: '6px 12px',
                borderRadius: 999,
                border: '1.5px solid var(--color-ink)',
                background: 'var(--color-surface)',
                color: 'var(--color-ink)',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.8rem',
              }}
            >
              {metaRecord.extraCtaText.trim()}
            </span>
          )
        )}
        {variant === 'slide' ? (
          <motion.div
            className="folio-contents"
            style={{ justifyContent: 'center', scale: dollyScale, x: dollyX }}
          >
            {children}
          </motion.div>
        ) : (
          children
        )}
      </div>
    </>
  );

  if (onActivate) {
    return (
      <motion.div
        className="folio-turntable-slot"
        style={{ x, y, rotate, opacity, zIndex, width: cardWidth, height: cardHeight }}
      >
        <button
          type="button"
          className="folio-frame"
          data-variant={variant}
          style={{
            width: cardWidth,
            height: cardHeight,
            background: 'none',
            border: 'none',
            padding: 0,
            textAlign: 'left',
            cursor: 'pointer',
          }}
          aria-label={label}
          onClick={handleClick}
          onMouseEnter={() => setSlotHovered(true)}
          onMouseLeave={() => setSlotHovered(false)}
          onFocus={() => onFocusFrame?.(slotIndex)}
          onMouseDown={(e) => e.preventDefault()}
        >
          {innerContent}
        </button>
      </motion.div>
    );
  }

  return (
    <motion.div
      className="folio-turntable-slot"
      style={{ x, y, rotate, opacity, zIndex, width: cardWidth, height: cardHeight }}
    >
      <div
        className="folio-frame"
        data-variant={variant}
        style={{ width: cardWidth, height: cardHeight }}
        onMouseEnter={() => setSlotHovered(true)}
        onMouseLeave={() => setSlotHovered(false)}
        onClick={() => {
          const curr = activeIndex.get();
          if (Math.abs(curr - slotIndex) > 0.35) onFocusFrame?.(slotIndex);
        }}
      >
        {innerContent}
      </div>
    </motion.div>
  );
}

function ContactCorner({
  label,
  icon,
  position,
  href,
}: {
  label: string;
  icon: ReactNode;
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  href: string;
}) {
  const [hovered, setHovered] = useState(false);

  const innerStack = (
    <div className="folio-corner-stack" aria-hidden="true">
      <MotionConfig transition={{ type: 'spring', stiffness: 280, damping: 32 }}>
        <motion.span animate={{ y: hovered ? -78 : 0, opacity: hovered ? 0 : 1 }}>
          {icon}
        </motion.span>
        <motion.span animate={{ y: hovered ? 0 : 78, opacity: hovered ? 1 : 0 }}>
          {label}
        </motion.span>
      </MotionConfig>
    </div>
  );

  if (!href) {
    return (
      <span
        data-position={position}
        className="folio-corner-link"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        title={`Missing ${label} URL`}
        aria-label={label}
      >
        {innerStack}
      </span>
    );
  }
  return (
    <a
      href={href}
      data-position={position}
      target="_blank"
      rel="noopener noreferrer"
      className="folio-corner-link"
      aria-label={label}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
    >
      {innerStack}
    </a>
  );
}

function FinaleFloatItem({
  label,
  icon,
  delaySec = 0,
  href,
  onClick,
}: {
  label: string;
  icon: ReactNode;
  delaySec?: number;
  href?: string;
  onClick?: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const content = (
    <div className="finale-pill-stack">
      <MotionConfig transition={{ type: 'spring', stiffness: 300, damping: 30 }}>
        <motion.span animate={{ y: hovered ? -44 : 0, opacity: hovered ? 0 : 1 }}>
          {icon}
        </motion.span>
        <motion.span animate={{ y: hovered ? 0 : 44, opacity: hovered ? 1 : 0 }}>
          {label}
        </motion.span>
      </MotionConfig>
    </div>
  );

  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="finale-float-pill"
        aria-label={label}
        style={{ animationDelay: `${delaySec}s` }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
      >
        {content}
      </a>
    );
  }

  return (
    <button
      type="button"
      className="finale-float-pill"
      aria-label={label}
      style={{ animationDelay: `${delaySec}s` }}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
    >
      {content}
    </button>
  );
}

export interface V2HomePreviewProps {
  data: PortfolioDataResponse;
  slideIndex?: number;
  showIntro?: boolean;
  viewportSize?: { width: number; height: number };
  embeddedBanner?: boolean;
  resetSignal?: number;
  useV3SlideOrder?: SlideId[];
  editableDoodleSlideId?: string | null;
  onUpdateSlideDoodle?: (slideId: string, patch: Partial<SlideMetaConfig>) => void;
  registerDismissStep?: (fn: (() => boolean) | null) => void;
  onCloseEmbedded?: () => void;
}

export function HomePage({ previewProps }: { previewProps?: V2HomePreviewProps } = {}) {
  const isPreview = Boolean(previewProps);
  const isBannerEmbedded = Boolean(previewProps?.embeddedBanner);
  const [data, setData] = useState<PortfolioDataResponse | null>(() => previewProps?.data ?? null);
  const [loading, setLoading] = useState(!previewProps);
  const [cancelAnimation, setCancelAnimation] = useState(false);
  const [maxScroll, setMaxScroll] = useState(0);
  const [copied, setCopied] = useState(false);
  const [emailHovered, setEmailHovered] = useState(false);
  const [phoneCopiedMsg, setPhoneCopiedMsg] = useState('');
  const [policyOpen, setPolicyOpen] = useState(false);
  const [resumeModalOpen, setResumeModalOpen] = useState(false);
  const [skillsModalOpen, setSkillsModalOpen] = useState(false);
  const [rotaryTarget, setRotaryTarget] = useState<{
    title: string;
    route?: string;
    innerRadius?: number;
    displayMode?: ObjectListMode;
    items: RotaryDialItem[];
  } | null>(null);
  const [manifestoLogoDest, setManifestoLogoDest] = useState<{
    left: number;
    top: number;
    size: number;
  } | null>(null);

  // 3D Darkroom Tub + Pull String Intro state
  const [introActive, setIntroActive] = useState(() =>
    previewProps ? Boolean(previewProps.showIntro) : true
  );
  const [introLaunching, setIntroLaunching] = useState(false);
  const [roomLit, setRoomLit] = useState(false);
  const [burstNonce, setBurstNonce] = useState(0);
  const [resetShardsNonce, setResetShardsNonce] = useState(0);
  const [hammerActive, setHammerActive] = useState(false);
  const [hammerRetired, setHammerRetired] = useState(false);
  const [hammerStartPos, setHammerStartPos] = useState<{ x: number; y: number } | null>(null);
  const [foundHammer, setFoundHammer] = useState(false);
  const [defeatedOni, setDefeatedOni] = useState(false);
  const [skiesVictoryDismissed, setSkiesVictoryDismissed] = useState(false);
  const [bossFightOpen, setBossFightOpen] = useState(false);
  const [bossBlackout, setBossBlackout] = useState(false);
  const [bossFailedDark, setBossFailedDark] = useState(false);
  const [roamerSpot, setRoamerSpot] = useState<
    'top-right' | 'left-mid' | 'right-mid' | 'bottom-right' | 'top-left' | 'bottom-left'
  >('top-right');
  const [roamerVisible, setRoamerVisible] = useState(false);
  const [roamerHammerUrl, setRoamerHammerUrl] = useState('/doodles/hammer.png');
  const [activeSlideId, setActiveSlideId] = useState<string>('bio');
  const [activeSlideIdxState, setActiveSlideIdxState] = useState(0);
  const [viewportDims, setViewportDims] = useState<{ width: number; height: number }>(() => ({
    width:
      previewProps?.viewportSize?.width ??
      (typeof window !== 'undefined' ? window.innerWidth : 1280),
    height:
      previewProps?.viewportSize?.height ??
      (typeof window !== 'undefined' ? window.innerHeight : 720),
  }));

  useEffect(() => {
    const pv = previewProps?.viewportSize;
    if (!pv) return;
    setViewportDims((prev) =>
      prev.width === pv.width && prev.height === pv.height ? prev : { width: pv.width, height: pv.height }
    );
  }, [previewProps?.viewportSize?.width, previewProps?.viewportSize?.height]);

  const rootRef = useRef<HTMLElement | null>(null);
  const centerRattleRef = useRef<HTMLDivElement | null>(null);
  const darkVeilRef = useRef<HTMLDivElement | null>(null);
  const introTimerRef = useRef<number | undefined>(undefined);
  const bossBlackoutTimerRef = useRef<number | undefined>(undefined);
  const introCooldownUntilRef = useRef<number>(0);
  const wheelActiveRef = useRef(false);
  const snapAnimRef = useRef<{ stop: () => void } | null>(null);
  const snapTimerRef = useRef<number | undefined>(undefined);
  const isProgrammaticSnapRef = useRef(false);
  const baseScaleRef = useRef(0.68);
  const emailBtnRef = useRef<HTMLButtonElement | null>(null);
  const heroStickerImgRef = useRef<HTMLImageElement | null>(null);
  const heroStickerMaskRef = useRef<Uint8Array | null>(null);
  const manifestoLogoTargetRef = useRef<HTMLDivElement | null>(null);
  const overscrollAccumRef = useRef(0);
  const overscrollValue = useMotionValue(0);
  const overscrollAnimRef = useRef<{ stop: () => void } | null>(null);
  const scrollVelRef = useRef({ lastPos: 0, lastTs: 0, velPxPerFrame: 0 });
  const lastDragEndedAtRef = useRef(0);
  const stageSwipeRef = useRef({
    active: false,
    dragging: false,
    pointerType: 'mouse',
    startX: 0,
    startY: 0,
    startScroll: 0,
    lastX: 0,
    lastY: 0,
    lastTs: 0,
    velPxPerSec: 0,
  });

  const customization = data?.customization ?? DEFAULT_SITE_CUSTOMIZATION;
  const profile = data?.profile;
  const projects = data?.projects ?? [];
  const certificates = data?.certificates ?? [];
  const cgpaHistory = data?.cgpaHistory ?? [];

  const slideOrder: SlideId[] =
    previewProps?.useV3SlideOrder?.length && previewProps.useV3SlideOrder.length >= 2
      ? previewProps.useV3SlideOrder
      : customization.layout.slideOrder?.length >= 2
        ? customization.layout.slideOrder
        : DEFAULT_SLIDE_ORDER;
  const customSlidesMap = useMemo(() => {
    const m = new Map<string, CustomSlideItem>();
    for (const cs of customization.layout.customSlides ?? []) {
      m.set(cs.id, cs);
    }
    return m;
  }, [customization.layout.customSlides]);

  const totalFrames = slideOrder.length;
  const isPortraitVertical =
    !isBannerEmbedded &&
    (viewportDims.width <= 768 ||
      (viewportDims.height > viewportDims.width &&
        viewportDims.width / Math.max(1, viewportDims.height) < 0.85));
  const isCompactMobile = isPortraitVertical;
  const scrollPerStep = isCompactMobile ? 160 : SCROLL_PER_STEP;
  const rawTurntableRadius = customization.layout.turntableRadius || 2400;
  const thetaStep = ((customization.layout.turntableAngleDeg || 32) * Math.PI) / 180;
  const turntableStiffness = customization.layout.turntableStiffness || 260;
  const turnZoomRatio = customization.layout.turnZoomRatio || 0.78;
  const magneticSnap = customization.layout.magneticSnap ?? true;
  const rawCardWidth = customization.layout.cardWidth || 1200;
  const rawCardHeight = customization.layout.cardHeight || 720;
  const cardWidth = isCompactMobile
    ? Math.min(rawCardWidth, Math.max(300, viewportDims.width - 28))
    : rawCardWidth;
  const cardHeight = isCompactMobile
    ? Math.min(Math.max(rawCardHeight * 0.76, 480), Math.max(500, viewportDims.height - 150))
    : rawCardHeight;
  const turntableRadius = isCompactMobile ? 0 : rawTurntableRadius;
  const enableLandingIntro = customization.layout.enableLandingIntro ?? true;
  const fullscreenSlides = customization.layout.fullscreenSlides ?? false;
  const slideFocusZoomPct = clamp(
    customization.layout.slideFocusZoomPct ?? (fullscreenSlides ? 100 : 74),
    [55, 100]
  );
  const isNearFullscreen = slideFocusZoomPct >= 94;
  const getSettledScale = (base: number, fitScreenScale: number) => {
    const t = clamp((slideFocusZoomPct - 55) / 45, [0, 1]);
    const compactScale = customization.layout.enablePhysicsBalls ? base * 0.96 : base * 0.9;
    return compactScale + (fitScreenScale * 0.94 - compactScale) * t;
  };
  const tubSides = customization.layout.tubSides ?? totalFrames;

  const stageScale = useSpring(0.7, { stiffness: 420, damping: 36, mass: 0.35 });
  const rawIndex = useMotionValue(0);
  const scrollMode = customization.layout.scrollAnimationMode ?? 'normal';
  const isNormalNoRubber = scrollMode === 'normal';

  const activeIndex = useSpring(rawIndex, {
    stiffness:
      scrollMode === 'inertia-glide'
        ? 140
        : scrollMode === 'snap-detent'
          ? 360
          : isCompactMobile
            ? 240
            : turntableStiffness,
    damping:
      scrollMode === 'inertia-glide'
        ? 24
        : scrollMode === 'snap-detent'
          ? 34
          : 32,
    mass: 0.35,
  });
  const scrollProgress = useMotionValue(0);
  const trackerX = useMotionValue(0);
  const { scrollY } = useScroll();

  useEffect(() => {
    if (previewProps) {
      setData(previewProps.data);
      setLoading(false);
      setIntroActive(Boolean(previewProps.showIntro));
      return;
    }
    let active = true;
    fetch('/data/portfolio.json')
      .then(async (res) => {
        if (!res.ok) throw new Error('Failed to load portfolio feed');
        return (await res.json()) as PortfolioDataResponse;
      })
      .then((payload) => {
        if (!active) return;
        const resolvedCustom = payload.customizationV2 ?? payload.customization;
        const normalizedPayload: PortfolioDataResponse = {
          ...payload,
          customization: resolvedCustom,
        };
        setData(normalizedPayload);
        applyCustomizationTokens(resolvedCustom);
        if (resolvedCustom.layout.enableLandingIntro === false) {
          setIntroActive(false);
        }
      })
      .catch(() => {
        if (active) applyCustomizationTokens(DEFAULT_SITE_CUSTOMIZATION);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [previewProps]);

  const triggerIntroExit = () => {
    if (!introActive || introLaunching) return;
    setIntroLaunching(true);
    if (!isPreview) window.scrollTo({ top: 0, behavior: 'auto' });
    rawIndex.jump(0);
    activeIndex.jump(0);
    scrollProgress.jump(0);
    trackerX.jump(0);
    introCooldownUntilRef.current = performance.now() + 920;

    window.clearTimeout(introTimerRef.current);
    introTimerRef.current = window.setTimeout(() => {
      if (!isPreview) window.scrollTo({ top: 0, behavior: 'auto' });
      rawIndex.jump(0);
      activeIndex.jump(0);
      scrollProgress.jump(0);
      trackerX.jump(0);
      setIntroActive(false);
      setIntroLaunching(false);
      setBurstNonce((n) => n + 1);
      const vw = previewProps?.viewportSize?.width ?? window.innerWidth;
      const vh = previewProps?.viewportSize?.height ?? window.innerHeight;
      const fullScreenScale = Math.max(vw / cardWidth, vh / cardHeight);
      stageScale.set(getSettledScale(baseScaleRef.current, fullScreenScale));
    }, 360);
  };

  const tickCount = customization.layout.physicsBallCount || 18;
  const maxTrackPx = Math.max(20, (tickCount - 1) * 10 - 12);

  const previewSlideIdx = previewProps?.slideIndex;
  const resetSignal = previewProps?.resetSignal ?? 0;
  useEffect(() => {
    if (!isPreview) return;
    const clampedIdx = Math.max(0, Math.min(totalFrames - 1, previewSlideIdx ?? 0));
    const ratio = totalFrames > 1 ? clampedIdx / (totalFrames - 1) : 0;
    rawIndex.jump(clampedIdx);
    activeIndex.jump(clampedIdx);
    scrollProgress.set(ratio);
    trackerX.set(ratio * maxTrackPx);
    const sid = slideOrder[clampedIdx];
    if (sid) setActiveSlideId(sid);
    setActiveSlideIdxState(clampedIdx);
    if (isBannerEmbedded) {
      setRotaryTarget(null);
      setResumeModalOpen(false);
      setPolicyOpen(false);
      const vw = previewProps?.viewportSize?.width ?? viewportDims.width;
      const vh = previewProps?.viewportSize?.height ?? viewportDims.height;
      const embedFit = Math.min(vw / cardWidth, vh / cardHeight) * 0.94;
      stageScale.jump(embedFit);
    }
  }, [
    isPreview,
    isBannerEmbedded,
    previewSlideIdx,
    resetSignal,
    totalFrames,
    maxTrackPx,
    slideOrder,
    previewProps?.viewportSize?.width,
    previewProps?.viewportSize?.height,
    viewportDims.width,
    viewportDims.height,
    cardWidth,
    cardHeight,
  ]);

  useEffect(() => {
    if (!previewProps?.registerDismissStep) return;
    previewProps.registerDismissStep(() => {
      if (rotaryTarget) {
        setRotaryTarget(null);
        return true;
      }
      if (skillsModalOpen) {
        setSkillsModalOpen(false);
        return true;
      }
      if (resumeModalOpen) {
        setResumeModalOpen(false);
        return true;
      }
      if (policyOpen) {
        setPolicyOpen(false);
        return true;
      }
      return false;
    });
    return () => previewProps.registerDismissStep?.(null);
  }, [previewProps?.registerDismissStep, rotaryTarget, skillsModalOpen, resumeModalOpen, policyOpen]);

  useEffect(() => {
    if (!isBannerEmbedded) return;
    const onKey = (e: KeyboardEvent) => {
      if (rotaryTarget || skillsModalOpen || resumeModalOpen || policyOpen) return;
      if (e.key === 'ArrowRight') {
        const next = Math.min(totalFrames - 1, activeSlideIdxState + 1);
        const ratio = totalFrames > 1 ? next / (totalFrames - 1) : 0;
        animate(rawIndex, next, { stiffness: 320, damping: 32 });
        scrollProgress.set(ratio);
        trackerX.set(ratio * maxTrackPx);
        const sid = slideOrder[next];
        if (sid) setActiveSlideId(sid);
        setActiveSlideIdxState(next);
      } else if (e.key === 'ArrowLeft') {
        const prev = Math.max(0, activeSlideIdxState - 1);
        const ratio = totalFrames > 1 ? prev / (totalFrames - 1) : 0;
        animate(rawIndex, prev, { stiffness: 320, damping: 32 });
        scrollProgress.set(ratio);
        trackerX.set(ratio * maxTrackPx);
        const sid = slideOrder[prev];
        if (sid) setActiveSlideId(sid);
        setActiveSlideIdxState(prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    isBannerEmbedded,
    activeSlideIdxState,
    totalFrames,
    maxTrackPx,
    slideOrder,
    rotaryTarget,
    skillsModalOpen,
    resumeModalOpen,
    policyOpen,
  ]);

  // Sideways & vertical wheel support + boundary rubber-banding + pointer stage drag
  useEffect(() => {
    if (isPreview) return;
    let wheelIdleTimer: number | undefined;

    const springBackOverscroll = (boundaryIdx: number, releaseVelPxPerSec = 0) => {
      if (Math.abs(overscrollValue.get()) < 0.5 && Math.abs(overscrollAccumRef.current) < 0.5) {
        overscrollAccumRef.current = 0;
        overscrollValue.set(0);
        return;
      }
      overscrollAnimRef.current?.stop();
      overscrollAccumRef.current = 0;
      overscrollAnimRef.current = animate(overscrollValue, 0, {
        type: 'spring',
        stiffness: 350,
        damping: 32,
        mass: 1,
        velocity: Math.max(-2200, Math.min(2200, releaseVelPxPerSec)),
        onUpdate: (v) => {
          rawIndex.set(boundaryIdx + v / scrollPerStep);
        },
      });
    };

    const onWheel = (e: WheelEvent) => {
      if (rotaryTarget || skillsModalOpen || resumeModalOpen || policyOpen || bossFightOpen) return;

      if (introActive || performance.now() < introCooldownUntilRef.current) {
        if (Math.abs(e.deltaY) > 2 || Math.abs(e.deltaX) > 2) {
          e.preventDefault();
          if (introActive) triggerIntroExit();
          window.scrollTo({ top: 0, behavior: 'auto' });
          rawIndex.jump(0);
        }
        return;
      }

      wheelActiveRef.current = true;
      isProgrammaticSnapRef.current = false;
      snapAnimRef.current?.stop();
      overscrollAnimRef.current?.stop();

      const primaryDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const curPos = window.scrollY;
      const atMinBound = curPos <= 1 && primaryDelta < 0;
      const atMaxBound = maxScroll > 0 && curPos >= maxScroll - 1 && primaryDelta > 0;

      if (!isNormalNoRubber && (atMinBound || atMaxBound)) {
        e.preventDefault();
        overscrollAccumRef.current += primaryDelta * 0.45;
        const damped = applyRubberBand(overscrollAccumRef.current, 115, 0.55);
        overscrollValue.set(damped);
        const boundIdx = atMaxBound ? totalFrames - 1 : 0;
        rawIndex.set(boundIdx + damped / SCROLL_PER_STEP);
      } else {
        overscrollAccumRef.current = 0;
        overscrollValue.set(0);
        // Translate sideways scrolling (deltaX) into vertical scrollTop
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 0.5) {
          e.preventDefault();
          window.scrollBy({ top: e.deltaX, behavior: 'auto' });
        }
      }

      window.clearTimeout(wheelIdleTimer);
      wheelIdleTimer = window.setTimeout(() => {
        wheelActiveRef.current = false;
        if (Math.abs(overscrollValue.get()) > 0.5) {
          const boundIdx = window.scrollY >= maxScroll - 1 ? totalFrames - 1 : 0;
          springBackOverscroll(boundIdx, 0);
        }
      }, 115);
    };

    const onStagePointerMove = (e: PointerEvent) => {
      const st = stageSwipeRef.current;
      if (!st.active || rotaryTarget || resumeModalOpen || bossFightOpen || introActive) return;

      const dx = st.startX - e.clientX;
      const dy = st.startY - e.clientY;
      const dragDelta = st.pointerType === 'touch' && isPortraitVertical ? dy : dx;

      const now = performance.now();
      const dtSec = Math.max(0.005, (now - st.lastTs) / 1000);
      const currAxis = st.pointerType === 'touch' && isPortraitVertical ? e.clientY : e.clientX;
      const prevAxis = st.pointerType === 'touch' && isPortraitVertical ? st.lastY : st.lastX;
      st.velPxPerSec = ((prevAxis - currAxis) / dtSec) * 0.9;
      st.lastX = e.clientX;
      st.lastY = e.clientY;
      st.lastTs = now;

      if (!st.dragging && Math.max(Math.abs(dx), Math.abs(dy)) > 8) {
        st.dragging = true;
      }
      if (!st.dragging) return;

      const dragMultiplier = 1.45;
      const rawScrollTarget = st.startScroll + dragDelta * dragMultiplier;
      if (!isNormalNoRubber && rawScrollTarget < 0) {
        window.scrollTo({ top: 0, behavior: 'auto' });
        const damped = applyRubberBand(rawScrollTarget * 0.35, 56, 0.45);
        overscrollAccumRef.current = rawScrollTarget * 0.35;
        overscrollValue.set(damped);
        rawIndex.set(damped / scrollPerStep);
      } else if (!isNormalNoRubber && rawScrollTarget > maxScroll) {
        window.scrollTo({ top: maxScroll, behavior: 'auto' });
        const excess = (rawScrollTarget - maxScroll) * 0.35;
        const damped = applyRubberBand(excess, 56, 0.45);
        overscrollAccumRef.current = excess;
        overscrollValue.set(damped);
        rawIndex.set(totalFrames - 1 + damped / scrollPerStep);
      } else {
        overscrollAccumRef.current = 0;
        overscrollValue.set(0);
        window.scrollTo({ top: Math.max(0, Math.min(maxScroll, rawScrollTarget)), behavior: 'auto' });
      }
    };

    const onStagePointerUp = () => {
      const st = stageSwipeRef.current;
      if (!st.active) return;
      const wasDragging = st.dragging;
      const releaseVel = st.velPxPerSec;
      st.active = false;
      st.dragging = false;

      if (!wasDragging) return;
      lastDragEndedAtRef.current = performance.now();

      if (Math.abs(overscrollValue.get()) > 0.5) {
        const boundIdx = window.scrollY >= maxScroll - 1 ? totalFrames - 1 : 0;
        springBackOverscroll(boundIdx, releaseVel);
      }
    };

    const onStagePointerCancel = () => {
      stageSwipeRef.current.active = false;
      stageSwipeRef.current.dragging = false;
    };

    const onTouchMove = () => {
      if (introActive) triggerIntroExit();
    };
    const onIntroKey = (e: KeyboardEvent) => {
      if (!introActive) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        triggerIntroExit();
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointermove', onStagePointerMove, { passive: true });
    window.addEventListener('pointerup', onStagePointerUp);
    window.addEventListener('pointercancel', onStagePointerCancel);
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('keydown', onIntroKey);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointermove', onStagePointerMove);
      window.removeEventListener('pointerup', onStagePointerUp);
      window.removeEventListener('pointercancel', onStagePointerCancel);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('keydown', onIntroKey);
      window.clearTimeout(wheelIdleTimer);
      overscrollAnimRef.current?.stop();
    };
  }, [introActive, introLaunching, rotaryTarget, skillsModalOpen, resumeModalOpen, policyOpen, bossFightOpen, maxScroll, totalFrames]);

  useEffect(() => {
    let alive = true;
    void loadProcessedBossSprite('/doodles/hammer.png').then((sp) => {
      if (!alive) return;
      setRoamerHammerUrl(sp.dataUrl);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Smoothly peek out from behind viewport borders -> linger with curious wiggle -> retract offscreen -> move to new spot
  useEffect(() => {
    if ((enableLandingIntro && introActive) || hammerActive || bossFightOpen || bossBlackout) {
      setRoamerVisible(false);
      return;
    }

    const spots: (
      | 'top-right'
      | 'left-mid'
      | 'right-mid'
      | 'bottom-right'
      | 'top-left'
      | 'bottom-left'
    )[] = ['top-right', 'left-mid', 'right-mid', 'bottom-right', 'top-left', 'bottom-left'];

    let mainTimer: number | undefined;
    let swapSpotTimer: number | undefined;
    let showing = false;

    const cycle = (delayMs: number) => {
      window.clearTimeout(mainTimer);
      mainTimer = window.setTimeout(() => {
        showing = !showing;
        if (showing) {
          setRoamerVisible(true);
          cycle(5600 + Math.random() * 1400);
        } else {
          setRoamerVisible(false);
          // Only pick a new border spot after the smooth 700ms retract finishes offscreen
          window.clearTimeout(swapSpotTimer);
          swapSpotTimer = window.setTimeout(() => {
            setRoamerSpot((prev) => {
              const choices = spots.filter((s) => s !== prev);
              return choices[Math.floor(Math.random() * choices.length)] ?? 'top-right';
            });
          }, 750);
          cycle(3000 + Math.random() * 1800);
        }
      }, delayMs);
    };

    cycle(950);
    return () => {
      window.clearTimeout(mainTimer);
      window.clearTimeout(swapSpotTimer);
    };
  }, [enableLandingIntro, introActive, hammerActive, bossFightOpen, bossBlackout]);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('portfolio:hammer-mode', {
        detail: hammerActive || bossFightOpen || bossBlackout,
      })
    );
    if (hammerActive) {
      preloadBossSprites();
    }
  }, [hammerActive, bossFightOpen, bossBlackout]);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('portfolio:slide-changed', { detail: activeSlideId }));
  }, [activeSlideId]);

  useEffect(() => {
    if (isPreview) return;
    const onPopState = () => {
      setBossFightOpen(false);
      setBossBlackout(false);
      setHammerActive(false);
      setRotaryTarget(null);
      if (darkVeilRef.current) darkVeilRef.current.style.opacity = '0';
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!policyOpen && !resumeModalOpen) return;
    const onModalKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPolicyOpen(false);
        setResumeModalOpen(false);
      }
    };
    window.addEventListener('keydown', onModalKey);
    return () => window.removeEventListener('keydown', onModalKey);
  }, [policyOpen, resumeModalOpen]);

  // Publish live hero PNG sticker bounds to weather particles while Bio slide is stationary
  useEffect(() => {
    const bioIdx = slideOrder.indexOf('bio');
    const canCollide =
      !isPreview &&
      bioIdx >= 0 &&
      activeSlideIdxState === bioIdx &&
      (!enableLandingIntro || !introActive) &&
      !rotaryTarget &&
      !resumeModalOpen &&
      !bossFightOpen &&
      customization.layout.showPortrait &&
      Boolean(customization.assets.portraitUrl);

    if (!canCollide) {
      clearHeroStickerCollider();
      return;
    }

    const syncBounds = () => {
      const img = heroStickerImgRef.current;
      const mask = heroStickerMaskRef.current;
      if (!img || !mask) {
        clearHeroStickerCollider();
        return;
      }
      const dist = Math.abs(activeIndex.get() - bioIdx);
      if (dist > 0.14) {
        clearHeroStickerCollider();
        return;
      }
      const rect = img.getBoundingClientRect();
      let colliderRect = rect;
      if (img.naturalWidth > 0 && img.naturalHeight > 0 && rect.width > 0 && rect.height > 0) {
        const boxRatio = rect.width / rect.height;
        const imgRatio = img.naturalWidth / img.naturalHeight;
        let drawnW = rect.width;
        let drawnH = rect.height;
        if (imgRatio > boxRatio) {
          drawnH = rect.width / imgRatio;
        } else {
          drawnW = rect.height * imgRatio;
        }
        colliderRect = {
          left: rect.left + (rect.width - drawnW) * 0.5,
          top: rect.top + (rect.height - drawnH),
          width: drawnW,
          height: drawnH,
        } as DOMRect;
      }
      updateHeroStickerCollider(colliderRect, mask);
    };

    const timer = window.setInterval(syncBounds, 120);
    syncBounds();
    return () => {
      window.clearInterval(timer);
      clearHeroStickerCollider();
    };
  }, [
    isPreview,
    slideOrder,
    activeSlideIdxState,
    enableLandingIntro,
    introActive,
    rotaryTarget,
    resumeModalOpen,
    bossFightOpen,
    customization.layout.showPortrait,
    customization.assets.portraitUrl,
  ]);

  // Measure target dock above Manifesto signature so top-left GK logo flies down cleanly
  useEffect(() => {
    if (isBannerEmbedded || activeSlideId !== 'manifesto' || (enableLandingIntro && introActive)) {
      setManifestoLogoDest(null);
      return;
    }
    const syncDock = () => {
      const el = manifestoLogoTargetRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.width > 12 && r.height > 12) {
        setManifestoLogoDest((prev) =>
          prev &&
          Math.abs(prev.left - r.left) < 1 &&
          Math.abs(prev.top - r.top) < 1 &&
          Math.abs(prev.size - Math.round(r.width)) < 1
            ? prev
            : { left: r.left, top: r.top, size: Math.round(r.width) }
        );
      }
    };
    const settleId = window.setInterval(syncDock, 45);
    const stopSettleTimer = window.setTimeout(() => window.clearInterval(settleId), 900);
    window.addEventListener('resize', syncDock);
    syncDock();
    return () => {
      window.clearInterval(settleId);
      window.clearTimeout(stopSettleTimer);
      window.removeEventListener('resize', syncDock);
    };
  }, [isBannerEmbedded, activeSlideId, enableLandingIntro, introActive, viewportDims.width, viewportDims.height]);

  useEffect(() => {
    if (!bossFightOpen && !bossBlackout && darkVeilRef.current && resetShardsNonce > 0) {
      darkVeilRef.current.style.opacity = '0';
    }
  }, [bossFightOpen, bossBlackout, resetShardsNonce]);

  useEffect(() => {
    return () => {
      window.clearTimeout(introTimerRef.current);
      window.clearTimeout(bossBlackoutTimerRef.current);
    };
  }, []);

  useMotionValueEvent(activeIndex, 'change', (curr) => {
    const nearest = Math.round(clamp(curr, [0, totalFrames - 1]));
    const sid = slideOrder[nearest];
    if (sid && sid !== activeSlideId) setActiveSlideId(sid);
    if (nearest !== activeSlideIdxState) setActiveSlideIdxState(nearest);

    const vw = previewProps?.viewportSize?.width ?? window.innerWidth;
    const vh = previewProps?.viewportSize?.height ?? window.innerHeight;
    const fitScreenScale = Math.min(vw / cardWidth, vh / cardHeight);
    if (isBannerEmbedded) {
      stageScale.set(fitScreenScale * 0.94);
      return;
    }
    const coverScreenScale = isPortraitVertical
      ? Math.min(vw / cardWidth, vh / cardHeight) * 1.02
      : Math.max(vw / cardWidth, vh / cardHeight);
    const finaleBlend = clamp((curr - (totalFrames - 1.45)) / 0.45, [0, 1]);
    const smoothFinale = finaleBlend * finaleBlend * (3 - 2 * finaleBlend);

    const distFromNotch = Math.abs(curr - Math.round(curr));
    const turnFactor = Math.sin(clamp(distFromNotch * 2, [0, 1]) * (Math.PI / 2));

    const settledScale = getSettledScale(baseScaleRef.current, fitScreenScale);
    if (!customization.layout.enablePhysicsBalls && slideFocusZoomPct <= 55) {
      stageScale.set(settledScale + (coverScreenScale - settledScale) * smoothFinale);
      return;
    }
    const turningScale = baseScaleRef.current * turnZoomRatio;
    const baseTurnScale = settledScale - (settledScale - turningScale) * turnFactor;
    stageScale.set(baseTurnScale + (coverScreenScale - baseTurnScale) * smoothFinale);
  });

  useMotionValueEvent(scrollY, 'change', (pos) => {
    if (isPreview || rotaryTarget || bossFightOpen) return;
    if (introActive || introLaunching) {
      if (introActive && !introLaunching && pos > 0) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
      if (introActive && pos > 6) triggerIntroExit();
      return;
    }
    if (performance.now() < introCooldownUntilRef.current) return;
    if (!cancelAnimation) setCancelAnimation(true);

    const now = performance.now();
    const dt = Math.max(8, now - scrollVelRef.current.lastTs);
    const frameDelta = ((pos - scrollVelRef.current.lastPos) / dt) * 16;
    scrollVelRef.current = { lastPos: pos, lastTs: now, velPxPerFrame: frameDelta };

    const progress = maxScroll > 0 ? clamp(pos / maxScroll, [0, 1]) : 0;
    const linearIdx = progress * Math.max(1, totalFrames - 1);

    let resistedIdx = linearIdx;
    if (magneticSnap && !isCompactMobile) {
      const nearest = Math.round(linearIdx);
      resistedIdx = applyMagneticDetent1D(
        linearIdx,
        nearest,
        0.26,
        0.34,
        Math.abs(frameDelta),
        26
      );
    }

    rawIndex.set(resistedIdx);
    scrollProgress.set(progress);
    trackerX.set(progress * maxTrackPx);

    if (magneticSnap && !isProgrammaticSnapRef.current && maxScroll > 0 && !rotaryTarget) {
      window.clearTimeout(snapTimerRef.current);
      snapTimerRef.current = window.setTimeout(() => {
        if (wheelActiveRef.current || stageSwipeRef.current.active || Math.abs(overscrollValue.get()) > 1) return;
        const floatIdx = clamp(pos / scrollPerStep, [0, totalFrames - 1]);
        const targetIdx =
          isCompactMobile && Math.abs(frameDelta) > 1.5
            ? clamp(
                frameDelta > 0 ? Math.ceil(floatIdx) : Math.floor(floatIdx),
                [0, totalFrames - 1]
              )
            : Math.round(floatIdx);
        const targetScroll = targetIdx * scrollPerStep;
        if (Math.abs(pos - targetScroll) < 3) return;
        isProgrammaticSnapRef.current = true;
        snapAnimRef.current = animate(scrollY, targetScroll, {
          type: 'spring',
          stiffness: 350,
          damping: 32,
          mass: 1,
          velocity: Math.max(-1800, Math.min(1800, frameDelta * 45)),
          onUpdate: (v) => {
            window.scrollTo({ top: v, behavior: 'auto' });
          },
          onComplete: () => {
            isProgrammaticSnapRef.current = false;
          },
        });
      }, isCompactMobile ? 260 : 145);
    }
  });

  useEffect(() => {
    const handleResize = () => {
      const vw = previewProps?.viewportSize?.width ?? window.innerWidth;
      const vh = previewProps?.viewportSize?.height ?? window.innerHeight;
      setViewportDims({ width: vw, height: vh });
      const compact = vw <= 768;
      const stepPx = compact ? 160 : SCROLL_PER_STEP;
      const base = compact
        ? clamp(Math.min((vw - 20) / cardWidth, (vh - 108) / cardHeight), [0.46, 0.96])
        : clamp(Math.min((vw - 120) / cardWidth, (vh - 150) / cardHeight), [0.24, 0.86]);
      baseScaleRef.current = base;
      const fitScreenScale = Math.min(vw / cardWidth, vh / cardHeight);
      stageScale.jump(
        enableLandingIntro && introActive
          ? 0.22
          : getSettledScale(base, fitScreenScale)
      );
      setMaxScroll(Math.max(1, totalFrames - 1) * stepPx);
    };

    if (!isPreview && 'scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    if (!isPreview) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.clearTimeout(snapTimerRef.current);
    };
  }, [
    loading,
    isPreview,
    introActive,
    enableLandingIntro,
    cardWidth,
    cardHeight,
    totalFrames,
    slideFocusZoomPct,
    customization.layout.enablePhysicsBalls,
    previewProps?.viewportSize?.width,
    previewProps?.viewportSize?.height,
  ]);

  const handleFocusFrame = (slotIndex: number) => {
    if (performance.now() - lastDragEndedAtRef.current < 240) return;
    playUiClick(customization.layout.enableUiSound);
    const clampedIdx = Math.max(0, Math.min(totalFrames - 1, slotIndex));
    if (isPreview) {
      const ratio = totalFrames > 1 ? clampedIdx / (totalFrames - 1) : 0;
      animate(rawIndex, clampedIdx, { stiffness: 320, damping: 32 });
      scrollProgress.set(ratio);
      trackerX.set(ratio * maxTrackPx);
      const sid = slideOrder[clampedIdx];
      if (sid) setActiveSlideId(sid);
      setActiveSlideIdxState(clampedIdx);
      return;
    }
    isProgrammaticSnapRef.current = true;
    snapAnimRef.current?.stop();
    snapAnimRef.current = animate(scrollY, scrollPerStep * clampedIdx, {
      type: 'spring',
      stiffness: 420,
      damping: 38,
      onUpdate: (v) => {
        window.scrollTo({ top: v, behavior: 'auto' });
      },
      onComplete: () => {
        isProgrammaticSnapRef.current = false;
      },
    });
  };

  const handleSeekProgress = (ratio: number) => {
    if (introActive) triggerIntroExit();
    snapAnimRef.current?.stop();
    isProgrammaticSnapRef.current = false;
    if (isPreview) {
      const clampedIdx = Math.max(
        0,
        Math.min(totalFrames - 1, Math.round(ratio * Math.max(0, totalFrames - 1)))
      );
      animate(rawIndex, clampedIdx, { stiffness: 320, damping: 32 });
      const actualRatio = totalFrames > 1 ? clampedIdx / (totalFrames - 1) : 0;
      scrollProgress.set(actualRatio);
      trackerX.set(actualRatio * maxTrackPx);
      const sid = slideOrder[clampedIdx];
      if (sid) setActiveSlideId(sid);
      setActiveSlideIdxState(clampedIdx);
      return;
    }
    const target = ratio * maxScroll;
    window.scrollTo({ top: target, behavior: 'auto' });
  };

  const handleCopyEmail = async () => {
    const email = profile?.email || 'karthikeyaganugula07@gmail.com';
    try {
      await navigator.clipboard.writeText(email);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = email;
      ta.setAttribute('readonly', 'true');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1000);
    window.location.href = `mailto:${email}?subject=${encodeURIComponent('Connecting via Portfolio')}`;
  };

  const handlePhoneAction = async () => {
    const phone = profile?.phone || '+91 9281461306';
    const isPhoneDevice =
      window.matchMedia('(pointer: coarse)').matches ||
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (isPhoneDevice) {
      window.location.href = `tel:${phone.replace(/[^+\d]/g, '')}`;
      return;
    }
    try {
      await navigator.clipboard.writeText(phone);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = phone;
      ta.setAttribute('readonly', 'true');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setPhoneCopiedMsg(`Copied ${phone} to clipboard`);
    window.setTimeout(() => setPhoneCopiedMsg(''), 2200);
  };

  const openRotaryForSection = (slideId: SlideId) => {
    if (performance.now() - lastDragEndedAtRef.current < 240) return;
    playUiPop(customization.layout.enableUiSound);
    if (slideId === 'projects') {
      setRotaryTarget({
        title: customization.copy.projectsEyebrow || 'Projects',
        route: '/projects',
        innerRadius: customization.layout.dialRadiusProjects ?? 270,
        displayMode: customization.layout.objectListMode ?? 'flat-circle',
        items: projects.map((p) => ({
          id: `proj-${p.id}`,
          tag: p.category || 'SYSTEM',
          subtitle: p.period,
          title: p.title,
          summary: p.summary,
          meta: p.metric,
          chips: p.stack.split(',').map((s) => s.trim()).filter(Boolean),
          linkUrl: p.repo_url || undefined,
          linkLabel: 'Open Repository',
          cardActionLabel: 'Repo',
          imageUrl: p.image_name ? `/media/projects/${p.image_name}` : undefined,
        })),
      });
    } else if (slideId === 'credentials') {
      const issuerGroupRank = (issuer = '') => {
        const s = issuer.toLowerCase();
        if (s.includes('ibm')) return 1;
        if (s.includes('claude')) return 2;
        if (s.includes('kaggle')) return 3;
        if (s.includes('mongodb')) return 4;
        return 5;
      };
      const groupedCerts = [...certificates].sort(
        (a, b) => issuerGroupRank(a.issuer) - issuerGroupRank(b.issuer) || a.sort_order - b.sort_order || a.id - b.id
      );
      setRotaryTarget({
        title: customization.copy.credentialsEyebrow || 'Credentials',
        route: '/credentials',
        innerRadius: customization.layout.dialRadiusCredentials ?? 310,
        displayMode: customization.layout.objectListMode ?? 'flat-circle',
        items: groupedCerts.map((c) => ({
          id: `cert-${c.id}`,
          tag: c.kind.toUpperCase(),
          subtitle: `${c.issuer} · ${c.issued_date}`,
          title: c.title,
          summary: c.description || `Issued by ${c.issuer}`,
          meta: c.credential_id ? `ID: ${c.credential_id}` : undefined,
          chips: c.skills.split(',').map((s) => s.trim()).filter(Boolean),
          linkUrl: c.credential_url || undefined,
          linkLabel: 'Validation',
          cardActionLabel: 'Validation',
          imageUrl: c.logo_name ? `/media/logos/${c.logo_name}` : undefined,
          pdfUrl: c.file_name ? `/media/certificates/${c.file_name}` : undefined,
        })),
      });
    } else if (slideId === 'experience') {
      const expAdj = customization.assets.imageAdjustments?.experience;
      const expStyle = expAdj
        ? {
            transform: `translate(${expAdj.offsetX}%, ${expAdj.offsetY}%) scale(${expAdj.scale})`,
            transformOrigin: 'center center',
          }
        : undefined;
      const experienceItems: RotaryDialItem[] = [
        {
          id: 'exp-lab',
          tag: 'WORK EXPERIENCE',
          subtitle: customization.copy.practicePeriod,
          title: `${customization.copy.practiceRole} — ${customization.copy.practiceOrg}`,
          summary: customization.copy.practiceSummary,
          imageUrl:
            customization.assets.experienceImageUrl ||
            customization.assets.bannerUrl ||
            undefined,
          imageStyle: expStyle,
          internalRoute: '/academics',
          linkLabel: 'Full Academics View',
        },
      ];
      setRotaryTarget({
        title: 'Experience',
        route: '/academics',
        items: experienceItems,
      });
    } else if (slideId === 'academics') {
      const mkStyle = (key: string) => {
        const adj = customization.assets.imageAdjustments?.[key];
        return adj
          ? {
              transform: `translate(${adj.offsetX}%, ${adj.offsetY}%) scale(${adj.scale})`,
              transformOrigin: 'center center',
            }
          : undefined;
      };
      const romanMap: Record<string, string> = {
        I: '1',
        II: '2',
        III: '3',
        IV: '4',
        V: '5',
        VI: '6',
        VII: '7',
        VIII: '8',
      };
      const resolveSemesterLogo = (label: string, fallbackIndex: number): string | undefined => {
        const semLogos = customization.assets.semesterLogoUrls;
        if (!semLogos) return undefined;
        const upper = label.toUpperCase();
        const romanMatch = upper.match(/\b(VIII|VII|VI|IV|V|III|II|I)\b/);
        const numMatch = upper.match(/\b([1-8])\b/);
        const key = romanMatch
          ? romanMap[romanMatch[1]]
          : numMatch
          ? numMatch[1]
          : String(fallbackIndex + 1);
        return semLogos[key] || undefined;
      };

      const academicItems: RotaryDialItem[] = [
        {
          id: 'edu-btech',
          tag: 'UNDERGRADUATE',
          subtitle: profile?.graduation_year || '2024 – 2028',
          title: `${profile?.degree || 'B.Tech CSE'} — ${profile?.institution || 'SRM University AP'}`,
          summary: profile?.objective || customization.copy.heroSubtitle,
          meta:
            profile?.current_cgpa !== null && profile?.current_cgpa !== undefined
              ? `CGPA: ${profile.current_cgpa.toFixed(2)} / ${profile.cgpa_scale}`
              : profile?.current_semester || '2024 – 2028 Batch',
          imageUrl: customization.assets.srmLogoUrl || undefined,
          imageStyle: mkStyle('srm'),
          internalRoute: '/academics',
          linkLabel: 'Academic Ledger',
        },
        {
          id: 'edu-inter',
          tag: 'CLASS XII // SENIOR SECONDARY',
          subtitle: profile?.inter_year || '2024',
          title: `${profile?.inter_institution || 'Sr Junior College'} (${profile?.inter_board || 'BIEAP'})`,
          summary: `${profile?.inter_stream || 'Science'} · Score: ${profile?.inter_score || '94.90%'}`,
          imageUrl: customization.assets.interLogoUrl || undefined,
          imageStyle: mkStyle('inter'),
        },
        {
          id: 'edu-school',
          tag: 'CLASS X // SECONDARY',
          subtitle: profile?.school_year || '2022',
          title: `${profile?.school_institution || 'Nri’s Indian Springs'} (${profile?.school_board || 'BSEAP'})`,
          summary: `Secondary School Completion · Score: ${profile?.school_score || '95.83%'}`,
          imageUrl: customization.assets.schoolLogoUrl || undefined,
          imageStyle: mkStyle('school'),
        },
        ...cgpaHistory.map((g, idx) => ({
          id: `cgpa-${g.id}`,
          tag: g.semester_label,
          subtitle: g.recorded_date,
          title: `SGPA ${g.sgpa.toFixed(2)} · CGPA ${g.cgpa.toFixed(2)}`,
          summary: g.notes || 'Semester academic standing',
          imageUrl: resolveSemesterLogo(g.semester_label, idx),
        })),
      ];
      setRotaryTarget({
        title: 'Academics',
        route: '/academics',
        innerRadius: customization.layout.dialRadiusAcademics ?? 184,
        displayMode: 'list',
        items: academicItems,
      });
    } else if (slideId === 'skills') {
      setSkillsModalOpen(true);
    } else if (slideId === 'resume') {
      setResumeModalOpen(true);
    }
  };

  const manifestoLines = useMemo(() => {
    const parts = customization.copy.footerHeadline
      .split('.')
      .map((s) => s.trim())
      .filter(Boolean);
    return parts.length > 0 ? parts.map((p) => `${p}.`) : ['Make it fast.', 'Make it end to end.'];
  }, [customization.copy.footerHeadline]);

  const bioLines = useMemo(() => {
    const customRaw = customization.copy.heroBioLines?.trim();
    if (customRaw) {
      const split = customRaw
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (split.length > 0) return split;
    }
    const first = customization.copy.heroTitlePrimary || 'Karthikeya';
    const last = customization.copy.heroTitleItalic || 'Ganugula';
    const inst = profile?.institution || 'SRM University AP';
    return [
      `${first} ${last}`,
      'is an engineering',
      'undergrad at',
      inst,
      'building full-stack',
      'and AI/CV systems.',
    ];
  }, [
    customization.copy.heroBioLines,
    customization.copy.heroTitlePrimary,
    customization.copy.heroTitleItalic,
    profile?.institution,
  ]);

  useEffect(() => {
    if (isPreview || loading) return;
    let alive = true;
    const colors = {
      bg: customization.colors.bgColor,
      ink: customization.colors.inkColor,
      accent: customization.colors.accentColor,
      surface: customization.colors.surfaceColor,
      spherePalette: [
        customization.colors.ballPrimaryColor,
        customization.colors.ballSecondaryColor,
        customization.colors.ballAccentColor,
        customization.colors.accentColor,
      ].filter(Boolean),
      version: 'v2' as const,
      v2LoaderMode:
        customization.layout.v2LoaderMode ??
        (customization.layout.spheresRenderStyle === '2d' ? ('balls-2d' as const) : ('liquid' as const)),
      loaderNumberPosition: customization.layout.loaderNumberPosition ?? 'center',
      loaderNumberPlacement: customization.layout.loaderNumberPlacement ?? 'bottom-right',
      loaderNumberFont: customization.layout.loaderNumberFont ?? 'helvetica',
      loaderShowLogoAnimation: customization.layout.loaderShowLogoAnimation ?? true,
      loaderWaterBlurPx: customization.layout.loaderWaterBlurPx ?? 1.8,
      loaderNumberSizePx: customization.layout.loaderNumberSizePx ?? 216,
      loaderNumberRotation: customization.layout.loaderNumberRotation ?? 0,
      loaderNumberColor: customization.layout.loaderNumberColor ?? '',
      loaderBgColor: customization.colors.loaderBgColor ?? '',
      loaderLogoUrl: customization.layout.loaderLogoUrl ?? '/doodles/logo-animation.png',
      loaderLogoScale: customization.layout.loaderLogoScale ?? 1,
      loaderLogoRotation: customization.layout.loaderLogoRotation ?? 0,
      loaderLogoColor: customization.layout.loaderLogoColor ?? '',
      loaderLogoX: customization.layout.loaderLogoX ?? 50,
      loaderLogoY: customization.layout.loaderLogoY ?? 48,
      loaderCaptionText: customization.layout.loaderCaptionText ?? 'all elements are hand-drawn',
      loaderCaptionPlacement: customization.layout.loaderCaptionPlacement ?? 'bottom-center',
      loaderCaptionFont: customization.layout.loaderCaptionFont ?? 'helvetica',
      loaderCaptionSizePx: customization.layout.loaderCaptionSizePx ?? 13,
      loaderCaptionRotation: customization.layout.loaderCaptionRotation ?? 0,
      loaderCaptionColor: customization.layout.loaderCaptionColor ?? '',
      useHanddrawnBalls: customization.layout.useHanddrawnBalls ?? true,
      customBallSprites: customization.assets.customBallSprites,
    };
    reportLoaderProgress({ pct: 38, label: 'PRELOADING STAGE & MEDIA', colors });

    const criticalUrls: string[] = [
      customization.assets.portraitUrl || '',
      customization.assets.experienceImageUrl || '',
      customization.assets.srmLogoUrl || '',
    ];
    const deferredUrls: string[] = [
      customization.assets.interLogoUrl || '',
      customization.assets.schoolLogoUrl || '',
      ...Object.values(customization.assets.semesterLogoUrls || {}),
      ...(customization.assets.skillLogos || []),
      ...projects.map((p) => (p.image_name ? `/media/projects/${p.image_name}` : '')),
      ...certificates.map((c) => (c.logo_name ? `/media/logos/${c.logo_name}` : '')),
    ];

    const waitFonts =
      typeof document !== 'undefined' && document.fonts?.ready
        ? Promise.race([document.fonts.ready, new Promise((r) => window.setTimeout(r, 600))])
        : Promise.resolve();

    void Promise.all([
      waitFonts,
      preloadImagesWithProgress(criticalUrls, (loaded, total) => {
        if (!alive) return;
        const pct = 42 + Math.round((loaded / Math.max(1, total)) * 52);
        reportLoaderProgress({ pct, label: 'LOADING STAGE & PORTRAIT' });
      }, 1100),
    ]).then(() => {
      if (alive) {
        reportLoaderProgress({ pct: 100, label: 'READY', colors, ready: true });
        void preloadImagesWithProgress(deferredUrls, () => {}, 4000);
      }
    });

    return () => {
      alive = false;
    };
  }, [isPreview, loading, data]);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('portfolio:sound-doodle-config', {
        detail: {
          style:
            customization.layout.useHanddrawnTheme === false
              ? 'minimal'
              : (customization.layout.soundButtonStyle ?? 'circled'),
          scale: customization.layout.soundButtonScale ?? 1,
          rotation: customization.layout.soundButtonRotation ?? 0,
          color: customization.layout.soundButtonColor ?? '',
        },
      })
    );
  }, [
    customization.layout.useHanddrawnTheme,
    customization.layout.soundButtonStyle,
    customization.layout.soundButtonScale,
    customization.layout.soundButtonRotation,
    customization.layout.soundButtonColor,
  ]);

  const renderSlideById = (slideId: SlideId, slotIndex: number) => {
    const baseMeta = customization.layout.slideMeta?.[slideId];
    const v3Override = isBannerEmbedded
      ? (customization.layout as { v3SlideMeta?: Record<string, SlideMetaConfig> }).v3SlideMeta?.[slideId]
      : undefined;
    const rawMeta = v3Override ? { ...(baseMeta ?? {}), ...v3Override } : baseMeta;
    const builtinDefaults = resolveBuiltinSlideDefaults(customization, profile?.institution);
    const builtinDef = builtinDefaults[slideId as BuiltinSlideId];
    const useHanddrawnTheme = customization.layout.useHanddrawnTheme ?? true;
    const defaultDoodle = DEFAULT_BUILTIN_SLIDE_DOODLES[slideId as BuiltinSlideId];
    const handdrawnActive = useHanddrawnTheme && rawMeta?.useHanddrawnArt !== false;
    const rawDoodleUrl =
      slideId === 'bio' && rawMeta?.doodleUrl === '/doodles/me.png' ? '' : rawMeta?.doodleUrl;
    const effectiveDoodleUrl =
      rawDoodleUrl !== undefined
        ? rawDoodleUrl
        : handdrawnActive && defaultDoodle
          ? defaultDoodle.doodleUrl
          : undefined;
    const effectiveDoodle = effectiveDoodleUrl
      ? {
          doodleUrl: effectiveDoodleUrl,
          doodleX: rawMeta?.doodleX ?? defaultDoodle?.doodleX ?? 50,
          doodleY: rawMeta?.doodleY ?? defaultDoodle?.doodleY ?? 50,
          doodleScale: rawMeta?.doodleScale ?? defaultDoodle?.doodleScale ?? 1,
          doodleRotation: rawMeta?.doodleRotation ?? defaultDoodle?.doodleRotation ?? 0,
        }
      : {};
    const meta: SlideMetaConfig | undefined = builtinDef
      ? {
          ...(rawMeta ?? {}),
          ...effectiveDoodle,
          label: rawMeta?.label || builtinDef.label,
          title: rawMeta?.title || builtinDef.title,
          description: rawMeta?.description ?? builtinDef.description,
          // Keep built-in artwork uncluttered unless the user explicitly chooses an overlay icon/element
          icon:
            rawMeta?.icon && rawMeta.icon !== builtinDef.icon && rawMeta.icon !== 'none'
              ? rawMeta.icon
              : 'none',
          bgColor: rawMeta?.bgColor || builtinDef.bgColor,
          accentColor: rawMeta?.accentColor || builtinDef.accentColor,
          element:
            slideId === 'experience'
              ? rawMeta?.element && rawMeta.element !== 'circle'
                ? rawMeta.element
                : 'none'
              : rawMeta?.element || 'none',
        }
      : rawMeta;
    const isFinaleSlide = slotIndex === totalFrames - 1;
    const isDoodleEditable =
      Boolean(previewProps?.onUpdateSlideDoodle) &&
      previewProps?.editableDoodleSlideId === slideId &&
      Boolean(meta?.doodleUrl);
    const handleMoveDoodle = (sid: string, nextX: number, nextY: number) => {
      previewProps?.onUpdateSlideDoodle?.(sid, { doodleX: nextX, doodleY: nextY });
    };
    const handleTransformDoodle = (sid: string, patch: Partial<SlideMetaConfig>) => {
      previewProps?.onUpdateSlideDoodle?.(sid, patch);
    };
    const usingDoodleAsIcon = Boolean(meta?.doodleUrl && meta?.doodleAsIcon);
    const usingHanddrawnCenterpiece =
      Boolean(handdrawnActive && defaultDoodle?.replacesCenterpiece && meta?.doodleUrl);

    if (slideId.startsWith('custom-')) {
      const custom = customSlidesMap.get(slideId);
      if (!custom) return null;
      const mergedMeta: SlideMetaConfig = {
        ...(meta ?? {}),
        label: meta?.label || custom.label,
        title: meta?.title || custom.title,
        description: meta?.description || custom.body,
        icon: meta?.icon ?? custom.icon,
        bgColor: meta?.bgColor || custom.bgColor,
        accentColor: meta?.accentColor || custom.accentColor,
        element: meta?.element ?? custom.element,
      };
      return (
        <TurntableSlot
          key={slideId}
          slideId={slideId}
          slotIndex={slotIndex}
          activeIndex={activeIndex}
          stageScale={stageScale}
          turntableRadius={turntableRadius}
          thetaStep={thetaStep}
          cardWidth={cardWidth}
          cardHeight={cardHeight}
          label={mergedMeta.label}
          slideMeta={mergedMeta}
          isFinale={isFinaleSlide}
          fullscreenAll={isNearFullscreen}
          doodleEditable={isDoodleEditable}
          onMoveDoodle={handleMoveDoodle}
          onTransformDoodle={handleTransformDoodle}
          onFocusFrame={handleFocusFrame}
          onActivate={() =>
            setRotaryTarget({
              title: mergedMeta.label || custom.label,
              items: [
                {
                  id: custom.id,
                  tag: (mergedMeta.label || custom.label).toUpperCase(),
                  title: mergedMeta.title || custom.title,
                  summary: mergedMeta.description || custom.body || custom.title,
                  linkUrl: custom.linkUrl || undefined,
                  linkLabel: 'Open Link',
                },
              ],
            })
          }
        >
          <div className="folio-main-sheet" style={{ flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-start', gap: 18 }}>
            {!mergedMeta.hideTitle && (
              <h3
                style={{
                  margin: 0,
                  fontFamily: 'var(--font-display)',
                  fontSize: '5.5rem',
                  lineHeight: 0.98,
                  letterSpacing: '-0.03em',
                  color: mergedMeta.accentColor || custom.accentColor,
                }}
              >
                {mergedMeta.title || custom.title}
              </h3>
            )}
            {!mergedMeta.hideDescription && (mergedMeta.description || custom.body) && (
              <p style={{ margin: 0, fontSize: '1.5rem', maxWidth: '48ch', color: 'var(--color-ink-muted)' }}>
                {mergedMeta.description || custom.body}
              </p>
            )}
          </div>
        </TurntableSlot>
      );
    }

    switch (slideId) {
      case 'bio': {
        const portraitHref =
          customization.assets.portraitLinkUrl?.trim() ||
          customization.links.instagramUrl?.trim() ||
          '';
        const stickerTransform = `translate(${customization.assets.portraitOffsetX ?? 0}%, ${customization.assets.portraitOffsetY ?? 0}%) scale(${customization.assets.portraitScale ?? 1})`;
        const effectiveBioLines =
          meta?.description && meta.description.trim() && meta.description !== customization.copy.heroSubtitle
            ? meta.description
                .split(/\r?\n/)
                .map((s) => s.trim())
                .filter(Boolean)
            : bioLines;

        return (
          <TurntableSlot
            key="bio"
            slideId="bio"
            slotIndex={slotIndex}
            activeIndex={activeIndex}
            stageScale={stageScale}
            turntableRadius={turntableRadius}
            thetaStep={thetaStep}
            cardWidth={cardWidth}
            cardHeight={cardHeight}
            variant="main"
            label={meta?.label || customization.copy.heroEyebrow}
            slideMeta={meta}
            isFinale={isFinaleSlide}
            fullscreenAll={isNearFullscreen}
            doodleEditable={isDoodleEditable}
            onMoveDoodle={handleMoveDoodle}
            onFocusFrame={handleFocusFrame}
          >
            <motion.div
              initial={{ scale: 0.7 }}
              animate={{ scale: 1 }}
              transition={{
                type: 'spring',
                stiffness: 320,
                damping: 60,
                mass: 0.2,
                restSpeed: 1e-4,
                restDelta: 1e-4,
              }}
              className="folio-main-sheet"
            >
              {customization.layout.showPortrait && !meta?.hidePrimaryElement && (
                <motion.div
                  className="folio-bio-circle"
                  style={meta?.accentColor ? { background: meta.accentColor } : undefined}
                  initial={false}
                  animate={{ scale: 1 }}
                  whileHover={{ scale: 1.07, y: -12 }}
                  transition={{
                    type: 'spring',
                    stiffness: 360,
                    damping: 26,
                  }}
                >
                  <div
                    className="folio-bio-circle-mask"
                    style={(() => {
                      const mode = customization.layout.portraitOutline ?? 'thin';
                      if (mode === 'none') return undefined;
                      const col =
                        customization.layout.portraitOutlineColor ||
                        customization.colors.inkColor ||
                        '#171717';
                      if (mode === 'glow') {
                        return { filter: `drop-shadow(0 0 10px ${col}) drop-shadow(0 0 2px ${col})` };
                      }
                      const px = mode === 'bold' ? 3 : 1.6;
                      return {
                        filter: `drop-shadow(${px}px 0 0 ${col}) drop-shadow(${-px}px 0 0 ${col}) drop-shadow(0 ${px}px 0 ${col}) drop-shadow(0 ${-px}px 0 ${col})`,
                      };
                    })()}
                  >
                    {customization.assets.portraitUrl &&
                      (portraitHref ? (
                        <a
                          href={portraitHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="folio-bio-sticker-link"
                          aria-label="Open portrait profile link"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <img
                            ref={heroStickerImgRef}
                            src={customization.assets.portraitUrl}
                            alt={profile?.full_name || 'Engineer portrait'}
                            style={{ transform: stickerTransform }}
                            crossOrigin={
                              customization.assets.portraitUrl.startsWith('http')
                                ? 'anonymous'
                                : undefined
                            }
                            onLoad={(e) => {
                              heroStickerMaskRef.current = samplePngStickerMask(e.currentTarget);
                            }}
                          />
                        </a>
                      ) : (
                        <img
                          ref={heroStickerImgRef}
                          src={customization.assets.portraitUrl}
                          alt={profile?.full_name || 'Engineer portrait'}
                          style={{ transform: stickerTransform }}
                          crossOrigin={
                            customization.assets.portraitUrl.startsWith('http')
                              ? 'anonymous'
                              : undefined
                          }
                          onLoad={(e) => {
                            heroStickerMaskRef.current = samplePngStickerMask(e.currentTarget);
                          }}
                        />
                      ))}
                  </div>
                </motion.div>
              )}

              <div className="folio-bio-left-col" style={{ textAlign: customization.layout.heroTextAlign ?? 'left' }}>
                {!meta?.hideTitle && (
                  <h1
                    className="folio-bio-lines"
                    style={{ textAlign: customization.layout.heroTextAlign ?? 'left' }}
                  >
                    {effectiveBioLines.slice(0, customization.layout.heroSubText !== undefined ? 1 : effectiveBioLines.length > 2 ? effectiveBioLines.length : 1).map((line, i) => (
                      <ClipReveal
                        key={line}
                        delay={i * 0.08}
                        variant={i % 2 === 1 ? 'offset' : undefined}
                      >
                        {i === 0 ? (
                          <HeroNameSequence
                            text={line}
                            drawings={customization.assets.heroNameDrawings}
                            active={!enableLandingIntro || !introActive}
                            immediate={Boolean(isBannerEmbedded || isPreview)}
                            darkSurface={isHexDark(meta?.bgColor?.trim() || customization.colors.surfaceColor || '#ffffff')}
                          />
                        ) : (
                          line
                        )}
                      </ClipReveal>
                    ))}
                  </h1>
                )}
              </div>

              {!meta?.hideTitle &&
                (() => {
                  const subText =
                    customization.layout.heroSubText !== undefined
                      ? customization.layout.heroSubText.trim()
                      : effectiveBioLines.length <= 2
                        ? effectiveBioLines[1] || 'CS Undergrad'
                        : '';
                  if (!subText) return null;
                  const subX = customization.layout.heroSubX ?? 4.8;
                  const subY = customization.layout.heroSubY ?? 36;
                  const subScale = customization.layout.heroSubScale ?? 1;
                  const subAlign = customization.layout.heroSubAlign ?? 'left';
                  return (
                    <div
                      className="folio-hero-subrole"
                      style={{
                        left: `${subX}%`,
                        top: `${subY}%`,
                        textAlign: subAlign,
                        transform: subScale !== 1 ? `scale(${subScale})` : undefined,
                        transformOrigin: `${subAlign} top`,
                      }}
                    >
                      {subText}
                    </div>
                  );
                })()}

              {!isBannerEmbedded &&
                !isCompactMobile &&
                !meta?.hideSecondaryElement &&
                (typeof navigator === 'undefined' ||
                  !/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '')) && (
                  <a
                    href="/skies"
                    onClick={(e) => {
                      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                        e.preventDefault();
                        window.history.pushState({}, '', '/skies');
                      }
                    }}
                    style={{
                      position: 'absolute',
                      left: 28,
                      bottom: 24,
                      zIndex: 8,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      color: 'var(--color-ink)',
                      fontFamily: 'var(--font-body)',
                      fontSize: '14px',
                      fontWeight: 600,
                      letterSpacing: '-0.01em',
                      textDecoration: 'none',
                      opacity: 0.82,
                      transition: 'opacity 160ms ease, transform 160ms ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.opacity = '1';
                      e.currentTarget.style.transform = 'translateX(2px)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.opacity = '0.82';
                      e.currentTarget.style.transform = 'translateX(0)';
                    }}
                  >
                    <span>Wanna Play?</span>
                    <ArrowUpRight size={15} strokeWidth={2.1} aria-hidden="true" />
                  </a>
                )}
            </motion.div>
          </TurntableSlot>
        );
      }

      case 'experience': {
        const showExpCircle = !rawMeta?.element || rawMeta.element === 'circle';
        const expAccent = meta?.accentColor || customization.colors.ballPrimaryColor;
        const expSurface = meta?.bgColor || customization.colors.surfaceColor;
        const expIconColor = showExpCircle
          ? ensureIconContrast(customization.colors.inkColor, expAccent, customization.colors)
          : ensureIconContrast(expAccent, expSurface, customization.colors);
        return (
          <TurntableSlot
            key="experience"
            slideId="experience"
            slotIndex={slotIndex}
            activeIndex={activeIndex}
            stageScale={stageScale}
            turntableRadius={turntableRadius}
            thetaStep={thetaStep}
            cardWidth={cardWidth}
            cardHeight={cardHeight}
            variant="slide"
            label={meta?.label || `${customization.copy.practiceEyebrow} — ${customization.copy.practiceOrg}`}
            slideMeta={meta}
            isFinale={isFinaleSlide}
            fullscreenAll={isNearFullscreen}
            doodleEditable={isDoodleEditable}
            onMoveDoodle={handleMoveDoodle}
            onFocusFrame={handleFocusFrame}
            onActivate={() => openRotaryForSection('experience')}
            slideMultiplier={customization.layout.physicsCursorForce}
          >
            <div className="folio-slide-inner-row">
              {!meta?.hideTitle && (
                <h3
                  className="folio-dolly-title"
                  style={{ fontSize: 224, color: meta?.accentColor || 'var(--color-ink)' }}
                  aria-hidden="true"
                >
                  {meta?.title || 'Lab'}
                </h3>
              )}
              {!meta?.hidePrimaryElement && (
                showExpCircle ? (
                  <div
                    className="folio-orange-circle"
                    style={{
                      height: isCompactMobile ? 148 : 310,
                      marginLeft: 0,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: expAccent,
                    }}
                  >
                    {!meta?.hideIcon && !usingDoodleAsIcon && (
                      <PixelBitmapIcon
                        src={BUILTIN_SLIDE_BITMAP_ICONS.experience || '/slide-icons/icon_experience_clock.png'}
                        size={isCompactMobile ? 88 : 172}
                        color={expIconColor}
                      />
                    )}
                  </div>
                ) : (
                  !meta?.hideIcon && !usingDoodleAsIcon && (
                    <PixelBitmapIcon
                      src={BUILTIN_SLIDE_BITMAP_ICONS.experience || '/slide-icons/icon_experience_clock.png'}
                      size={isCompactMobile ? 112 : 172}
                      color={expIconColor}
                    />
                  )
                )
              )}
            </div>
            {!meta?.hideDescription && meta?.description && (
              <p style={{ position: 'absolute', bottom: 42, fontSize: '1.25rem', color: 'var(--color-ink-muted)', margin: 0 }}>
                {meta.description}
              </p>
            )}
          </TurntableSlot>
        );
      }

      case 'projects': {
        const projSurface = meta?.bgColor || customization.colors.surfaceColor;
        const projIconColor = ensureIconContrast(
          meta?.accentColor || customization.colors.inkColor,
          projSurface,
          customization.colors
        );
        return (
          <TurntableSlot
            key="projects"
            slideId="projects"
            slotIndex={slotIndex}
            activeIndex={activeIndex}
            stageScale={stageScale}
            turntableRadius={turntableRadius}
            thetaStep={thetaStep}
            cardWidth={cardWidth}
            cardHeight={cardHeight}
            variant="slide"
            label={meta?.label || customization.copy.projectsEyebrow}
            slideMeta={meta}
            isFinale={isFinaleSlide}
            fullscreenAll={isNearFullscreen}
            doodleEditable={isDoodleEditable}
            onMoveDoodle={handleMoveDoodle}
            onTransformDoodle={handleTransformDoodle}
            onFocusFrame={handleFocusFrame}
            onActivate={() => openRotaryForSection('projects')}
            slideMultiplier={customization.layout.physicsCursorForce}
          >
            {!usingHanddrawnCenterpiece && (
              <div className="folio-slide-inner-row">
                {!meta?.hideIcon && !usingDoodleAsIcon && (
                  <PixelBitmapIcon
                    src="/slide-icons/icon_projects_tools.png"
                    size={isCompactMobile ? 112 : 188}
                    color={projIconColor}
                  />
                )}
                {!meta?.hideTitle && (
                  <h3
                    className="folio-dolly-title"
                    style={{ fontSize: 184, color: meta?.accentColor || 'var(--color-ink)' }}
                    aria-hidden="true"
                  >
                    {meta?.title || 'Projects'}
                  </h3>
                )}
              </div>
            )}
            {!meta?.hideDescription && meta?.description && (
              <p style={{ position: 'absolute', bottom: 42, fontSize: '1.25rem', color: 'var(--color-ink-muted)', margin: 0 }}>
                {meta.description}
              </p>
            )}
          </TurntableSlot>
        );
      }

      case 'academics': {
        const acadSurface = meta?.bgColor || customization.colors.surfaceColor;
        const acadIconColor = ensureIconContrast(
          meta?.accentColor || customization.colors.ballSecondaryColor,
          acadSurface,
          customization.colors
        );
        return (
          <TurntableSlot
            key="academics"
            slideId="academics"
            slotIndex={slotIndex}
            activeIndex={activeIndex}
            stageScale={stageScale}
            turntableRadius={turntableRadius}
            thetaStep={thetaStep}
            cardWidth={cardWidth}
            cardHeight={cardHeight}
            label={meta?.label || `${customization.copy.academicsEyebrow} — ${profile?.institution || 'SRM University AP'}`}
            slideMeta={meta}
            isFinale={isFinaleSlide}
            fullscreenAll={isNearFullscreen}
            doodleEditable={isDoodleEditable}
            onMoveDoodle={handleMoveDoodle}
            onTransformDoodle={handleTransformDoodle}
            onFocusFrame={handleFocusFrame}
            onActivate={() => openRotaryForSection('academics')}
          >
            {!usingHanddrawnCenterpiece && (
              <div className="folio-contents" style={{ justifyContent: 'center', flexDirection: 'column', gap: 18 }}>
                {!meta?.hideIcon && !usingDoodleAsIcon && (
                  <PixelBitmapIcon
                    src="/slide-icons/icon_academics_book.png"
                    size={244}
                    color={acadIconColor}
                  />
                )}
                {!meta?.hideDescription && !meta?.hideTitle && (meta?.title || meta?.description) && (
                  <p style={{ margin: 0, fontSize: '1.35rem', color: 'var(--color-ink-muted)' }}>
                    {meta.description || meta.title}
                  </p>
                )}
              </div>
            )}
          </TurntableSlot>
        );
      }

      case 'credentials': {
        const credSurface = meta?.bgColor || customization.colors.surfaceColor;
        const credIconColor = ensureIconContrast(
          meta?.accentColor || customization.colors.inkColor,
          credSurface,
          customization.colors
        );
        return (
          <TurntableSlot
            key="credentials"
            slideId="credentials"
            slotIndex={slotIndex}
            activeIndex={activeIndex}
            stageScale={stageScale}
            turntableRadius={turntableRadius}
            thetaStep={thetaStep}
            cardWidth={cardWidth}
            cardHeight={cardHeight}
            variant="slide"
            label={meta?.label || customization.copy.credentialsEyebrow}
            slideMeta={meta}
            isFinale={isFinaleSlide}
            fullscreenAll={isNearFullscreen}
            doodleEditable={isDoodleEditable}
            onMoveDoodle={handleMoveDoodle}
            onTransformDoodle={handleTransformDoodle}
            onFocusFrame={handleFocusFrame}
            onActivate={() => openRotaryForSection('credentials')}
            slideMultiplier={customization.layout.physicsCursorForce}
          >
            {!usingHanddrawnCenterpiece && (
              <div className="folio-slide-inner-row">
                {!meta?.hideIcon && !usingDoodleAsIcon && (
                  <PixelBitmapIcon
                    src="/slide-icons/icon_credentials_lock_key.png"
                    size={isCompactMobile ? 112 : 184}
                    color={credIconColor}
                  />
                )}
                {!meta?.hideTitle && (
                  <h3
                    className="folio-dolly-title"
                    style={{ fontSize: 144, color: meta?.accentColor || 'var(--color-ink)' }}
                    aria-hidden="true"
                  >
                    {meta?.title || 'Credentials'}
                  </h3>
                )}
              </div>
            )}
            {!meta?.hideDescription && meta?.description && (
              <p style={{ position: 'absolute', bottom: 42, fontSize: '1.25rem', color: 'var(--color-ink-muted)', margin: 0 }}>
                {meta.description}
              </p>
            )}
          </TurntableSlot>
        );
      }

      case 'skills': {
        const skillsSurface = meta?.bgColor || customization.colors.surfaceColor;
        const skillsIconColor = ensureIconContrast(
          meta?.accentColor || customization.colors.accentColor,
          skillsSurface,
          customization.colors
        );
        return (
          <TurntableSlot
            key="skills"
            slideId="skills"
            slotIndex={slotIndex}
            activeIndex={activeIndex}
            stageScale={stageScale}
            turntableRadius={turntableRadius}
            thetaStep={thetaStep}
            cardWidth={cardWidth}
            cardHeight={cardHeight}
            variant="slide"
            label={meta?.label || 'Skills & Achievements'}
            slideMeta={meta}
            isFinale={isFinaleSlide}
            fullscreenAll={isNearFullscreen}
            doodleEditable={isDoodleEditable}
            onMoveDoodle={handleMoveDoodle}
            onTransformDoodle={handleTransformDoodle}
            onFocusFrame={handleFocusFrame}
            onActivate={() => openRotaryForSection('skills')}
            slideMultiplier={customization.layout.physicsCursorForce}
          >
            {!usingHanddrawnCenterpiece && (
              <div className="folio-slide-inner-row">
                {!meta?.hideIcon && !usingDoodleAsIcon && (
                  <img
                    src="/doodles/skills-achievements-banner.png"
                    alt="Skills & Achievements"
                    draggable={false}
                    style={{ width: isCompactMobile ? 168 : 280, height: 'auto', objectFit: 'contain' }}
                  />
                )}
                {!meta?.hideTitle && (
                  <h3
                    className="folio-dolly-title"
                    style={{ fontSize: 122, color: skillsIconColor }}
                    aria-hidden="true"
                  >
                    {meta?.title || 'Skills'}
                  </h3>
                )}
              </div>
            )}
            {!meta?.hideDescription && meta?.description && (
              <p style={{ position: 'absolute', bottom: 42, fontSize: '1.25rem', color: 'var(--color-ink-muted)', margin: 0 }}>
                {meta.description}
              </p>
            )}
          </TurntableSlot>
        );
      }

      case 'resume': {
        const resSurface = meta?.bgColor || customization.colors.surfaceColor;
        const resIconColor = ensureIconContrast(
          meta?.accentColor || customization.colors.ballAccentColor,
          resSurface,
          customization.colors
        );
        return (
          <TurntableSlot
            key="resume"
            slideId="resume"
            slotIndex={slotIndex}
            activeIndex={activeIndex}
            stageScale={stageScale}
            turntableRadius={turntableRadius}
            thetaStep={thetaStep}
            cardWidth={cardWidth}
            cardHeight={cardHeight}
            variant="slide"
            label={meta?.label || 'Resume'}
            slideMeta={meta}
            isFinale={isFinaleSlide}
            fullscreenAll={isNearFullscreen}
            doodleEditable={isDoodleEditable}
            onMoveDoodle={handleMoveDoodle}
            onTransformDoodle={handleTransformDoodle}
            onFocusFrame={handleFocusFrame}
            onActivate={() => openRotaryForSection('resume')}
            slideMultiplier={customization.layout.physicsCursorForce}
          >
            {!usingHanddrawnCenterpiece && (
              <div className="folio-slide-inner-row">
                {!meta?.hideIcon && !usingDoodleAsIcon && (
                  <PixelBitmapIcon
                    src="/slide-icons/icon_resume_paper.png"
                    size={isCompactMobile ? 116 : 196}
                    color={resIconColor}
                  />
                )}
                {!meta?.hideTitle && (
                  <h3
                    className="folio-dolly-title"
                    style={{ fontSize: 205, color: meta?.accentColor || 'var(--color-red)' }}
                    aria-hidden="true"
                  >
                    {meta?.title || 'Resume'}
                  </h3>
                )}
              </div>
            )}
            {!meta?.hideDescription && meta?.description && (
              <p style={{ position: 'absolute', bottom: 42, fontSize: '1.25rem', color: 'var(--color-ink-muted)', margin: 0 }}>
                {meta.description}
              </p>
            )}
          </TurntableSlot>
        );
      }

      case 'contact': {
        const contactSurface = meta?.bgColor || customization.colors.surfaceColor;
        const contactIconColor = ensureIconContrast(
          customization.colors.inkColor,
          contactSurface,
          customization.colors
        );
        return (
          <TurntableSlot
            key="contact"
            slideId="contact"
            slotIndex={slotIndex}
            activeIndex={activeIndex}
            stageScale={stageScale}
            turntableRadius={turntableRadius}
            thetaStep={thetaStep}
            cardWidth={cardWidth}
            cardHeight={cardHeight}
            label={meta?.label || 'Contact'}
            slideMeta={meta}
            isFinale={isFinaleSlide}
            fullscreenAll={isNearFullscreen}
            doodleEditable={isDoodleEditable}
            onMoveDoodle={handleMoveDoodle}
            onTransformDoodle={handleTransformDoodle}
            onFocusFrame={handleFocusFrame}
          >
            <div className="folio-contact-sheet">
              {!meta?.hideSecondaryElement && (
                <>
                  <ContactCorner
                    label="GitHub"
                    icon={
                      handdrawnActive ? (
                        <img src="/doodles/github.png" alt="" style={{ width: 64, height: 64, objectFit: 'contain' }} />
                      ) : (
                        <PixelBitmapIcon src="/slide-icons/icon_contact_github.png" size={48} color={contactIconColor} />
                      )
                    }
                    position="top-left"
                    href={customization.links.githubUrl}
                  />
                  <ContactCorner
                    label="LinkedIn"
                    icon={
                      handdrawnActive ? (
                        <img src="/doodles/linkedin.png" alt="" style={{ width: 58, height: 58, objectFit: 'contain' }} />
                      ) : (
                        <LinkedInBrandIcon size={44} />
                      )
                    }
                    position="top-right"
                    href={
                      customization.links.linkedinUrl?.trim() ||
                      'https://www.linkedin.com/in/karthikeya-ganugula/'
                    }
                  />
                  <ContactCorner
                    label="Instagram"
                    icon={
                      handdrawnActive ? (
                        <img src="/doodles/instagram.png" alt="" style={{ width: 58, height: 58, objectFit: 'contain' }} />
                      ) : (
                        <PixelBitmapIcon src="/slide-icons/icon_contact_instagram.png" size={48} color={contactIconColor} />
                      )
                    }
                    position="bottom-left"
                    href={customization.links.instagramUrl}
                  />
                  <ContactCorner
                    label="LeetCode"
                    icon={
                      handdrawnActive ? (
                        <img src="/doodles/leetcode.png" alt="" style={{ width: 62, height: 62, objectFit: 'contain' }} />
                      ) : (
                        <PixelBitmapIcon src="/slide-icons/icon_contact_leetcode.png" size={48} color={contactIconColor} />
                      )
                    }
                    position="bottom-right"
                    href={customization.links.leetcodeUrl}
                  />
                </>
              )}

              {!meta?.hidePrimaryElement && (
                <button
                  ref={emailBtnRef}
                  type="button"
                  onClick={() => void handleCopyEmail()}
                  onMouseEnter={() => setEmailHovered(true)}
                  onMouseLeave={() => setEmailHovered(false)}
                  onFocus={() => setEmailHovered(true)}
                  onBlur={() => setEmailHovered(false)}
                  className="folio-email-center-btn"
                  aria-label="Copy email"
                  style={{ color: contactIconColor }}
                >
                  <div className="folio-email-stack" aria-hidden="true">
                    <MotionConfig
                      transition={{ type: 'spring', stiffness: 280, damping: 32 }}
                    >
                      <motion.span
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                        animate={{ y: copied || emailHovered ? -96 : 0, opacity: copied || emailHovered ? 0 : 1 }}
                      >
                        {!meta?.hideIcon && !usingDoodleAsIcon && (
                          handdrawnActive ? (
                            <img src="/doodles/mail.png" alt="" style={{ width: 92, height: 64, objectFit: 'contain' }} />
                          ) : (
                            <PixelBitmapIcon src="/slide-icons/icon_contact_mail.png" size={56} color={contactIconColor} />
                          )
                        )}
                      </motion.span>
                      <motion.p animate={{ y: copied ? 0 : emailHovered ? 0 : 96, opacity: copied || emailHovered ? 1 : 0 }}>
                        {copied ? 'Copied' : meta?.title || 'Email'}
                      </motion.p>
                    </MotionConfig>
                  </div>
                </button>
              )}

              {!meta?.hideDescription && meta?.description && (
                <p style={{ position: 'absolute', bottom: 44, fontSize: '1.15rem', color: 'var(--color-ink-muted)', margin: 0 }}>
                  {meta.description}
                </p>
              )}

              <div role="region" aria-live="polite" className="vh">
                {copied ? <h2>Copied email to clipboard</h2> : null}
              </div>
            </div>
          </TurntableSlot>
        );
      }

      case 'manifesto': {
        const emailAddr = profile?.email || 'karthikeyaganugula07@gmail.com';
        const gmailDraftUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(emailAddr)}&su=${encodeURIComponent('Connecting via Portfolio')}`;

        return (
          <TurntableSlot
            key="manifesto"
            slideId="manifesto"
            slotIndex={slotIndex}
            activeIndex={activeIndex}
            stageScale={stageScale}
            turntableRadius={turntableRadius}
            thetaStep={thetaStep}
            cardWidth={cardWidth}
            cardHeight={cardHeight}
            color="var(--color-accent)"
            label={meta?.label || 'Manifesto'}
            slideMeta={meta}
            isFinale={isFinaleSlide}
            fullscreenAll={isNearFullscreen}
            doodleEditable={isDoodleEditable}
            onMoveDoodle={handleMoveDoodle}
            onTransformDoodle={handleTransformDoodle}
            onFocusFrame={handleFocusFrame}
          >
            <div className="folio-manifesto-sheet">
              <div className="folio-manifesto-top-row">
                <div className="folio-manifesto-quote-slot">
                  {!meta?.hideTitle && meta?.title && meta.title !== 'Manifesto' && (
                    <div className="mono" style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: 8, opacity: 0.72 }}>
                      {meta.title}
                    </div>
                  )}
                  {!meta?.hideDescription && usingHanddrawnCenterpiece && !isDoodleEditable && (
                    !meta?.doodleUrl || meta.doodleUrl === '/doodles/last-slide-quote.png' ? (
                      <div
                        className="folio-manifesto-quote-lines"
                        style={
                          isHexDark(meta?.bgColor?.trim() || customization.colors.accentColor)
                            ? { filter: 'invert(1) contrast(1.08)' }
                            : undefined
                        }
                      >
                        <div className="folio-manifesto-quote-line">
                          <img
                            src="/doodles/quote-first-make-it.png"
                            alt="First make it"
                            draggable={false}
                            className="folio-manifesto-quote-prefix"
                          />
                          <img
                            src="/doodles/quote-work.png"
                            alt="work,"
                            draggable={false}
                            className="folio-manifesto-quote-work"
                          />
                        </div>
                        <div className="folio-manifesto-quote-line">
                          <img
                            src="/doodles/quote-then-make-it.png"
                            alt="then make it"
                            draggable={false}
                            className="folio-manifesto-quote-prefix"
                          />
                          <span className="folio-manifesto-beautiful-wrap">
                            <img
                              src="/doodles/quote-beautiful.png"
                              alt="beautiful"
                              draggable={false}
                              className="folio-manifesto-quote-beautiful"
                            />
                          </span>
                        </div>
                      </div>
                    ) : (
                      <img
                        src={meta.doodleUrl}
                        alt="First make it work, then make it beautiful"
                        draggable={false}
                        className="folio-manifesto-quote-doodle"
                        style={
                          isHexDark(meta?.bgColor?.trim() || customization.colors.accentColor)
                            ? { filter: 'invert(1) contrast(1.08)' }
                            : undefined
                        }
                      />
                    )
                  )}
                  {!meta?.hideDescription && !usingHanddrawnCenterpiece && (
                    <p className="folio-manifesto-copy">
                      {(meta?.description ? [meta.description] : manifestoLines).map((line) => (
                        <span key={line} style={{ display: 'block' }}>
                          {line}
                        </span>
                      ))}
                    </p>
                  )}
                </div>
                <div className="folio-manifesto-right-col">
                  {!isBannerEmbedded && (
                    <div
                      ref={manifestoLogoTargetRef}
                      className="folio-manifesto-logo-dock"
                      aria-hidden="true"
                    />
                  )}
                  {handdrawnActive && !meta?.hideSecondaryElement && (
                    <img
                      src="/doodles/signature.png"
                      alt="Karthikeya Signature"
                      draggable={false}
                      className="folio-manifesto-signature"
                      style={
                        isHexDark(meta?.bgColor?.trim() || customization.colors.accentColor)
                          ? { filter: 'invert(1) contrast(1.08)' }
                          : undefined
                      }
                    />
                  )}
                </div>
              </div>

              {/* Floating Bobbing Contact Pills on Fullscreen Finale (single horizontal line on desktop) */}
              {!meta?.hidePrimaryElement && (
                <div className="finale-floating-grid">
                  <FinaleFloatItem
                    label="GitHub"
                    icon={
                      handdrawnActive ? (
                        <img src="/doodles/github.png" alt="" style={{ width: 30, height: 30, objectFit: 'contain' }} />
                      ) : (
                        <PixelBitmapIcon src="/slide-icons/icon_contact_github.png" size={26} color="currentColor" />
                      )
                    }
                    delaySec={0}
                    href={customization.links.githubUrl || 'https://github.com'}
                  />
                  <FinaleFloatItem
                    label="Instagram"
                    icon={
                      handdrawnActive ? (
                        <img src="/doodles/instagram.png" alt="" style={{ width: 30, height: 30, objectFit: 'contain' }} />
                      ) : (
                        <PixelBitmapIcon src="/slide-icons/icon_contact_instagram.png" size={26} color="currentColor" />
                      )
                    }
                    delaySec={0.8}
                    href={customization.links.instagramUrl || 'https://instagram.com'}
                  />
                  <FinaleFloatItem
                    label="LeetCode"
                    icon={
                      handdrawnActive ? (
                        <img src="/doodles/leetcode.png" alt="" style={{ width: 30, height: 30, objectFit: 'contain' }} />
                      ) : (
                        <PixelBitmapIcon src="/slide-icons/icon_contact_leetcode.png" size={26} color="currentColor" />
                      )
                    }
                    delaySec={1.6}
                    href={customization.links.leetcodeUrl || 'https://leetcode.com'}
                  />
                  <FinaleFloatItem
                    label="Kaggle"
                    icon={
                      handdrawnActive ? (
                        <img src="/doodles/kaggle.png" alt="" style={{ width: 42, height: 30, objectFit: 'contain' }} />
                      ) : (
                        <PixelBitmapIcon src="/slide-icons/icon_contact_kaggle.png" size={26} color="currentColor" />
                      )
                    }
                    delaySec={2.1}
                    href={
                      customization.links.kaggleUrl?.trim() ||
                      (customization.links.websiteUrl?.includes('kaggle')
                        ? customization.links.websiteUrl
                        : 'https://www.kaggle.com')
                    }
                  />
                  <FinaleFloatItem
                    label="LinkedIn"
                    icon={
                      handdrawnActive ? (
                        <img src="/doodles/linkedin.png" alt="" style={{ width: 30, height: 30, objectFit: 'contain' }} />
                      ) : (
                        <LinkedInBrandIcon size={24} />
                      )
                    }
                    delaySec={2.7}
                    href={customization.links.linkedinUrl || 'https://linkedin.com'}
                  />
                  <FinaleFloatItem
                    label="Gmail Draft"
                    icon={
                      handdrawnActive ? (
                        <img src="/doodles/mail.png" alt="" style={{ width: 38, height: 28, objectFit: 'contain' }} />
                      ) : (
                        <PixelBitmapIcon src="/slide-icons/icon_contact_mail.png" size={26} color="currentColor" />
                      )
                    }
                    delaySec={3.3}
                    href={gmailDraftUrl}
                  />
                  <FinaleFloatItem
                    label={phoneCopiedMsg ? 'Copied!' : profile?.phone || 'Phone'}
                    icon={
                      handdrawnActive ? (
                        <img src="/doodles/phone.png" alt="" style={{ width: 30, height: 30, objectFit: 'contain' }} />
                      ) : (
                        <PixelBitmapIcon src="/slide-icons/icon_contact_phone.png" size={26} color="currentColor" />
                      )
                    }
                    delaySec={4.0}
                    onClick={() => void handlePhoneAction()}
                  />
                </div>
              )}

              {phoneCopiedMsg && (
                <div
                  role="status"
                  className="mono"
                  style={{
                    position: 'absolute',
                    bottom: 84,
                    right: 64,
                    background: '#000000',
                    color: 'var(--color-accent)',
                    padding: '8px 16px',
                    borderRadius: 9999,
                    fontSize: '0.82rem',
                  }}
                >
                  {phoneCopiedMsg}
                </div>
              )}

              <div className="folio-manifesto-bottom-row">
                <div className="folio-manifesto-policies-slot">
                  <button
                    type="button"
                    className="folio-inline-action folio-manifesto-policies-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPolicyOpen(true);
                    }}
                  >
                    Policies
                  </button>
                </div>

                {isFinaleSlide && !isBannerEmbedded && (
                  <span
                    className="finale-easter-taunt"
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: '13px',
                      fontWeight: 700,
                      opacity: 0.94,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '10px',
                      flexWrap: 'wrap',
                    }}
                  >
                    {defeatedOni ? (
                      <>
                        <span>Seems like you like games too!</span>
                        <a
                          href="/skies"
                          onClick={(e) => {
                            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                              e.preventDefault();
                              window.history.pushState({}, '', '/skies');
                            }
                          }}
                          style={{
                            padding: '4px 11px',
                            borderRadius: '999px',
                            background: 'var(--color-accent)',
                            color: 'var(--color-ink)',
                            border: '1px solid var(--color-ink)',
                            fontWeight: 700,
                            textDecoration: 'none',
                          }}
                        >
                          Try the Interactive Version →
                        </a>
                      </>
                    ) : !foundHammer ? (
                      'P.S. Try breaking some balls with the hammer ;D'
                    ) : (
                      'P.S. You found the hammer — finish shattering the spheres to awaken what sleeps below.'
                    )}
                  </span>
                )}
              </div>
            </div>
          </TurntableSlot>
        );
      }

      default:
        return null;
    }
  };

  const embeddedScopeStyle = useMemo(
    () =>
      isBannerEmbedded
        ? ({
            ...(getV2CustomizationCssVars(customization) as Record<string, string>),
            width: '100%',
            height: '100%',
            overflow: 'hidden',
            position: 'relative',
            background: 'var(--color-bg)',
            color: 'var(--color-ink)',
            fontFamily: 'var(--font-body)',
          } as React.CSSProperties)
        : undefined,
    [isBannerEmbedded, customization]
  );

  return (
    <main
      id={isBannerEmbedded ? undefined : 'main-content'}
      ref={rootRef}
      data-sheet="index"
      data-cancel-animation={cancelAnimation}
      className={isBannerEmbedded ? 'folio-root v34-banner-embedded-root' : 'folio-root'}
      style={embeddedScopeStyle}
      onPointerDown={(e) => {
        if (e.pointerType === 'touch') {
          // Let native touch-action: pan-y drive mobile scroll cleanly without rubber-band snapback
          return;
        }
        if (introActive || rotaryTarget || bossFightOpen || hammerRuntime.dragging) return;
        const t = e.target as HTMLElement | null;
        if (t?.closest('a, input, nav, .folio-minimap-ticks, .secret-hammer-roamer, button:not(.folio-frame)')) return;
        overscrollAnimRef.current?.stop();
        snapAnimRef.current?.stop();
        stageSwipeRef.current = {
          active: true,
          dragging: false,
          pointerType: e.pointerType || 'mouse',
          startX: e.clientX,
          startY: e.clientY,
          startScroll: window.scrollY,
          lastX: e.clientX,
          lastY: e.clientY,
          lastTs: performance.now(),
          velPxPerSec: 0,
        };
      }}
    >
      {!isPreview && (
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
      )}
      <HammerCursorOverlay
        active={!isBannerEmbedded && hammerActive && !hammerRetired && !bossBlackout}
        variant="16bit"
        outlineOuterColor={customization.colors.inkColor}
        outlineInnerColor={customization.colors.accentColor}
        initialPoint={hammerStartPos}
        dismissOnThrow={defeatedOni && !bossFightOpen}
        onThrownAway={() => {
          setHammerActive(false);
          setHammerRetired(true);
        }}
        onUnequip={() => {
          if (!bossFightOpen && !bossBlackout) setHammerActive(false);
        }}
      />

      {/* Uploaded Background Wallpaper Layer */}
      {Boolean(customization.assets.backgroundWallpaperUrl) && (
        <div
          aria-hidden="true"
          className="folio-wallpaper-layer"
          style={{
            backgroundImage: `url(${customization.assets.backgroundWallpaperUrl})`,
            opacity: customization.layout.wallpaperOpacity ?? 0.48,
          }}
        />
      )}

      {/* Atmospheric & Seasonal Weather Layer */}
      <WeatherEffectsOverlay
        enabled={
          (customization.layout.enableWeatherEffects ?? false) &&
          !bossFightOpen &&
          (!enableLandingIntro || !introActive || roomLit)
        }
        mode={customization.layout.weatherMode ?? 'fall'}
        intensity={customization.layout.weatherIntensity ?? 1.1}
        glowIntensity={customization.layout.weatherGlowIntensity ?? 1.2}
        ambientGlow={customization.layout.weatherAmbientGlow ?? true}
        slideIndexMotion={activeIndex}
        viewportSize={previewProps?.viewportSize}
      />

      {/* Roaming Easter Egg Hammer creeping out periodically from viewport borders (disappears once grabbed or retired) */}
      {!isBannerEmbedded && (!enableLandingIntro || !introActive) &&
        !hammerActive &&
        !hammerRetired &&
        !bossFightOpen &&
        !bossBlackout && (
          <button
            type="button"
            className={`secret-hammer-roamer spot-${roamerSpot} ${roamerVisible ? 'peeking' : 'tucked'}`}
            title="Grab the hammer"
            aria-label="Grab the secret hammer"
            tabIndex={roamerVisible ? 0 : -1}
            onClick={(e) => {
              setRoamerVisible(false);
              setFoundHammer(true);
              setHammerStartPos({ x: e.clientX, y: e.clientY });
              setHammerActive(true);
            }}
          >
            <img
              src={roamerHammerUrl}
              alt=""
              draggable={false}
              className="secret-hammer-img"
            />
          </button>
        )}

      <BackgroundSpheresCanvas
        enabled={!isBannerEmbedded && (customization.layout.enableBackgroundSpheres ?? true)}
        count={customization.layout.spheresCount ?? 16}
        opacity={customization.layout.spheresOpacity ?? 0.78}
        seed={customization.layout.spheresSeed ?? 2026}
        physicsMode={customization.layout.spheresPhysicsMode ?? 'magnet'}
        renderStyle={customization.layout.spheresRenderStyle ?? '3d'}
        enableSandClockProgress={customization.layout.enableSandClockProgress ?? true}
        enableBallLogos={customization.layout.enableBallLogos ?? true}
        useHanddrawnBalls={customization.layout.useHanddrawnBalls ?? true}
        customBallSprites={customization.assets.customBallSprites}
        skillLogos={customization.assets.skillLogos ?? []}
        bakedSkillLogos={customization.assets.bakedSkillLogos ?? {}}
        totalSlides={totalFrames}
        scrollProgress={scrollProgress}
        evaporate={activeSlideId === slideOrder[slideOrder.length - 1]}
        introLocked={enableLandingIntro && introActive}
        burstNonce={burstNonce}
        resetShardsNonce={resetShardsNonce}
        viewportSize={previewProps?.viewportSize}
        onSphereBreak={(prog) => {
          if (darkVeilRef.current) {
            darkVeilRef.current.style.opacity =
              prog <= 0 ? '0' : String(Math.min(0.76, prog * 0.76));
          }
          if (prog > 0 && centerRattleRef.current) {
            const amp = Math.round(3 + prog * 8);
            centerRattleRef.current.animate(
              [
                { transform: 'translate3d(0, 0, 0)' },
                { transform: `translate3d(${-amp}px, ${Math.round(amp * 0.5)}px, 0)` },
                { transform: `translate3d(${amp}px, ${-Math.round(amp * 0.4)}px, 0)` },
                { transform: `translate3d(${-Math.round(amp * 0.4)}px, 0, 0)` },
                { transform: 'translate3d(0, 0, 0)' },
              ],
              { duration: 210, easing: 'ease-out' }
            );
          }
        }}
        onTriggerBossFight={() => {
          if (bossFightOpen || bossBlackout) return;
          window.clearTimeout(bossBlackoutTimerRef.current);
          setHammerRetired(false);
          setBossBlackout(true);
          bossBlackoutTimerRef.current = window.setTimeout(() => {
            setHammerActive(true);
            setBossFightOpen(true);
            setBossBlackout(false);
          }, 820);
        }}
        palette={
          customization.layout.ballCustomColors && customization.layout.ballCustomColors.length > 0
            ? [...customization.layout.ballCustomColors, customization.colors.accentColor]
            : [
                customization.colors.inkColor,
                customization.colors.ballPrimaryColor,
                customization.colors.ballSecondaryColor,
                customization.colors.ballAccentColor,
                customization.colors.accentColor,
              ]
        }
      />

      {/* Subtle Persistent Darkness if User Failed Oni Boss Fight */}
      {bossFailedDark && !bossFightOpen && (
        <div className="boss-failed-subtle-dark" aria-hidden="true" />
      )}

      {/* Imperative Progressive Awakening Darkness + Full Spotlight Blackout Transition */}
      {!bossFightOpen && (
        <div
          ref={darkVeilRef}
          aria-hidden="true"
          className={`awakening-dark-veil ${bossBlackout ? 'blackout' : ''}`}
          style={bossBlackout ? { opacity: 1 } : undefined}
        >
          {bossBlackout && <div className="darkroom-spotlight-cone" style={{ opacity: 0.78 }} />}
        </div>
      )}

      {/* 3D Spotlight Darkroom + Pull-String Bulb Switch + Solid N-Sided GK. Tub */}
      <AnimatePresence>
        {enableLandingIntro && introActive && (
          <motion.div
            className="darkroom-overlay"
            initial={{ opacity: 1 }}
            animate={{
              backgroundColor:
                roomLit || introLaunching
                  ? customization.colors.bgColor
                  : '#09090b',
            }}
            exit={{ opacity: 0, scale: 1.05 }}
            transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
          >
            <div
              className="darkroom-noise"
              style={{ opacity: roomLit ? 0.14 : 0.75 }}
              aria-hidden="true"
            />
            <motion.div
              className="darkroom-spotlight-cone"
              style={{ x: '-50%' }}
              animate={{
                opacity: introLaunching ? 1 : roomLit ? 0.38 : 0.75,
                scale: introLaunching ? 1.85 : 1,
              }}
              transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1] }}
              aria-hidden="true"
            />

            <PullStringSwitch lit={roomLit} onToggle={() => setRoomLit((v) => !v)} />

            <Tub3DIntroCanvas
              sides={tubSides}
              ballCount={customization.layout.spheresCount ?? 20}
              seed={customization.layout.spheresSeed ?? 2026}
              tubColor={customization.colors.tubColor || '#0e2249'}
              tubLogoUrl={customization.assets.tubLogoUrl || ''}
              tubLogoText={customization.copy.tubLogoText || 'GK.'}
              tubLogoFont={customization.typography.tubLogoFont || 'sf-rounded'}
              renderStyle={customization.layout.spheresRenderStyle ?? '3d'}
              enableBallLogos={customization.layout.enableBallLogos ?? true}
              useHanddrawnBalls={customization.layout.useHanddrawnBalls ?? true}
              customBallSprites={customization.assets.customBallSprites}
              enableGyro={customization.layout.enableTubGyro ?? true}
              skillLogos={customization.assets.skillLogos ?? []}
              bakedSkillLogos={customization.assets.bakedSkillLogos ?? {}}
              launching={introLaunching}
              roomLit={roomLit}
              onTriggerLaunch={triggerIntroExit}
              viewportSize={previewProps?.viewportSize}
              palette={
                customization.layout.ballCustomColors && customization.layout.ballCustomColors.length > 0
                  ? [...customization.layout.ballCustomColors, '#ffffff']
                  : [
                      customization.colors.ballPrimaryColor,
                      customization.colors.ballSecondaryColor,
                      customization.colors.ballAccentColor,
                      customization.colors.accentColor,
                      '#ffffff',
                    ]
              }
            />
          </motion.div>
        )}
      </AnimatePresence>

      {!isBannerEmbedded && (!enableLandingIntro || !introActive) && (() => {
        const restSize = isCompactMobile ? 64 : 96;
        const dockedOnManifesto =
          activeSlideId === 'manifesto' &&
          Boolean(manifestoLogoDest) &&
          !rotaryTarget &&
          !skillsModalOpen &&
          !resumeModalOpen &&
          !policyOpen &&
          !bossFightOpen;
        const manifestoSurfaceHex =
          customization.layout.slideMeta?.manifesto?.bgColor?.trim() ||
          customization.colors.accentColor;
        const logoDarkSurface = dockedOnManifesto
          ? isHexDark(manifestoSurfaceHex)
          : isHexDark(customization.colors.bgColor);
        const destLeft = dockedOnManifesto && manifestoLogoDest ? manifestoLogoDest.left : 20;
        const destTop = dockedOnManifesto && manifestoLogoDest ? manifestoLogoDest.top : 16;
        const destSize = dockedOnManifesto && manifestoLogoDest ? manifestoLogoDest.size : restSize;
        return (
          <motion.button
            type="button"
            className="v2-top-left-logo-btn"
            aria-label="Scroll to top hero slide"
            title="Karthikeya Ganugula"
            initial={false}
            animate={{
              left: destLeft,
              top: destTop,
              width: destSize,
              height: destSize,
            }}
            transition={{ type: 'spring', stiffness: 210, damping: 25, mass: 0.85 }}
            onClick={() => {
              if (isPreview) {
                handleFocusFrame(0);
                return;
              }
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <AnimatedLogoBadge
              tubLogoUrl={customization.assets.tubLogoUrl || ''}
              tubLogoText={customization.copy.tubLogoText || 'GK.'}
              darkSurface={logoDarkSurface}
              alwaysAnimate={dockedOnManifesto}
              animatedUrl={customization.layout.loaderLogoUrl || '/doodles/logo-animation.png'}
              sizePx={destSize}
            />
          </motion.button>
        );
      })()}

      {!isBannerEmbedded && customization.layout.showAvailabilityBadge && (!enableLandingIntro || !introActive) && (
        <Minimap
          mode="index"
          tickCount={tickCount}
          trackerX={trackerX}
          currentIndex={activeSlideIdxState}
          totalSlides={totalFrames}
          onSeekProgress={handleSeekProgress}
        />
      )}

      <div
        aria-hidden="true"
        className="folio-ghost"
        style={{
          width: '100%',
          height: `calc(100vh + ${maxScroll}px)`,
        }}
      />

      <div ref={centerRattleRef} className="folio-center">
        <motion.div
          className="folio-turntable-stage"
          animate={{
            opacity: enableLandingIntro && introActive ? 0 : isPreview || maxScroll > 0 ? 1 : 0,
            filter: enableLandingIntro && introActive ? 'brightness(0.32)' : 'brightness(1)',
          }}
          transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
          style={{
            width: cardWidth,
            height: cardHeight,
            scale: stageScale,
          }}
        >
          {slideOrder.map((slideId, idx) => renderSlideById(slideId, idx))}
        </motion.div>
      </div>

      {/* 3D Rotary Cam-and-Follower Morph Modal */}
      <AnimatePresence>
        {rotaryTarget && (
          <RotaryDialModal
            sectionTitle={rotaryTarget.title}
            sectionRoute={rotaryTarget.route}
            items={rotaryTarget.items}
            innerRadius={rotaryTarget.innerRadius ?? 128}
            cardForwardZ={customization.layout.dialCardForwardZ ?? 65}
            adaptiveImageRatio={customization.layout.adaptiveImageRatio ?? true}
            displayMode={rotaryTarget.displayMode ?? customization.layout.objectListMode ?? 'flat-circle'}
            onClose={() => setRotaryTarget(null)}
          />
        )}
      </AnimatePresence>

      {/* Skills & Achievements Rotating Disc Showcase */}
      {skillsModalOpen && (
        <SkillsAchievementsModal
          skills={customization.skills}
          sectionRoute="/skills"
          onClose={() => setSkillsModalOpen(false)}
        />
      )}

      {/* Direct Site-Style Resume Popup with PDF Download Only */}
      {resumeModalOpen && (
        <div
          className="modal-backdrop resume-popup-backdrop resume-popup-printable"
          role="dialog"
          aria-modal="true"
          aria-labelledby="resume-modal-title"
          onClick={() => setResumeModalOpen(false)}
        >
          <div className="resume-popup-shell" onClick={(e) => e.stopPropagation()}>
            <div className="resume-popup-header">
              <div>
                <span className="mono" style={{ color: 'var(--color-ink-muted)', fontSize: '0.72rem' }}>
                  CURRICULUM VITAE // {profile?.full_name || 'Karthikeya Ganugula'}
                </span>
                <h2 id="resume-modal-title" style={{ margin: '2px 0 0', fontSize: '1.25rem' }}>
                  Resume
                </h2>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <Link
                  to="/resume"
                  className="mono-pill-btn"
                  onClick={() => setResumeModalOpen(false)}
                >
                  Preview
                </Link>
                {customization.assets.resumePdfUrl ? (
                  <a
                    href={customization.assets.resumePdfUrl}
                    download
                    className="mono-pill-btn primary"
                  >
                    Download PDF
                  </a>
                ) : (
                  <button
                    type="button"
                    className="mono-pill-btn primary"
                    onClick={() => {
                      window.open('/resume?print=1', '_blank', 'noopener,noreferrer');
                    }}
                  >
                    Download PDF
                  </button>
                )}
                <button
                  type="button"
                  className="modal-close-circle"
                  aria-label="Close resume"
                  onClick={() => setResumeModalOpen(false)}
                >
                  ×
                </button>
              </div>
            </div>
            <div className="resume-popup-body">
              {profile ? (
                <ResumeSheetPreview
                  profile={profile as unknown as Parameters<typeof ResumeSheetPreview>[0]['profile']}
                  customization={{
                    contactEmail: profile.email || 'karthikeyaganugula07@gmail.com',
                    contactPhone: profile.phone || '',
                    internshipTitle: customization.copy.practiceRole,
                    internshipMeta: `${customization.copy.practiceOrg} · ${customization.copy.practicePeriod}`,
                    internshipSummary: customization.copy.practiceSummary,
                    internshipTags: `${customization.skills.languages}, ${customization.skills.systemsAndWeb}`,
                  }}
                  projects={projects as unknown as Parameters<typeof ResumeSheetPreview>[0]['projects']}
                  certificates={certificates as unknown as Parameters<typeof ResumeSheetPreview>[0]['certificates']}
                  createdDateLabel={data?.publicResume?.created_date_label || 'Live'}
                />
              ) : (
                <p className="mono">LOADING RESUME...</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Easter Egg Oni Demon Boss Fight Overlay */}
      <AnimatePresence>
        {!isBannerEmbedded && bossFightOpen && (
          <OniBossBattle
            celebrationPalette={[
              customization.colors.accentColor,
              customization.colors.ballPrimaryColor,
              customization.colors.ballSecondaryColor,
              customization.colors.ballAccentColor,
              '#ffffff',
            ]}
            onVictory={() => {
              window.clearTimeout(bossBlackoutTimerRef.current);
              setDefeatedOni(true);
              setBossFailedDark(false);
              setBossBlackout(false);
              if (darkVeilRef.current) darkVeilRef.current.style.opacity = '0';
            }}
            onDefeat={() => {
              window.clearTimeout(bossBlackoutTimerRef.current);
              setBossFailedDark(true);
              setBossBlackout(false);
              if (darkVeilRef.current) darkVeilRef.current.style.opacity = '0';
            }}
            onExit={() => {
              window.clearTimeout(bossBlackoutTimerRef.current);
              setBossFightOpen(false);
              setBossBlackout(false);
              // Keep hammer active if defeatedOni so user can spin & fling it away for the session
              setHammerActive(true);
              if (darkVeilRef.current) darkVeilRef.current.style.opacity = '0';
              setResetShardsNonce((n) => n + 1);
              setBurstNonce((n) => n + 1);
            }}
          />
        )}
      </AnimatePresence>

      {/* Boss-Fight Victory Floating Invite to /skies */}
      {!isBannerEmbedded && defeatedOni && !bossFightOpen && !skiesVictoryDismissed && (
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          style={{
            position: 'fixed',
            right: '24px',
            bottom: '24px',
            zIndex: 85,
            maxWidth: '340px',
            padding: '16px 18px',
            borderRadius: '18px',
            border: 'none',
            background: 'var(--color-surface)',
            color: 'var(--color-ink)',
            boxShadow: '0 14px 36px rgba(0, 0, 0, 0.22)',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <div style={{ fontWeight: 700, fontSize: '1rem' }}>
              Seems like you like games too!
            </div>
            <button
              type="button"
              aria-label="Dismiss interactive portfolio prompt"
              onClick={() => setSkiesVictoryDismissed(true)}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                fontWeight: 800,
                fontSize: '16px',
                color: 'var(--color-ink)',
                lineHeight: 1,
                flexShrink: 0,
              }}
            >
              ×
            </button>
          </div>
          <a
            href="/skies"
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                e.preventDefault();
                window.history.pushState({}, '', '/skies');
              }
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              padding: '9px 14px',
              borderRadius: '999px',
              border: '1.5px solid var(--color-ink)',
              background: 'var(--color-accent)',
              color: 'var(--color-ink)',
              fontFamily: 'var(--font-mono)',
              fontSize: '12px',
              fontWeight: 800,
              textDecoration: 'none',
            }}
          >
            <span>Try the Interactive Version</span>
            <span aria-hidden="true">→</span>
          </a>
        </motion.div>
      )}

      {/* Privacy & Open-Source Repository Usage Policy Modal */}
      {policyOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="policy-modal-title"
          onClick={() => setPolicyOpen(false)}
        >
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '16px',
              }}
            >
              <h2 id="policy-modal-title" className="project-card-title">
                Privacy &amp; Open-Source Repository Usage Policy
              </h2>
              <button
                type="button"
                className="modal-close-circle"
                aria-label="Close policy"
                onClick={() => setPolicyOpen(false)}
              >
                ×
              </button>
            </div>
            {Boolean(customization.assets.backgroundWallpaperUrl) && (
              <p style={{ lineHeight: 1.6, marginBottom: '12px' }}>
                <strong>Fair-Use &amp; Background Image Attribution:</strong> This background
                wallpaper is displayed strictly for non-commercial personal showcase and visual
                demonstration under Fair Use principles; all original artwork rights remain with
                their respective copyright holders.
              </p>
            )}
            <p style={{ lineHeight: 1.6, marginBottom: '12px' }}>
              <strong>Privacy:</strong> This public portfolio serves read-only academic,
              engineering, and credential artifacts without third-party advertising trackers or
              behavioral profiling cookies. Administrative session cookies are strictly{' '}
              <code>HttpOnly</code> and <code>SameSite=Strict</code>.
            </p>
            <p style={{ lineHeight: 1.6 }}>
              <strong>Repository Usage Rights:</strong> Linked open-source repositories may be
              inspected and referenced for technical evaluation and educational study under their
              respective licenses. Unauthorized commercial repackaging or stripping author
              attribution is prohibited.
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
