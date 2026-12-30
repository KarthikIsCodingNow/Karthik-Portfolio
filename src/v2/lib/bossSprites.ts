export type HammerMode = 'normal' | '16bit';

export interface ProcessedSprite {
  canvas: HTMLCanvasElement;
  dataUrl: string;
  width: number;
  height: number;
}

/**
 * Flood-fills connected near-white background pixels starting from canvas borders
 * -> transparent, keeping interior white pixel art details intact.
 */
export function stripOuterWhiteMatte(img: HTMLImageElement, whiteThreshold = 242): ProcessedSprite {
  const c = document.createElement('canvas');
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx || w === 0 || h === 0) {
    return { canvas: c, dataUrl: img.src, width: w, height: h };
  }
  ctx.drawImage(img, 0, 0);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let qh = 0;
  let qt = 0;

  const isBgPixel = (idx4: number) => {
    const a = d[idx4 + 3];
    if (a < 18) return true;
    return d[idx4] >= whiteThreshold && d[idx4 + 1] >= whiteThreshold && d[idx4 + 2] >= whiteThreshold;
  };

  const tryPush = (px: number, py: number) => {
    if (px < 0 || py < 0 || px >= w || py >= h) return;
    const p = py * w + px;
    if (visited[p]) return;
    const idx4 = p * 4;
    if (isBgPixel(idx4)) {
      visited[p] = 1;
      queue[qt++] = p;
    }
  };

  for (let x = 0; x < w; x++) {
    tryPush(x, 0);
    tryPush(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    tryPush(0, y);
    tryPush(w - 1, y);
  }

  while (qh < qt) {
    const p = queue[qh++];
    const idx4 = p * 4;
    d[idx4 + 3] = 0;
    const px = p % w;
    const py = (p - px) / w;
    tryPush(px + 1, py);
    tryPush(px - 1, py);
    tryPush(px, py + 1);
    tryPush(px, py - 1);
  }

  ctx.putImageData(imgData, 0, 0);
  return {
    canvas: c,
    dataUrl: c.toDataURL('image/png'),
    width: w,
    height: h,
  };
}

const spriteCache = new Map<string, Promise<ProcessedSprite>>();
const resolvedSpriteCache = new Map<string, ProcessedSprite>();
const outlinedUrlCache = new Map<string, string>();
let bossPreloadStarted = false;

export const BOSSFIGHT_SPRITE_URLS = [
  '/bossfight/01_default.png',
  '/bossfight/02_shooting.png',
  '/bossfight/03_damaged.png',
  '/bossfight/04_death.png',
  '/bossfight/orb_16bit.png',
  '/bossfight/orb_16bit_deflected.png',
  '/bossfight/heart_full.png',
  '/bossfight/heart_empty.png',
] as const;

export function buildProceduralFallbackSprite(url: string): ProcessedSprite {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 48;
  const ctx = c.getContext('2d');
  if (ctx) {
    if (url.includes('orb_deflected')) {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(24, 24, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(19, 19, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (url.includes('orb')) {
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(24, 24, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(24, 24, 9, 0, Math.PI * 2);
      ctx.fill();
    } else if (url.includes('heart_full')) {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(10, 12, 12, 12);
      ctx.fillRect(26, 12, 12, 12);
      ctx.fillRect(10, 20, 28, 12);
      ctx.fillRect(16, 32, 16, 8);
    } else if (url.includes('heart_empty')) {
      ctx.strokeStyle = '#71717a';
      ctx.lineWidth = 3;
      ctx.strokeRect(10, 12, 28, 22);
    } else {
      // 16-bit Oni silhouette fallback
      ctx.fillStyle = url.includes('death') ? '#52525b' : '#b91c1c';
      ctx.fillRect(10, 12, 28, 28);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(12, 4, 6, 10);
      ctx.fillRect(30, 4, 6, 10);
      ctx.fillStyle = url.includes('damaged') ? '#ffffff' : '#fef08a';
      ctx.fillRect(15, 20, 6, 5);
      ctx.fillRect(27, 20, 6, 5);
      ctx.fillStyle = '#f4f4f5';
      ctx.fillRect(16, 31, 16, 4);
    }
  }
  return { canvas: c, dataUrl: c.toDataURL('image/png'), width: 48, height: 48 };
}

export function getCachedBossSprite(url: string): ProcessedSprite | null {
  return resolvedSpriteCache.get(url) ?? null;
}

export function preloadBossSprites(): void {
  if (bossPreloadStarted || typeof window === 'undefined') return;
  bossPreloadStarted = true;
  for (const url of BOSSFIGHT_SPRITE_URLS) {
    void loadProcessedBossSprite(url);
  }
}

export function loadProcessedBossSprite(url: string): Promise<ProcessedSprite> {
  const existing = spriteCache.get(url);
  if (existing) return existing;

  const promise = new Promise<ProcessedSprite>((resolve) => {
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth <= 2 || img.naturalHeight <= 2) {
        spriteCache.delete(url);
        const fb = buildProceduralFallbackSprite(url);
        resolvedSpriteCache.set(url, fb);
        resolve(fb);
        return;
      }
      const processed = stripOuterWhiteMatte(img);
      resolvedSpriteCache.set(url, processed);
      resolve(processed);
    };
    img.onerror = () => {
      spriteCache.delete(url);
      const fb = buildProceduralFallbackSprite(url);
      resolvedSpriteCache.set(url, fb);
      resolve(fb);
    };
    img.src = url;
  });

  spriteCache.set(url, promise);
  return promise;
}

/**
 * Generates a crisp die-cut dual contour outline (accent + ink/surface contrast)
 * around a processed sprite so the hammer integrates directly with the website palette.
 */
export function buildThemeOutlinedDataUrl(
  sprite: ProcessedSprite,
  outerColor: string,
  innerColor: string,
  cacheKeyPrefix = ''
): string {
  const cacheKey = `${cacheKeyPrefix}:${outerColor}:${innerColor}`;
  const cached = outlinedUrlCache.get(cacheKey);
  if (cached) return cached;

  const w = sprite.width;
  const h = sprite.height;
  if (w <= 1 || h <= 1) return sprite.dataUrl;

  const pad = Math.max(18, Math.round(w * 0.055));
  const outW = w + pad * 2;
  const outH = h + pad * 2;

  const makeSilhouette = (radius: number, fill: string): HTMLCanvasElement => {
    const sc = document.createElement('canvas');
    sc.width = outW;
    sc.height = outH;
    const sctx = sc.getContext('2d');
    if (!sctx) return sc;
    const steps = 24;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      sctx.drawImage(sprite.canvas, pad + Math.cos(a) * radius, pad + Math.sin(a) * radius, w, h);
    }
    sctx.drawImage(sprite.canvas, pad, pad, w, h);
    sctx.globalCompositeOperation = 'source-in';
    sctx.fillStyle = fill;
    sctx.fillRect(0, 0, outW, outH);
    return sc;
  };

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const ctx = outCanvas.getContext('2d');
  if (!ctx) return sprite.dataUrl;

  const outerRadius = Math.max(8, Math.round(w * 0.028));
  const innerRadius = Math.max(4, Math.round(w * 0.013));

  const outerSil = makeSilhouette(outerRadius, outerColor);
  const innerSil = makeSilhouette(innerRadius, innerColor);

  ctx.drawImage(outerSil, 0, 0);
  ctx.drawImage(innerSil, 0, 0);
  ctx.drawImage(sprite.canvas, pad, pad, w, h);

  const result = outCanvas.toDataURL('image/png');
  outlinedUrlCache.set(cacheKey, result);
  return result;
}
