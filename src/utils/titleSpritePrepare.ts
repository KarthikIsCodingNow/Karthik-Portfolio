import { SiteCustomization } from '../types/portfolio';

const FONT_STACK_MAP: Record<SiteCustomization['displayFont'], string> = {
  'Archivo Black': "'Archivo Black', sans-serif",
  'Space Mono': "'Space Mono', monospace",
  Inter: "'Inter', sans-serif",
};

export interface TitleSpriteOptions {
  line1: string;
  line2?: string;
  displayFont: SiteCustomization['displayFont'];
  heroSizeVw?: number;
  textColor: string;
  haloColor?: string;
  haloIntensity?: number;
  viewportWidthPx?: number;
  containerWidthPx?: number;
}

export function computeHeroTitleSpriteHash(options: TitleSpriteOptions): string {
  const intensity = Math.max(0, Math.min(2, Number(options.haloIntensity ?? 1)));
  return [
    'v4',
    options.line1.trim(),
    (options.line2 || '').trim(),
    options.displayFont,
    String(Number(options.heroSizeVw ?? 16)),
    options.textColor.trim().toUpperCase(),
    (options.haloColor || '#D96B43').trim().toUpperCase(),
    intensity.toFixed(1),
  ].join('|');
}

export function computeHeroPortraitHaloHash(
  portraitUrl: string,
  haloColor: string,
  haloIntensity = 1
): string {
  const intensity = Math.max(0, Math.min(2, Number(haloIntensity ?? 1)));
  return [
    'v2',
    portraitUrl.trim(),
    haloColor.trim().toUpperCase(),
    intensity.toFixed(1),
  ].join('|');
}

async function ensureDisplayFontLoaded(
  displayFont: SiteCustomization['displayFont']
): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await document.fonts.ready;
    await document.fonts.load(`900 120px "${displayFont}"`);
  } catch {
    // Proceed cleanly if custom font loader API fails or is unsupported
  }
}

/**
 * Extracts exact visual wrapped lines matching `.vm-hero-title` layout inside
 * a canonical desktop container so single-line inputs like "Karthikeya Ganugula"
 * preserve their multi-line stacked visual layout inside the baked sprite.
 */
function measureWrappedHeroLines(
  line1: string,
  line2: string,
  fontCssFamily: string,
  heroSizeVw: number,
  viewportWidthPx = 1440,
  containerWidthPx = 1200
): string[] {
  const explicitLines = [line1.trim().toUpperCase(), line2.trim().toUpperCase()].filter(
    Boolean
  );
  if (explicitLines.length === 0) return ['PORTFOLIO'];
  if (typeof document === 'undefined' || !document.body) return explicitLines;

  const refViewportW = Math.max(280, viewportWidthPx);
  const refInnerW = Math.max(220, containerWidthPx);
  const refFontPx = Math.max(20, (refViewportW * Math.max(6, heroSizeVw)) / 100);

  const probe = document.createElement('h1');
  probe.style.position = 'fixed';
  probe.style.left = '-99999px';
  probe.style.top = '0';
  probe.style.width = `${refInnerW}px`;
  probe.style.margin = '0';
  probe.style.padding = '0';
  probe.style.fontFamily = fontCssFamily;
  probe.style.fontSize = `${refFontPx}px`;
  probe.style.fontWeight = '900';
  probe.style.textTransform = 'uppercase';
  probe.style.letterSpacing = '-0.04em';
  probe.style.lineHeight = '0.85';
  probe.style.wordBreak = 'break-word';
  probe.style.textAlign = 'center';
  probe.style.visibility = 'hidden';

  const resultLines: string[] = [];

  for (const segment of explicitLines) {
    probe.textContent = segment;
    document.body.appendChild(probe);

    const textNode = probe.firstChild;
    if (textNode && textNode.nodeType === Node.TEXT_NODE) {
      const range = document.createRange();
      let currentTop: number | null = null;
      let currentLine = '';

      for (let i = 0; i < segment.length; i++) {
        range.setStart(textNode, i);
        range.setEnd(textNode, i + 1);
        const rect = range.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) {
          currentLine += segment[i];
          continue;
        }
        if (currentTop === null) {
          currentTop = rect.top;
          currentLine = segment[i];
        } else if (Math.abs(rect.top - currentTop) > refFontPx * 0.35) {
          const trimmed = currentLine.trim();
          if (trimmed) resultLines.push(trimmed);
          currentTop = rect.top;
          currentLine = segment[i];
        } else {
          currentLine += segment[i];
        }
      }
      const tail = currentLine.trim();
      if (tail) resultLines.push(tail);
    }

    probe.remove();
  }

  return resultLines.length > 0 ? resultLines : explicitLines;
}

