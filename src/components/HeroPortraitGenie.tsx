import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FileText, Mail, Phone } from 'lucide-react';
import { SiteCustomization } from '../types/portfolio';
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

const GENIE_DUR_MS = 520;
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
  fadeAlpha: number
): void {
  const srcH = offscreen.height;
  const srcW = offscreen.width;
  if (srcH <= 0 || srcW <= 0 || srcFrame.w <= 1 || srcFrame.h <= 1) return;

  const t = clamp(progress01, 0, 1);
  const srcCenterY = srcFrame.y + srcFrame.h * 0.5;
  const dockBelow = dock.y > srcCenterY;
  const rowStepH = Math.max(1.2, srcFrame.h / srcH + 0.65);

  ctx.save();
  if (fadeAlpha < 1) {
    ctx.globalAlpha = clamp(fadeAlpha, 0, 1);
  }

  for (let y = 0; y < srcH; y++) {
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

    ctx.drawImage(offscreen, 0, y, srcW, 1, left, destY, rowW, rowStepH);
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
      if (data[rowOff + x * 4 + 3] > 120) {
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
  dockTargetRef: React.RefObject<HTMLDivElement | null>;
}

export const FloatingProfileDock: React.FC<FloatingProfileDockProps> = ({
  customization,
  fullName,
  contactPhone,
  showPortraitInCircle,
  railExpanded,
  hideRailForContact = false,
  dockTargetRef,
}) => {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const sanitizedTel = contactPhone.replace(/[^+\d]/g, '');
  const rawPortraitUrl = isSafeMediaOrHttpUrl(customization.heroPortraitUrl)
    ? customization.heroPortraitUrl
    : '';
  const resolvedHaloColor =
    customization.heroHaloColor || customization.accentColor;
  const resolvedHaloIntensity = customization.heroHaloIntensity ?? 1;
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
          {hasResume ? (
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
              UPLOAD RESUME PDF IN ADMIN CUSTOMIZER
            </span>
          )}
        </div>
      </div>

      {customization.showHeroSocialRail && (
        <aside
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
              aria-label="Instagram"
              title="Instagram"
            >
              <InstagramIcon size={18} />
            </a>
          )}
          <a
            href={mailHref}
            className="vm-hero-rail-btn"
            aria-label={`Mail ${customization.contactEmail}`}
            title={customization.contactEmail}
          >
            <Mail size={18} />
          </a>
          <a
            href={`tel:${sanitizedTel}`}
            className="vm-hero-rail-btn"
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
}

export const HeroPortraitStage: React.FC<HeroPortraitControllerProps> = ({
  customization,
  fullName,
  dockTargetRef,
  titleRef,
  phase,
  onPhaseChange,
}) => {
  const [emerged, setEmerged] = useState(false);
  const [hasEnteredGenie, setHasEnteredGenie] = useState(false);
  const [bottomShiftPct, setBottomShiftPct] = useState(0);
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
  const resolvedHaloIntensity = customization.heroHaloIntensity ?? 1;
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

  // Pre-load the Admin-baked v2 hero title sprite PNG (or bake once if stale/missing)
  useEffect(() => {
    titleOffscreenRef.current = null;
    let cancelled = false;

    if (titleSpriteUrl) {
      const spriteImg = new Image();
      spriteImg.crossOrigin = 'anonymous';
      spriteImg.onload = () => {
        if (cancelled) return;
        const off = downscaleCanvasToHeight(
          spriteImg,
          spriteImg.naturalWidth,
          spriteImg.naturalHeight,
          140
        );
        if (off) titleOffscreenRef.current = off;
      };
      spriteImg.onerror = () => {
        if (!cancelled) titleOffscreenRef.current = null;
      };
      spriteImg.src = titleSpriteUrl;
    } else {
      renderHeroTitleSpriteCanvas({
        line1: customization.heroTitleLine1,
        line2: customization.heroTitleLine2,
        displayFont: customization.displayFont,
        heroSizeVw: customization.heroSizeVw,
        textColor: customization.secondaryBg,
        haloColor: resolvedHaloColor,
        haloIntensity: resolvedHaloIntensity,
      })
        .then((baked) => {
          if (cancelled) return;
          titleOffscreenRef.current = downscaleCanvasToHeight(
            baked,
            baked.width,
            baked.height,
            140
          );
        })
        .catch(() => {
          if (!cancelled) titleOffscreenRef.current = null;
        });
    }

    return () => {
      cancelled = true;
    };
  }, [
    titleSpriteUrl,
    customization.heroTitleLine1,
    customization.heroTitleLine2,
    customization.displayFont,
    customization.heroSizeVw,
    customization.secondaryBg,
    customization.accentColor,
    customization.heroHaloColor,
    customization.heroHaloIntensity,
  ]);

  // Pre-rasterize uploaded PNG into compact 160px offscreen canvas + compute exact bottom alignment
  useEffect(() => {
    offscreenRef.current = null;
    setEmerged(false);
    setBottomShiftPct(0);
    if (!portraitUrl) return;

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      const targetH = 160;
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
        if (emptyFrac > 0.005 && emptyFrac < 0.45) {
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
    clearRafRef.current = requestAnimationFrame(() => {
      clearRafRef.current = requestAnimationFrame(() => {
        clearRafRef.current = requestAnimationFrame(() => {
          const cvs = canvasRef.current;
          if (cvs) {
            cvs.getContext('2d')?.clearRect(0, 0, cvs.width, cvs.height);
          }
        });
      });
    });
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
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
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

      // Paint frame at current progress BEFORE hiding DOM nodes so 0 frames go blank
      ctx.clearRect(0, 0, viewW, viewH);
      if (titleOff) {
        const titleFade = Math.pow(clamp(1 - progressRef.current * 1.15, 0, 1), 1.35);
        drawGenieSprite(
          ctx,
          titleOff,
          progressRef.current,
          dockPt,
          titleFrame,
          titleFade
        );
      }
      if (portraitOff) {
        drawGenieSprite(ctx, portraitOff, progressRef.current, dockPt, portraitFrame, 1);
      }

      onPhaseChange(nextTarget === 1 ? 'to-dock' : 'to-hero');

      cancelAnimationFrame(rafRef.current);
      let prevTs: number | null = null;

      const tick = (ts: number) => {
        if (prevTs === null) prevTs = ts;
        const dt = Math.min(48, Math.max(0, ts - prevTs));
        prevTs = ts;

        const dir = targetRef.current > progressRef.current ? 1 : -1;
        const nextVal = progressRef.current + (dir * dt) / GENIE_DUR_MS;
        const clamped =
          dir === 1
            ? Math.min(targetRef.current, clamp(nextVal, 0, 1))
            : Math.max(targetRef.current, clamp(nextVal, 0, 1));

        progressRef.current = clamped;
        ctx.clearRect(0, 0, viewW, viewH);

        // Refresh title & portrait base coords on restore so scrolling back to 0 aligns pixel-perfect
        const activeTitleFrame =
          nextTarget === 0 && titleOff
            ? fitTitleFrameToSprite(
                getRectOrFallback(titleRef.current, rawTitleFrame),
                titleOff
              )
            : titleFrame;
        const activePortraitFrame =
          nextTarget === 0
            ? getRectOrFallback(
                portraitImgRef.current || portraitWrapRef.current,
                portraitFrame
              )
            : portraitFrame;

        if (titleOff) {
          const titleFade = Math.pow(clamp(1 - clamped * 1.15, 0, 1), 1.35);
          drawGenieSprite(
            ctx,
            titleOff,
            clamped,
            dockPt,
            activeTitleFrame,
            titleFade
          );
        }
        if (portraitOff) {
          drawGenieSprite(
            ctx,
            portraitOff,
            clamped,
            dockPt,
            activePortraitFrame,
            1
          );
        }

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
  }, [portraitUrl, animateTowards, onPhaseChange]);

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
