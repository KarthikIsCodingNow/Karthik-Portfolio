import * as THREE from 'three';
import { POCKET_ISLANDS } from './pocketWorldData.ts';

/**
 * Fixed World-Space Diorama Camera & Elevated Presentation Camera Controller:
 * - Normal gameplay frames all 6 islands (from Island 1's bottommost rocky tip/thrusters up to
 *   Island 6's top willow canopy) cleanly inside every viewport without orbit/zoom drift.
 * - On plate activation, transitions cleanly through:
 *   OVERVIEW -> PRESENTATION_TRANSITION -> PRESENTATION -> RETURN_TRANSITION -> OVERVIEW
 * - Never jumps FOV, never clips supports, never drifts player movement inputs while inspecting.
 */
export type CameraPresentationState =
  | 'OVERVIEW'
  | 'PRESENTATION_TRANSITION'
  | 'PRESENTATION'
  | 'RETURN_TRANSITION';

export const FIXED_CAMERA_TARGET = new THREE.Vector3(0.55, 2.45, -0.55);
const EYE_DIR = new THREE.Vector3(0.055, 0.425, 0.903).normalize();
const CAMERA_YAW = Math.atan2(EYE_DIR.x, EYE_DIR.z);

// World-space placement & tilt of the physical elevated Exhibition Banner above the 6 islands:
export const BANNER_WORLD_POS = new THREE.Vector3(0.6, 23.6, -10.0);
export const BANNER_TILT_X = 0.055;
export const BANNER_SCREEN_SIZE = { width: 13.38, height: 7.38 };

const _bannerQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(BANNER_TILT_X, 0, 0));
const _bannerScreenNormal = new THREE.Vector3(0, 0, 1).applyQuaternion(_bannerQuat).normalize();
const _bannerCornerVec = new THREE.Vector3();

/**
 * Projects the 4 inner TV-bezel corners of the world-space Exhibition Banner onto screen viewport pixels,
 * so the interactive V2 Portfolio UI acts seamlessly AS the built-in TV screen display (zero popup inside frame!).
 */
export function projectBannerScreenRect(
  camera: THREE.PerspectiveCamera,
  viewportWidth: number,
  viewportHeight: number
): { left: number; top: number; width: number; height: number } {
  camera.updateMatrixWorld();
  const hw = BANNER_SCREEN_SIZE.width * 0.497;
  const hh = BANNER_SCREEN_SIZE.height * 0.496;

  const projectCorner = (lx: number, ly: number) => {
    _bannerCornerVec.set(lx, ly, 0.04).applyQuaternion(_bannerQuat).add(BANNER_WORLD_POS);
    _bannerCornerVec.project(camera);
    return {
      x: (_bannerCornerVec.x * 0.5 + 0.5) * viewportWidth,
      y: (-_bannerCornerVec.y * 0.5 + 0.5) * viewportHeight,
    };
  };

  const lt = projectCorner(-hw, hh);
  const rt = projectCorner(hw, hh);
  const lb = projectCorner(-hw, -hh);
  const rb = projectCorner(hw, -hh);

  const insetPx = 1;
  const rawLeft = Math.max(lt.x, lb.x) + insetPx;
  const rawRight = Math.min(rt.x, rb.x) - insetPx;
  const rawTop = Math.max(lt.y, rt.y) + insetPx;
  const rawBot = Math.min(lb.y, rb.y) - insetPx;

  const safePad = 6;
  const left = Math.max(safePad, Math.min(viewportWidth - safePad - 240, rawLeft));
  const top = Math.max(safePad, Math.min(viewportHeight - safePad - 170, rawTop));
  const right = Math.min(viewportWidth - safePad, Math.max(left + 240, rawRight));
  const bottom = Math.min(viewportHeight - safePad, Math.max(top + 170, rawBot));

  return {
    left: Math.round(left),
    top: Math.round(top),
    width: Math.round(right - left),
    height: Math.round(bottom - top),
  };
}

