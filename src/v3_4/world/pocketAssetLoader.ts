import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { PortfolioDataResponse } from '../../lib/types.ts';
import {
  CLOUD_TEXTURE_URLS,
  preloadCloudTexture,
  preloadSeasonBackground,
  preloadVfxSpritesheet,
  SEASON_BACKGROUND_URLS,
  VFX_SHEET_URLS,
} from './waterVfxSpritesheet.ts';

export interface PocketMixerHandle {
  mixer: THREE.AnimationMixer;
  root: THREE.Object3D;
  clips: Record<string, THREE.AnimationAction>;
  activeClip?: string;
}

/**
 * Complete Preloaded 3D Asset Manifest for V3.4 Six Floating Islands + Living Ecosystems:
 * Custom rigged jetpack character, 6 thruster islands, 10-bone Kraken tentacle,
 * American Robin (23 clips), Chick, Female Duck, White Goose, Hatchable Nest/Egg,
 * Supplied Rotisserie Chicken, Recessed Island 3 Pond Habitat, plus flora & props.
 */
export const POCKET_ASSET_URLS = [
  '/models/v3_4/six_islands_world.glb',
  '/models/v3_4/presentation_banner.glb',
  '/models/v3_4/characters/six_islands_player.glb',
  '/models/v3_4/props/bench.glb',
  '/models/v3_4/props/signpost.glb',
  '/models/v3_4/props/island4_pond_habitat.glb',
  '/models/v3_4/props/nest_egg_animated.glb',
  '/models/v3_4/environment/vine_curtain.glb',
  '/models/v3_4/environment/vine_short.glb',
  '/models/v3_4/environment/garden_rose_arch.glb',
  '/models/v3_4/environment/rock_cascade_outlet.glb',
  '/models/v3_4/environment/plant_grass_tuft.glb',
  '/models/v3_4/environment/plant_fern.glb',
  '/models/v3_4/environment/plant_daisy.glb',
  '/models/v3_4/environment/plant_shrub_low.glb',
  '/models/v3_4/environment/plant_bush_round.glb',
  '/models/v3_4/vegetation/tree_oak_animated.glb',
  '/models/v3_4/vegetation/tree_apple.glb',
  '/models/v3_4/vegetation/tree_pine_medium_1.glb',
  '/models/v3_4/vegetation/tree_maple_1.glb',
  '/models/v3_4/vegetation/flowers_yellow.glb',
  '/models/v3_4/vegetation/flowers_red.glb',
  '/models/v3_4/vegetation/mushrooms_cluster.glb',
  '/models/v3_4/vegetation/lily_pads.glb',
  '/models/v3_4/vegetation/reeds_shore.glb',
  '/models/v3_4/terrain/rock_mossy_1.glb',
  '/models/v3_4/animals/farm_chicken.glb',
  '/models/v3_4/animals/chick_animated.glb',
  '/models/v3_4/animals/duck_animated.glb',
  '/models/v3_4/animals/duck_female_animated.glb',
  '/models/v3_4/animals/goose_white_animated.glb',
  '/models/v3_4/animals/bird_animated.glb',
  '/models/v3_4/animals/bird_robin.glb',
  '/models/v3_4/animals/rotisserie_bird.glb',
  '/models/v3_4/animals/kraken_tentacle.glb',
  '/models/v3_4/animals/rabbit_hop_animated.glb',
  '/models/v3_4/animals/frog.glb',
  '/models/v3_4/ocean/sailboat.glb',
  '/models/v3_4/ocean/fishing_boat.glb',
  '/models/v3_4/ocean/rowboat.glb',
  '/models/v3_4/ocean/buoy.glb',
  '/models/v3_4/ocean/seagull_flying.glb',
  '/models/v3_4/ocean/surfboards.glb',
  '/models/v3_4/ocean/ocean_swimmer.glb',
  '/models/v3_4/underwater/shark.glb',
  '/models/v3_4/underwater/sea_turtle.glb',
  '/models/v3_4/underwater/fish_clown.glb',
  '/models/v3_4/underwater/fish_small.glb',
  '/models/v3_4/underwater/jellyfish.glb',
  '/models/v3_4/underwater/coral_branch.glb',
  '/models/v3_4/underwater/coral_brain.glb',
  '/models/v3_4/underwater/coral_fan.glb',
  '/models/v3_4/underwater/kelp.glb',
  '/models/v3_4/underwater/sea_rock_big.glb',
  '/models/v3_4/underwater/sea_rock_small.glb',
  '/models/v3_4/underwater/shipwreck_hull.glb',
  '/models/v3_4/underwater/starfish.glb',
  '/models/v3_4/underwater/treasure_chest.glb',
  '/models/v3_4/underwater/crab.glb',
] as const;

