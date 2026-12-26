import * as THREE from 'three';
import { WORLD_BOUNDS, WORLD_CIRCLES, WORLD_COLLIDERS } from '../worldData';

export type GroundSurface = 'grass' | 'stone' | 'wood';

export interface GroundSample {
  height: number;
  surface: GroundSurface;
}

export interface DynamicPropBody {
  id: string;
  mesh: THREE.Object3D;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  halfH: number;
  mass: number;
  rotY: number;
  tiltX: number;
  tiltZ: number;
  swayType?: 'sign' | 'chime' | 'awning';
}

export interface PlayerBodyState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  radius: number;
  grounded: boolean;
  surface: GroundSurface;
}

/**
 * Authoritative 60Hz Fixed-Timestep Game Physics World (Pure TypeScript + Three.js).
 *
 * Technical Evaluation vs Rapier 3D (@dimforge/rapier3d-compat):
 * Installing Rapier adds ~1.9MB WASM initialization + async asset loading & Vite/Node ESM bundler
 * complexity, whereas our village uses a known heightfield, 2 arched bridges, static buildings/fences,
 * swept capsule players/NPCs, and lightweight pushable crates/barrels. A single authoritative
 * fixed-timestep (1/60s) continuous collision + rigid-prop solver keeps simulation 100% deterministic,
 * zero-WASM-overhead, and identical across browser & Node test environments.
 */
export class PhysicsWorld {
  public static readonly FIXED_DT = 1 / 60;
  public static readonly GRAVITY = -26.0;

  private accumulator = 0;
  public dynamicProps: DynamicPropBody[] = [];

  public registerDynamicProp(prop: Omit<DynamicPropBody, 'vx' | 'vy' | 'vz' | 'rotY' | 'tiltX' | 'tiltZ'>): DynamicPropBody {
    const body: DynamicPropBody = {
      ...prop,
      vx: 0,
      vy: 0,
      vz: 0,
      rotY: prop.mesh.rotation.y,
      tiltX: 0,
      tiltZ: 0,
    };
    this.dynamicProps.push(body);
    return body;
  }

  /**
   * Authoritative terrain, bridge arch, portico step & boat ramp elevation sampler.
   */
  public sampleGround(x: number, z: number): GroundSample {
    // 1. Southern Arched Cotswold Stone Bridge (x: -2.0..2.0, z: 17.8..26.2)
    if (Math.abs(x) <= 2.05 && z >= 17.7 && z <= 26.3) {
      const spanT = THREE.MathUtils.clamp((z - 17.7) / 8.6, 0, 1);
      const arch = Math.sin(spanT * Math.PI) * 0.42;
      return { height: arch, surface: 'stone' };
    }

    // 2. Eastern Timber Footbridge (x: 22.1..25.9, z: 17.8..25.2)
    if (x >= 22.1 && x <= 25.9 && z >= 17.8 && z <= 25.2) {
      const spanT = THREE.MathUtils.clamp((z - 17.8) / 7.4, 0, 1);
      const arch = Math.sin(spanT * Math.PI) * 0.28;
      return { height: arch, surface: 'wood' };
    }

    // 3. Wishing Pond Timber Boat Ramp slope (x: 31.6..34.4, z: 5.4..8.2)
    if (x >= 31.6 && x <= 34.4 && z >= 5.4 && z <= 8.2) {
      const rampT = THREE.MathUtils.clamp((x - 31.6) / 2.8, 0, 1);
      return { height: 0.26 * (1 - rampT), surface: 'wood' };
    }

    // 4. Town Hall Entry Steps (x: -1.9..1.9, z: -36.2..-34.2)
    if (Math.abs(x) <= 1.95 && z >= -36.2 && z <= -34.2) {
      const stepT = THREE.MathUtils.clamp((-34.2 - z) / 2.0, 0, 1);
      return { height: stepT * 0.44, surface: 'stone' };
    }

    // 5. Cliff Overlook Stone Pad (x: 43.2..48.8, z: -14.4..-6.6)
    if (x >= 43.2 && x <= 48.8 && z >= -14.4 && z <= -6.6) {
      return { height: 0.12, surface: 'stone' };
    }

    // 6. Surface material hint for audio footsteps & dust
    const inPlaza = Math.hypot(x, z - 2) < 4.7;
    const onNorthAve = Math.abs(x) < 2.2 && z >= -35 && z <= 40;
    const onEastWestLane = Math.abs(z - 4) < 2.0 && x >= -24 && x <= 31;
    const surface: GroundSurface =
      inPlaza || onNorthAve || onEastWestLane ? 'stone' : 'grass';

    return { height: 0, surface };
  }

