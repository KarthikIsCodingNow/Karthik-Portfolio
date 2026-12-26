import React, { useEffect, useRef, useState } from 'react';

const RAMP = ' .:-+*=%@#&';

function sdSegment2D(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  r: number
): number {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay) / (bax * bax + bay * bay)));
  return Math.hypot(pax - bax * h, pay - bay * h) - r;
}

function sdMotifK(x: number, y: number, z: number): number {
  const py = -y;
  const dStem = sdSegment2D(x, py, -0.46, -0.68, -0.46, 0.68, 0.175);
  const dUpper = sdSegment2D(x, py, -0.34, 0.04, 0.5, -0.68, 0.16);
  const dLower = sdSegment2D(x, py, -0.22, -0.06, 0.54, 0.68, 0.165);
  const d2D = Math.min(dStem, dUpper, dLower);

  const halfDepth = 0.24;
  const bevel = 0.055;
  const wx = Math.max(d2D, 0);
  const wz = Math.max(Math.abs(z) - halfDepth, 0);
  return Math.min(Math.max(d2D, Math.abs(z) - halfDepth), 0) + Math.hypot(wx, wz) - bevel;
}

function calcNormal(x: number, y: number, z: number): [number, number, number] {
  const e = 0.008;
  const nx = sdMotifK(x + e, y, z) - sdMotifK(x - e, y, z);
  const ny = sdMotifK(x, y + e, z) - sdMotifK(x, y - e, z);
  const nz = sdMotifK(x, y, z + e) - sdMotifK(x, y, z - e);
  const len = Math.hypot(nx, ny, nz) || 1;
  return [nx / len, ny / len, nz / len];
}

export const HeroAsciiMotif: React.FC = () => {
  const preRef = useRef<HTMLPreElement | null>(null);
  const targetRotRef = useRef({ rx: 0.08, ry: -0.14 });
  const currentRotRef = useRef({ rx: 0.08, ry: -0.14 });
  const lastInteractRef = useRef(0);
  const [coords, setCoords] = useState({ rx: 0.08, ry: -0.14 });

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      const next = { rx: -ny * 0.5, ry: nx * 0.65 };
      targetRotRef.current = next;
      lastInteractRef.current = performance.now();
      setCoords(next);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  useEffect(() => {
    let rafId = 0;
    let lastDraw = 0;

    const renderAscii = (now: number) => {
      rafId = window.requestAnimationFrame(renderAscii);
      if (now - lastDraw < 33) return;
      lastDraw = now;

      const el = preRef.current;
      if (!el) return;

      const w = window.innerWidth;
      const cols = w < 600 ? 54 : w < 1024 ? 82 : 108;
      const rows = w < 600 ? 24 : w < 1024 ? 32 : 38;

      if (now - lastInteractRef.current > 1800) {
        targetRotRef.current = {
          rx: Math.sin(now * 0.0009) * 0.22,
          ry: Math.cos(now * 0.0007) * 0.34,
        };
      }

      const cur = currentRotRef.current;
      const tgt = targetRotRef.current;
      cur.rx += (tgt.rx - cur.rx) * 0.14;
      cur.ry += (tgt.ry - cur.ry) * 0.14;

      const cosX = Math.cos(cur.rx);
      const sinX = Math.sin(cur.rx);
      const cosY = Math.cos(cur.ry);
      const sinY = Math.sin(cur.ry);

      const lx = 0.45;
      const ly = 0.55;
      const lz = 0.7;

      const aspect = (cols / rows) * 0.54;
      let out = '';

      for (let r = 0; r < rows; r++) {
        const ny = ((r / (rows - 1)) * 2 - 1) * -1.06;
        for (let c = 0; c < cols; c++) {
          const nx = ((c / (cols - 1)) * 2 - 1) * aspect * 1.06;
          let t = 0;
          let hit = false;
          let hx = 0;
          let hy = 0;
          let hz = 0;

          for (let step = 0; step < 14; step++) {
            const wz = 2.0 - t;
            const y1 = ny * cosX - wz * sinX;
            const z1 = ny * sinX + wz * cosX;
            const x2 = nx * cosY + z1 * sinY;
            const z2 = -nx * sinY + z1 * cosY;

            const d = sdMotifK(x2, y1, z2);
            if (d < 0.014) {
              hit = true;
              hx = x2;
              hy = y1;
              hz = z2;
              break;
            }
            t += d;
            if (t > 3.8) break;
          }

          if (!hit) {
            out += (r + c) % 2 === 0 ? '.' : ' ';
          } else {
            const [nmx, nmy, nmz] = calcNormal(hx, hy, hz);
            const diff = Math.max(0, nmx * lx + nmy * ly + nmz * lz);
            const shade = Math.min(1, 0.25 + diff * 0.85);
            const idx = Math.min(RAMP.length - 1, Math.max(2, Math.round(shade * (RAMP.length - 1))));
            out += RAMP[idx];
          }
        }
        if (r < rows - 1) out += '\n';
      }

      el.textContent = out;
    };

    rafId = window.requestAnimationFrame(renderAscii);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const fmt = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(2)}`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
      <pre
        ref={preRef}
        aria-label="Interactive mouse-tracking 3D ASCII monogram"
        style={{
          margin: 0,
          padding: '8px',
          fontSize: 'clamp(8px, 1vw, 12px)',
          lineHeight: 1.02,
          letterSpacing: '-0.03em',
          color: 'var(--a-ink)',
          userSelect: 'none',
          textAlign: 'center',
        }}
      />
      <div style={{ fontSize: '10px', color: 'var(--a-muted)', letterSpacing: '0.06em' }}>
        +--[ MOTIF_TILT RX:{fmt(coords.rx)} RY:{fmt(coords.ry)} | ↑/↓ STEP SECTIONS ]--+
      </div>
    </div>
  );
};
