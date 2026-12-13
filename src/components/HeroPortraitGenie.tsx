import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FileText, Mail, Phone, Printer } from 'lucide-react';
import { ResumeSnapshotItem, SiteCustomization } from '../types/portfolio';
import {
  computeHeroPortraitHaloHash,
  computeHeroTitleSpriteHash,
  renderHeroTitleSpriteCanvas,
} from '../utils/titleSpritePrepare';
import {
  GitHubIcon,
  InstagramIcon,
  LeetCodeIcon,
  LinkedInIcon,
} from './SocialBrandIcons';

export type GeniePhase = 'hero' | 'to-dock' | 'docked' | 'to-hero';

interface RectFrame {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Pt {
  x: number;
  y: number;
  r: number;
}

const GENIE_DUR_MS = 740;
const SCROLL_TRIGGER_DOWN_PX = 48;
const SCROLL_TRIGGER_UP_PX = 22;

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeInQuad = (t: number) => t * t;

/**
 * Renders one sprite (portrait cutout or hero display title) through a 60fps
 * scanline Genie warp. Automatically adapts funnel direction for desktop
 * top-right dock vs mobile bottom-center dock.
 */
function drawGenieSprite(
  ctx: CanvasRenderingContext2D,
  offscreen: HTMLCanvasElement,
  progress01: number,
  dock: Pt,
  srcFrame: RectFrame,
  fadeAlpha: number,
  rowStride = 1
): void {
  const srcH = offscreen.height;
  const srcW = offscreen.width;
  if (srcH <= 0 || srcW <= 0 || srcFrame.w <= 1 || srcFrame.h <= 1 || fadeAlpha <= 0.01) return;

  const t = clamp(progress01, 0, 1);
  const srcCenterY = srcFrame.y + srcFrame.h * 0.5;
  const dockBelow = dock.y > srcCenterY;
  const stride = Math.max(1, rowStride);
  const rowStepH = Math.max(1.2, (srcFrame.h / srcH) * stride + 0.85);

  ctx.save();
  if (fadeAlpha < 1) {
    ctx.globalAlpha = clamp(fadeAlpha, 0, 1);
  }

  for (let y = 0; y < srcH; y += stride) {
    const r = y / srcH;
    // If dock is below (mobile bottom bar), bottom scanlines lead; if above (desktop top-right), top leads.
    const rDock = dockBelow ? 1 - r : r;
    const rowXStart = rDock * 0.62;
    const xE = easeInOutCubic(clamp((t - rowXStart) / (1 - rowXStart), 0, 1));
    const rowYStart = rDock * 0.22;
    const yE = easeInQuad(clamp((t - rowYStart) / (1 - rowYStart), 0, 1));

    const left = lerp(srcFrame.x, dock.x - dock.r * 0.72, xE);
    const right = lerp(srcFrame.x + srcFrame.w, dock.x + dock.r * 0.72, xE);
    const destY = lerp(
      srcFrame.y + r * srcFrame.h,
      dock.y + (r - 0.5) * dock.r * 1.44,
      yE
    );
    const rowW = right - left;
    if (rowW < 0.8) continue;

    const sliceH = Math.min(stride, srcH - y);
    ctx.drawImage(offscreen, 0, y, srcW, sliceH, left, destY, rowW, rowStepH);
  }
  ctx.restore();
}

/**
 * Fits an aspect-locked title sprite box inside the measured `<h1>` container
 * so short or long 2-line titles keep identical visual proportions at any zoom.
 */
function fitTitleFrameToSprite(
  rawBox: RectFrame,
  sprite: HTMLCanvasElement
): RectFrame {
  if (sprite.width <= 0 || sprite.height <= 0) return rawBox;
  const spriteAspect = sprite.width / sprite.height;
  const fitH = Math.min(rawBox.h, rawBox.w / spriteAspect);
  const fitW = fitH * spriteAspect;
  return {
    x: rawBox.x + (rawBox.w - fitW) / 2,
    y: rawBox.y + (rawBox.h - fitH) / 2,
    w: fitW,
    h: fitH,
  };
}

function downscaleCanvasToHeight(
  source: HTMLCanvasElement | HTMLImageElement,
  naturalW: number,
  naturalH: number,
  targetH: number
): HTMLCanvasElement | null {
  const aspect =
    naturalW > 0 && naturalH > 0 ? naturalW / naturalH : 2.5;
  const targetW = Math.max(48, Math.round(targetH * aspect));
  const off = document.createElement('canvas');
  off.width = targetW;
  off.height = targetH;
  const ctx = off.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, targetW, targetH);
  return off;
}

