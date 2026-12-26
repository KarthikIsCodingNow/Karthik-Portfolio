import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  advanceQuestForAction,
  canUnlockZone,
  CHAPTER_META,
  createFreshSave,
  deriveMemoryFromChapter,
  discoverDistrict,
  getChapterNpcDialogue,
  getMemoryProgress,
  migrateAndLoadSave,
} from '../story/questEngine.ts';
import { computeNavigationRoute } from '../story/navigationSystem.ts';
import { createCameraController } from '../world/camera/cameraController.ts';
import { computeObjectiveWindSample } from '../world/environment/windAndParticles.ts';
import { calculateClockAngles, computeDaylightProfile } from '../world/environment/skyAndAtmosphere.ts';
import {
  createInitialJumpState,
  createInitialShieldState,
  evaluateShieldDefense,
  requestJump,
  stepJumpState,
  toggleShieldState,
} from '../controls/controlState.ts';
import {
  buildArchiveShelfGroups,
  buildDynamicProjectWings,
  buildRuneInscriptions,
  paginateRecords,
} from '../world/exhibits/exhibitRegistry.ts';
import {
  DEFAULT_ACCESSIBILITY_SETTINGS,
  getQualityProfileConfig,
} from '../settings/accessibilitySettings.ts';
import { sharedPhysicsWorld } from '../world/physics/collisionSystem.ts';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  PASS  ${name}`);
}

console.log('Running V3.3 Sequential Quest Progression & Save Migration Tests...\n');

test('Fresh save starts at PROLOGUE with 0% memories & Town Square discovered', () => {
  const s = createFreshSave();
  assert.equal(s.chapter, 'PROLOGUE');
  assert.equal(getMemoryProgress(deriveMemoryFromChapter(s.chapter)), 0);
  assert.deepEqual(s.discoveredLocations, ['plaza']);
  assert.equal(s.hasCoin, false);
  assert.equal(s.wishedAtPond, false);
  assert.equal(s.bossDefeated, false);
});

test('Sequential story gate blocks skipping chapters out of order', () => {
  const s = createFreshSave();
  assert.equal(canUnlockZone(s.chapter, 'guide'), true);
  assert.equal(canUnlockZone(s.chapter, 'projects'), false);
  assert.equal(canUnlockZone(s.chapter, 'townhall'), false);
  assert.equal(canUnlockZone(s.chapter, 'runes'), false);
  assert.equal(canUnlockZone(s.chapter, 'pond_coin'), false);

  for (const illegalAction of ['INSPECT_PROJECT', 'INSPECT_TOWNHALL', 'INSPECT_RUNES', 'GET_COIN', 'TOSS_COIN'] as const) {
    const res = advanceQuestForAction(s, illegalAction);
    assert.equal(res.advanced, false, `Action ${illegalAction} must not advance PROLOGUE`);
    assert.equal(res.unlockedMemory, null);
    assert.equal(res.nextState.chapter, 'PROLOGUE');
  }
});

test('Out-of-order NPC visits show polite chapter gate warning + optional recruiter access', () => {
  const s = createFreshSave();
  const archivistEarly = getChapterNpcDialogue('townhall', s);
  assert.equal(archivistEarly.gatingWarning, true);
  assert.equal(archivistEarly.actionType, 'OPEN_ARCHIVE');

  const historianEarly = getChapterNpcDialogue('runes', s);
  assert.equal(historianEarly.gatingWarning, true);
  assert.equal(historianEarly.actionType, 'OPEN_RUNES');

  const fishermanEarly = getChapterNpcDialogue('fisherman', s);
  assert.equal(fishermanEarly.gatingWarning, true);
});

test('Complete linear chapter progression unlocks shoes -> pants -> shirt -> blazer -> head (0% to 100%)', () => {
  let state = createFreshSave();

  // Prologue -> Chapter 1
  const r0 = advanceQuestForAction(state, 'TALK_GUIDE');
  assert.equal(r0.advanced, true);
  assert.equal(r0.unlockedMemory, 'shoes');
  assert.equal(r0.nextState.chapter, 'CHAPTER_1_PROJECTS');
  assert.equal(getMemoryProgress(deriveMemoryFromChapter(r0.nextState.chapter)), 20);
  // Repeating same action must not double advance
  assert.equal(advanceQuestForAction(r0.nextState, 'TALK_GUIDE').advanced, false);
  state = r0.nextState;

  // Chapter 1 -> Chapter 2
  const r1 = advanceQuestForAction(state, 'INSPECT_PROJECT');
  assert.equal(r1.unlockedMemory, 'pants');
  assert.equal(r1.nextState.chapter, 'CHAPTER_2_TOWNHALL');
  assert.equal(getMemoryProgress(deriveMemoryFromChapter(r1.nextState.chapter)), 40);
  state = r1.nextState;

  // Chapter 2 -> Chapter 3 (Shirt unlocks 60% -> reveals Brain Memory Bar!)
  const r2 = advanceQuestForAction(state, 'INSPECT_TOWNHALL');
  assert.equal(r2.unlockedMemory, 'shirt');
  assert.equal(r2.nextState.chapter, 'CHAPTER_3_RUNES');
  assert.equal(getMemoryProgress(deriveMemoryFromChapter(r2.nextState.chapter)), 60);
  state = r2.nextState;

  // Chapter 3 -> Chapter 4
  const r3 = advanceQuestForAction(state, 'INSPECT_RUNES');
  assert.equal(r3.unlockedMemory, 'blazer');
  assert.equal(r3.nextState.chapter, 'CHAPTER_4_POND');
  assert.equal(getMemoryProgress(deriveMemoryFromChapter(r3.nextState.chapter)), 80);
  state = r3.nextState;

  // Cannot toss coin before obtaining coin
  assert.equal(advanceQuestForAction(state, 'TOSS_COIN').advanced, false);

  // Obtain Wishing Coin
  const rCoin = advanceQuestForAction(state, 'GET_COIN');
  assert.equal(rCoin.advanced, true);
  assert.equal(rCoin.nextState.hasCoin, true);
  assert.equal(rCoin.unlockedMemory, null);
  state = rCoin.nextState;

  // Toss Coin -> Epilogue + 100% head/glasses reveal
  const r4 = advanceQuestForAction(state, 'TOSS_COIN');
  assert.equal(r4.advanced, true);
  assert.equal(r4.unlockedMemory, 'head');
  assert.equal(r4.nextState.chapter, 'EPILOGUE');
  assert.equal(r4.nextState.hasCoin, false);
  assert.equal(r4.nextState.wishedAtPond, true);
  assert.equal(getMemoryProgress(deriveMemoryFromChapter(r4.nextState.chapter)), 100);
  state = r4.nextState;

  // Epilogue & Optional Boss resolution
  const rEpi = advanceQuestForAction(state, 'CONCLUDE_EPILOGUE');
  assert.equal(rEpi.nextState.epilogueConcluded, true);
  const rBoss = advanceQuestForAction(rEpi.nextState, 'DEFEAT_BOSS');
  assert.equal(rBoss.nextState.bossDefeated, true);
});

test('District discovery tracks new areas monotonically without duplicates', () => {
  let state = createFreshSave();
  state = discoverDistrict(state, 'overlook');
  state = discoverDistrict(state, 'overlook');
  assert.deepEqual(state.discoveredLocations, ['plaza', 'overlook']);
});

test('Legacy v1 saves migrate seamlessly to v2 StoryProgressState', () => {
  const legacyV1 = JSON.stringify({
    introSeen: true,
    memoryState: { shoes: true, pants: true, shirt: true, blazer: false, head: false },
    visitedZones: ['guide', 'projects_vision', 'townhall'],
    hasCoin: false,
    coinThrown: false,
    bossDefeated: false,
  });
  const migrated = migrateAndLoadSave(legacyV1);
  assert.equal(migrated.saveVersion, 2);
  assert.equal(migrated.introSeen, true);
  assert.equal(migrated.chapter, 'CHAPTER_3_RUNES');
  assert.equal(getMemoryProgress(deriveMemoryFromChapter(migrated.chapter)), 60);

  const migratedComplete = migrateAndLoadSave(
    JSON.stringify({
      introSeen: true,
      memoryState: { shoes: true, pants: true, shirt: true, blazer: true, head: true },
      coinThrown: true,
      bossDefeated: true,
    })
  );
  assert.equal(migratedComplete.chapter, 'EPILOGUE');
  assert.equal(migratedComplete.wishedAtPond, true);
  assert.equal(migratedComplete.bossDefeated, true);
});

test('Every chapter metadata defines valid destination & objective text', () => {
  for (const ch of Object.values(CHAPTER_META)) {
    assert.ok(ch.title.length > 0);
    assert.ok(ch.objective.length > 0);
    assert.ok(ch.targetInteractableIds.length > 0);
  }
});

test('A* navigation routes cleanly across Stone Bridge and retargets dynamically per chapter', () => {
  const ch1 = { ...createFreshSave(), chapter: 'CHAPTER_1_PROJECTS' as const };
  const routeWest = computeNavigationRoute(0, 4.5, ch1);
  assert.equal(routeWest.active, true);
  assert.ok(routeWest.nextDirX < -0.5, `Expected westward route toward Market Lane, got dx=${routeWest.nextDirX}`);

  // Chapter 4 before vs after coin retargets Fisherman -> Boat Ramp
  const ch4Before = { ...createFreshSave(), chapter: 'CHAPTER_4_POND' as const, hasCoin: false };
  const ch4After = { ...ch4Before, hasCoin: true };
  assert.ok(Math.hypot(computeNavigationRoute(24, 5.5, ch4Before).target.x - 27.6, 0) < 0.2);
  assert.ok(Math.hypot(computeNavigationRoute(24, 5.5, ch4After).target.x - 32.6, 0) < 0.2);

  // Route from Plaza south to Epilogue Stairs crosses Stone Bridge (0, 22) without cutting across creek water
  const epilogue = { ...createFreshSave(), chapter: 'EPILOGUE' as const, epilogueConcluded: true };
  const bridgeRoute = computeNavigationRoute(0, 4.5, epilogue);
  const hitsBridge = bridgeRoute.points.some((p) => Math.abs(p.x) < 1.0 && Math.abs(p.z - 22.0) < 1.0);
  assert.equal(hitsBridge, true, 'Southbound navigation route must cross via Southern Stone Bridge');
});

test('Objective-aware wind aligns gently with active navigation route direction', () => {
  const sample = computeObjectiveWindSample(0, 0, 1.0, -1, 0, true);
  assert.ok(sample.vx < -0.35, `Expected westward objective breeze, got vx=${sample.vx}`);
  assert.ok(sample.strength > 0.4);
});

test('Camera-relative WASD basis & Cliff Brass Telescope aim point toward Eastern Hillside Portrait Pavilion', () => {
  const camCtrl = createCameraController();
  const forwardAtZero = camCtrl.getCameraRelativeMoveVector(0, -1);
  assert.ok(forwardAtZero.z < -0.95 && Math.abs(forwardAtZero.x) < 0.05);

  // Orbit mouse yaw by -90 deg (looking east +X): pressing W moves east (+X)!
  camCtrl.state.yaw = -Math.PI / 2;
  const forwardRotated = camCtrl.getCameraRelativeMoveVector(0, -1);
  assert.ok(forwardRotated.x > 0.95, `Expected camera-relative W to move +X after yaw orbit, got x=${forwardRotated.x}`);

  camCtrl.resetTelescopeAim();
  const dirX = Math.sin(camCtrl.state.telescopeYaw);
  const dirZ = Math.cos(camCtrl.state.telescopeYaw);
  // Telescope at (46.2, -10.5) aiming toward Portrait Pavilion (76.5, -16.5) -> dx > 0, dz < 0
  assert.ok(dirX > 0.9 && dirZ < -0.1, `Expected telescope aim toward ESE pavilion, got (${dirX}, ${dirZ})`);
});

test('Town Hall analog clock angles and daylight profile match real local time continuously', () => {
  const at3Sharp = new Date(2026, 5, 10, 3, 0, 0);
  const c3 = calculateClockAngles(at3Sharp);
  assert.equal(c3.formattedTime, '03:00:00');
  assert.ok(Math.abs(c3.hourRad - -Math.PI / 2) < 1e-5);
  assert.ok(Math.abs(c3.minuteRad) < 1e-5);

  const at330 = new Date(2026, 5, 10, 15, 30, 0);
  const c330 = calculateClockAngles(at330);
  assert.equal(c330.formattedTime, '15:30:00');
  assert.ok(Math.abs(c330.hourRad - (-3.5 / 12) * Math.PI * 2) < 1e-5, 'Hour hand should interpolate halfway between 3 & 4');
  assert.ok(Math.abs(c330.minuteRad - -Math.PI) < 1e-5);

  const eveningProf = computeDaylightProfile(new Date(2026, 5, 10, 21, 0, 0));
  assert.equal(eveningProf.periodLabel, 'Golden Evening');
  assert.ok(eveningProf.sunIntensity >= 1.5, 'Daylight remains well-lit for portfolio readability');
});

test('Blender-exported glTF binary (.glb) & editable .blend sources exist across all 6 packs', () => {
  const modelsDir = path.resolve(process.cwd(), 'public/models');
  const expectedFiles = [
    'player_character.glb',
    'town_hall_and_studios.glb',
    'trees_and_wildlife.glb',
    'villagers.glb',
    'runes_and_props.glb',
    'exhibits_and_archive.glb',
  ];
  for (const file of expectedFiles) {
    const full = path.join(modelsDir, file);
    assert.ok(fs.existsSync(full), `Missing Blender asset ${full}`);
    const stat = fs.statSync(full);
    assert.ok(stat.size > 100_000, `Expected substantial glTF asset for ${file}, got ${stat.size} bytes`);
    const magic = fs.readFileSync(full, { flag: 'r' }).subarray(0, 4).toString('ascii');
    assert.equal(magic, 'glTF', `Invalid glTF header in ${file}`);
  }

  const blendSources = [
    'characters/player_character.blend',
    'npcs/villagers.blend',
    'buildings/town_hall_and_studios.blend',
    'trees/trees_and_wildlife.blend',
    'props/runes_and_props.blend',
    'interactive/exhibits_and_archive.blend',
  ];
  for (const rel of blendSources) {
    const full = path.resolve(process.cwd(), 'gameassets/models', rel);
    assert.ok(fs.existsSync(full), `Missing editable Blender source ${full}`);
  }
});

test('Control scheme: Space jumps with gravity & single-jump guard; Left-Click toggles shield ON/OFF & guards single parry', () => {
  assert.equal(DEFAULT_ACCESSIBILITY_SETTINGS.keybinds.jump, 'Space');

  // 1. Toggle Shield state machine (OFF -> ON -> persists -> OFF on second click)
  let sh = createInitialShieldState();
  assert.equal(sh.active, false);
  sh = toggleShieldState(sh, 1000);
  assert.equal(sh.active, true, 'First toggle turns shield ON');

  // Initial impact at 1120ms -> Perfect Parry!
  const firstDef = evaluateShieldDefense(sh, 1120, 420);
  assert.equal(firstDef.blocked, true);
  assert.equal(firstDef.perfect, true, 'Timely activation triggers Perfect Parry');
  sh = firstDef.nextState;

  // Subsequent block at 1200ms while still toggled ON -> blocks normally, NO second Perfect Parry!
  const secondDef = evaluateShieldDefense(sh, 1200, 420);
  assert.equal(secondDef.blocked, true);
  assert.equal(secondDef.perfect, false, 'Keeping shield ON must not retrigger Perfect Parry');

  // Remains active at 9000ms until clicked again
  const lateDef = evaluateShieldDefense(sh, 9000, 420);
  assert.equal(lateDef.blocked, true);

  // Second click deactivates
  sh = toggleShieldState(sh, 9500);
  assert.equal(sh.active, false, 'Second click turns shield OFF');

  // 2. Jump mechanics + gravity + no mid-air double jump
  const jump = createInitialJumpState();
  const body = {
    x: 0,
    y: 0,
    z: 5.6,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: Math.PI,
    radius: 0.46,
    grounded: true,
    surface: 'stone' as const,
  };
  requestJump(jump);
  const startRes = stepJumpState(jump, body, 1 / 60);
  assert.equal(startRes.jumped, true);
  assert.equal(body.grounded, false);
  assert.ok(body.vy > 7.5);

  // Attempt mid-air jump -> rejected cleanly
  requestJump(jump);
  const airRes = stepJumpState(jump, body, 1 / 60);
  assert.equal(airRes.jumped, false, 'Cannot double jump while airborne');

  // Simulate gravity back to stone plaza
  for (let i = 0; i < 65; i++) {
    sharedPhysicsWorld.step(1 / 60, body, 0, 0, false, 0, 0);
    stepJumpState(jump, body, 1 / 60);
  }
  assert.equal(body.grounded, true);
  assert.equal(body.y, 0);
});

test('Data-driven exhibit & archive adapters scale across empty, normal, and expanded portfolio datasets', () => {
  assert.equal(buildDynamicProjectWings([]).length, 5);
  assert.equal(buildArchiveShelfGroups([])[0]!.items.length, 0);

  const syntheticCerts = Array.from({ length: 28 }, (_, i) => ({
    id: i + 1,
    owner_id: 1,
    title: `Credential ${i + 1}`,
    kind: 'certificate' as const,
    issuer: i % 3 === 0 ? 'Anthropic Academy' : i % 3 === 1 ? 'Kaggle' : 'IBM',
    issued_date: '2026',
    credential_id: `ID-${i + 1}`,
    credential_url: '',
    description: '',
    skills: 'AI, ML',
    file_name: '',
    file_mime: '',
    file_size: 0,
    logo_name: '',
    logo_mime: '',
    logo_size: 0,
    sort_order: i,
    created_at: '',
  }));
  const shelves = buildArchiveShelfGroups(syntheticCerts);
  assert.equal(shelves[0]!.items.length, 28);
  const page1 = paginateRecords(shelves[0]!.items, 0, 10);
  const page3 = paginateRecords(shelves[0]!.items, 2, 10);
  assert.equal(page1.totalPages, 3);
  assert.equal(page1.slice.length, 10);
  assert.equal(page3.slice.length, 8);

  const runes = buildRuneInscriptions(null, [], null, []);
  assert.equal(runes.length, 4);

  const lowQ = getQualityProfileConfig('low', false);
  const highQ = getQualityProfileConfig('high', false);
  const highReduced = getQualityProfileConfig('high', true);
  assert.equal(lowQ.enableBloom, false);
  assert.equal(highQ.enableBloom, true);
  assert.equal(highReduced.enableBloom, false, 'Reduced motion must disable bloom post-processing');
});

console.log(`\nAll ${passed} story quest & migration tests passed cleanly!`);
