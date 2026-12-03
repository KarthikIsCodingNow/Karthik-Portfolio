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
  textColor: string;
}

/**
 * Ensures the active display font is loaded in the browser before rasterizing
 * so the pre-baked hero title sprite matches the live heading typography.
 */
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
 * Renders the hero display title (1 or 2 stacked uppercase lines) onto a tight
 * transparent offscreen canvas matching `.vm-hero-title` styling so every visitor
 * sees the exact same Genie animation geometry regardless of viewport, zoom, or font.
 */
export async function renderHeroTitleSpriteCanvas(
  options: TitleSpriteOptions
): Promise<HTMLCanvasElement> {
  await ensureDisplayFontLoaded(options.displayFont);

  const lines = [options.line1.trim(), (options.line2 || '').trim()]
    .map((line) => line.toUpperCase())
    .filter(Boolean);
  if (lines.length === 0) {
    lines.push('PORTFOLIO');
  }

  const fontPx = 150;
  const lineHeightPx = Math.round(fontPx * 0.85);
  const trackingPx = fontPx * -0.04;
  const fontCss = `900 ${fontPx}px ${FONT_STACK_MAP[options.displayFont] || "'Archivo Black', sans-serif"}`;

  const scratch = document.createElement('canvas');
  scratch.width = 2400;
  scratch.height = 800;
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

  // Measure tightest required dimensions with generous safety padding before cropping
  let maxLineW = 0;
  for (const line of lines) {
    maxLineW = Math.max(maxLineW, sctx.measureText(line).width);
  }
  const padX = Math.ceil(fontPx * 0.35);
  const padY = Math.ceil(fontPx * 0.35);
  const workW = Math.min(3600, Math.max(320, Math.ceil(maxLineW + padX * 2)));
  const workH = Math.max(200, Math.ceil(lines.length * lineHeightPx + padY * 2));

  scratch.width = workW;
  scratch.height = workH;
  applyFontAndTracking(sctx);

  const totalTextBlockH = lines.length * lineHeightPx;
  const startY = (workH - totalTextBlockH) / 2 + lineHeightPx * 0.52;
  for (let i = 0; i < lines.length; i++) {
    sctx.fillText(lines[i], workW / 2, startY + i * lineHeightPx);
  }

  // Tightly crop transparent outer bounds down to 3px breathing margin
  const imgData = sctx.getImageData(0, 0, workW, workH).data;
  let minX = workW;
  let minY = workH;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < workH; y++) {
    const rowOff = y * workW * 4;
    for (let x = 0; x < workW; x++) {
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

  // Normalize max dimension to 960px for crisp Retina quality & tiny PNG footprint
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
 * whenever the hero title text, display font, or alabaster text ink changes.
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
