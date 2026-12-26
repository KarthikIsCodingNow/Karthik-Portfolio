import { WORLD_CIRCLES, WORLD_COLLIDERS } from '../worldData';
import { PhysicsWorld } from './physicsWorld';

export interface Point2D {
  x: number;
  z: number;
}

/**
 * Single authoritative PhysicsWorld instance shared cleanly by world entities & test helpers
 * so collision geometry and rigid-prop responses never fight between separate systems.
 */
export const sharedPhysicsWorld = new PhysicsWorld();

export function collidesAt(x: number, z: number, r = 0.46): boolean {
  return sharedPhysicsWorld.collidesStaticAt(x, z, r);
}

export function moveWithSweptCollision(
  pos: Point2D,
  vx: number,
  vz: number,
  dt: number,
  radius = 0.46
): { blockedX: boolean; blockedZ: boolean } {
  const res = sharedPhysicsWorld.moveEntitySwept(pos, vx, vz, dt, radius, 0);
  return { blockedX: res.blockedX, blockedZ: res.blockedZ };
}

/**
 * Steering avoidance vector used by autonomous NPCs, hens, kids, wildlife & cyclists
 * to steer cleanly around walls, trees, fences, and fellow villagers.
 */
export function computeSteeringAvoidance(
  x: number,
  z: number,
  radius: number,
  others: Array<{ x: number; z: number; radius: number }>
): Point2D {
  let ax = 0;
  let az = 0;

  for (const c of WORLD_CIRCLES) {
    const safeD = radius + c.radius + 0.65;
    const dx = x - c.x;
    const dz = z - c.z;
    const d = Math.hypot(dx, dz);
    if (d < safeD && d > 0.01) {
      const force = (safeD - d) / safeD;
      ax += (dx / d) * force * 2.2;
      az += (dz / d) * force * 2.2;
    }
  }

  for (const b of WORLD_COLLIDERS) {
    const cx = Math.max(b.minX, Math.min(b.maxX, x));
    const cz = Math.max(b.minZ, Math.min(b.maxZ, z));
    const dx = x - cx;
    const dz = z - cz;
    const d = Math.hypot(dx, dz);
    const safeD = radius + 0.55;
    if (d < safeD) {
      if (d > 0.005) {
        const force = (safeD - d) / safeD;
        ax += (dx / d) * force * 2.8;
        az += (dz / d) * force * 2.8;
      } else {
        ax += 0.5;
      }
    }
  }

  for (const o of others) {
    const dx = x - o.x;
    const dz = z - o.z;
    const d = Math.hypot(dx, dz);
    const minSep = radius + o.radius + 0.45;
    if (d > 0.005 && d < minSep) {
      const force = (minSep - d) / minSep;
      ax += (dx / d) * force * 2.4;
      az += (dz / d) * force * 2.4;
    }
  }

  return { x: ax, z: az };
}
