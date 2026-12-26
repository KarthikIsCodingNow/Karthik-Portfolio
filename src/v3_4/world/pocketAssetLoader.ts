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

export const CORE_POCKET_ASSET_URLS = [
  '/models/v3_4/six_islands_world.glb',
  '/models/v3_4/presentation_banner.glb',
  '/models/v3_4/characters/six_islands_player.glb',
  '/models/v3_4/props/bench.glb',
  '/models/v3_4/props/signpost.glb',
  '/models/v3_4/props/island4_pond_habitat.glb',
  '/models/v3_4/environment/rock_cascade_outlet.glb',
  '/models/v3_4/environment/garden_rose_arch.glb',
  '/models/v3_4/vegetation/tree_oak_animated.glb',
  '/models/v3_4/vegetation/tree_apple.glb',
  '/models/v3_4/vegetation/tree_pine_medium_1.glb',
  '/models/v3_4/vegetation/tree_maple_1.glb',
  '/models/v3_4/animals/kraken_tentacle.glb',
] as const;

export const DETAIL_FLORA_URLS = [
  '/models/v3_4/environment/vine_curtain.glb',
  '/models/v3_4/environment/vine_short.glb',
  '/models/v3_4/environment/plant_grass_tuft.glb',
  '/models/v3_4/environment/plant_fern.glb',
  '/models/v3_4/environment/plant_daisy.glb',
  '/models/v3_4/environment/plant_shrub_low.glb',
  '/models/v3_4/environment/plant_bush_round.glb',
  '/models/v3_4/vegetation/flowers_yellow.glb',
  '/models/v3_4/vegetation/flowers_red.glb',
  '/models/v3_4/vegetation/mushrooms_cluster.glb',
  '/models/v3_4/vegetation/lily_pads.glb',
  '/models/v3_4/vegetation/reeds_shore.glb',
  '/models/v3_4/terrain/rock_mossy_1.glb',
] as const;

export const DETAIL_WILDLIFE_URLS = [
  '/models/v3_4/props/nest_egg_animated.glb',
  '/models/v3_4/animals/farm_chicken.glb',
  '/models/v3_4/animals/chick_animated.glb',
  '/models/v3_4/animals/duck_animated.glb',
  '/models/v3_4/animals/duck_female_animated.glb',
  '/models/v3_4/animals/goose_white_animated.glb',
  '/models/v3_4/animals/bird_animated.glb',
  '/models/v3_4/animals/bird_robin.glb',
  '/models/v3_4/animals/rotisserie_bird.glb',
  '/models/v3_4/animals/rabbit_hop_animated.glb',
  '/models/v3_4/animals/frog.glb',
] as const;

export const DETAIL_OCEAN_SURFACE_URLS = [
  '/models/v3_4/ocean/sailboat.glb',
  '/models/v3_4/ocean/fishing_boat.glb',
  '/models/v3_4/ocean/rowboat.glb',
  '/models/v3_4/ocean/buoy.glb',
  '/models/v3_4/ocean/seagull_flying.glb',
  '/models/v3_4/ocean/surfboards.glb',
  '/models/v3_4/ocean/ocean_swimmer.glb',
] as const;

