import * as THREE from 'three';
import {
  clonePocketScene,
  createPocketAnimatedInstance,
  setPocketMixerClip,
  type PocketMixerHandle,
} from '../world/pocketAssetLoader.ts';
import {
  NEST_ISLAND4_LOCAL,
  OCEAN_Y,
  POCKET_ISLANDS,
  POCKET_PLATES,
  POCKET_PROP_COLLIDERS,
  POND_ISLAND4_LOCAL,
  type IslandDef,
} from '../world/pocketWorldData.ts';

export type SpeciesKind = 'robin' | 'chicken' | 'waterfowl';

function shortestAngleDiff(from: number, to: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function lerpAngle(from: number, to: number, t: number): number {
  return from + shortestAngleDiff(from, to) * Math.min(1, Math.max(0, t));
}

export interface RotisserieReadyEvent {
  getWorldPos: (out: THREE.Vector3) => THREE.Vector3;
  claim: () => void;
  setCarriedWorldPos: (worldPos: THREE.Vector3) => void;
  completeCollection: () => void;
  isWaitingForKraken: () => boolean;
}

export interface WildlifeUpdateContext {
  dt: number;
  paused: boolean;
  playerWorldPos?: THREE.Vector3;
  leftExhaustWorld?: THREE.Vector3;
  rightExhaustWorld?: THREE.Vector3;
  leftExhaustDir?: THREE.Vector3;
  rightExhaustDir?: THREE.Vector3;
  jetpackThrottle?: number;
  onOceanSplash?: (x: number, z: number, scale: number) => void;
  onHeatWarning?: (worldPos: THREE.Vector3) => void;
  onRoastBurst?: (worldPos: THREE.Vector3) => void;
  onRoastSteam?: (worldPos: THREE.Vector3) => void;
  onBirdWingFlap?: (worldPos: THREE.Vector3) => void;
  onDuckQuack?: (worldPos: THREE.Vector3) => void;
  onChickChirp?: (worldPos: THREE.Vector3) => void;
}

const URL_ROBIN = '/models/v3_4/animals/bird_robin.glb';
const URL_CHICK = '/models/v3_4/animals/chick_animated.glb';
const URL_CHICKEN = '/models/v3_4/animals/farm_chicken.glb';
const URL_DUCK = '/models/v3_4/animals/duck_female_animated.glb';
const URL_GOOSE = '/models/v3_4/animals/goose_white_animated.glb';
const URL_ROAST = '/models/v3_4/animals/rotisserie_bird.glb';
const URL_EGG = '/models/v3_4/props/nest_egg_animated.glb';

export const ISLAND_MAX_POPULATION = 5;

function pickClip(handle: PocketMixerHandle | null, candidates: readonly string[]): string {
  if (!handle) return '';
  for (const c of candidates) {
    if (handle.clips[c]) return c;
  }
  return Object.keys(handle.clips)[0] ?? '';
}

/**
 * Checks obstacle & island terrain avoidance for birds and ground walkers:
 * Keeps critters clear of tree trunks, rocks, benches, underside thrusters, and out of island solid volumes!
 */
export function resolveObstacleSafeLocalXZ(
  islandId: string,
  lx: number,
  lz: number,
  maxNormRadius = 0.78
): { x: number; z: number } {
  const def = POCKET_ISLANDS.find((i) => i.id === islandId);
  if (!def) return { x: lx, z: lz };

  let x = lx;
  let z = lz;

  // Keep inside grassy rim
  const nx = x / (def.rx * maxNormRadius);
  const nz = z / (def.rz * maxNormRadius);
  const r2 = nx * nx + nz * nz;
  if (r2 > 1.0) {
    const s = 1 / Math.sqrt(r2);
    x *= s;
    z *= s;
  }

  // Steer around pressure plate pad
  const plate = POCKET_PLATES.find((p) => p.islandId === islandId);
  if (plate) {
    const dx = x - plate.localX;
    const dz = z - plate.localZ;
    const d = Math.hypot(dx, dz) || 0.001;
    if (d < 1.25) {
      x = plate.localX + (dx / d) * 1.25;
      z = plate.localZ + (dz / d) * 1.25;
    }
  }

  // Steer around props (trees, boulders, benches, signs)
  for (const pr of POCKET_PROP_COLLIDERS) {
    if (pr.islandId !== islandId) continue;
    const dx = x - pr.localX;
    const dz = z - pr.localZ;
    const d = Math.hypot(dx, dz) || 0.001;
    const minD = pr.radius + 0.24;
    if (d < minD) {
      x = pr.localX + (dx / d) * minD;
      z = pr.localZ + (dz / d) * minD;
    }
  }
  return { x, z };
}

/**
 * Computes obstacle-aware world-space clearance altitude so flying birds
 * NEVER pass through island rock cones, thrusters, or trees.
 */
export function enforceBirdWorldCollision(
  worldPos: THREE.Vector3,
  prevWorldPos: THREE.Vector3,
  islandDefs: readonly IslandDef[] = POCKET_ISLANDS
): void {
  for (const def of islandDefs) {
    const dx = worldPos.x - def.cx;
    const dz = worldPos.z - def.cz;
    const rxPad = def.rx + 0.42;
    const rzPad = def.rz + 0.42;
    const ell = (dx * dx) / (rxPad * rxPad) + (dz * dz) / (rzPad * rzPad);
    if (ell <= 1.0) {
      const topFloor = def.y + 0.08;
      const bottomRoof = def.y - def.thickness - 0.35;
      if (worldPos.y < topFloor && worldPos.y > bottomRoof) {
        // Push bird cleanly above grass top if approaching from above, else deflect horizontally out of island silhouette
        if (prevWorldPos.y >= def.y - 0.15) {
          worldPos.y = topFloor;
        } else {
          const ang = Math.atan2(dz, dx);
          worldPos.x = def.cx + Math.cos(ang) * (rxPad + 0.12);
          worldPos.z = def.cz + Math.sin(ang) * (rzPad + 0.12);
        }
      }
    }
  }
  if (worldPos.y < OCEAN_Y + 0.25) {
    worldPos.y = OCEAN_Y + 0.25;
  }
}

interface SharedHeatState {
  heatExposure: number;
  warningEmitted: boolean;
  roasted: boolean;
  roastTimer: number;
  claimedByKraken: boolean;
  collected: boolean;
  steamAccum: number;
  roastPos: THREE.Vector3;
  roastVel: THREE.Vector3;
}

function stepHeatField(
  state: SharedHeatState,
  entityWorldPos: THREE.Vector3,
  parent: THREE.Object3D | null,
  roastMesh: THREE.Object3D | null,
  entityRoot: THREE.Object3D,
  env: WildlifeUpdateContext
): boolean {
  if (state.roasted) {
    state.roastTimer += env.dt;
    if (roastMesh && parent) {
      if (state.claimedByKraken) {
        roastMesh.rotation.y += 1.6 * env.dt;
      } else if (!state.collected && state.roastTimer < 14.0) {
        state.roastVel.y -= 16.5 * env.dt;
        state.roastPos.addScaledVector(state.roastVel, env.dt);
        const parentTopY = parent.position.y + 0.03;
        const dx = state.roastPos.x - parent.position.x;
        const dz = state.roastPos.z - parent.position.z;
        if (state.roastPos.y <= OCEAN_Y) {
          state.roastPos.y = OCEAN_Y + Math.sin(state.roastTimer * 4.5) * 0.04;
          state.roastVel.set(state.roastVel.x * 0.85, 0, state.roastVel.z * 0.85);
          roastMesh.rotation.y += 2.0 * env.dt;
        } else if (state.roastVel.y < 0 && state.roastPos.y <= parentTopY && Math.hypot(dx, dz) < 3.1) {
          state.roastPos.y = parentTopY;
          state.roastVel.set(state.roastVel.x * 0.7, 0, state.roastVel.z * 0.7);
          roastMesh.rotation.set(0, roastMesh.rotation.y + 0.35 * env.dt, 0);
        } else {
          roastMesh.rotation.x += 5.0 * env.dt;
          roastMesh.rotation.z += 3.2 * env.dt;
        }
        if (state.roastTimer < 16.0) {
          state.steamAccum += env.dt;
          if (state.steamAccum >= 0.14) {
            state.steamAccum = 0;
            env.onRoastSteam?.(state.roastPos);
          }
        }
        const local = state.roastPos.clone();
        parent.worldToLocal(local);
        roastMesh.position.copy(local);
      } else {
        roastMesh.visible = false;
      }
    }
    return true;
  }

  let maxIntensity = 0;
  if ((env.jetpackThrottle ?? 0) > 0.10) {
    const nozzles: Array<[THREE.Vector3 | undefined, THREE.Vector3 | undefined]> = [
      [env.leftExhaustWorld, env.leftExhaustDir],
      [env.rightExhaustWorld, env.rightExhaustDir],
    ];
    for (const [ex, dir] of nozzles) {
      if (!ex) continue;
      const dx = entityWorldPos.x - ex.x;
      const dy = entityWorldPos.y - ex.y;
      const dz = entityWorldPos.z - ex.z;
      const dist = Math.hypot(dx, dy, dz);
      // Generous thermal envelope under & closely around active jetpack nozzles
      if (dist > 0.01 && dist <= 4.35) {
        const vx = dir ? dir.x : 0;
        const vy = dir ? dir.y : -1;
        const vz = dir ? dir.z : 0;
        const axialDist = dx * vx + dy * vy + dz * vz;
        const distXZ = Math.hypot(dx, dz);
        if (axialDist >= -0.35 && axialDist <= 4.25) {
          const clampedAx = Math.max(0.05, axialDist);
          const perpX = dx - clampedAx * vx;
          const perpY = dy - clampedAx * vy;
          const perpZ = dz - clampedAx * vz;
          const perpDist = Math.hypot(perpX, perpY, perpZ);
          const coneRadius = 1.25 + (clampedAx / 4.25) * 0.90;
          if (perpDist <= coneRadius) {
            const radial = 1.0 - (perpDist / coneRadius) * 0.65;
            const depth = 1.0 - Math.max(0, (clampedAx - 0.85) / 3.6);
            maxIntensity = Math.max(maxIntensity, radial * depth * (env.jetpackThrottle ?? 1));
          }
        }
        // Close hovering/swooping warmth directly near nozzles even at shallow angles
        if (distXZ < 1.55 && dy <= 0.35 && dy >= -2.4) {
          maxIntensity = Math.max(maxIntensity, (1.0 - distXZ / 1.55) * (env.jetpackThrottle ?? 1));
        }
      }
    }
  }

  if (maxIntensity > 0.05) {
    // Cooks reliably within ~0.35s of hovering/swooping near active jetpack flames!
    state.heatExposure = Math.min(1.0, state.heatExposure + maxIntensity * 3.45 * env.dt);
    if (state.heatExposure > 0.28 && !state.warningEmitted) {
      state.warningEmitted = true;
      env.onHeatWarning?.(entityWorldPos.clone());
    }
    if (state.heatExposure >= 1.0) {
      state.roasted = true;
      state.roastTimer = 0;
      state.claimedByKraken = false;
      state.collected = false;
      state.roastPos.copy(entityWorldPos);
      state.roastVel.set((Math.random() - 0.5) * 1.8, 2.3, (Math.random() - 0.5) * 1.8);
      entityRoot.visible = false;
      if (roastMesh && parent) {
        const local = state.roastPos.clone();
        parent.worldToLocal(local);
        roastMesh.position.copy(local);
        roastMesh.rotation.set(0, Math.random() * Math.PI, 0);
        roastMesh.scale.setScalar(1.0);
        roastMesh.visible = true;
      }
      env.onRoastBurst?.(entityWorldPos.clone());
      return true;
    }
  } else {
    state.heatExposure = Math.max(0, state.heatExposure - 1.45 * env.dt);
    if (state.heatExposure <= 0.05) state.warningEmitted = false;
  }
  return false;
}

// ============================================================================
// HABITAT 1 (ISLAND 1): SMALL BIRDS (`American_Robin_Mesh` w/ 23 real clips)
// ============================================================================
interface RobinUnit {
  anim: PocketMixerHandle;
  roastMesh: THREE.Object3D | null;
  state: 'perch' | 'hop' | 'peck' | 'preen' | 'fly' | 'glide' | 'land' | 'scared';
  timer: number;
  localPos: THREE.Vector3;
  targetLocal: THREE.Vector3;
  prevWorldPos: THREE.Vector3;
  yaw: number;
  pitch: number;
  bank: number;
  heat: SharedHeatState;
  wingAudioCd: number;
}

export class RobinHabitatController {
  public readonly maxPopulation = ISLAND_MAX_POPULATION;
  private parent: THREE.Object3D | null;
  private units: RobinUnit[] = [];
  private respawnQueue: number[] = [];
  private _wPos = new THREE.Vector3();

  private initialCount: number;

  constructor(island1Group: THREE.Object3D | null, initialCount = 1) {
    this.parent = island1Group;
    this.initialCount = Math.min(this.maxPopulation, Math.max(1, initialCount));
    this.hydrateAssets();
  }

  public hydrateAssets(): void {
    if (!this.parent) return;
    if (this.units.length === 0) {
      for (let i = 0; i < this.initialCount; i++) {
        this.spawnRobin(i, false);
      }
    }
    for (const u of this.units) {
      if (!u.roastMesh) {
        const rMesh = clonePocketScene(URL_ROAST);
        if (rMesh) {
          rMesh.visible = false;
          this.parent.add(rMesh);
          u.roastMesh = rMesh;
        }
      }
    }
  }

  public getPopulationCount(): number {
    return this.units.length;
  }

  private pickSafeSpot(seed: number, minFrom?: THREE.Vector3): THREE.Vector3 {
    for (let attempt = 0; attempt < 8; attempt++) {
      const ang = seed * 2.1 + attempt * 0.9 + Math.random() * 1.1;
      const rawX = Math.cos(ang) * (1.25 + Math.random() * 1.35);
      const rawZ = Math.sin(ang) * (1.15 + Math.random() * 1.15);
      const safe = resolveObstacleSafeLocalXZ('island_01_profile', rawX, rawZ, 0.78);
      if (!minFrom || Math.hypot(safe.x - minFrom.x, safe.z - minFrom.z) >= 1.1) {
        return new THREE.Vector3(safe.x, 0.01, safe.z);
      }
    }
    const safe = resolveObstacleSafeLocalXZ('island_01_profile', 1.6, -1.2, 0.78);
    return new THREE.Vector3(safe.x, 0.01, safe.z);
  }

  private spawnRobin(seed: number, flyInFromSky: boolean): boolean {
    if (!this.parent || this.units.length >= this.maxPopulation) return false;
    const anim = createPocketAnimatedInstance(URL_ROBIN, flyInFromSky ? 'A_Fly_01' : 'A_Idle_01');
    if (!anim) return false;
    const spot = this.pickSafeSpot(seed);
    if (flyInFromSky) {
      const entryAng = seed * 1.7 + Math.random() * Math.PI * 2;
      anim.root.position.set(spot.x + Math.cos(entryAng) * 5.2, 3.8, spot.z + Math.sin(entryAng) * 5.2);
    } else {
      anim.root.position.copy(spot);
    }
    this.parent.add(anim.root);

    const roastMesh = clonePocketScene(URL_ROAST);
    if (roastMesh) {
      roastMesh.scale.setScalar(0.0001);
      roastMesh.visible = true; // pre-bound to GPU graph to avoid mid-flight shader stall; hidden via epsilon scale
      this.parent.add(roastMesh);
    }

    const initYaw = flyInFromSky
      ? Math.atan2(spot.x - anim.root.position.x, spot.z - anim.root.position.z)
      : Math.random() * Math.PI * 2;
    anim.root.rotation.y = initYaw;

    this.units.push({
      anim,
      roastMesh,
      state: flyInFromSky ? 'fly' : 'perch',
      timer: flyInFromSky ? 3.2 : 2.2 + Math.random() * 2.5,
      localPos: anim.root.position.clone(),
      targetLocal: spot,
      prevWorldPos: new THREE.Vector3(),
      yaw: initYaw,
      pitch: 0,
      bank: 0,
      heat: {
        heatExposure: 0,
        warningEmitted: false,
        roasted: false,
        roastTimer: 0,
        claimedByKraken: false,
        collected: false,
        steamAccum: 0,
        roastPos: new THREE.Vector3(),
        roastVel: new THREE.Vector3(),
      },
      wingAudioCd: 0,
    });
    return true;
  }

  public getReadyRotisserieEvents(): RotisserieReadyEvent[] {
    const out: RotisserieReadyEvent[] = [];
    for (const u of this.units) {
      if (u.heat.roasted && !u.heat.claimedByKraken && !u.heat.collected && u.heat.roastTimer >= 0.35) {
        out.push({
          getWorldPos: (v) => {
            if (u.roastMesh) return u.roastMesh.getWorldPosition(v);
            return v.copy(u.heat.roastPos);
          },
          claim: () => {
            u.heat.claimedByKraken = true;
          },
          setCarriedWorldPos: (wp) => {
            if (!u.roastMesh || !this.parent) return;
            const local = wp.clone();
            this.parent.worldToLocal(local);
            u.roastMesh.position.copy(local);
            u.roastMesh.visible = true;
          },
          completeCollection: () => {
            u.heat.claimedByKraken = false;
            u.heat.collected = true;
            if (u.roastMesh) u.roastMesh.visible = false;
            this.removeUnitAndQueueRespawn(u, true);
          },
          isWaitingForKraken: () => u.heat.roasted && !u.heat.claimedByKraken && !u.heat.collected,
        });
      }
    }
    return out;
  }

  private removeUnitAndQueueRespawn(u: RobinUnit, collectedByKraken: boolean): void {
    const idx = this.units.indexOf(u);
    if (idx === -1) return;
    u.anim.mixer.stopAllAction();
    this.parent?.remove(u.anim.root);
    if (u.roastMesh) this.parent?.remove(u.roastMesh);
    this.units.splice(idx, 1);
    if (collectedByKraken) {
      // Kraken collection grows flock smoothly from sky arrival up to maxPopulation (5)!
      const capacity = this.maxPopulation - (this.units.length + this.respawnQueue.length);
      const countToQueue = Math.min(capacity, this.units.length === 0 ? 2 : 1);
      for (let c = 0; c < countToQueue; c++) {
        this.respawnQueue.push(3.5 + c * 2.2 + Math.random() * 2.5);
      }
    } else if (this.units.length === 0 && this.respawnQueue.length === 0) {
      this.respawnQueue.push(6.0);
    }
  }

  public update(env: WildlifeUpdateContext): void {
    if (env.paused) return;

    for (let i = this.respawnQueue.length - 1; i >= 0; i--) {
      this.respawnQueue[i]! -= env.dt;
      if (this.respawnQueue[i]! <= 0) {
        this.respawnQueue.splice(i, 1);
        this.spawnRobin(Math.random() * 10, true);
      }
    }

    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i]!;
      u.anim.mixer.update(env.dt);
      if (u.wingAudioCd > 0) u.wingAudioCd -= env.dt;

      u.anim.root.getWorldPosition(this._wPos);
      // Emit continuous warm savory roast smoke wisps while cooked rotisserie waits for Kraken!
      if (stepHeatField(u.heat, this._wPos, this.parent, u.roastMesh, u.anim.root, env)) {
        if (!u.heat.claimedByKraken && u.heat.roastTimer >= 18.0) {
          this.removeUnitAndQueueRespawn(u, false);
        }
        continue;
      }

      const prevX = u.localPos.x;
      const prevY = u.localPos.y;
      const prevZ = u.localPos.z;

      // Comical shock-freeze when being warmed by overhead jetpack flame (prevents fleeing out before cooking!),
      // otherwise scatter naturally when walked up to without active flames!
      if (u.heat.heatExposure > 0.12) {
        u.state = 'perch';
        u.timer = 0.25;
        setPocketMixerClip(u.anim, pickClip(u.anim, ['A_Flutter', 'A_Call_01']), 0.06);
      } else if (env.playerWorldPos && u.state !== 'scared' && u.state !== 'fly' && (env.jetpackThrottle ?? 0) < 0.08) {
        const dPlayer = this._wPos.distanceTo(env.playerWorldPos);
        if (dPlayer < 2.25) {
          u.state = 'scared';
          u.timer = 1.9;
          u.targetLocal = this.pickSafeSpot(i * 3.7 + Math.random(), u.localPos);
          u.targetLocal.y = 1.45;
          setPocketMixerClip(u.anim, pickClip(u.anim, ['A_Flutter', 'A_Fly_01']), 0.08);
          if (u.wingAudioCd <= 0) {
            u.wingAudioCd = 1.5;
            env.onBirdWingFlap?.(this._wPos);
          }
        }
      }

      u.timer -= env.dt;
      if (u.state === 'fly' || u.state === 'glide' || u.state === 'scared') {
        const spd = u.state === 'scared' ? 3.1 : 2.1;
        const toT = u.targetLocal.clone().sub(u.localPos);
        const dist = toT.length();
        if (dist > 0.14 && u.timer > 0) {
          const desiredYaw = Math.atan2(toT.x, toT.z);
          const turnDiff = Math.abs(shortestAngleDiff(u.yaw, desiredYaw));
          u.yaw = lerpAngle(u.yaw, desiredYaw, 1 - Math.exp(-18.0 * env.dt));
          // Turn cleanly into new heading before committing full forward thrust (zero sideways/backward slide!)
          const alignScale = turnDiff < 0.7 ? 1.0 : Math.max(0.12, Math.cos(Math.min(Math.PI * 0.45, turnDiff)));
          const step = Math.min(dist, spd * alignScale * env.dt);
          u.localPos.addScaledVector(toT.normalize(), step);
          setPocketMixerClip(
            u.anim,
            pickClip(u.anim, u.state === 'glide' ? ['A_Fly_02', 'A_Fly_01'] : ['A_Fly_01', 'A_Flutter']),
            0.12
          );
        } else {
          u.localPos.y = 0.01;
          u.state = 'land';
          u.timer = 0.45;
          setPocketMixerClip(u.anim, pickClip(u.anim, ['A_Idle_01', 'A_Hop_01']), 0.12);
        }
        if (this.parent) {
          const testWorld = u.localPos.clone();
          this.parent.localToWorld(testWorld);
          enforceBirdWorldCollision(testWorld, u.prevWorldPos);
          this.parent.worldToLocal(testWorld);
          u.localPos.copy(testWorld);
        }
      } else if (u.state === 'hop') {
        const toT = u.targetLocal.clone().sub(u.localPos);
        const dist = Math.hypot(toT.x, toT.z);
        if (dist > 0.08 && u.timer > 0) {
          const dirX = toT.x / dist;
          const dirZ = toT.z / dist;
          const desiredYaw = Math.atan2(dirX, dirZ);
          const turnDiff = Math.abs(shortestAngleDiff(u.yaw, desiredYaw));
          u.yaw = lerpAngle(u.yaw, desiredYaw, 1 - Math.exp(-16.0 * env.dt));
          const alignScale = turnDiff < 0.65 ? 1.0 : 0.15;
          const spd = 1.0 * alignScale;
          u.localPos.x += dirX * Math.min(dist, spd * env.dt);
          u.localPos.z += dirZ * Math.min(dist, spd * env.dt);
          u.localPos.y = 0.01 + Math.abs(Math.sin(u.timer * 10)) * 0.06;
          // Gentle separation so birds never crowd onto the same spot
          for (let j = 0; j < this.units.length; j++) {
            if (j === i) continue;
            const other = this.units[j]!;
            const sx = u.localPos.x - other.localPos.x;
            const sz = u.localPos.z - other.localPos.z;
            const sd = Math.hypot(sx, sz);
            if (sd > 0.001 && sd < 0.72) {
              u.localPos.x += (sx / sd) * 0.55 * env.dt;
              u.localPos.z += (sz / sd) * 0.55 * env.dt;
            }
          }
          const safeHop = resolveObstacleSafeLocalXZ('island_01_profile', u.localPos.x, u.localPos.z, 0.78);
          u.localPos.x = safeHop.x;
          u.localPos.z = safeHop.z;
        } else {
          u.localPos.y = 0.01;
          u.state = 'peck';
          u.timer = 1.9 + Math.random() * 1.6;
          setPocketMixerClip(u.anim, pickClip(u.anim, ['A_PeckGround_01', 'A_PeckGround_02']), 0.14);
        }
      } else if (u.timer <= 0) {
        u.localPos.y = 0.01;
        const roll = Math.random();
        if (roll < 0.30) {
          u.state = 'hop';
          u.targetLocal = this.pickSafeSpot(i + Math.random() * 6, u.localPos);
          u.timer = 2.4;
          setPocketMixerClip(u.anim, pickClip(u.anim, ['A_Hop_01', 'A_Walk']), 0.12);
        } else if (roll < 0.56) {
          u.state = 'peck';
          u.timer = 1.9 + Math.random() * 1.4;
          setPocketMixerClip(u.anim, pickClip(u.anim, ['A_PeckGround_01', 'A_PeckGround_03']), 0.14);
        } else if (roll < 0.80) {
          u.state = 'perch';
          u.timer = 2.6 + Math.random() * 2.0;
          setPocketMixerClip(u.anim, pickClip(u.anim, ['A_Idle_01', 'A_Preen_01', 'A_Call_01']), 0.16);
        } else {
          u.state = 'fly';
          const nextSpot = this.pickSafeSpot(i * 2.3 + Math.random() * 5, u.localPos);
          nextSpot.y = 1.15 + Math.random() * 0.75;
          u.targetLocal = nextSpot;
          u.timer = 2.2;
          if (u.wingAudioCd <= 0) {
            u.wingAudioCd = 1.8;
            env.onBirdWingFlap?.(this._wPos);
          }
          setPocketMixerClip(u.anim, pickClip(u.anim, ['A_Fly_01', 'A_Fly_02']), 0.12);
        }
      }

      // Compute TRUE horizontal & vertical displacement vector -> smooth `+Z` forward heading (ZERO moonwalking!)
      const moveX = u.localPos.x - prevX;
      const moveY = u.localPos.y - prevY;
      const moveZ = u.localPos.z - prevZ;
      const hStep = Math.hypot(moveX, moveZ);
      let bankTarget = 0;
      let pitchTarget = 0;
      if (hStep > 0.0012) {
        const desiredYaw = Math.atan2(moveX, moveZ);
        const turnDelta = shortestAngleDiff(u.yaw, desiredYaw);
        u.yaw = lerpAngle(u.yaw, desiredYaw, Math.min(1, env.dt * 9.5));
        if (u.state === 'fly' || u.state === 'glide' || u.state === 'scared') {
          pitchTarget = THREE.MathUtils.clamp(-moveY / Math.max(0.004, hStep) * 0.35, -0.38, 0.38);
          bankTarget = THREE.MathUtils.clamp(-turnDelta * 0.55, -0.34, 0.34);
        }
      }
      u.pitch += (pitchTarget - u.pitch) * Math.min(1, env.dt * 8.0);
      u.bank += (bankTarget - u.bank) * Math.min(1, env.dt * 8.0);

      u.anim.root.position.copy(u.localPos);
      u.anim.root.rotation.order = 'YXZ';
      u.anim.root.rotation.set(u.pitch, u.yaw, u.bank);
      u.anim.root.getWorldPosition(u.prevWorldPos);
    }
  }

  public dispose(): void {
    for (const u of this.units) {
      u.anim.mixer.stopAllAction();
      this.parent?.remove(u.anim.root);
      if (u.roastMesh) this.parent?.remove(u.roastMesh);
    }
    this.units.length = 0;
  }
}

