import React from 'react';
import { ArrowDown } from 'lucide-react';

interface RotatingScrollIndicatorProps {
  ringText: string;
}

export const RotatingScrollIndicator: React.FC<RotatingScrollIndicatorProps> = ({
  ringText,
}) => {
  const repeated = `${ringText.trim()} `.repeat(4).trim();

  return (
    <a
      href="#marquee"
      className="vm-scroll-indicator"
      aria-label="Scroll down to selected work"
    >
      <svg
        className="vm-scroll-ring"
        viewBox="0 0 144 144"
        width="144"
        height="144"
        aria-hidden="true"
      >
        <defs>
          <path
            id="scrollCirclePath"
            d="M 72, 72 m -54, 0 a 54,54 0 1,1 108,0 a 54,54 0 1,1 -108,0"
          />
        </defs>
        <text className="vm-scroll-ring-text">
          <textPath href="#scrollCirclePath" startOffset="0%">
            {repeated}
          </textPath>
        </text>
      </svg>
      <ArrowDown size={22} className="vm-scroll-arrow" aria-hidden="true" />
    </a>
  );
};