export const DETAIL_UNDERWATER_URLS = [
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

/**
 * Complete 59-model Manifest for V3.4 Six Floating Islands + Living Ecosystems.
 * Critical playable core (`CORE_POCKET_ASSET_URLS`) blocks entry; flora/wildlife/ocean/underwater stream in progressively.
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

export type ProgressiveAssetTier = 'world' | 'flora' | 'wildlife' | 'ocean' | 'underwater';

function decodeCloudImg(url: string): Promise<void> {
  if (typeof Image === 'undefined') return Promise.resolve();
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => undefined).finally(resolve);
      } else {
        resolve();
      }
    };
    img.onerror = () => resolve();
    img.src = url;
  });
}

let cloudsCurtainReady = false;
let cloudsCurtainPromise: Promise<void> | null = null;

/** Preloads & decodes ONLY the 6 cloud textures exclusively first so the loading curtain never shows half-painted PNGs. */
export async function preloadCloudCurtainAssets(): Promise<void> {
  if (cloudsCurtainReady) return;
  if (!cloudsCurtainPromise) {
    cloudsCurtainPromise = Promise.all(
      CLOUD_TEXTURE_URLS.map(async (url) => {
        await Promise.all([
          withTimeout(preloadCloudTexture(url), 6000, null),
          withTimeout(decodeCloudImg(url), 6000, undefined),
        ]);
      })
    ).then(() => {
      cloudsCurtainReady = true;
    });
  }
  return cloudsCurtainPromise;
}

export function areCloudCurtainAssetsReady(): boolean {
  return cloudsCurtainReady;
}

export function isPocketAssetCached(url: string): boolean {
  return cache.has(url);
}

async function loadPocketGlbWithRetry(
  loader: GLTFLoader,
  url: string,
  timeoutMs: number,
  retries: number
): Promise<GLTF | null> {
  if (cache.has(url)) return cache.get(url) ?? null;
  let existing = pending.get(url);
  if (existing) return existing;

  const task = (async () => {
    for (let attempt = 0; attempt <= retries; attempt++) {
      const result = await withTimeout(
        loader
          .loadAsync(url)
          .then((gltf) => {
            prepareMatte(gltf.scene);
            cache.set(url, gltf);
            return gltf;
          })
          .catch(() => null),
        timeoutMs,
        null
      );
      if (result) return result;
    }
    pending.delete(url);
    return null;
  })();

  pending.set(url, task);
  return task;
}

async function runConcurrentBatch<T>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T) => Promise<void>
): Promise<void> {
  let cursor = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      const next = items[cursor++]!;
      await worker(next);
    }
  });
  await Promise.all(runners);
}

export function preloadDeferredPocketAssets(portfolioData?: PortfolioDataResponse | null): void {
  // 1. Background audio buffers (streamed cleanly after core playable geometry is ready)
  void runConcurrentBatch(POCKET_AUDIO_URLS, 2, async (url) => {
    await preloadAudioAsset(url);
  });
  // 2. Inactive seasonal sky pan backdrops
  void runConcurrentBatch(Object.values(SEASON_BACKGROUND_URLS), 2, async (url) => {
    await withTimeout(preloadSeasonBackground(url), 10000, null);
  });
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
    const pendingImgs = urls.filter((url) => {
      if (prewarmedImages.has(url)) return false;
      prewarmedImages.add(url);
      return true;
    });
    void runConcurrentBatch(
      pendingImgs,
      3,
      (url) =>
        new Promise<void>((resolve) => {
          const im = new Image();
          im.onload = () => resolve();
          im.onerror = () => resolve();
          im.src = url;
        })
    );
  }
}

