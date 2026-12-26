import * as THREE from 'three';
import { setPocketMixerClip, type PocketMixerHandle } from '../world/pocketAssetLoader.ts';
import { OCEAN_Y } from '../world/pocketWorldData.ts';

export type CharacterPoseMode =
  | 'ANIMATED'
  | 'FLIGHT'
  | 'RAGDOLL'
  | 'KRAKEN_CARRIED'
  | 'SITTING';

export interface PlayerAnimContext {
  grounded: boolean;
  sitting?: boolean;
  swimming?: boolean;
  carriedByKraken?: boolean;
  ragdollTimer?: number;
  vel: { x: number; y: number; z: number };
  jetpackThrottle: number;
  wishInputX: number;
  interactTimer: number;
  landTimer: number;
  turnTimer: number;
  airTime: number;
  hoveringPlate: boolean;
  islandTiltDeg: number;
}

/**
 * Resolves coherent player AnimationClip state from authoritative Rapier physics & rescue state.
 * Prevents animation and physics states from fighting over the same transforms.
 */
export function selectPlayerAnimationClip(ctx: PlayerAnimContext): {
  clip: string;
  fadeSec: number;
  loopOnce?: boolean;
} {
  if (ctx.carriedByKraken) return { clip: 'RescueCarried', fadeSec: 0.18 };
  if (ctx.sitting) return { clip: 'Sit', fadeSec: 0.22 };
  if (ctx.swimming) return { clip: 'Swim', fadeSec: 0.20 };
  if (ctx.interactTimer > 0) return { clip: 'Interact', fadeSec: 0.12, loopOnce: true };

  const hSpeed = Math.hypot(ctx.vel.x, ctx.vel.z);
  if (!ctx.grounded) {
    if (ctx.vel.y > 3.2 && ctx.airTime < 0.34) {
      return { clip: 'Takeoff', fadeSec: 0.14, loopOnce: true };
    }
    if (ctx.wishInputX < -0.45 && hSpeed > 1.8) return { clip: 'SteerL', fadeSec: 0.20 };
    if (ctx.wishInputX > 0.45 && hSpeed > 1.8) return { clip: 'SteerR', fadeSec: 0.20 };
    if (ctx.jetpackThrottle > 0.32 && ctx.vel.y > 1.0) return { clip: 'Fly', fadeSec: 0.18 };
    if (hSpeed > 2.2 && ctx.jetpackThrottle > 0.12) return { clip: 'FlyFwd', fadeSec: 0.20 };
    if (ctx.jetpackThrottle > 0.06) return { clip: 'Hover', fadeSec: 0.22 };
    return { clip: 'Descend', fadeSec: 0.22 };
  }

  if (ctx.landTimer > 0) return { clip: 'Land', fadeSec: 0.12, loopOnce: true };
  if (ctx.islandTiltDeg > 3.0 && hSpeed < 0.6) return { clip: 'WobbleBalance', fadeSec: 0.20 };
  if (ctx.turnTimer > 0 && hSpeed > 0.55) return { clip: 'Turn', fadeSec: 0.14 };
  if (hSpeed > 4.2) return { clip: 'Run', fadeSec: 0.18 };
  if (hSpeed > 0.35) return { clip: 'Walk', fadeSec: 0.18 };
  if (ctx.hoveringPlate) return { clip: 'StandPlate', fadeSec: 0.22 };
  return { clip: 'Idle', fadeSec: 0.26 };
}

export function applyPlayerBlend(handle: PocketMixerHandle, ctx: PlayerAnimContext): void {
  const { clip, fadeSec, loopOnce } = selectPlayerAnimationClip(ctx);
  if (handle.clips[clip]) {
    setPocketMixerClip(handle, clip, fadeSec, Boolean(loopOnce));
  } else {
    setPocketMixerClip(handle, 'Idle', 0.22);
  }
  // Guarantee an active weighted clip every frame (prevents bind T-pose after LoopOnce ends)
  const activeAct = handle.activeClip ? handle.clips[handle.activeClip] : undefined;
  if (!activeAct || !activeAct.enabled || activeAct.getEffectiveWeight() < 0.05) {
    setPocketMixerClip(handle, ctx.grounded ? 'Idle' : 'Descend', 0.16);
  }
}