// ============================================================================
// HABITAT 2 (ISLAND 2): CHICKENS, CRACKING EGG & GROWING CHICKS (`max = 5`)
// ============================================================================
export type GrowthStage = 'hatchling' | 'small_chick' | 'juvenile' | 'adult';

interface ChickenMember {
  kind: 'chick' | 'adult';
  stage: GrowthStage;
  ageSec: number;
  anim: PocketMixerHandle;
  roastMesh: THREE.Object3D | null;
  localPos: THREE.Vector3;
  targetLocal: THREE.Vector3;
  yaw: number;
  moveTimer: number;
  heat: SharedHeatState;
  chirpCd: number;
}

export class ChickenHabitatController {
  public readonly maxPopulation = ISLAND_MAX_POPULATION;
  private parent: THREE.Object3D | null;
  private nestPos = new THREE.Vector3(-1.18, 0.01, 1.48);
  private eggAnim: PocketMixerHandle | null = null;
  private eggPhase: 'dormant' | 'wobble' | 'cracking' | 'hatched_cooldown' = 'dormant';
  private eggTimer = 0;
  private hatchEligible = false;
  private members: ChickenMember[] = [];
  private _wPos = new THREE.Vector3();

  constructor(island2Group: THREE.Object3D | null) {
    this.parent = island2Group;
    this.hydrateAssets();
  }

