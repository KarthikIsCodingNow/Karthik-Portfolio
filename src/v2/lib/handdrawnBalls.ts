import { drawLogoOnSphere, type LoadedSphereLogo } from './sphereLogoBake';
import { DEFAULT_HANDDRAWN_BALL_SPRITES } from '../shared/customization';

const spriteImgCache = new Map<string, HTMLImageElement>();
const spriteLoadPromises = new Map<string, Promise<HTMLImageElement | null>>();
const tintedBallCache = new Map<string, HTMLCanvasElement>();

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 128,
      parseInt(clean[1] + clean[1], 16) || 128,
      parseInt(clean[2] + clean[2], 16) || 128,
    ];
  }
  if (clean.length >= 6) {
    return [
      parseInt(clean.slice(0, 2), 16) || 128,
      parseInt(clean.slice(2, 4), 16) || 128,
      parseInt(clean.slice(4, 6), 16) || 128,
    ];
  }
  return [255, 97, 0];
}

/**
 * Loads hand-drawn grayscale ball PNG sprites (either Admin custom overrides
 * or the 10 exported doodles/balls/ball-1..10 sprites).
 */
export function loadHanddrawnBallSprites(
  urls: string[] = DEFAULT_HANDDRAWN_BALL_SPRITES
): Promise<HTMLImageElement[]> {
  const list = urls.length > 0 ? urls : DEFAULT_HANDDRAWN_BALL_SPRITES;
  return Promise.all(
    list.map((url) => {
      const cached = spriteImgCache.get(url);
      if (cached && cached.complete && cached.naturalWidth > 0) {
        return Promise.resolve(cached);
      }
      const existing = spriteLoadPromises.get(url);
      if (existing) return existing;

      const p = new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        if (url.startsWith('http')) img.crossOrigin = 'anonymous';
        img.onload = () => {
          spriteImgCache.set(url, img);
          resolve(img);
        };
        img.onerror = () => resolve(null);
        img.src = url;
      });
      spriteLoadPromises.set(url, p);
      return p;
    })
  ).then((items) => items.filter((im): im is HTMLImageElement => Boolean(im)));
}

/**
 * Produces and caches a vividly tinted offscreen 256x256 ball canvas from a
 * grayscale watercolor sprite while preserving hand-sketched dark outlines
 * and specular highlights.
 */
export function getTintedHanddrawnBallCanvas(
  sprite: HTMLImageElement,
  hexColor: string
): HTMLCanvasElement {
  const key = `${sprite.src}::${hexColor.toLowerCase()}`;
  const existing = tintedBallCache.get(key);
  if (existing) return existing;

  const size = 192;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.drawImage(sprite, 0, 0, size, size);
  try {
    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;
    const [tr, tg, tb] = parseHex(hexColor);
    const targetLum = (0.299 * tr + 0.587 * tg + 0.114 * tb) / 255;

    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 4) continue;
      const lum = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;

      if (lum < 0.28) {
        // Hand-sketched charcoal perimeter ink: stays crisp & grounded in any palette
        const inkScale = 0.22 + (lum / 0.28) * 0.28;
        data[i] = Math.round(tr * inkScale * (targetLum > 0.25 ? 0.8 : 1.35) + lum * 40);
        data[i + 1] = Math.round(tg * inkScale * (targetLum > 0.25 ? 0.8 : 1.35) + lum * 40);
        data[i + 2] = Math.round(tb * inkScale * (targetLum > 0.25 ? 0.8 : 1.35) + lum * 40);
      } else {
        // Shaded watercolor pigment wash + soft white highlight gleam
        const shade = Math.min(1.16, 0.42 + lum * 0.82);
        const hi = Math.max(0, (lum - 0.84) / 0.16) * 0.42;
        data[i] = Math.min(255, Math.round(tr * shade * (1 - hi) + 255 * hi));
        data[i + 1] = Math.min(255, Math.round(tg * shade * (1 - hi) + 255 * hi));
        data[i + 2] = Math.min(255, Math.round(tb * shade * (1 - hi) + 255 * hi));
      }
    }
    ctx.putImageData(imgData, 0, 0);
  } catch {
    // Tainted fallback stays grayscale cleanly
  }

  // Keep cache bounded comfortably
  if (tintedBallCache.size > 160) {
    const firstKey = tintedBallCache.keys().next().value;
    if (firstKey) tintedBallCache.delete(firstKey);
  }
  tintedBallCache.set(key, canvas);
  return canvas;
}

/**
 * Draws one tinted hand-drawn grayscale sphere plus optional rotating logo overlay.
 */
export function drawHanddrawnBall(opts: {
  ctx: CanvasRenderingContext2D;
  sprite: HTMLImageElement;
  hexColor: string;
  x: number;
  y: number;
  r: number;
  spinAngle?: number;
  yawAngle?: number;
  is3D?: boolean;
  logoEntry?: LoadedSphereLogo;
}): void {
  const {
    ctx,
    sprite,
    hexColor,
    x,
    y,
    r,
    spinAngle = 0,
    yawAngle = 0,
    is3D = true,
    logoEntry,
  } = opts;
  const tinted = getTintedHanddrawnBallCanvas(sprite, hexColor);
  const drawSize = r * 2.12;

  ctx.save();
  ctx.translate(x, y);
  if (spinAngle !== 0) ctx.rotate(spinAngle * 0.45);
  ctx.drawImage(tinted, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
  ctx.restore();

  if (logoEntry && r >= 10) {
    drawLogoOnSphere(ctx, logoEntry, x, y, r * 0.92, is3D, yawAngle, spinAngle);
  }
}
