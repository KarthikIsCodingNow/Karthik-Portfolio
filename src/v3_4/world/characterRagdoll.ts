import * as THREE from 'three';

interface ArticulatedJointState {
  bone: THREE.Object3D;
  massKg: number;
  maxFlexX: [number, number];
  maxTwistY: [number, number];
  maxBendZ: [number, number];
  stiff: number;
  damp: number;
  euler: THREE.Vector3; // local joint offset (rad)
  angVel: THREE.Vector3; // rad/s
  lastDeltaInv: THREE.Quaternion;
  hasDelta: boolean;
}

export interface RagdollStepState {
  vel: { x: number; y: number; z: number };
  yaw: number;
  grounded: boolean;
  sitting: boolean;
  jetpackThrottle: number;
  ragdollBlend: number; // 0..1 physics-driven ragdoll influence vs animated control
  time: number;
}

/**
 * Multi-Body Articulated Character Ragdoll & Secondary Motion Solver:
 * - Simulates coupled torso, head, scarf, upper/lower arms & upper/lower legs
 *   with realistic mass distribution, angular joint cone limits, velocity damping,
 *   jetpack nozzle recoil/lean, hard-impact tumble, and zero-snap blend recovery.
 */
export class ArticulatedCharacterRagdoll {
  private joints = new Map<string, ArticulatedJointState>();
  private root: THREE.Object3D;
  private prevVel = new THREE.Vector3();
  private prevYaw = 0;
  private initialized = false;
  private _tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ');
  private _tmpQuat = new THREE.Quaternion();