interface SpringBoneSlot {
  bone: THREE.Object3D;
  rx: number;
  ry: number;
  rz: number;
  vx: number;
  vy: number;
  vz: number;
  stiff: number;
  damp: number;
  lastWrittenQ: THREE.Quaternion;
  lastDeltaQInv: THREE.Quaternion;
  hasDelta: boolean;
}

/**
 * Secondary Spring & Ragdoll Fluidity Rig:
 * Layers elastic follow-through, scarf whip, floppy limb drag in flight, and
 * comical temporary ragdoll impact recovery cleanly onto keyframed Blender clips.
 */
export class PlayerFluidSpringRig {
  private slots = new Map<string, SpringBoneSlot>();
  private root: THREE.Object3D;
  private prevVel = new THREE.Vector3();
  private prevYaw = 0;
  private initialized = false;
  private _tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ');
  private _tmpDeltaQ = new THREE.Quaternion();

  constructor(root: THREE.Object3D) {
    this.root = root;
    const specs: Array<[string, number, number]> = [
      ['Hips', 92, 10.5],
      ['Spine', 82, 9.2],
      ['Chest', 72, 8.4],
      ['Head', 64, 7.6],
      ['ScarfTip', 38, 4.4],
      ['UpperArm_L', 58, 7.2],
      ['UpperArm_R', 58, 7.2],
      ['Forearm_L', 46, 5.8],
      ['Forearm_R', 46, 5.8],
      ['Thigh_L', 68, 7.8],
      ['Thigh_R', 68, 7.8],
      ['Shin_L', 52, 6.2],
      ['Shin_R', 52, 6.2],
    ];
    const boneAliases: Record<string, string[]> = {
      Hips: ['mixamorig:Hips', 'Hips'],
      Spine: ['mixamorig:Spine', 'Spine'],
      Chest: ['mixamorig:Spine2', 'Chest'],
      Head: ['mixamorig:Head', 'Head'],
      ScarfTip: ['ScarfTip'],
      UpperArm_L: ['mixamorig:LeftArm', 'UpperArm_L'],
      UpperArm_R: ['mixamorig:RightArm', 'UpperArm_R'],
      Forearm_L: ['mixamorig:LeftForeArm', 'Forearm_L'],
      Forearm_R: ['mixamorig:RightForeArm', 'Forearm_R'],
      Thigh_L: ['mixamorig:LeftUpLeg', 'Thigh_L'],
      Thigh_R: ['mixamorig:RightUpLeg', 'Thigh_R'],
      Shin_L: ['mixamorig:LeftLeg', 'Shin_L'],
      Shin_R: ['mixamorig:RightLeg', 'Shin_R'],
    };
    for (const [name, stiff, damp] of specs) {
      const candidates = boneAliases[name] ?? [name];
      let bone: THREE.Object3D | undefined;
      for (const cand of candidates) {
        const found = this.root.getObjectByName(cand);
        if (found) {
          bone = found;
          break;
        }
      }
      if (bone) {
        this.slots.set(name, {
          bone,
          rx: 0,
          ry: 0,
          rz: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          stiff,
          damp,
          lastWrittenQ: new THREE.Quaternion(),
          lastDeltaQInv: new THREE.Quaternion(),
          hasDelta: false,
        });
      }
    }
  }

  /**
   * Restores pre-spring quaternions ONLY if nothing overwrote them since last frame,
   * ensuring zero angular drift across unkeyed tracks before AnimationMixer runs.
   */
  public preMixer(): void {
    for (const slot of this.slots.values()) {
      if (!slot.hasDelta) continue;
      const dot = Math.abs(slot.bone.quaternion.dot(slot.lastWrittenQ));
      if (dot > 0.99998) {
        slot.bone.quaternion.multiply(slot.lastDeltaQInv);
      }
      slot.hasDelta = false;
    }
  }

  public addImpactImpulse(strength: number): void {
    const s = Math.min(1.6, Math.max(0.25, strength));
    const kick = (name: string, ix: number, iy: number, iz: number) => {
      const sl = this.slots.get(name);
      if (!sl) return;
      sl.vx += ix * s;
      sl.vy += iy * s;
      sl.vz += iz * s;
    };
    kick('Spine', 3.4, 0.8, (Math.random() - 0.5) * 3.8);
    kick('Chest', 4.6, -1.2, (Math.random() - 0.5) * 4.4);
    kick('Head', -3.8, (Math.random() - 0.5) * 3.6, (Math.random() - 0.5) * 4.2);
    kick('ScarfTip', -7.2, 1.8, (Math.random() - 0.5) * 6.5);
    kick('UpperArm_L', -3.4, 1.5, 5.2);
    kick('UpperArm_R', -3.4, -1.5, -5.2);
    kick('Forearm_L', -4.8, 0.8, 4.0);
    kick('Forearm_R', -4.8, -0.8, -4.0);
    kick('Thigh_L', -2.8, 0.4, 1.8);
    kick('Thigh_R', -2.8, -0.4, -1.8);
    kick('Shin_L', 4.5, 0.0, 2.2);
    kick('Shin_R', 4.5, 0.0, -2.2);
  }

