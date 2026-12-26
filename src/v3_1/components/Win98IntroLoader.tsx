import React, { useEffect, useState } from 'react';
import { Win98ComputerIcon, Win98HourglassIcon } from './Win98PixelIcons';

interface Win98IntroLoaderProps {
  ready: boolean;
  onComplete: () => void;
}

export const Win98IntroLoader: React.FC<Win98IntroLoaderProps> = ({ ready, onComplete }) => {
  const [stage, setStage] = useState<'boot' | 'split' | 'reveal' | 'done'>('boot');

  useEffect(() => {
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      if (ready) {
        setStage('done');
        onComplete();
      }
      return;
    }

    const tSplit = window.setTimeout(() => setStage((s) => (s === 'boot' ? 'split' : s)), 380);
    return () => window.clearTimeout(tSplit);
  }, [ready, onComplete]);

  useEffect(() => {
    if (!ready) return;
    const tReveal = window.setTimeout(() => setStage('reveal'), 950);
    const tDone = window.setTimeout(() => {
      setStage('done');
      onComplete();
    }, 1500);
    return () => {
      window.clearTimeout(tReveal);
      window.clearTimeout(tDone);
    };
  }, [ready, onComplete]);

  if (stage === 'done') return null;

  const isSplit = stage === 'split' || stage === 'reveal';

  return (
    <div
      className={`v3-intro-overlay ${stage === 'reveal' ? 'is-done' : ''}`}
      onClick={() => {
        setStage('done');
        onComplete();
      }}
      role="status"
      aria-live="polite"
      title="Click to skip intro"
    >
      {/* Win98 Pixel Hourglass badge */}
      <div
        className="v3-win98-box"
        style={{
          padding: '8px 14px',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '10px',
          marginBottom: '26px',
        }}
      >
        <Win98HourglassIcon size={28} />
        <span className="v3-mono" style={{ fontSize: '11px', fontWeight: 700, color: '#000' }}>
          {ready ? 'BOOTING PORTFOLIO_V3.EXE ... OK' : 'LOADING ARCHIVE.SYS ...'}
        </span>
      </div>

      {/* Martin-Bourdon-inspired Split Wordmark Expansion */}
      <div className="v3-intro-wordmark">
        <span>KAR</span>
        <span
          className="v3-intro-slit"
          style={{
            width: isSplit ? 'clamp(74px, 12vw, 132px)' : '0px',
            margin: isSplit ? '0 12px' : '0px',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '0 12px',
              opacity: isSplit ? 1 : 0,
              transition: 'opacity 260ms ease 180ms',
            }}
          >
            <Win98ComputerIcon size={28} />
            <span className="v3-mono" style={{ fontSize: '12px', fontWeight: 700 }}>
              V3
            </span>
          </span>
        </span>
        <span>THIK</span>
      </div>

      <p
        className="v3-mono"
        style={{
          marginTop: '18px',
          fontSize: '11px',
          letterSpacing: '0.14em',
          textTransform: 'uppercase',
          color: '#555555',
        }}
      >
        [ DIGITAL DIARY • ASCII ENGINE • WIN98 CHROME ] — CLICK ANYWHERE TO ENTER
      </p>
    </div>
  );
};
