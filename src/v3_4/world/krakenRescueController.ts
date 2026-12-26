import * as THREE from 'three';
import {
  clonePocketScene,
  createPocketAnimatedInstance,
  setPocketMixerClip,
  type PocketMixerHandle,
} from './pocketAssetLoader.ts';
import {
  OCEAN_Y,
  POCKET_ISLANDS,
  POCKET_SPAWN,
  type IslandDef,
} from './pocketWorldData.ts';
import type { IslandPhysicsState } from './rapierPhysics.ts';

export type KrakenRescueState =
  | 'IDLE'
  | 'EMERGE'
  | 'APPROACH'
  | 'GRAB'
  | 'LIFT'
  | 'TRANSPORT'
  | 'RELEASE'
  | 'RETREAT';

export type KrakenMissionKind = 'NONE' | 'RESCUE_PLAYER' | 'RETRIEVE_CHICKEN' | 'AMBIENT_FISH';

export interface KrakenRescueOutput {
  active: boolean;
  mission: KrakenMissionKind;
  state: KrakenRescueState;
  carryingPlayer: boolean;
  carryingChicken: boolean;
  gripWorldPos: THREE.Vector3;
  justGrabbed: boolean;
  justReleased: boolean;
  justCollectedChicken: boolean;
  dropTarget: THREE.Vector3;
  activeClip: string;
  shadowX: number;
  shadowZ: number;
  shadowOpacity: number;
}

export type SplashEffectKind = 'player_entry' | 'kraken_emerge' | 'kraken_retract' | 'pond_wake' | 'waterfall';

export interface KrakenUpdateHooks {
  islands?: readonly IslandPhysicsState[];
  onSplash?: (x: number, z: number, scale: number, kind?: SplashEffectKind) => void;
  onWaterBubble?: (x: number, y: number, z: number) => void;
  onEmergeSound?: () => void;
  onReleaseSound?: () => void;
  onRetractSound?: () => void;
}

const KRAKEN_GLB = '/models/v3_4/animals/kraken_tentacle.glb';

const PLAYER_DURATIONS: Record<Exclude<KrakenRescueState, 'IDLE'>, number> = {
  EMERGE: 0.42,
  APPROACH: 0.38,
  GRAB: 0.38,
  LIFT: 0.88,
  TRANSPORT: 1.25,
  RELEASE: 0.72,
  RETREAT: 0.75,
};

const CHICKEN_DURATIONS: Record<Exclude<KrakenRescueState, 'IDLE'>, number> = {
  EMERGE: 0.44,
  APPROACH: 0.48,
  GRAB: 0.42, // plays dedicated small-grip Tentacle_ChickenGrab
  LIFT: 0.56,
  TRANSPORT: 0.42,
  RELEASE: 0.14,
  RETREAT: 0.68,
};

function cubicEaseInOut(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

function easeOutBack(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
}

/**
 * Finds an open-water base position outside ALL 6 floating island silhouettes
 * so an emerging tentacle arches gracefully over the water/edge and NEVER stabs through an island.
 */
export function findOpenOceanAnchor(
  nearPos: { x: number; z: number },
  islandsState?: readonly IslandPhysicsState[],
  islandDefs: readonly IslandDef[] = POCKET_ISLANDS
): { x: number; z: number } {
  const checkOverlap = (wx: number, wz: number): boolean => {
    for (const def of islandDefs) {
      const dyn = islandsState?.find((i) => i.def.id === def.id);
      const cx = dyn ? dyn.pos.x : def.cx;
      const cz = dyn ? dyn.pos.z : def.cz;
      const nx = (wx - cx) / (def.rx * 1.16 + 0.65);
      const nz = (wz - cz) / (def.rz * 1.16 + 0.65);
      if (nx * nx + nz * nz < 1.0) return true;
    }
    return false;
  };

  if (!checkOverlap(nearPos.x, nearPos.z)) {
    return { x: nearPos.x, z: nearPos.z };
  }

  let best: { x: number; z: number; d: number } | null = null;
  const radii = [2.2, 3.6, 4.8, 6.0];
  for (const r of radii) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const tx = nearPos.x + Math.cos(a) * r;
      const tz = nearPos.z + Math.sin(a) * r;
      if (!checkOverlap(tx, tz)) {
        const d = Math.hypot(tx - nearPos.x, tz - nearPos.z);
        if (!best || d < best.d) best = { x: tx, z: tz, d };
      }
    }
    if (best) return { x: best.x, z: best.z };
  }
  return { x: nearPos.x + 5.0, z: nearPos.z + 5.0 };
}

/**
 * Returns the ONE perfected Kraken rescue landing spot: Island 1's clean open grass area
 * right beside the wooden bench (`POCKET_SPAWN`), safely clear of props and `Plate_profile`.
 */
