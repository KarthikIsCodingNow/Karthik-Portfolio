import { useEffect, useState, type CSSProperties } from 'react';

interface PixelBitmapIconProps {
  src: string;
  size?: number;
  color?: string;
  alt?: string;
  className?: string;
  style?: CSSProperties;
}

const maskCache = new Map<string, Promise<string>>();

/**
 * Converts a black-on-white 8-bit bitmap PNG into a crisp alpha-channel mask PNG
 * so the glyph renders transparently over any surface and tints cleanly via CSS `backgroundColor`.
 */
function loadPixelAlphaMask(src: string): Promise<string> {
  const cached = maskCache.get(src);
  if (cached) return cached;

  const promise = new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      if (w <= 0 || h <= 0) {
        resolve(src);
        return;
      }
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      if (!ctx) {
        resolve(src);
        return;
      }
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0);
      const imgData = ctx.getImageData(0, 0, w, h);
      const d = imgData.data;

      for (let i = 0; i < d.length; i += 4) {
        const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        const origA = d[i + 3];
        // Dark strokes -> opaque white mask pixels; bright white background -> transparent
        const inkAlpha = origA > 20 && lum < 175 ? 255 : 0;
        d[i] = 255;
        d[i + 1] = 255;
        d[i + 2] = 255;
        d[i + 3] = inkAlpha;
      }

      ctx.putImageData(imgData, 0, 0);
      resolve(c.toDataURL('image/png'));
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });

  maskCache.set(src, promise);
  return promise;
}

export function PixelBitmapIcon({
  src,
  size = 48,
  color = 'currentColor',
  alt = '',
  className,
  style,
}: PixelBitmapIconProps) {
  const [maskUrl, setMaskUrl] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void loadPixelAlphaMask(src).then((url) => {
      if (alive) setMaskUrl(url);
    });
    return () => {
      alive = false;
    };
  }, [src]);

  if (!maskUrl) {
    return (
      <span
        aria-hidden={!alt}
        className={className}
        style={{
          display: 'inline-block',
          width: size,
          height: size,
          flexShrink: 0,
          ...style,
        }}
      />
    );
  }

  return (
    <span
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={!alt}
      className={className}
      style={{
        display: 'inline-block',
        width: size,
        height: size,
        flexShrink: 0,
        backgroundColor: color,
        WebkitMaskImage: `url(${maskUrl})`,
        maskImage: `url(${maskUrl})`,
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
        WebkitMaskSize: 'contain',
        maskSize: 'contain',
        WebkitMaskPosition: 'center',
        maskPosition: 'center',
        imageRendering: 'pixelated',
        ...style,
      }}
    />
  );
}
