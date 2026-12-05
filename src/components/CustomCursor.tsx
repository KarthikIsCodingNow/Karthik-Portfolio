import React, { useEffect, useRef, useState } from 'react';

const CLICKABLE_SELECTOR =
  'a, button, [role="button"], select, summary, input[type="button"], input[type="submit"], input[type="reset"], input[type="checkbox"], input[type="radio"], label[for]';

const MEDIA_HOVER_SELECTOR =
  '.vm-hero-title, [data-cursor-media="true"], .vm-marquee-token, .vm-project-thumb-btn';

const TEXT_INPUT_SELECTOR =
  'input:not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]), textarea';

type CursorZone = 'hero' | 'marquee' | 'light' | 'contact' | 'admin';

function detectZoneAtPoint(targetEl: Element | null): CursorZone {
  if (!targetEl) return 'hero';
  if (targetEl.closest('.vm-admin-shell')) return 'admin';
  if (targetEl.closest('#contact')) return 'contact';
  if (targetEl.closest('#marquee')) return 'marquee';
  if (targetEl.closest('#projects, #skills')) return 'light';
  return 'hero';
}

/**
 * Desktop fine-pointer negative-filter circle cursor with a reactive inner halo
 * and an outer orbital ring whose color shifts by page zone, hover target, and scroll.
 */
export const CustomCursor: React.FC = () => {
  const [enabled, setEnabled] = useState<boolean>(false);
  const dotRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const orbitRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;

    const finePointer = window.matchMedia('(pointer: fine)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const syncCapability = () => {
      setEnabled(finePointer.matches && !reducedMotion.matches);
    };

    syncCapability();
    finePointer.addEventListener('change', syncCapability);
    reducedMotion.addEventListener('change', syncCapability);

    return () => {
      finePointer.removeEventListener('change', syncCapability);
      reducedMotion.removeEventListener('change', syncCapability);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (!enabled) {
      root.classList.remove('vm-has-custom-cursor');
      return;
    }

    root.classList.add('vm-has-custom-cursor');

    let targetX = -100;
    let targetY = -100;
    let ringX = -100;
    let ringY = -100;
    let orbitX = -100;
    let orbitY = -100;
    let visible = false;
    let rafId = 0;
    let scrollTimeout = 0;

    const syncVisibility = (nextVisible: boolean) => {
      if (visible === nextVisible) return;
      visible = nextVisible;
      dotRef.current?.classList.toggle('is-visible', nextVisible);
      ringRef.current?.classList.toggle('is-visible', nextVisible);
      orbitRef.current?.classList.toggle('is-visible', nextVisible);
    };

    const tick = () => {
      ringX += (targetX - ringX) * 0.26;
      ringY += (targetY - ringY) * 0.26;
      orbitX += (targetX - orbitX) * 0.14;
      orbitY += (targetY - orbitY) * 0.14;

      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%)`;
      }
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
      }
      if (orbitRef.current) {
        orbitRef.current.style.transform = `translate3d(${orbitX}px, ${orbitY}px, 0) translate(-50%, -50%)`;
      }

      if (
        visible &&
        (Math.abs(targetX - orbitX) > 0.2 || Math.abs(targetY - orbitY) > 0.2)
      ) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const scheduleTick = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const applyZone = (zone: CursorZone) => {
      ringRef.current?.setAttribute('data-zone', zone);
      orbitRef.current?.setAttribute('data-zone', zone);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') {
        syncVisibility(false);
        return;
      }

      if (!visible) {
        ringX = e.clientX;
        ringY = e.clientY;
        orbitX = e.clientX;
        orbitY = e.clientY;
      }
      targetX = e.clientX;
      targetY = e.clientY;

      const targetEl = e.target instanceof Element ? e.target : null;
      const inTextInput = Boolean(targetEl?.closest(TEXT_INPUT_SELECTOR));
      const isClickable =
        !inTextInput && Boolean(targetEl?.closest(CLICKABLE_SELECTOR));
      const isMediaHover =
        !inTextInput && Boolean(targetEl?.closest(MEDIA_HOVER_SELECTOR));
      const zone = detectZoneAtPoint(targetEl);

      applyZone(zone);

      dotRef.current?.classList.toggle('is-text-mode', inTextInput);
      ringRef.current?.classList.toggle('is-text-mode', inTextInput);
      orbitRef.current?.classList.toggle('is-text-mode', inTextInput);

      dotRef.current?.classList.toggle('is-interactive', isClickable);
      ringRef.current?.classList.toggle('is-interactive', isClickable);
      orbitRef.current?.classList.toggle('is-interactive', isClickable);

      ringRef.current?.classList.toggle('is-media-hover', isMediaHover);
      orbitRef.current?.classList.toggle('is-media-hover', isMediaHover);

      syncVisibility(true);
      scheduleTick();
    };

    let scrollZoneTimer = 0;
    const onScroll = () => {
      if (!orbitRef.current?.classList.contains('is-scrolling')) {
        orbitRef.current?.classList.add('is-scrolling');
        ringRef.current?.classList.add('is-scrolling');
      }
      window.clearTimeout(scrollTimeout);
      scrollTimeout = window.setTimeout(() => {
        orbitRef.current?.classList.remove('is-scrolling');
        ringRef.current?.classList.remove('is-scrolling');
      }, 220);

      if (!scrollZoneTimer && visible && targetX >= 0 && targetY >= 0) {
        scrollZoneTimer = window.setTimeout(() => {
          scrollZoneTimer = 0;
          applyZone(detectZoneAtPoint(document.elementFromPoint(targetX, targetY)));
        }, 120);
      }
    };

    const onPointerDown = () => {
      dotRef.current?.classList.add('is-pressed');
      ringRef.current?.classList.add('is-pressed');
      orbitRef.current?.classList.add('is-pressed');
    };

    const onPointerUp = () => {
      dotRef.current?.classList.remove('is-pressed');
      ringRef.current?.classList.remove('is-pressed');
      orbitRef.current?.classList.remove('is-pressed');
    };

    const onPointerLeaveWindow = (e: MouseEvent) => {
      if (e.relatedTarget === null) {
        syncVisibility(false);
      }
    };

    const onBlur = () => syncVisibility(false);

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    document.addEventListener('mouseout', onPointerLeaveWindow, { passive: true });
    window.addEventListener('blur', onBlur);

    return () => {
      root.classList.remove('vm-has-custom-cursor');
      if (rafId) window.cancelAnimationFrame(rafId);
      window.clearTimeout(scrollTimeout);
      window.clearTimeout(scrollZoneTimer);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('mouseout', onPointerLeaveWindow);
      window.removeEventListener('blur', onBlur);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <>
      <div
        ref={orbitRef}
        className="vm-cursor-orbit"
        aria-hidden="true"
      />
      <div
        ref={ringRef}
        className="vm-cursor-ring"
        aria-hidden="true"
      />
      <div
        ref={dotRef}
        className="vm-cursor-dot"
        aria-hidden="true"
      />
    </>
  );
};
