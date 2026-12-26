import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';

export interface IntroCutsceneProps {
  onComplete: () => void;
}

/**
 * Flashback-tinted comical slapstick intro cutscene:
 * Our 6ft V-taper silhouette slips down the 7 wooden hallway stairs (stairs.jpeg),
 * suffers a cartoonishly real double-vision concussion as hearts drop, blacks out,
 * and wakes up outdoors with amnesia.
 */
export const IntroCutscene: React.FC<IntroCutsceneProps> = ({ onComplete }) => {
  const [elapsed, setElapsed] = useState(0);
  const [caption, setCaption] = useState('Earlier that morning... somewhere indoors.');
  const [stepHit, setStepHit] = useState(0);
  const [hearts, setHearts] = useState(5);
  const [concussion, setConcussion] = useState(false);
  const [blackout, setBlackout] = useState(false);
  const firedStepsRef = useRef<Set<number>>(new Set());
  const concussionFiredRef = useRef(false);
  const doneRef = useRef(false);

  useEffect(() => {
    const start = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const t = (now - start) / 1000;
      setElapsed(t);

      if (t >= 0.9 && t < 1.15) {
        setCaption('Wait—did I push the last commit— WHOA!!');
      }

      if (t >= 1.15 && t <= 3.7) {
        const idx = Math.min(7, Math.floor(((t - 1.15) / 2.55) * 7) + 1);
        setStepHit(idx);
        if (!firedStepsRef.current.has(idx)) {
          firedStepsRef.current.add(idx);
          soundEngine.playStairFallThud(idx);
          if (idx === 1) setCaption('*BONK* *THUD* *OUCH—*');
          if (idx === 4) setCaption('*CLATTER* My... my React state—!');
          if (idx >= 2) {
            setHearts(Math.max(1, 6 - Math.ceil(idx * 0.65)));
          }
        }
      }

      if (t >= 3.75 && !concussionFiredRef.current) {
        concussionFiredRef.current = true;
        setConcussion(true);
        setHearts(1);
        setCaption('*eeeeeee...* Wait. Why are there two staircases...?');
        soundEngine.playConcussionRing();
      }

      if (t >= 5.9) {
        setBlackout(true);
        setCaption('Everything fades to static...');
      }

      if (t >= 7.25 && !doneRef.current) {
        doneRef.current = true;
        onComplete();
        return;
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);

    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Escape' || e.code === 'Enter') {
        e.preventDefault();
        soundEngine.unlock();
        soundEngine.playMenuClick();
        if (!doneRef.current) {
          doneRef.current = true;
          onComplete();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
    };
  }, [onComplete]);

  const fallProgress = Math.max(0, Math.min(1, (elapsed - 1.15) / 2.55));
  const walkProgress = Math.min(1, elapsed / 1.0);
  const posX = elapsed < 1.15 ? 115 + walkProgress * 55 : 170 + fallProgress * 370;
  const bounceY =
    elapsed >= 1.15 && elapsed <= 3.7 ? Math.abs(Math.sin(fallProgress * Math.PI * 7)) * -34 : 0;
  const posY = (elapsed < 1.15 ? 74 : 74 + fallProgress * 212) + bounceY;
  const rotDeg =
    elapsed < 1.0
      ? Math.sin(elapsed * 8) * 3
      : elapsed < 3.7
        ? -20 + fallProgress * 760
        : 92;

  const wobbleX = concussion ? Math.sin(elapsed * 11) * 8 : 0;
  const wobbleY = concussion ? Math.cos(elapsed * 9) * 6 : 0;
  const tiltDeg = concussion ? Math.sin(elapsed * 3.5) * 3.2 : 0;

  return (
    <div onClick={() => soundEngine.unlock()} className="rpg-cutscene-backdrop">
      <div
        className="rpg-cutscene-stage"
        style={{
          filter: concussion
            ? 'sepia(0.45) contrast(1.08) blur(1.2px)'
            : 'sepia(0.32) contrast(1.04)',
          transform: `translate(${wobbleX}px, ${wobbleY}px) rotate(${tiltDeg}deg) scale(${concussion ? 1.06 : 1})`,
        }}
      >
        <div className="rpg-cutscene-wall" />

        {concussion && (
          <div
            className="rpg-cutscene-ghost"
            style={{
              transform: `translate(${Math.sin(elapsed * 14) * 14}px, ${Math.cos(elapsed * 12) * 8}px)`,
            }}
          />
        )}

        <svg viewBox="0 0 720 420" className="rpg-cutscene-svg">
          <rect x="0" y="0" width="720" height="420" fill="#edd3ae" />
          <rect x="0" y="0" width="235" height="150" fill="#cfa77a" />
          <rect x="30" y="18" width="95" height="125" rx="6" fill="#734c2e" stroke="#2d1d12" strokeWidth="4" />
          <circle cx="110" cy="82" r="5" fill="#d9b25f" />
          <line x1="0" y1="220" x2="720" y2="220" stroke="#ba8e60" strokeWidth="6" />
          <rect x="0" y="340" width="720" height="80" fill="#b47e4f" />

          {Array.from({ length: 7 }).map((_, idx) => {
            const sx = 185 + idx * 54;
            const sy = 148 + idx * 28;
            const hit = stepHit === idx + 1;
            return (
              <g key={idx}>
                <rect
                  x={sx}
                  y={sy}
                  width="64"
                  height={420 - sy}
                  fill={hit ? '#a85f3b' : '#8c5a35'}
                  stroke="#2b1b0f"
                  strokeWidth="3.5"
                />
                <rect
                  x={sx - 3}
                  y={sy}
                  width="68"
                  height="11"
                  rx="2"
                  fill={hit ? '#d18254' : '#ab7244'}
                  stroke="#2b1b0f"
                  strokeWidth="3"
                />
                <text
                  x={sx + 30}
                  y={sy + 32}
                  textAnchor="middle"
                  fontSize="13"
                  fontWeight="800"
                  fill="#492a14"
                  opacity="0.7"
                >
                  {idx + 1}
                </text>
              </g>
            );
          })}

          <line
            x1="190"
            y1="108"
            x2="570"
            y2="306"
            stroke="#59361d"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <line
            x1="190"
            y1="108"
            x2="570"
            y2="306"
            stroke="#24150a"
            strokeWidth="3"
            strokeLinecap="round"
          />

          <g transform={`translate(${posX}, ${posY}) rotate(${rotDeg})`}>
            <circle cx="0" cy="-14" r="34" fill="#181c22" opacity="0.22" />
            <circle cx="-10" cy="-28" r="18" fill="#181c22" opacity="0.3" />
            <polygon
              points="-18,-34 18,-34 11,4 -11,4"
              fill="#191d24"
              stroke="#5c6b7a"
              strokeWidth="2.5"
            />
            <circle cx="0" cy="-48" r="13" fill="#191d24" stroke="#5c6b7a" strokeWidth="2.5" />
            <circle cx="-4" cy="-49" r="2.2" fill="#e6eef7" />
            <circle cx="5" cy="-49" r="2.2" fill="#e6eef7" />
            <line x1="-18" y1="-31" x2="-30" y2="-10" stroke="#191d24" strokeWidth="7" strokeLinecap="round" />
            <line x1="18" y1="-31" x2="31" y2="-14" stroke="#191d24" strokeWidth="7" strokeLinecap="round" />
            <line x1="-7" y1="4" x2="-12" y2="30" stroke="#191d24" strokeWidth="8" strokeLinecap="round" />
            <line x1="7" y1="4" x2="14" y2="28" stroke="#191d24" strokeWidth="8" strokeLinecap="round" />
          </g>

          {elapsed >= 1.15 && elapsed <= 4.3 && (
            <g transform={`translate(${posX - 8}, ${posY - 58})`}>
              <text
                x="0"
                y="0"
                textAnchor="middle"
                fontSize="24"
                fontWeight="900"
                fill="#ff4e3b"
                stroke="#2b1b0f"
                strokeWidth="1.2"
              >
                {concussion ? '★ ✦ ★' : 'POW!'}
              </text>
            </g>
          )}

          <rect x="18" y="16" width="176" height="30" rx="15" fill="#24201c" opacity="0.82" />
          <text x="106" y="36" textAnchor="middle" fontSize="13" fontWeight="700" fill="#f7e7c8">
            MEMORY FLASHBACK
          </text>
        </svg>

        <div className="rpg-cutscene-hearts">
          {Array.from({ length: 5 }).map((_, i) => (
            <span
              key={i}
              style={{
                fontSize: '20px',
                color: i < hearts ? '#e54d42' : '#cfc5b4',
                transform: i === hearts ? 'scale(1.25)' : 'scale(1)',
                transition: 'transform 0.2s ease',
              }}
            >
              ♥
            </span>
          ))}
          <span
            style={{
              marginLeft: '8px',
              fontSize: '12px',
              fontWeight: 800,
              letterSpacing: '0.05em',
              textTransform: 'uppercase',
              color: '#3b2c20',
            }}
          >
            {concussion ? 'Concussed!' : '7-Step Tumble'}
          </span>
        </div>

        <div className="rpg-cutscene-caption">{caption}</div>
      </div>

      <div className="rpg-cutscene-blackout" style={{ opacity: blackout ? 0.96 : 0 }} />

      <button
        type="button"
        onClick={() => {
          soundEngine.unlock();
          soundEngine.playMenuClick();
          if (!doneRef.current) {
            doneRef.current = true;
            onComplete();
          }
        }}
        className="rpg-skip-btn"
      >
        Skip Flashback (Space) →
      </button>
    </div>
  );
};
