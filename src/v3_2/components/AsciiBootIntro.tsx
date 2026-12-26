import React, { useEffect, useState } from 'react';

const HOURGLASS_FRAMES = [
  `+-------+\n|\\#####/|\n| \\###/ |\n|  \\#/  |\n|   *   |\n|  / \\  |\n| /   \\ |\n|/_____\\|`,
  `+-------+\n|\\ ### /|\n| \\###/ |\n|  \\#/  |\n|   *   |\n|  / \\  |\n| / . \\ |\n|/_____\\|`,
  `+-------+\n|\\  #  /|\n| \\###/ |\n|  \\#/  |\n|   *   |\n|  / \\  |\n| / # \\ |\n|/_____\\|`,
  `+-------+\n|\\     /|\n| \\ # / |\n|  \\#/  |\n|   *   |\n|  / \\  |\n| /###\\ |\n|/#####\\|`,
  `+-------+\n|\\     /|\n| \\   / |\n|  \\#/  |\n|   *   |\n|  /#\\  |\n| /###\\ |\n|/#####\\|`,
  `+-------+\n|\\     /|\n| \\   / |\n|  \\ /  |\n|   .   |\n|  /#\\  |\n| /###\\ |\n|/#####\\|`,
];

export const AsciiBootIntro: React.FC<{ ready: boolean; onComplete: () => void }> = ({
  ready,
  onComplete,
}) => {
  const [frame, setFrame] = useState(0);
  const [stage, setStage] = useState<'boot' | 'split' | 'reveal' | 'done'>('boot');

  useEffect(() => {
    const id = window.setInterval(() => {
      setFrame((f) => (f + 1) % HOURGLASS_FRAMES.length);
    }, 160);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      if (ready) {
        setStage('done');
        onComplete();
      }
      return;
    }
    const tSplit = window.setTimeout(() => setStage((s) => (s === 'boot' ? 'split' : s)), 300);
    return () => window.clearTimeout(tSplit);
  }, [ready, onComplete]);

  useEffect(() => {
    if (!ready) return;
    const tReveal = window.setTimeout(() => setStage('reveal'), 950);
    const tDone = window.setTimeout(() => {
      setStage('done');
      onComplete();
    }, 1400);
    return () => {
      window.clearTimeout(tReveal);
      window.clearTimeout(tDone);
    };
  }, [ready, onComplete]);

  if (stage === 'done') return null;
  const isSplit = stage === 'split' || stage === 'reveal';

  return (
    <div
      className={`ascii-boot ${stage === 'reveal' ? 'is-done' : ''}`}
      onClick={() => {
        setStage('done');
        onComplete();
      }}
      role="status"
      aria-live="polite"
    >
      <pre style={{ margin: '0 0 18px', fontSize: '12px', lineHeight: 1.15 }}>
        {HOURGLASS_FRAMES[frame]}
      </pre>

      <div
        style={{
          fontSize: 'clamp(16px, 3vw, 34px)',
          fontWeight: 700,
          letterSpacing: '-0.02em',
          whiteSpace: 'nowrap',
        }}
      >
        <span>[ KAR</span>
        <span
          style={{
            display: 'inline-block',
            overflow: 'hidden',
            verticalAlign: 'bottom',
            width: isSplit ? 'clamp(90px, 14vw, 175px)' : '0px',
            transition: 'width 520ms cubic-bezier(0.76, 0, 0.24, 1)',
            textAlign: 'center',
            color: 'var(--a-accent)',
          }}
        >
          ==V3.2==
        </span>
        <span>THIK ]</span>
      </div>

      <div style={{ marginTop: '14px', fontSize: '11px', color: 'var(--a-muted)' }}>
        {ready
          ? '+--[ ASCII_PORTFOLIO READY — CLICK TO ENTER ]--+'
          : '+--[ CONVERTING MEDIA TO ASCII MATRICES... ]--+'}
      </div>
    </div>
  );
};
