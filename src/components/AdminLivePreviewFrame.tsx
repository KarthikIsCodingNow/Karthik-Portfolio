import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, Monitor, Smartphone, X } from 'lucide-react';

export type PreviewViewportMode = 'desktop' | 'mobile';

interface AdminLivePreviewFrameProps {
  title: string;
  viewport: PreviewViewportMode;
  onViewportChange: (mode: PreviewViewportMode) => void;
  expanded: boolean;
  onToggleExpand: () => void;
  scrollable?: boolean;
  cssVars?: Record<string, string>;
  toolbarExtra?: React.ReactNode;
  children: (virtualSize: { width: number; height: number }) => React.ReactNode;
}

const VIRTUAL_DIMS: Record<PreviewViewportMode, { width: number; height: number }> = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
};

/**
 * Renders the live public portfolio React component inside an exact 1440x900 (Desktop)
 * or 390x844 (Mobile) viewport stage using CSS transform scaling (no iframes, honoring CSP).
 * Because transform establishes a fixed-position containing block, position:fixed elements
 * inside the live site dock identically to production.
 */
export const AdminLivePreviewFrame: React.FC<AdminLivePreviewFrameProps> = ({
  title,
  viewport,
  onViewportChange,
  expanded,
  onToggleExpand,
  scrollable = false,
  cssVars,
  toolbarExtra,
  children,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [hostSize, setHostSize] = useState<{ width: number; height: number }>({
    width: 600,
    height: 460,
  });

  const dims = VIRTUAL_DIMS[viewport];

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 40) {
        setHostSize({ width: rect.width, height: rect.height });
      }
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [expanded, viewport]);

  const scaleX = hostSize.width / dims.width;
  const scaleY = expanded
    ? Math.max(0.25, (window.innerHeight - 130) / dims.height)
    : Math.min(1, scaleX);
  const scale = expanded
    ? Math.min(1, scaleX, scaleY)
    : viewport === 'mobile'
      ? Math.min(1, Math.min(scaleX, 560 / dims.height))
      : Math.min(1, scaleX);

  const scaledW = Math.round(dims.width * scale);
  const scaledH = Math.round(dims.height * scale);

  const stageElement = (
    <div
      ref={hostRef}
      style={{
        width: '100%',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          width: `${scaledW}px`,
          height: `${scaledH}px`,
          position: 'relative',
          overflow: 'hidden',
          borderRadius: viewport === 'mobile' ? '26px' : '12px',
          border:
            viewport === 'mobile'
              ? '6px solid #18181b'
              : '1px solid rgba(128, 128, 128, 0.32)',
          boxShadow: '0 22px 48px rgba(0, 0, 0, 0.24)',
          background: '#09090b',
        }}
      >
        <div
          className="admin-preview-canvas-scope"
          style={{
            ...(cssVars as React.CSSProperties),
            position: 'relative',
            width: `${dims.width}px`,
            height: `${dims.height}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            overflowY: scrollable ? 'auto' : 'hidden',
            overflowX: 'hidden',
            isolation: 'isolate',
          }}
        >
          {children(dims)}
        </div>
      </div>
    </div>
  );

  const toolbar = (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '10px',
        flexWrap: 'wrap',
        padding: '10px 14px',
        borderBottom: '1px solid rgba(128, 128, 128, 0.25)',
        background: 'rgba(18, 18, 22, 0.96)',
        color: '#f8fafc',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: '11px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <span style={{ fontWeight: 700, letterSpacing: '0.06em' }}>{title}</span>
        <span style={{ opacity: 0.65 }}>
          ({dims.width}×{dims.height} · {Math.round(scale * 100)}%)
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
        {toolbarExtra}
        <button
          type="button"
          onClick={() => onViewportChange('desktop')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            padding: '5px 10px',
            borderRadius: '9999px',
            border: '1px solid rgba(255,255,255,0.25)',
            background: viewport === 'desktop' ? '#ffffff' : 'transparent',
            color: viewport === 'desktop' ? '#09090b' : '#f8fafc',
            cursor: 'pointer',
            font: 'inherit',
            fontWeight: 700,
          }}
        >
          <Monitor size={13} />
          <span>Desktop</span>
        </button>
        <button
          type="button"
          onClick={() => onViewportChange('mobile')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            padding: '5px 10px',
            borderRadius: '9999px',
            border: '1px solid rgba(255,255,255,0.25)',
            background: viewport === 'mobile' ? '#ffffff' : 'transparent',
            color: viewport === 'mobile' ? '#09090b' : '#f8fafc',
            cursor: 'pointer',
            font: 'inherit',
            fontWeight: 700,
          }}
        >
          <Smartphone size={13} />
          <span>Mobile</span>
        </button>
        <button
          type="button"
          onClick={onToggleExpand}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            padding: '5px 10px',
            borderRadius: '9999px',
            border: '1px solid rgba(255,255,255,0.25)',
            background: 'rgba(255,255,255,0.12)',
            color: '#f8fafc',
            cursor: 'pointer',
            font: 'inherit',
            fontWeight: 700,
          }}
          title={expanded ? 'Exit 1:1 fullscreen preview' : 'Expand 1:1 fullscreen preview'}
        >
          {expanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          <span>{expanded ? 'Exit Full' : 'Full 1:1'}</span>
        </button>
      </div>
    </div>
  );

  if (expanded) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 9100,
          background: 'rgba(9, 9, 11, 0.92)',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ flex: 1 }}>{toolbar}</div>
          <button
            type="button"
            onClick={onToggleExpand}
            aria-label="Close fullscreen preview"
            style={{
              height: '100%',
              padding: '0 14px',
              background: '#dc2626',
              color: '#ffffff',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </div>
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '18px',
            overflow: 'hidden',
          }}
        >
          {stageElement}
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        borderRadius: '14px',
        overflow: 'hidden',
        border: '1px solid rgba(128, 128, 128, 0.3)',
        background: '#111115',
      }}
    >
      {toolbar}
      <div style={{ padding: '14px' }}>{stageElement}</div>
    </div>
  );
};