const _worldCornerPoints: THREE.Vector3[] = (() => {
  const pts: THREE.Vector3[] = [];
  for (const isl of POCKET_ISLANDS) {
    const padX = isl.rx * 1.12;
    const padZ = isl.rz * 1.12;
    const botY = isl.y - isl.thickness - 0.55; // full underside bedrock point + thruster margin
    const topY = isl.y + (isl.id === 'island_06_resume' || isl.id === 'island_01_profile' ? 2.65 : 2.15); // tall canopies
    pts.push(
      new THREE.Vector3(isl.cx - padX, isl.y, isl.cz),
      new THREE.Vector3(isl.cx + padX, isl.y, isl.cz),
      new THREE.Vector3(isl.cx, isl.y, isl.cz - padZ),
      new THREE.Vector3(isl.cx, isl.y, isl.cz + padZ),
      new THREE.Vector3(isl.cx, botY, isl.cz),
      new THREE.Vector3(isl.cx, topY, isl.cz),
      // Thruster corners under island rims
      new THREE.Vector3(isl.cx - isl.rx * 0.72, isl.y - 1.55, isl.cz + isl.rz * 0.72),
      new THREE.Vector3(isl.cx + isl.rx * 0.72, isl.y - 1.55, isl.cz + isl.rz * 0.72)
    );
  }
  return pts;
})();

const _fitCam = new THREE.PerspectiveCamera(30, 16 / 9, 0.5, 160);
const _projTmp = new THREE.Vector3();

export function computeOverviewCameraPose(width: number, height: number): {
  fov: number;
  position: THREE.Vector3;
  target: THREE.Vector3;
} {
  const aspect = Math.max(0.4, width / Math.max(1, height));
  const fov = aspect < 0.9 ? THREE.MathUtils.clamp(30 + (0.9 - aspect) * 26, 30, 44) : 30;
  _fitCam.aspect = aspect;
  _fitCam.fov = fov;

  // Binary search minimum clean distance where 100% of all 6 islands (top trees + Island 1 bedrock bottom)
  // sit comfortably inside [-0.86, +0.86] NDC horizontally and [-0.86, +0.86] NDC vertically.
  let lo = 28.0;
  let hi = 72.0;
  const ndcMarginX = 0.87;
  const ndcMarginY = 0.85;
  for (let step = 0; step < 18; step++) {
    const mid = (lo + hi) * 0.5;
    _fitCam.position.copy(FIXED_CAMERA_TARGET).addScaledVector(EYE_DIR, mid);
    _fitCam.lookAt(FIXED_CAMERA_TARGET);
    _fitCam.updateMatrixWorld();
    _fitCam.updateProjectionMatrix();

    let fits = true;
    for (const pt of _worldCornerPoints) {
      _projTmp.copy(pt).project(_fitCam);
      if (Math.abs(_projTmp.x) > ndcMarginX || Math.abs(_projTmp.y) > ndcMarginY) {
        fits = false;
        break;
      }
    }
    if (fits) hi = mid;
    else lo = mid;
  }

  const fixedDist = hi;
  const position = FIXED_CAMERA_TARGET.clone().addScaledVector(EYE_DIR, fixedDist);
  return { fov, position, target: FIXED_CAMERA_TARGET.clone() };
}

export function computePresentationCameraPose(width: number, height: number): {
  fov: number;
  position: THREE.Vector3;
  target: THREE.Vector3;
} {
  // Preserve exact overview FOV (`no abrupt FOV change!`) and adapt distance cleanly for widescreen & portrait viewports
  const overview = computeOverviewCameraPose(width, height);
  const { fov } = overview;
  const aspect = Math.max(0.4, width / Math.max(1, height));
  const vFovRad = THREE.MathUtils.degToRad(fov);
  const tanHalfV = Math.tan(vFovRad * 0.5);
  const tanHalfH = tanHalfV * aspect;

  // Frame full physical banner + pillars + top beacon on widescreen/4:3; maximize screen width on portrait mobile
  const reqHalfW = aspect < 0.9 ? 7.35 : 8.45;
  const reqHalfH = 5.40;
  const distH = reqHalfH / tanHalfV;
  const distW = reqHalfW / tanHalfH;
  const viewDist = Math.max(distH, distW, 21.8);

  // Align strictly perpendicular to Banner_ScreenSocket normal vector -> ZERO keystone tilt/skew across all ratios!
  const target = BANNER_WORLD_POS.clone();
  const position = target.clone().addScaledVector(_bannerScreenNormal, viewDist);
  return { fov, position, target };
}