  public postMixer(
    dt: number,
    state: {
      vel: { x: number; y: number; z: number };
      yaw: number;
      grounded: boolean;
      sitting: boolean;
      jetpackThrottle: number;
      ragdollTimer: number;
      time: number;
    }
  ): void {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    if (!this.initialized) {
      this.prevVel.set(state.vel.x, state.vel.y, state.vel.z);
      this.prevYaw = state.yaw;
      this.initialized = true;
    }

    const ax = THREE.MathUtils.clamp((state.vel.x - this.prevVel.x) / safeDt, -35, 35);
    const ay = THREE.MathUtils.clamp((state.vel.y - this.prevVel.y) / safeDt, -35, 35);
    const az = THREE.MathUtils.clamp((state.vel.z - this.prevVel.z) / safeDt, -35, 35);
    this.prevVel.set(state.vel.x, state.vel.y, state.vel.z);

    let dYaw = state.yaw - this.prevYaw;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    const yawRate = THREE.MathUtils.clamp(dYaw / safeDt, -12, 12);
    this.prevYaw = state.yaw;

    // Transform world acceleration into character local axes (`+Z` forward, `+X` left)
    const sinY = Math.sin(state.yaw);
    const cosY = Math.cos(state.yaw);
    const localFwdAcc = ax * sinY + az * cosY;
    const localSideAcc = ax * cosY - az * sinY;
    const hSpeed = Math.hypot(state.vel.x, state.vel.z);
    const airSpeed = !state.grounded ? Math.hypot(hSpeed, state.vel.y) : hSpeed;
    const rag = Math.min(1.0, state.ragdollTimer / 0.55);

    // Loose ragdoll wave when hurt/falling fast
    const waveA = Math.sin(state.time * 13.5);
    const waveB = Math.cos(state.time * 11.2);
    const fallFlail = !state.grounded && state.vel.y < -3.2 ? Math.min(1.0, (-state.vel.y - 3.2) / 7.5) : 0;

    const targetMap: Record<string, [number, number, number]> = {
      Hips: [
        THREE.MathUtils.clamp(-ay * 0.008 + rag * 0.24 * waveA, -0.35, 0.35),
        yawRate * 0.015,
        THREE.MathUtils.clamp(localSideAcc * 0.008 + rag * 0.22 * waveB, -0.32, 0.32),
      ],
      Spine: [
        THREE.MathUtils.clamp(localFwdAcc * 0.011 - ay * 0.010 + rag * 0.38 * waveB, -0.52, 0.52),
        THREE.MathUtils.clamp(-yawRate * 0.032, -0.36, 0.36),
        THREE.MathUtils.clamp(-localSideAcc * 0.012 + rag * 0.34 * waveA, -0.45, 0.45),
      ],
      Chest: [
        THREE.MathUtils.clamp(localFwdAcc * 0.012 - ay * 0.010 + rag * 0.40 * waveA, -0.55, 0.55),
        THREE.MathUtils.clamp(-yawRate * 0.038, -0.42, 0.42),
        THREE.MathUtils.clamp(-localSideAcc * 0.014 + rag * 0.32 * waveB, -0.45, 0.45),
      ],
      Head: [
        THREE.MathUtils.clamp(-localFwdAcc * 0.010 + ay * 0.011 - state.vel.y * 0.015 + rag * 0.52 * waveB, -0.58, 0.58),
        THREE.MathUtils.clamp(yawRate * 0.055, -0.55, 0.55),
        THREE.MathUtils.clamp(localSideAcc * 0.011 + rag * 0.45 * waveA, -0.50, 0.50),
      ],
      ScarfTip: [
        THREE.MathUtils.clamp(
          -0.08 * hSpeed - (state.jetpackThrottle * 0.42 + fallFlail * 0.65) + Math.sin(state.time * (9 + airSpeed * 1.4)) * (0.06 + airSpeed * 0.035),
          -1.15,
          0.75
        ),
        Math.cos(state.time * (7 + airSpeed)) * (0.05 + airSpeed * 0.03),
        THREE.MathUtils.clamp(-yawRate * 0.08 + Math.sin(state.time * 10.5) * (0.08 + rag * 0.45), -0.95, 0.95),
      ],
      UpperArm_L: [
        THREE.MathUtils.clamp((fallFlail * 0.55 + rag * 0.72) * waveA - ay * 0.012, -0.85, 0.85),
        yawRate * 0.025,
        THREE.MathUtils.clamp(fallFlail * 0.35 + rag * 0.58 * waveB + state.jetpackThrottle * 0.14, -0.85, 0.85),
      ],
      UpperArm_R: [
        THREE.MathUtils.clamp(-(fallFlail * 0.55 + rag * 0.72) * waveA - ay * 0.012, -0.85, 0.85),
        yawRate * 0.025,
        THREE.MathUtils.clamp(-fallFlail * 0.35 - rag * 0.58 * waveB - state.jetpackThrottle * 0.14, -0.85, 0.85),
      ],
      Forearm_L: [
        THREE.MathUtils.clamp(-ay * 0.014 + (fallFlail * 0.45 + rag * 0.75) * waveB, -0.90, 0.90),
        0,
        THREE.MathUtils.clamp(0.18 * fallFlail + rag * 0.55 * waveA, -0.80, 0.80),
      ],
      Forearm_R: [
        THREE.MathUtils.clamp(-ay * 0.014 - (fallFlail * 0.45 + rag * 0.75) * waveB, -0.90, 0.90),
        0,
        THREE.MathUtils.clamp(-0.18 * fallFlail - rag * 0.55 * waveA, -0.80, 0.80),
      ],
      Thigh_L: [
        state.sitting ? 0.02 * Math.sin(state.time * 1.4) : THREE.MathUtils.clamp((fallFlail * 0.32 + rag * 0.55) * waveA, -0.65, 0.65),
        0,
        rag * 0.32 * waveB,
      ],
      Thigh_R: [
        state.sitting ? -0.02 * Math.sin(state.time * 1.4) : THREE.MathUtils.clamp(-(fallFlail * 0.32 + rag * 0.55) * waveA, -0.65, 0.65),
        0,
        -rag * 0.32 * waveB,
      ],
      Shin_L: [
        state.sitting
          ? 0.05 * Math.sin(state.time * 1.6)
          : THREE.MathUtils.clamp(-ay * 0.012 + (fallFlail * 0.45 + rag * 0.68) * waveB, -0.78, 0.78),
        0,
        0,
      ],
      Shin_R: [
        state.sitting
          ? -0.05 * Math.sin(state.time * 1.6)
          : THREE.MathUtils.clamp(-ay * 0.012 - (fallFlail * 0.45 + rag * 0.68) * waveB, -0.78, 0.78),
        0,
        0,
      ],
    };

    for (const [name, slot] of this.slots.entries()) {
      const tgt = targetMap[name] ?? [0, 0, 0];
      // Lower stiffness during active ragdoll bounce so limbs feel genuinely rubbery/floppy!
      const stiffScale = rag > 0.05 ? 0.45 : state.grounded ? 1.0 : 0.72;
      const k = slot.stiff * stiffScale;
      const d = slot.damp * (rag > 0.05 ? 0.58 : 1.0);

      slot.vx += (k * (tgt[0] - slot.rx) - d * slot.vx) * safeDt;
      slot.vy += (k * (tgt[1] - slot.ry) - d * slot.vy) * safeDt;
      slot.vz += (k * (tgt[2] - slot.rz) - d * slot.vz) * safeDt;
      slot.rx = THREE.MathUtils.clamp(slot.rx + slot.vx * safeDt, -1.25, 1.25);
      slot.ry = THREE.MathUtils.clamp(slot.ry + slot.vy * safeDt, -0.95, 0.95);
      slot.rz = THREE.MathUtils.clamp(slot.rz + slot.vz * safeDt, -1.15, 1.15);

      this._tmpEuler.set(slot.rx, slot.ry, slot.rz);
      this._tmpDeltaQ.setFromEuler(this._tmpEuler);
      slot.bone.quaternion.multiply(this._tmpDeltaQ);
      slot.lastWrittenQ.copy(slot.bone.quaternion);
      slot.lastDeltaQInv.copy(this._tmpDeltaQ).invert();
      slot.hasDelta = true;
    }
  }
}

