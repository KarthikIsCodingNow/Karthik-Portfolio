function parseHexLuminance(hex: string): number {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return 0.5;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function loadFileImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Failed to decode uploaded portrait sticker image.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Bakes a die-cut contrast outline + subtle outer halo directly onto the transparent edges
 * of any uploaded background-removed PNG portrait sticker inside the Admin Studio.
 * Returned PNG is uploaded & cached on the server until replaced.
 */
export async function renderStickerWithContrastOutline(
  file: File,
  backdropHex = '#056ff7'
): Promise<File> {
  const img = await loadFileImage(file);
  const maxDim = 820;
  const scale = Math.min(1, maxDim / Math.max(1, img.width, img.height));
  const drawW = Math.max(1, Math.round(img.width * scale));
  const drawH = Math.max(1, Math.round(img.height * scale));
  const pad = 40;

  const outW = drawW + pad * 2;
  const outH = drawH + pad * 2;

  // Step 1: Build crisp dilated alpha silhouette canvas
  const silCanvas = document.createElement('canvas');
  silCanvas.width = outW;
  silCanvas.height = outH;
  const silCtx = silCanvas.getContext('2d');
  if (!silCtx) return file;

  const outlineRadius = Math.max(5, Math.round(Math.min(drawW, drawH) * 0.015));
  const steps = 24;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    silCtx.drawImage(
      img,
      pad + Math.cos(a) * outlineRadius,
      pad + Math.sin(a) * outlineRadius,
      drawW,
      drawH
    );
  }
  silCtx.drawImage(img, pad, pad, drawW, drawH);

  // Fill silhouette with high-contrast sticker stroke (crisp off-white on dark/saturated accents, charcoal if ultra-bright)
  const bgLum = parseHexLuminance(backdropHex);
  const strokeColor = bgLum > 0.82 ? '#161618' : '#fafaf7';
  silCtx.globalCompositeOperation = 'source-in';
  silCtx.fillStyle = strokeColor;
  silCtx.fillRect(0, 0, outW, outH);

  // Step 2: Compose soft outer contrast halo + dilated outline + sharp original PNG on top
  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return file;

  outCtx.save();
  outCtx.shadowColor = bgLum > 0.72 ? 'rgba(0, 0, 0, 0.34)' : 'rgba(255, 255, 255, 0.42)';
  outCtx.shadowBlur = 14;
  outCtx.drawImage(silCanvas, 0, 0);
  outCtx.restore();

  // Sharp crisp inner edge ring + original cutout PNG
  outCtx.drawImage(silCanvas, 0, 0);
  outCtx.drawImage(img, pad, pad, drawW, drawH);

  const blob = await new Promise<Blob | null>((resolve) =>
    outCanvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) return file;

  const baseName = file.name.replace(/\.[^.]+$/, '') || 'hero-sticker';
  return new File([blob], `${baseName}-outlined.png`, { type: 'image/png' });
}
