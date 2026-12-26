import RAPIER from '@dimforge/rapier3d-compat';
import {
  OCEAN_Y,
  POCKET_BOUNDS,
  POCKET_ISLANDS,
  POCKET_PROP_COLLIDERS,
  POCKET_SPAWN,
  sampleIslandHullVertices,
  type IslandDef,
} from './pocketWorldData.ts';

// Bitmask Collision Groups (16-bit membership << 16 | 16-bit filter)
const GRP_PLAYER = 0x0001;
const GRP_ISLAND = 0x0002;
const GRP_PROP = 0x0004;

const FILTER_PLAYER = (GRP_PLAYER << 16) | (GRP_ISLAND | GRP_PROP);
const FILTER_ISLAND = (GRP_ISLAND << 16) | GRP_PLAYER;
const FILTER_PROP = (GRP_PROP << 16) | GRP_PLAYER;

export interface IslandPhysicsState {
  def: IslandDef;
  rb: RAPIER.RigidBody;
  topCollider: RAPIER.Collider;
  /** Latest physics pose (interpolated smoothly for render sync) */
  pos: { x: number; y: number; z: number };
  quat: { x: number; y: number; z: number; w: number };
  angVel: { x: number; y: number; z: number };
  /** Real physical per-thruster lift outputs normalized to resting hover (1.0 = hover) */
  thrusterNormalized: [number, number, number, number];
  /** PID integral accumulators (counteract player standing weight smoothly with anti-windup) */
  intY: number;
  intPitchX: number;
  intRollZ: number;
  /** Live controller diagnostics & landing response telemetry */
  hoverErrorY: number;
  verticalVel: number;
  totalRequiredLift: number;
  weightN: number;
  landingLoadN: number;
  angularDemand: { tauX: number; tauZ: number };
  /** Instantaneous peak dip & tilt telemetry for tests/HUD */
  lastLandingDip: number;
  lastLandingTiltDeg: number;
}

export interface PlayerPhysicsSnapshot {
  pos: { x: number; y: number; z: number };
  footY: number;
  vel: { x: number; y: number; z: number };
  grounded: boolean;
  standingIslandId: string | null;
  jetpackThrottle: number;
  justLanded: boolean;
  justLandedSpeed: number;
  hitOcean: boolean;
  splashX: number;
  splashZ: number;
  recovered: boolean;
}

function rotateVecByQuat(
  q: { x: number; y: number; z: number; w: number },
  v: { x: number; y: number; z: number }
): { x: number; y: number; z: number } {
  const tx = 2 * (q.y * v.z - q.z * v.y);
  const ty = 2 * (q.z * v.x - q.x * v.z);
  const tz = 2 * (q.x * v.y - q.y * v.x);
  return {
    x: v.x + q.w * tx + (q.y * tz - q.z * ty),
    y: v.y + q.w * ty + (q.z * tx - q.x * tz),
    z: v.z + q.w * tz + (q.x * ty - q.y * tx),
  };
}

let rapierReadyPromise: Promise<void> | null = null;
export function ensureRapierInitialized(): Promise<void> {
  if (!rapierReadyPromise) {
    rapierReadyPromise = RAPIER.init();
  }
  return rapierReadyPromise;
}

/**
 * Authoritative Fixed-Timestep 60Hz Rapier 3D Physics Simulation for Portfolio V3.4 Six Islands:
 * - Dynamic Rigid Body for the Player (CapsuleCollider, CCD, continuous force-based Space jetpack, WASD air steering & drag)
 * - 6 Independent Dynamic Rigid Bodies for the Floating Islands (convex hull colliders matching sculpted Blender islands)
 * - Real 4-thruster underside lift (`addForceAtPoint`) with PD altitude/roll/pitch/yaw hover stabilization
 * - True solver momentum transfer on landing: dips, off-center angular tilt wobble, thruster compensation & damped recovery
 */