export function findSafestRescueTarget(
  _splashPos: { x: number; y: number; z: number },
  islandsState?: readonly IslandPhysicsState[],
  islandDefs: readonly IslandDef[] = POCKET_ISLANDS
): { islandId: string; x: number; y: number; z: number } {
  const def1 = islandDefs.find((i) => i.id === 'island_01_profile') ?? islandDefs[0]!;
  const dyn1 = islandsState?.find((i) => i.def.id === def1.id);
  const localDx = POCKET_SPAWN.x - def1.cx;
  const localDz = POCKET_SPAWN.z - def1.cz;
  const cx = dyn1 ? dyn1.pos.x : def1.cx;
  const cy = dyn1 ? dyn1.pos.y : def1.y;
  const cz = dyn1 ? dyn1.pos.z : def1.cz;
  return {
    islandId: def1.id,
    x: cx + localDx,
    y: cy,
    z: cz + localDz,
  };
}

/**
 * Unified Kraken Tentacle Controller:
 * Drives the rigged 10-bone Blender tentacle GLB (`Tentacle_Idle`, `Tentacle_Emerge`,
 * `Tentacle_Approach`, `Tentacle_Grab`, `Tentacle_ChickenGrab`, `Tentacle_Lift`,
 * `Tentacle_Transport`, `Tentacle_Release`, `Tentacle_Retract`) via Three.js `AnimationMixer`
 * for BOTH player ocean rescue AND rotisserie chicken thank-you retrieval!
 */
export class KrakenRescueController {
  private scene: THREE.Scene | null;
  private heroAnim: PocketMixerHandle | null = null;
  private heroGripAnchor: THREE.Object3D | null = null;
  private subAnims: PocketMixerHandle[] = [];
  private ambientFishMesh: THREE.Object3D | null = null;

  private state: KrakenRescueState = 'IDLE';
  private mission: KrakenMissionKind = 'NONE';
  private activeClip = 'Tentacle_Idle';
  private stateTime = 0;
  private totalMissionTime = 0;
  private cooldownTimer = 0;
  private ambientCooldown = 19.0;
  private retreatStartY = OCEAN_Y - 9.0;

  private oceanAnchor = new THREE.Vector3();
  private targetOrigin = new THREE.Vector3();
  private dropTarget = new THREE.Vector3(POCKET_SPAWN.x, POCKET_SPAWN.y, POCKET_SPAWN.z);
  private targetIslandId = 'island_01_profile';
  private gripWorldPos = new THREE.Vector3();

  private emSplashFired = false;
  private relSplashFired = false;
  private retSoundFired = false;
  private bubbleAccum = 0;
  private dragSplashAccum = 0;
  private grabFiredThisStep = false;
  private releaseFiredThisStep = false;
  private chickenCollectedThisStep = false;
  private nightGlowUniform = { value: 0.16 };
  private clonedMaterials: THREE.Material[] = [];

  private _anchorWorldTmp = new THREE.Vector3();

