import * as THREE from 'three';
import type { PortfolioCustomizationLite, ProjectItem } from '../../lib/types';
import {
  createArchitecturalSignpost,
  createDistantPortraitPavilion,
  createProjectDisplayWall,
  createProjectStudio,
  createRuneCove,
  createTownHallArchiveFixtures,
  createTownHallLandmark,
  type PortraitPavilionHandle,
  type ProjectWallDisplayHandle,
} from './architecture/buildings';
import { getProjectsForZone } from './exhibits/exhibitRegistry';
import { createStylizedVillager } from './characters/villagers';
import { VillageEntityManager } from './entities/entityManager';
import {
  createNaturalWorldPerimeter,
  createSouthernCreekAndBridges,
} from './environment/creekAndBridges';
import { createTerrainAndPlaza } from './environment/terrainAndPlaza';
import { createWishingPond, type WishingPondSystem } from './environment/wishingPond';
import type { MaterialBank } from './materials/artBible';
import { sharedPhysicsWorld } from './physics/collisionSystem';
import {
  createBrassStreetLamp,
  createBrickGardenWall,
  createDynamicMarketProp,
  createGardenPergola,
  createMarketStall,
  createPicnicVignette,
  createResumeLectern,
  createScenicOverlookVignette,
  createTownHallNoticeboard,
  createVillageBench,
  createWindChimePost,
} from './props/villageProps';
import { createSculptedShrub, createSculptedTree } from './vegetation/treesAndPlants';
import {
  createBicycleWithRider,
  createButterfly,
  createSculptedDuck,
  createSculptedHen,
  createSongbird,
  createVillageDog,
  createWoodlandRabbit,
} from './wildlife/animals';
import { INTERACTABLES, WORLD_CIRCLES, type ZoneId } from './worldData';

export interface WorldDynamicEntities {
  update: (
    dt: number,
    playerPos: THREE.Vector3,
    isDialogueOpen: boolean,
    windVx: number,
    windVz: number,
    now: Date,
    telescopeAim: { yaw: number; pitch: number },
    onNearbyQuack: () => void,
    onNearbyCluck: () => void,
    onNearbyBell: () => void,
    onNearbyBird: () => void,
    onNearbyChime: () => void,
    npcDetailRadius?: number
  ) => void;
  waterMesh: THREE.Mesh;
  solidOccluders: THREE.Object3D[];
  foliageOccluders: THREE.Object3D[];
  telescopeEyepiecePos: THREE.Vector3;
  triggerPondSplash: () => void;
  setVisitedZones: (
    visited: Set<string>,
    bossDefeated: boolean,
    activeTargetIds?: string[]
  ) => void;
  syncProjects: (projects: ProjectItem[]) => void;
  syncProfilePortrait: (customization?: PortfolioCustomizationLite | null, fullName?: string) => void;
  dispose: () => void;
}

function findProjectForZone(projects: ProjectItem[], zone: ZoneId): ProjectItem | undefined {
  return projects.find((p) => {
    const t = `${p.title} ${p.category} ${p.stack}`.toLowerCase();
    if (zone === 'projects_vision') return t.includes('claimclarity') || t.includes('vision');
    if (zone === 'projects_cyber') return t.includes('mailguard') || t.includes('trace');
    if (zone === 'projects_arcade') return t.includes('tv-hub') || t.includes('adb');
    if (zone === 'projects_ecology') {
      return t.includes('point cloud') || t.includes('tree') || t.includes('forest');
    }
    return t.includes('secure-regent') || t.includes('portfolio') || t.includes('deployment');
  });
}