export class RapierSixIslandsSimulation {
  public static readonly FIXED_DT = 1 / 60;
  public static readonly GRAVITY = -18.0;
  public static readonly PLAYER_HALF_HEIGHT = 0.38;
  public static readonly PLAYER_RADIUS = 0.34;
  public static readonly PLAYER_FOOT_OFFSET = 0.72; // halfHeight + radius

  public readonly world: RAPIER.World;
  public readonly playerRb: RAPIER.RigidBody;
  public readonly playerCollider: RAPIER.Collider;
  public readonly islands: IslandPhysicsState[] = [];

  private accumulator = 0;
  private simTime = 0;
  private prevGrounded = false;
  private maxAirDownSpeed = 0;

  // Interpolated render state between previous and current fixed physics ticks
  private prevPlayerPos: { x: number; y: number; z: number } = { x: POCKET_SPAWN.x, y: POCKET_SPAWN.y + RapierSixIslandsSimulation.PLAYER_FOOT_OFFSET, z: POCKET_SPAWN.z };
  private currPlayerPos: { x: number; y: number; z: number } = { x: POCKET_SPAWN.x, y: POCKET_SPAWN.y + RapierSixIslandsSimulation.PLAYER_FOOT_OFFSET, z: POCKET_SPAWN.z };
  private islandPrevPose: Array<{ pos: { x: number; y: number; z: number }; quat: { x: number; y: number; z: number; w: number } }> = [];
  private islandCurrPose: Array<{ pos: { x: number; y: number; z: number }; quat: { x: number; y: number; z: number; w: number } }> = [];

  private lastSafePos: { x: number; y: number; z: number } = { x: POCKET_SPAWN.x, y: POCKET_SPAWN.y + 0.9, z: POCKET_SPAWN.z };
  private playerGroundProbe: RAPIER.Capsule;
  private oceanSplashTriggeredThisFall = false;

  constructor(islandSubset: IslandDef[] = POCKET_ISLANDS) {
    this.world = new RAPIER.World({ x: 0.0, y: RapierSixIslandsSimulation.GRAVITY, z: 0.0 });
    this.world.integrationParameters.numSolverIterations = 8;

    // 1. Dynamic Player Rigid Body (upright rotational constraints + CCD + realistic mass)
    const pBodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(POCKET_SPAWN.x, POCKET_SPAWN.y + RapierSixIslandsSimulation.PLAYER_FOOT_OFFSET, POCKET_SPAWN.z)
      .enabledRotations(false, false, false)
      .setCcdEnabled(true)
      .setLinearDamping(0.06);
    this.playerRb = this.world.createRigidBody(pBodyDesc);

    const pColDesc = RAPIER.ColliderDesc.capsule(
      RapierSixIslandsSimulation.PLAYER_HALF_HEIGHT,
      RapierSixIslandsSimulation.PLAYER_RADIUS
    )
      .setMass(7.0)
      .setFriction(0.85)
      .setRestitution(0.0)
      .setCollisionGroups(FILTER_PLAYER);
    this.playerCollider = this.world.createCollider(pColDesc, this.playerRb);
    this.playerGroundProbe = new RAPIER.Capsule(0.32, 0.30);

    // 2. Dynamic Floating Island Rigid Bodies + Accurate Convex Hulls + Attached Prop Colliders
    for (let idx = 0; idx < islandSubset.length; idx++) {
      const def = islandSubset[idx]!;
      const rbDesc = RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(def.cx, def.y, def.cz)
        .setCcdEnabled(true)
        .setLinearDamping(0.24)
        .setAngularDamping(1.15);
      const rb = this.world.createRigidBody(rbDesc);

      const { topVerts, rockVerts } = sampleIslandHullVertices(def.rx, def.rz, def.thickness, def.seed);
      const topDesc = RAPIER.ColliderDesc.convexHull(topVerts)!
        .setDensity(1.75)
        .setFriction(0.95)
        .setRestitution(0.0)
        .setCollisionGroups(FILTER_ISLAND);
      const topCollider = this.world.createCollider(topDesc, rb);

      const rockDesc = RAPIER.ColliderDesc.convexHull(rockVerts)!
        .setDensity(0.55)
        .setFriction(0.55)
        .setRestitution(0.0)
        .setCollisionGroups(FILTER_ISLAND);
      this.world.createCollider(rockDesc, rb);

      // Attach solid decorative obstacles directly onto the island's RigidBody
      for (const prop of POCKET_PROP_COLLIDERS) {
        if (prop.islandId !== def.id) continue;
        const propDesc = RAPIER.ColliderDesc.cylinder(prop.height * 0.5, prop.radius)
          .setTranslation(prop.localX, prop.height * 0.5, prop.localZ)
          .setDensity(0.01)
          .setFriction(0.2)
          .setCollisionGroups(FILTER_PROP);
        this.world.createCollider(propDesc, rb);
      }

      const initPos = { x: def.cx, y: def.y, z: def.cz };
      const initQuat = { x: 0, y: 0, z: 0, w: 1 };
      this.islands.push({
        def,
        rb,
        topCollider,
        pos: { ...initPos },
        quat: { ...initQuat },
        angVel: { x: 0, y: 0, z: 0 },
        thrusterNormalized: [1.0, 1.0, 1.0, 1.0],
        intY: 0,
        intPitchX: 0,
        intRollZ: 0,
        hoverErrorY: 0,
        verticalVel: 0,
        totalRequiredLift: 0,
        weightN: rb.mass() * Math.abs(RapierSixIslandsSimulation.GRAVITY),
        landingLoadN: 0,
        angularDemand: { tauX: 0, tauZ: 0 },
        lastLandingDip: 0,
        lastLandingTiltDeg: 0,
      });
      this.islandPrevPose.push({ pos: { ...initPos }, quat: { ...initQuat } });
      this.islandCurrPose.push({ pos: { ...initPos }, quat: { ...initQuat } });
    }
  }

