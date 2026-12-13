import { useCallback, useEffect } from 'react';
import {
  TactileEngine,
  type TactileNoticeType,
  type TactileWeight,
} from '../lib/tactile/TactileEngine';

export function useTactile() {
  const impact = useCallback((weight: TactileWeight = 'medium') => {
    TactileEngine.impact(weight);
  }, []);

  const selection = useCallback(() => {
    TactileEngine.selection();
  }, []);

  const notify = useCallback((type: TactileNoticeType) => {
    TactileEngine.notify(type);
  }, []);

  return { impact, selection, notify };
}

/**
 * Attaches global unlock, micro-motion compression, and declarative
 * data-tactile / range-slider / interactive-element delegation.
 */
export function useGlobalTactileDelegation(): void {
  useEffect(() => {
    let lastRangeValueMap = new WeakMap<EventTarget, string>();
    let activeCompressedEl: HTMLElement | null = null;
    let activeOrigTransform = '';

    const releaseCompression = () => {
      if (activeCompressedEl) {
        activeCompressedEl.style.transform = activeOrigTransform;
        activeCompressedEl = null;
        activeOrigTransform = '';
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      TactileEngine.unlock();
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const tactileEl = target.closest<HTMLElement>(
        '[data-tactile], [data-tactile-selection], button, a, [role="button"], summary, input[type="checkbox"], input[type="radio"]'
      );
      if (!tactileEl) return;

      if (tactileEl.hasAttribute('data-tactile-selection')) {
        TactileEngine.selection();
      } else {
        const weight = (tactileEl.getAttribute('data-tactile') as TactileWeight) || 'light';
        TactileEngine.impact(weight);
      }

      // Synchronized visual micro-motion compression (0ms latency)
      if (
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
        !tactileEl.classList.contains('folio-frame')
      ) {
        activeCompressedEl = tactileEl;
        activeOrigTransform = tactileEl.style.transform;
        tactileEl.style.transition = tactileEl.style.transition || 'transform 110ms cubic-bezier(0.22, 1, 0.36, 1)';
        tactileEl.style.transform = activeOrigTransform
          ? `${activeOrigTransform} scale(0.96)`
          : 'scale(0.96)';
      }
    };

    const onKeyDown = () => {
      TactileEngine.unlock();
    };

    const onInput = (e: Event) => {
      const el = e.target as HTMLInputElement | null;
      if (!el || el.tagName !== 'INPUT' || el.type !== 'range') return;
      const prev = lastRangeValueMap.get(el);
      if (prev !== el.value) {
        lastRangeValueMap.set(el, el.value);
        TactileEngine.selection();
      }
    };

    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', releaseCompression, { passive: true });
    window.addEventListener('pointercancel', releaseCompression, { passive: true });
    window.addEventListener('keydown', onKeyDown, { passive: true });
    window.addEventListener('input', onInput, { passive: true });

    return () => {
      releaseCompression();
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', releaseCompression);
      window.removeEventListener('pointercancel', releaseCompression);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('input', onInput);
    };
  }, []);
}
