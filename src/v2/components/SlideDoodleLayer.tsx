import { motion } from 'framer-motion';
import { useRef, useState } from 'react';
import type { SlideMetaConfig } from '../shared/customization';

const MONOCHROME_INK_URLS = new Set([
  '/doodles/logo-box.png',
  '/doodles/logo-animation.png',
  '/doodles/name-neat.png',
  '/doodles/name-bold.png',
  '/doodles/signature.png',
  '/doodles/name-signature.png',
]);

/**
 * Renders an uploaded or built-in PNG doodle at percentage coordinates, scale, rotation,
 * hue shift, opacity, and optional monochrome tint, with live move/scale/rotate handles
 * in the Admin Studio Preview.
 */
export function SlideDoodleLayer({
  slideId,
  meta,
  baseSizePx = 180,
  surfaceIsDark = false,
  editable = false,
  parentHovered = false,
  onMove,
  onTransform,
}: {
  slideId: string;
  meta?: SlideMetaConfig;
  baseSizePx?: number;
  surfaceIsDark?: boolean;
  editable?: boolean;
  parentHovered?: boolean;
  onMove?: (slideId: string, nextX: number, nextY: number) => void;
  onTransform?: (slideId: string, patch: Partial<SlideMetaConfig>) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [selfHovered, setSelfHovered] = useState(false);
  const dragRef = useRef<{
    mode: 'move' | 'rotate' | 'scale';
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origScale: number;
    origRot: number;
    startAngle: number;
    startDist: number;
    centerX: number;
    centerY: number;
    containerW: number;
    containerH: number;
  } | null>(null);

  const url = meta?.doodleUrl?.trim();
  if (!url || meta?.hideIcon) return null;

  const x = meta?.doodleX ?? (meta?.doodleAsIcon ? 12 : 80);
  const y = meta?.doodleY ?? (meta?.doodleAsIcon ? 14 : 76);
  const scale = meta?.doodleScale ?? 1;
  const rotation = meta?.doodleRotation ?? 0;
  const hueDeg = meta?.doodleHueDeg ?? 0;
  const opacity = meta?.doodleOpacity ?? 1;
  const useTint = (meta?.doodleUseTint ?? false) && Boolean(meta?.doodleColor);
  const tintColor = meta?.doodleColor || 'var(--color-ink)';
  const isMonoUrl = MONOCHROME_INK_URLS.has(url);

  const emitTransform = (patch: Partial<SlideMetaConfig>) => {
    if (onTransform) {
      onTransform(slideId, patch);
    } else if (onMove && patch.doodleX !== undefined && patch.doodleY !== undefined) {
      onMove(slideId, patch.doodleX, patch.doodleY);
    }
  };

  const filterParts: string[] = [];
  if (hueDeg !== 0) filterParts.push(`hue-rotate(${hueDeg}deg)`);
  if (!useTint && surfaceIsDark && isMonoUrl) {
    filterParts.push('invert(1) contrast(1.08)');
  }
  const imgFilter = filterParts.length > 0 ? filterParts.join(' ') : undefined;

  return (
    <div
      ref={containerRef}
      data-doodle-slide={slideId}
      onPointerDown={(e) => {
        if (!editable || (!onMove && !onTransform)) return;
        e.preventDefault();
        e.stopPropagation();
        const surface = e.currentTarget.parentElement;
        const sRect = surface?.getBoundingClientRect();
        const dRect = e.currentTarget.getBoundingClientRect();
        dragRef.current = {
          mode: 'move',
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          origX: x,
          origY: y,
          origScale: scale,
          origRot: rotation,
          startAngle: 0,
          startDist: 1,
          centerX: dRect.left + dRect.width * 0.5,
          centerY: dRect.top + dRect.height * 0.5,
          containerW: Math.max(80, sRect?.width ?? 1200),
          containerH: Math.max(60, sRect?.height ?? 720),
        };
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }}
      onPointerMove={(e) => {
        const st = dragRef.current;
        if (!st || st.pointerId !== e.pointerId) return;
        e.preventDefault();
        if (st.mode === 'move') {
          const dxPct = ((e.clientX - st.startX) / st.containerW) * 100;
          const dyPct = ((e.clientY - st.startY) / st.containerH) * 100;
          const nx = Math.max(-25, Math.min(125, Number((st.origX + dxPct).toFixed(1))));
          const ny = Math.max(-25, Math.min(125, Number((st.origY + dyPct).toFixed(1))));
          emitTransform({ doodleX: nx, doodleY: ny });
        } else if (st.mode === 'rotate') {
          const curAngle = Math.atan2(e.clientY - st.centerY, e.clientX - st.centerX);
          const deltaDeg = ((curAngle - st.startAngle) * 180) / Math.PI;
          let nextRot = Math.round(st.origRot + deltaDeg);
          while (nextRot > 180) nextRot -= 360;
          while (nextRot < -180) nextRot += 360;
          emitTransform({ doodleRotation: nextRot });
        } else if (st.mode === 'scale') {
          const curDist = Math.max(8, Math.hypot(e.clientX - st.centerX, e.clientY - st.centerY));
          const ratio = curDist / Math.max(8, st.startDist);
          const nextScale = Math.max(0.2, Math.min(4.0, Number((st.origScale * ratio).toFixed(2))));
          emitTransform({ doodleScale: nextScale });
        }
      }}
      onPointerUp={(e) => {
        if (dragRef.current?.pointerId === e.pointerId) {
          dragRef.current = null;
        }
      }}
      onPointerCancel={() => {
        dragRef.current = null;
      }}
      onMouseEnter={() => setSelfHovered(true)}
      onMouseLeave={() => setSelfHovered(false)}
      style={{
        position: 'absolute',
        left: `${x}%`,
        top: `${y}%`,
        width: `${baseSizePx}px`,
        transform: `translate(-50%, -50%) scale(${scale}) rotate(${rotation}deg)`,
        transformOrigin: 'center center',
        opacity,
        zIndex: editable ? 25 : 6,
        pointerEvents: editable ? 'auto' : 'none',
        cursor: editable ? 'grab' : 'default',
        outline: editable ? '1.5px dashed rgba(37, 99, 235, 0.78)' : 'none',
        borderRadius: editable ? 8 : 0,
        padding: editable ? 2 : 0,
      }}
      title={editable ? 'Drag to move, top handle to rotate, corner handle to scale' : undefined}
    >
      {editable && onTransform && (
        <>
          <button
            type="button"
            aria-label="Rotate doodle"
            title="Drag to rotate"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const dRect = containerRef.current?.getBoundingClientRect();
              const cx = dRect ? dRect.left + dRect.width * 0.5 : e.clientX;
              const cy = dRect ? dRect.top + dRect.height * 0.5 : e.clientY;
              dragRef.current = {
                mode: 'rotate',
                pointerId: e.pointerId,
                startX: e.clientX,
                startY: e.clientY,
                origX: x,
                origY: y,
                origScale: scale,
                origRot: rotation,
                startAngle: Math.atan2(e.clientY - cy, e.clientX - cx),
                startDist: 1,
                centerX: cx,
                centerY: cy,
                containerW: 1200,
                containerH: 720,
              };
              try {
                containerRef.current?.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
            }}
            style={{
              position: 'absolute',
              top: -22,
              left: '50%',
              transform: 'translateX(-50%)',
              width: 16,
              height: 16,
              borderRadius: '50%',
              border: '2px solid #ffffff',
              background: '#2563eb',
              cursor: 'ew-resize',
              boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
            }}
          />
          <button
            type="button"
            aria-label="Scale doodle"
            title="Drag to resize"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const dRect = containerRef.current?.getBoundingClientRect();
              const cx = dRect ? dRect.left + dRect.width * 0.5 : e.clientX;
              const cy = dRect ? dRect.top + dRect.height * 0.5 : e.clientY;
              dragRef.current = {
                mode: 'scale',
                pointerId: e.pointerId,
                startX: e.clientX,
                startY: e.clientY,
                origX: x,
                origY: y,
                origScale: scale,
                origRot: rotation,
                startAngle: 0,
                startDist: Math.max(8, Math.hypot(e.clientX - cx, e.clientY - cy)),
                centerX: cx,
                centerY: cy,
                containerW: 1200,
                containerH: 720,
              };
              try {
                containerRef.current?.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
            }}
            style={{
              position: 'absolute',
              right: -9,
              bottom: -9,
              width: 16,
              height: 16,
              borderRadius: 4,
              border: '2px solid #ffffff',
              background: '#16a34a',
              cursor: 'nwse-resize',
              boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
            }}
          />
        </>
      )}
      <motion.div
        initial={false}
        animate={
          !editable && (selfHovered || parentHovered)
            ? { scale: 1.075, y: -12 }
            : { scale: 1, y: 0 }
        }
        transition={{ type: 'spring', stiffness: 360, damping: 24 }}
        style={{ width: '100%' }}
      >
        {useTint ? (
          <div style={{ position: 'relative', width: '100%' }}>
            <img
              src={url}
              alt=""
              draggable={false}
              style={{ width: '100%', height: 'auto', display: 'block', opacity: 0, pointerEvents: 'none' }}
            />
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                backgroundColor: tintColor,
                WebkitMaskImage: `url(${url})`,
                maskImage: `url(${url})`,
                WebkitMaskSize: 'contain',
                maskSize: 'contain',
                WebkitMaskRepeat: 'no-repeat',
                maskRepeat: 'no-repeat',
                WebkitMaskPosition: 'center',
                maskPosition: 'center',
              }}
            />
          </div>
        ) : (
          <img
            src={url}
            alt=""
            draggable={false}
            style={{
              width: '100%',
              height: 'auto',
              display: 'block',
              pointerEvents: 'none',
              objectFit: 'contain',
              filter: imgFilter,
            }}
          />
        )}
      </motion.div>
    </div>
  );
}