  constructor(playerRoot: THREE.Object3D) {
    this.root = playerRoot;

    // Anatomical segment mass distribution (total articulated upper/lower inertia),
    // spring stiffness, damping, and anatomical rotational joint limits (rad)
    const specs: Array<
      [
        string,
        number,
        [number, number],
        [number, number],
        [number, number],
        number,
        number
      ]
    > = [
      ['Hips', 18.0, [-0.55, 0.55], [-0.35, 0.35], [-0.45, 0.45], 98, 12],
      ['Spine', 12.0, [-0.45, 0.65], [-0.45, 0.45], [-0.42, 0.42], 90, 12],
      ['Chest', 14.0, [-0.50, 0.60], [-0.48, 0.48], [-0.42, 0.42], 96, 13],
      ['Head', 5.2, [-0.62, 0.55], [-0.72, 0.72], [-0.48, 0.48], 105, 11],
      ['ScarfTip', 0.45, [-1.25, 0.85], [-0.85, 0.85], [-1.10, 1.10], 78, 7.2],
      ['UpperArm_L', 2.4, [-1.35, 1.15], [-0.75, 0.75], [-1.05, 0.55], 76, 8.8],
      ['UpperArm_R', 2.4, [-1.35, 1.15], [-0.75, 0.75], [-0.55, 1.05], 76, 8.8],
      ['Forearm_L', 1.6, [-1.45, 0.25], [-0.45, 0.45], [-0.45, 0.45], 88, 9.2],
      ['Forearm_R', 1.6, [-1.45, 0.25], [-0.45, 0.45], [-0.45, 0.45], 88, 9.2],
      ['Thigh_L', 7.5, [-1.15, 0.78], [-0.42, 0.42], [-0.65, 0.35], 94, 11.5],
      ['Thigh_R', 7.5, [-1.15, 0.78], [-0.42, 0.42], [-0.35, 0.65], 94, 11.5],
      ['Shin_L', 4.6, [-0.18, 1.48], [-0.25, 0.25], [-0.25, 0.25], 102, 11.0],
      ['Shin_R', 4.6, [-0.18, 1.48], [-0.25, 0.25], [-0.25, 0.25], 102, 11.0],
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

    for (const [name, massKg, maxFlexX, maxTwistY, maxBendZ, stiff, damp] of specs) {
      const candidates = boneAliases[name] ?? [name];
      let bone: THREE.Object3D | undefined;
      for (const cand of candidates) {
        const found = playerRoot.getObjectByName(cand);
        if (found) {
          bone = found;
          break;
        }
      }
      if (bone) {
        this.joints.set(name, {
          bone,
          massKg,
          maxFlexX,
          maxTwistY,
          maxBendZ,
          stiff,
          damp,
          euler: new THREE.Vector3(),
          angVel: new THREE.Vector3(),
          lastDeltaInv: new THREE.Quaternion(),
          hasDelta: false,
        });
      }
    }
  }

  public getJointNames(): string[] {
    return Array.from(this.joints.keys());
  }

  /**
   * Applies directional collision/explosion/landing impulse distributed realistically by segment mass.
   */
  public applyCollisionImpulse(
    worldImpulseY: number,
    worldImpulseLat = 0,
    tumbleBias = 1.0
  ): void {
    const dir = (idx: number) => (idx % 2 === 0 ? 1 : -1);
    let i = 0;
    for (const [name, j] of this.joints.entries()) {
      const scale = Math.min(1.8, 3.6 / Math.max(0.5, j.massKg));
      const kickY = worldImpulseY * scale * 0.45 * tumbleBias;
      const kickLat = worldImpulseLat * scale * 0.65;
      if (name === 'Head' || name === 'Chest' || name === 'Spine') {
        j.angVel.x += kickY * 0.9;
        j.angVel.z += dir(i) * kickLat * 0.55;
      } else if (name.includes('Arm')) {
        j.angVel.x += dir(i) * kickY * 1.45;
        j.angVel.z += (name.endsWith('_L') ? 1 : -1) * Math.abs(kickY) * 1.1;
      } else if (name.includes('Thigh') || name.includes('Shin')) {
        j.angVel.x += dir(i) * kickY * 1.15;
      } else {
        j.angVel.x += kickY * 0.5;
        j.angVel.z += dir(i) * Math.abs(kickY) * 0.7;
      }
      i++;
    }
  }

  /** Strip prior procedural ragdoll offsets cleanly before AnimationMixer evaluates keyframed tracks */
  public preMixer(): void {
    for (const j of this.joints.values()) {
      if (j.hasDelta) {
        j.bone.quaternion.multiply(j.lastDeltaInv);
        j.hasDelta = false;
      }
    }
  }

  public postMixer(dt: number, state: RagdollStepState): void {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    void this.root;
    if (!this.initialized) {
      this.prevVel.set(state.vel.x, state.vel.y, state.vel.z);
      this.prevYaw = state.yaw;
      this.initialized = true;
      return;
    }

    const ax = (state.vel.x - this.prevVel.x) / safeDt;
    const ay = (state.vel.y - this.prevVel.y) / safeDt;
    const az = (state.vel.z - this.prevVel.z) / safeDt;
    this.prevVel.set(state.vel.x, state.vel.y, state.vel.z);

    let dYaw = state.yaw - this.prevYaw;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    const yawRate = THREE.MathUtils.clamp(dYaw / safeDt, -12, 12);
    this.prevYaw = state.yaw;

    const sinY = Math.sin(state.yaw);
    const cosY = Math.cos(state.yaw);
    const localFwdAcc = THREE.MathUtils.clamp(ax * sinY + az * cosY, -34, 34);
    const localSideAcc = THREE.MathUtils.clamp(ax * cosY - az * sinY, -34, 34);
    const clampedAy = THREE.MathUtils.clamp(ay, -42, 42);

    const hSpeed = Math.hypot(state.vel.x, state.vel.z);
    const airSpeed = state.grounded ? 0 : Math.hypot(state.vel.x, state.vel.y, state.vel.z);
    const rag = THREE.MathUtils.clamp(state.ragdollBlend, 0, 1);
    const fallFlail = !state.grounded && !state.sitting && state.jetpackThrottle < 0.08 && state.vel.y < -1.8 ? 1.0 : 0.0;

    const wA = Math.sin(state.time * 12.5);
    const wB = Math.cos(state.time * 10.2);

    const tgtFor = (name: string): [number, number, number] => {
      switch (name) {
        case 'Hips':
          return [-clampedAy * 0.008 + rag * 0.25 * wA, yawRate * 0.015, localSideAcc * 0.008 + rag * 0.22 * wB];
        case 'Spine':
          return [localFwdAcc * 0.011 - clampedAy * 0.010 + rag * 0.36 * wB, -yawRate * 0.03, -localSideAcc * 0.012 + rag * 0.30 * wA];
        case 'Chest':
          return [localFwdAcc * 0.012 - clampedAy * 0.011 + rag * 0.38 * wA - state.jetpackThrottle * 0.12, -yawRate * 0.035, -localSideAcc * 0.014 + rag * 0.28 * wB];
        case 'Head':
          return [-localFwdAcc * 0.010 + clampedAy * 0.011 - state.vel.y * 0.015 + rag * 0.48 * wB, yawRate * 0.05, localSideAcc * 0.011 + rag * 0.42 * wA];
        case 'ScarfTip':
          return [
            -0.08 * hSpeed - state.jetpackThrottle * 0.45 - fallFlail * 0.55 + Math.sin(state.time * (9 + airSpeed * 1.4)) * (0.06 + airSpeed * 0.035),
            Math.cos(state.time * (7 + airSpeed)) * (0.05 + airSpeed * 0.03),
            -yawRate * 0.08 + Math.sin(state.time * 10.5) * (0.08 + rag * 0.45),
          ];
        case 'UpperArm_L':
          return [(fallFlail * 0.52 + rag * 0.78) * wA - clampedAy * 0.012, yawRate * 0.025, fallFlail * 0.35 + rag * 0.55 * wB + state.jetpackThrottle * 0.14];
        case 'UpperArm_R':
          return [-(fallFlail * 0.52 + rag * 0.78) * wA - clampedAy * 0.012, yawRate * 0.025, -fallFlail * 0.35 - rag * 0.55 * wB - state.jetpackThrottle * 0.14];
        case 'Forearm_L':
          return [-clampedAy * 0.014 + (fallFlail * 0.42 + rag * 0.75) * wB, 0, 0.16 * fallFlail + rag * 0.50 * wA];
        case 'Forearm_R':
          return [-clampedAy * 0.014 - (fallFlail * 0.42 + rag * 0.75) * wB, 0, -0.16 * fallFlail - rag * 0.50 * wA];
        case 'Thigh_L':
          return [state.sitting ? 0.02 * Math.sin(state.time * 1.4) : (fallFlail * 0.30 + rag * 0.60) * wA, 0, rag * 0.30 * wB];
        case 'Thigh_R':
          return [state.sitting ? -0.02 * Math.sin(state.time * 1.4) : -(fallFlail * 0.30 + rag * 0.60) * wA, 0, -rag * 0.30 * wB];
        case 'Shin_L':
          return [state.sitting ? 0.04 * Math.sin(state.time * 1.6) : -clampedAy * 0.012 + (fallFlail * 0.42 + rag * 0.72) * wB, 0, 0];
        case 'Shin_R':
          return [state.sitting ? -0.04 * Math.sin(state.time * 1.6) : -clampedAy * 0.012 - (fallFlail * 0.42 + rag * 0.72) * wB, 0, 0];
        default:
          return [0, 0, 0];
      }
    };

    for (const [name, j] of this.joints.entries()) {
      const [tx, ty, tz] = tgtFor(name);
      // Soften spring recovery proportionally during active ragdoll so limbs feel genuinely weighty & fluid!
      const springScale = THREE.MathUtils.lerp(state.grounded ? 1.0 : 0.75, 0.28, rag);
      const dampScale = THREE.MathUtils.lerp(1.0, 0.52, rag);
      const k = j.stiff * springScale;
      const d = j.damp * dampScale;

      j.angVel.x += (k * (tx - j.euler.x) - d * j.angVel.x) * safeDt;
      j.angVel.y += (k * (ty - j.euler.y) - d * j.angVel.y) * safeDt;
      j.angVel.z += (k * (tz - j.euler.z) - d * j.angVel.z) * safeDt;

      j.euler.x = THREE.MathUtils.clamp(j.euler.x + j.angVel.x * safeDt, j.maxFlexX[0], j.maxFlexX[1]);
      j.euler.y = THREE.MathUtils.clamp(j.euler.y + j.angVel.y * safeDt, j.maxTwistY[0], j.maxTwistY[1]);
      j.euler.z = THREE.MathUtils.clamp(j.euler.z + j.angVel.z * safeDt, j.maxBendZ[0], j.maxBendZ[1]);

      this._tmpEuler.set(j.euler.x, j.euler.y, j.euler.z);
      this._tmpQuat.setFromEuler(this._tmpEuler);
      j.bone.quaternion.multiply(this._tmpQuat);
      j.lastDeltaInv.copy(this._tmpQuat).invert();
      j.hasDelta = true;
    }
  }
}