export interface BirdEnvContext {
  playerWorldPos?: THREE.Vector3;
  leftExhaustWorld?: THREE.Vector3;
  rightExhaustWorld?: THREE.Vector3;
  jetpackThrottle?: number;
  onOceanSplash?: (x: number, z: number, scale: number) => void;
  onRoastBird?: (worldPos: THREE.Vector3) => void;
  onRoastSteam?: (worldPos: THREE.Vector3) => void;
  onHeatWarning?: (worldPos: THREE.Vector3) => void;
}

/**
 * Bird Flight State Machine with Heat/Exposure Rotisserie Easter Egg:
 * - Cycles `Perched -> Takeoff -> Fly -> Glide -> Land -> Perched` with staggered phase & wingbeats.
 * - Scared reaction: Startles & flees when player approaches (`< 3.4m`).
 * - Continuous Heat Exposure Field: Only builds exposure when player's active jetpack flames
 *   (`throttle > 0.15`) point directly down onto the bird (`heatExposure: 0 -> 1`).
 *   Triggers startled warning puff -> cartoon smoke/feather transformation into `rotisserie_bird.glb`
 *   with subtle steam & spin -> respawns fresh healthy bird after cooldown.
 */
export class BirdFlightController {
  private handle: PocketMixerHandle;
  private clk = 0;
  private cycleLen: number;
  private perchPos: THREE.Vector3;
  private orbitRadiusX: number;
  private orbitRadiusZ: number;
  private flightAlt: number;
  private mode: 'patrol' | 'scared' | 'roasted' = 'patrol';
  private scareTimer = 0;
  private heatExposure = 0;
  private warningEmitted = false;
  private roastSteamAccum = 0;
  private fleeVel = new THREE.Vector3();
  private roastPos = new THREE.Vector3();
  private roastVel = new THREE.Vector3();
  private roastTimer = 0;
  private roastSplashed = false;
  private claimedByKraken = false;
  private collectedUnderOcean = false;
  private rotisserieMesh: THREE.Object3D | null;
  private _wPos = new THREE.Vector3();
  private _localTmp = new THREE.Vector3();