export async function preloadAllPocketAssets(
  onProgress?: (loaded: number, total: number, lastFile: string) => void,
  _portfolioData?: PortfolioDataResponse | null,
  activeBackdropUrl?: string
): Promise<{ failedUrls: string[]; ready: boolean }> {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const failedUrls: string[] = [];

  const coreVfxUrls = [
    VFX_SHEET_URLS.ripple,
    VFX_SHEET_URLS.splash,
    VFX_SHEET_URLS.bubbles,
  ];
  const criticalBgUrl = activeBackdropUrl?.trim() || SEASON_BACKGROUND_URLS.summer;
  const totalTasks =
    CLOUD_TEXTURE_URLS.length + CORE_POCKET_ASSET_URLS.length + coreVfxUrls.length + 1;
  let done = 0;

  const advance = (lbl: string) => {
    done++;
    onProgress?.(Math.min(done, totalTasks), Math.max(1, totalTasks), lbl);
  };

  // Stage 0: Cloud Curtain first (zero contention so loading clouds paint cleanly at once!)
  await preloadCloudCurtainAssets();
  for (const cu of CLOUD_TEXTURE_URLS) {
    advance(cu.split('/').pop() || cu);
  }

  // Stage 1: Critical Playable Core (Islands + Banner + Player + Key Props + Hero Trees + Kraken)
  const coreGlbWork = runConcurrentBatch(CORE_POCKET_ASSET_URLS, 5, async (url) => {
    const gltf = await loadPocketGlbWithRetry(loader, url, 18000, 1);
    if (!gltf) failedUrls.push(url);
    advance(url.split('/').pop() || url);
  });

  const coreMediaWork = runConcurrentBatch(
    [
      ...coreVfxUrls.map((u) => ({ kind: 'vfx' as const, url: u })),
      { kind: 'bg' as const, url: criticalBgUrl },
    ],
    4,
    async (item) => {
      if (item.kind === 'vfx') {
        await withTimeout(preloadVfxSpritesheet(item.url), 10000, null);
      } else {
        await withTimeout(preloadSeasonBackground(item.url), 10000, null);
      }
      advance(item.url.split('/').pop() || item.url);
    }
  );

  await Promise.all([coreGlbWork, coreMediaWork]);
  return { failedUrls, ready: true };
}

let detailStreamPromise: Promise<void> | null = null;

/**
 * Progressive Background Hydration (Stages 2 & 3):
 * Runs gently after playable world entry so detail layers (vines/grass -> wildlife -> boats/surfers -> underwater + audio)
 * stream in cleanly without blocking initial island rendering.
 */
export function preloadProgressiveDetailBatches(
  onTierReady?: (tier: ProgressiveAssetTier) => void,
  portfolioData?: PortfolioDataResponse | null
): Promise<void> {
  if (detailStreamPromise) return detailStreamPromise;
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);

  detailStreamPromise = (async () => {
    // Ensure core islands & banner are definitely cached if user network hiccuped earlier
    const missingCore = CORE_POCKET_ASSET_URLS.filter((u) => !cache.has(u));
    if (missingCore.length > 0) {
      await runConcurrentBatch(missingCore, 3, async (url) => {
        await loadPocketGlbWithRetry(loader, url, 20000, 1);
      });
      onTierReady?.('world');
    }

    // Tier 2A: Dense grass tufts, flowers, hanging vines & remaining water VFX sheets
    const extraVfxUrls = Object.values(VFX_SHEET_URLS);
    await Promise.all([
      runConcurrentBatch(DETAIL_FLORA_URLS, 4, async (url) => {
        await loadPocketGlbWithRetry(loader, url, 15000, 1);
      }),
      runConcurrentBatch(extraVfxUrls, 4, async (url) => {
        await withTimeout(preloadVfxSpritesheet(url), 10000, null);
      }),
    ]);
    onTierReady?.('flora');

    // Tier 2B: Living Wildlife (Robins, Chickens, Ducks, Geese, Rabbits, Frogs, Eggs)
    await runConcurrentBatch(DETAIL_WILDLIFE_URLS, 4, async (url) => {
      await loadPocketGlbWithRetry(loader, url, 16000, 1);
    });
    onTierReady?.('wildlife');

    // Tier 2C: Surface Boats, Surfers, Swimmers, Buoys & Seagulls
    await runConcurrentBatch(DETAIL_OCEAN_SURFACE_URLS, 4, async (url) => {
      await loadPocketGlbWithRetry(loader, url, 16000, 1);
    });
    onTierReady?.('ocean');

    // Tier 3: Underwater Seafloor Props, Fish, Turtles, Jellyfish & Sharks
    await runConcurrentBatch(DETAIL_UNDERWATER_URLS, 4, async (url) => {
      await loadPocketGlbWithRetry(loader, url, 16000, 1);
    });
    onTierReady?.('underwater');

    // Finally warm audio & inactive seasonal photos when all geometry is in place
    preloadDeferredPocketAssets(portfolioData);
  })().catch(() => undefined);

  return detailStreamPromise;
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