/**
 * Inspects rendered image alpha rows to find any transparent margin below the
 * subject so even previously-uploaded cutouts sit pixel-flush on the divider line.
 */
function measureBottomGapFraction(off: HTMLCanvasElement): number {
  const ctx = off.getContext('2d');
  if (!ctx || off.width <= 0 || off.height <= 0) return 0;
  const { data } = ctx.getImageData(0, 0, off.width, off.height);
  for (let y = off.height - 1; y >= 0; y--) {
    const rowOff = y * off.width * 4;
    for (let x = 0; x < off.width; x++) {
      if (data[rowOff + x * 4 + 3] > 180) {
        const emptyRows = off.height - 1 - y;
        return emptyRows / off.height;
      }
    }
  }
  return 0;
}

function isSafeHttpUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isSafeMediaOrHttpUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/media/')) return true;
  return isSafeHttpUrl(url);
}

interface FloatingProfileDockProps {
  customization: SiteCustomization;
  fullName: string;
  contactPhone: string;
  showPortraitInCircle: boolean;
  railExpanded: boolean;
  hideRailForContact?: boolean;
  publicResume?: ResumeSnapshotItem | null;
  onNavigate?: (path: string) => void;
  dockTargetRef: React.RefObject<HTMLDivElement | null>;
}

