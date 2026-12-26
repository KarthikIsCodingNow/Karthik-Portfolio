import React, { useEffect, useRef, useState } from 'react';
import { Win98PaintIcon } from './Win98PixelIcons';

const DOTS: Array<[number, number, string]> = [
  [0.24, 0.2, '1'],
  [0.24, 0.36, '2'],
  [0.24, 0.52, '3'],
  [0.24, 0.68, '4'],
  [0.24, 0.82, '5'],
  [0.44, 0.22, '6'],
  [0.34, 0.38, '7'],
  [0.28, 0.5, '8'],
  [0.36, 0.64, '9'],
  [0.46, 0.8, '10'],
  [0.64, 0.24, '11'],
  [0.58, 0.42, '12'],
  [0.58, 0.64, '13'],
  [0.66, 0.78, '14'],
  [0.78, 0.72, '15'],
  [0.78, 0.54, '16'],
  [0.7, 0.54, '17'],
];

const SWATCHES = ['#efb3ca', '#ff5500', '#0000ff', '#151515'];

export const DiarySketchCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [ink, setInk] = useState('#efb3ca');
  const [strokeCount, setStrokeCount] = useState(0);
  const drawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const inkRef = useRef(ink);
  inkRef.current = ink;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const ctx = canvas.getContext('2d');
      let saved: ImageData | null = null;
      if (ctx && canvas.width > 0 && canvas.height > 0) {
        try {
          saved = ctx.getImageData(0, 0, canvas.width, canvas.height);
        } catch {
          saved = null;
        }
      }
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (saved) ctx.putImageData(saved, 0, 0);
      }
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  const drawDotSegment = (x0: number, y0: number, x1: number, y1: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const radius = window.innerWidth < 768 ? 3 : 4;
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(dist / 2));
    ctx.fillStyle = inkRef.current;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t;
      ctx.beginPath();
      ctx.ellipse(x, y, radius, radius, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const getLocalPt = (clientX: number, clientY: number) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    setStrokeCount(0);
  };

  return (
    <div
      className="v3-win98-box"
      style={{ padding: '4px', maxWidth: '760px', width: '100%' }}
    >
      {/* Win98 Title Bar */}
      <div
        style={{
          background: '#000080',
          color: '#ffffff',
          padding: '4px 8px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '11px',
        }}
        className="v3-mono"
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 700 }}>
          <Win98PaintIcon size={14} />
          DIARY_SKETCH.BMP — CONNECT THE DOTS (KG)
        </span>
        <button
          type="button"
          className="v3-win98-btn"
          style={{ padding: '1px 7px', fontSize: '10px' }}
          onClick={clearCanvas}
        >
          ERASE
        </button>
      </div>

      {/* Toolbar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          padding: '8px 10px',
          borderBottom: '1px solid #808080',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className="v3-mono" style={{ fontSize: '11px', fontWeight: 700 }}>
            INK:
          </span>
          {SWATCHES.map((swatch) => (
            <button
              key={swatch}
              type="button"
              aria-label={`Select ink ${swatch}`}
              onClick={() => setInk(swatch)}
              style={{
                width: '20px',
                height: '20px',
                background: swatch,
                border: ink === swatch ? '2.5px solid #000000' : '1px solid #555555',
                boxShadow: ink === swatch ? '0 0 0 1px #ffffff inset' : 'none',
              }}
            />
          ))}
        </div>
        <span className="v3-mono" style={{ fontSize: '10px', color: '#333333' }}>
          DRAG TO DRAW • DOUBLE-CLICK CANVAS TO CLEAR ({strokeCount} STROKES)
        </span>
      </div>

      {/* Dotted template + Interactive Paint Canvas */}
      <div
        className="v3-win98-inset"
        style={{
          position: 'relative',
          height: '320px',
          background: '#fdfcf8',
          overflow: 'hidden',
        }}
      >
        {/* Background numbered dot template (240x100 matches wide 2.4:1 box without stretching) */}
        <svg
          viewBox="0 0 240 100"
          preserveAspectRatio="xMidYMid meet"
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
          }}
        >
          {DOTS.map(([x, y, num]) => (
            <g key={num}>
              <circle cx={x * 240} cy={y * 100} r="1.7" fill="#151515" />
              <text
                x={x * 240 + 3.2}
                y={y * 100 + 1.2}
                fontSize="4.6"
                fontFamily="Space Mono, monospace"
                fill="#777777"
              >
                {num}
              </text>
            </g>
          ))}
        </svg>

        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drawingRef.current = true;
            const pt = getLocalPt(e.clientX, e.clientY);
            lastPtRef.current = pt;
            drawDotSegment(pt.x, pt.y, pt.x, pt.y);
            setStrokeCount((c) => c + 1);
          }}
          onPointerMove={(e) => {
            if (!drawingRef.current || !lastPtRef.current) return;
            const pt = getLocalPt(e.clientX, e.clientY);
            drawDotSegment(lastPtRef.current.x, lastPtRef.current.y, pt.x, pt.y);
            lastPtRef.current = pt;
          }}
          onPointerUp={() => {
            drawingRef.current = false;
            lastPtRef.current = null;
          }}
          onPointerCancel={() => {
            drawingRef.current = false;
            lastPtRef.current = null;
          }}
          onDoubleClick={clearCanvas}
          style={{
            position: 'relative',
            zIndex: 2,
            width: '100%',
            height: '100%',
            touchAction: 'none',
            cursor: 'crosshair',
          }}
        />
      </div>
    </div>
  );
};