  constructor(
    handle: PocketMixerHandle,
    perchX: number,
    perchY: number,
    perchZ: number,
    orbitRadiusX = 2.6,
    orbitRadiusZ = 2.2,
    flightAlt = 2.35,
    phaseOffset = 0,
    rotisserieMesh: THREE.Object3D | null = null,
    cycleLen = 11.2
  ) {
    this.handle = handle;
    this.rotisserieMesh = rotisserieMesh;
    this.clk = phaseOffset;
    this.cycleLen = cycleLen;
    this.perchPos = new THREE.Vector3(perchX, perchY, perchZ);
    this.orbitRadiusX = orbitRadiusX;
    this.orbitRadiusZ = orbitRadiusZ;
    this.flightAlt = flightAlt;
    if (this.rotisserieMesh) {
      this.rotisserieMesh.visible = false;
    }
  }

  public isRoasted(): boolean {
    return this.mode === 'roasted';
  }

  public isReadyForKrakenRetrieval(): boolean {
    return (
      this.mode === 'roasted' &&
      !this.claimedByKraken &&
      !this.collectedUnderOcean &&
      this.roastTimer >= 0.85 &&
      this.roastTimer < 14.0
    );
  }

  public getRoastWorldPos(out: THREE.Vector3): THREE.Vector3 {
    if (this.rotisserieMesh) {
      this.rotisserieMesh.getWorldPosition(out);
      return out;
    }
    return out.copy(this.roastPos);
  }

  public claimForKrakenRetrieval(): void {
    if (this.mode !== 'roasted') return;
    this.claimedByKraken = true;
    this.roastVel.set(0, 0, 0);
  }

  public setKrakenCarriedWorldPos(worldPos: THREE.Vector3): void {
    if (!this.rotisserieMesh || !this.rotisserieMesh.parent) return;
    this.roastPos.copy(worldPos);
    this._localTmp.copy(worldPos);
    this.rotisserieMesh.parent.worldToLocal(this._localTmp);
    this.rotisserieMesh.position.copy(this._localTmp);
    this.rotisserieMesh.visible = true;
  }

