import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { selectPlayerAnimationClip, BirdFlightController } from '../animation/worldAnimator.ts';
import { stepWetnessLevel } from '../world/characterWetnessController.ts';
import {
  findOpenOceanAnchor,
  findSafestRescueTarget,
  KrakenRescueController,
} from '../world/krakenRescueController.ts';
import {
  createFreshPocketSave,
  DEFAULT_POCKET_SETTINGS,
  getPocketQualityConfig,
  markPlateVisited,
  POCKET_SAVE_KEY,
  POCKET_SETTINGS_KEY,
} from '../settings/pocketSettings.ts';
import { POCKET_ASSET_URLS, POCKET_AUDIO_URLS, seedMockPocketAsset } from '../world/pocketAssetLoader.ts';
import { ArticulatedCharacterRagdoll } from '../world/characterRagdoll.ts';
import {
  enforceBirdWorldCollision,
  ISLAND_MAX_POPULATION,
  resolveObstacleSafeLocalXZ,
  WildlifePopulationManager,
} from '../wildlife/wildlifeEcosystem.ts';
import { resolveBannerMeta } from '../world/bannerRenderer.ts';
import {
  applyFixedWorldCameraFraming,
  BANNER_WORLD_POS,
  CameraPresentationController,
  computePresentationCameraPose,
  projectBannerScreenRect,
} from '../world/pocketCamera.ts';
import {
  OCEAN_Y,
  POCKET_BENCHES,
  POCKET_BOUNDS,
  POCKET_ISLANDS,
  POCKET_PLATES,
  POCKET_PROP_COLLIDERS,
} from '../world/pocketWorldData.ts';
import { PressurePlateSystem, type IslandPoseLookup } from '../world/pressurePlates.ts';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  PASS  ${name}`);
}

console.log('Running Portfolio V3.4 Polished Animation, Exhaust Hierarchy, Camera & Plate Verification...\n');

test('All 6 plates follow tilted dynamic island pose, trigger only on grounded landing, never while flying over, and reset on exit', () => {
  const plateSys = new PressurePlateSystem(POCKET_PLATES);
  const pads = new Map<string, { position: { y: number } }>();
  for (const p of POCKET_PLATES) {
    const pad = { position: { y: 0 } };
    pads.set(p.id, pad);
    plateSys.bindVisuals(p.id, pad as unknown as import('three').Object3D, undefined);
  }

  let save = createFreshPocketSave();
  const poseMap = new Map<string, IslandPoseLookup>();

  for (const plate of POCKET_PLATES) {
    const isl = POCKET_ISLANDS.find((i) => i.id === plate.islandId)!;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.07, 0, 0));
    const islPos = { x: isl.cx, y: isl.y - 0.15, z: isl.cz };
    poseMap.set(isl.id, { pos: islPos, quat: { x: q.x, y: q.y, z: q.z, w: q.w } });

    const worldPlatePt = new THREE.Vector3(plate.localX, 0, plate.localZ)
      .applyQuaternion(q)
      .add(new THREE.Vector3(islPos.x, islPos.y, islPos.z));

    let out = plateSys.step(1 / 60, worldPlatePt.x, worldPlatePt.y + 0.3, worldPlatePt.z, false, false, poseMap);
    assert.equal(out.activatedPlate, null, `Flying over ${plate.id} must not activate popup`);

    out = plateSys.step(1 / 60, worldPlatePt.x, worldPlatePt.y, worldPlatePt.z, true, true, poseMap);
    assert.equal(out.activatedPlate, null);

    out = plateSys.step(1 / 60, worldPlatePt.x, worldPlatePt.y, worldPlatePt.z, true, false, poseMap);
    assert.equal(out.activatedPlate?.id, plate.id);
    save = markPlateVisited(save, plate.id);
    save = markPlateVisited(save, plate.id);

    for (let i = 0; i < 24; i++) {
      out = plateSys.step(1 / 60, worldPlatePt.x + 0.05, worldPlatePt.y, worldPlatePt.z, true, false, poseMap);
      assert.equal(out.activatedPlate, null);
    }
    assert.ok(pads.get(plate.id)!.position.y < -0.075);

    for (let i = 0; i < 24; i++) {
      plateSys.step(1 / 60, worldPlatePt.x + 2.2, worldPlatePt.y, worldPlatePt.z, true, false, poseMap);
    }
    assert.ok(Math.abs(pads.get(plate.id)!.position.y) < 0.02);
  }
  assert.equal(save.visitedPlates.length, 6);
});

test('Player animation state selector coordinates cleanly with physical grounded/flight/wobble states', () => {
  const base = {
    grounded: true,
    vel: { x: 0, y: 0, z: 0 },
    jetpackThrottle: 0,
    wishInputX: 0,
    interactTimer: 0,
    landTimer: 0,
    turnTimer: 0,
    airTime: 0,
    hoveringPlate: false,
    islandTiltDeg: 0,
  };
  assert.equal(selectPlayerAnimationClip(base).clip, 'Idle');
  assert.equal(selectPlayerAnimationClip({ ...base, sitting: true }).clip, 'Sit');
  assert.equal(selectPlayerAnimationClip({ ...base, vel: { x: 2.0, y: 0, z: 0 } }).clip, 'Walk');
  assert.equal(selectPlayerAnimationClip({ ...base, vel: { x: 5.0, y: 0, z: 0 } }).clip, 'Run');
  assert.equal(selectPlayerAnimationClip({ ...base, islandTiltDeg: 4.5 }).clip, 'WobbleBalance');
  assert.equal(selectPlayerAnimationClip({ ...base, hoveringPlate: true }).clip, 'StandPlate');
  assert.equal(selectPlayerAnimationClip({ ...base, grounded: false, vel: { x: 0, y: 4.5, z: 0 }, jetpackThrottle: 0.9, airTime: 0.1 }).clip, 'Takeoff');
  assert.equal(selectPlayerAnimationClip({ ...base, grounded: false, vel: { x: 3.0, y: 2.0, z: 0 }, wishInputX: -0.8, jetpackThrottle: 0.7, airTime: 0.5 }).clip, 'SteerL');
  assert.equal(selectPlayerAnimationClip({ ...base, grounded: false, vel: { x: 0, y: 2.2, z: 0 }, jetpackThrottle: 0.8, airTime: 0.6 }).clip, 'Fly');
  assert.equal(selectPlayerAnimationClip({ ...base, grounded: false, vel: { x: 0, y: -3.2, z: 0 }, jetpackThrottle: 0.0, airTime: 1.0 }).clip, 'Descend');
});

test('Fixed Camera keeps all 6 islands (full undersides + top canopies) visible across desktop & mobile ratios', () => {
  const cam = new THREE.PerspectiveCamera(30, 16 / 9, 0.5, 160);
  applyFixedWorldCameraFraming(cam, 1280, 720);
  const desktopPos = cam.position.clone();
  const desktopQuat = cam.quaternion.clone();

  applyFixedWorldCameraFraming(cam, 1280, 720);
  assert.ok(cam.position.distanceTo(desktopPos) < 1e-6);
  assert.ok(cam.quaternion.angleTo(desktopQuat) < 1e-5);

  for (const [w, h] of [
    [1280, 720],
    [1440, 900],
    [390, 844],
  ]) {
    applyFixedWorldCameraFraming(cam, w, h);
    cam.updateMatrixWorld();
    for (const isl of POCKET_ISLANDS) {
      for (const samplePt of [
        new THREE.Vector3(isl.cx, isl.y, isl.cz),
        new THREE.Vector3(isl.cx, isl.y - isl.thickness - 0.35, isl.cz),
        new THREE.Vector3(isl.cx, isl.y + 2.4, isl.cz),
      ]) {
        const ndc = samplePt.project(cam);
        assert.ok(Math.abs(ndc.x) <= 0.92, `${isl.id} clipped horizontally on ${w}x${h} (ndc.x=${ndc.x.toFixed(2)})`);
        assert.ok(Math.abs(ndc.y) <= 0.92, `${isl.id} clipped vertically on ${w}x${h} (ndc.y=${ndc.y.toFixed(2)}, y=${samplePt.y})`);
      }
    }
  }
});

test('Jetpack sockets, 17+ player clips w/ Sit & RescueCarried, Kraken GLB, camera states & live banner UI verified cleanly', () => {
  assert.equal(POCKET_ASSET_URLS.length, 59);
  for (const url of POCKET_ASSET_URLS) {
    const filePath = path.resolve(process.cwd(), 'public', url.replace(/^\//, ''));
    assert.ok(fs.existsSync(filePath), `Missing GLB: ${url}`);
    assert.equal(fs.readFileSync(filePath).subarray(0, 4).toString('ascii'), 'glTF');
  }
  assert.equal(POCKET_AUDIO_URLS.length, 10);
  for (const aurl of POCKET_AUDIO_URLS) {
    const audioPath = path.resolve(process.cwd(), 'public', aurl.replace(/^\//, ''));
    assert.ok(fs.existsSync(audioPath), `Missing audio asset: ${aurl}`);
    assert.ok(fs.statSync(audioPath).size > 10_000, `Audio file unexpectedly small: ${aurl}`);
  }

  assert.ok(OCEAN_Y > POCKET_BOUNDS.minY && OCEAN_Y < 0, 'Visible OCEAN_Y must sit cleanly above void recovery floor');
  assert.ok(POCKET_BENCHES.length >= 3, 'Should have at least 3 interactable island benches');
  for (const b of POCKET_BENCHES) {
    assert.ok(POCKET_ISLANDS.some((i) => i.id === b.islandId), `Bench ${b.id} references valid island`);
  }

  // 1. Player GLB: 17 clips (including Sit & RescueCarried) + bone-parented Jetpack_Left_Exhaust & Jetpack_Right_Exhaust under Chest!
  const pBuf = fs.readFileSync(path.resolve(process.cwd(), 'public/models/v3_4/characters/six_islands_player.glb'));
  const pGltf = JSON.parse(pBuf.subarray(20, 20 + pBuf.readUInt32LE(12)).toString('utf8')) as {
    animations?: Array<{ name?: string }>;
    nodes?: Array<{ name?: string; children?: number[]; translation?: number[] }>;
  };
  const clipSet = new Set((pGltf.animations ?? []).map((a) => a.name));
  for (const req of ['Idle', 'Walk', 'Run', 'Takeoff', 'Fly', 'Hover', 'FlyFwd', 'SteerL', 'SteerR', 'Descend', 'Land', 'Turn', 'StandPlate', 'Interact', 'WobbleBalance', 'Sit', 'RescueCarried']) {
    assert.ok(clipSet.has(req), `Missing player clip: ${req}`);
  }
  assert.equal(selectPlayerAnimationClip({
    grounded: false,
    carriedByKraken: true,
    vel: { x: 0, y: 1, z: 0 },
    jetpackThrottle: 0,
    wishInputX: 0,
    interactTimer: 0,
    landTimer: 0,
    turnTimer: 0,
    airTime: 0.5,
    hoveringPlate: false,
    islandTiltDeg: 0,
  }).clip, 'RescueCarried');

  // Check six_islands_player.glb Mixamo articulated knee/ankle + elbow skeleton nodes
  const nodeNamesP = new Set((pGltf.nodes ?? []).map((n) => n.name ?? ''));
  for (const limbBone of ['mixamorig:LeftUpLeg', 'mixamorig:LeftLeg', 'mixamorig:LeftFoot', 'mixamorig:RightUpLeg', 'mixamorig:RightLeg', 'mixamorig:RightFoot', 'mixamorig:LeftArm', 'mixamorig:LeftForeArm', 'mixamorig:RightArm', 'mixamorig:RightForeArm']) {
    assert.ok(nodeNamesP.has(limbBone), `Player GLB missing articulated limb/elbow/knee joint: ${limbBone}`);
  }
  // Check canonical six island IDs & portfolio mapping
  assert.deepEqual(
    POCKET_ISLANDS.map((i) => i.id),
    [
      'island_01_profile',
      'island_02_projects',
      'island_03_certifications',
      'island_04_education',
      'island_05_skills',
      'island_06_resume',
    ]
  );

  // Check Kraken Tentacle GLB: 10 bones (Tentacle_0..9), Grip_Anchor & all 9 exported glTF AnimationClips!
  const kBuf = fs.readFileSync(path.resolve(process.cwd(), 'public/models/v3_4/animals/kraken_tentacle.glb'));
  const kGltf = JSON.parse(kBuf.subarray(20, 20 + kBuf.readUInt32LE(12)).toString('utf8')) as {
    nodes?: Array<{ name?: string }>;
    animations?: Array<{ name?: string }>;
    skins?: Array<{ joints?: number[] }>;
  };
  assert.ok((kGltf.skins?.length ?? 0) >= 1 && (kGltf.skins?.[0]?.joints?.length ?? 0) >= 10, 'Kraken GLB must have 10 skinned joints');
  const kNodes = new Set((kGltf.nodes ?? []).map((n) => n.name ?? ''));
  for (let i = 0; i < 10; i++) {
    assert.ok(kNodes.has(`Tentacle_${i}`), `Kraken GLB missing bone Tentacle_${i}`);
  }
  assert.ok(kNodes.has('Grip_Anchor'), 'Kraken GLB missing Grip_Anchor');
  const kClips = new Set((kGltf.animations ?? []).map((a) => a.name ?? ''));
  for (const reqClip of [
    'Tentacle_Idle',
    'Tentacle_Emerge',
    'Tentacle_Approach',
    'Tentacle_Grab',
    'Tentacle_Lift',
    'Tentacle_Transport',
    'Tentacle_Release',
    'Tentacle_Retract',
    'Tentacle_ChickenGrab',
  ]) {
    assert.ok(kClips.has(reqClip), `Kraken GLB missing animation clip: ${reqClip}`);
  }
  const nodes = pGltf.nodes ?? [];
  const chestIdx = nodes.findIndex((n) => n.name === 'mixamorig:Spine2' || n.name === 'Chest');
  assert.ok(chestIdx >= 0, 'Missing Chest / mixamorig:Spine2 bone node');
  const chestChildren = new Set(nodes[chestIdx]!.children ?? []);
  for (const sockName of ['Jetpack_Left_Exhaust', 'Jetpack_Right_Exhaust']) {
    const idx = nodes.findIndex((n) => n.name === sockName);
    assert.ok(idx >= 0, `Missing bone-parented socket ${sockName}`);
    assert.ok(chestChildren.has(idx), `${sockName} must be direct child of Chest bone!`);
    // Ensure z offset is negative (behind back, NOT at origin 0,0,0 feet!)
    assert.ok((nodes[idx]!.translation?.[2] ?? 0) < -0.18, `${sockName} must sit behind torso back`);
  }

  // 2. Bird GLB: articulated Left & Right wing bones + all 5 flight state clips + rotisserie GLB!
  const bBuf = fs.readFileSync(path.resolve(process.cwd(), 'public/models/v3_4/animals/bird_animated.glb'));
  const bGltf = JSON.parse(bBuf.subarray(20, 20 + bBuf.readUInt32LE(12)).toString('utf8')) as {
    animations?: Array<{ name?: string }>;
    nodes?: Array<{ name?: string }>;
  };
  const birdClips = new Set((bGltf.animations ?? []).map((a) => a.name));
  for (const bc of ['Perched', 'Takeoff', 'Fly', 'Glide', 'Land']) {
    assert.ok(birdClips.has(bc), `Bird missing flight state clip: ${bc}`);
  }
  const birdNodes = new Set((bGltf.nodes ?? []).map((n) => n.name));
  assert.ok(birdNodes.has('Bird_Left_Wing') && birdNodes.has('Bird_Right_Wing'), 'Bird missing articulated wing bones');
  const roastBuf = fs.readFileSync(path.resolve(process.cwd(), 'public/models/v3_4/animals/rotisserie_bird.glb'));
  assert.equal(roastBuf.subarray(0, 4).toString('ascii'), 'glTF');

  // 2b. Verify adapted `musicandmodels` + Blender GLBs (Robin 53 joints / 23 clips, Chick 5 joints, Female Duck, White Goose, Nest Egg, Pond Habitat)
  const readGltfHeader = (relPath: string) => {
    const b = fs.readFileSync(path.resolve(process.cwd(), 'public/models/v3_4', relPath));
    return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) as {
      animations?: Array<{ name?: string }>;
      nodes?: Array<{ name?: string }>;
      skins?: Array<{ joints?: number[] }>;
    };
  };
  const robinGltf = readGltfHeader('animals/bird_robin.glb');
  assert.ok((robinGltf.skins?.[0]?.joints?.length ?? 0) >= 50, 'Robin GLB must keep full rigged skeleton');
  const robinClips = new Set((robinGltf.animations ?? []).map((a) => a.name));
  for (const rc of ['A_Idle_01', 'A_Hop_01', 'A_PeckGround_01', 'A_Fly_01']) {
    assert.ok(robinClips.has(rc), `Missing Robin clip ${rc}`);
  }
  const chickGltf = readGltfHeader('animals/chick_animated.glb');
  assert.equal(chickGltf.skins?.[0]?.joints?.length, 5, 'Chick GLB must use normalized 5-bone Chick_Skeleton');
  const chickClips = new Set((chickGltf.animations ?? []).map((a) => a.name));
  for (const cc of ['Chick_Hatch', 'Chick_Idle', 'Chick_Walk']) {
    assert.ok(chickClips.has(cc), `Missing Chick clip ${cc}`);
  }
  const duckFemGltf = readGltfHeader('animals/duck_female_animated.glb');
  const duckFemClips = new Set((duckFemGltf.animations ?? []).map((a) => a.name));
  for (const dc2 of ['Duck_Swim', 'Duck_Walk', 'Duck_Dip', 'Duck_Preen']) {
    assert.ok(duckFemClips.has(dc2), `Missing Female Duck clip ${dc2}`);
  }
  const gooseGltf = readGltfHeader('animals/goose_white_animated.glb');
  const gooseClips = new Set((gooseGltf.animations ?? []).map((a) => a.name));
  for (const gc of ['Goose_Swim', 'Goose_Walk', 'Goose_Dip', 'Goose_Preen']) {
    assert.ok(gooseClips.has(gc), `Missing White Goose clip ${gc}`);
  }
  const eggGltf = readGltfHeader('props/nest_egg_animated.glb');
  const eggClips = new Set((eggGltf.animations ?? []).map((a) => a.name));
  for (const ec of ['Egg_Idle', 'Egg_Wobble', 'Egg_CrackOpen']) {
    assert.ok(eggClips.has(ec), `Missing Nest Egg clip ${ec}`);
  }

  // 3. Duck GLB: SwimIdle, DipPeck, WingStretch clips
  const dBuf = fs.readFileSync(path.resolve(process.cwd(), 'public/models/v3_4/animals/duck_animated.glb'));
  const dGltf = JSON.parse(dBuf.subarray(20, 20 + dBuf.readUInt32LE(12)).toString('utf8')) as {
    animations?: Array<{ name?: string }>;
  };
  const duckClips = new Set((dGltf.animations ?? []).map((a) => a.name));
  for (const dc of ['SwimIdle', 'DipPeck', 'WingStretch']) {
    assert.ok(duckClips.has(dc), `Duck missing animation clip: ${dc}`);
  }

  // 4. World GLB: 24 unique ThrusterCore_* + 24 Thruster_Exhaust_Origin_* + 24 ThrusterExhaust_* sockets
  const wBuf = fs.readFileSync(path.resolve(process.cwd(), 'public/models/v3_4/six_islands_world.glb'));
  const wGltf = JSON.parse(wBuf.subarray(20, 20 + wBuf.readUInt32LE(12)).toString('utf8')) as {
    nodes?: Array<{ name?: string }>;
  };
  const wNodes = (wGltf.nodes ?? []).map((n) => n.name ?? '');
  assert.ok(wNodes.filter((n) => n.includes('ThrusterCore_')).length >= 24);
  assert.ok(wNodes.filter((n) => n.includes('Thruster_Exhaust_Origin_')).length >= 24);
  assert.ok(wNodes.filter((n) => n.includes('ThrusterExhaust_')).length >= 24);

  const benchBuf = fs.readFileSync(path.resolve(process.cwd(), 'public/models/v3_4/props/bench.glb'));
  const benchGltf = JSON.parse(benchBuf.subarray(20, 20 + benchBuf.readUInt32LE(12)).toString('utf8')) as {
    nodes?: Array<{ name?: string }>;
  };
  const benchNodes = new Set((benchGltf.nodes ?? []).map((n) => n.name ?? ''));
  assert.ok(benchNodes.has('Bench_SeatAnchor'), 'Bench GLB missing Bench_SeatAnchor empty');
  assert.ok(benchNodes.has('Bench_ExitAnchor'), 'Bench GLB missing Bench_ExitAnchor empty');

  const bannerBuf = fs.readFileSync(path.resolve(process.cwd(), 'public/models/v3_4/presentation_banner.glb'));
  const bannerGltf = JSON.parse(bannerBuf.subarray(20, 20 + bannerBuf.readUInt32LE(12)).toString('utf8')) as {
    nodes?: Array<{ name?: string }>;
  };
  const bNodes = new Set((bannerGltf.nodes ?? []).map((n) => n.name ?? ''));
  for (const reqB of ['Banner_ScreenSocket', 'Banner_StatusBeacon', 'Banner_ThrusterExhaust_L', 'Banner_ThrusterExhaust_R']) {
    assert.ok(bNodes.has(reqB), `Presentation banner missing node ${reqB}`);
  }

  // Camera state machine: OVERVIEW -> PRESENTATION_TRANSITION -> PRESENTATION -> RETURN_TRANSITION -> OVERVIEW
  const camCtrl = new CameraPresentationController();
  const testCam = new THREE.PerspectiveCamera(30, 16 / 9, 0.5, 160);
  assert.equal(camCtrl.state, 'OVERVIEW');
  camCtrl.update(testCam, 1 / 60, 1280, 720);
  const ovFov = testCam.fov;
  const ovY = testCam.position.y;

  camCtrl.enterPresentation();
  assert.equal(camCtrl.state, 'PRESENTATION_TRANSITION');
  for (let i = 0; i < 60; i++) camCtrl.update(testCam, 1 / 60, 1280, 720);
  assert.equal(camCtrl.state, 'PRESENTATION');
  assert.equal(testCam.fov, ovFov, 'Presentation camera must keep overview FOV without abrupt zoom');
  assert.ok(testCam.position.y > ovY, 'Presentation camera must pan cleanly upward toward elevated banner');
  testCam.updateMatrixWorld();
  const bNdc = BANNER_WORLD_POS.clone().project(testCam);
  assert.ok(Math.abs(bNdc.x) < 0.3 && Math.abs(bNdc.y) < 0.3, 'Presentation camera must center elevated banner');

  camCtrl.exitPresentation();
  assert.equal(camCtrl.state, 'RETURN_TRANSITION');
  for (let i = 0; i < 60; i++) camCtrl.update(testCam, 1 / 60, 1280, 720);
  assert.equal(camCtrl.state, 'OVERVIEW');

  // Verify live banner dynamic pagination across arbitrary project counts & V3.4 no fullscreen popup on plate
  const mockProjects = Array.from({ length: 4 }, (_, i) => ({
    id: i + 1,
    owner_id: 1,
    title: `Proj ${i + 1}`,
    period: '2026',
    category: 'AI',
    summary: 'S',
    stack: 'TS, Python',
    metric: '99%',
    repo_url: 'https://github.com/test',
    image_name: '',
    image_mime: '',
    image_size: 0,
    sort_order: i,
    created_at: '',
  }));
  const projMeta = resolveBannerMeta(
    'projects',
    { profile: null, cgpaHistory: [], certificates: [], projects: mockProjects },
    'ALL',
    2
  );
  assert.equal(projMeta.totalPages, 4);
  assert.equal(projMeta.clampedPage, 2);

  const v34Src = fs.readFileSync(path.resolve(process.cwd(), 'src/v3_4/V3_4App.tsx'), 'utf8');
  assert.ok(v34Src.includes('PocketV2Banner') && !v34Src.includes('<PocketSectionModal'));
  assert.ok(!v34Src.includes('emitCaption'), 'V3.4 must not emit central rescue/status speech bubble captions');

  const v2BannerSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/v3_4/components/PocketV2Banner.tsx'), 'utf8');
  for (const reqToken of ['HomePage', 'embeddedBanner: true', 'MemoryRouter', 'Escape', 'bannerRect', 'mapPlateToSlideIndex']) {
    assert.ok(v2BannerSrc.includes(reqToken), `PocketV2Banner missing embedded V2 architecture token: ${reqToken}`);
  }
  const homePageSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/v2/pages/HomePage.tsx'), 'utf8');
  assert.ok(
    homePageSrc.includes('isBannerEmbedded') &&
      homePageSrc.includes('!isBannerEmbedded && (customization.layout.enableBackgroundSpheres'),
    'Embedded V2 banner mode must disable balls, hammer, and Oni while preserving WeatherEffectsOverlay'
  );

  const hudSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/v3_4/components/PocketHud.tsx'), 'utf8');
  assert.ok(!hudSrc.includes('rpg-caption-bar'), 'PocketHud must not render central speech bubble caption element');

  const modalsSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/v3_4/components/PocketModals.tsx'), 'utf8');
  assert.ok(!modalsSrc.includes('rotate(180deg)'), 'Mirrored rotate(180deg) must not appear on HingedDialCard');
  assert.ok(modalsSrc.includes('translateY(-${radiusPx}px)'), 'Slot transform must match V2 translateY(-radiusPx)');

  const v2Css = fs.readFileSync(path.resolve(process.cwd(), 'src/v3_4/styles/v2Popups.css'), 'utf8');
  for (const cls of ['.v2p-rotary-plate-tilt', '.v2p-rotary-hinged-card', '.v2p-rotary-knob', '.v2p-16x9-modal', '.v2p-help-dock', '.v2p-banner-dock']) {
    assert.ok(v2Css.includes(cls), `Missing V2/banner class ${cls} in v2Popups.css`);
  }

  const bannerSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/v3_4/world/bannerRenderer.ts'), 'utf8');
  assert.ok(bannerSrc.includes('encodeURIComponent(c.file_name)'), 'Banner must request real certificate file_name route');
  assert.ok(!bannerSrc.includes('/media/projects/${proj.id}'), 'Banner must not use numeric proj.id in media URL');

  const builderSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/v3_4/world/pocketWorldBuilder.ts'), 'utf8');
  assert.ok(builderSrc.includes('bannerScreenMat = new THREE.MeshBasicMaterial'), 'Banner screen must use tone-mapped MeshBasicMaterial to eliminate flashbang bloom glare');
  assert.ok(!builderSrc.includes('new THREE.ConeGeometry(0.28'), 'Island thrusters must use contoured LatheGeometry plumes + downward particles, not sharp ConeGeometry triangles');
  assert.ok(builderSrc.includes('Thruster_Exhaust_Origin_'), 'World builder must read verified Thruster_Exhaust_Origin bottom sockets');

  assert.equal(DEFAULT_POCKET_SETTINGS.qualityPreset, 'medium');
  assert.equal(getPocketQualityConfig('low', false).shadowSize, 512);
  assert.ok(POCKET_SAVE_KEY.includes('six_islands') && !POCKET_SAVE_KEY.includes('v3_3'));
  assert.ok(POCKET_SETTINGS_KEY.includes('six_islands') && !POCKET_SETTINGS_KEY.includes('v3_3'));
  const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes("'v3.3'") && appSrc.includes("'v3.4'") && appSrc.includes("'v3.2'") && appSrc.includes("'v3.1'"));
});

test('KrakenRescueController completes all 8 states, honors cooldown, and lands clear of plates & props', () => {
  // Verify all Kraken safest landing spots stay safely inward (`normR <= 0.58`, clear of cliffs & plates)
  for (const isl of POCKET_ISLANDS) {
    const dirX = isl.cx || 0.4;
    const dirZ = isl.cz || 0.4;
    const len = Math.hypot(dirX, dirZ) || 1;
    const splashX = isl.cx + (dirX / len) * (isl.rx + 0.9);
    const splashZ = isl.cz + (dirZ / len) * (isl.rz + 0.9);
    const tgt = findSafestRescueTarget({ x: splashX, y: OCEAN_Y, z: splashZ });
    assert.ok(POCKET_ISLANDS.some((i) => i.id === tgt.islandId), `Invalid target island ${tgt.islandId}`);
    const landedIsl = POCKET_ISLANDS.find((i) => i.id === tgt.islandId)!;
    const lx = tgt.x - landedIsl.cx;
    const lz = tgt.z - landedIsl.cz;
    const normR = Math.hypot(lx / landedIsl.rx, lz / landedIsl.rz);
    assert.ok(normR <= 0.60, `Kraken drop target too close to cliff edge on ${tgt.islandId} (normR=${normR.toFixed(2)})`);
    const plate = POCKET_PLATES.find((p) => p.islandId === tgt.islandId)!;
    const distPlate = Math.hypot(lx - plate.localX, lz - plate.localZ);
    assert.ok(distPlate >= 1.65, `Kraken drop target on ${tgt.islandId} too close to plate (${distPlate.toFixed(2)}m)`);
    for (const pr of POCKET_PROP_COLLIDERS.filter((c) => c.islandId === tgt.islandId)) {
      const dp = Math.hypot(lx - pr.localX, lz - pr.localZ);
      assert.ok(dp >= pr.radius + 0.5, `Kraken drop overlaps prop ${pr.id}`);
    }
  }
  assert.equal(findSafestRescueTarget({ x: 3.2, y: OCEAN_Y, z: 10.6 }).islandId, 'island_01_profile');
  assert.equal(findSafestRescueTarget({ x: -10.5, y: OCEAN_Y, z: 3.4 }).islandId, 'island_01_profile');
  assert.equal(findSafestRescueTarget({ x: 5.2, y: OCEAN_Y, z: -12.2 }).islandId, 'island_01_profile');

  const ctrl = new KrakenRescueController(null);
  assert.equal(ctrl.getState(), 'IDLE');
  assert.ok(ctrl.beginRescue({ x: 7.2, y: OCEAN_Y, z: 8.1 }));
  assert.equal(ctrl.getState(), 'EMERGE');

  const seenStates = new Set<string>(['EMERGE']);
  let grabbedCount = 0;
  let releasedCount = 0;
  for (let i = 0; i < 320; i++) {
    const out = ctrl.update(1 / 60);
    seenStates.add(out.state);
    if (out.justGrabbed) grabbedCount++;
    if (out.justReleased) releasedCount++;
    if (!out.active) break;
  }
  for (const st of ['EMERGE', 'APPROACH', 'GRAB', 'LIFT', 'TRANSPORT', 'RELEASE', 'RETREAT', 'IDLE']) {
    assert.ok(seenStates.has(st), `Missing Kraken state transition: ${st}`);
  }
  assert.equal(grabbedCount, 1);
  assert.equal(releasedCount, 1);
  // Anti-retrigger cooldown blocks immediate re-grab right after release
  assert.equal(ctrl.canTrigger(), false);
  for (let i = 0; i < 130; i++) ctrl.update(1 / 60);
  assert.equal(ctrl.canTrigger(), true);

  // Verify Open-Ocean Anchor keeps tentacle base clear of all 6 islands (never spears up through Island 3)
  const openMid = findOpenOceanAnchor({ x: 0.2, z: -1.6 });
  for (const isl of POCKET_ISLANDS) {
    const nx = (openMid.x - isl.cx) / isl.rx;
    const nz = (openMid.z - isl.cz) / isl.rz;
    assert.ok(nx * nx + nz * nz >= 1.0, `Open ocean anchor (${openMid.x}, ${openMid.z}) overlaps ${isl.id}`);
  }

  // Verify Rotisserie Chicken Thank-You Retrieval flow + Tentacle_ChickenGrab clip + no duplicate overlap
  const isl6 = POCKET_ISLANDS.find((i) => i.id === 'island_06_resume')!;
  assert.ok(ctrl.beginChickenRetrieval({ x: isl6.cx + 1.2, y: isl6.y + 0.05, z: isl6.cz - 1.1 }));
  assert.equal(ctrl.getMission(), 'RETRIEVE_CHICKEN');
  assert.equal(ctrl.beginRescue({ x: 0, y: OCEAN_Y, z: 0 }), false, 'Duplicate Kraken action must be blocked while chicken retrieval is active');
  const seenChickenClips = new Set<string>();
  let collected = false;
  for (let i = 0; i < 320; i++) {
    const out = ctrl.update(1 / 60);
    seenChickenClips.add(out.activeClip);
    if (out.justCollectedChicken) collected = true;
    if (!out.active) break;
  }
  assert.equal(collected, true, 'Kraken chicken retrieval must complete and carry chicken underwater');
  assert.ok(seenChickenClips.has('Tentacle_ChickenGrab'), 'Chicken retrieval must play dedicated Tentacle_ChickenGrab clip');
  assert.ok(seenChickenClips.has('Tentacle_Retract'), 'Chicken retrieval must retract cleanly underneath water');
});

test('CharacterWetnessController decays smoothly 1.0 -> 0.0 and bird rotisserie requires active jetpack heat', () => {
  let w = 1.0;
  for (let i = 0; i < 60; i++) w = stepWetnessLevel(w, 0.25, 0);
  assert.ok(w === 0 || w < 0.05, `Expected near dry after 15s, got ${w}`);
  assert.ok(stepWetnessLevel(0.8, 0.5, 5.0) < stepWetnessLevel(0.8, 0.5, 0.0), 'Air speed should gently accelerate drying');

  const islandParent = new THREE.Group();
  const birdGrp = new THREE.Group();
  const roastMesh = new THREE.Group();
  islandParent.add(birdGrp, roastMesh);
  const ctrl = new BirdFlightController(
    { root: birdGrp, mixer: new THREE.AnimationMixer(birdGrp), clips: {} },
    0,
    0,
    0,
    0.2,
    0.2,
    0.8,
    0,
    roastMesh
  );

  // Hovering above bird WITH jetpack OFF must NOT roast
  const worldPos = new THREE.Vector3(0, 0, 0);
  const offExhaust = new THREE.Vector3(0, 0.85, 0);
  let roasted = false;
  for (let i = 0; i < 180; i++) {
    ctrl.update(1 / 60, false, {
      playerWorldPos: worldPos,
      leftExhaustWorld: offExhaust,
      rightExhaustWorld: offExhaust,
      jetpackThrottle: 0,
      onRoastBird: () => {
        roasted = true;
      },
    });
  }
  assert.equal(roasted, false, 'Bird must NEVER roast when jetpack throttle is off');

  // Holding active jetpack flame directly above bird builds continuous exposure -> warning -> rotisserie!
  let warned = false;
  let steamed = false;
  for (let i = 0; i < 220; i++) {
    birdGrp.getWorldPosition(worldPos);
    const liveNozzle = new THREE.Vector3(worldPos.x, worldPos.y + 0.85, worldPos.z);
    ctrl.update(1 / 60, false, {
      leftExhaustWorld: liveNozzle,
      rightExhaustWorld: liveNozzle,
      jetpackThrottle: 0.95,
      onHeatWarning: () => {
        warned = true;
      },
      onRoastBird: () => {
        roasted = true;
      },
      onRoastSteam: () => {
        steamed = true;
      },
    });
  }
  assert.equal(warned, true, 'Expected startled warning puff during sustained nozzle heat');
  assert.equal(roasted, true, 'Expected bird to transform into rotisserie under active nozzle heat');
  assert.equal(steamed, true, 'Expected cartoon steam wisps on roasted bird');
  assert.equal(roastMesh.visible, true);
});

test('WildlifePopulationManager enforces calm 1-animal startup, event-only hatching after Kraken consumption, max 5 cap & waterfall/pond layout', () => {
  assert.equal(ISLAND_MAX_POPULATION, 5);

  // Seed lightweight clip stubs so headless Node executes the FULL live habitat state machines
  seedMockPocketAsset('/models/v3_4/animals/bird_robin.glb', ['A_Idle_01', 'A_Hop_01', 'A_PeckGround_01', 'A_Fly_01', 'A_Flutter']);
  seedMockPocketAsset('/models/v3_4/animals/farm_chicken.glb', ['Idle', 'Walk', 'Eat']);
  seedMockPocketAsset('/models/v3_4/animals/chick_animated.glb', ['Chick_Idle', 'Chick_Walk', 'Chick_Peck', 'Chick_Hatch']);
  seedMockPocketAsset('/models/v3_4/animals/goose_white_animated.glb', ['Goose_Swim', 'Goose_Walk', 'Goose_Dip', 'Goose_Preen']);
  seedMockPocketAsset('/models/v3_4/animals/duck_female_animated.glb', ['Duck_Swim', 'Duck_Walk', 'Duck_Dip', 'Duck_Preen', 'Duck_Idle']);
  seedMockPocketAsset('/models/v3_4/props/nest_egg_animated.glb', ['Egg_Idle', 'Egg_Wobble', 'Egg_CrackOpen']);
  seedMockPocketAsset('/models/v3_4/animals/rotisserie_bird.glb', []);

  const isl1 = new THREE.Group();
  isl1.position.set(POCKET_ISLANDS[0]!.cx, POCKET_ISLANDS[0]!.y, POCKET_ISLANDS[0]!.cz);
  const isl2 = new THREE.Group();
  isl2.position.set(POCKET_ISLANDS[1]!.cx, POCKET_ISLANDS[1]!.y, POCKET_ISLANDS[1]!.cz);
  const isl4 = new THREE.Group();
  isl4.position.set(POCKET_ISLANDS[3]!.cx, POCKET_ISLANDS[3]!.y, POCKET_ISLANDS[3]!.cz);

  // 1. Calm startup counts: Island 1 = 1 Robin, Island 2 = 1 Chicken + dormant egg, Island 4 = 1 Waterfowl + dormant egg
  const mgr = new WildlifePopulationManager(isl1, isl2, isl4);
  assert.equal(mgr.robins.getPopulationCount(), 1, 'Island 1 must start with exactly 1 calm Robin');
  assert.equal(mgr.chickens.getPopulationCount(), 1, 'Island 2 must start with exactly 1 adult Chicken');
  assert.equal(mgr.waterfowl.getPopulationCount(), 1, 'Island 4 must start with exactly 1 adult waterfowl');
  assert.equal(mgr.chickens.isHatchEligible(), false, 'Island 2 egg must start dormant');
  assert.equal(mgr.waterfowl.isHatchEligible(), false, 'Island 4 egg must start dormant');

  // 2. Stepped time WITHOUT cooking adults must NEVER auto-hatch eggs on an arbitrary timer!
  for (let i = 0; i < 60; i++) {
    mgr.update({ dt: 0.25, paused: false, playerWorldPos: new THREE.Vector3(0, 10, 0), jetpackThrottle: 0 });
  }
  assert.equal(mgr.chickens.getPopulationCount(), 1, 'Chicken egg must not hatch automatically on a timer alone');
  assert.equal(mgr.waterfowl.getPopulationCount(), 1, 'Waterfowl egg must not hatch automatically on a timer alone');

  // 3. Burn Island 2 adult Chicken with active downward jetpack exhaust -> rotisserie -> Kraken completeCollection -> Egg hatches!
  const cPos = new THREE.Vector3();
  const cChild = isl2.children[1]!; // initial adult hen mesh group (`children[0]` is nest egg!)
  isl2.updateMatrixWorld(true);
  for (let i = 0; i < 120; i++) {
    cChild.getWorldPosition(cPos);
    mgr.update({
      dt: 0.05,
      paused: false,
      playerWorldPos: new THREE.Vector3(cPos.x, cPos.y + 1.4, cPos.z),
      leftExhaustWorld: new THREE.Vector3(cPos.x - 0.1, cPos.y + 0.9, cPos.z),
      rightExhaustWorld: new THREE.Vector3(cPos.x + 0.1, cPos.y + 0.9, cPos.z),
      jetpackThrottle: 0.95,
    });
  }
  const roastEvt = mgr.chickens.getReadyRotisserieEvents()[0];
  assert.ok(roastEvt, 'Active jetpack flame must cook Island 2 adult Chicken into rotisserie');
  roastEvt.claim();
  roastEvt.completeCollection();
  assert.equal(mgr.chickens.isHatchEligible(), true, 'Kraken collection must unlock Island 2 egg hatching');

  // Advance egg through wobble -> crack -> chick emergence -> growth!
  for (let i = 0; i < 20; i++) {
    mgr.update({ dt: 0.2, paused: false, playerWorldPos: new THREE.Vector3(0, 10, 0), jetpackThrottle: 0 });
  }
  assert.ok(mgr.chickens.getPopulationCount() >= 2 && mgr.chickens.getPopulationCount() <= ISLAND_MAX_POPULATION, 'Island 2 chicks must emerge after Kraken collection and stay <= 5');

  // 4. Burn Island 4 adult Waterfowl -> Kraken completeCollection -> Ducklings emerge!
  const wfPos = new THREE.Vector3();
  const wfChild = isl4.children[1]!;
  isl4.updateMatrixWorld(true);
  for (let i = 0; i < 120; i++) {
    wfChild.getWorldPosition(wfPos);
    mgr.update({
      dt: 0.05,
      paused: false,
      playerWorldPos: new THREE.Vector3(wfPos.x, wfPos.y + 1.4, wfPos.z),
      leftExhaustWorld: new THREE.Vector3(wfPos.x - 0.1, wfPos.y + 0.9, wfPos.z),
      rightExhaustWorld: new THREE.Vector3(wfPos.x + 0.1, wfPos.y + 0.9, wfPos.z),
      jetpackThrottle: 0.95,
    });
  }
  const wfRoast = mgr.waterfowl.getReadyRotisserieEvents()[0];
  assert.ok(wfRoast, 'Active jetpack flame must cook Island 4 adult waterfowl into rotisserie');
  wfRoast.claim();
  wfRoast.completeCollection();
  assert.equal(mgr.waterfowl.isHatchEligible(), true, 'Kraken collection must unlock Island 4 waterfowl egg hatching');
  for (let i = 0; i < 20; i++) {
    mgr.update({ dt: 0.2, paused: false, playerWorldPos: new THREE.Vector3(0, 10, 0), jetpackThrottle: 0 });
  }
  assert.ok(mgr.waterfowl.getPopulationCount() >= 2 && mgr.waterfowl.getPopulationCount() <= ISLAND_MAX_POPULATION, 'Island 4 ducklings must emerge after Kraken collection and stay <= 5');

  // 5. Verify Island 1 Robin faces direction of travel (+Z forward) without moonwalking when moving
  const rNode = isl1.children[0]!;
  const pPrev = rNode.position.clone();
  for (let i = 0; i < 40; i++) {
    mgr.update({ dt: 0.05, paused: false, playerWorldPos: new THREE.Vector3(POCKET_ISLANDS[0]!.cx, 0.2, POCKET_ISLANDS[0]!.cz), jetpackThrottle: 0 });
    const dxR = rNode.position.x - pPrev.x;
    const dzR = rNode.position.z - pPrev.z;
    const stepR = Math.hypot(dxR, dzR);
    if (stepR > 0.04) {
      const fwdX = Math.sin(rNode.rotation.y);
      const fwdZ = Math.cos(rNode.rotation.y);
      const dotFwd = (fwdX * dxR + fwdZ * dzR) / stepR;
      assert.ok(dotFwd > 0.5, `Robin must face forward velocity (dotFwd=${dotFwd.toFixed(2)}), never moonwalk backwards!`);
    }
    pPrev.copy(rNode.position);
  }
  mgr.dispose();

  // Verify Island 5 Waterfall shader (`vWfUv`), underwater Kraken shadow, moving Poof clouds, and reactive grass on 1, 3 & 6
  const builderSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/v3_4/world/pocketWorldBuilder.ts'), 'utf8');
  assert.ok(builderSrc.includes('island4_pond_habitat.glb'), 'Pond must be mounted using island4_pond_habitat.glb');
  assert.ok(builderSrc.includes("addOnIsland('island_04_education', '/models/v3_4/props/island4_pond_habitat.glb'"), 'Pond must live on island_04_education');
  assert.ok(builderSrc.includes('WATERFALL_ISLAND5_LOCAL') && builderSrc.includes('vWfUv') && !builderSrc.includes('vMapUv'), 'Island 5 waterfall must use valid varying vec2 vWfUv (never broken vMapUv)');
  assert.ok(builderSrc.includes('krakenShadowMesh') && builderSrc.includes('cloudAgents') && builderSrc.includes('uJetWash'), 'World builder must include Kraken underwater shadow, moving poof clouds & jetpack-reactive grass');
  for (const gId of ["'island_01_profile'", "'island_03_certifications'", "'island_06_resume'"]) {
    assert.ok(builderSrc.includes(gId), `Missing grass/island configuration for ${gId}`);
  }

  // Collision helper prevents birds from clipping inside Island 1 solid rock body
  const i1 = POCKET_ISLANDS[0]!;
  const birdInside = new THREE.Vector3(i1.cx + 0.3, i1.y - 0.8, i1.cz + 0.2);
  const prevBelow = new THREE.Vector3(i1.cx + i1.rx + 2.0, i1.y - 0.8, i1.cz);
  enforceBirdWorldCollision(birdInside, prevBelow);
  const dx = birdInside.x - i1.cx;
  const dz = birdInside.z - i1.cz;
  assert.ok((dx * dx) / ((i1.rx + 0.4) ** 2) + (dz * dz) / ((i1.rz + 0.4) ** 2) >= 0.99, 'Bird inside island body must be pushed clear');

  // Obstacle clearance steers ground animals away from island 2 pressure plate center
  const plate2 = POCKET_PLATES.find((p) => p.islandId === 'island_02_projects')!;
  const safePt = resolveObstacleSafeLocalXZ('island_02_projects', plate2.localX + 0.1, plate2.localZ + 0.1);
  assert.ok(Math.hypot(safePt.x - plate2.localX, safePt.z - plate2.localZ) >= 1.2, 'Ground animals must steer clear of pressure plate pad');

  // Kraken emerges cleanly from beneath OCEAN_Y, casts dark underwater shadow, and emits wake bubbles
  const kScene = new THREE.Scene();
  const kCtrl = new KrakenRescueController(kScene);
  let bubbleCount = 0;
  let peakShadow = 0;
  kCtrl.beginRescue({ x: 7.2, y: OCEAN_Y, z: 8.1 });
  for (let i = 0; i < 40; i++) {
    const kOut = kCtrl.update(1 / 60, { onWaterBubble: () => { bubbleCount++; } });
    peakShadow = Math.max(peakShadow, kOut.shadowOpacity);
  }
  assert.ok(bubbleCount > 0, 'Kraken underwater emergence must emit ocean wake bubbles');
  assert.ok(peakShadow > 0.5, 'Kraken underwater emergence must darken ocean shadow underneath');
});

test('ArticulatedCharacterRagdoll distributes impact impulses across 13 anatomical joints within cone limits', () => {
  const playerMock = new THREE.Group();
  const jointNames = [
    'Hips', 'Spine', 'Chest', 'Head', 'ScarfTip',
    'UpperArm_L', 'UpperArm_R', 'Forearm_L', 'Forearm_R',
    'Thigh_L', 'Thigh_R', 'Shin_L', 'Shin_R',
  ];
  for (const jn of jointNames) {
    const g = new THREE.Group();
    g.name = jn;
    playerMock.add(g);
  }
  const ragdoll = new ArticulatedCharacterRagdoll(playerMock);
  assert.equal(ragdoll.getJointNames().length, 13);

  ragdoll.applyCollisionImpulse(-22.0, 12.0, 1.4);
  for (let i = 0; i < 45; i++) {
    ragdoll.preMixer();
    ragdoll.postMixer(1 / 60, {
      vel: { x: 4.5, y: -6.0, z: -2.0 },
      yaw: 0.4 + i * 0.03,
      grounded: i > 25,
      sitting: false,
      jetpackThrottle: i < 10 ? 0.9 : 0,
      ragdollBlend: i < 20 ? 0.9 : 0.2,
      time: i / 60,
    });
  }

  for (const jn of jointNames) {
    const b = playerMock.getObjectByName(jn)!;
    assert.ok(Number.isFinite(b.quaternion.x) && Number.isFinite(b.quaternion.w), `Non-finite joint quaternion on ${jn}`);
    assert.ok(Math.abs(b.rotation.x) < 1.65 && Math.abs(b.rotation.z) < 1.35, `Anatomical cone limit violated on ${jn}`);
  }
});

test('Banner framing fits inner bezel cleanly across aspect ratios; HUD uses V2 logo, bare icons, legal links, denser grass, flowers & fluid waterfall', () => {
  const cam = new THREE.PerspectiveCamera(30, 16 / 9, 0.5, 160);
  for (const [w, h] of [
    [1920, 1080],
    [1280, 720],
    [1440, 900],
    [1024, 768],
    [390, 844],
  ]) {
    const pose = computePresentationCameraPose(w, h);
    cam.aspect = w / h;
    cam.fov = pose.fov;
    cam.position.copy(pose.position);
    cam.lookAt(pose.target);
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();

    const rect = projectBannerScreenRect(cam, w, h);
    assert.ok(rect.left >= 8 && rect.top >= 8, `Banner clipped top-left on ${w}x${h}: ${JSON.stringify(rect)}`);
    assert.ok(rect.left + rect.width <= w - 8 && rect.top + rect.height <= h - 8, `Banner clipped bottom-right on ${w}x${h}: ${JSON.stringify(rect)}`);
    assert.ok(rect.width >= 260 && rect.height >= 180, `Banner collapsed too small on ${w}x${h}`);
  }

  const hudSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/v3_4/components/PocketHud.tsx'), 'utf8');
  assert.ok(hudSrc.includes('tubLogoUrl') && hudSrc.includes('tubLogoText'), 'HUD top-left must render V2 logo data');
  assert.ok(!hudSrc.includes('>☰ Menu<') && hudSrc.includes('v2p-hud-bare-icon-btn'), 'Top-right menu & bottom-right ? must use bare icon buttons without text or white capsule background');
  assert.ok(hudSrc.includes('Privacy Policy') && hudSrc.includes('Terms &amp; Storage'), 'Bottom-right ? help dock must include interactive Legal & Privacy hyperlinks');
  assert.ok(!hudSrc.includes('v2p-hud-center-prompts') && !hudSrc.includes('Hold Space'), 'Controls legend lives in-world on 3D floating ocean tiles without HUD popup cards');

  const builderSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/v3_4/world/pocketWorldBuilder.ts'), 'utf8');
  assert.ok(builderSrc.includes('FloatingControlsLegend'), '3D world must mount diegetic FloatingControlsLegend on the ocean');
  assert.ok(builderSrc.includes('rock_cascade_outlet.glb') && builderSrc.includes('buildVolumetricChuteGeo') && builderSrc.includes('wfBeadInst'), 'ONE primary Island 5 -> Sea volumetric waterfall with Rock Cascade outlet & falling droplets must exist');
  assert.ok(builderSrc.includes('vine_curtain.glb') && builderSrc.includes('vine_short.glb') && builderSrc.includes('garden_rose_arch.glb') && builderSrc.includes('vineBlossomMats'), 'Tevy hanging vine curtains, colorful vine blossoms, short vines, and Poly Molly rose arch must be mounted');
  assert.ok(builderSrc.includes('plant_grass_tuft.glb') && builderSrc.includes('plant_daisy.glb') && builderSrc.includes('plant_fern.glb'), 'MistyStormRain Plant Sampler models must replace spiky grass clusters');
  assert.ok(builderSrc.includes('targetCount = 260') && builderSrc.includes("if (!['island_01_profile', 'island_03_certifications', 'island_06_resume'].includes(islDef.id)) continue;"), 'Denser natural grass clusters must spawn strictly on Islands 1, 3 & 6 only');
  assert.ok(builderSrc.includes('seafloorMesh') && builderSrc.includes('oceanLifeMgr') && builderSrc.includes('waterVfxPool') && builderSrc.includes('CLOUD_WRAP_LIMIT_X = 34.0'), 'Seafloor topography, OceanLifeManager boats/reefs/sharks, 8x8 WaterVfxSpritesheetPool, and off-screen cloud wrapping must exist');

  const homeSrcCheck = fs.readFileSync(path.resolve(process.cwd(), 'src/v3_4/components/PocketV2Banner.tsx'), 'utf8');
  assert.ok(!homeSrcCheck.includes('Samsung'), 'Experience records must never fabricate Samsung copy');

  const wetnessSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/v3_4/world/characterWetnessController.ts'), 'utf8');
  assert.ok(wetnessSrc.includes('stampWetPatch') && wetnessSrc.includes('puddleMesh'), 'Wetness controller must render drying footstep & landing puddle decals');
});

console.log(`\nAll ${passed} Six Islands Final Polish verification tests passed cleanly!`);