  private applyKrakenVeinShader(root: THREE.Object3D): void {
    const glowRef = this.nightGlowUniform;
    root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh || !m.material) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const nextMats = mats.map((mat) => {
        if (!(mat instanceof THREE.MeshStandardMaterial)) return mat;
        const cloned = mat.clone();
        this.clonedMaterials.push(cloned);
        cloned.onBeforeCompile = (shader) => {
          shader.uniforms.uKrakenVein = glowRef;
          shader.vertexShader = shader.vertexShader
            .replace(
              '#include <common>',
              '#include <common>\nvarying vec3 vKrakenLocal;\nvarying vec3 vKrakenNrm;'
            )
            .replace(
              '#include <begin_vertex>',
              '#include <begin_vertex>\nvKrakenLocal = position;\nvKrakenNrm = normalize(normal);'
            );
          shader.fragmentShader = shader.fragmentShader
            .replace(
              '#include <common>',
              '#include <common>\nuniform float uKrakenVein;\nvarying vec3 vKrakenLocal;\nvarying vec3 vKrakenNrm;'
            )
            .replace(
              '#include <emissivemap_fragment>',
              `#include <emissivemap_fragment>
              float dorsalLine = smoothstep(0.45, 0.94, vKrakenNrm.z) * smoothstep(0.24, 0.04, abs(vKrakenNrm.x));
              float waveStripe = 0.55 + 0.45 * sin(vKrakenLocal.y * 2.2);
              totalEmissiveRadiance += vec3(0.03, 0.72, 0.45) * dorsalLine * waveStripe * uKrakenVein;`
            );
        };
        cloned.needsUpdate = true;
        return cloned;
      });
      m.material = Array.isArray(m.material) ? nextMats : nextMats[0]!;
    });
  }

  public setNightMode(isNight: boolean): void {
    this.nightGlowUniform.value = isNight ? 2.15 : 0.16;
  }

  public setNightMix(mix: number): void {
    const m = Math.max(0, Math.min(1, mix));
    this.nightGlowUniform.value = 0.16 + m * (2.15 - 0.16);
  }

  constructor(scene: THREE.Scene | null) {
    this.scene = scene;
    if (scene) {
      this.heroAnim = createPocketAnimatedInstance(KRAKEN_GLB, 'Tentacle_Idle');
      if (this.heroAnim) {
        this.heroAnim.root.visible = false;
        this.heroAnim.root.scale.setScalar(1.0);
        this.applyKrakenVeinShader(this.heroAnim.root);
        scene.add(this.heroAnim.root);
        this.heroGripAnchor =
          this.heroAnim.root.getObjectByName('Grip_Anchor') ??
          this.heroAnim.root.getObjectByName('Tentacle_7') ??
          null;
        const fish = clonePocketScene('/models/v3_4/underwater/fish_clown.glb');
        if (fish) {
          fish.scale.setScalar(0.85);
          fish.visible = false;
          scene.add(fish);
          this.ambientFishMesh = fish;
        }
      }
      for (let i = 0; i < 2; i++) {
        const subAnim = createPocketAnimatedInstance(KRAKEN_GLB, 'Tentacle_Idle');
        if (subAnim) {
          subAnim.root.visible = false;
          subAnim.root.scale.setScalar(i === 0 ? 1.05 : 0.96);
          this.applyKrakenVeinShader(subAnim.root);
          scene.add(subAnim.root);
          this.subAnims.push(subAnim);
        }
      }
    }
  }

  public isActive(): boolean {
    return this.state !== 'IDLE';
  }

  public getMission(): KrakenMissionKind {
    return this.mission;
  }

  public isCarryingPlayer(): boolean {
    return (
      this.mission === 'RESCUE_PLAYER' &&
      !this.relSplashFired &&
      (this.state === 'GRAB' ||
        this.state === 'LIFT' ||
        this.state === 'TRANSPORT' ||
        this.state === 'RELEASE')
    );
  }

  public isCarryingChicken(): boolean {
    return (
      this.mission === 'RETRIEVE_CHICKEN' &&
      (this.state === 'GRAB' ||
        this.state === 'LIFT' ||
        this.state === 'TRANSPORT' ||
        this.state === 'RELEASE' ||
        this.state === 'RETREAT')
    );
  }

  public getState(): KrakenRescueState {
    return this.state;
  }

  public getActiveClipName(): string {
    return this.activeClip;
  }

  public canTrigger(): boolean {
    return (this.state === 'IDLE' || this.mission === 'AMBIENT_FISH') && this.cooldownTimer <= 0;
  }

  private cancelAmbient(): void {
    if (this.mission !== 'AMBIENT_FISH') return;
    if (this.ambientFishMesh) this.ambientFishMesh.visible = false;
    if (this.heroAnim) this.heroAnim.root.visible = false;
    for (const sa of this.subAnims) sa.root.visible = false;
    this.state = 'IDLE';
    this.mission = 'NONE';
  }

  private playHeroClip(clipName: string, fadeSec = 0.14, loopOnce = false): void {
    this.activeClip = clipName;
    if (this.heroAnim) {
      setPocketMixerClip(this.heroAnim, clipName, fadeSec, loopOnce);
    }
  }

  private spawnAtOpenWater(
    targetX: number,
    targetZ: number,
    lookAtX: number,
    lookAtZ: number,
    scaleVal: number,
    islandsState?: readonly IslandPhysicsState[]
  ): void {
    const open = findOpenOceanAnchor({ x: targetX, z: targetZ }, islandsState);
    this.oceanAnchor.set(open.x, OCEAN_Y - 17.5, open.z);
    if (this.heroAnim) {
      this.heroAnim.root.visible = true;
      this.heroAnim.root.scale.setScalar(scaleVal);
      // Keep tentacle base buried >= 4m deep below visible OCEAN_Y seafloor at all times!
      this.heroAnim.root.position.set(this.oceanAnchor.x, OCEAN_Y - 17.5, this.oceanAnchor.z);
      this.heroAnim.root.rotation.set(
        0,
        Math.atan2(lookAtX - this.oceanAnchor.x, lookAtZ - this.oceanAnchor.z),
        0
      );
    }
    this.subAnims.forEach((sa, idx) => {
      const ang = idx === 0 ? 1.85 : -2.1;
      const dist = idx === 0 ? 2.15 : 2.65;
      const sx = open.x + Math.cos(ang) * dist;
      const sz = open.z + Math.sin(ang) * dist;
      const openSub = findOpenOceanAnchor({ x: sx, z: sz }, islandsState);
      sa.root.visible = true;
      sa.root.position.set(openSub.x, OCEAN_Y - 15.8, openSub.z);
      sa.root.rotation.y = ang + Math.PI * 0.5;
      setPocketMixerClip(sa, 'Tentacle_Idle', 0.2);
    });
  }

  public beginRescue(
    playerPos: { x: number; y: number; z: number },
    islandsState?: readonly IslandPhysicsState[]
  ): boolean {
    this.cancelAmbient();
    if (this.state !== 'IDLE' || this.cooldownTimer > 0) return false;

    const target = findSafestRescueTarget(playerPos, islandsState);
    this.mission = 'RESCUE_PLAYER';
    this.targetIslandId = target.islandId;
    this.dropTarget.set(target.x, target.y, target.z);
    // Target actual submerged player position (after sinking delay!)
    this.targetOrigin.set(playerPos.x, Math.min(OCEAN_Y - 0.12, playerPos.y), playerPos.z);
    this.gripWorldPos.copy(this.targetOrigin);

    this.state = 'EMERGE';
    this.stateTime = 0;
    this.totalMissionTime = 0;
    this.emSplashFired = false;
    this.relSplashFired = false;
    this.retSoundFired = false;
    this.grabFiredThisStep = false;
    this.releaseFiredThisStep = false;
    this.chickenCollectedThisStep = false;

    // Tall 1.58x tentacle (~19.8m) reaches easily above Island 6 (+7.4m) while base remains buried deep beneath seafloor!
    this.spawnAtOpenWater(playerPos.x, playerPos.z, target.x, target.z, 1.58, islandsState);
    this.playHeroClip('Tentacle_Emerge', 0.08, true);
    return true;
  }

  /**
   * Triggers the humorous "thank-you" chicken collection ritual using a smaller nimble grip animation (`Tentacle_ChickenGrab`),
   * NEVER firing while already active or on ordinary live birds.
   */
  public beginChickenRetrieval(
    chickenWorldPos: { x: number; y: number; z: number },
    islandsState?: readonly IslandPhysicsState[]
  ): boolean {
    this.cancelAmbient();
    if (this.state !== 'IDLE' || this.cooldownTimer > 0) return false;

    this.mission = 'RETRIEVE_CHICKEN';
    this.targetIslandId = '';
    this.targetOrigin.set(chickenWorldPos.x, chickenWorldPos.y, chickenWorldPos.z);
    this.dropTarget.set(chickenWorldPos.x, OCEAN_Y - 1.6, chickenWorldPos.z);
    this.gripWorldPos.copy(this.targetOrigin);

    this.state = 'EMERGE';
    this.stateTime = 0;
    this.totalMissionTime = 0;
    this.emSplashFired = false;
    this.relSplashFired = false;
    this.retSoundFired = false;
    this.grabFiredThisStep = false;
    this.releaseFiredThisStep = false;
    this.chickenCollectedThisStep = false;

    // Emerge from nearest open water beside the island so tentacle reaches gracefully over the grass edge
    this.spawnAtOpenWater(
      chickenWorldPos.x,
      chickenWorldPos.z,
      chickenWorldPos.x,
      chickenWorldPos.z,
      Math.max(0.85, Math.min(1.22, (chickenWorldPos.y - OCEAN_Y + 6.4) / 11.4)),
      islandsState
    );
    this.playHeroClip('Tentacle_Emerge', 0.08, true);
    return true;
  }

  private advanceState(next: KrakenRescueState): void {
    this.state = next;
    this.stateTime = 0;

    if (next === 'APPROACH') {
      this.playHeroClip('Tentacle_Approach', 0.16, true);
    } else if (next === 'GRAB') {
      this.playHeroClip(
        this.mission === 'RETRIEVE_CHICKEN' ? 'Tentacle_ChickenGrab' : 'Tentacle_Grab',
        0.14,
        true
      );
    } else if (next === 'LIFT') {
      this.playHeroClip('Tentacle_Lift', 0.16);
    } else if (next === 'TRANSPORT') {
      this.playHeroClip('Tentacle_Transport', 0.18);
    } else if (next === 'RELEASE') {
      this.playHeroClip('Tentacle_Release', 0.14, true);
    } else if (next === 'RETREAT') {
      this.retreatStartY = Math.min(OCEAN_Y - 7.2, this.heroAnim?.root.position.y ?? (OCEAN_Y - 8.5));
      this.playHeroClip('Tentacle_Retract', 0.16, true);
    }
  }

  private heroTargetWaistOffset = 0.96;

  /**
   * Aligns `heroAnim.root` directly so `Grip_Anchor` sits AT `desiredGripPos` with zero Force-levitation gap!
   * In `RELEASE`, reads the ACTUAL live world position of `Grip_Anchor` back so player waist stays physically locked to the tentacle coil!
   */
  private alignTentacleRootToGrip(desiredGripPos: THREE.Vector3, anchorMix = 0.94, baseRootY = OCEAN_Y - 4.8): void {
    if (!this.heroAnim) return;
    this.heroAnim.root.updateMatrixWorld(true);
    if (this.heroGripAnchor) {
      this.heroGripAnchor.getWorldPosition(this._anchorWorldTmp);
      const offsetX = desiredGripPos.x - this._anchorWorldTmp.x;
      const offsetZ = desiredGripPos.z - this._anchorWorldTmp.z;
      const currentX = this.heroAnim.root.position.x;
      const currentZ = this.heroAnim.root.position.z;
      const tgtX = currentX + offsetX * anchorMix;
      const tgtZ = currentZ + offsetZ * anchorMix;
      this.heroAnim.root.position.x = THREE.MathUtils.lerp(tgtX, this.oceanAnchor.x, 0.14);
      this.heroAnim.root.position.z = THREE.MathUtils.lerp(tgtZ, this.oceanAnchor.z, 0.14);
      const desiredRootY = this.heroAnim.root.position.y + (desiredGripPos.y - this._anchorWorldTmp.y);
      const blendedY = THREE.MathUtils.lerp(baseRootY, desiredRootY, anchorMix);
      // HARD CLAMP: bottom stump MUST remain >= 1.8m beneath deepest seafloor trough (never floats in mid-water!)
      this.heroAnim.root.position.y = Math.min(OCEAN_Y - 7.2, Math.max(OCEAN_Y - 19.5, blendedY));
      this.heroAnim.root.updateMatrixWorld(true);
    }
  }

  public update(dt: number, hooks: KrakenUpdateHooks = {}): KrakenRescueOutput {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    this.grabFiredThisStep = false;
    this.releaseFiredThisStep = false;
    this.chickenCollectedThisStep = false;

    if (this.cooldownTimer > 0) {
      this.cooldownTimer = Math.max(0, this.cooldownTimer - safeDt);
    }

    if (hooks.islands && this.state !== 'IDLE' && this.mission === 'RESCUE_PLAYER') {
      const dynIsl = hooks.islands.find((i) => i.def.id === this.targetIslandId);
      if (dynIsl) {
        // Sample exact tilted grass surface height at dropTarget XZ + safety clearance so MC never spawns inside Island 6
        const q = dynIsl.quat;
        const upX = 2 * (q.x * q.y - q.w * q.z);
        const upY = 1 - 2 * (q.x * q.x + q.z * q.z);
        const upZ = 2 * (q.y * q.z + q.w * q.x);
        const dx = this.dropTarget.x - dynIsl.pos.x;
        const dz = this.dropTarget.z - dynIsl.pos.z;
        const planeY = dynIsl.pos.y - (upX * dx + upZ * dz) / Math.max(0.55, upY);
        this.dropTarget.y = Math.max(dynIsl.def.y + 0.14, planeY + 0.14);
      }
    }

    if (this.state === 'IDLE') {
      this.ambientCooldown -= safeDt;
      if (this.ambientCooldown <= 0 && this.cooldownTimer <= 0) {
        this.ambientCooldown = 24.0 + Math.random() * 14.0;
        const spot = findOpenOceanAnchor(
          { x: (Math.random() - 0.5) * 14.0, z: (Math.random() - 0.5) * 10.0 },
          hooks.islands
        );
        this.mission = 'AMBIENT_FISH';
        this.oceanAnchor.set(spot.x, OCEAN_Y - 12.2, spot.z);
        this.targetOrigin.set(spot.x, OCEAN_Y - 0.1, spot.z);
        this.state = 'EMERGE';
        this.stateTime = 0;
        this.totalMissionTime = 0;
        this.emSplashFired = false;
        this.retSoundFired = false;
        if (this.heroAnim) {
          this.heroAnim.root.visible = true;
          this.heroAnim.root.scale.setScalar(1.06);
          this.heroAnim.root.position.set(spot.x, OCEAN_Y - 17.5, spot.z);
          this.heroAnim.root.rotation.set(0, Math.random() * Math.PI * 2, 0);
        }
        if (this.ambientFishMesh) {
          this.ambientFishMesh.visible = true;
          this.ambientFishMesh.position.set(spot.x, OCEAN_Y + 0.15, spot.z);
        }
        this.playHeroClip('Tentacle_AmbientFishCatch', 0.12, true);
      }
      return {
        active: false,
        mission: 'NONE',
        state: 'IDLE',
        carryingPlayer: false,
        carryingChicken: false,
        gripWorldPos: this.gripWorldPos,
        justGrabbed: false,
        justReleased: false,
        justCollectedChicken: false,
        dropTarget: this.dropTarget,
        activeClip: 'Tentacle_Idle',
        shadowX: 0,
        shadowZ: 0,
        shadowOpacity: 0,
      };
    }

    this.heroAnim?.mixer.update(safeDt);
    for (const sa of this.subAnims) sa.mixer.update(safeDt);

    this.stateTime += safeDt;
    this.totalMissionTime += safeDt;

    if (this.mission === 'AMBIENT_FISH') {
      if (!this.emSplashFired) {
        this.emSplashFired = true;
        hooks.onSplash?.(this.oceanAnchor.x, this.oceanAnchor.z, 0.72, 'kraken_emerge');
      }
      const prog = Math.min(1, this.totalMissionTime / 3.4);
      if (this.heroAnim) {
        const riseArc = Math.sin(prog * Math.PI);
        this.heroAnim.root.position.y = THREE.MathUtils.lerp(OCEAN_Y - 17.5, OCEAN_Y - 7.8, riseArc);
      }
      if (this.heroAnim && this.heroGripAnchor && this.ambientFishMesh) {
        this.heroGripAnchor.getWorldPosition(this._anchorWorldTmp);
        this.ambientFishMesh.position.set(
          this._anchorWorldTmp.x,
          Math.max(OCEAN_Y - 1.2, this._anchorWorldTmp.y + 0.35),
          this._anchorWorldTmp.z
        );
        this.ambientFishMesh.rotation.y += safeDt * 4.5;
      }
      if (prog >= 0.75 && !this.retSoundFired) {
        this.retSoundFired = true;
        hooks.onSplash?.(this.oceanAnchor.x, this.oceanAnchor.z, 0.65, 'kraken_retract');
      }
      if (prog >= 1) {
        if (this.ambientFishMesh) this.ambientFishMesh.visible = false;
        if (this.heroAnim) this.heroAnim.root.visible = false;
        this.state = 'IDLE';
        this.mission = 'NONE';
        this.activeClip = 'Tentacle_Idle';
      }
      return {
        active: this.state !== 'IDLE',
        mission: this.mission,
        state: this.state,
        carryingPlayer: false,
        carryingChicken: false,
        gripWorldPos: this.gripWorldPos,
        justGrabbed: false,
        justReleased: false,
        justCollectedChicken: false,
        dropTarget: this.dropTarget,
        activeClip: this.activeClip,
        shadowX: this.oceanAnchor.x,
        shadowZ: this.oceanAnchor.z,
        shadowOpacity: Math.sin(Math.min(1, this.totalMissionTime / 3.4) * Math.PI) * 0.55,
      };
    }

    if (this.totalMissionTime > 8.5 && this.state !== 'RELEASE' && this.state !== 'RETREAT') {
      this.gripWorldPos.copy(this.dropTarget);
      if (this.mission === 'RESCUE_PLAYER') this.releaseFiredThisStep = true;
      else if (this.mission === 'RETRIEVE_CHICKEN') this.chickenCollectedThisStep = true;
      this.advanceState('RELEASE');
    }

    const durTable = this.mission === 'RETRIEVE_CHICKEN' ? CHICKEN_DURATIONS : PLAYER_DURATIONS;
    const dur = durTable[this.state];
    const u = Math.min(1, this.stateTime / dur);

    if (this.state === 'EMERGE') {
      if (!this.emSplashFired) {
        this.emSplashFired = true;
        hooks.onSplash?.(
          this.oceanAnchor.x,
          this.oceanAnchor.z,
          this.mission === 'RETRIEVE_CHICKEN' ? 1.15 : 1.55,
          'kraken_emerge'
        );
        hooks.onEmergeSound?.();
      }
      const ease = easeOutBack(u);
      const baseY = THREE.MathUtils.lerp(OCEAN_Y - 18.0, OCEAN_Y - 8.8, ease);
      if (this.heroAnim) {
        this.heroAnim.root.position.set(this.oceanAnchor.x, baseY, this.oceanAnchor.z);
      }
      this.gripWorldPos.copy(this.targetOrigin);
      if (u >= 1) this.advanceState('APPROACH');
    } else if (this.state === 'APPROACH') {
      const ease = cubicEaseInOut(u);
      const waistTargetY = this.targetOrigin.y + (this.mission === 'RESCUE_PLAYER' ? this.heroTargetWaistOffset * 0.45 : 0);
      this.gripWorldPos.set(this.targetOrigin.x, waistTargetY, this.targetOrigin.z);
      if (this.heroAnim) {
        this.alignTentacleRootToGrip(
          this.gripWorldPos,
          0.55 + ease * 0.40,
          OCEAN_Y - 12.5
        );
      }
      if (u >= 1) {
        this.grabFiredThisStep = true;
        hooks.onSplash?.(this.oceanAnchor.x, this.oceanAnchor.z, 0.90, 'kraken_emerge');
        this.advanceState('GRAB');
      }
    } else if (this.state === 'GRAB') {
      const ease = cubicEaseInOut(u);
      const liftBias = this.mission === 'RETRIEVE_CHICKEN' ? 0.35 : 0.78;
      const desired = new THREE.Vector3(
        this.targetOrigin.x,
        this.targetOrigin.y + ease * liftBias,
        this.targetOrigin.z
      );
      if (this.heroAnim && this.heroGripAnchor) {
        this.alignTentacleRootToGrip(desired, 0.96, OCEAN_Y - 11.8);
        this.heroGripAnchor.getWorldPosition(this.gripWorldPos);
      } else {
        this.gripWorldPos.copy(desired);
      }
      if (u >= 1) this.advanceState('LIFT');
    } else if (this.state === 'LIFT') {
      const ease = cubicEaseInOut(u);
      if (this.mission === 'RESCUE_PLAYER') {
        const shoreX = this.dropTarget.x + 2.35;
        const shoreZ = this.dropTarget.z + 2.65;
        const startDragY = this.targetOrigin.y + 0.78;
        const waterSkimY = OCEAN_Y + 0.14;
        const curX = THREE.MathUtils.lerp(this.targetOrigin.x, shoreX, ease * 0.72);
        const curZ = THREE.MathUtils.lerp(this.targetOrigin.z, shoreZ, ease * 0.72);
        const curY = THREE.MathUtils.lerp(startDragY, waterSkimY, Math.min(1, ease * 1.4));
        const desired = new THREE.Vector3(curX, curY, curZ);

        const openStep = findOpenOceanAnchor({ x: curX + 0.9, z: curZ + 0.9 }, hooks.islands);
        this.oceanAnchor.x = THREE.MathUtils.lerp(this.oceanAnchor.x, openStep.x, Math.min(1, safeDt * 6));
        this.oceanAnchor.z = THREE.MathUtils.lerp(this.oceanAnchor.z, openStep.z, Math.min(1, safeDt * 6));

        this.dragSplashAccum += safeDt;
        if (this.dragSplashAccum >= 0.18) {
          this.dragSplashAccum = 0;
          hooks.onSplash?.(curX, curZ, 0.82, 'player_entry');
        }
        if (this.heroAnim && this.heroGripAnchor) {
          this.heroAnim.root.rotation.y = Math.atan2(shoreX - this.targetOrigin.x, shoreZ - this.targetOrigin.z);
          this.alignTentacleRootToGrip(desired, 0.96, OCEAN_Y - 10.6);
          this.heroGripAnchor.getWorldPosition(this.gripWorldPos);
        } else {
          this.gripWorldPos.copy(desired);
        }
      } else {
        const startY = this.targetOrigin.y + 0.35;
        const peakY = Math.max(this.targetOrigin.y + 1.8, OCEAN_Y + 3.2);
        const curY = THREE.MathUtils.lerp(startY, peakY, ease);
        const swayX = Math.sin(u * Math.PI) * 0.14;
        const desired = new THREE.Vector3(this.targetOrigin.x + swayX, curY, this.targetOrigin.z);
        if (this.heroAnim && this.heroGripAnchor) {
          this.alignTentacleRootToGrip(desired, 0.96, OCEAN_Y - 10.5);
          this.heroGripAnchor.getWorldPosition(this.gripWorldPos);
        } else {
          this.gripWorldPos.copy(desired);
        }
      }
      if (u >= 1) this.advanceState('TRANSPORT');
    } else if (this.state === 'TRANSPORT') {
      const ease = cubicEaseInOut(u);
      if (this.mission === 'RESCUE_PLAYER') {
        const shoreX = this.dropTarget.x + 2.35;
        const shoreZ = this.dropTarget.z + 2.65;
        const dragStartX = THREE.MathUtils.lerp(this.targetOrigin.x, shoreX, 0.72);
        const dragStartZ = THREE.MathUtils.lerp(this.targetOrigin.z, shoreZ, 0.72);
        let curX: number;
        let curY: number;
        let curZ: number;
        if (u < 0.36) {
          const dU = cubicEaseInOut(u / 0.36);
          curX = THREE.MathUtils.lerp(dragStartX, shoreX, dU);
          curZ = THREE.MathUtils.lerp(dragStartZ, shoreZ, dU);
          curY = THREE.MathUtils.lerp(OCEAN_Y + 0.14, OCEAN_Y + 0.42, dU);
          this.dragSplashAccum += safeDt;
          if (this.dragSplashAccum >= 0.18) {
            this.dragSplashAccum = 0;
            hooks.onSplash?.(curX, curZ, 0.78, 'player_entry');
          }
        } else {
          const arcU = cubicEaseInOut((u - 0.36) / 0.64);
          curX = THREE.MathUtils.lerp(shoreX, this.dropTarget.x, arcU);
          curZ = THREE.MathUtils.lerp(shoreZ, this.dropTarget.z, arcU);
          curY = THREE.MathUtils.lerp(OCEAN_Y + 0.42, this.dropTarget.y + 1.18, arcU) + Math.sin(arcU * Math.PI) * 1.45;
        }
        const shoreOpen = findOpenOceanAnchor({ x: shoreX, z: shoreZ }, hooks.islands);
        this.oceanAnchor.x = THREE.MathUtils.lerp(this.oceanAnchor.x, shoreOpen.x, Math.min(1, safeDt * 4.5));
        this.oceanAnchor.z = THREE.MathUtils.lerp(this.oceanAnchor.z, shoreOpen.z, Math.min(1, safeDt * 4.5));
        const desired = new THREE.Vector3(curX, curY, curZ);
        if (this.heroAnim && this.heroGripAnchor) {
          this.heroAnim.root.rotation.y = Math.atan2(this.dropTarget.x - this.oceanAnchor.x, this.dropTarget.z - this.oceanAnchor.z);
          this.alignTentacleRootToGrip(desired, 0.96, OCEAN_Y - 9.8);
          this.heroGripAnchor.getWorldPosition(this.gripWorldPos);
        } else {
          this.gripWorldPos.copy(desired);
        }
      } else {
        const peakY = Math.max(this.targetOrigin.y + 1.8, OCEAN_Y + 3.2);
        const endX = this.oceanAnchor.x;
        const endZ = this.oceanAnchor.z;
        const endY = OCEAN_Y + 0.65;
        const arcLift = Math.sin(u * Math.PI) * 0.65;
        const curX = THREE.MathUtils.lerp(this.targetOrigin.x, endX, ease);
        const curZ = THREE.MathUtils.lerp(this.targetOrigin.z, endZ, ease);
        const baseLineY = THREE.MathUtils.lerp(peakY, endY, ease);
        const desired = new THREE.Vector3(curX, baseLineY + arcLift, curZ);

        if (this.heroAnim && this.heroGripAnchor) {
          this.heroAnim.root.rotation.y = Math.atan2(
            curX - this.oceanAnchor.x || endX - this.oceanAnchor.x,
            curZ - this.oceanAnchor.z || endZ - this.oceanAnchor.z
          );
          this.alignTentacleRootToGrip(desired, 0.96, OCEAN_Y - 9.8);
          this.heroGripAnchor.getWorldPosition(this.gripWorldPos);
        } else {
          this.gripWorldPos.copy(desired);
        }
      }
      if (u >= 1) this.advanceState('RELEASE');
    } else if (this.state === 'RELEASE') {
      const ease = cubicEaseInOut(u);
      if (this.mission === 'RESCUE_PLAYER') {
        const desired = new THREE.Vector3(
          this.dropTarget.x,
          THREE.MathUtils.lerp(this.dropTarget.y + 1.25, this.dropTarget.y + 0.78, ease),
          this.dropTarget.z
        );
        if (this.heroAnim && this.heroGripAnchor) {
          this.alignTentacleRootToGrip(desired, 0.94, OCEAN_Y - 10.2);
          this.heroGripAnchor.getWorldPosition(this.gripWorldPos);
        } else {
          this.gripWorldPos.copy(desired);
        }
        if (!this.relSplashFired && u >= 0.88) {
          this.relSplashFired = true;
          this.releaseFiredThisStep = true;
          this.gripWorldPos.set(this.dropTarget.x, this.dropTarget.y + 0.78, this.dropTarget.z);
          hooks.onReleaseSound?.();
        }
      } else {
        this.gripWorldPos.set(
          this.oceanAnchor.x,
          THREE.MathUtils.lerp(OCEAN_Y + 0.65, OCEAN_Y + 0.10, ease),
          this.oceanAnchor.z
        );
      }
      if (u >= 1) {
        if (this.mission === 'RESCUE_PLAYER' && !this.relSplashFired) {
          this.relSplashFired = true;
          this.releaseFiredThisStep = true;
          hooks.onReleaseSound?.();
        }
        hooks.onSplash?.(this.oceanAnchor.x, this.oceanAnchor.z, 0.95, 'kraken_retract');
        this.advanceState('RETREAT');
      }
    } else if (this.state === 'RETREAT') {
      if (!this.retSoundFired) {
        this.retSoundFired = true;
        hooks.onRetractSound?.();
        hooks.onSplash?.(this.oceanAnchor.x, this.oceanAnchor.z, 1.15, 'kraken_retract');
      }
      const ease = cubicEaseInOut(u);
      if (this.mission === 'RETRIEVE_CHICKEN') {
        // Smoothly pull the toasted chicken down beneath the waves with the retreating tentacle
        this.gripWorldPos.set(
          this.oceanAnchor.x,
          THREE.MathUtils.lerp(OCEAN_Y + 0.10, OCEAN_Y - 2.4, ease),
          this.oceanAnchor.z
        );
      }
      if (this.heroAnim) {
        // Retract smoothly from exact RELEASE depth down far below seafloor (zero pop/snap)
        this.heroAnim.root.position.y = THREE.MathUtils.lerp(this.retreatStartY, OCEAN_Y - 21.5, ease);
      }
      if (u >= 1) {
        if (this.mission === 'RETRIEVE_CHICKEN') {
          this.chickenCollectedThisStep = true;
        }
        if (this.heroAnim) {
          this.heroAnim.root.visible = false;
        }
        for (const sa of this.subAnims) sa.root.visible = false;
        this.state = 'IDLE';
        this.mission = 'NONE';
        this.activeClip = 'Tentacle_Idle';
        this.stateTime = 0;
        this.cooldownTimer = 2.0;
      }
    }

    // Secondary swirling sea tentacles + gentle bubble wake near waterline
    if (this.state !== 'IDLE') {
      this.bubbleAccum += safeDt;
      if (this.bubbleAccum >= 0.11) {
        this.bubbleAccum = 0;
        hooks.onWaterBubble?.(
          this.oceanAnchor.x + (Math.random() - 0.5) * 0.75,
          OCEAN_Y + 0.08,
          this.oceanAnchor.z + (Math.random() - 0.5) * 0.75
        );
      }
      const subLift =
        this.state === 'RETREAT'
          ? 1 - cubicEaseInOut(u)
          : Math.min(1, this.totalMissionTime / 0.55);
      this.subAnims.forEach((sa) => {
        sa.root.position.y = THREE.MathUtils.lerp(OCEAN_Y - 18.0, OCEAN_Y - 7.6, subLift);
      });
    }

    const shadowOpacity =
      this.state === 'IDLE'
        ? 0
        : this.state === 'EMERGE'
          ? 0.25 + 0.65 * Math.min(1, u)
          : this.state === 'RETREAT'
            ? 0.90 * (1 - cubicEaseInOut(u))
            : 0.90;

    return {
      active: this.state !== 'IDLE',
      mission: this.mission,
      state: this.state,
      carryingPlayer: this.isCarryingPlayer(),
      carryingChicken: this.isCarryingChicken(),
      gripWorldPos: this.gripWorldPos,
      justGrabbed: this.grabFiredThisStep,
      justReleased: this.releaseFiredThisStep,
      justCollectedChicken: this.chickenCollectedThisStep,
      dropTarget: this.dropTarget,
      activeClip: this.activeClip,
      shadowX: this.oceanAnchor.x,
      shadowZ: this.oceanAnchor.z,
      shadowOpacity,
    };
  }

  public dispose(): void {
    if (this.ambientFishMesh && this.scene) {
      this.scene.remove(this.ambientFishMesh);
      this.ambientFishMesh = null;
    }
    if (this.heroAnim && this.scene) {
      this.heroAnim.mixer.stopAllAction();
      this.scene.remove(this.heroAnim.root);
    }
    for (const sa of this.subAnims) {
      sa.mixer.stopAllAction();
      this.scene?.remove(sa.root);
    }
    this.subAnims.length = 0;
    for (const cm of this.clonedMaterials) cm.dispose();
    this.clonedMaterials.length = 0;
  }
}
