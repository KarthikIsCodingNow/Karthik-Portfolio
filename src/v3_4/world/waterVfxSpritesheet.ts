import * as THREE from 'three';

export const VFX_SHEET_URLS = {
  splash: '/textures/v3_4/vfx/water_splash_sheet.png',
  ripple: '/textures/v3_4/vfx/water_ripple_loop_sheet.png',
  boatWake: '/textures/v3_4/vfx/boat_wake_loop_sheet.png',
  waterfall: '/textures/v3_4/vfx/waterfall_loop_sheet.png',
  waveCrash: '/textures/v3_4/vfx/wave_crash_sheet.png',
  bubbles: '/textures/v3_4/vfx/underwater_bubbles_loop_sheet.png',
  dropletSmall: '/textures/v3_4/vfx/droplet_splash_small_sheet.png',
  dripping: '/textures/v3_4/vfx/dripping_loop_sheet.png',
  puddleStep: '/textures/v3_4/vfx/puddle_step_splash_sheet.png',
} as const;

export const CLOUD_TEXTURE_URLS = [
  '/textures/v3_4/clouds/cloud_1.png',
  '/textures/v3_4/clouds/cloud_2.png',
  '/textures/v3_4/clouds/cloud_3.png',
  '/textures/v3_4/clouds/cloud_4.png',
  '/textures/v3_4/clouds/cloud_5.png',
  '/textures/v3_4/clouds/cloud_6.png',
] as const;

export const SEASON_BACKGROUND_URLS = {
  spring: '/textures/v3_4/backgrounds/spring.jpg',
  rainy: '/textures/v3_4/backgrounds/rainy.jpg',
  fall: '/textures/v3_4/backgrounds/fall.jpg',
  snow: '/textures/v3_4/backgrounds/snow.jpg',
  summer: '/textures/v3_4/backgrounds/summer.jpg',
  night: '/textures/v3_4/backgrounds/night.jpg',
} as const;

export type SeasonBackgroundKey = keyof typeof SEASON_BACKGROUND_URLS;

export type VfxSheetKey = keyof typeof VFX_SHEET_URLS;

const texLoader = new THREE.TextureLoader();
const baseTexCache = new Map<string, THREE.Texture>();
const cloudTexCache = new Map<string, THREE.Texture>();
const bgTexCache = new Map<string, THREE.Texture>();

export function preloadSeasonBackground(url: string): Promise<THREE.Texture | null> {
  if (!url) return Promise.resolve(null);
  if (bgTexCache.has(url)) return Promise.resolve(bgTexCache.get(url) ?? null);
  return new Promise((resolve) => {
    texLoader.load(
      url,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        bgTexCache.set(url, tex);
        resolve(tex);
      },
      undefined,
      () => resolve(null)
    );
  });
}

export function getSeasonBackgroundTexture(url: string): THREE.Texture | null {
  return bgTexCache.get(url) ?? null;
}

export function preloadCloudTexture(url: string): Promise<THREE.Texture | null> {
  if (cloudTexCache.has(url)) return Promise.resolve(cloudTexCache.get(url) ?? null);
  return new Promise((resolve) => {
    texLoader.load(
      url,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        cloudTexCache.set(url, tex);
        resolve(tex);
      },
      undefined,
      () => resolve(null)
    );
  });
}

export function getCloudTexture(index: number): THREE.Texture | null {
  const url = CLOUD_TEXTURE_URLS[Math.abs(index) % CLOUD_TEXTURE_URLS.length]!;
  return cloudTexCache.get(url) ?? null;
}

export function preloadVfxSpritesheet(url: string): Promise<THREE.Texture | null> {
  if (baseTexCache.has(url)) return Promise.resolve(baseTexCache.get(url) ?? null);
  return new Promise((resolve) => {
    texLoader.load(
      url,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.repeat.set(1 / 8, 1 / 8);
        baseTexCache.set(url, tex);
        resolve(tex);
      },
      undefined,
      () => resolve(null)
    );
  });
}

function cloneSheetTexture(key: VfxSheetKey): THREE.Texture | null {
  const base = baseTexCache.get(VFX_SHEET_URLS[key]);
  if (!base) return null;
  const clone = base.clone();
  clone.colorSpace = THREE.SRGBColorSpace;
  clone.wrapS = THREE.ClampToEdgeWrapping;
  clone.wrapT = THREE.ClampToEdgeWrapping;
  clone.repeat.set(1 / 8, 1 / 8);
  clone.needsUpdate = true;
  return clone;
}

export function applySheetFrame(tex: THREE.Texture, frameIdx: number): void {
  const f = ((Math.floor(frameIdx) % 64) + 64) % 64;
  // Top-left row-major 8x8 layout adjusted for WebGL flipY=true
  tex.offset.set((f % 8) / 8, 1 - (Math.floor(f / 8) + 1) / 8);
}

