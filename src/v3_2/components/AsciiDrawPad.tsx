import React, { useMemo, useRef, useState } from 'react';

const COLS = 60;
const ROWS = 18;

// Connect-the-dots "KG" coordinates inside 60x18 character grid
const GUIDE_DOTS: Array<{ c: number; r: number; label: string }> = [
  { c: 12, r: 3, label: '1' },
  { c: 12, r: 6, label: '2' },
  { c: 12, r: 9, label: '3' },
  { c: 12, r: 12, label: '4' },
  { c: 12, r: 15, label: '5' },
  { c: 24, r: 3, label: '6' },
  { c: 18, r: 6, label: '7' },
  { c: 14, r: 9, label: '8' },
  { c: 19, r: 12, label: '9' },
  { c: 25, r: 15, label: 'A' },
  { c: 42, r: 3, label: 'B' },
  { c: 34, r: 6, label: 'C' },
  { c: 34, r: 12, label: 'D' },
  { c: 42, r: 15, label: 'E' },
  { c: 48, r: 12, label: 'F' },
  { c: 48, r: 9, label: 'G' },
  { c: 42, r: 9, label: 'H' },
];

const BRUSHES = ['#', '@', '*', '+', '~', '♥'];

function createEmptyGrid(): string[][] {
  return Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => ' '));
}

export const AsciiDrawPad: React.FC = () => {
  const [grid, setGrid] = useState<string[][]>(() => createEmptyGrid());
  const [brush, setBrush] = useState('#');
  const [copied, setCopied] = useState(false);
  const preRef = useRef<HTMLPreElement | null>(null);
  const drawingRef = useRef(false);

  const guideMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const d of GUIDE_DOTS) {
      map.set(`${d.r}:${d.c}`, d.label);
    }
    return map;
  }, []);

  const paintCellAtPointer = (clientX: number, clientY: number) => {
    const el = preRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const c = Math.max(0, Math.min(COLS - 1, Math.floor(((clientX - rect.left) / rect.width) * COLS)));
    const r = Math.max(0, Math.min(ROWS - 1, Math.floor(((clientY - rect.top) / rect.height) * ROWS)));
    setGrid((prev) => {
      if (prev[r]?.[c] === brush) return prev;
      const next = prev.map((row) => row.slice());
      next[r]![c] = brush;
      return next;
    });
  };

  const renderedText = useMemo(() => {
    const top = `+${'-'.repeat(COLS)}+`;
    const body = grid.map((row, r) => {
      const line = row
        .map((ch, c) => {
          if (ch !== ' ') return ch;
          return guideMap.get(`${r}:${c}`) ?? (r % 3 === 0 && c % 4 === 0 ? '.' : ' ');
        })
        .join('');
      return `|${line}|`;
    });
    return [top, ...body, top].join('\n');
  }, [grid, guideMap]);

  const clearGrid = () => setGrid(createEmptyGrid());

  const copyAscii = () => {
    navigator.clipboard?.writeText(renderedText).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="ascii-box" style={{ width: '100%', maxWidth: '680px' }}>
      <div className="ascii-box-title">
        <span>+--[ ASCII_DRAW_PAD.TXT // 60x18 MATRIX ]--+</span>
        <div style={{ display: 'flex', gap: '6px' }}>
          <button type="button" className="ascii-btn" onClick={copyAscii}>
            {copied ? '[ COPIED ✓ ]' : '[ COPY_ASCII ]'}
          </button>
          <button type="button" className="ascii-btn" onClick={clearGrid}>
            [ CLEAR ]
          </button>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          marginBottom: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '11px', fontWeight: 700 }}>BRUSH:</span>
          {BRUSHES.map((ch) => (
            <button
              key={ch}
              type="button"
              className={`ascii-btn ${brush === ch ? 'is-active' : ''}`}
              onClick={() => setBrush(ch)}
            >
              [ {ch} ]
            </button>
          ))}
        </div>
        <span style={{ fontSize: '10px', color: 'var(--a-muted)' }}>
          DRAG TO PAINT CHARS • DBL-CLICK TO CLEAR
        </span>
      </div>

      <pre
        ref={preRef}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drawingRef.current = true;
          paintCellAtPointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (!drawingRef.current) return;
          paintCellAtPointer(e.clientX, e.clientY);
        }}
        onPointerUp={() => {
          drawingRef.current = false;
        }}
        onPointerCancel={() => {
          drawingRef.current = false;
        }}
        onDoubleClick={clearGrid}
        style={{
          margin: 0,
          padding: '8px',
          background: 'var(--a-bg)',
          border: '1px solid var(--a-ink)',
          fontSize: 'clamp(7px, 1.15vw, 11.5px)',
          lineHeight: 1.18,
          overflowX: 'auto',
          touchAction: 'none',
          userSelect: 'none',
          cursor: 'crosshair',
        }}
      >
        {renderedText}
      </pre>
    </div>
  );
};