  private detectPlayerGrounded(): { grounded: boolean; islandId: string | null } {
    const p = this.playerRb.translation();
    const vel = this.playerRb.linvel();
    if (vel.y > 4.2) return { grounded: false, islandId: null };

    // Cast tight foot probe downward excluding player's own rigid body
    const hit = this.world.castShape(
      { x: p.x, y: p.y - 0.10, z: p.z },
      { x: 0, y: 0, z: 0, w: 1 },
      { x: 0, y: -1, z: 0 },
      this.playerGroundProbe,
      0.0,
      0.16,
      true,
      undefined,
      undefined,
      this.playerCollider,
      this.playerRb,
      (col) => (col.collisionGroups() & 0xffff0000) >>> 16 === GRP_ISLAND
    );

    if (!hit) return { grounded: false, islandId: null };
    const matched = this.islands.find((i) => i.topCollider.handle === hit.collider.handle);
    return { grounded: true, islandId: matched?.def.id ?? null };
  }

  private applyIslandThrusterStabilization(island: IslandPhysicsState, phaseIdx: number): void {
    const rb = island.rb;
    const mass = rb.mass();
    const gravityMag = Math.abs(RapierSixIslandsSimulation.GRAVITY);
    const weight = mass * gravityMag;

    rb.resetForces(true);
    rb.resetTorques(true);

    const p = rb.translation();
    const q = rb.rotation();
    const vel = rb.linvel();
    const ang = rb.angvel();

    const up = rotateVecByQuat(q, { x: 0, y: 1, z: 0 });
    const fwd = rotateVecByQuat(q, { x: 0, y: 0, z: 1 });

    // Subtle organic hover shimmer even when nobody is standing on the island (~1.2% of weight)
    const idleBreath = mass * 0.24 * Math.sin(this.simTime * 1.15 + phaseIdx * 1.3);

    // 1. Vertical PID Altitude Hover Controller:
    // Smoothly compensates island weight + resting/impact player load via anti-windup integral term
    const errY = island.def.y - p.y;
    island.intY = Math.max(-0.55, Math.min(0.55, island.intY + errY * RapierSixIslandsSimulation.FIXED_DT));
    const totalLift = Math.max(
      0.08 * weight,
      Math.min(3.6 * weight, weight + mass * (28.0 * errY + 17.5 * island.intY - 5.4 * vel.y) + idleBreath)
    );

    // 2. Horizontal X/Z Station-Keeping Restoring Force
    const fx = mass * (20.0 * (island.def.cx - p.x) - 5.8 * vel.x);
    const fz = mass * (20.0 * (island.def.cz - p.z) - 5.8 * vel.z);
    rb.addForce({ x: fx, y: 0, z: fz }, true);

    // 3. Roll & Pitch PID Error Torques + Differential Distribution across all 4 Underside Thrusters
    const errPitchX = -up.z;
    const errRollZ = up.x;
    const yawErrY = -fwd.x;

    island.intPitchX = Math.max(-0.28, Math.min(0.28, island.intPitchX + errPitchX * RapierSixIslandsSimulation.FIXED_DT));
    island.intRollZ = Math.max(-0.28, Math.min(0.28, island.intRollZ + errRollZ * RapierSixIslandsSimulation.FIXED_DT));

    const desTauX = mass * (118.0 * errPitchX + 30.0 * island.intPitchX - 24.0 * ang.x);
    const desTauZ = mass * (118.0 * errRollZ + 30.0 * island.intRollZ - 24.0 * ang.z);
    const desTauY = mass * (26.0 * yawErrY - 8.5 * ang.y);
    rb.addTorque({ x: 0, y: desTauY, z: 0 }, true);

    const thrusters = island.def.thrusters;
    const sumLever2 = thrusters.reduce((acc, t) => acc + t.x * t.x + t.z * t.z, 0) || 1;
    const baseQuarter = totalLift * 0.25;

    for (let k = 0; k < 4; k++) {
      const localT = thrusters[k]!;
      // (localX, 0, localZ) x upY(0, 1, 0) = (-localZ, 0, +localX)
      const diffLift = (-localT.z * desTauX + localT.x * desTauZ) / (sumLever2 * 0.5);
      const fk = Math.max(0.05 * weight, Math.min(1.4 * weight, baseQuarter + diffLift));
      const worldRelT = rotateVecByQuat(q, localT);
      const worldT = { x: p.x + worldRelT.x, y: p.y + worldRelT.y, z: p.z + worldRelT.z };
      rb.addForceAtPoint({ x: up.x * fk, y: up.y * fk, z: up.z * fk }, worldT, true);
      island.thrusterNormalized[k] = fk / (weight * 0.25);
    }

    // Track hover telemetry, landing load & angular demand for physics-driven exhaust & dev diagnostics
    island.hoverErrorY = errY;
    island.verticalVel = vel.y;
    island.totalRequiredLift = totalLift;
    island.weightN = weight;
    island.landingLoadN = Math.max(0, totalLift - weight);
    island.angularDemand = { tauX: desTauX, tauZ: desTauZ };
    const curDip = Math.max(0, island.def.y - p.y);
    const tiltRad = Math.acos(Math.max(-1, Math.min(1, up.y)));
    const tiltDeg = (tiltRad * 180) / Math.PI;
    island.lastLandingDip = Math.max(island.lastLandingDip * 0.985, curDip);
    island.lastLandingTiltDeg = Math.max(island.lastLandingTiltDeg * 0.985, tiltDeg);
    island.angVel = { x: ang.x, y: ang.y, z: ang.z };

    // Catastrophic Emergency Safety Guard (only fires if an island somehow tilts > 42 deg or drifts > 4m)
    if (tiltDeg > 42 || Math.hypot(p.x - island.def.cx, p.y - island.def.y, p.z - island.def.cz) > 4.0) {
      rb.setAngvel({ x: ang.x * 0.5, y: ang.y * 0.5, z: ang.z * 0.5 }, true);
    }
  }