  public hydrateAssets(): void {
    if (!this.parent) return;
    if (!this.eggAnim) {
      this.eggAnim = createPocketAnimatedInstance(URL_EGG, 'Egg_Idle');
      if (this.eggAnim) {
        this.eggAnim.root.position.copy(this.nestPos);
        this.eggAnim.root.scale.setScalar(1.15);
        this.parent.add(this.eggAnim.root);
      }
    }
    if (this.members.length === 0) {
      // Strict initial colony: EXACTLY 1 adult chicken + 1 visible dormant unhatched egg!
      this.spawnAdult(1.18, 1.25);
    }
    for (const m of this.members) {
      if (m.kind === 'adult' && !m.roastMesh) {
        const rMesh = clonePocketScene(URL_ROAST);
        if (rMesh) {
          rMesh.visible = false;
          this.parent.add(rMesh);
          m.roastMesh = rMesh;
        }
      }
    }
  }

  public getPopulationCount(): number {
    return this.members.length;
  }

  public getEggPhase(): string {
    return this.eggPhase;
  }

  public isHatchEligible(): boolean {
    return this.hatchEligible;
  }

  public getStages(): GrowthStage[] {
    return this.members.map((m) => m.stage);
  }

  private spawnAdult(lx: number, lz: number): boolean {
    if (!this.parent || this.members.length >= this.maxPopulation) return false;
    const anim = createPocketAnimatedInstance(URL_CHICKEN, 'Eat');
    if (!anim) return false;
    const safe = resolveObstacleSafeLocalXZ('island_02_projects', lx, lz, 0.78);
    anim.root.position.set(safe.x, 0.01, safe.z);
    anim.root.scale.setScalar(0.96);
    this.parent.add(anim.root);
    const roastMesh = clonePocketScene(URL_ROAST);
    if (roastMesh) {
      roastMesh.scale.setScalar(0.0001);
      roastMesh.visible = true; // pre-bound to GPU graph to avoid mid-flight shader stall; hidden via epsilon scale
      this.parent.add(roastMesh);
    }
    this.members.push({
      kind: 'adult',
      stage: 'adult',
      ageSec: 100,
      anim,
      roastMesh,
      localPos: anim.root.position.clone(),
      targetLocal: anim.root.position.clone(),
      yaw: Math.random() * Math.PI * 2,
      moveTimer: 1.5 + Math.random() * 2.0,
      heat: {
        heatExposure: 0,
        warningEmitted: false,
        roasted: false,
        roastTimer: 0,
        claimedByKraken: false,
        collected: false,
        steamAccum: 0,
        roastPos: new THREE.Vector3(),
        roastVel: new THREE.Vector3(),
      },
      chirpCd: 0,
    });
    return true;
  }