interface ActiveBurst {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  tex: THREE.Texture;
  alive: boolean;
  age: number;
  maxAge: number;
  fps: number;
}

export interface LoopSheetHandle {
  mesh: THREE.Mesh;
  tex: THREE.Texture;
  mat: THREE.MeshBasicMaterial;
  time: number;
  fps: number;
}

/**
 * Pooled 8x8 Water VFX Spritesheet Controller:
 * Drives upright splash crowns, boat wakes, waterfall impact mist, bubbles & ripple loops
 * using actual imported 64-frame RGBA textures without additive flashbang blowout.
 */
export class WaterVfxSpritesheetPool {
  private scene: THREE.Scene;
  private bursts: ActiveBurst[] = [];
  private loops: LoopSheetHandle[] = [];
  private planeGeo = new THREE.PlaneGeometry(1, 1);
  private burstCursor = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.hydratePools();
  }

  public hydratePools(): void {
    // Pool 12 vertical/billboard burst quads alternating splash / bubbles / droplet sheets
    const burstKinds: VfxSheetKey[] = [
      'splash', 'splash', 'splash', 'splash',
      'bubbles', 'bubbles', 'bubbles', 'bubbles',
      'dropletSmall', 'dropletSmall', 'puddleStep', 'puddleStep',
    ];
    for (let i = 0; i < burstKinds.length; i++) {
      if (this.bursts[i]) continue;
      const kind = burstKinds[i]!;
      const tex = cloneSheetTexture(kind);
      if (!tex) continue;
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.planeGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 6;
      this.scene.add(mesh);
      this.bursts[i] = { mesh, mat, tex, alive: false, age: 0, maxAge: 1.6, fps: 30 };
    }
  }

  public createAttachedLoopSheet(
    key: VfxSheetKey,
    width: number,
    height: number,
    opacity = 0.72,
    fps = 28,
    flatXZ = true
  ): LoopSheetHandle | null {
    const tex = cloneSheetTexture(key);
    if (!tex) return null;
    applySheetFrame(tex, 0);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const mesh = new THREE.Mesh(this.planeGeo, mat);
    mesh.scale.set(width, height, 1);
    if (flatXZ) mesh.rotation.x = -Math.PI / 2;
    mesh.renderOrder = 5;
    const handle: LoopSheetHandle = { mesh, tex, mat, time: Math.random() * 2, fps };
    this.loops.push(handle);
    return handle;
  }

  public spawnBurst(
    kind: 'splash' | 'bubbles' | 'dropletSmall' | 'puddleStep',
    x: number,
    y: number,
    z: number,
    scale = 1.8,
    opacity = 0.88,
    fps = 30
  ): void {
    const targetUrl = VFX_SHEET_URLS[kind];
    let slot: ActiveBurst | undefined;
    for (let i = 0; i < this.bursts.length; i++) {
      const idx = (this.burstCursor + i) % this.bursts.length;
      const cand = this.bursts[idx]!;
      if (cand.tex.source === baseTexCache.get(targetUrl)?.source) {
        slot = cand;
        this.burstCursor = (idx + 1) % this.bursts.length;
        break;
      }
    }
    if (!slot) slot = this.bursts[this.burstCursor++ % Math.max(1, this.bursts.length)];
    if (!slot) return;

    slot.alive = true;
    slot.age = 0;
    slot.fps = fps;
    slot.maxAge = 64 / fps;
    applySheetFrame(slot.tex, 0);
    slot.mesh.position.set(x, y, z);
    if (kind === 'puddleStep') {
      slot.mesh.rotation.set(-Math.PI / 2, 0, Math.random() * Math.PI * 2);
    } else {
      slot.mesh.rotation.set(0, 0, 0);
    }
    slot.mesh.scale.setScalar(scale);
    slot.mat.opacity = opacity;
    slot.mesh.visible = true;
  }

  public update(dt: number, camera?: THREE.Camera): void {
    for (const lp of this.loops) {
      lp.time += dt;
      applySheetFrame(lp.tex, Math.floor(lp.time * lp.fps) % 64);
    }
    for (const b of this.bursts) {
      if (!b.alive) continue;
      b.age += dt;
      const frame = Math.floor(b.age * b.fps);
      if (frame >= 64) {
        b.alive = false;
        b.mesh.visible = false;
        continue;
      }
      applySheetFrame(b.tex, frame);
      // Billboard upright splash sheets toward active overview camera yaw
      if (camera && Math.abs(b.mesh.rotation.x) < 0.1) {
        b.mesh.rotation.y = Math.atan2(
          camera.position.x - b.mesh.position.x,
          camera.position.z - b.mesh.position.z
        );
      }
    }
  }

  public dispose(): void {
    this.planeGeo.dispose();
    for (const b of this.bursts) {
      this.scene.remove(b.mesh);
      b.tex.dispose();
      b.mat.dispose();
    }
    for (const lp of this.loops) {
      lp.tex.dispose();
      lp.mat.dispose();
    }
  }
}