export const POCKET_AUDIO_URLS = [
  '/audio/v3_4/garden_ambience.mp3',
  '/audio/v3_4/birds_wind.mp3',
  '/audio/v3_4/ducks_pond.mp3',
  '/audio/v3_4/stream_water_birds.mp3',
  '/audio/v3_4/ocean_waves.m4a',
  '/audio/v3_4/waterfall_flow.mp3',
  '/audio/v3_4/underwater_ambience.mp3',
  '/audio/v3_4/water_splash.mp3',
  '/audio/v3_4/water_bubbles.mp3',
  '/audio/v3_4/daylight_birds.mp3',
] as const;

const cache = new Map<string, GLTF>();
const pending = new Map<string, Promise<GLTF | null>>();
const audioRawCache = new Map<string, ArrayBuffer>();
const audioPending = new Map<string, Promise<ArrayBuffer | null>>();
const prewarmedImages = new Set<string>();

function prepareMatte(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    let hasAlphaMask = false;
    for (const mat of mats) {
      if (mat && 'isMeshStandardMaterial' in mat && mat.isMeshStandardMaterial) {
        const std = mat as THREE.MeshStandardMaterial;
        if (std.alphaTest > 0 || std.transparent) hasAlphaMask = true;
        const n = std.name.toLowerCase();
        const isEmissive =
          n.includes('glow') ||
          n.includes('emblem') ||
          n.includes('core') ||
          n.includes('jet') ||
          (std.emissive && std.emissive.getHex() > 0);
        if (!isEmissive) {
          std.roughness = Math.max(std.roughness, 0.82);
          std.metalness = Math.min(std.metalness, 0.22);
        }
        std.envMapIntensity = 0.60;
      }
    }
    // Alpha-masked foliage leaf cards skip directional shadow casting to prevent rectangular billboard shadows
    m.castShadow = !hasAlphaMask;
    m.receiveShadow = true;
  });
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    let settled = false;
    const done = (val: T) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };
    const tid =
      typeof window !== 'undefined' ? window.setTimeout(() => done(fallback), ms) : null;
    promise
      .then((val) => {
        if (tid !== null) window.clearTimeout(tid);
        done(val);
      })
      .catch(() => {
        if (tid !== null) window.clearTimeout(tid);
        done(fallback);
      });
  });
}

export async function preloadAudioAsset(url: string): Promise<ArrayBuffer | null> {
  if (audioRawCache.has(url)) return audioRawCache.get(url) ?? null;
  let p = audioPending.get(url);
  if (!p) {
    p = withTimeout(
      fetch(url)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((buf) => {
          if (buf) audioRawCache.set(url, buf);
          return buf;
        })
        .catch(() => null),
      7500,
      null
    );
    audioPending.set(url, p);
  }
  return p;
}

export function getCachedAudioBytes(url: string): ArrayBuffer | null {
  return audioRawCache.get(url) ?? null;
}

export function preloadDeferredPocketAssets(portfolioData?: PortfolioDataResponse | null): void {
  // 1. Background audio buffers (not needed until first user click to enter world)
  for (const url of POCKET_AUDIO_URLS) {
    void preloadAudioAsset(url);
  }
  // 2. Inactive seasonal sky pan backdrops
  for (const url of Object.values(SEASON_BACKGROUND_URLS)) {
    void withTimeout(preloadSeasonBackground(url), 7000, null);
  }
  // 3. Portfolio V2 slide/project/certificate images
  if (portfolioData && typeof Image !== 'undefined') {
    const assets = (portfolioData.customizationV2 || portfolioData.customization)?.assets;
    const urls: string[] = [
      assets?.portraitUrl || '',
      assets?.experienceImageUrl || '',
      assets?.srmLogoUrl || '',
      ...(portfolioData.projects ?? []).map((p) =>
        p.image_name && p.image_size > 0 ? `/media/projects/${encodeURIComponent(p.image_name)}` : ''
      ),
      ...(portfolioData.certificates ?? []).map((c) =>
        c.logo_name && c.logo_size > 0 ? `/media/logos/${encodeURIComponent(c.logo_name)}` : ''
      ),
    ].filter(Boolean);
    for (const url of urls) {
      if (prewarmedImages.has(url)) continue;
      prewarmedImages.add(url);
      const im = new Image();
      im.src = url;
    }
  }
}