  private spawnChick(lx: number, lz: number, stage: GrowthStage = 'hatchling'): boolean {
    if (!this.parent || this.members.length >= this.maxPopulation) return false;
    const anim = createPocketAnimatedInstance(URL_CHICK, stage === 'hatchling' ? 'Chick_Hatch' : 'Chick_Idle');
    if (!anim) return false;
    const safe = resolveObstacleSafeLocalXZ('island_02_projects', lx, lz, 0.76);
    anim.root.position.set(safe.x, 0.01, safe.z);
    const scaleByStage = stage === 'hatchling' ? 0.72 : stage === 'small_chick' ? 0.90 : 1.15;
    anim.root.scale.setScalar(scaleByStage);
    this.parent.add(anim.root);
    this.members.push({
      kind: 'chick',
      stage,
      ageSec: stage === 'hatchling' ? 0 : 12,
      anim,
      roastMesh: null,
      localPos: anim.root.position.clone(),
      targetLocal: anim.root.position.clone(),
      yaw: Math.random() * Math.PI * 2,
      moveTimer: 1.2 + Math.random(),
      heat: {
        heatExposure: 0,
        warningEmitted: false,
        roasted: false,
        roastTimer: 0,
        claimedByKraken: false,
        collected: false,
        steamAccum: 0,
        roastPos: new THREE.Vector3(),
        roastVel: new THREE.Vector3(),
      },
      chirpCd: 1.0,
    });
    return true;
  }

