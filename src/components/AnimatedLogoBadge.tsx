import { useState, type CSSProperties } from 'react';

interface AnimatedLogoBadgeProps {
  tubLogoUrl?: string;
  tubLogoText?: string;
  useDoodleLogo?: boolean;
  darkSurface?: boolean;
  alwaysAnimate?: boolean;
  animatedUrl?: string;
  sizePx?: number;
  className?: string;
  style?: CSSProperties;
}

/**
 * Displays the static crisp GK hand-drawn monogram at rest and plays
 * the smooth 90-frame GK -> stick-figure APNG animation on hover (or always when requested).
 */
export function AnimatedLogoBadge({
  tubLogoUrl = '',
  tubLogoText = 'GK.',
  useDoodleLogo = true,
  darkSurface = false,
  alwaysAnimate = false,
  animatedUrl = '/doodles/logo-animation.png',
  sizePx = 54,
  className = '',
  style,
}: AnimatedLogoBadgeProps) {
  const [hovered, setHovered] = useState(false);
  const playing = alwaysAnimate || hovered;

  if (!useDoodleLogo && tubLogoUrl?.trim()) {
    return (
      <span
        className={className}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: sizePx,
          height: sizePx,
          transition: 'transform 180ms ease',
          transform: hovered ? 'scale(1.08)' : 'scale(1)',
          ...style,
        }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
      >
        <img
          src={playing ? animatedUrl : tubLogoUrl}
          alt={tubLogoText || 'GK.'}
          draggable={false}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            filter: playing && darkSurface ? 'invert(1) contrast(1.08)' : undefined,
          }}
        />
      </span>
    );
  }

  return (
    <span
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: sizePx,
        height: sizePx,
        transition: 'transform 180ms ease',
        transform: hovered ? 'scale(1.08)' : 'scale(1)',
        ...style,
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
    >
      <img
        src={playing ? animatedUrl : '/doodles/logo-static.png'}
        alt={tubLogoText || 'GK.'}
        draggable={false}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          filter: darkSurface
            ? 'invert(1) contrast(1.08) drop-shadow(0 2px 6px rgba(0,0,0,0.45))'
            : 'drop-shadow(0 2px 6px rgba(255,255,255,0.65))',
        }}
      />
    </span>
  );
}
