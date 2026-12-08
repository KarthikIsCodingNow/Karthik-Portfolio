import {
  Award,
  Briefcase,
  Code2,
  Cpu,
  FileText,
  Globe,
  Layers,
  Mail,
  Sparkles,
  Terminal,
} from 'lucide-react';
import type { SlideIconId, SlideVisualElement } from '../shared/customization';

export function SlideIconGlyph({
  icon,
  size = 24,
  color,
}: {
  icon?: SlideIconId;
  size?: number;
  color?: string;
}) {
  if (!icon || icon === 'none') return null;
  const props = { size, strokeWidth: 1.8, color };
  switch (icon) {
    case 'layers':
      return <Layers {...props} />;
    case 'code':
      return <Code2 {...props} />;
    case 'cpu':
      return <Cpu {...props} />;
    case 'award':
      return <Award {...props} />;
    case 'file':
      return <FileText {...props} />;
    case 'terminal':
      return <Terminal {...props} />;
    case 'sparkles':
      return <Sparkles {...props} />;
    case 'globe':
      return <Globe {...props} />;
    case 'briefcase':
      return <Briefcase {...props} />;
    case 'mail':
      return <Mail {...props} />;
    default:
      return null;
  }
}

export function SlidePresetDecoration({
  element,
  accentColor,
  compact = false,
}: {
  element?: SlideVisualElement;
  accentColor?: string;
  compact?: boolean;
}) {
  const color = accentColor || 'var(--color-accent)';
  if (!element || element === 'none') return null;

  if (element === 'circle') {
    return (
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          right: compact ? 10 : 48,
          bottom: compact ? -10 : -40,
          width: compact ? 42 : 240,
          height: compact ? 42 : 240,
          borderRadius: 9999,
          background: color,
          opacity: 0.9,
          pointerEvents: 'none',
        }}
      />
    );
  }

  if (element === 'spheres') {
    const sizes = compact ? [14, 22, 10] : [64, 108, 44, 78];
    const positions = compact
      ? [
          { right: 12, top: 10 },
          { right: 32, bottom: 8 },
          { left: 14, bottom: 10 },
        ]
      : [
          { right: 68, top: 56 },
          { right: 148, bottom: 52 },
          { left: 74, bottom: 64 },
          { right: 260, top: 72 },
        ];
    return (
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
        {sizes.map((sz, idx) => (
          <span
            key={idx}
            style={{
              position: 'absolute',
              width: sz,
              height: sz,
              borderRadius: 9999,
              background: `radial-gradient(circle at 32% 30%, rgba(255,255,255,0.6), ${color} 68%, rgba(0,0,0,0.28))`,
              opacity: 0.72,
              ...positions[idx],
            }}
          />
        ))}
      </div>
    );
  }

  if (element === 'lines') {
    const count = compact ? 5 : 9;
    return (
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-evenly',
          opacity: 0.28,
        }}
      >
        {Array.from({ length: count }).map((_, idx) => (
          <span
            key={idx}
            style={{
              display: 'block',
              width: '100%',
              height: compact ? 1 : 1.5,
              background: color,
            }}
          />
        ))}
      </div>
    );
  }

  if (element === 'ring') {
    const s = compact ? 48 : 300;
    return (
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          right: compact ? 12 : 68,
          top: '50%',
          transform: 'translateY(-50%)',
          width: s,
          height: s,
          borderRadius: 9999,
          border: `${compact ? 2 : 10}px solid ${color}`,
          opacity: 0.78,
          pointerEvents: 'none',
        }}
      />
    );
  }

  if (element === 'pixel') {
    return (
      <svg
        width={compact ? 26 : 120}
        height={compact ? 28 : 132}
        viewBox="0 0 433 480"
        fill="none"
        aria-hidden="true"
        style={{
          position: 'absolute',
          right: compact ? 12 : 68,
          bottom: compact ? 8 : 54,
          opacity: 0.85,
          pointerEvents: 'none',
        }}
      >
        <path
          d="M350.547 466.035V470.009H154.727V466.035H350.547ZM374.68 418.086V446.033H370.547V418.086H374.68ZM134.719 418.086V446.033H130.586V418.086H134.719ZM398.82 370.137V398.084H394.688V370.137H398.82ZM110.676 394.004V398.079H106.543V394.004H110.676ZM86.5352 370.137V374.212H82.4023V370.137H86.5352ZM422.961 201.855V350.138H418.828V201.855H422.961ZM62.3945 322.188V350.135H58.2617V322.188H62.3945ZM38.2539 274.238V302.186H34.1211V274.238H38.2539ZM134.719 34.0625V277.63H130.664V273.958H130.676V229.883H130.664V34.0625H134.719ZM14.1328 225.547V254.236H10V225.547H14.1328ZM350.664 153.691V177.767H350.675V253.986H346.641V153.691H350.664ZM110.664 249.883V253.958H106.543V249.883H110.664ZM206.479 34.0625V229.886H202.871V34.0625H206.479ZM86.5352 225.801V229.876H82.4023V225.801H86.5352ZM278.491 153.704V229.87H274.863V153.704H278.491ZM62.4023 201.668V205.801H34.4551V201.668H62.4023ZM398.938 177.773V181.849H394.805V177.773H398.938ZM374.797 153.691V157.767H370.675V153.691H374.797ZM326.5 129.629V133.704H298.491V133.691H274.863V129.629H326.5ZM254.858 106.055V109.622H226.484V106.055H254.858ZM182.877 10V14.0547H154.727V10H182.877Z"
          fill={color}
          stroke={color}
          strokeWidth="20"
        />
      </svg>
    );
  }

  return null;
}
