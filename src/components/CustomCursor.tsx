import React, { useEffect, useRef, useState } from 'react';

const CLICKABLE_SELECTOR =
  'a, button, [role="button"], select, summary, input[type="button"], input[type="submit"], input[type="reset"], input[type="checkbox"], input[type="radio"], label[for]';

const TEXT_INPUT_SELECTOR =
  'input:not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]), textarea';

/**
 * Desktop fine-pointer negative-filter circle cursor with a theme-colored halo
 * ring when hovering interactive buttons or links.
 */
export const CustomCursor: React.FC = () => {
  const [enabled, setEnabled] = useState<boolean>(false);
  const dotRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);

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
    let visible = false;
    let rafId = 0;

    const syncVisibility = (nextVisible: boolean) => {
      if (visible === nextVisible) return;
      visible = nextVisible;
      dotRef.current?.classList.toggle('is-visible', nextVisible);
      ringRef.current?.classList.toggle('is-visible', nextVisible);
    };

    const tick = () => {
      ringX += (targetX - ringX) * 0.24;
      ringY += (targetY - ringY) * 0.24;

      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%)`;
      }
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
      }

      if (
        visible &&
        (Math.abs(targetX - ringX) > 0.2 || Math.abs(targetY - ringY) > 0.2)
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

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') {
        syncVisibility(false);
        return;
      }

      if (!visible) {
        ringX = e.clientX;
        ringY = e.clientY;
      }
      targetX = e.clientX;
      targetY = e.clientY;

      const targetEl = e.target instanceof Element ? e.target : null;
      const inTextInput = Boolean(targetEl?.closest(TEXT_INPUT_SELECTOR));
      const isClickable = !inTextInput && Boolean(targetEl?.closest(CLICKABLE_SELECTOR));

      dotRef.current?.classList.toggle('is-text-mode', inTextInput);
      ringRef.current?.classList.toggle('is-text-mode', inTextInput);
      dotRef.current?.classList.toggle('is-interactive', isClickable);
      ringRef.current?.classList.toggle('is-interactive', isClickable);

      syncVisibility(true);
      scheduleTick();
    };

    const onPointerDown = () => {
      dotRef.current?.classList.add('is-pressed');
      ringRef.current?.classList.add('is-pressed');
    };

    const onPointerUp = () => {
      dotRef.current?.classList.remove('is-pressed');
      ringRef.current?.classList.remove('is-pressed');
    };

    const onPointerLeaveWindow = (e: MouseEvent) => {
      if (e.relatedTarget === null) {
        syncVisibility(false);
      }
    };

    const onBlur = () => syncVisibility(false);

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    document.addEventListener('mouseout', onPointerLeaveWindow, { passive: true });
    window.addEventListener('blur', onBlur);

    return () => {
      root.classList.remove('vm-has-custom-cursor');
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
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