export const FloatingProfileDock: React.FC<FloatingProfileDockProps> = ({
  customization,
  fullName,
  contactPhone,
  showPortraitInCircle,
  railExpanded,
  hideRailForContact = false,
  publicResume = null,
  onNavigate,
  dockTargetRef,
}) => {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const sanitizedTel = contactPhone.replace(/[^+\d]/g, '');
  const rawPortraitUrl = isSafeMediaOrHttpUrl(customization.heroPortraitUrl)
    ? customization.heroPortraitUrl
    : '';
  const resolvedHaloColor =
    customization.heroHaloColor || customization.accentColor;
  const resolvedHaloIntensity =
    customization.enableHeroHalo === true ? (customization.heroHaloIntensity ?? 1) : 0;
  const expectedPortraitHaloHash = rawPortraitUrl
    ? computeHeroPortraitHaloHash(
        rawPortraitUrl,
        resolvedHaloColor,
        resolvedHaloIntensity
      )
    : '';
  const bakedPortraitHaloUrl =
    rawPortraitUrl &&
    isSafeMediaOrHttpUrl(customization.heroPortraitHaloUrl || '') &&
    customization.heroPortraitHaloHash === expectedPortraitHaloHash
      ? customization.heroPortraitHaloUrl || ''
      : '';
  const portraitCircleUrl = bakedPortraitHaloUrl || rawPortraitUrl;
  const hasPortrait = Boolean(portraitCircleUrl);
  const hasResume = isSafeMediaOrHttpUrl(customization.resumePdfUrl);
  const mailHref = `mailto:${encodeURIComponent(
    customization.contactEmail
  )}?subject=${encodeURIComponent(`Connecting with ${fullName}`)}`;

  const initials =
    fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'KG';

  return (
    <div className="vm-floating-right-cluster">
      <div
        className={`vm-profile-circle-wrap ${
          showPortraitInCircle ? 'is-circle-visible' : 'is-circle-hidden'
        }`}
        aria-hidden={!showPortraitInCircle}
        onMouseEnter={() => {
          if (showPortraitInCircle) setPopoverOpen(true);
        }}
        onMouseLeave={() => setPopoverOpen(false)}
        onFocus={() => {
          if (showPortraitInCircle) setPopoverOpen(true);
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setPopoverOpen(false);
          }
        }}
      >
        <div
          ref={dockTargetRef}
          tabIndex={showPortraitInCircle ? 0 : -1}
          role="button"
          aria-label={`${fullName} profile, resume and email actions`}
          aria-expanded={popoverOpen}
          className={`vm-profile-circle ${
            showPortraitInCircle && hasPortrait ? 'is-filled' : ''
          }`}
          onClick={() => {
            if (showPortraitInCircle) setPopoverOpen((prev) => !prev);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setPopoverOpen(false);
          }}
        >
          {!hasPortrait && (
            <span className="vm-profile-circle-initials">{initials}</span>
          )}
          {hasPortrait && (
            <img
              src={portraitCircleUrl}
              alt={fullName}
              decoding="sync"
              className={`vm-profile-circle-img ${
                showPortraitInCircle ? 'is-visible' : ''
              }`}
              style={{
                transformOrigin: 'center top',
                transform: `translate(${customization.dockedPortraitOffsetX ?? 0}%, ${customization.dockedPortraitOffsetY ?? 12}%) scale(${customization.dockedPortraitScale ?? 1.45})`,
              }}
            />
          )}
        </div>

        <div
          className={`vm-profile-popover ${popoverOpen ? 'is-open' : ''}`}
          role="dialog"
          aria-label="Quick contact and resume"
        >
          <span className="vm-profile-popover-title">{fullName}</span>
          <a
            href={mailHref}
            className="vm-profile-popover-action"
            title={`Draft email to ${customization.contactEmail}`}
          >
            <Mail size={14} />
            <span>{customization.contactEmail}</span>
          </a>
          {publicResume ? (
            <>
              <a
                href="/resume"
                className="vm-profile-popover-action vm-profile-popover-action-accent"
                onClick={(e) => {
                  if (onNavigate) {
                    e.preventDefault();
                    setPopoverOpen(false);
                    onNavigate('/resume');
                  }
                }}
              >
                <FileText size={14} />
                <span>VIEW LIVE RESUME (/resume)</span>
              </a>
              <a
                href="/resume?print=1"
                className="vm-profile-popover-action"
                onClick={(e) => {
                  if (onNavigate) {
                    e.preventDefault();
                    setPopoverOpen(false);
                    onNavigate('/resume?print=1');
                  }
                }}
              >
                <Printer size={14} />
                <span>PRINT / SAVE A4 PDF</span>
              </a>
              <a
                href="/resume.tex"
                target="_blank"
                rel="noopener noreferrer"
                className="vm-profile-popover-action"
              >
                <FileText size={14} />
                <span>DOWNLOAD RAW .TEX ↗</span>
              </a>
            </>
          ) : hasResume ? (
            <a
              href={customization.resumePdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="vm-profile-popover-action vm-profile-popover-action-accent"
            >
              <FileText size={14} />
              <span>VIEW RESUME PDF ↗</span>
            </a>
          ) : (
            <span className="vm-profile-popover-muted">
              PUBLISH RESUME OR UPLOAD PDF IN ADMIN
            </span>
          )}
        </div>
      </div>

      {customization.showHeroSocialRail && (
        <aside
          id="vm-hero-rail"
          className={`vm-hero-rail ${
            railExpanded && !hideRailForContact ? 'is-expanded' : 'is-collapsed'
          } ${hideRailForContact ? 'is-contact-dispersed' : ''}`}
          aria-label="Direct social and contact channels"
          aria-hidden={hideRailForContact || !railExpanded}
        >
          {isSafeHttpUrl(customization.linkedinUrl) && (
            <a
              href={customization.linkedinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="vm-hero-rail-btn"
              data-rail-channel="linkedin"
              aria-label="LinkedIn"
              title="LinkedIn"
            >
              <LinkedInIcon size={18} />
            </a>
          )}
          {isSafeHttpUrl(customization.leetcodeUrl) && (
            <a
              href={customization.leetcodeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="vm-hero-rail-btn"
              data-rail-channel="leetcode"
              aria-label="LeetCode"
              title="LeetCode"
            >
              <LeetCodeIcon size={18} />
            </a>
          )}
          {isSafeHttpUrl(customization.githubUrl) && (
            <a
              href={customization.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="vm-hero-rail-btn"
              data-rail-channel="github"
              aria-label="GitHub"
              title="GitHub"
            >
              <GitHubIcon size={18} />
            </a>
          )}
          {isSafeHttpUrl(customization.instagramUrl) && (
            <a
              href={customization.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="vm-hero-rail-btn"
              data-rail-channel="instagram"
              aria-label="Instagram"
              title="Instagram"
            >
              <InstagramIcon size={18} />
            </a>
          )}
          <a
            href={mailHref}
            className="vm-hero-rail-btn"
            data-rail-channel="email"
            aria-label={`Mail ${customization.contactEmail}`}
            title={customization.contactEmail}
          >
            <Mail size={18} />
          </a>
          <a
            href={`tel:${sanitizedTel}`}
            className="vm-hero-rail-btn"
            data-rail-channel="call"
            aria-label={`Call ${customization.contactPhone}`}
            title={customization.contactPhone}
          >
            <Phone size={18} />
          </a>
        </aside>
      )}
    </div>
  );
};

interface HeroPortraitControllerProps {
  customization: SiteCustomization;
  fullName: string;
  dockTargetRef: React.RefObject<HTMLDivElement | null>;
  titleRef: React.RefObject<HTMLHeadingElement | null>;
  phase: GeniePhase;
  onPhaseChange: (next: GeniePhase) => void;
  disableScrollGenie?: boolean;
}

export const HeroPortraitStage: React.FC<HeroPortraitControllerProps> = ({
  customization,
  fullName,
  dockTargetRef,
  titleRef,
  phase,
  onPhaseChange,
  disableScrollGenie = false,
}) => {
  const [emerged, setEmerged] = useState(false);
  const [hasEnteredGenie, setHasEnteredGenie] = useState(false);
  const [bottomShiftPct, setBottomShiftPct] = useState(0);
  const [viewportBucket, setViewportBucket] = useState<number>(() =>
    typeof window !== 'undefined' && window.innerWidth <= 960
      ? Math.round(window.innerWidth / 32)
      : 0
  );
  const portraitWrapRef = useRef<HTMLDivElement | null>(null);
  const portraitImgRef = useRef<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const titleOffscreenRef = useRef<HTMLCanvasElement | null>(null);

  const rafRef = useRef<number>(0);
  const clearRafRef = useRef<number>(0);
  const progressRef = useRef<number>(0);
  const targetRef = useRef<number>(0);

  const rawPortraitUrl = isSafeMediaOrHttpUrl(customization.heroPortraitUrl)
    ? customization.heroPortraitUrl
    : '';
  const resolvedHaloColor =
    customization.heroHaloColor || customization.accentColor;
  const resolvedHaloIntensity =
    customization.enableHeroHalo === true ? (customization.heroHaloIntensity ?? 1) : 0;
  const expectedPortraitHaloHash = rawPortraitUrl
    ? computeHeroPortraitHaloHash(
        rawPortraitUrl,
        resolvedHaloColor,
        resolvedHaloIntensity
      )
    : '';
  const bakedPortraitHaloUrl =
    rawPortraitUrl &&
    isSafeMediaOrHttpUrl(customization.heroPortraitHaloUrl || '') &&
    customization.heroPortraitHaloHash === expectedPortraitHaloHash
      ? customization.heroPortraitHaloUrl || ''
      : '';
  const portraitUrl = bakedPortraitHaloUrl || rawPortraitUrl;

  const spriteOptions = {
    line1: customization.heroTitleLine1,
    line2: customization.heroTitleLine2,
    displayFont: customization.displayFont,
    heroSizeVw: customization.heroSizeVw,
    textColor: customization.secondaryBg,
    haloColor: resolvedHaloColor,
    haloIntensity: resolvedHaloIntensity,
  };
  const expectedSpriteHash = computeHeroTitleSpriteHash(spriteOptions);
  const rawTitleSpriteUrl = isSafeMediaOrHttpUrl(
    customization.heroTitleSpriteUrl || ''
  )
    ? customization.heroTitleSpriteUrl || ''
    : '';
  const titleSpriteUrl =
    customization.heroTitleSpriteHash === expectedSpriteHash
      ? rawTitleSpriteUrl
      : '';
  const scaleMultiplier = clamp(
    Number(customization.heroPortraitScale || 1),
    0.5,
    2.2
  );

  // Re-evaluate title sprite wrapping cleanly across desktop vs mobile breakpoints
  useEffect(() => {
    const onResize = () => {
      const nextBucket =
        window.innerWidth <= 960 ? Math.round(window.innerWidth / 32) : 0;
      setViewportBucket((prev) => (prev === nextBucket ? prev : nextBucket));
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Pre-load the Admin-baked hero title sprite PNG (or bake responsive mobile sprite so line wraps match 1:1)
  useEffect(() => {
    titleOffscreenRef.current = null;
    let cancelled = false;
    let idleTimer = 0;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
    const isNarrowViewport = vw <= 960;

    if (titleSpriteUrl && !isNarrowViewport) {
      const spriteImg = new Image();
      spriteImg.crossOrigin = 'anonymous';
      spriteImg.onload = () => {
        if (cancelled) return;
        const off = downscaleCanvasToHeight(
          spriteImg,
          spriteImg.naturalWidth,
          spriteImg.naturalHeight,
          96
        );
        if (off) titleOffscreenRef.current = off;
      };
      spriteImg.onerror = () => {
        if (!cancelled) titleOffscreenRef.current = null;
      };
      spriteImg.src = titleSpriteUrl;
    } else {
      idleTimer = window.setTimeout(() => {
        const containerW =
          titleRef.current?.clientWidth ||
          (isNarrowViewport ? Math.max(260, vw - 36) : 1200);
        renderHeroTitleSpriteCanvas({
          line1: customization.heroTitleLine1,
          line2: customization.heroTitleLine2,
          displayFont: customization.displayFont,
          heroSizeVw: customization.heroSizeVw,
          textColor: customization.secondaryBg,
          haloColor: resolvedHaloColor,
          haloIntensity: resolvedHaloIntensity,
          viewportWidthPx: isNarrowViewport ? vw : 1440,
          containerWidthPx: containerW,
        })
          .then((baked) => {
            if (cancelled) return;
            titleOffscreenRef.current = downscaleCanvasToHeight(
              baked,
              baked.width,
              baked.height,
              isNarrowViewport ? 80 : 96
            );
          })
          .catch(() => {
            if (!cancelled) titleOffscreenRef.current = null;
          });
      }, isNarrowViewport ? 120 : 650);
    }

    return () => {
      cancelled = true;
      window.clearTimeout(idleTimer);
    };
  }, [
    titleSpriteUrl,
    viewportBucket,
    titleRef,
    customization.heroTitleLine1,
    customization.heroTitleLine2,
    customization.displayFont,
    customization.heroSizeVw,
    customization.secondaryBg,
    customization.accentColor,
    customization.heroHaloColor,
    customization.heroHaloIntensity,
  ]);

  // Pre-rasterize uploaded PNG into compact offscreen canvas + compute exact bottom alignment
  useEffect(() => {
    offscreenRef.current = null;
    setEmerged(false);
    setBottomShiftPct(0);
    if (!portraitUrl) return;

    let cancelled = false;
    const isNarrow = typeof window !== 'undefined' && window.innerWidth <= 768;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      const targetH = isNarrow ? 84 : 108;
      const aspect =
        img.naturalWidth > 0 && img.naturalHeight > 0
          ? img.naturalWidth / img.naturalHeight
          : 0.85;
      const targetW = Math.max(64, Math.round(targetH * aspect));
      const off = document.createElement('canvas');
      off.width = targetW;
      off.height = targetH;
      const ctx = off.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(img, 0, 0, targetW, targetH);
        offscreenRef.current = off;
        const emptyFrac = measureBottomGapFraction(off);
        if (emptyFrac > 0.005 && emptyFrac < 0.72) {
          setBottomShiftPct(Number((emptyFrac * 100).toFixed(2)));
        }
      }
      requestAnimationFrame(() => {
        if (!cancelled) setEmerged(true);
      });
    };
    img.onerror = () => {
      offscreenRef.current = null;
    };
    img.src = portraitUrl;

    return () => {
      cancelled = true;
    };
  }, [portraitUrl]);

  const getDockPoint = useCallback((): Pt => {
    const el = dockTargetRef.current;
    if (!el) return { x: window.innerWidth - 52, y: 45, r: 26 };
    const rect = el.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      r: rect.width / 2,
    };
  }, [dockTargetRef]);

  const getRectOrFallback = useCallback(
    (el: HTMLElement | null, fallback: RectFrame): RectFrame => {
      if (el) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 12 && rect.height > 12) {
          return { x: rect.left, y: rect.top, w: rect.width, h: rect.height };
        }
      }
      return fallback;
    },
    []
  );

  const scheduleDelayedClear = useCallback(() => {
    cancelAnimationFrame(clearRafRef.current);
    let framesLeft = 6;
    const stepClear = () => {
      if (framesLeft > 0) {
        framesLeft -= 1;
        clearRafRef.current = requestAnimationFrame(stepClear);
        return;
      }
      const cvs = canvasRef.current;
      if (cvs) {
        cvs.getContext('2d')?.clearRect(0, 0, cvs.width, cvs.height);
      }
    };
    clearRafRef.current = requestAnimationFrame(stepClear);
  }, []);

  const animateTowards = useCallback(
    (nextTarget: 0 | 1) => {
      targetRef.current = nextTarget;
      const desiredSettledPhase: GeniePhase = nextTarget === 1 ? 'docked' : 'hero';

      if (Math.abs(progressRef.current - nextTarget) < 0.001) {
        onPhaseChange(desiredSettledPhase);
        scheduleDelayedClear();
        return;
      }

      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const portraitOff = offscreenRef.current;
      const titleOff = titleOffscreenRef.current;
      const cvs = canvasRef.current;
      const stageEl = titleRef.current?.closest('.vm-hero-stage') as HTMLElement | null;
      const getHorizonY = () => {
        if (!stageEl) return window.innerHeight * 0.68;
        return stageEl.getBoundingClientRect().bottom;
      };

      const rawTitleFrame = getRectOrFallback(titleRef.current, {
        x: window.innerWidth * 0.12,
        y: 110,
        w: window.innerWidth * 0.76,
        h: 160,
      });
      const titleFrame = titleOff
        ? fitTitleFrameToSprite(rawTitleFrame, titleOff)
        : rawTitleFrame;

      if ((!portraitOff && !titleOff) || !cvs || reducedMotion) {
        progressRef.current = nextTarget;
        onPhaseChange(desiredSettledPhase);
        scheduleDelayedClear();
        return;
      }

      cancelAnimationFrame(clearRafRef.current);
      const viewW = window.innerWidth;
      const viewH = window.innerHeight;
      const isCompact = viewW <= 768 || window.matchMedia('(pointer: coarse)').matches;
      const dpr = isCompact
        ? Math.min(window.devicePixelRatio || 1, 1.35)
        : Math.min(window.devicePixelRatio || 1, 2);
      const rowStride = isCompact ? 2 : 1;
      const backingW = Math.max(1, Math.round(viewW * dpr));
      const backingH = Math.max(1, Math.round(viewH * dpr));
      if (cvs.width !== backingW || cvs.height !== backingH) {
        cvs.width = backingW;
        cvs.height = backingH;
      }
      const ctx = cvs.getContext('2d');
      if (!ctx) {
        progressRef.current = nextTarget;
        onPhaseChange(desiredSettledPhase);
        return;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = true;

      const portraitFrame = getRectOrFallback(
        portraitImgRef.current || portraitWrapRef.current,
        {
          x: (viewW - 260 * scaleMultiplier) / 2,
          y: Math.max(88, viewH * 0.25),
          w: 260 * scaleMultiplier,
          h: 320 * scaleMultiplier,
        }
      );
      const dockPt = getDockPoint();

      const drawLocalizedHeroFrame = (
        p: number,
        tFrame: RectFrame,
        pFrame: RectFrame
      ) => {
        const horizonY = getHorizonY();
        const dockBelow = dockPt.y > pFrame.y + pFrame.h * 0.5;
        const clipBottom = dockBelow
          ? lerp(horizonY, dockPt.y + dockPt.r + 8, clamp(p * 2.4, 0, 1))
          : Math.max(dockPt.y + dockPt.r + 12, horizonY);

        ctx.clearRect(0, 0, viewW, viewH);
        ctx.save();
        // Horizon threshold: keep portrait bottom crisp on hero horizon at rest, opening smoothly toward mobile bottom dock
        ctx.beginPath();
        ctx.rect(0, 0, viewW, Math.max(0, clipBottom));
        ctx.clip();

        if (titleOff) {
          const titleFade = Math.pow(clamp(1 - p * 1.15, 0, 1), 1.35);
          if (titleFade > 0.02) {
            drawGenieSprite(ctx, titleOff, p, dockPt, tFrame, titleFade, rowStride);
          }
        }
        if (portraitOff) {
          drawGenieSprite(ctx, portraitOff, p, dockPt, pFrame, 1, rowStride);
        }
        ctx.restore();
      };

      // Paint initial frame synchronously, then switch DOM visibility cleanly on next frame -> 0 flicker
      drawLocalizedHeroFrame(progressRef.current, titleFrame, portraitFrame);

      cancelAnimationFrame(rafRef.current);
      let prevTs: number | null = null;
      let phaseSwitched = false;

      const tick = (ts: number) => {
        if (!phaseSwitched) {
          phaseSwitched = true;
          onPhaseChange(nextTarget === 1 ? 'to-dock' : 'to-hero');
        }
        if (prevTs === null) prevTs = ts;
        const dt = Math.min(48, Math.max(0, ts - prevTs));
        prevTs = ts;

        const dir = targetRef.current > progressRef.current ? 1 : -1;
        // Fast-scroll protection: desktop skips once hero horizon clears top dock; mobile skips only if scrolled well past stage
        const speedBoost =
          dir === 1 ? clamp(1 + window.scrollY / 280, 1, 2.15) : 1;
        const horizonNow = getHorizonY();
        const dockBelowNow = dockPt.y > portraitFrame.y + portraitFrame.h * 0.5;
        const fastClear = dockBelowNow
          ? horizonNow <= 24
          : horizonNow <= dockPt.y + 36;
        if (dir === 1 && fastClear) {
          progressRef.current = 1;
          setHasEnteredGenie(true);
          onPhaseChange('docked');
          scheduleDelayedClear();
          return;
        }

        const nextVal =
          progressRef.current + (dir * dt * speedBoost) / GENIE_DUR_MS;
        const clamped =
          dir === 1
            ? Math.min(targetRef.current, clamp(nextVal, 0, 1))
            : Math.max(targetRef.current, clamp(nextVal, 0, 1));

        progressRef.current = clamped;

        // Refresh title & portrait base coords relative to current scroll so fast scroll stays aligned
        const activeTitleFrame = titleOff
          ? fitTitleFrameToSprite(
              getRectOrFallback(titleRef.current, rawTitleFrame),
              titleOff
            )
          : titleFrame;
        const activePortraitFrame = getRectOrFallback(
          portraitImgRef.current || portraitWrapRef.current,
          portraitFrame
        );

        drawLocalizedHeroFrame(clamped, activeTitleFrame, activePortraitFrame);

        if (Math.abs(clamped - targetRef.current) > 0.002) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          progressRef.current = targetRef.current;
          if (targetRef.current === 1) {
            setHasEnteredGenie(true);
          }
          onPhaseChange(targetRef.current === 1 ? 'docked' : 'hero');
          scheduleDelayedClear();
        }
      };

      rafRef.current = requestAnimationFrame(tick);
    },
    [
      getDockPoint,
      getRectOrFallback,
      onPhaseChange,
      scaleMultiplier,
      scheduleDelayedClear,
      titleRef,
    ]
  );

  useEffect(() => {
    if (disableScrollGenie) {
      progressRef.current = 0;
      targetRef.current = 0;
      onPhaseChange('hero');
      return;
    }
    const syncToScroll = () => {
      const y = window.scrollY;
      if (y > SCROLL_TRIGGER_DOWN_PX && targetRef.current !== 1) {
        setHasEnteredGenie(true);
        animateTowards(1);
      } else if (y <= SCROLL_TRIGGER_UP_PX && targetRef.current !== 0) {
        animateTowards(0);
      }
    };

    if (window.scrollY > SCROLL_TRIGGER_DOWN_PX) {
      progressRef.current = 1;
      targetRef.current = 1;
      setHasEnteredGenie(true);
      onPhaseChange('docked');
    } else {
      progressRef.current = 0;
      targetRef.current = 0;
      onPhaseChange('hero');
    }

    window.addEventListener('scroll', syncToScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', syncToScroll);
      cancelAnimationFrame(rafRef.current);
      cancelAnimationFrame(clearRafRef.current);
    };
  }, [portraitUrl, animateTowards, onPhaseChange, disableScrollGenie]);

  const isPortraitVisibleInHero = phase === 'hero';

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="vm-genie-canvas"
      />
      {portraitUrl && (
        <div
          className="vm-hero-portrait-clip"
          aria-hidden={!isPortraitVisibleInHero}
        >
          <div
            ref={portraitWrapRef}
            className={`vm-hero-portrait-inner ${
              emerged ? 'is-emerged' : ''
            } ${hasEnteredGenie ? 'is-genie-restored' : ''} ${
              isPortraitVisibleInHero ? '' : 'is-hidden-for-genie'
            }`}
            style={{
              transform: emerged
                ? `scale(${scaleMultiplier}) translateY(0%)`
                : `scale(${scaleMultiplier}) translateY(108%)`,
            }}
          >
            {resolvedHaloIntensity > 0 && (
              <div className="vm-hero-portrait-aura" aria-hidden="true" />
            )}
            <img
              ref={portraitImgRef}
              src={portraitUrl}
              alt={fullName}
              decoding="sync"
              data-cursor-media="true"
              className="vm-hero-portrait-img"
              style={
                bottomShiftPct > 0
                  ? ({
                      '--portrait-bottom-shift': `${bottomShiftPct}%`,
                    } as React.CSSProperties)
                  : undefined
              }
            />
          </div>
        </div>
      )}
    </>
  );
};
