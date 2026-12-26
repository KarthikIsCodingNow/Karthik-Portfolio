import React, { useEffect, useState } from 'react';

const svgCursorUri = (svg: string, hx: number, hy: number) =>
  `url("data:image/svg+xml,${encodeURIComponent(svg.trim())}") ${hx} ${hy}, auto`;

export const PIXEL_CURSOR_STYLES: React.CSSProperties = {
  // Stepped Win98-style pixel arrow, hand, I-beam, and grabber cursors
  ['--v3-cursor-default' as string]: svgCursorUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="28" viewBox="0 0 11 14" shape-rendering="crispEdges">
      <path fill="#000" d="M0 0h1v11h1V9h1V8h2v2h1v2h1v2h2v-2H8v-2H7V8h3V7H9V6H8V5H7V4H6V3H5V2H4V1H3V0z"/>
      <path fill="#fff" d="M1 1v8h1V8h1V7h2v2h1v2h1v2h1v-2H7V9H6V7h3V6H8V5H7V4H6V3H5V2H4V1z"/>
    </svg>`,
    1,
    1
  ),
  ['--v3-cursor-pointer' as string]: svgCursorUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="28" viewBox="0 0 12 14" shape-rendering="crispEdges">
      <path fill="#000" d="M4 0h2v5h4v1h2v5h-1v2H3v-2H1V8h1V7h2V0z"/>
      <path fill="#fff" d="M5 1v6h1V6h2v1h1V6h1v5h-1v2H4v-2H2V8h2V1z"/>
    </svg>`,
    9,
    1
  ),
  ['--v3-cursor-text' as string]: svgCursorUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="26" viewBox="0 0 8 13" shape-rendering="crispEdges">
      <path fill="#000" d="M1 0h6v2H5v9h2v2H1v-2h2V2H1z"/>
      <path fill="#fff" d="M2 1h4v1H4v9h2v1H2v-1h2V2H2z"/>
    </svg>`,
    8,
    13
  ),
};

export const Win98HourglassIcon: React.FC<{ size?: number; animate?: boolean }> = ({
  size = 32,
  animate = true,
}) => {
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    if (!animate) return;
    const id = window.setInterval(() => {
      setFrame((f) => (f + 1) % 8);
    }, 150);
    return () => window.clearInterval(id);
  }, [animate]);

  // 8-frame stepped sand fall cycle inside a crisp 16x16 Win98 pixel hourglass
  const topSandRows = Math.max(0, 4 - Math.floor(frame / 2));
  const bottomSandRows = Math.min(4, Math.floor((frame + 1) / 2));
  const dropY = 7 + (frame % 4);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {/* Frame top & bottom */}
      <rect x="2" y="1" width="12" height="2" fill="#000000" />
      <rect x="2" y="13" width="12" height="2" fill="#000000" />
      <rect x="3" y="2" width="10" height="1" fill="#c0c0c0" />
      <rect x="3" y="13" width="10" height="1" fill="#c0c0c0" />

      {/* Glass outline */}
      <path
        fill="#000000"
        d="M3 3h1v2h1v1h1v1h1v2H6v1H5v1H4v2H3V3zm9 0h1v10h-1v-2h-1v-1h-1V9H9V7h1V6h1V5h1V3z"
      />
      {/* Glass interior */}
      <path
        fill="#ffffff"
        d="M4 3h8v2h-1v1h-1v1H9v2h1v1h1v1h1v2H4v-2h1v-1h1V9h1V7H6V6H5V5H4V3z"
      />

      {/* Top sand */}
      {topSandRows >= 4 && <rect x="5" y="4" width="6" height="1" fill="#000080" />}
      {topSandRows >= 3 && <rect x="6" y="5" width="4" height="1" fill="#000080" />}
      {topSandRows >= 2 && <rect x="7" y="6" width="2" height="1" fill="#000080" />}

      {/* Falling grain */}
      {frame < 7 && <rect x="7" y={dropY} width="2" height="1" fill="#000080" />}

      {/* Bottom sand */}
      {bottomSandRows >= 1 && <rect x="7" y="12" width="2" height="1" fill="#000080" />}
      {bottomSandRows >= 2 && <rect x="6" y="12" width="4" height="1" fill="#000080" />}
      {bottomSandRows >= 3 && <rect x="5" y="12" width="6" height="1" fill="#000080" />}
      {bottomSandRows >= 4 && <rect x="6" y="11" width="4" height="1" fill="#000080" />}
    </svg>
  );
};

export const Win98FolderIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
    <path fill="#000000" d="M1 3h5l1 1h8v9H1V3z" />
    <path fill="#ffdf4d" d="M2 4h3l1 1h8v7H2V4z" />
    <rect x="2" y="6" width="12" height="1" fill="#c79e00" />
    <rect x="2" y="4" width="3" height="1" fill="#fff6a8" />
  </svg>
);

export const Win98ComputerIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
    <rect x="2" y="1" width="12" height="10" fill="#000000" />
    <rect x="3" y="2" width="10" height="8" fill="#c0c0c0" />
    <rect x="4" y="3" width="8" height="6" fill="#008080" />
    <rect x="5" y="4" width="3" height="1" fill="#ffffff" />
    <rect x="6" y="11" width="4" height="2" fill="#808080" />
    <rect x="3" y="13" width="10" height="2" fill="#000000" />
    <rect x="4" y="13" width="8" height="1" fill="#c0c0c0" />
  </svg>
);

export const Win98NotepadIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
    <rect x="2" y="1" width="11" height="14" fill="#000000" />
    <rect x="3" y="2" width="9" height="12" fill="#ffffff" />
    <rect x="3" y="2" width="9" height="2" fill="#000080" />
    <rect x="4" y="5" width="7" height="1" fill="#808080" />
    <rect x="4" y="7" width="6" height="1" fill="#808080" />
    <rect x="4" y="9" width="7" height="1" fill="#808080" />
    <rect x="4" y="11" width="4" height="1" fill="#808080" />
  </svg>
);

export const Win98SealIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
    <rect x="4" y="1" width="8" height="10" fill="#000000" />
    <rect x="5" y="2" width="6" height="8" fill="#efb3ca" />
    <rect x="6" y="4" width="4" height="4" fill="#000080" />
    <rect x="5" y="11" width="2" height="4" fill="#ff5500" />
    <rect x="9" y="11" width="2" height="4" fill="#ff5500" />
  </svg>
);

export const Win98PaintIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
    <rect x="2" y="2" width="12" height="12" fill="#000000" />
    <rect x="3" y="3" width="10" height="10" fill="#ffffff" />
    <rect x="4" y="4" width="4" height="4" fill="#efb3ca" />
    <rect x="8" y="4" width="4" height="4" fill="#fff380" />
    <rect x="4" y="8" width="4" height="4" fill="#0000ff" />
    <rect x="8" y="8" width="4" height="4" fill="#ff5500" />
  </svg>
);

export const Win98MailIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
    <rect x="1" y="3" width="14" height="10" fill="#000000" />
    <rect x="2" y="4" width="12" height="8" fill="#ffffff" />
    <path fill="#000000" d="M2 4h1v1h1v1h1v1h1v1h4V7h1V6h1V5h1V4h1v1h-1v1h-1v1h-1v1h-1v1H6V8H5V7H4V6H3V5H2V4z" />
  </svg>
);