  public completeKrakenRetrieval(): void {
    this.claimedByKraken = false;
    this.collectedUnderOcean = true;
    if (this.rotisserieMesh) {
      this.rotisserieMesh.visible = false;
    }
    // Schedule crisp fresh bird repopulation after Kraken submerges with the gift
    this.roastTimer = Math.max(this.roastTimer, 6.0);
  }

  public update(dt: number, paused: boolean, env?: BirdEnvContext): void {
    this.handle.mixer.update(dt);
    if (paused) return;

    const root = this.handle.root;
    const parent = root.parent;

    // Handle active rotisserie roast fall -> island settle / ocean splash -> Kraken gift retrieval -> respawn
    if (this.mode === 'roasted') {
      this.roastTimer += dt;
      if (this.rotisserieMesh && parent) {
        if (this.claimedByKraken) {
          // While carried in the Kraken tentacle's precision tip grip, Kraken owns world position!
          this.rotisserieMesh.rotation.y += 1.6 * dt;
        } else if (!this.collectedUnderOcean && this.roastTimer < 14.0) {
          this.roastVel.y -= 16.5 * dt;
          this.roastPos.addScaledVector(this.roastVel, dt);
          const settleFloor = this.perchPos.y > OCEAN_Y + 0.5 ? this.perchPos.y - 0.52 : OCEAN_Y;
          if (this.roastPos.y <= OCEAN_Y) {
            if (!this.roastSplashed) {
              this.roastSplashed = true;
              env?.onOceanSplash?.(this.roastPos.x, this.roastPos.z, 1.05);
            }
            this.roastPos.y = OCEAN_Y + Math.sin(this.roastTimer * 4.5) * 0.04;
            this.roastVel.x *= Math.max(0, 1 - 4.5 * dt);
            this.roastVel.z *= Math.max(0, 1 - 4.5 * dt);
            this.roastVel.y = 0;
            this.rotisserieMesh.rotation.y += 2.0 * dt;
          } else if (
            this.roastVel.y < 0 &&
            this.roastPos.y <= Math.max(OCEAN_Y + 0.4, parent.position.y + 0.03) &&
            Math.hypot(this.roastPos.x - parent.position.x, this.roastPos.z - parent.position.z) < 3.0
          ) {
            this.roastPos.y = parent.position.y + 0.03;
            this.roastVel.set(this.roastVel.x * 0.72, 0, this.roastVel.z * 0.72);
            this.rotisserieMesh.rotation.set(0, this.rotisserieMesh.rotation.y + 0.4 * dt, 0);
          } else {
            this.rotisserieMesh.rotation.x += 5.4 * dt;
            this.rotisserieMesh.rotation.z += 3.6 * dt;
          }
          // Cartoon steam wisps while hot
          if (this.roastTimer < 6.5) {
            this.roastSteamAccum += dt;
            if (this.roastSteamAccum >= 0.22) {
              this.roastSteamAccum = 0;
              env?.onRoastSteam?.(this.roastPos);
            }
          }
          this._localTmp.copy(this.roastPos);
          parent.worldToLocal(this._localTmp);
          this.rotisserieMesh.position.copy(this._localTmp);
          void settleFloor;
        } else {
          this.rotisserieMesh.visible = false;
        }
      }
      if ((this.collectedUnderOcean && this.roastTimer >= 9.2) || (!this.claimedByKraken && this.roastTimer >= 15.5)) {
        // Respawn fresh live bird cleanly onto perch
        this.mode = 'patrol';
        this.heatExposure = 0;
        this.warningEmitted = false;
        this.claimedByKraken = false;
        this.collectedUnderOcean = false;
        this.clk = 0;
        root.visible = true;
        root.position.copy(this.perchPos);
        root.rotation.set(0, -0.45, 0);
        if (this.rotisserieMesh) this.rotisserieMesh.visible = false;
      }
      return;
    }

    // Heat Exposure Field under Active Downward Jetpack Exhaust (`throttle > 0.15`)
    root.getWorldPosition(this._wPos);
    let maxIntensity = 0;
    if (env && (env.jetpackThrottle ?? 0) > 0.15) {
      const exhausts = [env.leftExhaustWorld, env.rightExhaustWorld];
      for (const ex of exhausts) {
        if (!ex) continue;
        const dx = this._wPos.x - ex.x;
        const dz = this._wPos.z - ex.z;
        const distXZ = Math.hypot(dx, dz);
        const dyBelow = ex.y - this._wPos.y;
        if (distXZ < 0.96 && dyBelow >= 0.05 && dyBelow <= 2.85) {
          const radialFactor = 1.0 - distXZ / 0.96;
          const depthFactor = 1.0 - Math.max(0, (dyBelow - 0.6) / 2.25);
          maxIntensity = Math.max(maxIntensity, radialFactor * depthFactor * (env.jetpackThrottle ?? 1));
        }
      }
    }

    if (maxIntensity > 0.08) {
      this.heatExposure = Math.min(1.0, this.heatExposure + maxIntensity * 2.55 * dt);
      if (this.heatExposure > 0.28 && !this.warningEmitted) {
        this.warningEmitted = true;
        setPocketMixerClip(this.handle, 'Takeoff', 0.06, true);
        env?.onHeatWarning?.(this._wPos.clone());
      }
      if (this.heatExposure >= 1.0) {
        this.mode = 'roasted';
        this.roastTimer = 0;
        this.roastSteamAccum = 0;
        this.roastSplashed = false;
        this.claimedByKraken = false;
        this.collectedUnderOcean = false;
        this.roastPos.copy(this._wPos);
        this.roastVel.set((Math.random() - 0.5) * 2.0, 2.4, (Math.random() - 0.5) * 2.0);
        root.visible = false;
        if (this.rotisserieMesh && parent) {
          this._localTmp.copy(this.roastPos);
          parent.worldToLocal(this._localTmp);
          this.rotisserieMesh.position.copy(this._localTmp);
          this.rotisserieMesh.rotation.set(0, Math.random() * Math.PI, 0);
          this.rotisserieMesh.visible = true;
        }
        env?.onRoastBird?.(this._wPos.clone());
        return;
      }
    } else {
      this.heatExposure = Math.max(0, this.heatExposure - 1.45 * dt);
      if (this.heatExposure <= 0.05) this.warningEmitted = false;
    }

    // Check proximity scare reaction from player (`< 3.4m`)
    if (env?.playerWorldPos) {
      const dToPlayer = this._wPos.distanceTo(env.playerWorldPos);
      if (dToPlayer < 3.4 && this.mode !== 'scared') {
        this.mode = 'scared';
        this.scareTimer = 2.6;
        const awayX = this._wPos.x - env.playerWorldPos.x;
        const awayZ = this._wPos.z - env.playerWorldPos.z;
        const len = Math.hypot(awayX, awayZ) || 1;
        this.fleeVel.set((awayX / len) * 5.2, 2.6, (awayZ / len) * 5.2);
        setPocketMixerClip(this.handle, 'Takeoff', 0.08, true);
      }
    }

    if (this.mode === 'scared') {
      this.scareTimer -= dt;
      setPocketMixerClip(this.handle, this.scareTimer > 2.15 ? 'Takeoff' : 'Fly', 0.12);
      root.position.x += this.fleeVel.x * dt;
      root.position.y += this.fleeVel.y * dt;
      root.position.z += this.fleeVel.z * dt;
      this.fleeVel.y = Math.max(-0.5, this.fleeVel.y - 2.1 * dt);
      root.rotation.set(-0.18, Math.atan2(this.fleeVel.x, this.fleeVel.z), -0.28);
      if (this.scareTimer <= 0) {
        // Glide smoothly back into patrol cycle (`Stage 4: Glide -> Land`)
        this.mode = 'patrol';
        this.clk = 8.45;
      }
      return;
    }

    this.clk += dt;
    const tCycle = this.clk % this.cycleLen;

    if (tCycle < 3.6) {
      // Stage 1: Perched — wings folded cleanly, curious head glance
      setPocketMixerClip(this.handle, 'Perched', 0.22);
      root.position.copy(this.perchPos);
      root.rotation.set(0, -0.45, 0);
    } else if (tCycle < 4.35) {
      // Stage 2: Takeoff — explosive flapping launch
      const u = (tCycle - 3.6) / 0.75;
      setPocketMixerClip(this.handle, 'Takeoff', 0.10, true);
      const ease = u * u;
      root.position.set(
        this.perchPos.x + this.orbitRadiusX * 0.28 * ease,
        this.perchPos.y + this.flightAlt * ease,
        this.perchPos.z
      );
      root.rotation.set(-0.22 * u, 0.2, -0.1 * u);
    } else if (tCycle < 8.4) {
      // Stage 3: Flying — sweeping symmetric wing beats with banked turn curve
      const u = (tCycle - 4.35) / 4.05;
      setPocketMixerClip(this.handle, 'Fly', 0.14);
      const ang = u * Math.PI * 1.65;
      const nx = this.perchPos.x + Math.cos(ang) * this.orbitRadiusX;
      const nz = this.perchPos.z + Math.sin(ang) * this.orbitRadiusZ;
      const tx = -Math.sin(ang) * this.orbitRadiusX;
      const tz = Math.cos(ang) * this.orbitRadiusZ;
      root.position.set(
        nx,
        this.perchPos.y + this.flightAlt + Math.sin(u * Math.PI * 2) * 0.34,
        nz
      );
      root.rotation.set(0, Math.atan2(tx, tz), -0.24);
    } else if (tCycle < 10.35) {
      // Stage 4: Gliding smoothly back inward toward perch branch
      const u = (tCycle - 8.4) / 1.95;
      setPocketMixerClip(this.handle, 'Glide', 0.24);
      const startAng = Math.PI * 1.65;
      const sx = this.perchPos.x + Math.cos(startAng) * this.orbitRadiusX;
      const sz = this.perchPos.z + Math.sin(startAng) * this.orbitRadiusZ;
      root.position.set(
        THREE.MathUtils.lerp(sx, this.perchPos.x - 0.15, u),
        THREE.MathUtils.lerp(this.perchPos.y + this.flightAlt, this.perchPos.y + 0.35, u),
        THREE.MathUtils.lerp(sz, this.perchPos.z + 0.15, u)
      );
      const yaw = Math.atan2(this.perchPos.x - sx, this.perchPos.z - sz);
      root.rotation.set(0.10, yaw, 0);
    } else {
      // Stage 5: Landing — wing flare braking settle onto perch
      const u = (tCycle - 10.35) / Math.max(0.4, this.cycleLen - 10.35);
      setPocketMixerClip(this.handle, 'Land', 0.12, true);
      root.position.set(
        THREE.MathUtils.lerp(this.perchPos.x - 0.15, this.perchPos.x, u),
        THREE.MathUtils.lerp(this.perchPos.y + 0.35, this.perchPos.y, u),
        THREE.MathUtils.lerp(this.perchPos.z + 0.15, this.perchPos.z, u)
      );
      root.rotation.set(-0.22 * (1 - u), -0.45, 0);
    }
  }
}