  public getReadyRotisserieEvents(): RotisserieReadyEvent[] {
    const out: RotisserieReadyEvent[] = [];
    for (const m of this.members) {
      if (m.heat.roasted && !m.heat.claimedByKraken && !m.heat.collected && m.heat.roastTimer >= 0.35) {
        out.push({
          getWorldPos: (v) => (m.roastMesh ? m.roastMesh.getWorldPosition(v) : v.copy(m.heat.roastPos)),
          claim: () => {
            m.heat.claimedByKraken = true;
          },
          setCarriedWorldPos: (wp) => {
            if (!m.roastMesh || !this.parent) return;
            const local = wp.clone();
            this.parent.worldToLocal(local);
            m.roastMesh.position.copy(local);
            m.roastMesh.visible = true;
          },
          completeCollection: () => {
            m.heat.claimedByKraken = false;
            m.heat.collected = true;
            if (m.roastMesh) m.roastMesh.visible = false;
            const idx = this.members.indexOf(m);
            if (idx !== -1) {
              m.anim.mixer.stopAllAction();
              this.parent?.remove(m.anim.root);
              if (m.roastMesh) this.parent?.remove(m.roastMesh);
              this.members.splice(idx, 1);
            }
            // ONLY Kraken collection unlocks nest egg incubation -> population growth!
            if (this.members.length < this.maxPopulation && this.eggPhase !== 'wobble' && this.eggPhase !== 'cracking') {
              this.hatchEligible = true;
              this.eggPhase = 'wobble';
              this.eggTimer = 2.0;
              if (this.eggAnim) {
                this.eggAnim.root.visible = true;
                setPocketMixerClip(this.eggAnim, 'Egg_Wobble', 0.12);
              }
            }
          },
          isWaitingForKraken: () => m.heat.roasted && !m.heat.claimedByKraken && !m.heat.collected,
        });
      }
    }
    return out;
  }