/**
 * Renders the hero display title (matching `.vm-hero-title` wrapped lines) onto
 * a tight transparent offscreen canvas so scroll Genie warps the exact stacked text.
 */
export async function renderHeroTitleSpriteCanvas(
  options: TitleSpriteOptions
): Promise<HTMLCanvasElement> {
  await ensureDisplayFontLoaded(options.displayFont);

  const fontCssFamily =
    FONT_STACK_MAP[options.displayFont] || "'Archivo Black', sans-serif";
  const lines = measureWrappedHeroLines(
    options.line1,
    options.line2 || '',
    fontCssFamily,
    Number(options.heroSizeVw ?? 16),
    options.viewportWidthPx,
    options.containerWidthPx
  );

  const fontPx = 104;
  const lineHeightPx = Math.round(fontPx * 0.85);
  const trackingPx = fontPx * -0.04;
  const fontCss = `900 ${fontPx}px ${fontCssFamily}`;

  const scratch = document.createElement('canvas');
  scratch.width = 1600;
  scratch.height = 560;
  const sctx = scratch.getContext('2d');
  if (!sctx) {
    throw new Error('Canvas 2D context is unavailable.');
  }

  const applyFontAndTracking = (ctx: CanvasRenderingContext2D) => {
    ctx.font = fontCss;
    ctx.fillStyle = options.textColor || '#F5EFEA';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) {
      (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
        `${trackingPx}px`;
    }
  };

  applyFontAndTracking(sctx);

  let maxLineW = 0;
  for (const line of lines) {
    maxLineW = Math.max(maxLineW, sctx.measureText(line).width);
  }
  const padX = Math.ceil(fontPx * 0.45);
  const padY = Math.ceil(fontPx * 0.45);
  const workW = Math.min(3600, Math.max(320, Math.ceil(maxLineW + padX * 2)));
  const workH = Math.max(200, Math.ceil(lines.length * lineHeightPx + padY * 2));

  scratch.width = workW;
  scratch.height = workH;
  applyFontAndTracking(sctx);

  const totalTextBlockH = lines.length * lineHeightPx;
  const startY = (workH - totalTextBlockH) / 2 + lineHeightPx * 0.52;
  const haloColor = options.haloColor || '#D96B43';
  const intensity = Math.max(0, Math.min(2, Number(options.haloIntensity ?? 1)));

  // Pass 1: bake soft theme halo behind the text (proportional to haloIntensity)
  if (intensity > 0) {
    sctx.save();
    sctx.shadowColor = haloColor;
    sctx.shadowOffsetX = 0;
    sctx.shadowOffsetY = 0;
    sctx.shadowBlur = Math.round(fontPx * 0.24 * Math.min(1.6, 0.5 + intensity * 0.65));
    sctx.globalAlpha = Math.min(0.95, 0.42 * intensity);
    for (let i = 0; i < lines.length; i++) {
      sctx.fillText(lines[i], workW / 2, startY + i * lineHeightPx);
    }
    sctx.shadowBlur = Math.round(fontPx * 0.12 * Math.min(1.5, 0.5 + intensity * 0.6));
    sctx.globalAlpha = Math.min(0.95, 0.65 * intensity);
    for (let i = 0; i < lines.length; i++) {
      sctx.fillText(lines[i], workW / 2, startY + i * lineHeightPx);
    }
    sctx.restore();
  }

  // Pass 2: crisp foreground ink
  for (let i = 0; i < lines.length; i++) {
    sctx.fillText(lines[i], workW / 2, startY + i * lineHeightPx);
  }

  const imgData = sctx.getImageData(0, 0, workW, workH).data;
  let minX = workW;
  let minY = workH;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < workH; y += 2) {
    const rowOff = y * workW * 4;
    for (let x = 0; x < workW; x += 2) {
      if (imgData[rowOff + x * 4 + 3] > 6) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return scratch;
  }

  const cropPad = 4;
  const sx = Math.max(0, minX - cropPad);
  const sy = Math.max(0, minY - cropPad);
  const sw = Math.min(workW - sx, maxX - minX + 1 + cropPad * 2);
  const sh = Math.min(workH - sy, maxY - minY + 1 + cropPad * 2);

  const downscale = Math.min(1, 960 / Math.max(sw, sh));
  const outW = Math.max(64, Math.round(sw * downscale));
  const outH = Math.max(32, Math.round(sh * downscale));

  const out = document.createElement('canvas');
  out.width = outW;
  out.height = outH;
  const octx = out.getContext('2d');
  if (!octx) {
    return scratch;
  }
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(scratch, sx, sy, sw, sh, 0, 0, outW, outH);
  return out;
}