  /**
   * Static collider check at (x, z, r) against bounds, AABBs, and cylindrical trunks/posts.
   */
  public collidesStaticAt(x: number, z: number, r: number): boolean {
    if (
      x < WORLD_BOUNDS.minX + r ||
      x > WORLD_BOUNDS.maxX - r ||
      z < WORLD_BOUNDS.minZ + r ||
      z > WORLD_BOUNDS.maxZ - r
    ) {
      return true;
    }

    for (const b of WORLD_COLLIDERS) {
      if (x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ) {
        return true;
      }
    }

    for (const c of WORLD_CIRCLES) {
      const minDist = r + c.radius;
      const dx = x - c.x;
      const dz = z - c.z;
      if (dx * dx + dz * dz < minDist * minDist) {
        return true;
      }
    }

    return false;
  }

  /**
   * Swept X/Z movement resolver against static geometry + circular obstacles + pushable dynamic props.
   */
  public moveEntitySwept(
    pos: { x: number; z: number },
    vx: number,
    vz: number,
    dt: number,
    radius: number,
    pushStrength = 0
  ): { blockedX: boolean; blockedZ: boolean; pushedProp: DynamicPropBody | null } {
    const totalDx = vx * dt;
    const totalDz = vz * dt;
    const dist = Math.hypot(totalDx, totalDz);
    if (dist < 1e-6) return { blockedX: false, blockedZ: false, pushedProp: null };

    const steps = Math.max(1, Math.ceil(dist / 0.14));
    const stepX = totalDx / steps;
    const stepZ = totalDz / steps;
    let blockedX = false;
    let blockedZ = false;
    let pushedProp: DynamicPropBody | null = null;

    for (let i = 0; i < steps; i++) {
      const nextX = pos.x + stepX;
      if (!this.collidesStaticAt(nextX, pos.z, radius)) {
        pos.x = nextX;
      } else {
        blockedX = true;
      }

      const nextZ = pos.z + stepZ;
      if (!this.collidesStaticAt(pos.x, nextZ, radius)) {
        pos.z = nextZ;
      } else {
        blockedZ = true;
      }

      // Depenetrate softly from cylindrical trees & posts
      for (const c of WORLD_CIRCLES) {
        const minD = radius + c.radius;
        const dx = pos.x - c.x;
        const dz = pos.z - c.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < minD * minD && dSq > 1e-6) {
          const d = Math.sqrt(dSq);
          const push = minD - d;
          pos.x += (dx / d) * push;
          pos.z += (dz / d) * push;
        }
      }

      // Dynamic rigid prop interaction (crates, barrels, baskets)
      if (pushStrength > 0) {
        for (const prop of this.dynamicProps) {
          if (prop.swayType) continue; // Hanging signs/chimes don't block floor capsule
          const minD = radius + prop.radius;
          const dx = prop.x - pos.x;
          const dz = prop.z - pos.z;
          const dSq = dx * dx + dz * dz;
          if (dSq < minD * minD && dSq > 1e-6) {
            const d = Math.sqrt(dSq);
            const nx = dx / d;
            const nz = dz / d;
            const overlap = minD - d;
            // Split impulse: lighter crates slide cleanly away, heavier barrels push back slightly
            const massRatio = THREE.MathUtils.clamp(1.2 / (prop.mass + 0.6), 0.25, 0.85);
            const propShift = overlap * massRatio;
            if (!this.collidesStaticAt(prop.x + nx * propShift, prop.z + nz * propShift, prop.radius)) {
              prop.x += nx * propShift;
              prop.z += nz * propShift;
            }
            const impulse = (pushStrength * massRatio) / Math.max(0.4, prop.mass);
            prop.vx += nx * impulse * 0.45;
            prop.vz += nz * impulse * 0.45;
            prop.tiltZ -= nx * 0.14;
            prop.tiltX += nz * 0.14;
            pos.x -= nx * (overlap * (1 - massRatio));
            pos.z -= nz * (overlap * (1 - massRatio));
            pushedProp = prop;
          }
        }
      }
    }

