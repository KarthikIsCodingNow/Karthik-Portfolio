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

/**
 * Downscales oversized PNG/JPEG/WebP images client-side so high-resolution
 * cutout PNGs stay under Vercel's 4.5 MB limit while keeping alpha transparency.
 */
export async function prepareImageForUpload(file: File): Promise<File> {
  if (!file.type.startsWith('image/') && !/\.(png|jpe?g|webp)$/i.test(file.name)) {
    return file;
  }
  if (file.size <= MAX_SAFE_CLIENT_BYTES) {
    return file;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const maxDimSteps = [1600, 1280, 960];

    for (const maxDim of maxDimSteps) {
      const scale = Math.min(
        1,
        maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1)
      );
      const targetW = Math.max(1, Math.round((img.naturalWidth || 800) * scale));
      const targetH = Math.max(1, Math.round((img.naturalHeight || 800) * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) break;
      ctx.clearRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);

      // Preserve PNG alpha first
      const pngBlob = await canvasToBlob(canvas, 'image/png');
      if (pngBlob && pngBlob.size <= MAX_SAFE_CLIENT_BYTES) {
        const baseName = file.name.replace(/\.[^.]+$/, '') || 'cutout';
        return new File([pngBlob], `${baseName}.png`, { type: 'image/png' });
      }

      // Fallback to transparent WebP (dramatically smaller while keeping full alpha)
      const webpBlob = await canvasToBlob(canvas, 'image/webp', 0.9);
      if (webpBlob && webpBlob.size <= MAX_SAFE_CLIENT_BYTES) {
        const baseName = file.name.replace(/\.[^.]+$/, '') || 'cutout';
        return new File([webpBlob], `${baseName}.webp`, { type: 'image/webp' });
      }
    }
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
