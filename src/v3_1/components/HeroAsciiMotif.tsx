import React, { useEffect, useRef } from 'react';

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

// 3D beveled "K" monogram signed distance field
function sdMotifK(x: number, y: number, z: number): number {
  // Flip y for screen-friendly upright K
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

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      // Bierman-style mouse tracking tilt with smooth bounds
      targetRotRef.current = {
        rx: -ny * 0.48,
        ry: nx * 0.62,
      };
      lastInteractRef.current = performance.now();
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  useEffect(() => {
    let rafId = 0;
    let lastDraw = 0;

    const renderAscii = (now: number) => {
      rafId = window.requestAnimationFrame(renderAscii);
      if (now - lastDraw < 33) return; // ~30fps crisp ASCII update
      lastDraw = now;

      const el = preRef.current;
      if (!el) return;

      const w = window.innerWidth;
      const cols = w < 600 ? 58 : w < 1024 ? 82 : 108;
      const rows = w < 600 ? 28 : w < 1024 ? 36 : 42;

      // Gentle ambient breath when cursor hasn't moved recently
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

      // Light vector (upper right front)
      const lx = 0.45;
      const ly = 0.55;
      const lz = 0.7;

      const aspect = (cols / rows) * 0.54; // compensate monospace character height/width ratio
      let out = '';

      for (let r = 0; r < rows; r++) {
        const ny = ((r / (rows - 1)) * 2 - 1) * -1.06;
        for (let c = 0; c < cols; c++) {
          const nx = ((c / (cols - 1)) * 2 - 1) * aspect * 1.06;

          // Ray origin in camera space, transformed into motif space
          let t = 0;
          let hit = false;
          let hx = 0;
          let hy = 0;
          let hz = 0;

          // Orthographic-like ray marching for crisp sculptural silhouette
          const ox = nx;
          const oy = ny;
          const oz = 2.0;

          for (let step = 0; step < 14; step++) {
            const wx = ox;
            const wy = oy;
            const wz = oz - t;

            // Rotate by rx around X, then ry around Y
            const y1 = wy * cosX - wz * sinX;
            const z1 = wy * sinX + wz * cosX;
            const x2 = wx * cosY + z1 * sinY;
            const z2 = -wx * sinY + z1 * cosY;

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
            // Subtle dot grid background echoing Bierman's ASCII canvas
            out += (r + c) % 2 === 0 ? '.' : ' ';
          } else {
            const [nmx, nmy, nmz] = calcNormal(hx, hy, hz);
            const diff = Math.max(0, nmx * lx + nmy * ly + nmz * lz);
            const shade = Math.min(1, 0.25 + diff * 0.85);
            const idx = Math.min(
              RAMP.length - 1,
              Math.max(2, Math.round(shade * (RAMP.length - 1)))
            );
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

  return (
    <pre
      ref={preRef}
      aria-label="Interactive mouse-tracking 3D ASCII monogram"
      className="v3-mono"
      style={{
        margin: 0,
        padding: '16px',
        fontSize: 'clamp(9px, 1.05vw, 13px)',
        lineHeight: 1.02,
        letterSpacing: '-0.04em',
        color: '#151515',
        userSelect: 'none',
        textAlign: 'center',
        zIndex: 2,
      }}
    />
  );
};
