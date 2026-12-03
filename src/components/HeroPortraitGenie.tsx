import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FileText, Mail, Phone } from 'lucide-react';
import { SiteCustomization } from '../types/portfolio';
import {
  GitHubIcon,
  InstagramIcon,
  LeetCodeIcon,
  LinkedInIcon,
} from './SocialBrandIcons';

type GeniePhase = 'hero' | 'to-dock' | 'docked' | 'to-hero';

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

const GENIE_DUR_MS = 480;
const SCROLL_TRIGGER_DOWN_PX = 48;
const SCROLL_TRIGGER_UP_PX = 24;

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeInQuad = (t: number) => t * t;

/**
 * High-FPS scanline Genie warp (no per-frame shadowBlur, no gradient allocation,
 * ~160 horizontal slices at DPR=1 for steady 60fps on any device).
 */
function renderPortraitGenieFrame(
  ctx: CanvasRenderingContext2D,
  offscreen: HTMLCanvasElement,
  viewW: number,
  viewH: number,
  progress01: number,
  dock: Pt,
  srcFrame: RectFrame
): void {
  ctx.clearRect(0, 0, viewW, viewH);
  const srcH = offscreen.height;
  const srcW = offscreen.width;
  if (srcH <= 0 || srcW <= 0) return;

  const t = clamp(progress01, 0, 1);
  const rowStepH = Math.max(1.2, srcFrame.h / srcH + 0.6);

  for (let y = 0; y < srcH; y++) {
    const r = y / srcH;
    const rowXStart = r * 0.62;
    const xE = easeInOutCubic(clamp((t - rowXStart) / (1 - rowXStart), 0, 1));
    const rowYStart = r * 0.22;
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
          {hasPortrait && showPortraitInCircle ? (
            <img
              src={customization.heroPortraitUrl}
              alt={fullName}
              className="vm-profile-circle-img"
            />
          ) : (
            <span className="vm-profile-circle-initials">{initials}</span>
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
  phase: GeniePhase;
  onPhaseChange: (next: GeniePhase) => void;
}

export const HeroPortraitStage: React.FC<HeroPortraitControllerProps> = ({
  customization,
  fullName,
  dockTargetRef,
  phase,
  onPhaseChange,
}) => {
  const [emerged, setEmerged] = useState(false);
  const portraitWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);

  // Smooth continuous Genie progress state (0 = Hero center, 1 = Dock circle)
  const rafRef = useRef<number>(0);
  const progressRef = useRef<number>(0);
  const targetRef = useRef<number>(0);
  const phaseRef = useRef<GeniePhase>(phase);
  phaseRef.current = phase;

  const portraitUrl = isSafeMediaOrHttpUrl(customization.heroPortraitUrl)
    ? customization.heroPortraitUrl
    : '';
  const scaleMultiplier = clamp(Number(customization.heroPortraitScale || 1), 0.5, 1.8);

  // Pre-rasterize into compact 160px-tall offscreen canvas so each animation frame is <0.5ms
  useEffect(() => {
    offscreenRef.current = null;
    setEmerged(false);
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

  const getHeroPortraitFrame = useCallback((): RectFrame => {
    const imgEl = portraitWrapRef.current?.querySelector('img');
    const measureEl = imgEl || portraitWrapRef.current;
    if (measureEl) {
      const rect = measureEl.getBoundingClientRect();
      if (rect.width > 12 && rect.height > 12) {
        return { x: rect.left, y: rect.top, w: rect.width, h: rect.height };
      }
    }
    const fallbackW = 280 * scaleMultiplier;
    const fallbackH = 340 * scaleMultiplier;
    return {
      x: (window.innerWidth - fallbackW) / 2,
      y: Math.max(88, window.innerHeight * 0.24),
      w: fallbackW,
      h: fallbackH,
    };
  }, [scaleMultiplier]);

  const animateTowards = useCallback(
    (nextTarget: 0 | 1) => {
      targetRef.current = nextTarget;
      const desiredSettledPhase: GeniePhase = nextTarget === 1 ? 'docked' : 'hero';

      if (Math.abs(progressRef.current - nextTarget) < 0.001) {
        onPhaseChange(desiredSettledPhase);
        return;
      }

      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const off = offscreenRef.current;
      const cvs = canvasRef.current;

      if (!off || !cvs || reducedMotion) {
        progressRef.current = nextTarget;
        if (cvs) {
          cvs.getContext('2d')?.clearRect(0, 0, cvs.width, cvs.height);
        }
        onPhaseChange(desiredSettledPhase);
        return;
      }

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

      // Snapshot start/end geometry once per transition trigger (no layout reads inside rAF loop)
      const srcFrame = getHeroPortraitFrame();
      const dockPt = getDockPoint();

      onPhaseChange(nextTarget === 1 ? 'to-dock' : 'to-hero');

      cancelAnimationFrame(rafRef.current);
      let prevTs: number | null = null;

      const tick = (ts: number) => {
        if (prevTs === null) prevTs = ts;
        const dt = Math.min(48, Math.max(0, ts - prevTs));
        prevTs = ts;

        const dir = targetRef.current > progressRef.current ? 1 : -1;
        const nextProgress = clamp(
          progressRef.current + (dir * dt) / GENIE_DUR_MS,
          targetRef.current === 1 ? 0 : 0,
          targetRef.current === 1 ? 1 : 1
        );
        const clamped =
          dir === 1
            ? Math.min(targetRef.current, nextProgress)
            : Math.max(targetRef.current, nextProgress);

        progressRef.current = clamped;
        renderPortraitGenieFrame(ctx, off, viewW, viewH, clamped, dockPt, srcFrame);

        if (Math.abs(clamped - targetRef.current) > 0.002) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          progressRef.current = targetRef.current;
          ctx.clearRect(0, 0, viewW, viewH);
          onPhaseChange(targetRef.current === 1 ? 'docked' : 'hero');
        }
      };

      rafRef.current = requestAnimationFrame(tick);
    },
    [getDockPoint, getHeroPortraitFrame, onPhaseChange]
  );

  useEffect(() => {
    if (!portraitUrl) {
      progressRef.current = 1;
      targetRef.current = 1;
      onPhaseChange('docked');
      return;
    }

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
    };
  }, [portraitUrl, animateTowards, onPhaseChange]);

  if (!portraitUrl) return null;

  const isPortraitVisibleInHero = phase === 'hero';

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="vm-genie-canvas"
      />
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
            src={portraitUrl}
            alt={fullName}
            className="vm-hero-portrait-img"
          />
        </div>
      </div>
    </>
  );
};
