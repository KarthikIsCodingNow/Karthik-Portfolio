import React from 'react';
import { ArrowDown } from 'lucide-react';

interface RotatingScrollIndicatorProps {
  ringText: string;
}

export const RotatingScrollIndicator: React.FC<RotatingScrollIndicatorProps> = ({
  ringText,
}) => {
  const cleanPhrase = `${ringText.replace(/[•·\s]+$/g, '').trim()} •`;
  const repeated = `${cleanPhrase}   `.repeat(3).trim();

  return (
    <span className="vm-scroll-indicator" aria-hidden="true">
      <svg
        className="vm-scroll-ring"
        viewBox="0 0 144 144"
        width="144"
        height="144"
      >
        <defs>
          <path
            id="scrollCirclePath"
            d="M 72, 72 m -54, 0 a 54,54 0 1,1 108,0 a 54,54 0 1,1 -108,0"
          />
        </defs>
        <text className="vm-scroll-ring-text">
          <textPath
            href="#scrollCirclePath"
            startOffset="0%"
            textLength="332"
            lengthAdjust="spacing"
          >
            {repeated}
          </textPath>
        </text>
      </svg>
      <ArrowDown size={22} className="vm-scroll-arrow" />
    </span>
  );
};
