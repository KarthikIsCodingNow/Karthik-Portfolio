import { useState, type CSSProperties } from 'react';

interface AnimatedLogoBadgeProps {
  tubLogoUrl?: string;
  tubLogoText?: string;
  useDoodleLogo?: boolean;
  darkSurface?: boolean;
  sizePx?: number;
  className?: string;
  style?: CSSProperties;
}

/**
 * Displays the static crisp GK hand-drawn monogram at rest and seamlessly plays
 * the 72-frame GK -> stick-figure APNG animation when hovered or focused.
 */
export function AnimatedLogoBadge({
  tubLogoUrl = '',
  tubLogoText = 'GK.',
  useDoodleLogo = true,
  darkSurface = false,
  sizePx = 54,
  className = '',
  style,
}: AnimatedLogoBadgeProps) {
  const [hovered, setHovered] = useState(false);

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
          src={hovered ? '/doodles/logo-animation.png' : tubLogoUrl}
          alt={tubLogoText || 'GK.'}
          draggable={false}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            filter: hovered && darkSurface ? 'invert(1) contrast(1.08)' : undefined,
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
        src={hovered ? '/doodles/logo-animation.png' : '/doodles/logo-static.png'}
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
