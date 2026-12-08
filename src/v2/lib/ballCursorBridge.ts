export interface ScreenBallSample {
  x: number;
  y: number;
  r: number;
  color: string;
}

export interface HammerState {
  active: boolean;
  headX: number;
  headY: number;
  speed: number;
  smashing: boolean;
  thrownOut: boolean;
}

export const hammerRuntime: HammerState = {
  active: false,
  headX: -9999,
  headY: -9999,
  speed: 0,
  smashing: false,
  thrownOut: false,
};

const activeScreenBalls: ScreenBallSample[] = [];

export function updateScreenBallsSnapshot(samples: ScreenBallSample[]): void {
  activeScreenBalls.length = 0;
  for (let i = 0; i < samples.length; i++) {
    activeScreenBalls.push(samples[i]);
  }
}

export function clearScreenBallsSnapshot(): void {
  activeScreenBalls.length = 0;
}

export function getScreenBallsSnapshot(): readonly ScreenBallSample[] {
  return activeScreenBalls;
}

function parseHexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (clean.length === 6) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return [23, 23, 23];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h * 60, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Returns contrasting core & orbit colors rotated away from the nearest sphere's hue
 * and inverted in luminance so the cursor never blends into the ball underneath it.
 */
export function findContrastingCursorColors(
  cx: number,
  cy: number,
  maxReachPx = 150
): { orbit: string; core: string } | null {
  let nearest: ScreenBallSample | null = null;
  let bestEdgeDist = maxReachPx;

  for (let i = 0; i < activeScreenBalls.length; i++) {
    const b = activeScreenBalls[i];
    const d = Math.hypot(b.x - cx, b.y - cy) - b.r;
    if (d < bestEdgeDist) {
      bestEdgeDist = d;
      nearest = b;
    }
  }

  if (!nearest) return null;

  const [r, g, b] = parseHexToRgb(nearest.color);
  const [h, s, l] = rgbToHsl(r, g, b);

  // Neutral grayscale ball (very low saturation): pick vibrant contrasting signal
  if (s < 0.14) {
    if (l < 0.45) {
      return { orbit: '#00d2ff', core: '#ffff02' };
    }
    return { orbit: '#ff484c', core: '#0e2249' };
  }

  // Complementary + triadic split hue with strong lightness separation
  const targetL = l > 0.52 ? 0.24 : 0.72;
  const orbit = hslToHex(h + 175, Math.max(0.84, s), targetL);
  const core = hslToHex(h + 135, 0.92, l > 0.52 ? 0.16 : 0.62);
  return { orbit, core };
}