  private applyPlayerJetpackForces(
    wishMoveX: number,
    wishMoveZ: number,
    thrustHeld: boolean,
    grounded: boolean,
    freezePlayer: boolean,
    cursorTargetVy?: number
  ): number {
    const rb = this.playerRb;
    const mass = rb.mass();
    const g = Math.abs(RapierSixIslandsSimulation.GRAVITY);
    const p = rb.translation();
    const v = rb.linvel();

    rb.resetForces(true);

    if (freezePlayer) {
      rb.setLinvel({ x: 0, y: Math.min(0, v.y), z: 0 }, true);
      return 0;
    }

    // 1. Force-Based Horizontal Movement with Genuine Momentum & Air Steering
    if (grounded) {
      const targetVx = wishMoveX * 5.4;
      const targetVz = wishMoveZ * 5.4;
      const fx = mass * ((targetVx - v.x) * 15.5);
      const fz = mass * ((targetVz - v.z) * 15.5);
      rb.addForce({ x: fx, y: 0, z: fz }, true);
    } else {
      // Airborne momentum-based jetpack steering: force acceleration - aerodynamic drag
      const steerAccel = 30.0;
      const airDrag = 3.25;
      const fx = mass * (wishMoveX * steerAccel - v.x * airDrag);
      const fz = mass * (wishMoveZ * steerAccel - v.z * airDrag);
      rb.addForce({ x: fx, y: 0, z: fz }, true);
    }

    // 2. Soft Playable World-Bounds Force Cushion (never abrupt teleporting!)
    if (p.x < POCKET_BOUNDS.minX) rb.addForce({ x: mass * 35 * (POCKET_BOUNDS.minX - p.x), y: 0, z: 0 }, true);
    if (p.x > POCKET_BOUNDS.maxX) rb.addForce({ x: mass * 35 * (POCKET_BOUNDS.maxX - p.x), y: 0, z: 0 }, true);
    if (p.z < POCKET_BOUNDS.minZ) rb.addForce({ x: 0, y: 0, z: mass * 35 * (POCKET_BOUNDS.minZ - p.z) }, true);
    if (p.z > POCKET_BOUNDS.maxZ) rb.addForce({ x: 0, y: 0, z: mass * 35 * (POCKET_BOUNDS.maxZ - p.z) }, true);

    // 3. Continuous Spacebar Jetpack Thrust Force OR Level-Cruising Cursor Altitude Hold
    let throttle = 0;
    if (cursorTargetVy !== undefined) {
      const ceilingFade = Math.max(0.0, Math.min(1.0, (POCKET_BOUNDS.maxY - p.y) / 2.2));
      const accelNeeded = Math.max(-g * 0.45, Math.min(15.5, (cursorTargetVy - v.y) * 7.2));
      const upwardForce = Math.max(0, mass * (g + accelNeeded) * ceilingFade);
      rb.addForce({ x: 0, y: upwardForce, z: 0 }, true);
      throttle = Math.max(0.18, Math.min(1.0, (g + accelNeeded) / (g + 15.5)));
    } else if (thrustHeld) {
      const maxAscent = 7.6;
      const ascentScale = Math.max(0.28, Math.min(1.0, (maxAscent - v.y) / 2.2));
      const ceilingFade = Math.max(0.0, Math.min(1.0, (POCKET_BOUNDS.maxY - p.y) / 2.5));
      const upwardForce = mass * (g + 16.8) * ascentScale * ceilingFade;
      rb.addForce({ x: 0, y: upwardForce, z: 0 }, true);
      throttle = Math.max(0.25, ascentScale * ceilingFade);
    } else if (!grounded) {
      const footY = p.y - RapierSixIslandsSimulation.PLAYER_FOOT_OFFSET;
      if (footY <= OCEAN_Y) {
        rb.addForce(
          {
            x: -mass * v.x * 5.2,
            y: mass * (9.5 - v.y * 4.5),
            z: -mass * v.z * 5.2,
          },
          true
        );
      } else if (v.y < -13.0) {
        rb.addForce({ x: 0, y: mass * (-13.0 - v.y) * 8.0, z: 0 }, true);
      }
    }

    return throttle;
  }

