/**
 * Pre-bakes an uploaded skill logo into a 2-row sprite sheet PNG:
 * - Row 0 (9 frames, y = 0..128): 3D spherical-projected yaw angles (-64°..+64°)
 *   so logos curve realistically around 3D spheres and disappear cleanly over the limb.
 * - Row 1 (frame 0, y = 128..256): Clean trimmed 2D logo for flat 2D rotation mode.
 *
 * Pre-rendering happens once in Admin when logos are uploaded/baked, avoiding
 * per-pixel spherical projection math on visitor page loads.
 */

export const SPHERE_BAKE_FRAME_SIZE = 128;
export const SPHERE_BAKE_YAW_FRAMES = 9;
export const SPHERE_BAKE_MAX_YAW_RAD = (64 * Math.PI) / 180;

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Unable to load logo image for baking'));
    img.src = src;
  });
}

function getTrimmedLogoCanvas(img: HTMLImageElement, targetSize = 192): HTMLCanvasElement {
  const srcW = img.naturalWidth || img.width || targetSize;
  const srcH = img.naturalHeight || img.height || targetSize;
  const rawCanvas = document.createElement('canvas');
  rawCanvas.width = srcW;
  rawCanvas.height = srcH;
  const rawCtx = rawCanvas.getContext('2d');
  if (!rawCtx) return rawCanvas;
  rawCtx.drawImage(img, 0, 0, srcW, srcH);

  const data = rawCtx.getImageData(0, 0, srcW, srcH).data;
  let minX = srcW;
  let minY = srcH;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < srcH; y++) {
    for (let x = 0; x < srcW; x++) {
      const a = data[(y * srcW + x) * 4 + 3];
      if (a > 14) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const out = document.createElement('canvas');
  out.width = targetSize;
  out.height = targetSize;
  const outCtx = out.getContext('2d');
  if (!outCtx || maxX < minX || maxY < minY) {
    outCtx?.drawImage(img, 0, 0, targetSize, targetSize);
    return out;
  }

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const pad = targetSize * 0.14;
  const avail = targetSize - pad * 2;
  const scale = Math.min(avail / cropW, avail / cropH);
  const dw = cropW * scale;
  const dh = cropH * scale;
  outCtx.drawImage(
    rawCanvas,
    minX,
    minY,
    cropW,
    cropH,
    (targetSize - dw) / 2,
    (targetSize - dh) / 2,
    dw,
    dh
  );
  return out;
}

function renderSphericalFrame(
  logoCanvas: HTMLCanvasElement,
  yawRad: number,
  frameSize: number
): ImageData {
  const srcSize = logoCanvas.width;
  const srcCtx = logoCanvas.getContext('2d')!;
  const srcData = srcCtx.getImageData(0, 0, srcSize, srcSize).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = frameSize;
  outCanvas.height = frameSize;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(frameSize, frameSize);
  const dst = outImg.data;

  const half = frameSize / 2;
  const R = half * 0.94;
  const cosYaw = Math.cos(yawRad);
  const sinYaw = Math.sin(yawRad);
  // Angular coverage of the logo on the sphere surface (~±52°)
  const logoSpan = 0.92;

  for (let py = 0; py < frameSize; py++) {
    const ny = (py + 0.5 - half) / R;
    const nySq = ny * ny;
    if (nySq >= 1) continue;
    for (let px = 0; px < frameSize; px++) {
      const nx = (px + 0.5 - half) / R;
      const rSq = nx * nx + nySq;
      if (rSq >= 1) continue;

      const nz = Math.sqrt(1 - rSq);
      // Rotate point from view space into sphere-local space by -yaw around Y
      const lx = nx * cosYaw - nz * sinYaw;
      const ly = ny;
      const lz = nx * sinYaw + nz * cosYaw;
      if (lz <= 0.02) continue;

      // Spherical latitude/longitude projection onto logo plane
      const lat = Math.asin(Math.max(-1, Math.min(1, ly)));
      const cosLat = Math.max(0.08, Math.cos(lat));
      const lon = Math.atan2(lx, lz);
      const uNorm = lon / logoSpan;
      const vNorm = lat / (logoSpan * 0.92);
      if (Math.abs(uNorm) > 1 || Math.abs(vNorm) > 1) continue;

      const su = (uNorm * 0.5 + 0.5) * (srcSize - 1);
      const sv = (vNorm * 0.5 + 0.5) * (srcSize - 1);
      const x0 = Math.floor(su);
      const y0 = Math.floor(sv);
      const x1 = Math.min(srcSize - 1, x0 + 1);
      const y1 = Math.min(srcSize - 1, y0 + 1);
      const tx = su - x0;
      const ty = sv - y0;

      const i00 = (y0 * srcSize + x0) * 4;
      const i10 = (y0 * srcSize + x1) * 4;
      const i01 = (y1 * srcSize + x0) * 4;
      const i11 = (y1 * srcSize + x1) * 4;

      const w00 = (1 - tx) * (1 - ty);
      const w10 = tx * (1 - ty);
      const w01 = (1 - tx) * ty;
      const w11 = tx * ty;

      const a = srcData[i00 + 3] * w00 + srcData[i10 + 3] * w10 + srcData[i01 + 3] * w01 + srcData[i11 + 3] * w11;
      if (a < 2) continue;

      // Soft limb fade near horizon + foreshortening via cosLat
      const limbFade = Math.min(1, Math.pow(nz, 0.35) * (0.85 + 0.15 * cosLat));
      const di = (py * frameSize + px) * 4;
      dst[di] = Math.round(srcData[i00] * w00 + srcData[i10] * w10 + srcData[i01] * w01 + srcData[i11] * w11);
      dst[di + 1] = Math.round(srcData[i00 + 1] * w00 + srcData[i10 + 1] * w10 + srcData[i01 + 1] * w01 + srcData[i11 + 1] * w11);
      dst[di + 2] = Math.round(srcData[i00 + 2] * w00 + srcData[i10 + 2] * w10 + srcData[i01 + 2] * w01 + srcData[i11 + 2] * w11);
      dst[di + 3] = Math.round(a * limbFade);
    }
  }

  return outImg;
}

export async function bakeSkillLogoSpriteSheet(
  source: File | string,
  baseName = 'skill-logo'
): Promise<File> {
  const objectUrl = typeof source === 'string' ? source : URL.createObjectURL(source);
  try {
    const img = await loadImageElement(objectUrl);
    const trimmed = getTrimmedLogoCanvas(img, 192);

    const sheet = document.createElement('canvas');
    sheet.width = SPHERE_BAKE_FRAME_SIZE * SPHERE_BAKE_YAW_FRAMES;
    sheet.height = SPHERE_BAKE_FRAME_SIZE * 2;
    const ctx = sheet.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');

    // Row 0: 9 pre-baked 3D spherically distorted yaw frames (-64° to +64°)
    for (let f = 0; f < SPHERE_BAKE_YAW_FRAMES; f++) {
      const t = (f / (SPHERE_BAKE_YAW_FRAMES - 1)) * 2 - 1;
      const yaw = t * SPHERE_BAKE_MAX_YAW_RAD;
      const frameImgData = renderSphericalFrame(trimmed, yaw, SPHERE_BAKE_FRAME_SIZE);
      ctx.putImageData(frameImgData, f * SPHERE_BAKE_FRAME_SIZE, 0);
    }

    // Row 1 Frame 0: Clean trimmed flat 2D logo
    ctx.drawImage(
      trimmed,
      0,
      0,
      trimmed.width,
      trimmed.height,
      SPHERE_BAKE_FRAME_SIZE * 0.08,
      SPHERE_BAKE_FRAME_SIZE + SPHERE_BAKE_FRAME_SIZE * 0.08,
      SPHERE_BAKE_FRAME_SIZE * 0.84,
      SPHERE_BAKE_FRAME_SIZE * 0.84
    );

    const blob = await new Promise<Blob>((resolve, reject) => {
      sheet.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Failed to encode baked logo sprite'))),
        'image/png'
      );
    });
    const cleanBase = baseName.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 40) || 'skill-logo';
    return new File([blob], `${cleanBase}-baked.png`, { type: 'image/png' });
  } finally {
    if (typeof source !== 'string') {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

export interface LoadedSphereLogo {
  img: HTMLImageElement;
  isBakedSheet: boolean;
}

/**
 * Draws a pre-baked (or fallback raw) logo directly onto a sphere:
 * - 2D mode: simple pasted logo rotating with spinAngle (no white circle).
 * - 3D mode: samples the pre-baked spherical yaw frame matching `yawRad`,
 *   rotates with `spinRad`, clips to sphere radius, and applies a 3D specular/limb sheen.
 */
export function drawLogoOnSphere(
  ctx: CanvasRenderingContext2D,
  entry: LoadedSphereLogo,
  sx: number,
  sy: number,
  sr: number,
  is3D: boolean,
  yawRad: number,
  spinRad: number
): void {
  const { img, isBakedSheet } = entry;
  if (!img.complete || img.naturalWidth <= 0 || sr < 8) return;

  if (!is3D) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, sy, sr * 0.96, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(sx, sy);
    ctx.rotate(spinRad);
    const sz = sr * 1.62;
    if (isBakedSheet) {
      ctx.drawImage(
        img,
        0,
        SPHERE_BAKE_FRAME_SIZE,
        SPHERE_BAKE_FRAME_SIZE,
        SPHERE_BAKE_FRAME_SIZE,
        -sz / 2,
        -sz / 2,
        sz,
        sz
      );
    } else {
      ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
    }
    ctx.restore();
    return;
  }

  // 3D mode: only show logo while on the front-facing hemisphere
  const wrappedYaw = Math.atan2(Math.sin(yawRad), Math.cos(yawRad));
  if (Math.abs(wrappedYaw) >= SPHERE_BAKE_MAX_YAW_RAD + 0.16) {
    return;
  }

  const clampedYaw = Math.max(
    -SPHERE_BAKE_MAX_YAW_RAD,
    Math.min(SPHERE_BAKE_MAX_YAW_RAD, wrappedYaw)
  );
  const edgeFade = Math.max(
    0,
    Math.min(1, 1 - (Math.abs(wrappedYaw) - SPHERE_BAKE_MAX_YAW_RAD * 0.72) / (SPHERE_BAKE_MAX_YAW_RAD * 0.45))
  );

  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, sr * 0.98, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha *= edgeFade;

  ctx.translate(sx, sy);
  ctx.rotate(spinRad * 0.45);
  const drawSize = sr * 2.02;

  if (isBakedSheet) {
    const norm = (clampedYaw / SPHERE_BAKE_MAX_YAW_RAD + 1) * 0.5;
    const frameIdx = Math.max(
      0,
      Math.min(SPHERE_BAKE_YAW_FRAMES - 1, Math.round(norm * (SPHERE_BAKE_YAW_FRAMES - 1)))
    );
    ctx.drawImage(
      img,
      frameIdx * SPHERE_BAKE_FRAME_SIZE,
      0,
      SPHERE_BAKE_FRAME_SIZE,
      SPHERE_BAKE_FRAME_SIZE,
      -drawSize / 2,
      -drawSize / 2,
      drawSize,
      drawSize
    );
  } else {
    // Fallback for unbaked raw PNGs: foreshorten horizontally by cos(yaw) without white circle
    const cosY = Math.max(0.18, Math.cos(clampedYaw));
    ctx.translate(Math.sin(clampedYaw) * sr * 0.38, 0);
    ctx.scale(cosY, 1);
    const sz = sr * 1.42;
    ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
  }
  ctx.restore();

  // Overprint subtle 3D spherical specular sheen & limb darkening so the logo blends into the sphere
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, sr, 0, Math.PI * 2);
  ctx.clip();
  const sheen = ctx.createRadialGradient(
    sx - sr * 0.34,
    sy - sr * 0.38,
    sr * 0.05,
    sx,
    sy,
    sr
  );
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.26)');
  sheen.addColorStop(0.38, 'rgba(255, 255, 255, 0.0)');
  sheen.addColorStop(0.78, 'rgba(0, 0, 0, 0.08)');
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.26)');
  ctx.fillStyle = sheen;
  ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
  ctx.restore();
}

