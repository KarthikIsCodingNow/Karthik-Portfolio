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
  return file.type === 'image/png' || file.type === 'image/x-png' || /\.png$/i.test(file.name);
}

/**
 * Prepares uploaded images for Vercel's 4 MB cap and bakes a theme-matched
 * contour halo directly into PNG cutouts ONCE at upload time so scrolling and
 * animations never pay per-frame shadowBlur or CSS drop-shadow costs.
 */
export async function prepareImageForUpload(
  file: File,
  haloColorHex?: string
): Promise<File> {
  const isImage =
    file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(file.name);
  if (!isImage) {
    return file;
  }

  const shouldBakeHalo = Boolean(haloColorHex && isPngUpload(file));
  if (!shouldBakeHalo && file.size <= MAX_SAFE_CLIENT_BYTES) {
    return file;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const maxDimSteps =
      file.size <= MAX_SAFE_CLIENT_BYTES ? [1600, 1280, 960] : [1400, 1100, 860];

    for (const maxDim of maxDimSteps) {
      const natW = img.naturalWidth || 800;
      const natH = img.naturalHeight || 800;
      const scale = Math.min(1, maxDim / Math.max(natW, natH));
      const drawW = Math.max(1, Math.round(natW * scale));
      const drawH = Math.max(1, Math.round(natH * scale));
      const pad = shouldBakeHalo
        ? Math.max(16, Math.round(Math.max(drawW, drawH) * 0.035))
        : 0;

      const canvas = document.createElement('canvas');
      canvas.width = drawW + pad * 2;
      canvas.height = drawH + pad * 2;
      const ctx = canvas.getContext('2d');
      if (!ctx) break;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (shouldBakeHalo && haloColorHex) {
        ctx.save();
        ctx.shadowColor = haloColorHex;
        ctx.shadowBlur = Math.max(14, Math.round(pad * 0.72));
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
        // Two crisp shadow passes create an even luminous halo around the PNG silhouette
        ctx.drawImage(img, pad, pad, drawW, drawH);
        ctx.drawImage(img, pad, pad, drawW, drawH);
        ctx.restore();
      } else {
        ctx.drawImage(img, pad, pad, drawW, drawH);
      }

      const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';

      // Preserve PNG (required when halo is baked onto transparent cutout)
      const pngBlob = await canvasToBlob(canvas, 'image/png');
      if (pngBlob && pngBlob.size <= MAX_SAFE_CLIENT_BYTES) {
        return new File([pngBlob], `${baseName}.png`, { type: 'image/png' });
      }

      // If still > 3.5 MB on huge resolution images, transparent WebP shrinks dramatically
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