export async function preloadAllPocketAssets(
  onProgress?: (loaded: number, total: number, lastFile: string) => void,
  portfolioData?: PortfolioDataResponse | null
): Promise<{ failedUrls: string[]; ready: boolean }> {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const failedUrls: string[] = [];

  const sheetUrls = Object.values(VFX_SHEET_URLS);
  const criticalBgUrl = SEASON_BACKGROUND_URLS.summer;
  const totalTasks =
    POCKET_ASSET_URLS.length + sheetUrls.length + CLOUD_TEXTURE_URLS.length + 1;
  let done = 0;

  const advance = (lbl: string) => {
    done++;
    onProgress?.(Math.min(done, totalTasks), Math.max(1, totalTasks), lbl);
  };

  // Start non-blocking background preload of audio, extra backdrops, and V2 slide images immediately
  preloadDeferredPocketAssets(portfolioData);

  // Critical Path: 3D GLBs + Water VFX Spritesheets + User Clouds + Active Backdrop
  const glbPromises = POCKET_ASSET_URLS.map(async (url) => {
    if (!cache.has(url)) {
      let p = pending.get(url);
      if (!p) {
        p = withTimeout(
          loader
            .loadAsync(url)
            .then((gltf) => {
              prepareMatte(gltf.scene);
              cache.set(url, gltf);
              return gltf;
            })
            .catch(() => {
              failedUrls.push(url);
              return null;
            }),
          6500,
          null
        );
        pending.set(url, p);
      }
      await p;
    }
    advance(url.split('/').pop() || url);
  });

  const vfxPromises = [
    ...sheetUrls.map(async (url) => {
      await withTimeout(preloadVfxSpritesheet(url), 4500, null);
      advance(url.split('/').pop() || url);
    }),
    ...CLOUD_TEXTURE_URLS.map(async (url) => {
      await withTimeout(preloadCloudTexture(url), 4500, null);
      advance(url.split('/').pop() || url);
    }),
    withTimeout(preloadSeasonBackground(criticalBgUrl), 4500, null).then(() => {
      advance('backdrop');
    }),
  ];

  await Promise.all([...glbPromises, ...vfxPromises]);
  return { failedUrls, ready: true };
}

export function extractPocketMeshData(url: string): {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
} | null {
  const g = cache.get(url);
  if (!g) return null;
  let found: THREE.Mesh | null = null;
  g.scene.updateMatrixWorld(true);
  g.scene.traverse((o) => {
    if (!found && (o as THREE.Mesh).isMesh) found = o as THREE.Mesh;
  });
  if (!found) return null;
  const mesh = found as THREE.Mesh;
  const geo = mesh.geometry.clone();
  geo.applyMatrix4(mesh.matrixWorld);
  const srcMat = Array.isArray(mesh.material) ? mesh.material[0]! : mesh.material;
  const mat = srcMat.clone();
  return { geometry: geo, material: mat };
}

export function clonePocketScene(url: string): THREE.Object3D | null {
  const g = cache.get(url);
  if (!g) return null;
  const clone = g.scene.clone(true);
  prepareMatte(clone);
  return clone;
}

export function clonePocketNode(url: string, nodeName: string): THREE.Object3D | null {
  const g = cache.get(url);
  if (!g) return null;
  const src = g.scene.getObjectByName(nodeName);
  if (!src) return null;
  const clone = src.clone(true);
  clone.position.set(0, 0, 0);
  clone.rotation.set(0, 0, 0);
  clone.scale.set(1, 1, 1);
  prepareMatte(clone);
  return clone;
}

export function createPocketAnimatedInstance(
  url: string,
  defaultClip?: string
): PocketMixerHandle | null {
  const g = cache.get(url);
  if (!g) return null;
  const cloned = SkeletonUtils.clone(g.scene);
  prepareMatte(cloned);
  const mixer = new THREE.AnimationMixer(cloned);
  const clips: Record<string, THREE.AnimationAction> = {};
  for (const clip of g.animations) {
    clips[clip.name] = mixer.clipAction(clip);
  }
  const initial = (defaultClip && clips[defaultClip] ? defaultClip : undefined) ?? Object.keys(clips)[0];
  if (initial) {
    clips[initial]!.play();
  }
  return { mixer, root: cloned, clips, activeClip: initial };
}

export function setPocketMixerClip(
  handle: PocketMixerHandle,
  name: string,
  fadeSec = 0.20,
  loopOnce = false
): void {
  const next = handle.clips[name];
  if (!next) return;
  if (handle.activeClip === name && next.isRunning()) {
    next.enabled = true;
    next.setEffectiveWeight(1);
    return;
  }
  for (const [clipName, act] of Object.entries(handle.clips)) {
    if (clipName !== name && act.isRunning()) {
      act.fadeOut(fadeSec);
    }
  }
  next.enabled = true;
  next.reset();
  next.setEffectiveTimeScale(1);
  next.setEffectiveWeight(1);
  if (loopOnce) {
    next.setLoop(THREE.LoopOnce, 1);
    next.clampWhenFinished = true;
  } else {
    next.setLoop(THREE.LoopRepeat, Infinity);
    next.clampWhenFinished = false;
  }
  next.fadeIn(fadeSec);
  next.play();
  handle.activeClip = name;
}

/** Seeds lightweight Three.js clip stubs for headless Node integration tests. */
export function seedMockPocketAsset(url: string, clipNames: readonly string[]): void {
  const scene = new THREE.Group();
  const animations = clipNames.map((nm) => new THREE.AnimationClip(nm, 0.8, []));
  cache.set(url, { scene, scenes: [scene], animations, cameras: [], asset: {}, parser: null, userData: {} } as unknown as GLTF);
}