    return { blockedX, blockedZ, pushedProp };
  }

  /**
   * Advances player gravity, step-up/slope ground snap, and dynamic prop physics at fixed 60Hz substeps.
   */
  public step(
    frameDt: number,
    player: PlayerBodyState,
    desiredVx: number,
    desiredVz: number,
    isDash: boolean,
    windX: number,
    windZ: number,
    onPropImpact?: (prop: DynamicPropBody) => void
  ): void {
    this.accumulator = Math.min(0.12, this.accumulator + frameDt);
    let impactNotified = false;

    while (this.accumulator >= PhysicsWorld.FIXED_DT) {
      const h = PhysicsWorld.FIXED_DT;
      this.accumulator -= h;

      // 1. Player horizontal acceleration / friction + momentum
      if (!isDash) {
        const hasInput = Math.hypot(desiredVx, desiredVz) > 0.1;
        const rate = player.grounded ? (hasInput ? 22 : 13) : 6.5;
        const alpha = 1 - Math.exp(-rate * h);
        player.vx += (desiredVx - player.vx) * alpha;
        player.vz += (desiredVz - player.vz) * alpha;
      }

      // 2. Player vertical gravity & step-up / slope resolution
      player.vy += PhysicsWorld.GRAVITY * h;
      player.y += player.vy * h;

      const xz = { x: player.x, z: player.z };
      const speed = Math.hypot(player.vx, player.vz);
      const hit = this.moveEntitySwept(
        xz,
        player.vx,
        player.vz,
        h,
        player.radius,
        speed > 0.6 ? speed * 1.4 : 0
      );
      player.x = xz.x;
      player.z = xz.z;
      if (hit.blockedX) player.vx = 0;
      if (hit.blockedZ) player.vz = 0;
      if (hit.pushedProp && !impactNotified) {
        impactNotified = true;
        onPropImpact?.(hit.pushedProp);
      }

      const ground = this.sampleGround(player.x, player.z);
      player.surface = ground.surface;
      // Smooth step-up when walking onto bridge arch, stone steps, or ramp
      if (player.y <= ground.height + 0.04 && player.vy <= 0.5) {
        player.y = ground.height;
        player.vy = 0;
        player.grounded = true;
      } else if (player.y < ground.height) {
        player.y = ground.height;
        player.vy = 0;
        player.grounded = true;
      } else {
        player.grounded = false;
      }

      // 3. Simulate Dynamic Pushable & Wind-Reactive Props
      for (const prop of this.dynamicProps) {
        if (prop.swayType) {
          // Gentle wind pendulum sway for hanging signs, chimes & awnings
          const torqueX = windZ * 0.16 - prop.tiltX * 9.5;
          const torqueZ = -windX * 0.16 - prop.tiltZ * 9.5;
          prop.vx = (prop.vx + torqueX * h) * 0.94;
          prop.vz = (prop.vz + torqueZ * h) * 0.94;
          prop.tiltX = THREE.MathUtils.clamp(prop.tiltX + prop.vx * h * 0.6, -0.22, 0.22);
          prop.tiltZ = THREE.MathUtils.clamp(prop.tiltZ + prop.vz * h * 0.6, -0.22, 0.22);
          prop.mesh.rotation.x = prop.tiltX;
          prop.mesh.rotation.z = prop.tiltZ;
          continue;
        }

        // Sliding crates / baskets / barrels with friction & gravity
        const pSpeed = Math.hypot(prop.vx, prop.vz);
        if (pSpeed > 0.02 || prop.y > 0.01) {
          prop.vy += PhysicsWorld.GRAVITY * h;
          prop.y += prop.vy * h;

          const pPos = { x: prop.x, z: prop.z };
          const pHit = this.moveEntitySwept(pPos, prop.vx, prop.vz, h, prop.radius, 0);
          prop.x = pPos.x;
          prop.z = pPos.z;
          if (pHit.blockedX) prop.vx = -prop.vx * 0.3;
          if (pHit.blockedZ) prop.vz = -prop.vz * 0.3;

          const damping = Math.exp(-8.5 * h);
          prop.vx *= damping;
          prop.vz *= damping;

          const pGround = this.sampleGround(prop.x, prop.z);
          if (prop.y <= pGround.height) {
            prop.y = pGround.height;
            prop.vy = 0;
          }
        }
        prop.tiltX *= 0.88;
        prop.tiltZ *= 0.88;
        prop.mesh.position.set(prop.x, prop.y, prop.z);
        prop.mesh.rotation.x = prop.tiltX;
        prop.mesh.rotation.z = prop.tiltZ;
      }

      // 4. Prop-to-Prop separation so pushed crates bump cleanly into neighboring crates
      for (let i = 0; i < this.dynamicProps.length; i++) {
        const a = this.dynamicProps[i]!;
        if (a.swayType) continue;
        for (let j = i + 1; j < this.dynamicProps.length; j++) {
          const b = this.dynamicProps[j]!;
          if (b.swayType) continue;
          const minD = a.radius + b.radius;
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const dSq = dx * dx + dz * dz;
          if (dSq < minD * minD && dSq > 1e-6) {
            const d = Math.sqrt(dSq);
            const nx = dx / d;
            const nz = dz / d;
            const shift = (minD - d) * 0.5;
            if (!this.collidesStaticAt(b.x + nx * shift, b.z + nz * shift, b.radius)) {
              b.x += nx * shift;
              b.z += nz * shift;
            }
            if (!this.collidesStaticAt(a.x - nx * shift, a.z - nz * shift, a.radius)) {
              a.x -= nx * shift;
              a.z -= nz * shift;
            }
          }
        }
      }
    }
  }
}