export function applyFixedWorldCameraFraming(
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number
): void {
  const { fov, position, target } = computeOverviewCameraPose(width, height);
  camera.aspect = Math.max(0.4, width / Math.max(1, height));
  camera.fov = fov;
  camera.position.copy(position);
  camera.lookAt(target);
  camera.updateProjectionMatrix();
}

export class CameraPresentationController {
  public state: CameraPresentationState = 'OVERVIEW';
  public progress = 0; // 0 = exact OVERVIEW, 1 = exact PRESENTATION

  private readonly durationSec = 0.72;
  private readonly _pos = new THREE.Vector3();
  private readonly _target = new THREE.Vector3();

  public enterPresentation(): void {
    if (this.state === 'PRESENTATION') return;
    this.state = 'PRESENTATION_TRANSITION';
  }

  public exitPresentation(): void {
    if (this.state === 'OVERVIEW') return;
    this.state = 'RETURN_TRANSITION';
  }

  public isBlockingGameplay(): boolean {
    return this.state !== 'OVERVIEW';
  }

  public isPresentationReady(): boolean {
    return this.state === 'PRESENTATION' || (this.state === 'PRESENTATION_TRANSITION' && this.progress > 0.68);
  }

  public update(
    camera: THREE.PerspectiveCamera,
    dt: number,
    width: number,
    height: number
  ): { stateChangedToOverview: boolean; stateChangedToPresentation: boolean } {
    let stateChangedToOverview = false;
    let stateChangedToPresentation = false;

    if (this.state === 'PRESENTATION_TRANSITION') {
      this.progress = Math.min(1, this.progress + dt / this.durationSec);
      if (this.progress >= 1) {
        this.state = 'PRESENTATION';
        stateChangedToPresentation = true;
      }
    } else if (this.state === 'RETURN_TRANSITION') {
      this.progress = Math.max(0, this.progress - dt / this.durationSec);
      if (this.progress <= 0) {
        this.state = 'OVERVIEW';
        stateChangedToOverview = true;
      }
    }

    const overview = computeOverviewCameraPose(width, height);
    camera.aspect = Math.max(0.4, width / Math.max(1, height));
    if (Math.abs(camera.fov - overview.fov) > 1e-3) {
      camera.fov = overview.fov;
      camera.updateProjectionMatrix();
    }

    if (this.state === 'OVERVIEW') {
      camera.position.copy(overview.position);
      camera.lookAt(overview.target);
      return { stateChangedToOverview, stateChangedToPresentation };
    }

    const pres = computePresentationCameraPose(width, height);
    // Smooth quintic ease-in-out
    const t = this.progress;
    const ease = t * t * t * (t * (t * 6 - 15) + 10);

    // Subtle upward arc lift mid-transition so sky pan feels intentional & never clips high trees
    const arcLiftY = Math.sin(ease * Math.PI) * 1.15;

    this._pos.lerpVectors(overview.position, pres.position, ease);
    this._pos.y += arcLiftY;
    this._target.lerpVectors(overview.target, pres.target, ease);

    camera.position.copy(this._pos);
    camera.lookAt(this._target);
    return { stateChangedToOverview, stateChangedToPresentation };
  }
}

/**
 * Computes consistent camera-relative XZ movement vector for WASD / mobile touch steering.
 */
export function mapInputToFixedWorldXZ(ix: number, iz: number): { x: number; z: number } {
  const len = Math.hypot(ix, iz);
  if (len < 1e-4) return { x: 0, z: 0 };
  const nx = ix / Math.max(1, len);
  const nz = iz / Math.max(1, len);

  const fwdX = -Math.sin(CAMERA_YAW);
  const fwdZ = -Math.cos(CAMERA_YAW);
  const rgtX = Math.cos(CAMERA_YAW);
  const rgtZ = -Math.sin(CAMERA_YAW);

  const wx = rgtX * nx + fwdX * -nz;
  const wz = rgtZ * nx + fwdZ * -nz;
  const wl = Math.hypot(wx, wz);
  const mag = Math.min(1, len);
  return wl > 1e-4 ? { x: (wx / wl) * mag, z: (wz / wl) * mag } : { x: 0, z: 0 };
}
