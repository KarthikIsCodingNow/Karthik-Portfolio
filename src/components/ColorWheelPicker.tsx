import React, { useCallback, useEffect, useRef, useState } from 'react';

interface ColorWheelPickerProps {
  hex: string;
  label: string;
  onChangeHex: (nextHex: string) => void;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function hslToHex(hDeg: number, sPct: number, lPct: number): string {
  const h = ((hDeg % 360) + 360) % 360;
  const s = clamp(sPct, 0, 100) / 100;
  const l = clamp(lPct, 0, 100) / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (h < 60) {
    r1 = c;
    g1 = x;
  } else if (h < 120) {
    r1 = x;
    g1 = c;
  } else if (h < 180) {
    g1 = c;
    b1 = x;
  } else if (h < 240) {
    g1 = x;
    b1 = c;
  } else if (h < 300) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }

  const toHex = (n: number) =>
    Math.round(clamp((n + m) * 255, 0, 255))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toHex(r1)}${toHex(g1)}${toHex(b1)}`;
}

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const clean = /^#[0-9A-Fa-f]{6}$/.test(hex) ? hex : '#380B12';
  const r = Number.parseInt(clean.slice(1, 3), 16) / 255;
  const g = Number.parseInt(clean.slice(3, 5), 16) / 255;
  const b = Number.parseInt(clean.slice(5, 7), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;

  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return {
    h: Math.round(h),
    s: Math.round(clamp(s * 100, 0, 100)),
    l: Math.round(clamp(l * 100, 0, 100)),
  };
}

const WHEEL_SIZE = 200;
const WHEEL_RADIUS = WHEEL_SIZE / 2;

export const ColorWheelPicker: React.FC<ColorWheelPickerProps> = ({
  hex,
  label,
  onChangeHex,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);
  const parsed = hexToHsl(hex);
  const [lightness, setLightness] = useState(parsed.l);

  useEffect(() => {
    setLightness(hexToHsl(hex).l);
  }, [hex]);

  // Draw the smooth radial HSL color wheel for the current lightness level
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = ctx.createImageData(WHEEL_SIZE, WHEEL_SIZE);
    const lNorm = clamp(lightness, 5, 95) / 100;

    for (let y = 0; y < WHEEL_SIZE; y++) {
      for (let x = 0; x < WHEEL_SIZE; x++) {
        const dx = x - WHEEL_RADIUS;
        const dy = y - WHEEL_RADIUS;
        const dist = Math.hypot(dx, dy);
        const idx = (y * WHEEL_SIZE + x) * 4;
        if (dist > WHEEL_RADIUS) {
          img.data[idx + 3] = 0;
          continue;
        }
        const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
        const h = (angle + 360) % 360;
        const s = clamp(dist / WHEEL_RADIUS, 0, 1);

        const c = (1 - Math.abs(2 * lNorm - 1)) * s;
        const xVal = c * (1 - Math.abs(((h / 60) % 2) - 1));
        const m = lNorm - c / 2;
        let r1 = 0;
        let g1 = 0;
        let b1 = 0;
        if (h < 60) {
          r1 = c;
          g1 = xVal;
        } else if (h < 120) {
          r1 = xVal;
          g1 = c;
        } else if (h < 180) {
          g1 = c;
          b1 = xVal;
        } else if (h < 240) {
          g1 = xVal;
          b1 = c;
        } else if (h < 300) {
          r1 = xVal;
          b1 = c;
        } else {
          r1 = c;
          b1 = xVal;
        }

        img.data[idx] = Math.round((r1 + m) * 255);
        img.data[idx + 1] = Math.round((g1 + m) * 255);
        img.data[idx + 2] = Math.round((b1 + m) * 255);
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [lightness]);

  const pickAtClientPoint = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const dx = ((clientX - rect.left) / rect.width) * WHEEL_SIZE - WHEEL_RADIUS;
      const dy = ((clientY - rect.top) / rect.height) * WHEEL_SIZE - WHEEL_RADIUS;
      const dist = Math.min(WHEEL_RADIUS, Math.hypot(dx, dy));
      const angle = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
      const sat = Math.round((dist / WHEEL_RADIUS) * 100);
      onChangeHex(hslToHex(angle, sat, clamp(lightness, 5, 95)));
    },
    [lightness, onChangeHex]
  );

  // Indicator dot position inside wheel
  const rad = (parsed.h * Math.PI) / 180;
  const distPx = (parsed.s / 100) * (WHEEL_RADIUS - 4);
  const dotLeftPct = ((WHEEL_RADIUS + Math.cos(rad) * distPx) / WHEEL_SIZE) * 100;
  const dotTopPct = ((WHEEL_RADIUS + Math.sin(rad) * distPx) / WHEEL_SIZE) * 100;

  return (
    <div className="vm-wheel-picker-wrap">
      <div className="vm-wheel-canvas-box">
        <canvas
          ref={canvasRef}
          width={WHEEL_SIZE}
          height={WHEEL_SIZE}
          className="vm-wheel-canvas"
          aria-label={`${label} color wheel`}
          onPointerDown={(e) => {
            draggingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            pickAtClientPoint(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            pickAtClientPoint(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            draggingRef.current = false;
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
          }}
        />
        <span
          className="vm-wheel-marker"
          aria-hidden="true"
          style={{
            left: `${dotLeftPct}%`,
            top: `${dotTopPct}%`,
            backgroundColor: hex,
          }}
        />
      </div>

      <div className="vm-wheel-controls">
        <label className="vm-field-label" htmlFor="wheel-lightness-slider">
          LIGHTNESS ({lightness}%)
        </label>
        <input
          id="wheel-lightness-slider"
          type="range"
          min={5}
          max={95}
          step={1}
          value={lightness}
          onChange={(e) => {
            const nextL = Number(e.target.value);
            setLightness(nextL);
            onChangeHex(hslToHex(parsed.h, parsed.s, nextL));
          }}
          style={{ width: '100%', marginBottom: '12px' }}
        />

        <label className="vm-field-label" htmlFor="wheel-hex-input">
          HEX CODE ({label})
        </label>
        <input
          id="wheel-hex-input"
          type="text"
          className="vm-input-light"
          value={hex.toUpperCase()}
          onChange={(e) => {
            const val = e.target.value.trim();
            if (/^#[0-9A-Fa-f]{6}$/.test(val)) {
              onChangeHex(val.toUpperCase());
            } else {
              onChangeHex(val);
            }
          }}
        />
      </div>
    </div>
  );
};