export function buildCozyWorld(scene: THREE.Scene, bank: MaterialBank): WorldDynamicEntities {
  const solidOccluders: THREE.Object3D[] = [];
  const foliageOccluders: THREE.Object3D[] = [];
  const projectWalls: Array<{ zone: ZoneId; handle: ProjectWallDisplayHandle }> = [];
  const swayingTrees: THREE.Group[] = [];
  const windCanopies: THREE.Object3D[] = [];

  // 1. Expanded Horizon Terrain & Continuous River + Bridges + Natural Perimeter Fence
  createTerrainAndPlaza(scene, bank);
  const creek = createSouthernCreekAndBridges(scene, bank);
  createNaturalWorldPerimeter(scene, bank);

  // 2. Courtyard Props, Noticeboard, Wind Chimes & Scenic Overlook Brass Telescope
  scene.add(createBrickGardenWall(bank, -7.4, -29.9, -4.6, -29.9));
  scene.add(createBrickGardenWall(bank, 4.6, -29.9, 7.4, -29.9));

  scene.add(createVillageBench(bank, -3.4, -1.6, 0.35));
  scene.add(createVillageBench(bank, 3.4, -1.6, -0.35));
  scene.add(createVillageBench(bank, 44.2, -7.6, -Math.PI / 2));

  for (const c of WORLD_CIRCLES) {
    if (c.id.startsWith('lamp_')) {
      scene.add(createBrassStreetLamp(bank, c.x, c.z));
    }
  }

  scene.add(createResumeLectern(bank, -3.5, 2.2));
  scene.add(createPicnicVignette(bank, -6.4, 12.2));
  scene.add(createTownHallNoticeboard(bank, 3.7, -34.2));

  // Operational Market Lane Stalls (Fruit, Flowers, Bakery) with wind-reactive awnings & hanging signs
  const fruitStall = createMarketStall(bank, -13.2, 1.3, 'fruit', 0);
  const flowerStall = createMarketStall(bank, -14.6, 6.7, 'flower', Math.PI);
  const bakeryStall = createMarketStall(bank, -18.2, 0.45, 'bakery', 0.14);
  scene.add(fruitStall.group, flowerStall.group, bakeryStall.group);
  solidOccluders.push(fruitStall.group, flowerStall.group, bakeryStall.group);
  windCanopies.push(fruitStall.canopySway, flowerStall.canopySway, bakeryStall.canopySway);

  for (const [id, kind, x, z, r, mass] of [
    ['prop_fruit_crate_1', 'crate', -10.8, 2.4, 0.42, 1.0],
    ['prop_fruit_crate_2', 'crate', -11.5, 5.2, 0.42, 1.0],
    ['prop_bakery_barrel', 'barrel', -16.8, 2.2, 0.36, 1.6],
    ['prop_plaza_basket', 'basket', -6.8, 9.8, 0.3, 0.55],
    ['prop_th_crate', 'crate', -6.2, -32.2, 0.42, 1.0],
    ['prop_pond_barrel', 'barrel', 28.0, 9.2, 0.36, 1.6],
  ] as Array<[string, 'crate' | 'barrel' | 'basket', number, number, number, number]>) {
    const m = createDynamicMarketProp(bank, kind, x, z);
    scene.add(m);
    sharedPhysicsWorld.registerDynamicProp({
      id,
      mesh: m,
      x,
      y: 0,
      z,
      radius: r,
      halfH: 0.35,
      mass,
    });
  }

  // Register hanging stall signs & wind chimes into physics/wind sway
  sharedPhysicsWorld.registerDynamicProp({
    id: 'sway_fruit_sign',
    mesh: fruitStall.signSway,
    x: -13.2,
    y: 2,
    z: 1.3,
    radius: 0.1,
    halfH: 0.2,
    mass: 0.3,
    swayType: 'sign',
  });
  sharedPhysicsWorld.registerDynamicProp({
    id: 'sway_bakery_sign',
    mesh: bakeryStall.signSway,
    x: -18.2,
    y: 2,
    z: 0.45,
    radius: 0.1,
    halfH: 0.2,
    mass: 0.3,
    swayType: 'sign',
  });

  const chimeGarden = createWindChimePost(bank, 16.2, 1.2);
  const chimeOverlook = createWindChimePost(bank, 43.4, -12.6);
  scene.add(chimeGarden.group, chimeOverlook.group);
  sharedPhysicsWorld.registerDynamicProp({
    id: 'chime_garden',
    mesh: chimeGarden.swayPivot,
    x: 16.2,
    y: 2.1,
    z: 1.2,
    radius: 0.1,
    halfH: 0.3,
    mass: 0.25,
    swayType: 'chime',
  });
  sharedPhysicsWorld.registerDynamicProp({
    id: 'chime_overlook',
    mesh: chimeOverlook.swayPivot,
    x: 43.4,
    y: 2.1,
    z: -12.6,
    radius: 0.1,
    halfH: 0.3,
    mass: 0.25,
    swayType: 'chime',
  });

  // East Garden Terrace Pergola & Cliff Brass Telescope Overlook
  scene.add(createGardenPergola(bank, 18.5, -1.2));
  const overlook = createScenicOverlookVignette(bank, 46.0, -10.5);
  scene.add(overlook.group);
  solidOccluders.push(overlook.group);

  // Eastern Hillside Portrait Pavilion visible cleanly through the Cliff Telescope!
  const portraitPavilion: PortraitPavilionHandle = createDistantPortraitPavilion(
    bank,
    76.5,
    4.6,
    -16.5
  );
  scene.add(portraitPavilion.group);

  // 3. Expanded Multi-Wing Architecture & Town Hall Live Clock
  const studioVision = createProjectStudio(bank, 'vision', -25.3, 9.7);
  const studioCyber = createProjectStudio(bank, 'cyber', -37.5, 13.6);
  const studioArcade = createProjectStudio(bank, 'arcade', -47.5, -2.0);
  const studioEcology = createProjectStudio(bank, 'ecology', -39.5, -19.6);
  const studioFoundry = createProjectStudio(bank, 'foundry', -24.5, -19.4);
  const townHall = createTownHallLandmark(bank, 0, -39.2);
  const townHallArchive = createTownHallArchiveFixtures(bank, 0, -34.2);
  const runeCove = createRuneCove(bank, 34.5, -30.5);

  scene.add(
    studioVision,
    studioCyber,
    studioArcade,
    studioEcology,
    studioFoundry,
    townHall,
    townHallArchive,
    runeCove
  );
  solidOccluders.push(
    studioVision,
    studioCyber,
    studioArcade,
    studioEcology,
    studioFoundry,
    townHall,
    townHallArchive,
    runeCove
  );

  // 4. Diegetic Functional Project Workstations
  const wallConfigs: Array<{
    zone: ZoneId;
    x: number;
    z: number;
    rotY: number;
    title: string;
    workstation: string;
  }> = [
    { zone: 'projects_vision', x: -21.5, z: 6.8, rotY: 0.34, title: 'ClaimClarity AI', workstation: 'Workstation_vision' },
    { zone: 'projects_cyber', x: -33.4, z: 10.8, rotY: 0.42, title: 'MailGuard TRACE-AI', workstation: 'Workstation_cyber' },
    { zone: 'projects_arcade', x: -42.5, z: 0.8, rotY: 0.52, title: 'TV-Hub Console', workstation: 'Workstation_arcade' },
    { zone: 'projects_ecology', x: -34.6, z: -15.6, rotY: 0.35, title: 'Ecology & LiDAR Builds', workstation: 'Workstation_ecology' },
    { zone: 'projects_fullstack', x: -21.2, z: -15.6, rotY: 0.24, title: 'Secure-Regent & Stack', workstation: 'Workstation_foundry' },
  ];
  for (const wc of wallConfigs) {
    const pw = createProjectDisplayWall(bank, wc.x, wc.z, wc.rotY, wc.title, wc.workstation);
    scene.add(pw.group);
    solidOccluders.push(pw.group);
    projectWalls.push({ zone: wc.zone, handle: pw });
  }

  scene.add(createArchitecturalSignpost(bank, -8.5, 5.4, 'Market Lane ->', 'Stalls & Project Studios', -0.18));
  scene.add(createArchitecturalSignpost(bank, 4.2, -16.5, 'Town Hall North', 'Clock & 20 Certs', -0.18));
  scene.add(createArchitecturalSignpost(bank, 16.5, -24.5, 'Woodland Trail', 'Rune Stone Cove ->', -0.4));
  scene.add(createArchitecturalSignpost(bank, 21.8, 3.8, 'Wishing Pond', 'Angler & Boat Ramp ->', -0.25));
  scene.add(createArchitecturalSignpost(bank, 42.5, -8.8, 'Cliff Overlook', 'Brass Telescope', -0.6));
  scene.add(createArchitecturalSignpost(bank, 3.5, 17.5, 'South Stone Bridge', 'Orchard & Stairs', 0.14));

  // 5. Wind-Swaying Sculpted Trees & Shrubs
  WORLD_CIRCLES.forEach((c, idx) => {
    if (!c.id.startsWith('tree_')) return;
    const tGrp = createSculptedTree(
      bank,
      c.x,
      c.z,
      c.treeKind ?? 'oak',
      c.treeScale ?? 1.05,
      idx + 1
    );
    scene.add(tGrp);
    foliageOccluders.push(tGrp);
    swayingTrees.push(tGrp);
  });

  for (const [sx, sz, col, s] of [
    [-7.6, -30.2, 0x5c7d49, 0.9],
    [7.6, -30.2, 0x4b6b3e, 0.9],
    [-19.5, 12.2, 0x769458, 0.85],
    [28.5, 11.5, 0x4b6b3e, 0.84],
    [28.5, -27.5, 0x5c7d49, 0.92],
    [-6.0, 29.0, 0x769458, 0.86],
    [6.0, 29.0, 0x5c7d49, 0.88],
  ] as Array<[number, number, number, number]>) {
    scene.add(createSculptedShrub(bank, sx, sz, col, s, Math.round(Math.abs(sx + sz))));
  }

  // 6. Wishing Pond
  const pond: WishingPondSystem = createWishingPond(scene, bank);

  // 7. Objective Beacon Rings
  const beacons = new Map<string, { ring: THREE.Mesh; ringMat: THREE.MeshBasicMaterial }>();
  for (const spot of INTERACTABLES) {
    if (spot.id.startsWith('bench_')) continue;
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xc4953b,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.86, 26), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(spot.x, 0.032, spot.z);
    scene.add(ring);
    beacons.set(spot.id, { ring, ringMat });
  }

  // 8. Living Village Residents (4 Core + 9 Market/Town/Civic Ambient NPCs) & Wildlife
  const entities = new VillageEntityManager();

  const guideNpc = createStylizedVillager(bank, 'guide');
  guideNpc.root.position.set(2.6, 0, 5.2);
  scene.add(guideNpc.root);
  entities.registerNpc('guide', guideNpc, [
    { x: 2.6, z: 5.2 },
    { x: 2.2, z: 2.8 },
    { x: 3.4, z: 6.2 },
  ]);

  const archivistNpc = createStylizedVillager(bank, 'archivist');
  archivistNpc.root.position.set(-3.4, 0, -33.2);
  scene.add(archivistNpc.root);
  entities.registerNpc(
    'archivist',
    archivistNpc,
    [
      { x: -3.4, z: -33.2 },
      { x: 3.4, z: -33.2 },
      { x: -1.8, z: -31.8 },
    ],
    'archive_tend',
    0
  );

  const historianNpc = createStylizedVillager(bank, 'historian');
  historianNpc.root.position.set(31.2, 0, -26.2);
  scene.add(historianNpc.root);
  entities.registerNpc(
    'historian',
    historianNpc,
    [
      { x: 31.2, z: -26.2 },
      { x: 34.4, z: -25.8 },
      { x: 36.2, z: -27.2 },
    ],
    'rune_study',
    0.4
  );

  // Market Vendors (Active work routines facing market lane!)
  const fruitVendor = createStylizedVillager(bank, 'vendor_fruit');
  fruitVendor.root.position.set(-13.2, 0, 2.55);
  scene.add(fruitVendor.root);
  entities.registerNpc('vendor_fruit', fruitVendor, [{ x: -13.2, z: 2.55 }], 'vendor_work', 0);

  const flowerVendor = createStylizedVillager(bank, 'vendor_flower');
  flowerVendor.root.position.set(-14.6, 0, 5.45);
  scene.add(flowerVendor.root);
  entities.registerNpc('vendor_flower', flowerVendor, [{ x: -14.6, z: 5.45 }], 'vendor_work', Math.PI);

  const bakerNpc = createStylizedVillager(bank, 'baker');
  bakerNpc.root.position.set(-18.2, 0, 1.75);
  scene.add(bakerNpc.root);
  entities.registerNpc('baker', bakerNpc, [{ x: -18.2, z: 1.75 }], 'vendor_work', 0.14);

  // Market Courier, Courtyard Sweeper & Townspeople Strolling Between Districts
  const courierNpc = createStylizedVillager(bank, 'courier');
  courierNpc.root.position.set(-6.0, 0, 4.2);
  scene.add(courierNpc.root);
  entities.registerNpc('courier', courierNpc, [
    { x: -10.5, z: 4.2 },
    { x: -18.0, z: 3.4 },
    { x: 0, z: -12.0 },
    { x: 0, z: -29.0 },
  ]);

  const sweeperNpc = createStylizedVillager(bank, 'sweeper');
  sweeperNpc.root.position.set(1.8, 0, -2.5);
  scene.add(sweeperNpc.root);
  entities.registerNpc(
    'sweeper',
    sweeperNpc,
    [
      { x: 1.8, z: -2.5 },
      { x: -1.8, z: 6.2 },
      { x: -2.0, z: -8.0 },
    ],
    'sweeper_work',
    0.4
  );

  for (const [tid, accent, wps] of [
    [
      'townsperson_market',
      0x74688f,
      [
        { x: -12.0, z: 3.8 },
        { x: -15.6, z: 4.2 },
        { x: -7.0, z: 6.0 },
      ],
    ],
    [
      'townsperson_th',
      0x5e8064,
      [
        { x: 2.2, z: -28.0 },
        { x: 3.6, z: -33.2 },
        { x: -2.4, z: -24.5 },
      ],
    ],
    [
      'townsperson_garden',
      0xb56d49,
      [
        { x: 10.5, z: 4.2 },
        { x: 22.0, z: 4.8 },
        { x: 14.0, z: -1.5 },
      ],
    ],
  ] as Array<[string, number, Array<{ x: number; z: number }>]>) {
    const tp = createStylizedVillager(bank, 'townsperson', accent);
    tp.root.position.set(wps[0]!.x, 0, wps[0]!.z);
    scene.add(tp.root);
    entities.registerNpc(tid, tp, wps, 'patrol');
  }

  for (let i = 0; i < 3; i++) {
    const d = createSculptedDuck(bank, i === 0);
    scene.add(d);
    entities.registerDuck(d, i * 2.1, 1.7 + i * 0.95, 0.4 + i * 0.1);
  }

  for (const [hx, hz] of [
    [-9.2, 9.5],
    [12.0, 12.2],
    [-11.5, -10.5],
    [16.2, 10.5],
    [-6.5, 32.5],
  ] as Array<[number, number]>) {
    const h = createSculptedHen(bank, Math.round(Math.abs(hx)) % 2 === 1);
    h.position.set(hx, 0, hz);
    scene.add(h);
    entities.registerHen(h, hx, hz);
  }

  const cycleLoop = [
    { x: -11.5, z: -25.5 },
    { x: 11.5, z: -25.5 },
    { x: 14.5, z: 12.5 },
    { x: -12.5, z: 12.5 },
  ];
  for (let i = 0; i < 2; i++) {
    const c = createBicycleWithRider(bank, i === 0 ? 0xa8473c : 0x3b6c8c);
    scene.add(c);
    entities.registerCyclist(c, cycleLoop, i * 2, 4.6);
  }

  for (const [kx, kz, kind, bCol, wps] of [
    [
      -10.2,
      14.0,
      'kid_a',
      0xc95d6e,
      [
        { x: -10.2, z: 14.0 },
        { x: -7.5, z: 12.0 },
        { x: -8.2, z: 15.5 },
      ],
    ],
    [
      13.2,
      -9.5,
      'kid_b',
      0x568fb0,
      [
        { x: 13.2, z: -9.5 },
        { x: 15.2, z: -7.2 },
        { x: 11.2, z: -8.0 },
      ],
    ],
  ] as Array<[number, number, 'kid_a' | 'kid_b', number, Array<{ x: number; z: number }>]>) {
    const v = createStylizedVillager(bank, kind);
    v.root.position.set(kx, 0, kz);
    const bGrp = new THREE.Group();
    const balloon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), bank.ceramic(bCol));
    balloon.scale.set(0.95, 1.15, 0.95);
    balloon.castShadow = true;
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 1.0, 4), bank.fabric(0xe6e0d2));
    cord.position.y = -0.58;
    bGrp.add(balloon, cord);
    bGrp.position.set(0.28, 1.88, 0.14);
    v.root.add(bGrp);
    scene.add(v.root);
    entities.registerChild(v, bGrp, wps);
  }

  // Songbirds, Butterflies, Rabbits & Village Terrier Dog
  for (const [bx, by, bz, backC, chestC] of [
    [-4.5, 1.1, 7.2, 0x4b6a8a, 0xd87a4a],
    [3.8, 1.15, -29.8, 0x6b5c49, 0xe0c888],
    [22.4, 1.2, 18.8, 0x3b6375, 0xebe6da],
    [-21.2, 2.0, 6.8, 0x735243, 0xd46b5a],
  ] as Array<[number, number, number, number, number]>) {
    const sb = createSongbird(bank, backC, chestC);
    scene.add(sb.root);
    entities.registerSongbird(sb, bx, by, bz);
  }

  for (const [fx, fz, col] of [
    [18.5, 1.2, 0xf2cd5c],
    [-14.6, 4.6, 0xe28aa8],
    [34.2, 4.2, 0x8ad0e8],
    [-6.2, 12.2, 0xf4a259],
    [2.5, -27.2, 0xd8a8e8],
  ] as Array<[number, number, number]>) {
    const bf = createButterfly(bank, col);
    scene.add(bf.root);
    entities.registerButterfly(bf, fx, 1.1, fz, 1.5);
  }

  for (const [rx, rz] of [
    [22.0, -29.0],
    [-28.0, 17.5],
  ] as Array<[number, number]>) {
    const rb = createWoodlandRabbit(bank);
    scene.add(rb);
    entities.registerRabbit(rb, rx, rz);
  }

  const terrier = createVillageDog(bank);
  scene.add(terrier.root);
  entities.registerDog(terrier, [
    { x: -4.0, z: 3.5 },
    { x: -11.5, z: 4.0 },
    { x: -8.0, z: -2.0 },
    { x: 4.0, z: 0.5 },
  ]);

  let currentActiveTargets = new Set<string>(['guide']);
  let chimeSoundCooldown = 0;

  const setVisitedZones = (
    visited: Set<string>,
    bossDefeated: boolean,
    activeTargetIds?: string[]
  ) => {
    if (activeTargetIds) currentActiveTargets = new Set(activeTargetIds);
    for (const [id, b] of beacons.entries()) {
      const done = id === 'stairs_boss' ? bossDefeated : visited.has(id);
      const isQuestTarget = currentActiveTargets.has(id);
      if (isQuestTarget) {
        b.ringMat.color.setHex(0xe0a436);
        b.ringMat.opacity = 0.52;
      } else if (done) {
        b.ringMat.color.setHex(0x568a56);
        b.ringMat.opacity = 0.22;
      } else {
        b.ringMat.color.setHex(id === 'stairs_boss' ? 0xb5594c : 0x8e8676);
        b.ringMat.opacity = 0.14;
      }
    }
  };

  const syncProjects = (projects: ProjectItem[]) => {
    for (const pw of projectWalls) {
      const grouped = getProjectsForZone(projects, pw.zone);
      const match = findProjectForZone(projects, pw.zone) ?? grouped[0];
      if (match) {
        const countTag = grouped.length > 1 ? ` (+${grouped.length - 1} more in wing)` : '';
        const imgUrl = match.image_name ? `/media/projects/${match.image_name}` : undefined;
        pw.handle.updateContent(
          match.title,
          `${match.summary || match.category}${countTag}`,
          match.stack || match.period,
          imgUrl
        );
      }
    }
  };

  const syncProfilePortrait = (customization?: PortfolioCustomizationLite | null, fullName = 'Karthikeya Ganugula') => {
    const portraitUrl = customization?.assets?.portraitUrl;
    if (portraitUrl) {
      portraitPavilion.updatePortrait(portraitUrl, fullName);
    }
  };

  const update = (
    dt: number,
    playerPos: THREE.Vector3,
    isDialogueOpen: boolean,
    windVx: number,
    windVz: number,
    now: Date,
    telescopeAim: { yaw: number; pitch: number },
    onNearbyQuack: () => void,
    onNearbyCluck: () => void,
    onNearbyBell: () => void,
    onNearbyBird: () => void,
    onNearbyChime: () => void,
    npcDetailRadius = 48
  ) => {
    const t = performance.now() * 0.001;
    pond.update(dt, t);
    creek.update(t);

    // Live Town Hall browser-local analog clock update
    const clockFn = townHall.userData.updateClock as ((d: Date) => void) | undefined;
    clockFn?.(now);

    // Sync physical Cliff Telescope barrel orientation with player's aiming
    overlook.scopePivot.rotation.y = telescopeAim.yaw;
    overlook.scopePivot.rotation.x = -telescopeAim.pitch;

    // Gentle tree foliage & market canopy breeze sway
    for (const tr of swayingTrees) {
      const sway = tr.userData.swayGroup as THREE.Object3D | undefined;
      if (!sway) continue;
      const seed = (tr.userData.windSeed as number) || 0;
      const gust = Math.sin(t * 1.45 + seed) * 0.018;
      sway.rotation.z = -(windVx * 0.025 + gust);
      sway.rotation.x = windVz * 0.025 + gust * 0.7;
    }
    for (const can of windCanopies) {
      can.rotation.x = Math.sin(t * 2.1 + can.position.x) * 0.022 + windVz * 0.015;
    }

    chimeSoundCooldown = Math.max(0, chimeSoundCooldown - dt);
    const windMag = Math.hypot(windVx, windVz);
    const nearChime =
      Math.hypot(playerPos.x - 16.2, playerPos.z - 1.2) < 8 ||
      Math.hypot(playerPos.x - 43.4, playerPos.z - -12.6) < 8;
    if (nearChime && windMag > 1.15 && chimeSoundCooldown <= 0) {
      onNearbyChime();
      chimeSoundCooldown = 4.5;
    }

    entities.update(
      dt,
      playerPos,
      isDialogueOpen,
      onNearbyQuack,
      onNearbyCluck,
      onNearbyBell,
      onNearbyBird,
      npcDetailRadius
    );

    let idx = 0;
    for (const [id, b] of beacons.entries()) {
      const isActive = currentActiveTargets.has(id);
      const amp = isActive ? 0.1 : 0.035;
      b.ring.scale.setScalar(1 + Math.sin(t * (isActive ? 3.8 : 2.2) + idx) * amp);
      idx++;
    }
  };

  const dispose = () => {
    for (const pw of projectWalls) pw.handle.dispose();
    portraitPavilion.dispose();
  };

  return {
    update,
    waterMesh: pond.waterMesh,
    solidOccluders,
    foliageOccluders,
    telescopeEyepiecePos: overlook.eyepieceWorldPos,
    triggerPondSplash: pond.triggerSplash,
    setVisitedZones,
    syncProjects,
    syncProfilePortrait,
    dispose,
  };
}