  public triggerSingleJump(): boolean {
    const gState = this.detectPlayerGrounded();
    if (!gState.grounded) return false;
    const v = this.playerRb.linvel();
    this.playerRb.setLinvel({ x: v.x, y: 7.4, z: v.z }, true);
    return true;
  }

  public step(
    dt: number,
    wishMoveX: number,
    wishMoveZ: number,
    thrustHeld: boolean,
    freezePlayer: boolean,
    krakenRescueActive = false,
    cursorTargetVy?: number
  ): PlayerPhysicsSnapshot {
    const clampedDt = Math.min(dt, 0.05);
    this.accumulator += clampedDt;

    let throttle = 0;
    let justLanded = false;
    let justLandedSpeed = 0;
    let recovered = false;
    let hitOcean = false;
    let splashX = 0;
    let splashZ = 0;

    while (this.accumulator >= RapierSixIslandsSimulation.FIXED_DT) {
      this.accumulator -= RapierSixIslandsSimulation.FIXED_DT;
      this.simTime += RapierSixIslandsSimulation.FIXED_DT;

      // Save pre-step transforms for render interpolation
      const cp = this.playerRb.translation();
      this.prevPlayerPos = { x: cp.x, y: cp.y, z: cp.z };
      for (let i = 0; i < this.islands.length; i++) {
        const ir = this.islands[i]!.rb;
        const p = ir.translation();
        const q = ir.rotation();
        this.islandPrevPose[i] = { pos: { x: p.x, y: p.y, z: p.z }, quat: { x: q.x, y: q.y, z: q.z, w: q.w } };
      }

      const preGround = this.detectPlayerGrounded();
      if (!preGround.grounded) {
        this.maxAirDownSpeed = Math.max(this.maxAirDownSpeed, -this.playerRb.linvel().y);
      }

      // Apply Forces to Dynamic Islands & Dynamic Player Body
      for (let i = 0; i < this.islands.length; i++) {
        this.applyIslandThrusterStabilization(this.islands[i]!, i);
      }
      throttle = this.applyPlayerJetpackForces(
        wishMoveX,
        wishMoveZ,
        thrustHeld && !krakenRescueActive,
        preGround.grounded,
        freezePlayer || krakenRescueActive,
        krakenRescueActive ? undefined : cursorTargetVy
      );

      // Step Authoritative Rapier Solver
      this.world.step();

      const postP = this.playerRb.translation();
      this.currPlayerPos = { x: postP.x, y: postP.y, z: postP.z };
      for (let i = 0; i < this.islands.length; i++) {
        const ir = this.islands[i]!.rb;
        const p = ir.translation();
        const q = ir.rotation();
        this.islandCurrPose[i] = { pos: { x: p.x, y: p.y, z: p.z }, quat: { x: q.x, y: q.y, z: q.z, w: q.w } };
      }

      const postGround = this.detectPlayerGrounded();
      if (postGround.grounded && !this.prevGrounded && this.maxAirDownSpeed > 1.2) {
        justLanded = true;
        justLandedSpeed = this.maxAirDownSpeed;
        this.maxAirDownSpeed = 0;
      } else if (postGround.grounded) {
        this.maxAirDownSpeed = 0;
        this.oceanSplashTriggeredThisFall = false;
        const standIsl = this.islands.find((is) => is.def.id === postGround.islandId);
        if (standIsl) {
          this.lastSafePos = {
            x: standIsl.def.cx,
            y: standIsl.def.y + RapierSixIslandsSimulation.PLAYER_FOOT_OFFSET + 0.3,
            z: standIsl.def.cz + 1.15,
          };
        }
      }
      this.prevGrounded = postGround.grounded;

      // Detect entering visible ocean plane (OCEAN_Y = -3.65) so V3_4App spawns foam ripples + droplets
      if (postP.y - RapierSixIslandsSimulation.PLAYER_FOOT_OFFSET <= OCEAN_Y && !this.oceanSplashTriggeredThisFall) {
        this.oceanSplashTriggeredThisFall = true;
        hitOcean = true;
        splashX = postP.x;
        splashZ = postP.z;
      }

      // Deep extreme void failsafe (only triggers if kraken rescue isn't actively carrying player)
      if (!krakenRescueActive && postP.y < POCKET_BOUNDS.minY - 2.5) {
        this.playerRb.setTranslation(this.lastSafePos, true);
        this.playerRb.setLinvel({ x: 0, y: 0, z: 0 }, true);
        this.prevPlayerPos = { ...this.lastSafePos };
        this.currPlayerPos = { ...this.lastSafePos };
        this.maxAirDownSpeed = 0;
        this.oceanSplashTriggeredThisFall = false;
        recovered = true;
      }
    }

    // Smooth Render Pose Interpolation (`alpha = accumulator / FIXED_DT`)
    const alpha = Math.max(0, Math.min(1, this.accumulator / RapierSixIslandsSimulation.FIXED_DT));
    const lerp = (a: number, b: number) => a + (b - a) * alpha;

    for (let i = 0; i < this.islands.length; i++) {
      const prev = this.islandPrevPose[i]!;
      const curr = this.islandCurrPose[i]!;
      const isl = this.islands[i]!;
      isl.pos.x = lerp(prev.pos.x, curr.pos.x);
      isl.pos.y = lerp(prev.pos.y, curr.pos.y);
      isl.pos.z = lerp(prev.pos.z, curr.pos.z);
      // Short-arc NLERP for smooth orientation interpolation
      const dot =
        prev.quat.x * curr.quat.x +
        prev.quat.y * curr.quat.y +
        prev.quat.z * curr.quat.z +
        prev.quat.w * curr.quat.w;
      const sign = dot < 0 ? -1 : 1;
      const qx = lerp(prev.quat.x, curr.quat.x * sign);
      const qy = lerp(prev.quat.y, curr.quat.y * sign);
      const qz = lerp(prev.quat.z, curr.quat.z * sign);
      const qw = lerp(prev.quat.w, curr.quat.w * sign);
      const invLen = 1 / (Math.hypot(qx, qy, qz, qw) || 1);
      isl.quat.x = qx * invLen;
      isl.quat.y = qy * invLen;
      isl.quat.z = qz * invLen;
      isl.quat.w = qw * invLen;
    }

    const pos = {
      x: lerp(this.prevPlayerPos.x, this.currPlayerPos.x),
      y: lerp(this.prevPlayerPos.y, this.currPlayerPos.y),
      z: lerp(this.prevPlayerPos.z, this.currPlayerPos.z),
    };
    const vel = this.playerRb.linvel();
    const gState = this.detectPlayerGrounded();

    return {
      pos,
      footY: pos.y - RapierSixIslandsSimulation.PLAYER_FOOT_OFFSET,
      vel: { x: vel.x, y: vel.y, z: vel.z },
      grounded: gState.grounded,
      standingIslandId: gState.islandId,
      jetpackThrottle: throttle,
      justLanded,
      justLandedSpeed,
      recovered,
      hitOcean,
      splashX,
      splashZ,
    };
  }

  public setPlayerSitting(sitting: boolean): void {
    this.playerCollider.setSensor(sitting);
    if (sitting) {
      this.playerRb.setLinvel({ x: 0, y: 0, z: 0 }, true);
      this.playerRb.resetForces(true);
    }
  }

  public snapPlayerToBench(x: number, footY: number, z: number): void {
    const p = { x, y: footY + RapierSixIslandsSimulation.PLAYER_FOOT_OFFSET, z };
    this.playerRb.setTranslation(p, true);
    this.playerRb.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.prevPlayerPos = { ...p };
    this.currPlayerPos = { ...p };
    this.maxAirDownSpeed = 0;
    this.oceanSplashTriggeredThisFall = false;
  }

  public dispose(): void {
    this.world.free();
  }
}
