import * as THREE from 'three';
import type { PortfolioDataResponse } from '../../lib/types';
import {
  attachFoliageWindShader,
  createContactShadowTexture,
} from '../animation/worldAnimator.ts';
import {
  WildlifePopulationManager,
} from '../wildlife/wildlifeEcosystem.ts';
import type { SplashEffectKind } from './krakenRescueController.ts';
import { FloatingControlsLegend } from './floatingControlsLegend.ts';
import { OceanLifeManager } from './oceanLifeManager.ts';
import {
  CLOUD_TEXTURE_URLS,
  getCloudTexture,
  getSeasonBackgroundTexture,
  preloadCloudTexture,
  preloadSeasonBackground,
  SEASON_BACKGROUND_URLS,
  WaterVfxSpritesheetPool,
} from './waterVfxSpritesheet.ts';
import {
  PresentationBannerRenderer,
  type BannerPageState,
} from './bannerRenderer.ts';
import {
  clonePocketNode,
  clonePocketScene,
  createPocketAnimatedInstance,
  extractPocketMeshData,
  type PocketMixerHandle,
  type ProgressiveAssetTier,
} from './pocketAssetLoader';
import {
  BANNER_SCREEN_SIZE,
  BANNER_TILT_X,
  BANNER_WORLD_POS,
} from './pocketCamera.ts';
import { PressurePlateSystem } from './pressurePlates';
import type { IslandPhysicsState } from './rapierPhysics';
import type { PocketQualityPreset } from '../settings/pocketSettings';
import {
  OCEAN_Y,
  POCKET_BENCHES,
  POCKET_ISLANDS,
  POCKET_PLATES,
  POCKET_PROP_COLLIDERS,
  POND_ISLAND4_LOCAL,
  WATERFALL_ISLAND5_LOCAL,
  type PocketBenchDef,
  type PocketPlateDef,
} from './pocketWorldData';

interface PlumeParticle {
  alive: boolean;
  life: number;
  maxLife: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  baseScale: number;
  kind: 'island' | 'jetpack' | 'smoke' | 'mote' | 'droplet' | 'mist' | 'foam' | 'grass_fleck';
}

interface CloudAgent {
  mesh: THREE.Group;
  mat: THREE.MeshBasicMaterial | THREE.MeshStandardMaterial;
  baseTint: THREE.Color;
  isNightSparse: boolean;
  active: boolean;
  respawnTimer: number;
  baseY: number;
  speedMul: number;
  phase: number;
}

interface OceanRipple {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  alive: boolean;
  age: number;
  maxAge: number;
  maxScale: number;
}

export type V3WeatherMode = 'cherry-blossom' | 'rain' | 'fall' | 'snow' | 'fireflies';

export interface PocketWorldHandle {
  setControlKey: (code: string, isDown: boolean) => void;
  setNightMode: (isNight: boolean, nightBackdropUrl?: string) => void;
  setQualityPreset: (preset: PocketQualityPreset) => void;
  hydrateTier: (tier: ProgressiveAssetTier) => void;
  setWeatherState: (
    enabled: boolean,
    mode: V3WeatherMode,
    intensity?: number,
    customBackgroundUrl?: string
  ) => void;
  update: (
    dt: number,
    islands: readonly IslandPhysicsState[],
    playerContainer: THREE.Object3D,
    playerVel: { x: number; y: number; z: number },
    jetpackThrottle: number,
    standingIslandId: string | null,
    playerFootY: number,
    paused: boolean,
    nearBenchId?: string | null,
    onBirdRoasted?: (worldPos: THREE.Vector3) => void,
    wildlifeSfx?: {
      onWingFlap?: (p: THREE.Vector3) => void;
      onDuckQuack?: (p: THREE.Vector3) => void;
      onChickChirp?: (p: THREE.Vector3) => void;
      onCloudPoof?: () => void;
    },
    activeCamera?: THREE.Camera
  ) => void;
  setKrakenShadow: (x: number, z: number, opacity: number) => void;
  setVisitedPlates: (visited: Set<string>, hoveredId: string | null) => void;
  setPresentationBanner: (
    state: BannerPageState,
    data: PortfolioDataResponse | null,
    loading: boolean
  ) => void;
  spawnOceanSplash: (
    x: number,
    z: number,
    scale?: number,
    yOverride?: number,
    kind?: SplashEffectKind
  ) => void;
  spawnWaterBubble: (x: number, y: number, z: number) => void;
  getWildlifeManager: () => WildlifePopulationManager;
  findNearestBench: (playerWorldPos: THREE.Vector3, maxDist?: number) => {
    def: PocketBenchDef;
    dist: number;
    seatPos: THREE.Vector3;
    yaw: number;
  } | null;
  getBenchWorldPose: (
    benchId: string,
    outFootPos: THREE.Vector3,
    outExitPos?: THREE.Vector3
  ) => number | null;
  dispose: () => void;
}

const WORLD_GLB = '/models/v3_4/six_islands_world.glb';
const BANNER_GLB = '/models/v3_4/presentation_banner.glb';

function makePlateCaptionSign(
  label: string,
  accentHex: number,
  texturesToDispose: THREE.Texture[]
): THREE.Group {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 92;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#fbf8f2';
  ctx.beginPath();
  ctx.roundRect(6, 6, 372, 80, 18);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#332f2a';
  ctx.stroke();

  ctx.fillStyle = `#${accentHex.toString(16).padStart(6, '0')}`;
  ctx.beginPath();
  ctx.arc(34, 46, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#252320';
  ctx.font = '800 29px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 58, 48);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  texturesToDispose.push(tex);

  const grp = new THREE.Group();
  const post = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.34, 0.055),
    new THREE.MeshStandardMaterial({ color: 0x6c4c2f, roughness: 0.88 })
  );
  post.position.y = 0.17;

  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(0.98, 0.24),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true })
  );
  board.position.set(0, 0.39, 0.036);
  board.rotation.x = -0.35;

  const backing = new THREE.Mesh(
    new THREE.BoxGeometry(1.02, 0.265, 0.036),
    new THREE.MeshStandardMaterial({ color: 0x6c4c2f, roughness: 0.88 })
  );
  backing.position.set(0, 0.38, 0.01);
  backing.rotation.x = -0.35;

  grp.add(post, backing, board);
  return grp;
}

/**
 * Builds the Polished Six Floating Islands Diorama:
 * - Syncs 6 dynamic island Groups directly from Rapier 3D poses
 * - Drives 24 underside ThrusterCore & ThrusterExhaust_0..3 cones/plumes per real Rapier PID lift
 * - Reads bone-parented `Jetpack_Left_Exhaust` & `Jetpack_Right_Exhaust` AFTER animation matrix evaluation
 *   to render dual downward-angled backpack plumes (fixing leg-exhaust completely!)
 * - Drives articulated Bird (`Perched -> Takeoff -> Fly -> Glide -> Land`) & Duck (`SwimIdle -> DipPeck -> WingStretch`),
 *   water ripples, vertex-wind-swaying trees/flowers (anchored roots), contact shadows & gentle air motes
 */
