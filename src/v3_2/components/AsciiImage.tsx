import React, { useEffect, useState } from 'react';

// Dense high-clarity ASCII luminance ramp
const RAMP_LIGHT_BG = '@#80GCLft1i;:,. '; // dark ink on light paper
const RAMP_DARK_BG = ' .,:;i1tfLCG08#@'; // bright ink on dark terminal

interface AsciiImageProps {
  src: string;
  alt: string;
  cols?: number;
  rows?: number;
  darkMode?: boolean;
  fontSize?: string;
  revealInlineOnClick?: boolean;
  onClick?: () => void;
  footerLabel?: string;
}

export const AsciiImage: React.FC<AsciiImageProps> = ({
  src,
  alt,
  cols = 56,
  rows = 22,
  darkMode = false,
  fontSize = '8px',
  revealInlineOnClick = false,
  onClick,
  footerLabel = 'CLICK TO VIEW IMAGE',
}) => {
  const [asciiLight, setAsciiLight] = useState<string>('');
  const [asciiDark, setAsciiDark] = useState<string>('');
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (!src) {
      setStatus('error');
      return;
    }
    let alive = true;
    setStatus('loading');

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!alive) return;
      try {
        const off = document.createElement('canvas');
        off.width = cols;
        off.height = rows;
        const ctx = off.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          setStatus('error');
          return;
        }
        // Fill white behind transparent PNGs/WebPs so edges shade cleanly
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, cols, rows);

        // Cover-crop into cols x rows accounting for monospace char aspect (~0.52)
        const targetAspect = (cols * 0.52) / rows;
        const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
        let sx = 0;
        let sy = 0;
        let sw = img.naturalWidth;
        let sh = img.naturalHeight;
        if (imgAspect > targetAspect) {
          sw = img.naturalHeight * targetAspect;
          sx = (img.naturalWidth - sw) * 0.5;
        } else {
          sh = img.naturalWidth / targetAspect;
          sy = (img.naturalHeight - sh) * 0.5;
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cols, rows);

        const data = ctx.getImageData(0, 0, cols, rows).data;
        const lums = new Float32Array(cols * rows);
        let minL = 255;
        let maxL = 0;
        for (let i = 0; i < cols * rows; i++) {
          const p = i * 4;
          const lum = 0.299 * data[p]! + 0.587 * data[p + 1]! + 0.114 * data[p + 2]!;
          lums[i] = lum;
          if (lum < minL) minL = lum;
          if (lum > maxL) maxL = lum;
        }
        const span = Math.max(24, maxL - minL);

        let outLight = '';
        let outDark = '';
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const norm = Math.max(0, Math.min(1, (lums[r * cols + c]! - minL) / span));
            const idxL = Math.min(RAMP_LIGHT_BG.length - 1, Math.round(norm * (RAMP_LIGHT_BG.length - 1)));
            const idxD = Math.min(RAMP_DARK_BG.length - 1, Math.round(norm * (RAMP_DARK_BG.length - 1)));
            outLight += RAMP_LIGHT_BG[idxL];
            outDark += RAMP_DARK_BG[idxD];
          }
          if (r < rows - 1) {
            outLight += '\n';
            outDark += '\n';
          }
        }
        setAsciiLight(outLight);
        setAsciiDark(outDark);
        setStatus('ready');
      } catch {
        setStatus('error');
      }
    };
    img.onerror = () => {
      if (alive) setStatus('error');
    };
    img.src = src;

    return () => {
      alive = false;
    };
  }, [src, cols, rows]);

  const handleClick = (e: React.MouseEvent) => {
    if (revealInlineOnClick) {
      e.stopPropagation();
      setRevealed((v) => !v);
    }
    onClick?.();
  };

  if (revealed && src) {
    return (
      <div
        className="ascii-img-frame"
        onClick={handleClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setRevealed(false);
          }
        }}
        title="Click to return to ASCII art"
      >
        <img
          src={src}
          alt={alt}
          style={{
            width: '100%',
            maxHeight: '320px',
            objectFit: 'cover',
            display: 'block',
          }}
        />
        <div className="ascii-img-badge">
          <span>[ REAL_IMAGE: {alt.slice(0, 24).toUpperCase()} ]</span>
          <span>[ CLICK → ASCII ]</span>
        </div>
      </div>
    );
  }

  const placeholderLine = (msg: string) => {
    const pad = Math.max(0, Math.floor((cols - msg.length) / 2));
    return `${' '.repeat(pad)}${msg}`;
  };

  const fallbackText = Array.from({ length: Math.min(rows, 10) }, (_, r) =>
    r === Math.floor(Math.min(rows, 10) / 2)
      ? placeholderLine(status === 'loading' ? '[ RENDERING ASCII... ]' : '[ NO_IMAGE_MATRIX ]')
      : '.'.repeat(cols)
  ).join('\n');

  const text = status === 'ready' ? (darkMode ? asciiDark : asciiLight) : fallbackText;

  return (
    <div
      className="ascii-img-frame"
      onClick={handleClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (revealInlineOnClick) setRevealed((v) => !v);
          onClick?.();
        }
      }}
      aria-label={`${alt} rendered as ASCII art. Click to view image.`}
    >
      <pre className="ascii-img-pre" style={{ fontSize }}>
        {text}
      </pre>
      <div className="ascii-img-badge">
        <span>[ ASCII_IMG {cols}x{rows} ]</span>
        <span>[ {footerLabel} ]</span>
      </div>
    </div>
  );
};