/**
 * Generates a PNG File ready for `/api/admin/site-asset` (`kind = 'titleSprite'`)
 * whenever the hero title text, sizing, font, or text ink changes.
 */
export async function buildHeroTitleSpriteFile(
  options: TitleSpriteOptions
): Promise<File> {
  const canvas = await renderHeroTitleSpriteCanvas(options);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('Failed to encode hero title sprite PNG.'));
      },
      'image/png'
    );
  });
  return new File([blob], 'hero-title-sprite.png', { type: 'image/png' });
}

/**
 * Bakes a theme-colored halo directly into any uploaded PNG portrait sticker
 * once in Admin so scrolling/genie animations reuse the cached asset with zero
 * per-frame drop-shadow cost.
 */
export async function buildHeroPortraitHaloFile(
  portraitUrl: string,
  haloColor: string,
  haloIntensity = 1
): Promise<File> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to load portrait PNG for halo bake.'));
    el.src = portraitUrl;
  });

  const intensity = Math.max(0, Math.min(2, Number(haloIntensity ?? 1)));
  const srcW = Math.max(1, img.naturalWidth || img.width);
  const srcH = Math.max(1, img.naturalHeight || img.height);
  const maxDim = 900;
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const drawW = Math.max(1, Math.round(srcW * scale));
  const drawH = Math.max(1, Math.round(srcH * scale));
  const pad = Math.max(20, Math.round(Math.max(drawW, drawH) * 0.08));

  const out = document.createElement('canvas');
  out.width = drawW + pad * 2;
  out.height = drawH + pad * 2;
  const ctx = out.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Soft outer + inner theme halo around the alpha silhouette matching title halo
  if (intensity > 0) {
    ctx.save();
    ctx.shadowColor = haloColor || '#D96B43';
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.shadowBlur = Math.round(pad * 0.72 * Math.min(1.6, 0.5 + intensity * 0.65));
    ctx.globalAlpha = Math.min(0.95, 0.48 * intensity);
    ctx.drawImage(img, pad, pad, drawW, drawH);
    ctx.shadowBlur = Math.round(pad * 0.36 * Math.min(1.5, 0.5 + intensity * 0.6));
    ctx.globalAlpha = Math.min(0.95, 0.7 * intensity);
    ctx.drawImage(img, pad, pad, drawW, drawH);
    ctx.restore();
  }

  // Crisp foreground sticker
  ctx.drawImage(img, pad, pad, drawW, drawH);

  const blob = await new Promise<Blob>((resolve, reject) => {
    out.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('Failed to encode hero portrait halo PNG.'));
      },
      'image/png'
    );
  });
  return new File([blob], 'hero-portrait-halo.png', { type: 'image/png' });
}
