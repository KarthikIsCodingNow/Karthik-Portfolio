import type { SiteCustomizationConfig } from '../shared/customization';

function toHex(r: number, g: number, b: number): string {
  const clampByte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clampByte(r), clampByte(g), clampByte(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

function rgbSaturation(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  if (max === min) return 0;
  const l = (max + min) / 2;
  return l > 0.5 ? (max - min) / (2 - max - min) : (max - min) / (max + min);
}

function rgbLuminance(r: number, g: number, b: number): number {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

function colorDistance(a: [number, number, number], b: [number, number, number]): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/**
 * Extracts a harmonious portfolio palette (backdrop, sheet surfaces, ink contrast,
 * accent, 3 sphere colors, and 3D tub shade) directly from an uploaded wallpaper image.
 */
export async function extractWallpaperPalette(
  source: File | string
): Promise<SiteCustomizationConfig['colors']> {
  const img = new Image();
  let revokeUrl = '';

  const srcUrl =
    typeof source === 'string'
      ? source
      : (() => {
          revokeUrl = URL.createObjectURL(source);
          return revokeUrl;
        })();

  if (!srcUrl.startsWith('blob:') && !srcUrl.startsWith('data:')) {
    img.crossOrigin = 'anonymous';
  }

  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Could not decode wallpaper image'));
    img.src = srcUrl;
  });

  try {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    ctx.drawImage(img, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;

    interface Bucket {
      sumR: number;
      sumG: number;
      sumB: number;
      count: number;
    }

    const buckets = new Map<string, Bucket>();
    let avgR = 0;
    let avgG = 0;
    let avgB = 0;
    let totalSamples = 0;
    let darkest: { rgb: [number, number, number]; lum: number } = {
      rgb: [18, 22, 34],
      lum: 1,
    };

    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 120) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      avgR += r;
      avgG += g;
      avgB += b;
      totalSamples += 1;

      const lum = rgbLuminance(r, g, b);
      if (lum > 0.04 && lum < darkest.lum) {
        darkest = { rgb: [r, g, b], lum };
      }

      const qr = r >> 5;
      const qg = g >> 5;
      const qb = b >> 5;
      const key = `${qr}-${qg}-${qb}`;
      const cur = buckets.get(key);
      if (cur) {
        cur.sumR += r;
        cur.sumG += g;
        cur.sumB += b;
        cur.count += 1;
      } else {
        buckets.set(key, { sumR: r, sumG: g, sumB: b, count: 1 });
      }
    }

    if (totalSamples === 0) {
      throw new Error('Image contains no opaque pixels');
    }

    const swatches = Array.from(buckets.values())
      .map((bk) => {
        const rgb: [number, number, number] = [
          bk.sumR / bk.count,
          bk.sumG / bk.count,
          bk.sumB / bk.count,
        ];
        const sat = rgbSaturation(rgb[0], rgb[1], rgb[2]);
        const lum = rgbLuminance(rgb[0], rgb[1], rgb[2]);
        const vitality = bk.count * (0.45 + sat * 2.4) * (1 - Math.abs(lum - 0.52) * 0.7);
        return { rgb, sat, lum, count: bk.count, vitality };
      })
      .sort((a, b) => b.count - a.count);

    const meanBg: [number, number, number] = [
      avgR / totalSamples,
      avgG / totalSamples,
      avgB / totalSamples,
    ];
    const dominantBg = swatches[0]?.rgb ?? meanBg;
    const bgLum = rgbLuminance(dominantBg[0], dominantBg[1], dominantBg[2]);
    const isDarkWallpaper = bgLum < 0.45;

    const pickedBalls: [number, number, number][] = [];
    const byVitality = [...swatches].sort((a, b) => b.vitality - a.vitality);
    for (const sw of byVitality) {
      if (pickedBalls.length >= 4) break;
      if (pickedBalls.every((prev) => colorDistance(prev, sw.rgb) > 58)) {
        pickedBalls.push(sw.rgb);
      }
    }
    for (const sw of swatches) {
      if (pickedBalls.length >= 4) break;
      if (pickedBalls.every((prev) => colorDistance(prev, sw.rgb) > 28)) {
        pickedBalls.push(sw.rgb);
      }
    }

    const accentRgb = pickedBalls[0] ?? (isDarkWallpaper ? [255, 214, 52] : [255, 97, 0]);
    const ball1Rgb = pickedBalls[1] ?? accentRgb;
    const ball2Rgb = pickedBalls[2] ?? mixRgb(accentRgb, [48, 125, 246], 0.55);
    const ball3Rgb = pickedBalls[3] ?? mixRgb(ball1Rgb, [255, 82, 92], 0.5);

    const surfaceRgb: [number, number, number] = isDarkWallpaper
      ? mixRgb(dominantBg, [24, 24, 28], 0.58)
      : mixRgb(dominantBg, [255, 255, 255], 0.78);
    const borderRgb: [number, number, number] = isDarkWallpaper
      ? mixRgb(surfaceRgb, [255, 255, 255], 0.16)
      : mixRgb(surfaceRgb, [0, 0, 0], 0.12);
    const tubRgb: [number, number, number] = mixRgb(darkest.rgb, ball1Rgb, 0.22);

    return {
      bgColor: toHex(dominantBg[0], dominantBg[1], dominantBg[2]),
      surfaceColor: toHex(surfaceRgb[0], surfaceRgb[1], surfaceRgb[2]),
      inkColor: isDarkWallpaper ? '#f3f4f6' : '#16161a',
      mutedInkColor: isDarkWallpaper ? '#b2b6c2' : '#5e5e68',
      borderColor: toHex(borderRgb[0], borderRgb[1], borderRgb[2]),
      accentColor: toHex(accentRgb[0], accentRgb[1], accentRgb[2]),
      ballPrimaryColor: toHex(ball1Rgb[0], ball1Rgb[1], ball1Rgb[2]),
      ballSecondaryColor: toHex(ball2Rgb[0], ball2Rgb[1], ball2Rgb[2]),
      ballAccentColor: toHex(ball3Rgb[0], ball3Rgb[1], ball3Rgb[2]),
      tubColor: toHex(tubRgb[0], tubRgb[1], tubRgb[2]),
    };
  } finally {
    if (revokeUrl) URL.revokeObjectURL(revokeUrl);
  }
}
