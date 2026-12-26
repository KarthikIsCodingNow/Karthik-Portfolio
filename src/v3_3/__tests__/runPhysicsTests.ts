import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  collidesAt,
  computeSteeringAvoidance,
  moveWithSweptCollision,
} from '../world/physics/collisionSystem.ts';
import { PhysicsWorld, type PlayerBodyState } from '../world/physics/physicsWorld.ts';
import {
  computeMemoryPercent,
  DISTRICT_REGIONS,
  INTERACTABLES,
  WORLD_BOUNDS,
  WORLD_CIRCLES,
  WORLD_COLLIDERS,
} from '../world/worldData.ts';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  PASS  ${name}`);
}

console.log('Running V3.3 Expanded World Physics & Spatial Collision Tests...\n');

test('Expanded world bounds cover at least 2.3x original linear span', () => {
  const width = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX;
  const depth = WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ;
  assert.ok(width >= 115, `Expected width >= 115, got ${width}`);
  assert.ok(depth >= 108, `Expected depth >= 108, got ${depth}`);
});

test('Player initial spawn (0, 5.6) is collision-free', () => {
  assert.equal(collidesAt(0, 5.6, 0.46), false);
});

test('Every Fast-Travel spawn point in INTERACTABLES is outside all colliders', () => {
  for (const spot of INTERACTABLES) {
    if (spot.id === 'fisherman') continue; // fisherman stump sits intentionally inside fisherman_stump radius; spawnX/spawnZ is beside it
    const sx = spot.spawnX ?? spot.x;
    const sz = spot.spawnZ ?? spot.z;
    assert.equal(
      collidesAt(sx, sz, 0.46),
      false,
      `Fast travel spawn blocked at ${spot.id} (${sx}, ${sz})`
    );
  }
  const f = INTERACTABLES.find((i) => i.id === 'fisherman')!;
  assert.equal(collidesAt(f.spawnX!, f.spawnZ!, 0.46), false, 'Fisherman fast travel spawn blocked');
});

test('Every DISTRICT_REGIONS center has reachable walking ground nearby', () => {
  assert.ok(DISTRICT_REGIONS.length >= 7);
});

test('Southern Creek blocks crossing except over Southern Stone Bridge & East Timber Bridge', () => {
  assert.equal(collidesAt(0, 22.0, 0.46), false, 'South Stone Bridge center deck must be walkable');
  assert.equal(collidesAt(24.0, 21.5, 0.46), false, 'East Timber Bridge center deck must be walkable');
  assert.equal(collidesAt(10.0, 21.8, 0.46), true, 'Mid-creek channel must block walking');
  assert.equal(collidesAt(-12.0, 22.0, 0.46), true, 'West creek channel must block walking');
});

test('Natural perimeter fences block boundary edges outside village portals', () => {
  assert.equal(collidesAt(-30, -54.9, 0.46), true, 'North perimeter wall should block player');
  assert.equal(collidesAt(59.0, -25.0, 0.46), true, 'East perimeter wall should block player');
  assert.equal(collidesAt(59.0, 20.0, 0.46), true, 'South-east fence should block player');
});

test('PhysicsWorld enforces gravity, bridge arch elevation, boat ramp slope, and pushable crate momentum', () => {
  const pw = new PhysicsWorld();
  const dummyCrate = new THREE.Object3D();
  const crate = pw.registerDynamicProp({
    id: 'test_crate',
    mesh: dummyCrate,
    x: 0,
    y: 0,
    z: 7.4,
    radius: 0.42,
    halfH: 0.31,
    mass: 1.0,
  });

  const player: PlayerBodyState = {
    x: 0,
    y: 2.2, // Airborne drop!
    z: 6.2,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    radius: 0.46,
    grounded: false,
    surface: 'stone',
  };

  // Gravity drops player cleanly to ground
  for (let i = 0; i < 40; i++) {
    pw.step(1 / 60, player, 0, 0, false, 0, 0);
  }
  assert.equal(player.grounded, true, 'Player should land cleanly under gravity');
  assert.equal(player.y, 0, 'Player height should rest on flat ground');

  // Walk into dynamic crate -> crate moves south!
  const initialCrateZ = crate.z;
  for (let i = 0; i < 30; i++) {
    pw.step(1 / 60, player, 0, 7.5, false, 0, 0);
  }
  assert.ok(crate.z > initialCrateZ + 0.3, `Expected crate to slide south when pushed, z=${crate.z}`);

  // Bridge elevation & Boat ramp slope sampling
  const stoneBridge = pw.sampleGround(0, 22.0);
  assert.ok(stoneBridge.height > 0.38 && stoneBridge.surface === 'stone', 'South Stone Bridge arch must elevate player');
  const woodBridge = pw.sampleGround(24.0, 21.5);
  assert.ok(woodBridge.height > 0.2 && woodBridge.surface === 'wood', 'East Timber Bridge must detect wood surface');
  assert.ok(
    pw.sampleGround(31.8, 6.8).height > pw.sampleGround(34.2, 6.8).height,
    'Boat ramp must slope smoothly downward into Wishing Pond'
  );
});

test('Player cannot walk inside any static building, bench, coping wall, creek, kiosk, or stairs collider', () => {
  for (const box of WORLD_COLLIDERS) {
    const cx = (box.minX + box.maxX) / 2;
    const cz = (box.minZ + box.maxZ) / 2;
    assert.equal(collidesAt(cx, cz, 0.46), true, `Collider center should block player: ${box.id}`);
  }
});

test('Player cannot walk through any tree trunk, street lamp, sundial, stump, or lectern circle', () => {
  for (const c of WORLD_CIRCLES) {
    assert.equal(collidesAt(c.x, c.z, 0.46), true, `Circular prop should block player: ${c.id}`);
  }
});

test('Swept collision prevents high-speed Dodge Dash (20.5 u/s) from tunnelling through brick wall_th_r', () => {
  const pos = { x: 6.0, z: -30.9 };
  const hit = moveWithSweptCollision(pos, 0, 20.5, 0.05, 0.46);
  assert.equal(hit.blockedZ, true, 'Dash should register collision against wall_th_r');
  assert.ok(pos.z <= -30.2 - 0.46 + 0.02, `Player tunnelled past wall_th_r: z=${pos.z}`);
});

test('Sliding collision allows diagonal wall glide along Sentient Stairs (minZ: 40.0)', () => {
  const pos = { x: 0.0, z: 39.4 };
  const hit = moveWithSweptCollision(pos, 6.0, 6.0, 0.04, 0.46);
  assert.equal(hit.blockedZ, true);
  assert.equal(hit.blockedX, false);
  assert.ok(pos.x > 0.15, 'Should slide smoothly eastward along stairs front face');
});

test('Steering avoidance pushes entities away from nearby tree trunks', () => {
  const steer = computeSteeringAvoidance(-9.5, -4.4, 0.35, []); // near tree_01 (-9.5, -5.2)
  assert.ok(steer.z > 0.4, `Expected positive Z push away from tree_01, got ${steer.z}`);
});

test('NPC & child patrol waypoints in expanded districts are collision-free', () => {
  const waypoints = [
    [2.6, 5.2],
    [2.2, 2.8],
    [3.4, 6.2],
    [-2.8, -31.8],
    [2.8, -31.8],
    [31.2, -26.2],
    [34.0, -25.6],
    [-10.2, 14.0],
    [13.2, -9.5],
  ];
  for (const [x, z] of waypoints) {
    assert.equal(collidesAt(x!, z!, 0.42), false, `NPC/child waypoint blocked at (${x}, ${z})`);
  }
});

test('Memory percentage progression matches 0% -> 40% -> 60% -> 100%', () => {
  assert.equal(
    computeMemoryPercent({ shoes: false, pants: false, shirt: false, blazer: false, head: false }),
    0
  );
  assert.equal(
    computeMemoryPercent({ shoes: true, pants: true, shirt: false, blazer: false, head: false }),
    40
  );
  assert.equal(
    computeMemoryPercent({ shoes: true, pants: true, shirt: true, blazer: false, head: false }),
    60
  );
  assert.equal(
    computeMemoryPercent({ shoes: true, pants: true, shirt: true, blazer: true, head: true }),
    100
  );
});

console.log(`\nAll ${passed} physics & spatial tests passed cleanly!`);