/**
 * GPU Vertex Wind Shader for Foliage & Blossoms:
 * Roots/trunks near base (`position.y <= 0.20`) stay 100% anchored while canopy tips
 * gently sway in an organic ambient breeze.
 */
export function attachFoliageWindShader(
  root: THREE.Object3D,
  uniformTime: { value: number },
  swayAmp = 0.055,
  onlyCanopyNames = true
): void {
  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh) return;
    if (onlyCanopyNames && obj.name && !/canopy|leaf|leaves|flower|lily|blossom/i.test(obj.name) && obj.parent?.children && obj.parent.children.length > 1) {
      // Keep separate trunk meshes anchored
      return;
    }
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    const clonedMats = mats.map((srcMat) => {
      if (!srcMat) return srcMat;
      const mat = srcMat.clone();
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uWindTime = uniformTime;
        shader.vertexShader =
          `uniform float uWindTime;\n` +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            float windWeight = smoothstep(0.16, 1.55, position.y);
            float ph = uWindTime * 1.45 + position.x * 1.6 + position.z * 1.3;
            transformed.x += sin(ph) * ${swayAmp.toFixed(4)} * windWeight;
            transformed.z += cos(ph * 0.85) * ${(swayAmp * 0.72).toFixed(4)} * windWeight;`
          );
      };
      return mat;
    });
    m.material = Array.isArray(m.material) ? clonedMats : clonedMats[0]!;
  });
}

/**
 * Creates a crisp radial gradient CanvasTexture for realistic soft grounded Contact Shadows.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0.0, 'rgba(18, 28, 22, 0.56)');
  grad.addColorStop(0.55, 'rgba(18, 28, 22, 0.25)');
  grad.addColorStop(1.0, 'rgba(18, 28, 22, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