  public update(env: WildlifeUpdateContext): void {
    if (env.paused) return;

    // 1. Event-Driven Egg Hatching: stays DORMANT until Kraken actually consumes cooked adult!
    if (this.eggAnim) {
      this.eggAnim.mixer.update(env.dt);
      if (this.hatchEligible && this.members.length < this.maxPopulation) {
        this.eggTimer -= env.dt;
        if (this.eggPhase === 'wobble' && this.eggTimer <= 0) {
          this.eggPhase = 'cracking';
          this.eggTimer = 1.2;
          setPocketMixerClip(this.eggAnim, 'Egg_CrackOpen', 0.10, true);
        } else if (this.eggPhase === 'cracking' && this.eggTimer <= 0) {
          // Spawn up to 2 chicks when previous adult is gone so flock genuinely grows (1 -> 2 -> 3..5 max)!
          const hatchCount = Math.min(2, this.maxPopulation - this.members.length);
          for (let h = 0; h < hatchCount; h++) {
            this.spawnChick(this.nestPos.x + 0.25 + (h - 0.5) * 0.26, this.nestPos.z - 0.20, 'hatchling');
          }
          this.hatchEligible = false;
          this.eggPhase = 'dormant';
          this.eggTimer = 0;
          setPocketMixerClip(this.eggAnim, 'Egg_Idle', 0.2);
          this.eggAnim.root.getWorldPosition(this._wPos);
          env.onChickChirp?.(this._wPos);
        }
      } else {
        setPocketMixerClip(this.eggAnim, 'Egg_Idle', 0.2);
      }
    }

    const adults = this.members.filter((m) => m.kind === 'adult' && !m.heat.roasted);

    // 2. Step Chicks & Adult Chickens
    for (let i = 0; i < this.members.length; i++) {
      const m = this.members[i]!;
      m.anim.mixer.update(env.dt);
      m.anim.root.getWorldPosition(this._wPos);

      // Only ADULT chickens convert into rotisserie under active jetpack flames
      if (m.kind === 'adult') {
        if (stepHeatField(m.heat, this._wPos, this.parent, m.roastMesh, m.anim.root, env)) {
          continue;
        }
      } else {
        // Gradual chick -> small_chick -> juvenile -> adult promotion!
        m.ageSec += env.dt;
        if (m.ageSec < 8) m.stage = 'hatchling';
        else if (m.ageSec < 22) m.stage = 'small_chick';
        else if (m.ageSec < 38) m.stage = 'juvenile';
        else if (m.stage !== 'adult') {
          m.stage = 'adult';
          // Promote smoothly into adult hen rig in-place!
          const adultAnim = createPocketAnimatedInstance(URL_CHICKEN, 'Eat');
          if (adultAnim && this.parent) {
            m.anim.mixer.stopAllAction();
            this.parent.remove(m.anim.root);
            adultAnim.root.position.copy(m.localPos);
            adultAnim.root.scale.setScalar(0.92);
            this.parent.add(adultAnim.root);
            m.anim = adultAnim;
            m.kind = 'adult';
            const rMesh = clonePocketScene(URL_ROAST);
            if (rMesh) {
              rMesh.visible = false;
              this.parent.add(rMesh);
              m.roastMesh = rMesh;
            }
          }
        }
        if (m.kind === 'chick') {
          const targetSc = THREE.MathUtils.clamp(0.72 + (m.ageSec / 38) * 0.56, 0.72, 1.28);
          m.anim.root.scale.setScalar(targetSc);
        }
      }

      m.moveTimer -= env.dt;
      const toT = m.targetLocal.clone().sub(m.localPos);
      const dist = Math.hypot(toT.x, toT.z);
      if (dist > 0.08) {
        const spd = m.kind === 'chick' ? 0.72 : 0.62;
        m.localPos.x += (toT.x / dist) * Math.min(dist, spd * env.dt);
        m.localPos.z += (toT.z / dist) * Math.min(dist, spd * env.dt);
        m.yaw = Math.atan2(toT.x, toT.z);
        setPocketMixerClip(
          m.anim,
          pickClip(m.anim, m.kind === 'chick' ? ['Chick_Walk'] : ['Walk']),
          0.16
        );
      } else if (m.moveTimer <= 0) {
        if (m.kind === 'chick' && adults.length > 0) {
          const mother = adults[i % adults.length]!;
          const ang = Math.random() * Math.PI * 2;
          const r = 0.45 + Math.random() * 0.65;
          const rawX = mother.localPos.x + Math.cos(ang) * r;
          const rawZ = mother.localPos.z + Math.sin(ang) * r;
          const safe = resolveObstacleSafeLocalXZ('island_02_projects', rawX, rawZ, 0.76);
          m.targetLocal.set(safe.x, 0.01, safe.z);
          m.moveTimer = 1.8 + Math.random() * 2.2;
        } else {
          const ang = Math.random() * Math.PI * 2;
          const rawX = Math.cos(ang) * (0.9 + Math.random() * 1.1);
          const rawZ = Math.sin(ang) * (0.9 + Math.random() * 1.0);
          const safe = resolveObstacleSafeLocalXZ('island_02_projects', rawX, rawZ, 0.76);
          m.targetLocal.set(safe.x, 0.01, safe.z);
          m.moveTimer = 2.4 + Math.random() * 2.4;
        }
        setPocketMixerClip(
          m.anim,
          pickClip(m.anim, m.kind === 'chick' ? ['Chick_Peck', 'Chick_Idle'] : ['Eat', 'Idle']),
          0.18
        );
      } else {
        setPocketMixerClip(
          m.anim,
          pickClip(m.anim, m.kind === 'chick' ? ['Chick_Peck', 'Chick_Idle'] : ['Eat', 'Idle']),
          0.18
        );
      }

      m.anim.root.position.copy(m.localPos);
      m.anim.root.rotation.y = m.yaw;
    }
  }

  public dispose(): void {
    this.eggAnim?.mixer.stopAllAction();
    if (this.eggAnim) this.parent?.remove(this.eggAnim.root);
    for (const m of this.members) {
      m.anim.mixer.stopAllAction();
      this.parent?.remove(m.anim.root);
      if (m.roastMesh) this.parent?.remove(m.roastMesh);
    }
    this.members.length = 0;
  }
}

// ============================================================================
// HABITAT 3 (ISLAND 3): GOOSE, DUCK, DEEP POND, NEST & DUCKLINGS (`max = 5`)
// ============================================================================
interface WaterfowlMember {
  species: 'goose' | 'duck' | 'duckling';
  stage: GrowthStage;
  ageSec: number;
  anim: PocketMixerHandle;
  roastMesh: THREE.Object3D | null;
  localPos: THREE.Vector3;
  targetLocal: THREE.Vector3;
  yaw: number;
  inPond: boolean;
  routineTimer: number;
  rippleCd: number;
  quackCd: number;
  heat: SharedHeatState;
}

export class WaterfowlHabitatController {
  public readonly maxPopulation = ISLAND_MAX_POPULATION;
  private parent: THREE.Object3D | null;
  private pondCenter = new THREE.Vector3(POND_ISLAND4_LOCAL.x, POND_ISLAND4_LOCAL.y, POND_ISLAND4_LOCAL.z);
  private pondRadius = POND_ISLAND4_LOCAL.radius;
  private nestPos = new THREE.Vector3(NEST_ISLAND4_LOCAL.x, NEST_ISLAND4_LOCAL.y, NEST_ISLAND4_LOCAL.z);
  private eggAnim: PocketMixerHandle | null = null;
  private eggPhase: 'dormant' | 'wobble' | 'cracking' = 'dormant';
  private eggTimer = 0;
  private hatchEligible = false;
  private members: WaterfowlMember[] = [];
  private _wPos = new THREE.Vector3();

