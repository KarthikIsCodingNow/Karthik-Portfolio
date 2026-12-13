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
  dragging?: boolean;
}

export const hammerRuntime: HammerState = {
  active: false,
  headX: -9999,
  headY: -9999,
  speed: 0,
  smashing: false,
  thrownOut: false,
  dragging: false,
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

export interface HeroStickerCollider {
  active: boolean;
  left: number;
  top: number;
  width: number;
  height: number;
  gridW: number;
  gridH: number;
  /** Row-major boolean mask (1 = opaque PNG pixel, 0 = transparent) */
  alphaMask: Uint8Array;
}

const stickerCollider: HeroStickerCollider = {
  active: false,
  left: 0,
  top: 0,
  width: 0,
  height: 0,
  gridW: 0,
  gridH: 0,
  alphaMask: new Uint8Array(0),
};

export function samplePngStickerMask(
  img: HTMLImageElement,
  gridW = 48,
  gridH = 48
): Uint8Array | null {
  try {
    const c = document.createElement('canvas');
    c.width = gridW;
    c.height = gridH;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.clearRect(0, 0, gridW, gridH);
    ctx.drawImage(img, 0, 0, gridW, gridH);
    const data = ctx.getImageData(0, 0, gridW, gridH).data;
    const mask = new Uint8Array(gridW * gridH);
    for (let i = 0; i < gridW * gridH; i++) {
      mask[i] = data[i * 4 + 3] >= 90 ? 1 : 0;
    }
    return mask;
  } catch {
    // Fallback circular silhouette mask when external host disallows canvas pixel reads
    const fallback = new Uint8Array(gridW * gridH);
    const cx = (gridW - 1) / 2;
    const cy = (gridH - 1) / 2;
    const rx = gridW * 0.42;
    const ry = gridH * 0.46;
    for (let y = 0; y < gridH; y++) {
      for (let x = 0; x < gridW; x++) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        fallback[y * gridW + x] = nx * nx + ny * ny <= 1 ? 1 : 0;
      }
    }
    return fallback;
  }
}

export function updateHeroStickerCollider(
  rect: { left: number; top: number; width: number; height: number },
  alphaMask: Uint8Array,
  gridW = 48,
  gridH = 48
): void {
  stickerCollider.active = rect.width > 8 && rect.height > 8 && alphaMask.length === gridW * gridH;
  stickerCollider.left = rect.left;
  stickerCollider.top = rect.top;
  stickerCollider.width = rect.width;
  stickerCollider.height = rect.height;
  stickerCollider.gridW = gridW;
  stickerCollider.gridH = gridH;
  stickerCollider.alphaMask = alphaMask;
}

export function clearHeroStickerCollider(): void {
  stickerCollider.active = false;
}

export function getHeroStickerCollider(): Readonly<HeroStickerCollider> {
  return stickerCollider;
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