export function buildPocketWorldScene(
  scene: THREE.Scene,
  plateSystem: PressurePlateSystem
): PocketWorldHandle {
  const mixers: PocketMixerHandle[] = [];
  const texturesToDispose: THREE.Texture[] = [];
  const windTimeUniform = { value: 0 };

  const plateHalos = new Map<string, THREE.MeshBasicMaterial>();
  const islandGroups = new Map<string, THREE.Group>();
  const islandThrusterMats = new Map<string, THREE.MeshStandardMaterial[]>();
  const islandExhaustSockets = new Map<string, THREE.Object3D[]>();
  const islandExhaustCones = new Map<string, THREE.Mesh[]>();
  const islandThrusterLights = new Map<string, THREE.PointLight>();

  const contactTex = createContactShadowTexture();
  texturesToDispose.push(contactTex);

  const addContactShadow = (parent: THREE.Object3D, x: number, y: number, z: number, radius: number, opacity = 0.72) => {
    const disc = new THREE.Mesh(
      new THREE.PlaneGeometry(radius * 2, radius * 2),
      new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        opacity,
        depthWrite: false,
      })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(x, y + 0.015, z);
    parent.add(disc);
    return disc;
  };

  // Dynamic soft contact shadow directly beneath player projecting onto current island surface
  const playerShadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    })
  );
  playerShadowDisc.rotation.x = -Math.PI / 2;
  scene.add(playerShadowDisc);

  // Seasonal Illustrated Sky Panning Backdrop + Misty Gradient Horizon Skirt (prevents sharp mobile sea-to-sky cutoffs)
  const backdropGeo = new THREE.PlaneGeometry(132, 74.25);
  const backdropMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map: getSeasonBackgroundTexture(SEASON_BACKGROUND_URLS.summer) ?? undefined,
    transparent: true,
    opacity: 0.96,
    fog: false,
    depthWrite: false,
  });
  backdropMat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      `varying vec2 vBgUv;\n` +
      shader.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\nvBgUv = uv;`);
    shader.fragmentShader =
      `varying vec2 vBgUv;\n` +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float edgeY = smoothstep(0.08, 0.54, vBgUv.y);
        float edgeX = smoothstep(0.0, 0.12, vBgUv.x) * smoothstep(1.0, 0.88, vBgUv.x);
        diffuseColor.a *= edgeY * edgeX;`
      );
  };
  const backdropMesh = new THREE.Mesh(backdropGeo, backdropMat);
  backdropMesh.position.set(0.6, 25.0, -38.5);
  backdropMesh.rotation.y = 0.04;
  backdropMesh.renderOrder = -2;
  backdropMesh.visible = Boolean(backdropMat.map);
  scene.add(backdropMesh);

  // Wide vertical foggy horizon veil blending the sky photo into coastal ocean on tall mobile viewports
  const horizonMistTex = (() => {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 256;
    const gctx = c.getContext('2d');
    if (!gctx) return null;
    const grad = gctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, 'rgba(156, 228, 234, 0)');
    grad.addColorStop(0.32, 'rgba(166, 232, 238, 0.65)');
    grad.addColorStop(0.55, 'rgba(130, 212, 224, 0.88)');
    grad.addColorStop(0.78, 'rgba(84, 178, 194, 0.52)');
    grad.addColorStop(1.0, 'rgba(17, 126, 145, 0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 64, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  })();
  const horizonMistMat = new THREE.MeshBasicMaterial({
    map: horizonMistTex ?? undefined,
    color: 0xffffff,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    depthTest: false,
    fog: false,
  });
  const horizonMistMesh = new THREE.Mesh(new THREE.PlaneGeometry(220, 46), horizonMistMat);
  horizonMistMesh.position.set(0, OCEAN_Y + 5.2, -30);
  horizonMistMesh.rotation.x = -0.22;
  horizonMistMesh.renderOrder = 6;
  scene.add(horizonMistMesh);

  let activeBackdropUrl = SEASON_BACKGROUND_URLS.summer as string;
  let curDayBackdropUrl = SEASON_BACKGROUND_URLS.summer as string;
  let curNightBackdropUrl = SEASON_BACKGROUND_URLS.night as string;
  let curNightMode = false;
  let nightMix = 0;
  let curQualityPreset: PocketQualityPreset = 'medium';

  // 1. Live Translucent Ocean (`OCEAN_Y`), Deep Seafloor Topography (rocks, high/low points, fish & sharks) + Far-Horizon Fade
  const oceanTimeUniform = { value: 0 };
  const lagoonGeo = new THREE.PlaneGeometry(240, 240, 68, 68);
  const lagoonMat = new THREE.MeshStandardMaterial({
    color: 0x117e91,
    roughness: 0.22,
    metalness: 0.06,
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
  });
  lagoonMat.onBeforeCompile = (shader) => {
    shader.uniforms.uOceanTime = oceanTimeUniform;
    shader.vertexShader =
      `uniform float uOceanTime;\nvarying vec3 vOceanWPos;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float distC = length(position.xy);
        float swell = sin(position.x * 0.24 + uOceanTime * 1.15) * cos(position.y * 0.22 - uOceanTime * 0.92);
        float chop = sin(distC * 0.55 - uOceanTime * 1.65) * 0.016;
        transformed.z += swell * 0.035 + chop;
        vOceanWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader =
      `varying vec3 vOceanWPos;\n` +
      shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `float horizonAlpha = smoothstep(-74.0, -4.0, vOceanWPos.z);
        gl_FragColor.a *= horizonAlpha;
        #include <dithering_fragment>`
      );
  };
  const lagoon = new THREE.Mesh(lagoonGeo, lagoonMat);
  lagoon.rotation.x = -Math.PI / 2;
  lagoon.position.y = OCEAN_Y;
  lagoon.receiveShadow = true;
  lagoon.renderOrder = 2;
  scene.add(lagoon);

  // Sculpted Underwater Seafloor (high points, deep ridges, submerged rocks & silhouetted marine life)
  const seafloorGeo = new THREE.PlaneGeometry(220, 220, 48, 48);
  const sfPos = seafloorGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sfPos.count; i++) {
    const sx = sfPos.getX(i);
    const sy = sfPos.getY(i);
    const ridge =
      Math.sin(sx * 0.14) * Math.cos(sy * 0.13) * 1.15 +
      Math.sin(sx * 0.31 + sy * 0.27) * 0.52 +
      Math.cos(sx * 0.08 - sy * 0.11) * 0.85;
    sfPos.setZ(i, ridge);
  }
  seafloorGeo.computeVertexNormals();
  const seafloorMat = new THREE.MeshStandardMaterial({
    color: 0x0b3341,
    roughness: 0.95,
    metalness: 0.02,
    flatShading: true,
    transparent: true,
    depthWrite: false,
  });
  seafloorMat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      `varying vec3 vFloorWPos;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vFloorWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader =
      `varying vec3 vFloorWPos;\n` +
      shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `float floorAlpha = smoothstep(-72.0, -6.0, vFloorWPos.z);
        gl_FragColor.a *= floorAlpha;
        #include <dithering_fragment>`
      );
  };
  const seafloorMesh = new THREE.Mesh(seafloorGeo, seafloorMat);
  seafloorMesh.rotation.x = -Math.PI / 2;
  seafloorMesh.position.y = OCEAN_Y - 5.4;
  scene.add(seafloorMesh);

  // Submerged Silhouette Rock Boulders along high/low seafloor ridges
  const seaRockGeo = new THREE.DodecahedronGeometry(1.0, 0);
  const seaRockMat = new THREE.MeshStandardMaterial({
    color: 0x07212b,
    roughness: 0.96,
    flatShading: true,
    transparent: true,
    opacity: 0.86,
  });
  const seaRocks: THREE.Mesh[] = [];
  for (let r = 0; r < 16; r++) {
    const ang = r * 2.39996 + 0.4;
    const rad = 4.2 + (r % 5) * 4.1;
    const rx = Math.cos(ang) * rad;
    const rz = Math.sin(ang) * rad * 0.85;
    const ridgeY =
      Math.sin(rx * 0.14) * Math.cos(-rz * 0.13) * 1.15 +
      Math.sin(rx * 0.31 - rz * 0.27) * 0.52 +
      Math.cos(rx * 0.08 + rz * 0.11) * 0.85;
    const rock = new THREE.Mesh(seaRockGeo, seaRockMat);
    const sc = 0.85 + (r % 4) * 0.55;
    rock.position.set(rx, OCEAN_Y - 5.15 + ridgeY, rz);
    rock.scale.set(sc * 1.35, sc * 0.85, sc * 1.1);
    rock.rotation.set(r * 0.6, r * 1.1, 0);
    scene.add(rock);
    seaRocks.push(rock);
  }

  // Real 8x8 Spritesheet Water VFX Pool, Living Ocean Ecosystem & Diegetic 3D Floating Controls Cluster
  const waterVfxPool = new WaterVfxSpritesheetPool(scene);
  const oceanLifeMgr = new OceanLifeManager(scene, waterVfxPool);
  const controlsLegend = new FloatingControlsLegend(scene);

  // Refined Soft Concentric Ripple CanvasTexture (feather-soft inner & outer rings)
  const makeRippleTexture = () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const cx = 128;
    const g = ctx.createRadialGradient(cx, cx, 8, cx, cx, 126);
    g.addColorStop(0.0, 'rgba(235, 255, 255, 0.0)');
    g.addColorStop(0.32, 'rgba(225, 254, 255, 0.20)');
    g.addColorStop(0.44, 'rgba(255, 255, 255, 0.85)');
    g.addColorStop(0.55, 'rgba(210, 252, 255, 0.14)');
    g.addColorStop(0.76, 'rgba(248, 255, 255, 0.72)');
    g.addColorStop(0.90, 'rgba(220, 254, 255, 0.18)');
    g.addColorStop(1.0, 'rgba(220, 254, 255, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    texturesToDispose.push(tex);
    return tex;
  };
  const rippleTex = makeRippleTexture();
  const rippleGeo = new THREE.PlaneGeometry(1.0, 1.0);
  const oceanRipples: OceanRipple[] = Array.from({ length: 18 }, () => {
    const mat = new THREE.MeshBasicMaterial({
      map: rippleTex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const mesh = new THREE.Mesh(rippleGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, OCEAN_Y + 0.14, 0);
    mesh.renderOrder = 4;
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, mat, alive: false, age: 0, maxAge: 1.5, maxScale: 4.5 };
  });
  let rippleCursor = 0;

  // Dark Underwater Kraken Shadow beneath sea waves (appears/fades cleanly with tentacle surfacing)
  const krakenShadowMat = new THREE.MeshBasicMaterial({
    map: contactTex,
    color: 0x032630,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const krakenShadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), krakenShadowMat);
  krakenShadowMesh.rotation.x = -Math.PI / 2;
  krakenShadowMesh.position.set(0, OCEAN_Y - 0.12, 0);
  krakenShadowMesh.visible = false;
  scene.add(krakenShadowMesh);

  // Drifting Interactive Wind Clouds using imported cloud textures (`poof!` on contact + off-screen entry/exit)
  const WIND_DIR = new THREE.Vector3(0.92, 0.0, 0.36).normalize();
  const WIND_SPEED = 0.48;
  const CLOUD_WRAP_LIMIT_X = 34.0;
  const CLOUD_FADE_START_X = 22.0;
  const CLOUD_PLANE_GEO = new THREE.PlaneGeometry(4.2, 2.5);
  const CLOUD_TINTS = [0xffffff, 0xfaf7ef, 0xdff1fb, 0xe8f3fa, 0xdce6ee, 0xcde7f7];
  const cloudAgents: CloudAgent[] = [];
  for (const [idx, [cx, cy, cz]] of [
    [-29.0, 4.4, -7.8],
    [-19.5, 5.2, -5.2],
    [-11.8, 4.6, -7.0],
    [-2.5, 4.9, 1.5],
    [10.8, 2.2, 6.6],
    [11.4, 6.4, -10.5],
    [-9.8, 1.4, 9.0],
    [23.5, 3.8, -3.5],
  ].entries()) {
    const cg = new THREE.Group();
    const texIdx = (idx * 5 + Math.floor(Math.random() * 6)) % CLOUD_TEXTURE_URLS.length;
    const tex = getCloudTexture(texIdx);
    const baseTint = new THREE.Color(CLOUD_TINTS[idx % CLOUD_TINTS.length]!);
    const cMat = new THREE.MeshBasicMaterial({
      color: baseTint.clone(),
      map: tex ?? undefined,
      transparent: true,
      opacity: 0.72,
      fog: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const front = new THREE.Mesh(CLOUD_PLANE_GEO, cMat);
    const depth = new THREE.Mesh(CLOUD_PLANE_GEO, cMat);
    depth.position.set(0.35, -0.18, -0.25);
    depth.scale.set(0.84, 0.84, 1);
    cg.add(depth, front);
    const sc = 0.72 + (idx % 3) * 0.24;
    cg.scale.set(sc, sc, 1);
    cg.position.set(cx, cy, cz);
    cg.visible = Boolean(tex);
    if (!tex) {
      void preloadCloudTexture(CLOUD_TEXTURE_URLS[texIdx]!).then((loadedTex) => {
        if (!loadedTex) return;
        cMat.map = loadedTex;
        cMat.needsUpdate = true;
        cg.visible = true;
      });
    }
    scene.add(cg);
    cloudAgents.push({
      mesh: cg,
      mat: cMat,
      baseTint,
      isNightSparse: idx % 2 === 1,
      active: true,
      respawnTimer: 0,
      baseY: cy,
      speedMul: 0.82 + (idx % 3) * 0.22,
      phase: idx * 1.4,
    });
  }

  // 2. Build Six Dynamic Floating Islands + 24 Underside Thruster Sockets (`Thruster_Exhaust_Origin_*`) & Soft Contoured Downward Plumes
  const islandFlameOuterMat = new THREE.MeshBasicMaterial({
    color: 0xff8c2b,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const islandFlameCoreMat = new THREE.MeshBasicMaterial({
    color: 0xfff3b8,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Soft parabolic bell-drop plume veil (NO sharp geometric triangles!) tapering smoothly from bottom nozzle rim
  const plumeProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.01, -0.58),
    new THREE.Vector2(0.075, -0.46),
    new THREE.Vector2(0.145, -0.26),
    new THREE.Vector2(0.195, -0.06),
    new THREE.Vector2(0.175, 0.01),
  ];
  const thrusterPlumeGeo = new THREE.LatheGeometry(plumeProfile, 14);
  const thrusterThroatGeo = new THREE.SphereGeometry(0.18, 12, 8);
  thrusterThroatGeo.scale(1.0, 0.42, 1.0);
  const islandFilteredThrust = new Map<string, [number, number, number, number]>();

  // 3b. Weather Material Targets & 3D Precipitation Particle System
  const weatherTargets: Array<{
    mat: THREE.MeshStandardMaterial;
    baseColor: THREE.Color;
    isGrass: boolean;
    hasAtlasMap: boolean;
    seasonUniform?: { value: THREE.Color };
    mixUniform?: { value: number };
    variant: number;
  }> = [];
  let weatherVariantSeq = 0;
  const registerWeatherTargets = (root: THREE.Object3D, forceIsGrass = false) => {
    const clonedBySource = new Map<THREE.Material, THREE.Material>();
    root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh || !m.material) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const nm = `${obj.name || ''} ${m.name || ''}`.toLowerCase();
      if (/trunk|bark|wood|bench|plate|thruster|sign/.test(nm)) return;
      const nextMats: THREE.Material[] = [];
      let replaced = false;
      for (const rawMat of mats) {
        const cached = clonedBySource.get(rawMat);
        if (cached) {
          nextMats.push(cached);
          replaced = true;
          continue;
        }
        const std = rawMat as THREE.MeshStandardMaterial;
        if (std && std.isMeshStandardMaterial && std.color) {
          const c = std.color;
          const looksGreen = c.g > c.r * 1.07 && c.g >= c.b * 0.94 && c.g > 0.14;
          const matName = (std.name || '').toLowerCase();
          const hasMap = Boolean(std.map);
          const nameHint =
            /leaf|leaves|canopy|foliage|needle|bush|fern|shrub|moss|grass|top|tree_|plant_/.test(
              `${nm} ${matName}`
            );
          if (forceIsGrass || looksGreen || (hasMap && nameHint)) {
            const cloned = std.clone();
            clonedBySource.set(rawMat, cloned);
            if (hasMap && !forceIsGrass) {
              const sColUniform = { value: new THREE.Color(0x55aa44) };
              const sMixUniform = { value: 0.0 };
              const prevCompile = cloned.onBeforeCompile;
              cloned.onBeforeCompile = (shader, renderer) => {
                prevCompile?.call(cloned, shader, renderer);
                shader.uniforms.uSeasonFoliageColor = sColUniform;
                shader.uniforms.uSeasonMix = sMixUniform;
                shader.fragmentShader =
                  `uniform vec3 uSeasonFoliageColor;\nuniform float uSeasonMix;\n` +
                  shader.fragmentShader.replace(
                    '#include <map_fragment>',
                    `#include <map_fragment>
                    if (uSeasonMix > 0.01) {
                      float gMask = step(sampledDiffuseColor.r * 1.05, sampledDiffuseColor.g) * step(sampledDiffuseColor.b * 0.90, sampledDiffuseColor.g) * smoothstep(0.08, 0.22, sampledDiffuseColor.g);
                      if (gMask > 0.01) {
                        float shade = 0.52 + 0.65 * max(sampledDiffuseColor.g, sampledDiffuseColor.r);
                        diffuseColor.rgb = mix(diffuseColor.rgb, uSeasonFoliageColor * shade, uSeasonMix * gMask);
                      }
                    }`
                  );
              };
              cloned.needsUpdate = true;
              weatherTargets.push({
                mat: cloned,
                baseColor: cloned.color.clone(),
                isGrass: false,
                hasAtlasMap: true,
                seasonUniform: sColUniform,
                mixUniform: sMixUniform,
                variant: weatherVariantSeq++,
              });
            } else {
              weatherTargets.push({
                mat: cloned,
                baseColor: cloned.color.clone(),
                isGrass: forceIsGrass || /grass|moss|top/.test(`${nm} ${matName}`),
                hasAtlasMap: false,
                variant: weatherVariantSeq++,
              });
            }
            nextMats.push(cloned);
            replaced = true;
            continue;
          }
        }
        nextMats.push(rawMat);
      }
      if (replaced) {
        m.material = Array.isArray(m.material) ? nextMats : nextMats[0]!;
      }
    });
  };

  let curWeatherEnabled = false;
  let curWeatherMode: V3WeatherMode = 'fall';
  let curWeatherIntensity = 1.0;
  const _wBaseSky = new THREE.Color(0x88cedf);
  const _wNightSky = new THREE.Color(0x162447);
  const _wNightCloudTint = new THREE.Color(0x3a4d74);
  const _wSakuraNightPetal = new THREE.Color(0x91597e);
  const _wFallNightLeaf = new THREE.Color(0x6e3a1a);
  const _wSnowNightFlake = new THREE.Color(0x93adc9);
  const _wDayOcean = new THREE.Color(0x117e91);
  const _wNightOcean = new THREE.Color(0x0a2542);
  const _wRainSky = new THREE.Color(0x528191);
  const _wSakuraSky = new THREE.Color(0x95d4e5);
  const _wFallSky = new THREE.Color(0x83bfd1);
  const _wSnowSky = new THREE.Color(0xaad8e6);
  const _wFireflySky = new THREE.Color(0x3a647a);
  const _wSakuraShades = [new THREE.Color(0xf9a8d4), new THREE.Color(0xfbcfe8), new THREE.Color(0xf472b6)];
  const _wFallShades = [new THREE.Color(0xa16207), new THREE.Color(0xb45309), new THREE.Color(0xc2410c), new THREE.Color(0x7c2d12)];
  const _wRainCanopy = new THREE.Color(0x285e3a);
  const _wSnowCanopy = new THREE.Color(0xdbeafe);
  const _wFireflyCanopy = new THREE.Color(0x2d684c);
  const _wSakuraGrass = new THREE.Color(0x93be76);
  const _wFallGrass = new THREE.Color(0x9a8948);
  const _wRainGrass = new THREE.Color(0x366f43);
  const _wSnowGrass = new THREE.Color(0xdbeafe);

  const MAX_WEATHER_PARTICLES = 180;
  const weatherGeo = new THREE.BoxGeometry(0.06, 0.06, 0.02);
  const weatherMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const weatherInst = new THREE.InstancedMesh(weatherGeo, weatherMat, MAX_WEATHER_PARTICLES);
  weatherInst.frustumCulled = false;
  weatherInst.renderOrder = 14;
  weatherInst.visible = false;
  scene.add(weatherInst);

  interface WeatherDrop {
    x: number;
    y: number;
    z: number;
    vy: number;
    phase: number;
    scale: number;
  }
  const weatherDrops: WeatherDrop[] = Array.from({ length: MAX_WEATHER_PARTICLES }, (_, idx) => ({
    x: (Math.random() - 0.5) * 28,
    y: OCEAN_Y + Math.random() * 16,
    z: (Math.random() - 0.5) * 22,
    vy: 0.8 + (idx % 5) * 0.22,
    phase: Math.random() * Math.PI * 2,
    scale: 0.75 + Math.random() * 0.6,
  }));
  const _wCol = new THREE.Color();
  const _wScale = new THREE.Vector3();
  const _wQuat = new THREE.Quaternion();
  const _wPos = new THREE.Vector3();
  const _wMat = new THREE.Matrix4();
  const _wEuler = new THREE.Euler();

  for (const isl of POCKET_ISLANDS) {
    const grp = new THREE.Group();
    grp.position.set(isl.cx, isl.y, isl.cz);
    scene.add(grp);
    islandGroups.set(isl.id, grp);
    islandFilteredThrust.set(isl.id, [1.0, 1.0, 1.0, 1.0]);

    const islandMesh = clonePocketNode(WORLD_GLB, isl.nodeName);
    if (islandMesh) {
      grp.add(islandMesh);
      registerWeatherTargets(islandMesh, true);
      const mats: THREE.MeshStandardMaterial[] = [];
      const sockets: THREE.Object3D[] = [];
      const cones: THREE.Mesh[] = [];
      for (let k = 0; k < 4; k++) {
        const core =
          islandMesh.getObjectByName(`${isl.nodeName}_ThrusterCore_${k}`) ??
          islandMesh.getObjectByName(`ThrusterCore_${k}`);
        if (core && (core as THREE.Mesh).isMesh) {
          const mesh = core as THREE.Mesh;
          const clonedMat = (mesh.material as THREE.MeshStandardMaterial).clone();
          clonedMat.color.setHex(0xffab52);
          clonedMat.emissive.setHex(0xff6b1c);
          mesh.material = clonedMat;
          mats.push(clonedMat);
        }
        const sock =
          islandMesh.getObjectByName(`${isl.nodeName}_Thruster_Exhaust_Origin_${k}`) ??
          islandMesh.getObjectByName(`${isl.nodeName}_ThrusterExhaust_${k}`) ??
          islandMesh.getObjectByName(`ThrusterExhaust_${k}`);
        if (sock) {
          sockets.push(sock);
          // Contoured glowing throat inside recessed nozzle lip + smooth rounded downward exhaust veil
          const plumeVel = new THREE.Mesh(
            thrusterPlumeGeo,
            islandFlameOuterMat.clone()
          );
          const coreGlow = new THREE.Mesh(
            thrusterThroatGeo,
            islandFlameCoreMat.clone()
          );
          coreGlow.position.set(0, 0.02, 0);
          plumeVel.add(coreGlow);

          // Mounted in world space every frame at socket position pointing strictly downward (`-Y` gravity aligned)
          scene.add(plumeVel);
          cones.push(plumeVel);
        }
      }
      islandThrusterMats.set(isl.id, mats);
      islandExhaustSockets.set(isl.id, sockets);
      islandExhaustCones.set(isl.id, cones);
      const tLight = new THREE.PointLight(0xff8b2e, 0.55, 6.4, 1.75);
      tLight.position.set(0, -1.55, 0);
      grp.add(tLight);
      islandThrusterLights.set(isl.id, tLight);
    }
  }

  // 3. Attach 6 Blue Rectangular Pressure Plates + Contact Shadows + Plaques onto each Island Group
  for (const def of POCKET_PLATES as PocketPlateDef[]) {
    const parentGrp = islandGroups.get(def.islandId);
    if (!parentGrp) continue;

    const plObj = clonePocketNode(WORLD_GLB, def.nodeName);
    let padNode: THREE.Object3D | undefined;
    if (plObj) {
      plObj.position.set(def.localX, 0.0, def.localZ);
      parentGrp.add(plObj);
      padNode = plObj.getObjectByName('PlatePad') ?? undefined;
    }
    addContactShadow(parentGrp, def.localX, 0.0, def.localZ, 1.15, 0.45);

    const haloMat = new THREE.MeshBasicMaterial({
      color: def.accentHex,
      transparent: true,
      opacity: 0.30,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.96, 1.18, 28), haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(def.localX, 0.035, def.localZ);
    parentGrp.add(halo);
    plateHalos.set(def.id, haloMat);

    const captionSign = makePlateCaptionSign(
      `${def.shortcutNum}. ${def.shortLabel}`,
      def.accentHex,
      texturesToDispose
    );
    captionSign.position.set(def.localX, 0.0, def.localZ - 1.12);
    parentGrp.add(captionSign);

    plateSystem.bindVisuals(def.id, padNode, halo);
  }

  // 4. Minimalist Cozy Nature Props & Articulated Wildlife attached onto Dynamic Islands
  const addOnIsland = (
    islandId: string,
    url: string,
    lx: number,
    ly: number,
    lz: number,
    rotY = 0,
    scale = 1.0,
    windSway = false,
    shadowR = 0
  ) => {
    const parent = islandGroups.get(islandId);
    const m = clonePocketScene(url);
    if (!parent || !m) return null;
    m.position.set(lx, ly, lz);
    m.rotation.y = rotY;
    m.scale.setScalar(scale);
    if (windSway) attachFoliageWindShader(m, windTimeUniform, 0.048, true);
    registerWeatherTargets(m, false);
    parent.add(m);
    if (shadowR > 0) addContactShadow(parent, lx, ly, lz, shadowR, 0.55);
    return m;
  };

  const addAnimOnIsland = (
    islandId: string,
    url: string,
    lx: number,
    ly: number,
    lz: number,
    rotY = 0,
    scale = 1.0,
    clip?: string,
    windSway = false,
    shadowR = 0,
    pushToMixers = true
  ) => {
    const parent = islandGroups.get(islandId);
    const h = createPocketAnimatedInstance(url, clip);
    if (!parent || !h) return null;
    h.root.position.set(lx, ly, lz);
    h.root.rotation.y = rotY;
    h.root.scale.setScalar(scale);
    if (windSway) attachFoliageWindShader(h.root, windTimeUniform, 0.042, true);
    registerWeatherTargets(h.root, false);
    parent.add(h.root);
    if (shadowR > 0) addContactShadow(parent, lx, ly, lz, shadowR, 0.50);
    if (pushToMixers) mixers.push(h);
    return h;
  };

  // Island 1 (Profile — Single starting Robin, rooted Oak tree, Bunny + curated MistyStormRain flora)
  addAnimOnIsland('island_01_profile', '/models/v3_4/vegetation/tree_oak_animated.glb', -2.05, 0.0, -1.45, 0.4, 0.86, undefined, false, 0.85);
  const sign1 = addOnIsland('island_01_profile', '/models/v3_4/props/signpost.glb', -1.85, 0.0, 1.35, 0.5, 0.86, false, 0.40);
  let rabbit: PocketMixerHandle | null = null;
  let frog: THREE.Object3D | null = null;

  // Island 2 (Projects — Pine)
  addOnIsland('island_02_projects', '/models/v3_4/vegetation/tree_pine_medium_1.glb', -1.95, 0.0, -1.55, 0.3, 0.88, true, 0.82);

  // Island 4 (Education & Experience — Deep Recessed Pond + Apple tree)
  const pondObj = addOnIsland('island_04_education', '/models/v3_4/props/island4_pond_habitat.glb', POND_ISLAND4_LOCAL.x, 0.0, POND_ISLAND4_LOCAL.z, -0.35, 1.0, false, 0.0);
  const pondWaterMesh = pondObj?.getObjectByName('Pond_WaterSurface') ?? null;
  let pondSloshPitch = 0;
  let pondSloshRoll = 0;
  let pondSloshVPitch = 0;
  let pondSloshVRoll = 0;
  const _pondInvQuat = new THREE.Quaternion();
  const _pondTiltEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  addOnIsland('island_04_education', '/models/v3_4/vegetation/tree_apple.glb', 1.95, 0.0, -1.35, 0.6, 0.86, true, 0.80);

  // Island 5 (Skills & Achievements — Pine + Primary Waterfall)
  addOnIsland('island_05_skills', '/models/v3_4/vegetation/tree_pine_medium_1.glb', -1.95, 0.0, -1.35, -0.4, 0.88, true, 0.82);

  let detailFloraMounted = false;
  let detailCrittersMounted = false;
  const mountDetailCritters = () => {
    if (!rabbit) {
      rabbit = addAnimOnIsland('island_01_profile', '/models/v3_4/animals/rabbit_hop_animated.glb', -1.45, 0.0, 0.45, 0.8, 0.95, undefined, false, 0.35);
    }
    if (!frog) {
      frog = addOnIsland('island_04_education', '/models/v3_4/animals/frog.glb', POND_ISLAND4_LOCAL.x + 0.82, 0.02, POND_ISLAND4_LOCAL.z - 0.36, -0.7, 0.92, false, 0.22);
    }
    if (rabbit && frog) detailCrittersMounted = true;
  };
  mountDetailCritters();

  // 4B. Primary Single Volumetric Waterfall (Island 5 Polyfork Rock Cascade Outlet -> Sea Surface)
  const isl5Grp = islandGroups.get('island_05_skills');
  const wfDirLen = Math.hypot(WATERFALL_ISLAND5_LOCAL.outDirX, WATERFALL_ISLAND5_LOCAL.outDirZ) || 1;
  const wfDirX = WATERFALL_ISLAND5_LOCAL.outDirX / wfDirLen;
  const wfDirZ = WATERFALL_ISLAND5_LOCAL.outDirZ / wfDirLen;
  const wfYaw = Math.atan2(wfDirX, wfDirZ);

  const wfOutletMount = new THREE.Group();
  wfOutletMount.position.set(WATERFALL_ISLAND5_LOCAL.x, WATERFALL_ISLAND5_LOCAL.y, WATERFALL_ISLAND5_LOCAL.z);
  wfOutletMount.rotation.y = wfYaw;
  if (isl5Grp) {
    isl5Grp.add(wfOutletMount);
    const outletRock = clonePocketScene('/models/v3_4/environment/rock_cascade_outlet.glb');
    if (outletRock) {
      outletRock.position.set(0, -0.02, -0.18);
      outletRock.scale.setScalar(0.95);
      wfOutletMount.add(outletRock);
      addContactShadow(wfOutletMount, 0, 0, -0.18, 0.72, 0.45);
    }
  }

  // Anchor attached to outer spill lip of `rock_cascade_outlet.glb` so chute tracks Island 5 physics
  const wfLipAnchor = new THREE.Object3D();
  wfLipAnchor.position.set(0, 0.14, 0.34);
  wfOutletMount.add(wfLipAnchor);

  const waterfallTimeUniform = { value: 0 };
  const makeVolumetricWaterMat = (baseColor: number, opacity: number, speed: number, isCore: boolean) => {
    const mat = new THREE.MeshStandardMaterial({
      color: baseColor,
      roughness: isCore ? 0.22 : 0.14,
      metalness: 0.08,
      flatShading: false,
      transparent: !isCore,
      opacity,
      side: THREE.DoubleSide,
      depthWrite: isCore,
    });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWfTime = waterfallTimeUniform;
      shader.uniforms.uWfSpeed = { value: speed };
      shader.vertexShader =
        `uniform float uWfTime;\nvarying vec2 vWfUv;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vWfUv = uv;
          float wave = sin(uv.y * 16.0 - uWfTime * 2.2 + uv.x * 18.85) * 0.020 * smoothstep(0.05, 0.85, uv.y);
          transformed += normal * wave;`
        );
      shader.fragmentShader =
        `uniform float uWfTime;\nuniform float uWfSpeed;\nvarying vec2 vWfUv;\n` +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float s1 = smoothstep(0.46, 0.84, sin(vWfUv.x * 26.0 + vWfUv.y * 11.0 - uWfTime * (1.8 + uWfSpeed * 0.45)) * 0.5 + 0.5);
          float s2 = smoothstep(0.54, 0.90, sin(vWfUv.x * 42.0 - uWfTime * (2.5 + uWfSpeed * 0.45) + vWfUv.y * 17.0) * 0.5 + 0.5);
          float crestFoam = exp(-pow((vWfUv.y - 0.12) / 0.055, 2.0)) * 0.65;
          float seaFoam = smoothstep(0.84, 0.995, vWfUv.y) * 0.88;
          float foamMix = clamp(s1 * 0.30 + s2 * 0.28 + crestFoam + seaFoam, 0.0, ${isCore ? '0.45' : '0.88'});
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.94, 0.99, 1.0), foamMix);`
        );
    };
    return mat;
  };

  const wfCoreMat = makeVolumetricWaterMat(0x0f72a3, 1.0, 0.75, true);
  const wfOuterMat = makeVolumetricWaterMat(0x28b2d8, 0.84, 0.95, false);

  // Sculpted 3-Lobe Volumetric Waterfall Chute (rounded cross-section thickness in 3D, never flat paper strip!)
  const wfSegU = 14;
  const wfSegV = 28;
  const buildVolumetricChuteGeo = () => {
    const count = (wfSegV + 1) * (wfSegU + 1);
    const positions = new Float32Array(count * 3);
    const uvs = new Float32Array(count * 2);
    const indices: number[] = [];
    for (let iv = 0; iv <= wfSegV; iv++) {
      for (let iu = 0; iu <= wfSegU; iu++) {
        const idx = iv * (wfSegU + 1) + iu;
        uvs[idx * 2] = iu / wfSegU;
        uvs[idx * 2 + 1] = iv / wfSegV;
      }
    }
    for (let iv = 0; iv < wfSegV; iv++) {
      for (let iu = 0; iu < wfSegU; iu++) {
        const a = iv * (wfSegU + 1) + iu;
        const b = a + 1;
        const c = a + (wfSegU + 1);
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  };

  const wfCoreGeo = buildVolumetricChuteGeo();
  const wfOuterGeo = buildVolumetricChuteGeo();
  const wfCoreMesh = new THREE.Mesh(wfCoreGeo, wfCoreMat);
  const wfOuterMesh = new THREE.Mesh(wfOuterGeo, wfOuterMat);
  wfCoreMesh.frustumCulled = false;
  wfOuterMesh.frustumCulled = false;
  wfOuterMesh.castShadow = false;
  wfCoreMesh.castShadow = false;
  scene.add(wfCoreMesh, wfOuterMesh);

  const wfArcStart = new THREE.Vector3();
  const wfArcEnd = new THREE.Vector3();
  const wfOrthoX = wfDirZ;
  const wfOrthoZ = -wfDirX;

  const updatePrimaryWaterfallChute = (pLip: THREE.Vector3, pSea: THREE.Vector3) => {
    wfArcStart.copy(pLip);
    wfArcEnd.copy(pSea);
    const corePos = wfCoreGeo.getAttribute('position') as THREE.BufferAttribute;
    const outerPos = wfOuterGeo.getAttribute('position') as THREE.BufferAttribute;

    for (let iv = 0; iv <= wfSegV; iv++) {
      const v = iv / wfSegV;
      // Parabolic chute curve: spills cleanly outward across rocky lip (`0..0.22`) then drops down into sea (`0.22..1.0`)
      const hProg = Math.sin(Math.min(1.0, v * 1.18) * (Math.PI * 0.5));
      const vDrop = Math.pow(v, 1.56);
      const cx = THREE.MathUtils.lerp(pLip.x, pSea.x, hProg);
      const cz = THREE.MathUtils.lerp(pLip.z, pSea.z, hProg);
      const cy = THREE.MathUtils.lerp(pLip.y, pSea.y, vDrop);
      // Controlled uneven width tapering wider at plunge with 3 volumetric lobe ribs
      const halfW = 0.24 + v * 0.16 + Math.sin(v * 9.0) * 0.022;

      for (let iu = 0; iu <= wfSegU; iu++) {
        const u = iu / wfSegU; // 0..1 across width
        const uSigned = u * 2.0 - 1.0; // -1..+1
        const idx = iv * (wfSegU + 1) + iu;
        // 3 rounded water lobes + curved front volume depth (`volZ`) so edge-on camera angles see full cylinder thickness
        const lobes = Math.abs(Math.sin(u * Math.PI * 3.0)) * 0.065;
        const wrapCurve = Math.cos(uSigned * Math.PI * 0.45);
        const depthOut = wrapCurve * 0.13 + lobes;
        const depthIn = -wrapCurve * 0.05;

        const ox = cx + wfOrthoX * uSigned * halfW + wfDirX * depthOut;
        const oz = cz + wfOrthoZ * uSigned * halfW + wfDirZ * depthOut;
        outerPos.setXYZ(idx, ox, cy, oz);

        const kx = cx + wfOrthoX * uSigned * (halfW * 0.88) + wfDirX * (depthOut * 0.58 + depthIn * 0.42);
        const kz = cz + wfOrthoZ * uSigned * (halfW * 0.88) + wfDirZ * (depthOut * 0.58 + depthIn * 0.42);
        corePos.setXYZ(idx, kx, cy, kz);
      }
    }
    corePos.needsUpdate = true;
    outerPos.needsUpdate = true;
    wfCoreGeo.computeVertexNormals();
    wfOuterGeo.computeVertexNormals();
  };

  // Controlled gravity droplets falling cleanly inside the volumetric waterfall plume
  const WF_BEAD_COUNT = 28;
  const wfBeadGeo = new THREE.DodecahedronGeometry(0.075, 0);
  const wfBeadMat = new THREE.MeshStandardMaterial({
    color: 0xe6fbff,
    roughness: 0.16,
    metalness: 0.04,
    flatShading: true,
    transparent: true,
    opacity: 0.88,
  });
  const wfBeadInst = new THREE.InstancedMesh(wfBeadGeo, wfBeadMat, WF_BEAD_COUNT);
  wfBeadInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  wfBeadInst.frustumCulled = false;
  scene.add(wfBeadInst);
  const wfBeads = Array.from({ length: WF_BEAD_COUNT }, (_, bi) => ({
    t: (bi / WF_BEAD_COUNT) % 1.0,
    speed: 0.24 + (bi % 4) * 0.05,
    lat: ((bi % 5) / 4 - 0.5) * 0.34,
    size: 0.65 + (bi % 3) * 0.18,
  }));

  // Sea splash collar & low-poly churn foam puffs anchored strictly at `OCEAN_Y` impact spot
  const wfCollarMat = new THREE.MeshBasicMaterial({
    map: rippleTex,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const wfCollarMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8), wfCollarMat);
  wfCollarMesh.rotation.x = -Math.PI / 2;
  scene.add(wfCollarMesh);
  let wfWaveCrashVfx = waterVfxPool.createAttachedLoopSheet('waveCrash', 2.4, 1.8, 0.56, 26, false);
  if (wfWaveCrashVfx) scene.add(wfWaveCrashVfx.mesh);

  const wfFoamPuffs: Array<{ mesh: THREE.Mesh; phase: number; ox: number; oz: number }> = [];
  const wfFoamMat = new THREE.MeshStandardMaterial({ color: 0xf7ffff, roughness: 0.86, flatShading: true });
  const wfFoamGeo = new THREE.DodecahedronGeometry(0.17, 0);
  for (let p = 0; p < 7; p++) {
    const a = (p / 7) * Math.PI * 2;
    const fm = new THREE.Mesh(wfFoamGeo, wfFoamMat);
    scene.add(fm);
    wfFoamPuffs.push({ mesh: fm, phase: p * 1.05, ox: Math.cos(a) * 0.44, oz: Math.sin(a) * 0.44 });
  }

  let wfSplashAccum = 0;
  let wfRippleAccum = 0;

  // Island 6 (Resume & Contact Summit — Sculpted Maple Tree + Poly Molly Garden Rose Arch framing Bench_i6!)
  addOnIsland('island_06_resume', '/models/v3_4/vegetation/tree_maple_1.glb', -1.95, 0.0, -1.65, 0.5, 0.84, true, 0.82);
  const roseArch = addOnIsland('island_06_resume', '/models/v3_4/environment/garden_rose_arch.glb', 1.95, 0.0, -1.55, -0.70, 1.14, false, 0.72);
  if (roseArch) {
    // Gentle breeze sway strictly on climbing leaves & rose blooms of the arch
    attachFoliageWindShader(roseArch, windTimeUniform, 0.025, true);
  }

  // Hanging Vine Curtains & Short Hanging Vines (Tevy) anchored to dynamic island rims (clear of thrusters!)
  const attachHangingVineWind = (root: THREE.Object3D) => {
    root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const cloned = mats.map((src) => {
        if (!src) return src;
        const mat = src.clone();
        mat.onBeforeCompile = (shader) => {
          shader.uniforms.uWindTime = windTimeUniform;
          shader.vertexShader =
            `uniform float uWindTime;\n` +
            shader.vertexShader.replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>
              vec4 wRoot = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
              float hangDepth = clamp(-position.y / 3.8, 0.0, 1.2);
              float springDelay = hangDepth * hangDepth;
              float phase = uWindTime * 1.35 + wRoot.x * 1.7 + wRoot.z * 1.3 - hangDepth * 2.1;
              transformed.x += sin(phase) * 0.14 * springDelay;
              transformed.z += cos(phase * 0.82) * 0.09 * springDelay;`
            );
        };
        return mat;
      });
      m.material = Array.isArray(m.material) ? cloned : cloned[0]!;
    });
  };

  const vineSetups: Array<{
    islandId: string;
    placements: Array<{ angle: number; kind: 'curtain' | 'short'; scale: number }>;
  }> = [
    {
      islandId: 'island_06_resume',
      placements: [
        { angle: 1.02, kind: 'curtain', scale: 0.62 },
        { angle: 1.55, kind: 'curtain', scale: 0.56 },
        { angle: 2.08, kind: 'short', scale: 0.44 },
        { angle: 0.48, kind: 'short', scale: 0.48 },
        { angle: 2.75, kind: 'curtain', scale: 0.54 },
      ],
    },
    {
      islandId: 'island_05_skills',
      placements: [
        { angle: 0.35, kind: 'curtain', scale: 0.54 },
        { angle: 1.75, kind: 'short', scale: 0.42 },
        { angle: -0.25, kind: 'short', scale: 0.40 },
      ],
    },
    {
      islandId: 'island_04_education',
      placements: [
        { angle: 1.10, kind: 'curtain', scale: 0.58 },
        { angle: 1.72, kind: 'curtain', scale: 0.52 },
        { angle: 2.65, kind: 'short', scale: 0.42 },
      ],
    },
    {
      islandId: 'island_03_certifications',
      placements: [
        { angle: 1.48, kind: 'short', scale: 0.46 },
        { angle: 2.15, kind: 'short', scale: 0.42 },
      ],
    },
    {
      islandId: 'island_01_profile',
      placements: [
        { angle: 1.42, kind: 'short', scale: 0.40 },
        { angle: 2.05, kind: 'short', scale: 0.38 },
      ],
    },
  ];

  const vineBlossomGeo = new THREE.OctahedronGeometry(0.068, 0);
  const vineBlossomMats = [0xf46a79, 0xf6cc44, 0xc591f2, 0xff9a52].map(
    (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.62, flatShading: true })
  );

  const mountDetailVines = () => {
    for (const vs of vineSetups) {
      const islDef = POCKET_ISLANDS.find((i) => i.id === vs.islandId);
      const parentGrp = islandGroups.get(vs.islandId);
      if (!islDef || !parentGrp) continue;
      for (let vIdx = 0; vIdx < vs.placements.length; vIdx++) {
        const pl = vs.placements[vIdx]!;
        const a = pl.angle;
        const n = 1.0 + 0.072 * Math.sin(a * 3 + islDef.seed) + 0.036 * Math.cos(a * 5 - islDef.seed * 1.3);
        const vx = Math.cos(a) * islDef.rx * 0.90 * n;
        const vz = Math.sin(a) * islDef.rz * 0.90 * n;
        if (islDef.thrusters.some((th) => Math.hypot(vx - th.x, vz - th.z) < 0.98)) continue;
        if (vs.islandId === 'island_05_skills' && Math.hypot(vx - WATERFALL_ISLAND5_LOCAL.x, vz - WATERFALL_ISLAND5_LOCAL.z) < 1.15) continue;

        const url = pl.kind === 'curtain' ? '/models/v3_4/environment/vine_curtain.glb' : '/models/v3_4/environment/vine_short.glb';
        const vObj = clonePocketScene(url);
        if (!vObj) continue;
        vObj.position.set(vx, 0.02, vz);
        vObj.rotation.order = 'YXZ';
        vObj.rotation.set(0.16, Math.atan2(vx, vz), 0);
        vObj.scale.setScalar(pl.scale);
        const blossomCount = pl.kind === 'curtain' ? 5 : 3;
        for (let b = 0; b < blossomCount; b++) {
          const bMat = vineBlossomMats[(vIdx + b + Math.round(islDef.seed * 3)) % vineBlossomMats.length]!;
          const flower = new THREE.Mesh(vineBlossomGeo, bMat);
          flower.position.set(
            (b % 2 === 0 ? 1 : -1) * (0.10 + (b % 3) * 0.08),
            -0.22 - b * (pl.kind === 'curtain' ? 0.34 : 0.24),
            0.16 + (b % 2) * 0.08
          );
          flower.rotation.set(b * 0.6, b * 1.1, 0);
          vObj.add(flower);
        }
        attachHangingVineWind(vObj);
        parentGrp.add(vObj);
      }
    }
  };

  const mountDetailIslandFlora = () => {
    addOnIsland('island_01_profile', '/models/v3_4/environment/plant_bush_round.glb', -2.55, 0.0, -0.75, 0.6, 0.66, true, 0.45);
    addOnIsland('island_01_profile', '/models/v3_4/environment/plant_fern.glb', -1.52, 0.0, -1.92, 0.3, 0.85, true);
    addOnIsland('island_01_profile', '/models/v3_4/environment/plant_shrub_low.glb', 1.98, 0.0, -1.25, 0.8, 0.90, true, 0.35);

    addOnIsland('island_02_projects', '/models/v3_4/terrain/rock_mossy_1.glb', 1.95, 0.0, -1.25, 0.5, 0.72, false, 0.58);
    addOnIsland('island_02_projects', '/models/v3_4/environment/plant_fern.glb', 1.65, 0.0, 1.38, -0.4, 0.82, true);
    addOnIsland('island_02_projects', '/models/v3_4/environment/plant_shrub_low.glb', -2.35, 0.0, -0.82, 0.2, 0.82, true, 0.32);

    addOnIsland('island_03_certifications', '/models/v3_4/terrain/rock_mossy_1.glb', 1.85, 0.0, -1.55, -0.6, 0.80, false, 0.65);
    addOnIsland('island_03_certifications', '/models/v3_4/vegetation/mushrooms_cluster.glb', 1.55, 0.0, 1.32, 0.4, 0.95, true, 0.40);
    addOnIsland('island_03_certifications', '/models/v3_4/environment/plant_bush_round.glb', -2.18, 0.0, -1.22, -0.3, 0.62, true, 0.42);
    addOnIsland('island_03_certifications', '/models/v3_4/environment/plant_fern.glb', -1.62, 0.0, 1.36, 0.7, 0.84, true);

    addOnIsland('island_04_education', '/models/v3_4/vegetation/reeds_shore.glb', POND_ISLAND4_LOCAL.x - 0.72, 0.0, POND_ISLAND4_LOCAL.z - 0.44, 0.45, 0.55, true);
    addOnIsland('island_04_education', '/models/v3_4/vegetation/reeds_shore.glb', POND_ISLAND4_LOCAL.x + 0.68, 0.0, POND_ISLAND4_LOCAL.z + 0.48, -1.1, 0.52, true);
    addOnIsland('island_04_education', '/models/v3_4/environment/plant_shrub_low.glb', -1.78, 0.0, 1.25, -0.4, 0.88, true, 0.34);
    addOnIsland('island_04_education', '/models/v3_4/environment/plant_fern.glb', 0.82, 0.0, -1.85, 0.9, 0.82, true);

    addOnIsland('island_05_skills', '/models/v3_4/environment/plant_shrub_low.glb', -1.55, 0.0, 1.52, 0.3, 0.84, true, 0.32);

    addOnIsland('island_06_resume', '/models/v3_4/environment/plant_bush_round.glb', -2.42, 0.0, -0.68, 0.2, 0.64, true, 0.42);
    addOnIsland('island_06_resume', '/models/v3_4/environment/plant_fern.glb', 1.85, 0.0, 1.38, 0.3, 0.84, true);
  };

  if (clonePocketScene('/models/v3_4/environment/plant_fern.glb')) {
    detailFloraMounted = true;
    mountDetailIslandFlora();
    mountDetailVines();
  }

  // MistyStormRain Plant Sampler Instanced Grass (`plant_grass_tuft.glb`) + Daisies (`plant_daisy.glb`)
  // STRICTLY short, natural, restrained grass patches ONLY on Islands 1, 3, and 6 (ZERO on 2, 4, 5!)
  const jetWashUniform = { value: new THREE.Vector4(0, -100, 0, 0) };
  const buildFallbackTuftGeo = () => {
    const pos: number[] = [];
    const uvArr: number[] = [];
    for (let b = 0; b < 4; b++) {
      const ang = (b / 4) * Math.PI * 2 + 0.35;
      const w = 0.032;
      const h = 0.14 + (b % 3) * 0.04;
      const px = -Math.sin(ang) * w;
      const pz = Math.cos(ang) * w;
      pos.push(-px, 0, -pz, px, 0, pz, Math.cos(ang) * 0.05, h, Math.sin(ang) * 0.05);
      uvArr.push(0, 0, 1, 0, 0.5, 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
    geo.computeVertexNormals();
    return geo;
  };
  const extractedGrass = extractPocketMeshData('/models/v3_4/environment/plant_grass_tuft.glb');
  const grassTuftGeo = extractedGrass?.geometry ?? buildFallbackTuftGeo();
  const grassTuftMat = (extractedGrass?.material ?? new THREE.MeshStandardMaterial({ color: 0x62aa44, roughness: 0.88, side: THREE.DoubleSide })) as THREE.MeshStandardMaterial;
  weatherTargets.push({
    mat: grassTuftMat,
    baseColor: grassTuftMat.color.clone(),
    isGrass: true,
    hasAtlasMap: false,
    variant: weatherVariantSeq++,
  });
  grassTuftMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windTimeUniform;
    shader.uniforms.uJetWash = jetWashUniform;
    shader.vertexShader =
      `uniform float uWindTime;\nuniform vec4 uJetWash;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 instW = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float tipMask = smoothstep(0.02, 0.24, position.y);
        float breeze = sin(uWindTime * 2.3 + instW.x * 1.15 + instW.z * 0.94);
        transformed.x += breeze * 0.038 * tipMask;
        transformed.z += breeze * 0.018 * tipMask;
        if (uJetWash.w > 0.02) {
          float dy = uJetWash.y - instW.y;
          if (dy > -0.4 && dy < 4.0) {
            vec2 radial = instW.xz - uJetWash.xz;
            float rDist = length(radial);
            float hAtt = 1.0 - clamp(max(0.0, dy) / 4.0, 0.0, 1.0);
            float blastZone = (1.0 - smoothstep(0.1, 3.0, rDist)) * hAtt * uJetWash.w;
            if (blastZone > 0.01 && rDist > 0.01) {
              vec2 outDir = radial / rDist;
              float push = blastZone * (0.28 + 0.12 * sin(uWindTime * 22.0 + instW.x * 4.0));
              transformed.x += outDir.x * push * tipMask;
              transformed.z += outDir.y * push * tipMask;
              transformed.y *= (1.0 - blastZone * 0.52 * tipMask);
            }
          }
        }`
      );
  };

  const grassIslandMeshes: Array<{ id: string; mesh: THREE.InstancedMesh }> = [];
  const dM = new THREE.Matrix4();
  const dQ = new THREE.Quaternion();
  const dE = new THREE.Euler();
  const dP = new THREE.Vector3();
  const dS = new THREE.Vector3();

  const isSpotClearOnIsland = (
    islandId: string,
    lx: number,
    lz: number,
    plate: PocketPlateDef | undefined
  ) => {
    // Generous clear space around Pressure Plates, Spawn, Pond & Waterfall
    if (plate && Math.hypot(lx - plate.localX, lz - plate.localZ) < 1.48) return false;
    if (islandId === 'island_01_profile' && Math.hypot(lx - 0.9, lz - 1.25) < 0.72) return false;
    if (islandId === 'island_04_education' && Math.hypot(lx - POND_ISLAND4_LOCAL.x, lz - POND_ISLAND4_LOCAL.z) < 1.25) return false;
    if (islandId === 'island_05_skills' && Math.hypot(lx - WATERFALL_ISLAND5_LOCAL.x, lz - WATERFALL_ISLAND5_LOCAL.z) < 1.15) return false;
    for (const b of POCKET_BENCHES) {
      if (b.islandId === islandId && Math.hypot(lx - b.localX, lz - b.localZ) < 0.95) return false;
    }
    for (const pr of POCKET_PROP_COLLIDERS) {
      if (pr.islandId === islandId && Math.hypot(lx - pr.localX, lz - pr.localZ) < pr.radius + 0.42) return false;
    }
    return true;
  };

  for (const islDef of POCKET_ISLANDS) {
    // STRICT RULE: grass tufts ONLY on Islands 1, 3, and 6 — ZERO grass tufts on Islands 2, 4, or 5!
    if (!['island_01_profile', 'island_03_certifications', 'island_06_resume'].includes(islDef.id)) continue;
    const parentGrp = islandGroups.get(islDef.id);
    const plate = POCKET_PLATES.find((p) => p.islandId === islDef.id);
    if (!parentGrp) continue;

    // Lush natural clusters across Islands 1, 3 & 6 while keeping central pressure-plate paths open
    const targetCount = 260;
    const pts: Array<{ x: number; z: number; rotY: number; sc: number }> = [];
    for (let s = 0; s < targetCount * 5 && pts.length < targetCount; s++) {
      const ang = (s * 2.39996) + islDef.seed;
      const clumping = Math.sin(ang * 3.0 + islDef.seed) > -0.65;
      if (!clumping) continue;
      const rr = (0.42 + ((s * 23) % 50) / 100) * 0.92;
      const lx = Math.cos(ang) * islDef.rx * rr;
      const lz = Math.sin(ang) * islDef.rz * rr;
      if (!isSpotClearOnIsland(islDef.id, lx, lz, plate)) continue;
      pts.push({
        x: lx,
        z: lz,
        rotY: s * 1.37,
        sc: 0.70 + ((s * 37) % 100) / 240,
      });
    }
    const inst = new THREE.InstancedMesh(grassTuftGeo, grassTuftMat, pts.length);
    pts.forEach((pt, idx) => {
      dP.set(pt.x, -0.01, pt.z);
      dE.set(0, pt.rotY, 0);
      dQ.setFromEuler(dE);
      dS.setScalar(pt.sc);
      dM.compose(dP, dQ, dS);
      inst.setMatrixAt(idx, dM);
    });
    inst.instanceMatrix.needsUpdate = true;
    parentGrp.add(inst);
    grassIslandMeshes.push({ id: islDef.id, mesh: inst });
  }

  // Instanced MistyStormRain Daisies (`plant_daisy.glb`) + Curated Accent Blossoms
  const extractedDaisy = extractPocketMeshData('/models/v3_4/environment/plant_daisy.glb');
  const daisyGeo = extractedDaisy?.geometry ?? new THREE.OctahedronGeometry(0.08, 0);
  const daisyMat = (extractedDaisy?.material ?? new THREE.MeshStandardMaterial({ color: 0xfff8e6, roughness: 0.80 })) as THREE.MeshStandardMaterial;
  daisyMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windTimeUniform;
    shader.uniforms.uJetWash = jetWashUniform;
    shader.vertexShader =
      `uniform float uWindTime;\nuniform vec4 uJetWash;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 instW = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float tipMask = smoothstep(0.02, 0.25, position.y);
        float sway = sin(uWindTime * 2.1 + instW.x * 1.4 + instW.z * 1.1);
        transformed.x += sway * 0.036 * tipMask;
        transformed.z += sway * 0.018 * tipMask;`
      );
  };

  const daisyIslandMeshes: THREE.InstancedMesh[] = [];
  for (const islDef of POCKET_ISLANDS) {
    const parentGrp = islandGroups.get(islDef.id);
    const plate = POCKET_PLATES.find((p) => p.islandId === islDef.id);
    if (!parentGrp) continue;
    const maxDaisy = ['island_01_profile', 'island_03_certifications', 'island_06_resume'].includes(islDef.id) ? 10 : 5;
    const fPts: Array<{ x: number; z: number; rotY: number; sc: number }> = [];
    for (let s = 0; s < 60 && fPts.length < maxDaisy; s++) {
      const ang = (s * 2.39996) + islDef.seed * 3.1 + 0.7;
      const rr = (0.44 + ((s * 17) % 44) / 100) * 0.88;
      const lx = Math.cos(ang) * islDef.rx * rr;
      const lz = Math.sin(ang) * islDef.rz * rr;
      if (!isSpotClearOnIsland(islDef.id, lx, lz, plate)) continue;
      fPts.push({ x: lx, z: lz, rotY: s * 1.9, sc: 0.74 + ((s * 29) % 35) / 100 });
    }
    const dInst = new THREE.InstancedMesh(daisyGeo, daisyMat, fPts.length);
    fPts.forEach((fp, idx) => {
      dP.set(fp.x, -0.008, fp.z);
      dE.set(0, fp.rotY, 0);
      dQ.setFromEuler(dE);
      dS.setScalar(fp.sc);
      dM.compose(dP, dQ, dS);
      dInst.setMatrixAt(idx, dM);
    });
    dInst.instanceMatrix.needsUpdate = true;
    parentGrp.add(dInst);
    daisyIslandMeshes.push(dInst);
  }

  // Fallen Sakura Petal Carpets on Grass Islands (1, 3, 6) visible during Cherry Blossom Weather
  const sakuraPetalGeo = new THREE.PlaneGeometry(0.11, 0.08);
  sakuraPetalGeo.rotateX(-Math.PI / 2);
  const sakuraPetalMat = new THREE.MeshBasicMaterial({
    color: 0xf9a8d4,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
  });
  const sakuraPetalCarpets: THREE.InstancedMesh[] = [];
  const sakuraShadeColors = [new THREE.Color(0xf9a8d4), new THREE.Color(0xfbcfe8), new THREE.Color(0xf472b6)];
  for (const islDef of POCKET_ISLANDS) {
    if (!['island_01_profile', 'island_03_certifications', 'island_06_resume'].includes(islDef.id)) continue;
    const parentGrp = islandGroups.get(islDef.id);
    const plate = POCKET_PLATES.find((p) => p.islandId === islDef.id);
    if (!parentGrp) continue;
    const spPts: Array<{ x: number; z: number; rotY: number; sc: number }> = [];
    for (let s = 0; s < 220 && spPts.length < 75; s++) {
      const ang = s * 2.39996 + islDef.seed * 1.7;
      const rr = (0.30 + ((s * 19) % 62) / 100) * 0.90;
      const lx = Math.cos(ang) * islDef.rx * rr;
      const lz = Math.sin(ang) * islDef.rz * rr;
      if (!isSpotClearOnIsland(islDef.id, lx, lz, plate)) continue;
      spPts.push({ x: lx, z: lz, rotY: s * 1.13, sc: 0.72 + ((s * 23) % 55) / 100 });
    }
    const spInst = new THREE.InstancedMesh(sakuraPetalGeo, sakuraPetalMat, spPts.length);
    spPts.forEach((sp, idx) => {
      dP.set(sp.x, 0.012, sp.z);
      dE.set(0, sp.rotY, 0);
      dQ.setFromEuler(dE);
      dS.setScalar(sp.sc);
      dM.compose(dP, dQ, dS);
      spInst.setMatrixAt(idx, dM);
      spInst.setColorAt(idx, sakuraShadeColors[idx % sakuraShadeColors.length]!);
    });
    spInst.instanceMatrix.needsUpdate = true;
    if (spInst.instanceColor) spInst.instanceColor.needsUpdate = true;
    spInst.visible = false;
    parentGrp.add(spInst);
    sakuraPetalCarpets.push(spInst);
  }

  // Keep alias variables cleanly aligned for butterfly patrol & dispose
  const butterflies: Array<{
    root: THREE.Group;
    wingL: THREE.Mesh;
    wingR: THREE.Mesh;
    cx: number;
    cz: number;
    baseY: number;
    radius: number;
    phase: number;
    speed: number;
  }> = [];
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([0, 0, -0.03, 0.085, 0.01, -0.055, 0.065, 0.0, 0.045, 0, 0, 0.03], 3)
  );
  wingGeo.setIndex([0, 1, 2, 0, 2, 3]);
  wingGeo.computeVertexNormals();
  for (const [bIdx, bc] of [
    { islandId: 'island_01_profile', cx: 1.55, cz: -1.10, color: 0xf9cf52, speed: 1.15 },
    { islandId: 'island_03_certifications', cx: -1.35, cz: 1.15, color: 0xf48697, speed: 1.05 },
    { islandId: 'island_04_education', cx: -1.35, cz: 1.05, color: 0x80c5ff, speed: 1.08 },
    { islandId: 'island_06_resume', cx: 1.65, cz: -1.20, color: 0xfff3b0, speed: 0.92 },
  ].entries()) {
    const parentGrp = islandGroups.get(bc.islandId);
    if (!parentGrp) continue;
    const bfMat = new THREE.MeshBasicMaterial({ color: bc.color, side: THREE.DoubleSide });
    const root = new THREE.Group();
    const wL = new THREE.Mesh(wingGeo, bfMat);
    const wR = new THREE.Mesh(wingGeo, bfMat);
    wR.scale.x = -1;
    root.add(wL, wR);
    parentGrp.add(root);
    butterflies.push({
      root,
      wingL: wL,
      wingR: wR,
      cx: bc.cx,
      cz: bc.cz,
      baseY: 0.48 + (bIdx % 2) * 0.14,
      radius: 0.45 + (bIdx % 2) * 0.16,
      phase: bIdx * 1.45,
      speed: bc.speed,
    });
  }

  // Interactable Cozy Benches on Islands 1, 5 & 6 (`POCKET_BENCHES`) using authored Blender Anchors
  const benchSeats = new Map<
    string,
    {
      def: PocketBenchDef;
      footNode: THREE.Object3D;
      exitNode: THREE.Object3D;
      ringMat: THREE.MeshBasicMaterial;
    }
  >();
  for (const bDef of POCKET_BENCHES) {
    const parent = islandGroups.get(bDef.islandId);
    if (!parent) continue;
    const benchMesh = addOnIsland(bDef.islandId, '/models/v3_4/props/bench.glb', bDef.localX, 0.0, bDef.localZ, bDef.rotY, 0.86, false, 0.52);

    const authoredSeat = benchMesh?.getObjectByName('Bench_SeatAnchor');
    const authoredExit = benchMesh?.getObjectByName('Bench_ExitAnchor');

    // Align character root directly below `Bench_SeatAnchor` at floor level (`y=0`) so `Sit` pelvis sits flush atop wood slats (`0.43m`) & shoes rest cleanly on grass
    const footAnchor = new THREE.Object3D();
    const exitAnchor = new THREE.Object3D();
    if (benchMesh && authoredSeat) {
      footAnchor.position.set(authoredSeat.position.x, 0.0, authoredSeat.position.z);
      exitAnchor.position.copy(
        authoredExit ? authoredExit.position : new THREE.Vector3(0.0, 0.0, 0.78)
      );
      benchMesh.add(footAnchor);
      benchMesh.add(exitAnchor);
    } else {
      footAnchor.position.set(bDef.localX, 0.0, bDef.localZ);
      footAnchor.rotation.y = bDef.rotY;
      exitAnchor.position.set(bDef.localX + Math.sin(bDef.rotY) * 0.72, 0.0, bDef.localZ + Math.cos(bDef.rotY) * 0.72);
      exitAnchor.rotation.y = bDef.rotY;
      parent.add(footAnchor, exitAnchor);
    }

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffeb7a,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.76, 26), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(bDef.localX, 0.032, bDef.localZ);
    parent.add(ring);
    benchSeats.set(bDef.id, { def: bDef, footNode: footAnchor, exitNode: exitAnchor, ringMat });
  }

  // Shared Central Wildlife Ecosystem Population Manager (Islands 1, 2 & 4 — max 5 per species)
  const wildlifeMgr = new WildlifePopulationManager(
    islandGroups.get('island_01_profile') ?? null,
    islandGroups.get('island_02_projects') ?? null,
    islandGroups.get('island_04_education') ?? null
  );

  // 4C. Six Island Night/Day Light Fixtures + Night Starfield, Shooting Comets & Light Moths
  const fixtureDisposables: Array<{ dispose: () => void }> = [];
  const trackFix = <T extends { dispose: () => void }>(res: T): T => {
    fixtureDisposables.push(res);
    return res;
  };
  const nightLights: Array<{
    light: THREE.PointLight;
    baseIntensity: number;
    flameMesh?: THREE.Object3D;
    glassMat?: THREE.MeshStandardMaterial;
    dayEmissiveHex: number;
    dayEmissiveInt: number;
    nightEmissiveHex: number;
    nightEmissiveInt: number;
    phase: number;
    swayTarget?: THREE.Object3D;
  }> = [];
  const islandLightAnchors: THREE.Object3D[] = [];
  let isl6CampfireAnchor: THREE.Object3D | null = null;
  let dayEmberAccum = 0;

  const woodDarkMat = trackFix(new THREE.MeshStandardMaterial({ color: 0x3b281c, roughness: 0.92 }));
  const stoneMat = trackFix(new THREE.MeshStandardMaterial({ color: 0x62666d, roughness: 0.90 }));
  const ironMat = trackFix(new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.72, metalness: 0.35 }));
  const ropeMat = trackFix(new THREE.MeshStandardMaterial({ color: 0x8f744c, roughness: 0.92 }));
  const flameMatBase = trackFix(
    new THREE.MeshBasicMaterial({ color: 0xffa630, transparent: true, opacity: 0.92, toneMapped: false })
  );
  const flameCoreMat = trackFix(
    new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.95, toneMapped: false })
  );

  const buildFlameTip = (scale = 1.0): THREE.Group => {
    const fg = new THREE.Group();
    const outer = new THREE.Mesh(trackFix(new THREE.ConeGeometry(0.08 * scale, 0.24 * scale, 7)), flameMatBase);
    outer.position.y = 0.11 * scale;
    const inner = new THREE.Mesh(trackFix(new THREE.ConeGeometry(0.042 * scale, 0.14 * scale, 6)), flameCoreMat);
    inner.position.y = 0.08 * scale;
    fg.add(outer, inner);
    fg.visible = false;
    return fg;
  };

  // Fixture 1: Island 1 — Charred Burnt Torch beside stone/behind bench
  {
    const p1 = islandGroups.get('island_01_profile');
    if (p1) {
      const grp = new THREE.Group();
      grp.position.set(2.38, 0.0, 0.62);
      const rock = new THREE.Mesh(trackFix(new THREE.DodecahedronGeometry(0.22, 0)), stoneMat);
      rock.scale.set(1.2, 0.65, 1.0);
      rock.position.set(0.20, 0.09, -0.14);
      rock.castShadow = true;
      const pole = new THREE.Mesh(trackFix(new THREE.CylinderGeometry(0.036, 0.045, 0.54, 7)), woodDarkMat);
      pole.position.y = 0.27;
      pole.castShadow = true;
      const cup = new THREE.Mesh(trackFix(new THREE.CylinderGeometry(0.078, 0.048, 0.10, 7)), ironMat);
      cup.position.y = 0.55;
      const charHead = new THREE.Mesh(trackFix(new THREE.DodecahedronGeometry(0.055, 0)), ironMat);
      charHead.position.y = 0.61;
      const flame = buildFlameTip(0.88);
      flame.position.y = 0.60;
      const light = new THREE.PointLight(0xff9f40, 0, 7.6, 1.6);
      light.position.y = 0.78;
      grp.add(rock, pole, cup, charHead, flame, light);
      p1.add(grp);
      islandLightAnchors.push(light);
      nightLights.push({
        light,
        baseIntensity: 2.35,
        flameMesh: flame,
        dayEmissiveHex: 0x111111,
        dayEmissiveInt: 0,
        nightEmissiveHex: 0xffa630,
        nightEmissiveInt: 1.0,
        phase: 0.4,
      });
    }
  }

  // Helper for rustic Iron & Glass Post/Ground/Hanging Lanterns (Islands 2, 3, 4)
  const makeLanternBody = (scale = 1.0) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(trackFix(new THREE.CylinderGeometry(0.08 * scale, 0.07 * scale, 0.18 * scale, 6)), ironMat);
    const glassMat = trackFix(
      new THREE.MeshStandardMaterial({
        color: 0xd6d3c4,
        roughness: 0.42,
        emissive: 0x000000,
        emissiveIntensity: 0,
      })
    );
    const glass = new THREE.Mesh(trackFix(new THREE.CylinderGeometry(0.068 * scale, 0.062 * scale, 0.13 * scale, 6)), glassMat);
    const cap = new THREE.Mesh(trackFix(new THREE.ConeGeometry(0.11 * scale, 0.09 * scale, 6)), ironMat);
    cap.position.y = 0.12 * scale;
    body.visible = false;
    g.add(glass, cap);
    return { g, glassMat };
  };

  // Fixture 2: Island 2 — Wooden Post Lantern between Pine tree and central path/nest
  {
    const p2 = islandGroups.get('island_02_projects');
    if (p2) {
      const grp = new THREE.Group();
      grp.position.set(-0.96, 0.0, -1.48);
      const post = new THREE.Mesh(trackFix(new THREE.CylinderGeometry(0.038, 0.046, 0.72, 6)), woodDarkMat);
      post.position.y = 0.36;
      post.castShadow = true;
      const arm = new THREE.Mesh(trackFix(new THREE.BoxGeometry(0.24, 0.045, 0.045)), woodDarkMat);
      arm.position.set(0.09, 0.70, 0);
      const { g: lan, glassMat } = makeLanternBody(0.96);
      lan.position.set(0.19, 0.56, 0);
      const light = new THREE.PointLight(0xffb554, 0, 7.6, 1.6);
      light.position.set(0.19, 0.58, 0);
      grp.add(post, arm, lan, light);
      p2.add(grp);
      islandLightAnchors.push(light);
      nightLights.push({
        light,
        baseIntensity: 2.25,
        glassMat,
        dayEmissiveHex: 0x000000,
        dayEmissiveInt: 0,
        nightEmissiveHex: 0xffc66e,
        nightEmissiveInt: 2.1,
        phase: 1.5,
      });
    }
  }

  // Fixture 3: Island 3 — Small Iron Lantern beside mossy boulder
  {
    const p3 = islandGroups.get('island_03_certifications');
    if (p3) {
      const grp = new THREE.Group();
      grp.position.set(1.22, 0.0, -1.08);
      const base = new THREE.Mesh(trackFix(new THREE.CylinderGeometry(0.095, 0.11, 0.05, 6)), stoneMat);
      base.position.y = 0.025;
      const { g: lan, glassMat } = makeLanternBody(0.84);
      lan.position.y = 0.13;
      const light = new THREE.PointLight(0xffbe63, 0, 7.2, 1.6);
      light.position.y = 0.22;
      grp.add(base, lan, light);
      p3.add(grp);
      islandLightAnchors.push(light);
      nightLights.push({
        light,
        baseIntensity: 2.05,
        glassMat,
        dayEmissiveHex: 0x000000,
        dayEmissiveInt: 0,
        nightEmissiveHex: 0xffca7a,
        nightEmissiveInt: 1.95,
        phase: 2.6,
      });
    }
  }

  // Fixture 4: Island 4 — Hanging Lantern beneath Apple Tree bough
  {
    const p4 = islandGroups.get('island_04_education');
    if (p4) {
      const grp = new THREE.Group();
      grp.position.set(1.48, 0.96, -1.05);
      const hanger = new THREE.Group();
      const cord = new THREE.Mesh(trackFix(new THREE.CylinderGeometry(0.014, 0.014, 0.34, 5)), ropeMat);
      cord.position.y = -0.17;
      const { g: lan, glassMat } = makeLanternBody(0.92);
      lan.position.y = -0.38;
      const light = new THREE.PointLight(0xffb85c, 0, 7.6, 1.6);
      light.position.y = -0.38;
      hanger.add(cord, lan, light);
      grp.add(hanger);
      p4.add(grp);
      islandLightAnchors.push(light);
      nightLights.push({
        light,
        baseIntensity: 2.25,
        glassMat,
        dayEmissiveHex: 0x000000,
        dayEmissiveInt: 0,
        nightEmissiveHex: 0xffc66e,
        nightEmissiveInt: 2.1,
        phase: 3.7,
        swayTarget: hanger,
      });
    }
  }

  // Fixture 5: Island 5 — Subtle Rock Cascade Crystal (muted by day, luminous teal at night!)
  {
    const p5 = islandGroups.get('island_05_skills');
    if (p5) {
      const grp = new THREE.Group();
      grp.position.set(WATERFALL_ISLAND5_LOCAL.x + 0.34, 0.16, WATERFALL_ISLAND5_LOCAL.z - 0.18);
      const cMat = trackFix(
        new THREE.MeshStandardMaterial({
          color: 0x3b6e6c,
          roughness: 0.35,
          emissive: 0x2dd4bf,
          emissiveIntensity: 0.04,
        })
      );
      const crystal = new THREE.Mesh(trackFix(new THREE.OctahedronGeometry(0.14, 0)), cMat);
      crystal.scale.set(0.85, 1.45, 0.85);
      crystal.rotation.z = 0.22;
      const light = new THREE.PointLight(0x5eead4, 0, 6.8, 1.6);
      light.position.y = 0.24;
      grp.add(crystal, light);
      p5.add(grp);
      islandLightAnchors.push(light);
      nightLights.push({
        light,
        baseIntensity: 1.95,
        glassMat: cMat,
        dayEmissiveHex: 0x134e4a,
        dayEmissiveInt: 0.05,
        nightEmissiveHex: 0x5eead4,
        nightEmissiveInt: 1.85,
        phase: 4.8,
      });
    }
  }

  // Fixture 6: Island 6 — Campfire (Extinguished charred ember + slow smoke wisps by day -> Warm blaze at night!)
  {
    const p6 = islandGroups.get('island_06_resume');
    if (p6) {
      const grp = new THREE.Group();
      grp.position.set(1.24, 0.0, -1.16);
      for (let s = 0; s < 7; s++) {
        const a = (s / 7) * Math.PI * 2;
        const st = new THREE.Mesh(trackFix(new THREE.DodecahedronGeometry(0.085, 0)), stoneMat);
        st.position.set(Math.cos(a) * 0.27, 0.05, Math.sin(a) * 0.27);
        st.scale.set(1.1, 0.68, 0.9);
        st.castShadow = true;
        grp.add(st);
      }
      for (let l = 0; l < 3; l++) {
        const log = new THREE.Mesh(trackFix(new THREE.CylinderGeometry(0.042, 0.048, 0.40, 6)), woodDarkMat);
        log.position.y = 0.045;
        log.rotation.z = Math.PI / 2 - 0.14;
        log.rotation.y = (l * Math.PI) / 3;
        grp.add(log);
      }
      const emberMat = trackFix(
        new THREE.MeshStandardMaterial({
          color: 0x291a16,
          roughness: 0.88,
          emissive: 0xff5a1f,
          emissiveIntensity: 0.38,
        })
      );
      const emberBed = new THREE.Mesh(trackFix(new THREE.CylinderGeometry(0.16, 0.18, 0.04, 8)), emberMat);
      emberBed.position.y = 0.025;
      const fireFlame = new THREE.Group();
      const f1 = buildFlameTip(1.25);
      f1.visible = true;
      const f2 = buildFlameTip(0.85);
      f2.visible = true;
      f2.position.set(0.07, 0.01, -0.05);
      const f3 = buildFlameTip(0.80);
      f3.visible = true;
      f3.position.set(-0.07, 0.01, 0.05);
      fireFlame.add(f1, f2, f3);
      fireFlame.position.y = 0.04;
      fireFlame.visible = false;

      const light = new THREE.PointLight(0xff7d29, 0, 8.6, 1.5);
      light.position.y = 0.45;
      grp.add(emberBed, fireFlame, light);
      p6.add(grp);
      isl6CampfireAnchor = emberBed;
      islandLightAnchors.push(light);
      nightLights.push({
        light,
        baseIntensity: 2.75,
        flameMesh: fireFlame,
        glassMat: emberMat,
        dayEmissiveHex: 0xff4500,
        dayEmissiveInt: 0.38,
        nightEmissiveHex: 0xff7b29,
        nightEmissiveInt: 2.2,
        phase: 5.9,
      });
    }
  }

  // Night Sky Starfield + Shooting Comets + Glowing Night Moths
  const STAR_COUNT = 260;
  const starGeo = trackFix(new THREE.BufferGeometry());
  const starPosArr = new Float32Array(STAR_COUNT * 3);
  for (let i = 0; i < STAR_COUNT; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = 0.14 + Math.random() * 1.12;
    const r = 74 + Math.random() * 18;
    starPosArr[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
    starPosArr[i * 3 + 1] = Math.max(4.5, Math.sin(phi) * r);
    starPosArr[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r - 12;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPosArr, 3));
  const starMat = trackFix(
    new THREE.PointsMaterial({
      color: 0xe6f0ff,
      size: 0.55,
      transparent: true,
      opacity: 0.88,
      fog: false,
      depthWrite: false,
    })
  );
  const starPoints = new THREE.Points(starGeo, starMat);
  starPoints.visible = false;
  scene.add(starPoints);

  const cometGroup = new THREE.Group();
  const cometHead = new THREE.Mesh(
    trackFix(new THREE.SphereGeometry(0.14, 8, 6)),
    trackFix(new THREE.MeshBasicMaterial({ color: 0xf8fafc, toneMapped: false, fog: false }))
  );
  const cometTailMat = trackFix(
    new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.72, toneMapped: false, fog: false, side: THREE.DoubleSide })
  );
  const cometTail = new THREE.Mesh(trackFix(new THREE.ConeGeometry(0.09, 2.4, 6)), cometTailMat);
  cometTail.rotation.z = Math.PI / 2;
  cometTail.position.x = -1.2;
  cometGroup.add(cometHead, cometTail);
  cometGroup.visible = false;
  scene.add(cometGroup);
  let cometCooldown = 3.2;
  let cometProgress = -1;
  const cometStart = new THREE.Vector3();
  const cometEnd = new THREE.Vector3();

  const MOTH_COUNT = 18;
  const mothGeo = trackFix(new THREE.PlaneGeometry(0.085, 0.055));
  const mothMat = trackFix(
    new THREE.MeshBasicMaterial({ color: 0xfef3c7, side: THREE.DoubleSide, transparent: true, opacity: 0.86, toneMapped: false })
  );
  const mothInst = new THREE.InstancedMesh(mothGeo, mothMat, MOTH_COUNT);
  mothInst.frustumCulled = false;
  mothInst.visible = false;
  scene.add(mothInst);
  const mothSpecs = Array.from({ length: MOTH_COUNT }, (_, i) => ({
    anchorIdx: i % Math.max(1, islandLightAnchors.length),
    radius: 0.24 + (i % 4) * 0.11,
    speed: 2.2 + (i % 5) * 0.55,
    phase: i * 1.37,
    yBias: (i % 3) * 0.11 - 0.06,
  }));

  // 5. Natural Layered Jetpack Exhaust Plumes (Amber Outer Teardrop + White Core)
  const jetFlameProfile = [
    new THREE.Vector2(0.004, -0.44),
    new THREE.Vector2(0.042, -0.30),
    new THREE.Vector2(0.072, -0.14),
    new THREE.Vector2(0.054, -0.02),
    new THREE.Vector2(0.022, 0.01),
  ];
  const jetConeGeo = new THREE.LatheGeometry(jetFlameProfile, 12);
  const jetInnerCoreGeo = trackFix(new THREE.LatheGeometry(
    jetFlameProfile.map((p) => new THREE.Vector2(p.x * 0.52, p.y * 0.58)),
    10
  ));
  const jetConeMatL = new THREE.MeshBasicMaterial({
    color: 0xff8a24,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const jetConeMatR = jetConeMatL.clone();
  const jetCoreMat = trackFix(
    new THREE.MeshBasicMaterial({ color: 0xfff8cf, transparent: true, opacity: 0.92, depthWrite: false, toneMapped: false })
  );
  const jetConeMeshL = new THREE.Mesh(jetConeGeo, jetConeMatL);
  jetConeMeshL.add(new THREE.Mesh(jetInnerCoreGeo, jetCoreMat));
  const jetConeMeshR = new THREE.Mesh(jetConeGeo, jetConeMatR);
  jetConeMeshR.add(new THREE.Mesh(jetInnerCoreGeo, jetCoreMat));
  jetConeMeshL.visible = false;
  jetConeMeshR.visible = false;
  scene.add(jetConeMeshL, jetConeMeshR);
  const jetpackPointLight = new THREE.PointLight(0xff9b38, 0, 8.8, 1.55);
  scene.add(jetpackPointLight);
  let jetSmokeAccum = 0;

  // 6. Pooled Non-Colliding Instanced Particle Plumes (Island Thrusters + Jetpack Exhaust + Sun Motes)
  const MAX_PARTICLES = 420;
  const pGeo = new THREE.DodecahedronGeometry(0.088, 1);
  const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78 });
  const pMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
  pMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  pMesh.frustumCulled = false;
  scene.add(pMesh);

  const particles: PlumeParticle[] = Array.from({ length: MAX_PARTICLES }, () => ({
    alive: false,
    life: 0,
    maxLife: 0.4,
    px: 0,
    py: 0,
    pz: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    baseScale: 1,
    kind: 'island',
  }));
  let pCursor = 0;

  const _colorIsland = new THREE.Color(0xff7824);
  const _colorIslandBoost = new THREE.Color(0xfff19c);
  const _colorJet = new THREE.Color(0xffb443);
  const _colorJetHot = new THREE.Color(0xfff2a6);
  const _colorSmoke = new THREE.Color(0xe2ded6);
  const _colorMote = new THREE.Color(0xfbfbe2);
  const _colorDroplet = new THREE.Color(0xdcfbff);
  const _colorMist = new THREE.Color(0xeefdff);
  const _colorFoam = new THREE.Color(0xffffff);
  const _colorGrass = new THREE.Color(0x64b344);
  const _tmpCol = new THREE.Color();
  const _tmpMat = new THREE.Matrix4();
  const _tmpPos = new THREE.Vector3();
  const _tmpQuat = new THREE.Quaternion();
  const _tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const _tmpScale = new THREE.Vector3();
  const _downVec = new THREE.Vector3();

  const spawnParticle = (
    px: number,
    py: number,
    pz: number,
    vx: number,
    vy: number,
    vz: number,
    maxLife: number,
    baseScale: number,
    kind: 'island' | 'jetpack' | 'smoke' | 'mote' | 'droplet' | 'mist' | 'foam' | 'grass_fleck',
    hotness = 0
  ) => {
    const slot = particles[pCursor]!;
    pMesh.setColorAt(
      pCursor,
      kind === 'jetpack'
        ? _tmpCol.copy(_colorJet).lerp(_colorJetHot, hotness)
        : kind === 'smoke'
          ? _tmpCol.copy(_colorSmoke).lerp(_colorFoam, Math.min(1, hotness))
          : kind === 'mote'
            ? _colorMote
            : kind === 'droplet'
              ? _colorDroplet
              : kind === 'mist'
                ? _colorMist
                : kind === 'foam'
                  ? _colorFoam
                  : kind === 'grass_fleck'
                    ? _colorGrass
                    : _tmpCol.copy(_colorIsland).lerp(_colorIslandBoost, Math.min(1, hotness))
    );
    pCursor = (pCursor + 1) % MAX_PARTICLES;
    slot.alive = true;
    slot.life = 0;
    slot.maxLife = maxLife;
    slot.px = px;
    slot.py = py;
    slot.pz = pz;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.baseScale = baseScale;
    slot.kind = kind;
  };

  const spawnOceanSplash = (
    x: number,
    z: number,
    scale = 1.0,
    yOverride?: number,
    kind: SplashEffectKind = 'player_entry'
  ) => {
    const ry = yOverride ?? OCEAN_Y + 0.14;
    const ringCount = kind === 'pond_wake' || kind === 'waterfall' ? 1 : 2;
    for (let r = 0; r < ringCount; r++) {
      const rp = oceanRipples[rippleCursor]!;
      rippleCursor = (rippleCursor + 1) % oceanRipples.length;
      rp.alive = true;
      rp.age = -r * 0.16;
      rp.maxAge = (kind === 'waterfall' ? 1.55 : 1.35 + r * 0.35) * Math.max(0.55, scale);
      rp.maxScale = (kind === 'waterfall' ? 3.2 : 4.2 + r * 1.4) * scale;
      rp.mesh.position.set(x, ry + r * 0.012, z);
      rp.mesh.scale.setScalar(0.35 * Math.max(0.45, scale));
      rp.mat.opacity = 0;
      rp.mesh.visible = true;
    }

    if (kind === 'player_entry') {
      waterVfxPool.spawnBurst('splash', x, ry + 0.72, z, 2.2 * scale, 0.90, 32);
      waterVfxPool.spawnBurst('bubbles', x, ry - 0.35, z, 1.5 * scale, 0.72, 28);
      // Wide heavy plunge crown + droplets + foam collar
      for (let d = 0; d < 18; d++) {
        const ang = (d / 18) * Math.PI * 2 + Math.random() * 0.25;
        const radialSpd = (1.8 + Math.random() * 2.2) * scale;
        spawnParticle(
          x + Math.cos(ang) * 0.22,
          ry + 0.04,
          z + Math.sin(ang) * 0.22,
          Math.cos(ang) * radialSpd,
          (3.6 + Math.random() * 2.9) * scale,
          Math.sin(ang) * radialSpd,
          0.60 + Math.random() * 0.25,
          0.68 * scale,
          d % 3 === 0 ? 'foam' : 'droplet',
          0
        );
      }
    } else if (kind === 'kraken_emerge') {
      waterVfxPool.spawnBurst('splash', x, ry + 0.65, z, 1.85 * scale, 0.84, 30);
      waterVfxPool.spawnBurst('bubbles', x, ry - 0.25, z, 1.35 * scale, 0.70, 26);
      // Upward vertical breach spray + buoyant froth
      for (let d = 0; d < 14; d++) {
        const ang = (d / 14) * Math.PI * 2 + Math.random() * 0.3;
        const radialSpd = (1.0 + Math.random() * 1.5) * scale;
        spawnParticle(
          x + Math.cos(ang) * 0.20,
          ry + 0.06,
          z + Math.sin(ang) * 0.20,
          Math.cos(ang) * radialSpd,
          (3.8 + Math.random() * 2.4) * scale,
          Math.sin(ang) * radialSpd,
          0.56 + Math.random() * 0.24,
          0.62 * scale,
          d % 2 === 0 ? 'foam' : 'droplet',
          0
        );
      }
    } else if (kind === 'kraken_retract') {
      waterVfxPool.spawnBurst('bubbles', x, ry - 0.15, z, 1.45 * scale, 0.68, 28);
      // Downward swirl collapse + rising surface foam & bubbles
      for (let d = 0; d < 10; d++) {
        const ang = (d / 10) * Math.PI * 2;
        spawnParticle(
          x + Math.cos(ang) * 0.45,
          ry + 0.03,
          z + Math.sin(ang) * 0.45,
          -Math.cos(ang) * 0.65,
          1.2 + Math.random() * 1.0,
          -Math.sin(ang) * 0.65,
          0.52,
          0.55 * scale,
          'mist',
          0
        );
      }
    } else if (kind === 'pond_wake') {
      waterVfxPool.spawnBurst('puddleStep', x, ry + 0.02, z, Math.max(0.55, 0.9 * scale), 0.55, 30);
    } else if (scale >= 0.65) {
      for (let d = 0; d < 12; d++) {
        const ang = (d / 12) * Math.PI * 2;
        spawnParticle(
          x + Math.cos(ang) * 0.18,
          ry + 0.03,
          z + Math.sin(ang) * 0.18,
          Math.cos(ang) * 1.5 * scale,
          3.0 * scale,
          Math.sin(ang) * 1.5 * scale,
          0.55,
          0.60 * scale,
          'droplet',
          0
        );
      }
    }
  };

  const spawnWaterBubble = (x: number, y: number, z: number) => {
    spawnParticle(
      x,
      y,
      z,
      (Math.random() - 0.5) * 0.35,
      0.85 + Math.random() * 0.65,
      (Math.random() - 0.5) * 0.35,
      0.62,
      0.65 + Math.random() * 0.45,
      'droplet',
      0
    );
  };

  let clk = 0;
  let plumeAccum = 0;
  let jetAccum = 0;
  let moteAccum = 0;

  // 7. Physical Elevated World-Space Presentation Banner (`presentation_banner.glb` + crisp CanvasTexture display)
  let latestBannerState: BannerPageState = { plateId: null, certFilter: 'ALL', page: 0, revealProgress: 0 };
  let latestPortfolioData: PortfolioDataResponse | null = null;
  let latestPortfolioLoading = false;

  const bannerRenderer = new PresentationBannerRenderer(() => {
    bannerRenderer.render(latestBannerState, latestPortfolioData, latestPortfolioLoading);
  });

  const bannerRoot = new THREE.Group();
  const initialPortraitHide =
    typeof window !== 'undefined' && window.innerHeight > window.innerWidth && window.innerWidth < 960;
  let bannerPortraitLiftOffset = initialPortraitHide ? 22.0 : 0.0;
  bannerRoot.position.set(
    BANNER_WORLD_POS.x,
    BANNER_WORLD_POS.y + bannerPortraitLiftOffset,
    BANNER_WORLD_POS.z
  );
  bannerRoot.rotation.x = BANNER_TILT_X;
  bannerRoot.visible = bannerPortraitLiftOffset < 18.0;
  scene.add(bannerRoot);

  const bannerModel = clonePocketScene(BANNER_GLB);
  const bannerScreenGeo = new THREE.PlaneGeometry(BANNER_SCREEN_SIZE.width, BANNER_SCREEN_SIZE.height);
  // Tone-mapped calibrated MeshBasicMaterial prevents HDR directional-light + emissive stacking from triggering bloom blowout
  const bannerScreenMat = new THREE.MeshBasicMaterial({
    map: bannerRenderer.texture,
    color: 0xe6e1d5,
    toneMapped: true,
  });
  const bannerScreenMesh = new THREE.Mesh(bannerScreenGeo, bannerScreenMat);
  bannerScreenMesh.name = 'PresentationBanner_ScreenMesh';

  const bannerBeaconMats: THREE.MeshStandardMaterial[] = [];
  const bannerFlames: THREE.Mesh[] = [];

  if (bannerModel) {
    bannerRoot.add(bannerModel);
    const screenSocket = bannerModel.getObjectByName('Banner_ScreenSocket');
    if (screenSocket) {
      bannerScreenMesh.position.set(0, 0, 0.015);
      screenSocket.add(bannerScreenMesh);
    } else {
      bannerScreenMesh.position.set(0, 0, 0.06);
      bannerRoot.add(bannerScreenMesh);
    }

    const beacon = bannerModel.getObjectByName('Banner_StatusBeacon') as THREE.Mesh | undefined;
    if (beacon?.isMesh && beacon.material) {
      const bm = (beacon.material as THREE.MeshStandardMaterial).clone();
      beacon.material = bm;
      bannerBeaconMats.push(bm);
    }

    for (const side of ['L', 'R']) {
      const exhaustSock = bannerModel.getObjectByName(`Banner_ThrusterExhaust_${side}`);
      if (exhaustSock) {
        const bf = new THREE.Mesh(
          new THREE.ConeGeometry(0.32, 1.15, 10, 1, true),
          islandFlameOuterMat.clone()
        );
        bf.geometry.rotateX(Math.PI);
        bf.position.set(0, -0.52, 0);
        exhaustSock.add(bf);
        bannerFlames.push(bf);
      }
    }
  } else {
    bannerRoot.add(bannerScreenMesh);
  }
  bannerRenderer.render(latestBannerState, null, false);

  const _playerWorldPos = new THREE.Vector3();
  const _leftExPos = new THREE.Vector3();
  const _rightExPos = new THREE.Vector3();
  const _leftExDir = new THREE.Vector3();
  const _rightExDir = new THREE.Vector3();
  const _benchWorldTmp = new THREE.Vector3();
  const _benchQuatTmp = new THREE.Quaternion();

  const _upAxisVec = new THREE.Vector3(0, 1, 0);
  const _tmpColVec = new THREE.Vector3();
  let wfImpactTimer = 0;
  let downwashOceanCd = 0;
  let downwashPondCd = 0;
  let grassFleckAccum = 0;

  return {
    spawnOceanSplash,
    spawnWaterBubble,
    getWildlifeManager: () => wildlifeMgr,
    hydrateTier: (tier) => {
      if (tier === 'world') {
        for (const isl of POCKET_ISLANDS) {
          const grp = islandGroups.get(isl.id);
          if (!grp) continue;
          const alreadyHasIsland = grp.children.some((ch) => ch.name === isl.nodeName || ch.name.startsWith('Island_'));
          if (!alreadyHasIsland) {
            const islandMesh = clonePocketNode(WORLD_GLB, isl.nodeName);
            if (islandMesh) {
              grp.add(islandMesh);
              registerWeatherTargets(islandMesh, true);
            }
          }
        }
      } else if (tier === 'flora') {
        waterVfxPool.hydratePools();
        if (!wfWaveCrashVfx) {
          wfWaveCrashVfx = waterVfxPool.createAttachedLoopSheet('waveCrash', 2.4, 1.8, 0.56, 26, false);
          if (wfWaveCrashVfx) scene.add(wfWaveCrashVfx.mesh);
        }
        if (!detailFloraMounted) {
          detailFloraMounted = true;
          mountDetailIslandFlora();
          mountDetailVines();
        }
        const realGrass = extractPocketMeshData('/models/v3_4/environment/plant_grass_tuft.glb');
        if (realGrass && grassIslandMeshes.length > 0 && !extractedGrass) {
          for (const gm of grassIslandMeshes) {
            gm.mesh.geometry = realGrass.geometry;
          }
        }
        const realDaisy = extractPocketMeshData('/models/v3_4/environment/plant_daisy.glb');
        if (realDaisy && daisyIslandMeshes.length > 0 && !extractedDaisy) {
          for (const dm of daisyIslandMeshes) {
            dm.geometry = realDaisy.geometry;
          }
        }
      } else if (tier === 'wildlife') {
        if (!detailCrittersMounted) mountDetailCritters();
        wildlifeMgr.hydrateAssets();
      } else if (tier === 'ocean') {
        waterVfxPool.hydratePools();
        oceanLifeMgr.hydrateSurface();
      } else if (tier === 'underwater') {
        oceanLifeMgr.hydrateUnderwater();
      }
    },
    setControlKey: (code, isDown) => controlsLegend.setKeyState(code, isDown),
    setQualityPreset: (preset) => {
      curQualityPreset = preset;
      if (preset !== 'high') jetpackPointLight.intensity = 0;
    },
    setNightMode: (isNight, nightBackdropUrl) => {
      curNightMode = isNight;
      if (nightBackdropUrl?.trim()) curNightBackdropUrl = nightBackdropUrl.trim();
      controlsLegend.setNightMode(isNight);
      oceanLifeMgr.setNightMode(isNight);
      const nextBgUrl = isNight ? curNightBackdropUrl : curDayBackdropUrl;
      if (nextBgUrl && (nextBgUrl !== activeBackdropUrl || !backdropMat.map)) {
        activeBackdropUrl = nextBgUrl;
        const cachedTex = getSeasonBackgroundTexture(nextBgUrl);
        if (cachedTex) {
          backdropMat.map = cachedTex;
          backdropMat.needsUpdate = true;
          backdropMesh.visible = true;
        } else {
          void preloadSeasonBackground(nextBgUrl).then((loadedTex) => {
            if (loadedTex && activeBackdropUrl === nextBgUrl) {
              backdropMat.map = loadedTex;
              backdropMat.needsUpdate = true;
              backdropMesh.visible = true;
            }
          });
        }
      }
    },
    setKrakenShadow: (x, z, opacity) => {
      if (opacity <= 0.02) {
        krakenShadowMesh.visible = false;
        return;
      }
      krakenShadowMesh.visible = true;
      krakenShadowMesh.position.set(x, OCEAN_Y - 0.12, z);
      krakenShadowMat.opacity = Math.min(0.88, opacity);
      const s = 0.72 + opacity * 0.45;
      krakenShadowMesh.scale.set(s * 1.15, s * 0.92, 1.0);
    },
    setWeatherState: (enabled, mode, intensity = 1.0, customBackgroundUrl) => {
      curWeatherEnabled = enabled;
      curWeatherMode = mode;
      curWeatherIntensity = Math.max(0.25, Math.min(2.2, intensity || 1.0));
      weatherInst.visible = enabled;

      const defaultSeasonUrl = !enabled
        ? SEASON_BACKGROUND_URLS.summer
        : mode === 'cherry-blossom'
          ? SEASON_BACKGROUND_URLS.spring
          : mode === 'rain'
            ? SEASON_BACKGROUND_URLS.rainy
            : mode === 'fall'
              ? SEASON_BACKGROUND_URLS.fall
              : mode === 'snow'
                ? SEASON_BACKGROUND_URLS.snow
                : SEASON_BACKGROUND_URLS.summer;
      const targetBgUrl = customBackgroundUrl?.trim() || defaultSeasonUrl;
      curDayBackdropUrl = targetBgUrl;
      const effectiveBgUrl = curNightMode ? curNightBackdropUrl : targetBgUrl;
      if (effectiveBgUrl !== activeBackdropUrl || !backdropMat.map) {
        activeBackdropUrl = effectiveBgUrl;
        const cachedTex = getSeasonBackgroundTexture(effectiveBgUrl);
        if (cachedTex) {
          backdropMat.map = cachedTex;
          backdropMat.needsUpdate = true;
          backdropMesh.visible = true;
        } else {
          void preloadSeasonBackground(effectiveBgUrl).then((loadedTex) => {
            if (loadedTex && activeBackdropUrl === effectiveBgUrl) {
              backdropMat.map = loadedTex;
              backdropMat.needsUpdate = true;
              backdropMesh.visible = true;
            }
          });
        }
      }

      const targetSky = curNightMode
        ? _wNightSky
        : !enabled
          ? _wBaseSky
          : mode === 'cherry-blossom'
            ? _wSakuraSky
            : mode === 'rain'
              ? _wRainSky
              : mode === 'fall'
                ? _wFallSky
                : mode === 'snow'
                  ? _wSnowSky
                  : _wFireflySky;
      if (scene.background instanceof THREE.Color) {
        scene.background.copy(targetSky);
      }
      if (scene.fog instanceof THREE.Fog) {
        scene.fog.color.copy(targetSky);
      }

      for (const sp of sakuraPetalCarpets) {
        sp.visible = enabled && mode === 'cherry-blossom';
      }

      for (const wt of weatherTargets) {
        if (wt.hasAtlasMap && wt.seasonUniform && wt.mixUniform) {
          if (!enabled) {
            wt.mixUniform.value = 0;
          } else if (mode === 'cherry-blossom') {
            wt.seasonUniform.value.copy(_wSakuraShades[wt.variant % _wSakuraShades.length]!);
            wt.mixUniform.value = 0.92;
          } else if (mode === 'fall') {
            wt.seasonUniform.value.copy(_wFallShades[wt.variant % _wFallShades.length]!);
            wt.mixUniform.value = 0.88;
          } else if (mode === 'rain') {
            wt.seasonUniform.value.copy(_wRainCanopy);
            wt.mixUniform.value = 0.55;
          } else if (mode === 'snow') {
            wt.seasonUniform.value.copy(_wSnowCanopy);
            wt.mixUniform.value = 0.78;
          } else {
            wt.seasonUniform.value.copy(_wFireflyCanopy);
            wt.mixUniform.value = 0.45;
          }
          continue;
        }
        if (!enabled) {
          wt.mat.color.copy(wt.baseColor);
          continue;
        }
        if (mode === 'cherry-blossom') {
          if (wt.isGrass) wt.mat.color.copy(wt.baseColor).lerp(_wSakuraGrass, 0.52);
          else wt.mat.color.copy(_wSakuraShades[wt.variant % _wSakuraShades.length]!);
        } else if (mode === 'fall') {
          if (wt.isGrass) wt.mat.color.copy(wt.baseColor).lerp(_wFallGrass, 0.65);
          else wt.mat.color.copy(_wFallShades[wt.variant % _wFallShades.length]!);
        } else if (mode === 'rain') {
          if (wt.isGrass) wt.mat.color.copy(wt.baseColor).lerp(_wRainGrass, 0.45);
          else wt.mat.color.copy(wt.baseColor).lerp(_wRainCanopy, 0.55);
        } else if (mode === 'snow') {
          if (wt.isGrass) wt.mat.color.copy(wt.baseColor).lerp(_wSnowGrass, 0.72);
          else wt.mat.color.copy(wt.baseColor).lerp(_wSnowCanopy, 0.76);
        } else if (mode === 'fireflies') {
          wt.mat.color.copy(wt.baseColor).lerp(_wFireflyCanopy, 0.42);
        }
      }
      const sakuraBase = 0xf472b6;
      const fallBase = 0xd97706;
      for (let i = 0; i < vineBlossomMats.length; i++) {
        const vm = vineBlossomMats[i]!;
        if (!enabled) {
          vm.color.setHex([0xf472b6, 0xfacc15, 0xfb923c, 0xa855f7][i % 4]!);
        } else if (mode === 'cherry-blossom') {
          vm.color.setHex(i % 2 === 0 ? sakuraBase : 0xfbcfe8);
        } else if (mode === 'fall') {
          vm.color.setHex(fallBase);
        } else if (mode === 'snow') {
          vm.color.setHex(0xe0f2fe);
        }
      }
    },
    setPresentationBanner: (state, data, loading) => {
      latestBannerState = state;
      latestPortfolioData = data;
      latestPortfolioLoading = loading;
      bannerRenderer.render(latestBannerState, latestPortfolioData, latestPortfolioLoading);
    },
    getBenchWorldPose: (benchId: string, outFootPos: THREE.Vector3, outExitPos?: THREE.Vector3) => {
      const entry = benchSeats.get(benchId);
      if (!entry) return null;
      entry.footNode.getWorldPosition(outFootPos);
      if (outExitPos) entry.exitNode.getWorldPosition(outExitPos);
      entry.footNode.getWorldQuaternion(_benchQuatTmp);
      _tmpEuler.setFromQuaternion(_benchQuatTmp, 'YXZ');
      return _tmpEuler.y;
    },
    findNearestBench: (playerWorldPos: THREE.Vector3, maxDist = 1.50) => {
      let best: { def: PocketBenchDef; dist: number; seatPos: THREE.Vector3; yaw: number } | null = null;
      for (const entry of benchSeats.values()) {
        entry.footNode.getWorldPosition(_benchWorldTmp);
        const d = playerWorldPos.distanceTo(_benchWorldTmp);
        if (d <= maxDist && (!best || d < best.dist)) {
          entry.footNode.getWorldQuaternion(_benchQuatTmp);
          _tmpEuler.setFromQuaternion(_benchQuatTmp, 'YXZ');
          best = {
            def: entry.def,
            dist: d,
            seatPos: _benchWorldTmp.clone(),
            yaw: _tmpEuler.y,
          };
        }
      }
      return best;
    },
    setVisitedPlates: (visited, hoveredId) => {
      const nextPlate = POCKET_PLATES.find((p) => !visited.has(p.id));
      for (const [pid, hMat] of plateHalos.entries()) {
        if (hoveredId === pid) {
          hMat.color.setHex(0xffffff);
          hMat.opacity = 0.88;
        } else if (visited.has(pid)) {
          hMat.color.setHex(0x63d471);
          hMat.opacity = 0.50;
        } else if (nextPlate && nextPlate.id === pid) {
          hMat.color.setHex(0xf9d86c);
          hMat.opacity = 0.62;
        } else {
          hMat.color.setHex(0x4ea3db);
          hMat.opacity = 0.28;
        }
      }
    },
    update: (
      dt,
      islands,
      playerContainer,
      playerVel,
      jetpackThrottle,
      standingIslandId,
      playerFootY,
      paused,
      nearBenchId = null,
      onBirdRoasted,
      wildlifeSfx,
      activeCamera
    ) => {
      clk += dt;
      const targetNightMix = curNightMode ? 1.0 : 0.0;
      if (Math.abs(targetNightMix - nightMix) > 0.0005) {
        const stepRate = dt / 1.15;
        if (nightMix < targetNightMix) nightMix = Math.min(1, nightMix + stepRate);
        else nightMix = Math.max(0, nightMix - stepRate);
      } else {
        nightMix = targetNightMix;
      }
      lagoonMat.color.copy(_wDayOcean).lerp(_wNightOcean, nightMix);
      starPoints.visible = nightMix > 0.02;
      mothInst.visible = nightMix > 0.02;
      if (nightMix <= 0.02) cometGroup.visible = false;

      const stormStrength = curWeatherEnabled && curWeatherMode === 'rain' ? Math.min(1, curWeatherIntensity * 0.82) : 0;
      const weatherWindBoost = curWeatherEnabled
        ? curWeatherMode === 'rain'
          ? 2.45
          : curWeatherMode === 'cherry-blossom'
            ? 1.15
            : curWeatherMode === 'fall'
              ? 1.35
              : 1.0
        : 1.0;
      windTimeUniform.value = clk * weatherWindBoost;
      oceanTimeUniform.value = clk * (1 + stormStrength * 0.85);
      waterfallTimeUniform.value = clk;
      for (const mx of mixers) mx.mixer.update(dt);
      waterVfxPool.update(dt, activeCamera);
      oceanLifeMgr.update(dt, paused, stormStrength);
      controlsLegend.update(dt, paused, oceanLifeMgr.getCraftAndCreaturePositions());

      if (curWeatherEnabled) {
        const isRain = curWeatherMode === 'rain';
        const isSakura = curWeatherMode === 'cherry-blossom';
        const isFall = curWeatherMode === 'fall';
        const isSnow = curWeatherMode === 'snow';
        const isFireflies = curWeatherMode === 'fireflies';
        // Tone down cherry blossoms, leaves & precipitation gently at night; let fireflies thrive!
        const nightDensityScale = isFireflies ? 1.0 + nightMix * 0.25 : 1.0 - nightMix * 0.56;
        const activeCount = Math.min(
          MAX_WEATHER_PARTICLES,
          Math.max(18, Math.round(MAX_WEATHER_PARTICLES * Math.min(1.2, curWeatherIntensity) * 0.72 * nightDensityScale))
        );
        for (let i = 0; i < MAX_WEATHER_PARTICLES; i++) {
          if (i >= activeCount) {
            _wMat.makeScale(0, 0, 0);
            weatherInst.setMatrixAt(i, _wMat);
            continue;
          }
          const wd = weatherDrops[i]!;
          if (isRain) {
            wd.x += dt * 4.4;
            wd.y -= dt * (11.5 + wd.vy * 4.2);
            wd.z += dt * 1.1;
            _wEuler.set(0.08, 0, -0.34);
            _wScale.set(0.32, 8.8, 0.32);
            _wCol.setHex(0xbbe8ff).lerp(_wSnowNightFlake, nightMix * 0.75);
            weatherMat.opacity = 0.62 * (1 - nightMix * 0.34);
          } else if (isFireflies) {
            wd.x += Math.sin(clk * 1.1 + wd.phase) * dt * 0.6;
            wd.y += Math.cos(clk * 1.6 + wd.phase) * dt * 0.45;
            wd.z += Math.cos(clk * 0.9 + wd.phase) * dt * 0.55;
            _wEuler.set(0, clk + wd.phase, 0);
            const pulse = 0.7 + Math.sin(clk * 4.2 + wd.phase) * 0.45;
            _wScale.setScalar(1.35 * pulse * wd.scale);
            _wCol.setHex(i % 2 === 0 ? 0xfef08a : 0xfde047);
            weatherMat.opacity = 0.92;
          } else {
            const driftX = ((isFall ? 1.85 : isSakura ? 1.35 : 0.7) * (1 - nightMix * 0.25)) + Math.sin(clk * 1.4 + wd.phase) * 0.45;
            const fallY = (isSnow ? 1.05 + wd.vy * 0.5 : 1.45 + wd.vy * 0.85) * (1 - nightMix * 0.22);
            wd.x += driftX * dt;
            wd.y -= fallY * dt;
            wd.z += Math.cos(clk * 1.1 + wd.phase) * 0.45 * dt;
            _wEuler.set(clk * 1.8 + wd.phase, clk * 2.1 + wd.phase, clk * 1.4);
            if (isSnow) {
              _wScale.setScalar(1.05 * wd.scale);
              _wCol.setHex(0xf8fafc).lerp(_wSnowNightFlake, nightMix * 0.62);
            } else if (isSakura) {
              _wScale.set(1.6 * (1 - nightMix * 0.15) * wd.scale, 1.05 * wd.scale, 0.35);
              _wCol.setHex(i % 3 === 0 ? 0xf9a8d4 : i % 3 === 1 ? 0xfbcfe8 : 0xf472b6).lerp(_wSakuraNightPetal, nightMix * 0.78);
            } else {
              _wScale.set(1.75 * (1 - nightMix * 0.15) * wd.scale, 1.2 * wd.scale, 0.35);
              _wCol.setHex(i % 3 === 0 ? 0xd97706 : i % 3 === 1 ? 0xb45309 : 0xeab308).lerp(_wFallNightLeaf, nightMix * 0.78);
            }
            weatherMat.opacity = 0.86 * (1 - nightMix * 0.40);
          }
          if (wd.y < OCEAN_Y + 0.1 || wd.x > 16) {
            wd.y = curWeatherMode === 'fireflies' ? 0.5 + Math.random() * 8.5 : 10.5 + Math.random() * 4.5;
            wd.x = -14 + Math.random() * 26;
            wd.z = (Math.random() - 0.5) * 20;
          }
          _wPos.set(wd.x, wd.y, wd.z);
          _wQuat.setFromEuler(_wEuler);
          _wMat.compose(_wPos, _wQuat, _wScale);
          weatherInst.setMatrixAt(i, _wMat);
          weatherInst.setColorAt(i, _wCol);
        }
        weatherInst.instanceMatrix.needsUpdate = true;
        if (weatherInst.instanceColor) weatherInst.instanceColor.needsUpdate = true;
      }

      // Gentle standby bob on the Elevated Banner; hide/push banner upward when in mobile portrait overview
      const isPresenting = latestBannerState.plateId !== null;
      const camAspect =
        activeCamera instanceof THREE.PerspectiveCamera
          ? activeCamera.aspect
          : typeof window !== 'undefined'
            ? window.innerWidth / Math.max(1, window.innerHeight)
            : 1.77;
      const shouldHideBannerPortrait = !isPresenting && camAspect < 1.0;
      const targetLiftOffset = shouldHideBannerPortrait ? 22.0 : 0.0;
      const liftRate = isPresenting ? 13.0 : 7.5;
      bannerPortraitLiftOffset +=
        (targetLiftOffset - bannerPortraitLiftOffset) * Math.min(1, dt * liftRate);
      bannerRoot.visible = isPresenting || bannerPortraitLiftOffset < 18.0;
      const tgtBob = isPresenting ? 0.0 : Math.sin(clk * 1.15) * 0.09;
      bannerRoot.position.y = BANNER_WORLD_POS.y + tgtBob + bannerPortraitLiftOffset;
      bannerScreenMat.color.setHex(isPresenting ? 0xebe6db : 0xdad4c7);
      for (const bm of bannerBeaconMats) {
        bm.emissive.setHex(isPresenting ? 0xffff44 : 0x46d7f5);
        bm.emissiveIntensity = isPresenting ? 1.8 + Math.sin(clk * 4) * 0.3 : 0.9;
      }
      for (let i = 0; i < bannerFlames.length; i++) {
        const fl = bannerFlames[i]!;
        const fScale = 0.78 + Math.sin(clk * 28 + i * 2.5) * 0.14;
        fl.scale.set(0.92, fScale, 0.92);
      }

      // Highlight nearby bench gently
      for (const [bid, entry] of benchSeats.entries()) {
        const tgtOpacity = nearBenchId === bid ? 0.55 + Math.sin(clk * 4.5) * 0.16 : 0.0;
        entry.ringMat.opacity += (tgtOpacity - entry.ringMat.opacity) * Math.min(1, dt * 10);
      }

      // Advance refined concentric ocean splash ripples with cubic ease-out & soft dissolve
      for (const rp of oceanRipples) {
        if (!rp.alive) continue;
        rp.age += dt;
        if (rp.age < 0) continue;
        if (rp.age >= rp.maxAge) {
          rp.alive = false;
          rp.mesh.visible = false;
          continue;
        }
        const u = rp.age / rp.maxAge;
        const ease = 1 - Math.pow(1 - u, 3);
        rp.mesh.scale.setScalar(0.55 + ease * rp.maxScale);
        const fadeIn = Math.min(1, u * 5.0);
        rp.mat.opacity = fadeIn * Math.pow(1 - u, 1.45) * 0.78;
      }

      // Wind-drifting clouds that glide completely off-screen before re-entering on the upwind left edge
      playerContainer.getWorldPosition(_playerWorldPos);
      for (const ca of cloudAgents) {
        if (!ca.active) {
          ca.respawnTimer -= dt;
          if (ca.respawnTimer <= 0) {
            ca.active = true;
            ca.mesh.visible = true;
            ca.mesh.position.set(-CLOUD_WRAP_LIMIT_X + Math.random() * 2.5, ca.baseY, (Math.random() - 0.5) * 14.0);
          }
          continue;
        }
        const windStep = WIND_SPEED * weatherWindBoost * ca.speedMul * dt;
        ca.mesh.position.x += WIND_DIR.x * windStep;
        ca.mesh.position.z += WIND_DIR.z * windStep;
        ca.mesh.position.y = ca.baseY + Math.sin(clk * 0.55 + ca.phase) * 0.14;
        if (activeCamera) {
          ca.mesh.quaternion.copy(activeCamera.quaternion);
        }
        if (ca.mesh.position.x > CLOUD_WRAP_LIMIT_X) {
          ca.mesh.position.x = -CLOUD_WRAP_LIMIT_X;
          ca.mesh.position.z = ((ca.phase * 7.3) % 18) - 9.0;
        }
        if (ca.mesh.position.z > 20.0) ca.mesh.position.z = -20.0;
        const absX = Math.abs(ca.mesh.position.x);
        const edgeFade =
          absX <= CLOUD_FADE_START_X
            ? 1.0
            : Math.max(0.0, 1.0 - (absX - CLOUD_FADE_START_X) / (CLOUD_WRAP_LIMIT_X - CLOUD_FADE_START_X));
        // Consistent moonlit night tint for ALL clouds (fog-immune foreground + background) & reduced night density
        ca.mat.color.copy(ca.baseTint).lerp(_wNightCloudTint, nightMix);
        const nightDensityMul = ca.isNightSparse ? Math.max(0, 1 - nightMix * 1.05) : 1 - nightMix * 0.30;
        const nextOpacity = 0.72 * edgeFade * nightDensityMul;
        ca.mat.opacity = nextOpacity;
        ca.mesh.visible = nextOpacity > 0.015;

        // Player-through-cloud `"POOF"` interaction!
        if (!paused) {
          const dXZ = Math.hypot(_playerWorldPos.x - ca.mesh.position.x, _playerWorldPos.z - ca.mesh.position.z);
          const dY = Math.abs(_playerWorldPos.y + 0.9 - ca.mesh.position.y);
          if (dXZ < 1.38 && dY < 0.95) {
            ca.active = false;
            ca.mesh.visible = false;
            ca.respawnTimer = 11.5;
            wildlifeSfx?.onCloudPoof?.();
            for (let k = 0; k < 18; k++) {
              const a = (k / 18) * Math.PI * 2 + Math.random() * 0.4;
              const spd = 1.4 + Math.random() * 2.2;
              spawnParticle(
                ca.mesh.position.x + Math.cos(a) * 0.35,
                ca.mesh.position.y + (Math.random() - 0.5) * 0.35,
                ca.mesh.position.z + Math.sin(a) * 0.35,
                Math.cos(a) * spd + WIND_DIR.x * 0.8,
                (Math.random() - 0.3) * 1.6,
                Math.sin(a) * spd + WIND_DIR.z * 0.8,
                0.75 + Math.random() * 0.35,
                1.05 + Math.random() * 0.55,
                'foam',
                0
              );
            }
          }
        }
      }
      if (sign1) {
        sign1.rotation.z = Math.sin(clk * 1.55) * 0.025;
      }
      if (frog) {
        frog.position.y = 0.04 + Math.max(0, Math.sin(clk * 2.4)) * 0.018;
      }

      if (rabbit) {
        rabbit.root.rotation.y = 0.8 + Math.sin(clk * 0.9) * 0.24;
      }

      // Sync Dynamic Floating Islands FIRST so 3-stage waterfall anchors & wildlife use live transformed poses!
      plumeAccum += dt;
      const emitThrusterPuff = !paused && plumeAccum >= 0.065;
      if (emitThrusterPuff) plumeAccum = 0;

      for (const islState of islands) {
        const grp = islandGroups.get(islState.def.id);
        if (!grp) continue;
        grp.position.set(islState.pos.x, islState.pos.y, islState.pos.z);
        grp.quaternion.set(islState.quat.x, islState.quat.y, islState.quat.z, islState.quat.w);
        grp.updateMatrixWorld(true);

        const mats = islandThrusterMats.get(islState.def.id);
        const sockets = islandExhaustSockets.get(islState.def.id);
        const cones = islandExhaustCones.get(islState.def.id);
        const filtArr = islandFilteredThrust.get(islState.def.id) ?? [1.0, 1.0, 1.0, 1.0];
        const filterAlpha = 1 - Math.exp(-8.5 * Math.min(0.05, dt));
        let avgThrust = 0;

        for (let k = 0; k < 4; k++) {
          const rawNorm = islState.thrusterNormalized[k] ?? 1.0;
          filtArr[k] = filtArr[k]! + (rawNorm - filtArr[k]!) * filterAlpha;
          const tNorm = filtArr[k]!;
          avgThrust += tNorm * 0.25;
          const surge = Math.max(0, Math.min(2.0, (tNorm - 1.0) * 1.45));
          const unloadDip = Math.max(0.32, tNorm);
          const m = mats?.[k];
          if (m) {
            m.emissiveIntensity = 0.65 + unloadDip * 0.92 + surge * 1.65;
          }
          const sock = sockets?.[k];
          const cone = cones?.[k];
          if (sock && cone) {
            sock.getWorldPosition(_tmpPos);
            cone.position.copy(_tmpPos);
            cone.rotation.set(0, clk * 1.8 + k, 0);
            const cMat = cone.material as THREE.MeshBasicMaterial;
            const gentleWave = 0.92 + Math.sin(clk * (11 + surge * 6) + k * 2.1 + islState.def.seed * 4) * 0.08;
            cMat.opacity = Math.min(0.86, 0.36 + unloadDip * 0.18 + surge * 0.28);
            cMat.color.setHex(0xff7d2b).lerp(_colorJetHot, Math.min(0.65, surge * 0.40));
            const lenScale = (0.86 + unloadDip * 0.34 + surge * 0.72) * gentleWave;
            const widScale = 1.04 + unloadDip * 0.12 + surge * 0.24;
            cone.scale.set(widScale, lenScale, widScale);
          }
          if (emitThrusterPuff && sock && Math.random() < (0.48 + surge * 0.55)) {
            sock.getWorldPosition(_tmpPos);
            const spd = 2.1 + unloadDip * 1.35 + surge * 2.25;
            spawnParticle(
              _tmpPos.x + (Math.random() - 0.5) * 0.05,
              _tmpPos.y - 0.04,
              _tmpPos.z + (Math.random() - 0.5) * 0.05,
              (Math.random() - 0.5) * (0.28 + surge * 0.18),
              -spd,
              (Math.random() - 0.5) * (0.28 + surge * 0.18),
              0.26 + Math.min(0.24, surge * 0.18),
              0.52 + unloadDip * 0.22 + Math.min(0.65, surge * 0.45),
              'island',
              Math.min(1, 0.12 + surge * 0.65)
            );
          }
        }
        const tLight = islandThrusterLights.get(islState.def.id);
        if (tLight) {
          const surgeAvg = Math.max(0, (avgThrust - 1.0) * 1.5);
          tLight.intensity =
            (0.45 + surgeAvg * 0.4) * (1 - nightMix) +
            (2.85 + surgeAvg * 1.55 + Math.sin(clk * 9 + islState.def.seed) * 0.32) * nightMix;
        }
        // Island 4 gravity-leveled sloshing pond water physics tracking live Island 4 tilt
        if (islState.def.id === 'island_04_education' && pondWaterMesh) {
          _pondInvQuat.set(islState.quat.x, islState.quat.y, islState.quat.z, islState.quat.w).invert();
          _pondTiltEuler.setFromQuaternion(_pondInvQuat, 'YXZ');
          const tgtP = THREE.MathUtils.clamp(_pondTiltEuler.x * 0.92, -0.24, 0.24);
          const tgtR = THREE.MathUtils.clamp(_pondTiltEuler.z * 0.92, -0.24, 0.24);
          pondSloshVPitch += ((tgtP - pondSloshPitch) * 38 - pondSloshVPitch * 4.2) * dt;
          pondSloshVRoll += ((tgtR - pondSloshRoll) * 38 - pondSloshVRoll * 4.2) * dt;
          pondSloshPitch += pondSloshVPitch * dt;
          pondSloshRoll += pondSloshVRoll * dt;
          pondWaterMesh.rotation.set(pondSloshPitch, 0, pondSloshRoll);
          pondWaterMesh.position.y = Math.sin(clk * 2.4) * 0.004;
        }
      }

      // Smoothly transition Island Light Fixtures, Starfield Twinkle, Shooting Comets & Night Moths
      for (const nl of nightLights) {
        if (nl.swayTarget) {
          nl.swayTarget.rotation.z = Math.sin(clk * 1.7 + nl.phase) * 0.09;
        }
        const flick = 0.88 + Math.sin(clk * 8.5 + nl.phase) * 0.08 + Math.cos(clk * 15.2 + nl.phase) * 0.05;
        nl.light.intensity = nl.baseIntensity * nightMix * flick;
        if (nl.flameMesh) {
          nl.flameMesh.visible = nightMix > 0.02;
          const sc = (0.18 + nightMix * 0.82) * (0.92 + flick * 0.12);
          nl.flameMesh.scale.set(
            sc,
            sc * (0.88 + Math.sin(clk * 14 + nl.phase) * 0.18),
            sc
          );
        }
        if (nl.glassMat) {
          _tmpCol.setHex(nl.dayEmissiveHex).lerp(_wCol.setHex(nl.nightEmissiveHex), nightMix);
          nl.glassMat.emissive.copy(_tmpCol);
          nl.glassMat.emissiveIntensity = THREE.MathUtils.lerp(nl.dayEmissiveInt, nl.nightEmissiveInt, nightMix);
        }
      }
      if (nightMix < 0.65 && isl6CampfireAnchor) {
        dayEmberAccum += dt;
        if (dayEmberAccum >= 0.32) {
          dayEmberAccum = 0;
          isl6CampfireAnchor.getWorldPosition(_tmpPos);
          spawnParticle(
            _tmpPos.x + (Math.random() - 0.5) * 0.08,
            _tmpPos.y + 0.08,
            _tmpPos.z + (Math.random() - 0.5) * 0.08,
            WIND_DIR.x * 0.25 + (Math.random() - 0.5) * 0.10,
            0.48 + Math.random() * 0.22,
            WIND_DIR.z * 0.25 + (Math.random() - 0.5) * 0.10,
            0.95,
            0.22,
            'smoke',
            0.3
          );
        }
      }
      horizonMistMat.color.setHex(0xffffff).lerp(_wCol.setHex(0x162b3d), nightMix);
      horizonMistMat.opacity = 0.78 - nightMix * 0.34;

      if (nightMix > 0.02) {
        starMat.opacity = (0.72 + Math.sin(clk * 1.8) * 0.14) * nightMix;
        mothMat.opacity = 0.86 * nightMix;
        if (curNightMode && nightMix > 0.55) {
          if (cometProgress < 0) {
            cometCooldown -= dt;
            if (cometCooldown <= 0) {
              cometCooldown = 6.5 + Math.random() * 5.0;
              cometProgress = 0;
              const dir = Math.random() > 0.5 ? 1 : -1;
              cometStart.set(-22 * dir, 16 + Math.random() * 7, -26 - Math.random() * 12);
              cometEnd.set(22 * dir, 9 + Math.random() * 4, -22 - Math.random() * 10);
              cometGroup.visible = true;
            }
          } else {
            cometProgress += dt * 0.85;
            if (cometProgress >= 1) {
              cometProgress = -1;
              cometGroup.visible = false;
            } else {
              cometGroup.position.lerpVectors(cometStart, cometEnd, cometProgress);
              const ang = Math.atan2(cometEnd.y - cometStart.y, cometEnd.x - cometStart.x);
              cometGroup.rotation.z = ang;
              cometTailMat.opacity = Math.sin(cometProgress * Math.PI) * 0.82 * nightMix;
            }
          }
        } else {
          cometGroup.visible = false;
        }
        for (let mi = 0; mi < MOTH_COUNT; mi++) {
          const ms = mothSpecs[mi]!;
          const anchor = islandLightAnchors[ms.anchorIdx];
          if (!anchor) continue;
          anchor.getWorldPosition(_tmpPos);
          const a = clk * ms.speed + ms.phase;
          const mx = _tmpPos.x + Math.cos(a) * ms.radius;
          const mz = _tmpPos.z + Math.sin(a * 1.3) * ms.radius;
          const my = _tmpPos.y + ms.yBias + Math.sin(a * 2.2) * 0.12;
          _tmpEuler.set(0, -a, Math.sin(clk * 28 + ms.phase) * 0.55);
          _tmpQuat.setFromEuler(_tmpEuler);
          _tmpPos.set(mx, my, mz);
          _tmpScale.setScalar(1.0);
          _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
          mothInst.setMatrixAt(mi, _tmpMat);
        }
        mothInst.instanceMatrix.needsUpdate = true;
      }

      // Live Primary Volumetric Waterfall Chute (Island 5 Rock Outlet Lip -> Surrounding Sea `OCEAN_Y`)
      const pLip = wfLipAnchor.getWorldPosition(_tmpPos);
      const seaImpact = _benchWorldTmp.set(pLip.x + wfDirX * 1.25, OCEAN_Y - 0.10, pLip.z + wfDirZ * 1.25);
      updatePrimaryWaterfallChute(pLip, seaImpact);

      const wfImpactX = seaImpact.x;
      const wfImpactZ = seaImpact.z;
      wfCollarMesh.position.set(wfImpactX, OCEAN_Y + 0.12, wfImpactZ);
      if (wfWaveCrashVfx) {
        wfWaveCrashVfx.mesh.position.set(wfImpactX + wfDirX * 0.16, OCEAN_Y + 0.56, wfImpactZ + wfDirZ * 0.16);
        wfWaveCrashVfx.mesh.rotation.y = wfYaw;
      }
      wfCollarMesh.scale.setScalar(0.96 + Math.sin(clk * 2.4) * 0.06);
      wfCollarMat.opacity = 0.56 + Math.sin(clk * 2.8) * 0.10;
      for (const fp of wfFoamPuffs) {
        fp.mesh.position.set(
          wfImpactX + fp.ox + Math.sin(clk * 1.4 + fp.phase) * 0.11,
          OCEAN_Y + 0.05 + Math.sin(clk * 2.6 + fp.phase) * 0.035,
          wfImpactZ + fp.oz + Math.cos(clk * 1.3 + fp.phase) * 0.11
        );
        fp.mesh.rotation.y = clk * 0.45 + fp.phase;
        fp.mesh.scale.setScalar(0.84 + Math.sin(clk * 2.0 + fp.phase) * 0.16);
      }

      // Gravity-following water droplets sliding strictly inside the chute -> splashing at Sea impact
      for (let bi = 0; bi < wfBeads.length; bi++) {
        const b = wfBeads[bi]!;
        if (!paused) {
          b.t += dt * b.speed;
          if (b.t >= 1.0) {
            b.t -= 1.0;
            spawnParticle(
              wfArcEnd.x + (Math.random() - 0.5) * 0.32,
              OCEAN_Y + 0.12,
              wfArcEnd.z + (Math.random() - 0.5) * 0.32,
              (Math.random() - 0.5) * 0.85,
              1.05 + Math.random() * 0.95,
              (Math.random() - 0.5) * 0.85,
              0.42,
              0.52,
              'foam',
              0
            );
          }
        }
        const hc = Math.sin(Math.min(1.0, b.t * 1.18) * (Math.PI * 0.5));
        const vd = Math.pow(b.t, 1.56);
        const bx = THREE.MathUtils.lerp(wfArcStart.x, wfArcEnd.x, hc) + wfOrthoX * b.lat + wfDirX * 0.10;
        const bz = THREE.MathUtils.lerp(wfArcStart.z, wfArcEnd.z, hc) + wfOrthoZ * b.lat + wfDirZ * 0.10;
        const by = THREE.MathUtils.lerp(wfArcStart.y, wfArcEnd.y, vd);
        _downVec.set(wfArcEnd.x - wfArcStart.x, -4.2, wfArcEnd.z - wfArcStart.z).normalize();
        _tmpQuat.setFromUnitVectors(_upAxisVec.set(0, 1, 0), _downVec);
        _tmpScale.set(b.size, b.size * (1.05 + b.t * 0.85), b.size);
        _tmpMat.compose(_tmpColVec.set(bx, by, bz), _tmpQuat, _tmpScale);
        wfBeadInst.setMatrixAt(bi, _tmpMat);
      }
      wfBeadInst.instanceMatrix.needsUpdate = true;

      // Animate fluttering butterflies cleanly above flower patches
      for (const bf of butterflies) {
        const ang = clk * bf.speed + bf.phase;
        bf.root.position.set(
          bf.cx + Math.cos(ang) * bf.radius,
          bf.baseY + Math.sin(ang * 2.4) * 0.12,
          bf.cz + Math.sin(ang * 0.85) * bf.radius * 0.8
        );
        bf.root.rotation.y = Math.atan2(
          -Math.sin(ang) * bf.radius * bf.speed,
          Math.cos(ang * 0.85) * bf.radius * 0.8 * bf.speed * 0.85
        );
        const flap = Math.sin(clk * 18.0 + bf.phase) * 0.85;
        bf.wingL.rotation.z = flap;
        bf.wingR.rotation.z = -flap;
      }

      wfSplashAccum += dt;
      wfRippleAccum += dt;
      wfImpactTimer += dt;
      if (!paused && wfSplashAccum >= 0.22) {
        wfSplashAccum = 0;
        const jitterA = Math.random() * Math.PI * 2;
        const rOff = 0.14 + Math.random() * 0.34;
        spawnParticle(
          wfImpactX + Math.cos(jitterA) * rOff,
          OCEAN_Y + 0.14,
          wfImpactZ + Math.sin(jitterA) * rOff,
          Math.cos(jitterA) * 0.40,
          0.72 + Math.random() * 0.62,
          Math.sin(jitterA) * 0.40,
          0.52 + Math.random() * 0.25,
          0.46 + Math.random() * 0.22,
          Math.random() < 0.45 ? 'mist' : 'foam',
          0
        );
      }
      if (!paused && wfRippleAccum >= 1.2) {
        wfRippleAccum = 0;
        spawnOceanSplash(wfImpactX, wfImpactZ, 0.78, OCEAN_Y + 0.14, 'waterfall');
      }
      void wfImpactTimer;

      // Soft Contact Shadow directly beneath player (hidden under Ocean surface)
      playerContainer.getWorldPosition(_playerWorldPos);
      const px = _playerWorldPos.x;
      const pz = _playerWorldPos.z;
      let groundShadowY = -999;
      for (const islState of islands) {
        const nx = (px - islState.pos.x) / islState.def.rx;
        const nz = (pz - islState.pos.z) / islState.def.rz;
        if (nx * nx + nz * nz <= 1.0 && islState.pos.y <= playerFootY + 0.35 && islState.pos.y > groundShadowY) {
          groundShadowY = islState.pos.y;
        }
      }
      if ((standingIslandId || groundShadowY > -50) && playerFootY > OCEAN_Y + 0.05) {
        const sy = Math.max(groundShadowY, OCEAN_Y + 0.02);
        const hAbove = Math.max(0, playerFootY - sy);
        const fade = Math.max(0, 1 - hAbove / 5.5);
        playerShadowDisc.visible = fade > 0.04;
        playerShadowDisc.position.set(px, sy + 0.025, pz);
        const sc = 0.86 + Math.min(0.65, hAbove * 0.12);
        playerShadowDisc.scale.setScalar(sc);
        (playerShadowDisc.material as THREE.MeshBasicMaterial).opacity = 0.78 * fade;
      } else {
        playerShadowDisc.visible = false;
      }

      // Read animated bone-parented nozzle sockets AFTER animation & spring update!
      playerContainer.updateMatrixWorld(true);
      const leftSock = playerContainer.getObjectByName('Jetpack_Left_Exhaust');
      const rightSock = playerContainer.getObjectByName('Jetpack_Right_Exhaust');

      const jetActive = !paused && jetpackThrottle > 0.05;
      const updateCone = (mesh: THREE.Mesh, mat: THREE.MeshBasicMaterial, sock: THREE.Object3D | undefined) => {
        if (!jetActive || !sock) {
          mesh.visible = false;
          mat.opacity = 0;
          return;
        }
        sock.getWorldPosition(_tmpPos);
        sock.getWorldQuaternion(_tmpQuat);
        mesh.visible = true;
        mesh.position.copy(_tmpPos);
        mesh.quaternion.copy(_tmpQuat);
        const flicker = 0.88 + Math.sin(clk * 38) * 0.12;
        mesh.scale.set(0.85 + jetpackThrottle * 0.35, (0.55 + jetpackThrottle * 0.75) * flicker, 0.85 + jetpackThrottle * 0.35);
        mat.opacity = Math.min(0.82, 0.28 + jetpackThrottle * 0.55);
      };
      updateCone(jetConeMeshL, jetConeMatL, leftSock);
      updateCone(jetConeMeshR, jetConeMatR, rightSock);

      if (leftSock) {
        leftSock.getWorldPosition(_leftExPos);
        leftSock.getWorldQuaternion(_tmpQuat);
        _leftExDir.set(0, -1, 0).applyQuaternion(_tmpQuat).normalize();
      }
      if (rightSock) {
        rightSock.getWorldPosition(_rightExPos);
        rightSock.getWorldQuaternion(_tmpQuat);
        _rightExDir.set(0, -1, 0).applyQuaternion(_tmpQuat).normalize();
      }
      if (curQualityPreset === 'high' && jetActive) {
        jetpackPointLight.position.set(_playerWorldPos.x, playerFootY + 0.45, _playerWorldPos.z);
        const tgtJL = (2.1 + nightMix * 2.3) * jetpackThrottle * (0.9 + Math.sin(clk * 32) * 0.1);
        jetpackPointLight.intensity += (tgtJL - jetpackPointLight.intensity) * Math.min(1, dt * 18);
      } else {
        jetpackPointLight.intensity += (0 - jetpackPointLight.intensity) * Math.min(1, dt * 16);
      }

      // Update grass radial downwash shader & Jetpack water/pond downwash ripples!
      jetWashUniform.value.set(
        _playerWorldPos.x,
        playerFootY + 0.75,
        _playerWorldPos.z,
        jetActive ? jetpackThrottle : 0
      );
      if (jetActive && standingIslandId && ['island_01_profile', 'island_03_certifications', 'island_06_resume'].includes(standingIslandId) && (playerFootY - (_playerWorldPos.y || playerFootY)) < 2.5) {
        grassFleckAccum += dt * (8 + jetpackThrottle * 14);
        while (grassFleckAccum >= 1) {
          grassFleckAccum -= 1;
          const a = Math.random() * Math.PI * 2;
          const rad = 0.65 + Math.random() * 0.85;
          spawnParticle(
            _playerWorldPos.x + Math.cos(a) * rad,
            playerFootY + 0.14,
            _playerWorldPos.z + Math.sin(a) * rad,
            Math.cos(a) * (1.2 + Math.random()) + WIND_DIR.x * 0.4,
            0.85 + Math.random() * 0.8,
            Math.sin(a) * (1.2 + Math.random()) + WIND_DIR.z * 0.4,
            0.55,
            0.42,
            'grass_fleck',
            0
          );
        }
      }

      // Jetpack downwash ripples on Ocean OR Island 4 Pond when flying close above water!
      downwashOceanCd = Math.max(0, downwashOceanCd - dt);
      downwashPondCd = Math.max(0, downwashPondCd - dt);
      if (jetActive && downwashOceanCd <= 0 && playerFootY - OCEAN_Y < 3.6 && playerFootY > OCEAN_Y - 0.1) {
        downwashOceanCd = 0.17;
        spawnOceanSplash(_playerWorldPos.x, _playerWorldPos.z, 0.58 + jetpackThrottle * 0.35, OCEAN_Y + 0.14, 'pond_wake');
      }
      const isl4Dyn = islands.find((i) => i.def.id === 'island_04_education');
      if (jetActive && downwashPondCd <= 0 && isl4Dyn) {
        const pwX = isl4Dyn.pos.x + POND_ISLAND4_LOCAL.x;
        const pwZ = isl4Dyn.pos.z + POND_ISLAND4_LOCAL.z;
        const dPond = Math.hypot(_playerWorldPos.x - pwX, _playerWorldPos.z - pwZ);
        if (dPond < 1.35 && playerFootY - isl4Dyn.pos.y < 3.4 && playerFootY >= isl4Dyn.pos.y - 0.1) {
          downwashPondCd = 0.18;
          spawnOceanSplash(_playerWorldPos.x, _playerWorldPos.z, 0.28 + jetpackThrottle * 0.14, isl4Dyn.pos.y + 0.032, 'pond_wake');
        }
      }

      // Update 3 Living Island Ecosystems (Island 1 Robin, Island 2 Chicken/Egg/Chicks, Island 4 Pond/Goose/Ducklings)
      wildlifeMgr.update({
        dt,
        paused,
        playerWorldPos: _playerWorldPos,
        leftExhaustWorld: leftSock && jetActive ? _leftExPos : undefined,
        rightExhaustWorld: rightSock && jetActive ? _rightExPos : undefined,
        leftExhaustDir: leftSock && jetActive ? _leftExDir : undefined,
        rightExhaustDir: rightSock && jetActive ? _rightExDir : undefined,
        jetpackThrottle: jetActive ? jetpackThrottle : 0,
        onOceanSplash: (sx, sz, sc) => {
          const isl4Pose = islands.find((i) => i.def.id === 'island_04_education');
          const yPond = sc < 0.35 && isl4Pose ? isl4Pose.pos.y + 0.025 : undefined;
          spawnOceanSplash(sx, sz, sc, yPond, 'pond_wake');
        },
        onHeatWarning: (worldPos) => {
          for (let s = 0; s < 5; s++) {
            spawnParticle(
              worldPos.x + (Math.random() - 0.5) * 0.16,
              worldPos.y + (Math.random() - 0.5) * 0.12,
              worldPos.z + (Math.random() - 0.5) * 0.16,
              (Math.random() - 0.5) * 1.4,
              0.9 + Math.random() * 1.1,
              (Math.random() - 0.5) * 1.4,
              0.30,
              0.55,
              'jetpack',
              0.5
            );
          }
        },
        onRoastSteam: (worldPos) => {
          spawnParticle(
            worldPos.x + (Math.random() - 0.5) * 0.12,
            worldPos.y + 0.12,
            worldPos.z + (Math.random() - 0.5) * 0.12,
            (Math.random() - 0.5) * 0.18,
            0.65 + Math.random() * 0.35,
            (Math.random() - 0.5) * 0.18,
            0.62,
            0.42,
            'mote',
            0
          );
        },
        onRoastBurst: (worldPos) => {
          onBirdRoasted?.(worldPos);
          for (let s = 0; s < 14; s++) {
            spawnParticle(
              worldPos.x + (Math.random() - 0.5) * 0.24,
              worldPos.y + (Math.random() - 0.5) * 0.18,
              worldPos.z + (Math.random() - 0.5) * 0.24,
              (Math.random() - 0.5) * 2.4,
              1.4 + Math.random() * 1.8,
              (Math.random() - 0.5) * 2.4,
              0.45 + Math.random() * 0.25,
              0.95,
              'jetpack',
              0.9
            );
          }
        },
        onBirdWingFlap: wildlifeSfx?.onWingFlap,
        onDuckQuack: wildlifeSfx?.onDuckQuack,
        onChickChirp: wildlifeSfx?.onChickChirp,
      });

      if (jetActive && (leftSock || rightSock)) {
        jetAccum += dt * (28 + jetpackThrottle * 32);
        while (jetAccum >= 1) {
          jetAccum -= 1;
          for (const sock of [leftSock, rightSock]) {
            if (!sock) continue;
            sock.getWorldPosition(_tmpPos);
            sock.getWorldQuaternion(_tmpQuat);
            _downVec.set(0, -1, 0).applyQuaternion(_tmpQuat);
            const jetSpd = 3.8 + jetpackThrottle * 2.4;
            spawnParticle(
              _tmpPos.x + (Math.random() - 0.5) * 0.03,
              _tmpPos.y - 0.02,
              _tmpPos.z + (Math.random() - 0.5) * 0.03,
              _downVec.x * jetSpd + playerVel.x * 0.15 + (Math.random() - 0.5) * 0.3,
              _downVec.y * jetSpd,
              _downVec.z * jetSpd + playerVel.z * 0.15 + (Math.random() - 0.5) * 0.3,
              0.18 + jetpackThrottle * 0.10,
              0.46 + jetpackThrottle * 0.34,
              'jetpack',
              jetpackThrottle
            );
          }
        }
        // Short-lived (0.50s) billowing smoke trail particles deflecting off physical obstacles
        jetSmokeAccum += dt * (18 + jetpackThrottle * 24);
        while (jetSmokeAccum >= 1) {
          jetSmokeAccum -= 1;
          for (const sock of [leftSock, rightSock]) {
            if (!sock) continue;
            sock.getWorldPosition(_tmpPos);
            sock.getWorldQuaternion(_tmpQuat);
            _downVec.set(0, -1, 0).applyQuaternion(_tmpQuat);
            const smkSpd = 2.0 + jetpackThrottle * 1.4;
            spawnParticle(
              _tmpPos.x + (Math.random() - 0.5) * 0.04,
              _tmpPos.y - 0.16,
              _tmpPos.z + (Math.random() - 0.5) * 0.04,
              _downVec.x * smkSpd + playerVel.x * 0.25 + (Math.random() - 0.5) * 0.42,
              _downVec.y * smkSpd,
              _downVec.z * smkSpd + playerVel.z * 0.25 + (Math.random() - 0.5) * 0.42,
              0.50,
              0.44 + jetpackThrottle * 0.30,
              'smoke',
              0.25
            );
          }
        }
      } else {
        jetAccum = 0;
        jetSmokeAccum = 0;
      }

      // Gentle sunlit ambient motes floating lazily in sky atmosphere
      moteAccum += dt;
      if (moteAccum > 0.32) {
        moteAccum = 0;
        spawnParticle(
          (Math.random() - 0.5) * 20,
          0.5 + Math.random() * 9.5,
          (Math.random() - 0.5) * 16,
          0.18 + Math.random() * 0.15,
          0.10 + Math.random() * 0.08,
          (Math.random() - 0.5) * 0.1,
          2.8,
          0.35,
          'mote',
          0
        );
      }

      for (let i = 0; i < MAX_PARTICLES; i++) {
        const pt = particles[i]!;
        if (!pt.alive) {
          _tmpMat.makeScale(0, 0, 0);
          pMesh.setMatrixAt(i, _tmpMat);
          continue;
        }
        pt.life += dt;
        if (pt.life >= pt.maxLife) {
          pt.alive = false;
          _tmpMat.makeScale(0, 0, 0);
          pMesh.setMatrixAt(i, _tmpMat);
          continue;
        }
        if (pt.kind === 'droplet') {
          pt.vy -= 14.5 * dt;
        } else if (pt.kind === 'mist' || pt.kind === 'foam') {
          pt.vx += (WIND_DIR.x * 0.55 - pt.vx * 1.4) * dt;
          pt.vz += (WIND_DIR.z * 0.55 - pt.vz * 1.4) * dt;
          pt.vy += (pt.kind === 'mist' ? 0.38 : -0.45) * dt;
        } else if (pt.kind === 'grass_fleck' || pt.kind === 'mote') {
          pt.vx += WIND_DIR.x * 0.75 * dt;
          pt.vz += WIND_DIR.z * 0.75 * dt;
          if (pt.kind === 'grass_fleck') pt.vy -= 4.2 * dt;
        } else if (pt.kind === 'jetpack') {
          pt.vx += WIND_DIR.x * 0.9 * dt;
          pt.vz += WIND_DIR.z * 0.9 * dt;
        } else if (pt.kind === 'smoke') {
          pt.vx += (WIND_DIR.x * 0.85 - pt.vx * 1.1) * dt;
          pt.vz += (WIND_DIR.z * 0.85 - pt.vz * 1.1) * dt;
          pt.vy += 0.55 * dt;
        }
        pt.px += pt.vx * dt;
        pt.py += pt.vy * dt;
        pt.pz += pt.vz * dt;
        // Impassable smoke collision deflection off islands & ocean waves (smoke slides outward instead of phasing through!)
        if (pt.kind === 'smoke') {
          if (pt.py < OCEAN_Y + 0.07) {
            pt.py = OCEAN_Y + 0.07;
            if (pt.vy < 0) pt.vy = 0.25;
            pt.vx *= 1.12;
            pt.vz *= 1.12;
          } else {
            for (const islState of islands) {
              const dx = pt.px - islState.pos.x;
              const dz = pt.pz - islState.pos.z;
              const normR = Math.hypot(dx / (islState.def.rx * 0.96), dz / (islState.def.rz * 0.96));
              if (normR < 1.0 && pt.py <= islState.pos.y + 0.08 && pt.py >= islState.pos.y - islState.def.thickness * 0.65) {
                if (pt.py >= islState.pos.y - 0.35) {
                  pt.py = islState.pos.y + 0.08;
                  pt.vy = Math.max(0.22, -pt.vy * 0.15);
                  const radLen = Math.hypot(dx, dz) || 1;
                  pt.vx += (dx / radLen) * 1.45 * dt;
                  pt.vz += (dz / radLen) * 1.45 * dt;
                } else {
                  const radLen = Math.hypot(dx, dz) || 1;
                  pt.px = islState.pos.x + (dx / radLen) * islState.def.rx * 0.98;
                  pt.pz = islState.pos.z + (dz / radLen) * islState.def.rz * 0.98;
                  pt.vx += (dx / radLen) * 1.8 * dt;
                  pt.vz += (dz / radLen) * 1.8 * dt;
                }
                break;
              }
            }
          }
        }
        const u = pt.life / pt.maxLife;
        const s =
          pt.kind === 'mote' || pt.kind === 'mist'
            ? pt.baseScale * (0.45 + Math.sin(u * Math.PI) * 0.95)
            : pt.kind === 'smoke'
              ? pt.baseScale * (0.48 + u * 0.85) * (1 - u * 0.65)
              : pt.baseScale * (1.0 - u) * (pt.kind === 'jetpack' ? 0.90 : 1.05);
        _tmpPos.set(pt.px, pt.py, pt.pz);
        _tmpScale.setScalar(Math.max(0.001, s));
        _tmpMat.compose(_tmpPos, _tmpQuat.identity(), _tmpScale);
        pMesh.setMatrixAt(i, _tmpMat);
      }
      pMesh.instanceMatrix.needsUpdate = true;
      if (pMesh.instanceColor) pMesh.instanceColor.needsUpdate = true;
    },
    dispose: () => {
      lagoonGeo.dispose();
      lagoonMat.dispose();
      seafloorGeo.dispose();
      seafloorMat.dispose();
      seaRocks.length = 0;
      seaRockGeo.dispose();
      seaRockMat.dispose();
      backdropGeo.dispose();
      backdropMat.dispose();
      horizonMistMesh.geometry.dispose();
      horizonMistMat.dispose();
      horizonMistTex?.dispose();
      waterVfxPool.dispose();
      oceanLifeMgr.dispose();
      controlsLegend.dispose();
      rippleGeo.dispose();
      for (const rp of oceanRipples) rp.mat.dispose();
      for (const bs of benchSeats.values()) bs.ringMat.dispose();
      for (const ca of cloudAgents) ca.mat.dispose();
      vineBlossomGeo.dispose();
      for (const vm of vineBlossomMats) vm.dispose();
      krakenShadowMat.dispose();
      krakenShadowMesh.geometry.dispose();
      wfCoreGeo.dispose();
      wfOuterGeo.dispose();
      wfCoreMat.dispose();
      wfOuterMat.dispose();
      wfBeadGeo.dispose();
      wfBeadMat.dispose();
      wfBeadInst.dispose();
      wfCollarMesh.geometry.dispose();
      wfCollarMat.dispose();
      wfFoamGeo.dispose();
      wfFoamMat.dispose();
      grassTuftGeo.dispose();
      grassTuftMat.dispose();
      weatherGeo.dispose();
      weatherMat.dispose();
      for (const wt of weatherTargets) wt.mat.dispose();
      for (const gm of grassIslandMeshes) gm.mesh.dispose();
      daisyGeo.dispose();
      daisyMat.dispose();
      for (const dm of daisyIslandMeshes) dm.dispose();
      sakuraPetalGeo.dispose();
      sakuraPetalMat.dispose();
      for (const sp of sakuraPetalCarpets) sp.dispose();
      wingGeo.dispose();
      for (const bf of butterflies) (bf.wingL.material as THREE.Material).dispose();
      wildlifeMgr.dispose();
      islandFlameOuterMat.dispose();
      islandFlameCoreMat.dispose();
      thrusterPlumeGeo.dispose();
      thrusterThroatGeo.dispose();
      for (const cones of islandExhaustCones.values()) {
        for (const c of cones) {
          scene.remove(c);
          (c.material as THREE.Material).dispose();
          c.traverse((ch) => {
            const cm = ch as THREE.Mesh;
            if (cm !== c && cm.isMesh) {
              (cm.material as THREE.Material).dispose();
            }
          });
        }
      }
      jetConeGeo.dispose();
      jetConeMatL.dispose();
      jetConeMatR.dispose();
      bannerScreenGeo.dispose();
      bannerScreenMat.dispose();
      bannerRenderer.dispose();
      for (const bf of bannerFlames) {
        bf.geometry.dispose();
        (bf.material as THREE.Material).dispose();
      }
      pGeo.dispose();
      pMat.dispose();
      for (const fRes of fixtureDisposables) fRes.dispose();
      mothInst.dispose();
      for (const mats of islandThrusterMats.values()) {
        for (const m of mats) m.dispose();
      }
      CLOUD_PLANE_GEO.dispose();
      for (const ca of cloudAgents) ca.mat.dispose();
      for (const t of texturesToDispose) t.dispose();
      for (const m of mixers) m.mixer.stopAllAction();
    },
  };
}
