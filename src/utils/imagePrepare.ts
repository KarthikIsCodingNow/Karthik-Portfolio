const MAX_SAFE_CLIENT_BYTES = 3.5 * 1024 * 1024;

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Unable to read image dimensions.'));
    img.src = src;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality?: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality);
  });
}

function isPngUpload(file: File): boolean {
  return (
    file.type === 'image/png' ||
    file.type === 'image/x-png' ||
    /\.png$/i.test(file.name)
  );
}

/**
 * Finds the lowest row index containing visible pixels (alpha > 8) so
 * cutout portraits rest pixel-flush on horizontal divider lines.
 */
function detectVisibleBottomHeight(
  img: HTMLImageElement,
  natW: number,
  natH: number
): number {
  const probeCanvas = document.createElement('canvas');
  const probeW = Math.min(480, Math.max(1, natW));
  const probeH = Math.max(1, Math.round((natH * probeW) / Math.max(1, natW)));
  probeCanvas.width = probeW;
  probeCanvas.height = probeH;
  const ctx = probeCanvas.getContext('2d');
  if (!ctx) return natH;
  ctx.drawImage(img, 0, 0, probeW, probeH);
  const { data } = ctx.getImageData(0, 0, probeW, probeH);
  for (let y = probeH - 1; y >= 0; y--) {
    const rowOffset = y * probeW * 4;
    for (let x = 0; x < probeW; x++) {
      if (data[rowOffset + x * 4 + 3] > 8) {
        return Math.min(natH, Math.ceil(((y + 1) * natH) / probeH));
      }
    }
  }
  return natH;
}

/**
 * Prepares uploaded images for Vercel's 4 MB cap, crops trailing transparent
 * bottom rows on hero portraits so they align flush with divider rules, and
 * bakes a theme-matched contour halo directly into PNG cutouts ONCE on upload.
 */
export async function prepareImageForUpload(
  file: File,
  haloColorHex?: string,
  options: { flushBottom?: boolean } = {}
): Promise<File> {
  const isImage =
    file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(file.name);
  if (!isImage) {
    return file;
  }

  const shouldBakeHalo = Boolean(haloColorHex && isPngUpload(file));
  const flushBottom = Boolean(options.flushBottom && isPngUpload(file));
  if (!shouldBakeHalo && !flushBottom && file.size <= MAX_SAFE_CLIENT_BYTES) {
    return file;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const natW = img.naturalWidth || 800;
    const natH = img.naturalHeight || 800;
    const srcCropH = flushBottom ? detectVisibleBottomHeight(img, natW, natH) : natH;

    const maxDimSteps =
      file.size <= MAX_SAFE_CLIENT_BYTES ? [1600, 1280, 960] : [1400, 1100, 860];

    for (const maxDim of maxDimSteps) {
      const scale = Math.min(1, maxDim / Math.max(natW, srcCropH));
      const drawW = Math.max(1, Math.round(natW * scale));
      const drawH = Math.max(1, Math.round(srcCropH * scale));
      const padSide = shouldBakeHalo
        ? Math.max(16, Math.round(Math.max(drawW, drawH) * 0.035))
        : 0;
      const padBottom = flushBottom ? 0 : padSide;

      const canvas = document.createElement('canvas');
      canvas.width = drawW + padSide * 2;
      canvas.height = drawH + padSide + padBottom;
      const ctx = canvas.getContext('2d');
      if (!ctx) break;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (shouldBakeHalo && haloColorHex) {
        ctx.save();
        ctx.shadowColor = haloColorHex;
        ctx.shadowBlur = Math.max(14, Math.round(padSide * 0.72));
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
        // Clip bottom edge when flushBottom is enabled so halo never lifts portrait above divider
        if (flushBottom) {
          ctx.beginPath();
          ctx.rect(0, 0, canvas.width, drawH + padSide);
          ctx.clip();
        }
        ctx.drawImage(
          img,
          0,
          0,
          natW,
          srcCropH,
          padSide,
          padSide,
          drawW,
          drawH
        );
        ctx.drawImage(
          img,
          0,
          0,
          natW,
          srcCropH,
          padSide,
          padSide,
          drawW,
          drawH
        );
        ctx.restore();
      } else {
        ctx.drawImage(
          img,
          0,
          0,
          natW,
          srcCropH,
          padSide,
          padSide,
          drawW,
          drawH
        );
      }

      const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';

      const pngBlob = await canvasToBlob(canvas, 'image/png');
      if (pngBlob && pngBlob.size <= MAX_SAFE_CLIENT_BYTES) {
        return new File([pngBlob], `${baseName}.png`, { type: 'image/png' });
      }

      const webpBlob = await canvasToBlob(canvas, 'image/webp', 0.9);
      if (webpBlob && webpBlob.size <= MAX_SAFE_CLIENT_BYTES) {
        return new File([webpBlob], `${baseName}.webp`, { type: 'image/webp' });
      }
    }
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