  constructor(island4Group: THREE.Object3D | null) {
    this.parent = island4Group;
    this.hydrateAssets();
  }

  public hydrateAssets(): void {
    if (!this.parent) return;
    if (!this.eggAnim) {
      this.eggAnim = createPocketAnimatedInstance(URL_EGG, 'Egg_Idle');
      if (this.eggAnim) {
        this.eggAnim.root.position.copy(this.nestPos);
        this.eggAnim.root.scale.setScalar(1.22);
        this.parent.add(this.eggAnim.root);
      }
    }
    if (this.members.length === 0) {
      // Strict initial colony: EXACTLY 1 adult goose in the Island 4 pond + 1 visible dormant unhatched egg!
      this.spawnAdult('goose', this.pondCenter.x - 0.12, this.pondCenter.z - 0.08, true);
    }
    for (const m of this.members) {
      if (m.species !== 'duckling' && !m.roastMesh) {
        const rMesh = clonePocketScene(URL_ROAST);
        if (rMesh) {
          rMesh.visible = false;
          this.parent.add(rMesh);
          m.roastMesh = rMesh;
        }
      }
    }
  }

  public getPopulationCount(): number {
    return this.members.length;
  }

  public isHatchEligible(): boolean {
    return this.hatchEligible;
  }

  public getEggPhase(): string {
    return this.eggPhase;
  }

  private spawnAdult(kind: 'goose' | 'duck', lx: number, lz: number, inPond: boolean): boolean {
    if (!this.parent || this.members.length >= this.maxPopulation) return false;
    const url = kind === 'goose' ? URL_GOOSE : URL_DUCK;
    const pref = kind === 'goose' ? 'Goose' : 'Duck';
    const anim = createPocketAnimatedInstance(url, `${pref}_Swim`);
    if (!anim) return false;
    anim.root.position.set(lx, inPond ? -0.02 : 0.01, lz);
    this.parent.add(anim.root);
    const roastMesh = clonePocketScene(URL_ROAST);
    if (roastMesh) {
      roastMesh.scale.setScalar(0.0001);
      roastMesh.visible = true; // pre-bound to GPU graph to avoid mid-flight shader stall; hidden via epsilon scale
      this.parent.add(roastMesh);
    }
    this.members.push({
      species: kind,
      stage: 'adult',
      ageSec: 100,
      anim,
      roastMesh,
      localPos: anim.root.position.clone(),
      targetLocal: anim.root.position.clone(),
      yaw: Math.random() * Math.PI * 2,
      inPond,
      routineTimer: 2.2 + Math.random() * 2.5,
      rippleCd: 0.3,
      quackCd: 2.0 + Math.random() * 4.0,
      heat: {
        heatExposure: 0,
        warningEmitted: false,
        roasted: false,
        roastTimer: 0,
        claimedByKraken: false,
        collected: false,
        steamAccum: 0,
        roastPos: new THREE.Vector3(),
        roastVel: new THREE.Vector3(),
      },
    });
    return true;
  }

  private spawnDuckling(lx: number, lz: number): boolean {
    if (!this.parent || this.members.length >= this.maxPopulation) return false;
    const anim = createPocketAnimatedInstance(URL_DUCK, 'Duck_Idle');
    if (!anim) return false;
    anim.root.position.set(lx, 0.01, lz);
    anim.root.scale.setScalar(0.56);
    this.parent.add(anim.root);
    this.members.push({
      species: 'duckling',
      stage: 'hatchling',
      ageSec: 0,
      anim,
      roastMesh: null,
      localPos: anim.root.position.clone(),
      targetLocal: anim.root.position.clone(),
      yaw: Math.random() * Math.PI * 2,
      inPond: false,
      routineTimer: 1.4,
      rippleCd: 0.4,
      quackCd: 2.5,
      heat: {
        heatExposure: 0,
        warningEmitted: false,
        roasted: false,
        roastTimer: 0,
        claimedByKraken: false,
        collected: false,
        steamAccum: 0,
        roastPos: new THREE.Vector3(),
        roastVel: new THREE.Vector3(),
      },
    });
    return true;
  }

  public getReadyRotisserieEvents(): RotisserieReadyEvent[] {
    const out: RotisserieReadyEvent[] = [];
    for (const m of this.members) {
      if (m.heat.roasted && !m.heat.claimedByKraken && !m.heat.collected && m.heat.roastTimer >= 0.35) {
        out.push({
          getWorldPos: (v) => (m.roastMesh ? m.roastMesh.getWorldPosition(v) : v.copy(m.heat.roastPos)),
          claim: () => {
            m.heat.claimedByKraken = true;
          },
          setCarriedWorldPos: (wp) => {
            if (!m.roastMesh || !this.parent) return;
            const local = wp.clone();
            this.parent.worldToLocal(local);
            m.roastMesh.position.copy(local);
            m.roastMesh.visible = true;
          },
          completeCollection: () => {
            m.heat.claimedByKraken = false;
            m.heat.collected = true;
            if (m.roastMesh) m.roastMesh.visible = false;
            const idx = this.members.indexOf(m);
            if (idx !== -1) {
              m.anim.mixer.stopAllAction();
              this.parent?.remove(m.anim.root);
              if (m.roastMesh) this.parent?.remove(m.roastMesh);
              this.members.splice(idx, 1);
            }
            if (this.members.length < this.maxPopulation && this.eggPhase === 'dormant') {
              this.hatchEligible = true;
              this.eggPhase = 'wobble';
              this.eggTimer = 2.0;
              if (this.eggAnim) setPocketMixerClip(this.eggAnim, 'Egg_Wobble', 0.12);
            }
          },
          isWaitingForKraken: () => m.heat.roasted && !m.heat.claimedByKraken && !m.heat.collected,
        });
      }
    }
    return out;
  }

