import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FileText, Mail, Phone } from 'lucide-react';
import { SiteCustomization } from '../types/portfolio';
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

function buildTitleOffscreenCanvas(
  titleEl: HTMLElement,
  rect: RectFrame
): HTMLCanvasElement | null {
  if (rect.w < 20 || rect.h < 16) return null;
  const scale = Math.min(1, 140 / Math.max(1, rect.h));
  const w = Math.max(60, Math.round(rect.w * scale));
  const h = Math.max(24, Math.round(rect.h * scale));

  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const ctx = off.getContext('2d');
  if (!ctx) return null;

  const cs = getComputedStyle(titleEl);
  const fontSizePx = Math.max(12, Number.parseFloat(cs.fontSize || '48') * scale);
  const fontFamily = cs.fontFamily || "'Archivo Black', sans-serif";
  const fontWeight = cs.fontWeight || '900';
  const color = cs.color || '#F5EFEA';

  const rawLines = (titleEl.innerText || titleEl.textContent || '')
    .split(/\n+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  if (rawLines.length === 0) return null;

  ctx.font = `${fontWeight} ${fontSizePx}px ${fontFamily}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const lineSlot = h / rawLines.length;
  for (let i = 0; i < rawLines.length; i++) {
    ctx.fillText(rawLines[i], w / 2, lineSlot * (i + 0.52), w * 0.96);
  }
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
  dockTargetRef: React.RefObject<HTMLDivElement | null>;
}

export const FloatingProfileDock: React.FC<FloatingProfileDockProps> = ({
  customization,
  fullName,
  contactPhone,
  showPortraitInCircle,
  railExpanded,
  dockTargetRef,
}) => {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const sanitizedTel = contactPhone.replace(/[^+\d]/g, '');
  const hasPortrait = isSafeMediaOrHttpUrl(customization.heroPortraitUrl);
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
        className="vm-profile-circle-wrap"
        onMouseEnter={() => setPopoverOpen(true)}
        onMouseLeave={() => setPopoverOpen(false)}
        onFocus={() => setPopoverOpen(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setPopoverOpen(false);
          }
        }}
      >
        <div
          ref={dockTargetRef}
          tabIndex={0}
          role="button"
          aria-label={`${fullName} profile, resume and email actions`}
          aria-expanded={popoverOpen}
          className={`vm-profile-circle ${
            showPortraitInCircle && hasPortrait ? 'is-filled' : ''
          }`}
          onClick={() => setPopoverOpen((prev) => !prev)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setPopoverOpen(false);
          }}
        >
          {/* Always keep both layers mounted in GPU so docking switches instantly with 0 flicker */}
          <span
            className={`vm-profile-circle-initials ${
              hasPortrait && showPortraitInCircle ? 'is-hidden' : ''
            }`}
          >
            {initials}
          </span>
          {hasPortrait && (
            <img
              src={customization.heroPortraitUrl}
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
          className={`vm-hero-rail ${railExpanded ? 'is-expanded' : 'is-collapsed'}`}
          aria-label="Direct social and contact channels"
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
  const [bottomShiftPct, setBottomShiftPct] = useState(0);
  const portraitWrapRef = useRef<HTMLDivElement | null>(null);
  const portraitImgRef = useRef<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);

  const rafRef = useRef<number>(0);
  const clearRafRef = useRef<number>(0);
  const progressRef = useRef<number>(0);
  const targetRef = useRef<number>(0);

  const portraitUrl = isSafeMediaOrHttpUrl(customization.heroPortraitUrl)
    ? customization.heroPortraitUrl
    : '';
  const scaleMultiplier = clamp(
    Number(customization.heroPortraitScale || 1),
    0.5,
    1.8
  );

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
        const cvs = canvasRef.current;
        if (cvs) {
          cvs.getContext('2d')?.clearRect(0, 0, cvs.width, cvs.height);
        }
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
      const cvs = canvasRef.current;

      const titleFrame = getRectOrFallback(titleRef.current, {
        x: window.innerWidth * 0.12,
        y: 110,
        w: window.innerWidth * 0.76,
        h: 160,
      });
      const titleOff = titleRef.current
        ? buildTitleOffscreenCanvas(titleRef.current, titleFrame)
        : null;

      if ((!portraitOff && !titleOff) || !cvs || reducedMotion) {
        progressRef.current = nextTarget;
        onPhaseChange(desiredSettledPhase);
        scheduleDelayedClear();
        return;
      }

      cancelAnimationFrame(clearRafRef.current);
      const viewW = window.innerWidth;
      const viewH = window.innerHeight;
      if (cvs.width !== viewW || cvs.height !== viewH) {
        cvs.width = viewW;
        cvs.height = viewH;
      }
      const ctx = cvs.getContext('2d');
      if (!ctx) {
        progressRef.current = nextTarget;
        onPhaseChange(desiredSettledPhase);
        return;
      }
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
        drawGenieSprite(
          ctx,
          titleOff,
          progressRef.current,
          dockPt,
          titleFrame,
          1 - progressRef.current * 0.85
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
          nextTarget === 0
            ? getRectOrFallback(titleRef.current, titleFrame)
            : titleFrame;
        const activePortraitFrame =
          nextTarget === 0
            ? getRectOrFallback(
                portraitImgRef.current || portraitWrapRef.current,
                portraitFrame
              )
            : portraitFrame;

        if (titleOff) {
          drawGenieSprite(
            ctx,
            titleOff,
            clamped,
            dockPt,
            activeTitleFrame,
            1 - clamped * 0.85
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
          // Trigger React commit FIRST, then clear canvas 2 frames later -> zero flicker!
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
        animateTowards(1);
      } else if (y <= SCROLL_TRIGGER_UP_PX && targetRef.current !== 0) {
        animateTowards(0);
      }
    };

    if (window.scrollY > SCROLL_TRIGGER_DOWN_PX) {
      progressRef.current = 1;
      targetRef.current = 1;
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
            } ${isPortraitVisibleInHero ? '' : 'is-hidden-for-genie'}`}
            style={{
              transform: emerged
                ? `translateY(0%) scale(${scaleMultiplier})`
                : `translateY(108%) scale(${scaleMultiplier})`,
            }}
          >
            <img
              ref={portraitImgRef}
              src={portraitUrl}
              alt={fullName}
              decoding="sync"
              className="vm-hero-portrait-img"
              style={
                bottomShiftPct > 0
                  ? { transform: `translateY(${bottomShiftPct}%)` }
                  : undefined
              }
            />
          </div>
        </div>
      )}
    </>
  );
};