  public update(env: WildlifeUpdateContext): void {
    if (env.paused) return;

    // 1. Event-Driven Pond Nest Egg: dormant until Kraken collects cooked adult!
    if (this.eggAnim) {
      this.eggAnim.mixer.update(env.dt);
      if (this.hatchEligible && this.members.length < this.maxPopulation) {
        this.eggTimer -= env.dt;
        if (this.eggPhase === 'wobble' && this.eggTimer <= 0) {
          this.eggPhase = 'cracking';
          this.eggTimer = 1.2;
          setPocketMixerClip(this.eggAnim, 'Egg_CrackOpen', 0.10, true);
        } else if (this.eggPhase === 'cracking' && this.eggTimer <= 0) {
          const hatchCount = Math.min(2, this.maxPopulation - this.members.length);
          for (let h = 0; h < hatchCount; h++) {
            this.spawnDuckling(this.nestPos.x + (h - 0.5) * 0.28, this.nestPos.z - 0.18);
          }
          this.hatchEligible = false;
          this.eggPhase = 'dormant';
          this.eggTimer = 0;
          setPocketMixerClip(this.eggAnim, 'Egg_Idle', 0.2);
          this.eggAnim.root.getWorldPosition(this._wPos);
          env.onDuckQuack?.(this._wPos);
        }
      } else {
        setPocketMixerClip(this.eggAnim, 'Egg_Idle', 0.2);
      }
    }

    const adults = this.members.filter((m) => m.species !== 'duckling' && !m.heat.roasted);

    for (let i = 0; i < this.members.length; i++) {
      const m = this.members[i]!;
      m.anim.mixer.update(env.dt);
      m.anim.root.getWorldPosition(this._wPos);

      if (m.species !== 'duckling') {
        if (stepHeatField(m.heat, this._wPos, this.parent, m.roastMesh, m.anim.root, env)) {
          continue;
        }
      } else {
        m.ageSec += env.dt;
        if (m.ageSec > 40) {
          m.species = 'duck';
          m.stage = 'adult';
          m.anim.root.scale.setScalar(1.0);
          const rMesh = clonePocketScene(URL_ROAST);
          if (rMesh && this.parent) {
            rMesh.visible = false;
            this.parent.add(rMesh);
            m.roastMesh = rMesh;
          }
        } else {
          const sc = THREE.MathUtils.clamp(0.56 + (m.ageSec / 40) * 0.44, 0.56, 1.0);
          m.anim.root.scale.setScalar(sc);
          m.stage = m.ageSec < 12 ? 'hatchling' : m.ageSec < 25 ? 'small_chick' : 'juvenile';
        }
      }

      const pref = m.species === 'goose' ? 'Goose' : 'Duck';
      m.routineTimer -= env.dt;
      m.quackCd -= env.dt;
      m.rippleCd -= env.dt;

      const toT = m.targetLocal.clone().sub(m.localPos);
      const dist = Math.hypot(toT.x, toT.z);
      const distPond = Math.hypot(m.localPos.x - this.pondCenter.x, m.localPos.z - this.pondCenter.z);
      m.inPond = distPond <= this.pondRadius;

      // Water surface / bank surface Y alignment cleanly keeps them floating in pond or standing on grass!
      const tgtY = m.inPond ? -0.025 + Math.sin(performance.now() * 0.003 + i) * 0.008 : 0.015;
      m.localPos.y += (tgtY - m.localPos.y) * Math.min(1, env.dt * 10);

      if (dist > 0.06) {
        const spd = m.inPond ? 0.56 : 0.48;
        m.localPos.x += (toT.x / dist) * Math.min(dist, spd * env.dt);
        m.localPos.z += (toT.z / dist) * Math.min(dist, spd * env.dt);
        m.yaw = Math.atan2(toT.x, toT.z);
        setPocketMixerClip(m.anim, `${pref}_${m.inPond ? 'Swim' : 'Walk'}`, 0.18);
        if (m.inPond && m.rippleCd <= 0) {
          m.rippleCd = 0.72;
          env.onOceanSplash?.(this._wPos.x, this._wPos.z, 0.22); // subtle tiny wake indicator!
        }
      } else if (m.routineTimer <= 0) {
        if (m.quackCd <= 0) {
          m.quackCd = 5.5 + Math.random() * 6.0;
          env.onDuckQuack?.(this._wPos);
        }
        const roll = Math.random();
        if (roll < 0.28) {
          setPocketMixerClip(m.anim, `${pref}_Dip`, 0.16, true);
          m.routineTimer = 1.6;
        } else if (roll < 0.50) {
          setPocketMixerClip(m.anim, `${pref}_Preen`, 0.18, true);
          m.routineTimer = 1.8;
        } else if (m.species === 'duckling' && adults.length > 0 && roll < 0.80) {
          // Follow adult with individual lateral offset so ducklings explore naturally
          const leader = adults[i % adults.length]!;
          const ang = (i * 1.9) + Math.random() * 1.2;
          const offR = 0.34 + (i % 2) * 0.16;
          m.targetLocal.set(leader.localPos.x + Math.cos(ang) * offR, m.localPos.y, leader.localPos.z + Math.sin(ang) * offR);
          m.routineTimer = 2.6 + Math.random() * 1.6;
        } else if (roll < 0.80) {
          // Swim around pond
          const a = Math.random() * Math.PI * 2;
          const r = 0.15 + Math.random() * (this.pondRadius * 0.72);
          m.targetLocal.set(this.pondCenter.x + Math.cos(a) * r, -0.025, this.pondCenter.z + Math.sin(a) * r);
          m.routineTimer = 2.5 + Math.random() * 2.0;
        } else {
          // Step cleanly out onto natural shoreline beside pond & wander
          const a = (Math.random() - 0.5) * Math.PI + 0.5;
          const rawX = this.pondCenter.x + Math.cos(a) * (this.pondRadius + 0.34);
          const rawZ = this.pondCenter.z + Math.sin(a) * (this.pondRadius + 0.30);
          const safe = resolveObstacleSafeLocalXZ('island_04_education', rawX, rawZ, 0.76);
          m.targetLocal.set(safe.x, 0.015, safe.z);
          m.routineTimer = 2.8 + Math.random() * 2.2;
        }
      }

      m.anim.root.position.copy(m.localPos);
      m.anim.root.rotation.y = m.yaw;
    }
  }

  public dispose(): void {
    this.eggAnim?.mixer.stopAllAction();
    if (this.eggAnim) this.parent?.remove(this.eggAnim.root);
    for (const m of this.members) {
      m.anim.mixer.stopAllAction();
      this.parent?.remove(m.anim.root);
      if (m.roastMesh) this.parent?.remove(m.roastMesh);
    }
    this.members.length = 0;
  }
}

// ============================================================================
// CENTRAL POPULATION & LOD ORCHESTRATOR
// ============================================================================
export class WildlifePopulationManager {
  public readonly robins: RobinHabitatController;
  public readonly chickens: ChickenHabitatController;
  public readonly waterfowl: WaterfowlHabitatController;

  constructor(
    island1: THREE.Object3D | null,
    island2: THREE.Object3D | null,
    island4: THREE.Object3D | null
  ) {
    this.robins = new RobinHabitatController(island1, 1);
    this.chickens = new ChickenHabitatController(island2);
    this.waterfowl = new WaterfowlHabitatController(island4);
  }

  public hydrateAssets(): void {
    this.robins.hydrateAssets();
    this.chickens.hydrateAssets();
    this.waterfowl.hydrateAssets();
  }

  public getReadyRotisserieEvent(): RotisserieReadyEvent | null {
    return (
      this.robins.getReadyRotisserieEvents()[0] ??
      this.chickens.getReadyRotisserieEvents()[0] ??
      this.waterfowl.getReadyRotisserieEvents()[0] ??
      null
    );
  }

  public update(env: WildlifeUpdateContext): void {
    this.robins.update(env);
    this.chickens.update(env);
    this.waterfowl.update(env);
  }

  public dispose(): void {
    this.robins.dispose();
    this.chickens.dispose();
    this.waterfowl.dispose();
  }
}
