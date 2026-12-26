import * as THREE from 'three';
import type { AnimatedVillager } from '../characters/villagers';
import {
  computeSteeringAvoidance,
  moveWithSweptCollision,
} from '../physics/collisionSystem';
import type {
  AnimatedButterfly,
  AnimatedDog,
  AnimatedSongbird,
} from '../wildlife/animals';

export type NpcState = 'patrol' | 'idle' | 'looking' | 'working' | 'chatting';
export type NpcRoutine = 'patrol' | 'vendor_work' | 'sweeper_work' | 'archive_tend' | 'rune_study';
export type HenState = 'wander' | 'peck' | 'startled';

export interface ManagedNpc {
  id: string;
  villager: AnimatedVillager;
  waypoints: Array<{ x: number; z: number }>;
  wpIndex: number;
  routine: NpcRoutine;
  state: NpcState;
  stateTimer: number;
  walkPhase: number;
  blinkTimer: number;
  homeYaw: number;
  vx: number;
  vz: number;
  radius: number;
  chatCooldown: number;
}

export interface ManagedHen {
  mesh: THREE.Group;
  homeX: number;
  homeZ: number;
  targetX: number;
  targetZ: number;
  state: HenState;
  timer: number;
  vx: number;
  vz: number;
  radius: number;
}

export interface ManagedChild {
  villager: AnimatedVillager;
  balloon: THREE.Group;
  waypoints: Array<{ x: number; z: number }>;
  wpIndex: number;
  pauseTimer: number;
  walkPhase: number;
  vx: number;
  vz: number;
  radius: number;
}

export interface ManagedCyclist {
  mesh: THREE.Group;
  waypoints: Array<{ x: number; z: number }>;
  wpIndex: number;
  baseSpeed: number;
  currentSpeed: number;
  radius: number;
  bellCooldown: number;
}

export interface ManagedDuck {
  mesh: THREE.Group;
  angle: number;
  rad: number;
  baseSpeed: number;
  phase: number;
}

export interface ManagedSongbird {
  bird: AnimatedSongbird;
  perchX: number;
  perchY: number;
  perchZ: number;
  flying: boolean;
  flightTimer: number;
  orbitAngle: number;
  orbitRadius: number;
  phase: number;
}

export interface ManagedButterfly {
  bf: AnimatedButterfly;
  cx: number;
  cy: number;
  cz: number;
  rad: number;
  phase: number;
}

export interface ManagedRabbit {
  mesh: THREE.Group;
  homeX: number;
  homeZ: number;
  targetX: number;
  targetZ: number;
  fleeing: boolean;
  timer: number;
}

export interface ManagedDog {
  dog: AnimatedDog;
  waypoints: Array<{ x: number; z: number }>;
  wpIndex: number;
  pauseTimer: number;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export class VillageEntityManager {
  public npcs: ManagedNpc[] = [];
  public hens: ManagedHen[] = [];
  public children: ManagedChild[] = [];
  public cyclists: ManagedCyclist[] = [];
  public ducks: ManagedDuck[] = [];
  public songbirds: ManagedSongbird[] = [];
  public butterflies: ManagedButterfly[] = [];
  public rabbits: ManagedRabbit[] = [];
  public dogs: ManagedDog[] = [];

  private audioCooldown = 0;

  public registerNpc(
    id: string,
    villager: AnimatedVillager,
    waypoints: Array<{ x: number; z: number }>,
    routine: NpcRoutine = 'patrol',
    homeYaw = 0
  ) {
    villager.root.rotation.y = homeYaw;
    this.npcs.push({
      id,
      villager,
      waypoints,
      wpIndex: 0,
      routine,
      state: routine === 'patrol' ? 'idle' : 'working',
      stateTimer: 1.5 + Math.random() * 2.0,
      walkPhase: Math.random() * 6,
      blinkTimer: 2.0 + Math.random() * 2.5,
      homeYaw,
      vx: 0,
      vz: 0,
      radius: 0.42,
      chatCooldown: 0,
    });
  }

  public registerHen(mesh: THREE.Group, x: number, z: number) {
    this.hens.push({
      mesh,
      homeX: x,
      homeZ: z,
      targetX: x + 0.8,
      targetZ: z,
      state: 'peck',
      timer: 1.2 + Math.random() * 1.8,
      vx: 0,
      vz: 0,
      radius: 0.28,
    });
  }

  public registerChild(
    villager: AnimatedVillager,
    balloon: THREE.Group,
    waypoints: Array<{ x: number; z: number }>
  ) {
    this.children.push({
      villager,
      balloon,
      waypoints,
      wpIndex: 0,
      pauseTimer: 0,
      walkPhase: 0,
      vx: 0,
      vz: 0,
      radius: 0.34,
    });
  }

  public registerCyclist(
    mesh: THREE.Group,
    waypoints: Array<{ x: number; z: number }>,
    startIndex: number,
    baseSpeed: number
  ) {
    const start = waypoints[startIndex % waypoints.length]!;
    mesh.position.set(start.x, 0, start.z);
    this.cyclists.push({
      mesh,
      waypoints,
      wpIndex: (startIndex + 1) % waypoints.length,
      baseSpeed,
      currentSpeed: baseSpeed,
      radius: 0.72,
      bellCooldown: 0,
    });
  }

  public registerDuck(mesh: THREE.Group, startAngle: number, rad: number, speed: number) {
    this.ducks.push({
      mesh,
      angle: startAngle,
      rad,
      baseSpeed: speed,
      phase: Math.random() * 6,
    });
  }

  public registerSongbird(bird: AnimatedSongbird, perchX: number, perchY: number, perchZ: number) {
    bird.root.position.set(perchX, perchY, perchZ);
    this.songbirds.push({
      bird,
      perchX,
      perchY,
      perchZ,
      flying: false,
      flightTimer: 4 + Math.random() * 8,
      orbitAngle: Math.random() * Math.PI * 2,
      orbitRadius: 9 + Math.random() * 8,
      phase: Math.random() * 6,
    });
  }

  public registerButterfly(bf: AnimatedButterfly, cx: number, cy: number, cz: number, rad = 1.4) {
    this.butterflies.push({ bf, cx, cy, cz, rad, phase: Math.random() * 6.28 });
  }

  public registerRabbit(mesh: THREE.Group, homeX: number, homeZ: number) {
    mesh.position.set(homeX, 0, homeZ);
    this.rabbits.push({
      mesh,
      homeX,
      homeZ,
      targetX: homeX + 1.2,
      targetZ: homeZ,
      fleeing: false,
      timer: 2.0 + Math.random() * 2.0,
    });
  }

  public registerDog(dog: AnimatedDog, waypoints: Array<{ x: number; z: number }>) {
    dog.root.position.set(waypoints[0]!.x, 0, waypoints[0]!.z);
    this.dogs.push({ dog, waypoints, wpIndex: 1, pauseTimer: 0 });
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    isDialogueOpen: boolean,
    onNearbyQuack: () => void,
    onNearbyCluck: () => void,
    onNearbyBell: () => void,
    onNearbyBird?: () => void,
    npcDetailRadius = 48
  ) {
    const t = performance.now() * 0.001;
    this.audioCooldown = Math.max(0, this.audioCooldown - dt);

    const dynamicAgents: Array<{ x: number; z: number; radius: number }> = [
      { x: playerPos.x, z: playerPos.z, radius: 0.48 },
      ...this.npcs.map((n) => ({
        x: n.villager.root.position.x,
        z: n.villager.root.position.z,
        radius: n.radius,
      })),
      ...this.children.map((c) => ({
        x: c.villager.root.position.x,
        z: c.villager.root.position.z,
        radius: c.radius,
      })),
      ...this.cyclists.map((c) => ({
        x: c.mesh.position.x,
        z: c.mesh.position.z,
        radius: c.radius,
      })),
    ];

    // 1. Villagers (Articulated head/torso greeting, vendor work, sweeping, chatting & blinking)
    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i]!;
      const p = npc.villager.root.position;
      const distToPlayer = Math.hypot(playerPos.x - p.x, playerPos.z - p.z);
      npc.chatCooldown = Math.max(0, npc.chatCooldown - dt);

      // Performance LOD: throttle micro facial/blink updates when distant
      if (distToPlayer < Math.min(42, npcDetailRadius)) {
        npc.blinkTimer -= dt;
        const blinkY = npc.blinkTimer <= 0 ? 0.12 : 1.0;
        if (npc.blinkTimer <= -0.13) npc.blinkTimer = 2.6 + Math.random() * 2.4;
        npc.villager.eyeL.scale.y = blinkY;
        npc.villager.eyeR.scale.y = blinkY;
      }

      if (distToPlayer < 3.6 || (isDialogueOpen && distToPlayer < 4.8)) {
        npc.state = 'looking';
        npc.vx *= 0.8;
        npc.vz *= 0.8;
        const targetYaw = Math.atan2(playerPos.x - p.x, playerPos.z - p.z);
        // Turn head first, torso subtly follows rather than snapping entire frozen rig
        const yawDelta = lerpAngle(npc.villager.root.rotation.y, targetYaw, Math.min(1, dt * 6)) - npc.villager.root.rotation.y;
        npc.villager.root.rotation.y += yawDelta;
        npc.villager.head.rotation.y = THREE.MathUtils.clamp((targetYaw - npc.villager.root.rotation.y) * 0.45, -0.5, 0.5);
        npc.villager.armL.rotation.x = THREE.MathUtils.lerp(
          npc.villager.armL.rotation.x,
          distToPlayer < 2.8 ? -0.78 + Math.sin(t * 4.5 + i) * 0.16 : Math.sin(t * 2) * 0.04,
          Math.min(1, dt * 8)
        );
        npc.villager.legL.rotation.x *= 0.82;
        npc.villager.legR.rotation.x *= 0.82;
        continue;
      }

      npc.villager.head.rotation.y *= 0.9;

      if (npc.routine === 'vendor_work') {
        npc.villager.root.rotation.y = lerpAngle(
          npc.villager.root.rotation.y,
          npc.homeYaw,
          Math.min(1, dt * 6)
        );
        npc.state = 'working';
        const phase = t * 2.6 + i * 1.4;
        npc.villager.torso.rotation.x = THREE.MathUtils.lerp(npc.villager.torso.rotation.x, 0.08 + Math.sin(phase) * 0.06, Math.min(1, dt * 6));
        npc.villager.armL.rotation.x = THREE.MathUtils.lerp(npc.villager.armL.rotation.x, -0.45 + Math.sin(phase) * 0.28, Math.min(1, dt * 6));
        npc.villager.armR.rotation.x = THREE.MathUtils.lerp(npc.villager.armR.rotation.x, -0.48 + Math.cos(phase) * 0.32, Math.min(1, dt * 6));
        npc.villager.head.rotation.z = Math.sin(phase * 0.5) * 0.05;
        continue;
      }

      if (npc.routine === 'archive_tend' || npc.routine === 'rune_study') {
        npc.stateTimer -= dt;
        if (npc.stateTimer <= 0) {
          npc.state = npc.state === 'working' ? 'patrol' : 'working';
          npc.stateTimer = npc.state === 'working' ? 5.2 : 3.0;
          if (npc.state === 'patrol') npc.wpIndex = (npc.wpIndex + 1) % npc.waypoints.length;
        }
        if (npc.state === 'working') {
          const study = Math.sin(t * 2.2 + i);
          npc.villager.torso.rotation.x = THREE.MathUtils.lerp(npc.villager.torso.rotation.x, 0.07, Math.min(1, dt * 5));
          npc.villager.head.rotation.x = THREE.MathUtils.lerp(npc.villager.head.rotation.x, -0.06 + study * 0.05, Math.min(1, dt * 5));
          npc.villager.armR.rotation.x = THREE.MathUtils.lerp(npc.villager.armR.rotation.x, -0.72 + study * 0.14, Math.min(1, dt * 6));
          npc.villager.armL.rotation.x = THREE.MathUtils.lerp(npc.villager.armL.rotation.x, -0.35, Math.min(1, dt * 6));
          npc.villager.legL.rotation.x *= 0.85;
          npc.villager.legR.rotation.x *= 0.85;
          continue;
        }
      }

      if (npc.routine === 'sweeper_work') {
        npc.stateTimer -= dt;
        if (npc.stateTimer <= 0) {
          npc.state = npc.state === 'working' ? 'patrol' : 'working';
          npc.stateTimer = npc.state === 'working' ? 4.2 : 3.2;
          if (npc.state === 'patrol') npc.wpIndex = (npc.wpIndex + 1) % npc.waypoints.length;
        }
        if (npc.state === 'working') {
          const sweep = Math.sin(t * 4.2 + i);
          npc.villager.torso.rotation.y = sweep * 0.26;
          npc.villager.armR.rotation.x = -0.58 + sweep * 0.32;
          npc.villager.armL.rotation.x = -0.42 - sweep * 0.22;
          npc.villager.legL.rotation.x *= 0.85;
          npc.villager.legR.rotation.x *= 0.85;
          continue;
        }
      }

      // Check organic brief NPC-to-NPC conversation when passing another patrolling NPC
      if (npc.state === 'patrol' && npc.chatCooldown <= 0) {
        for (let j = i + 1; j < this.npcs.length; j++) {
          const other = this.npcs[j]!;
          if (other.routine !== 'patrol' || other.chatCooldown > 0) continue;
          const dN = Math.hypot(other.villager.root.position.x - p.x, other.villager.root.position.z - p.z);
          if (dN < 1.9 && dN > 0.2) {
            npc.state = 'chatting';
            other.state = 'chatting';
            npc.stateTimer = 2.6;
            other.stateTimer = 2.6;
            npc.chatCooldown = 14;
            other.chatCooldown = 14;
            const yawAB = Math.atan2(other.villager.root.position.x - p.x, other.villager.root.position.z - p.z);
            npc.villager.root.rotation.y = yawAB;
            other.villager.root.rotation.y = yawAB + Math.PI;
            break;
          }
        }
      }

      npc.stateTimer -= dt;
      if (npc.state === 'looking') {
        npc.state = npc.routine === 'patrol' ? 'idle' : 'working';
        npc.stateTimer = 1.6;
      }
      if (npc.stateTimer <= 0) {
        if (npc.state === 'idle' || npc.state === 'chatting') {
          npc.state = 'patrol';
          npc.stateTimer = 5.0 + Math.random() * 3.0;
          npc.wpIndex = (npc.wpIndex + 1) % npc.waypoints.length;
        } else if (npc.state === 'patrol') {
          npc.state = 'idle';
          npc.stateTimer = 2.0 + Math.random() * 2.4;
        }
      }

      if (npc.state === 'chatting') {
        npc.villager.armL.rotation.x = -0.35 + Math.sin(t * 6 + i) * 0.18;
        npc.villager.head.rotation.x = Math.sin(t * 5 + i) * 0.08;
        npc.villager.legL.rotation.x *= 0.82;
        npc.villager.legR.rotation.x *= 0.82;
      } else if (npc.state === 'patrol' && npc.waypoints.length > 0) {
        const wp = npc.waypoints[npc.wpIndex]!;
        const dx = wp.x - p.x;
        const dz = wp.z - p.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 0.35) {
          npc.state = 'idle';
          npc.stateTimer = 2.2;
        } else {
          const others = dynamicAgents.filter((a) => Math.hypot(a.x - p.x, a.z - p.z) > 0.05);
          const avoid = computeSteeringAvoidance(p.x, p.z, npc.radius, others);
          const speed = npc.id === 'courier' ? 2.25 : 1.48;
          const desiredVx = (dx / dist) * speed + avoid.x * 0.9;
          const desiredVz = (dz / dist) * speed + avoid.z * 0.9;
          npc.vx = THREE.MathUtils.lerp(npc.vx, desiredVx, Math.min(1, dt * 6));
          npc.vz = THREE.MathUtils.lerp(npc.vz, desiredVz, Math.min(1, dt * 6));

          const pos2d = { x: p.x, z: p.z };
          const res = moveWithSweptCollision(pos2d, npc.vx, npc.vz, dt, npc.radius);
          p.x = pos2d.x;
          p.z = pos2d.z;
          if (res.blockedX && res.blockedZ) {
            npc.wpIndex = (npc.wpIndex + 1) % npc.waypoints.length;
          }

          const sp = Math.hypot(npc.vx, npc.vz);
          if (sp > 0.25 && distToPlayer < npcDetailRadius) {
            const yaw = Math.atan2(npc.vx, npc.vz);
            npc.villager.root.rotation.y = lerpAngle(npc.villager.root.rotation.y, yaw, Math.min(1, dt * 8));
            npc.walkPhase += dt * (npc.id === 'courier' ? 10.5 : 7.5);
            const sSin = Math.sin(npc.walkPhase);
            npc.villager.torso.rotation.x = THREE.MathUtils.lerp(npc.villager.torso.rotation.x, 0.04, Math.min(1, dt * 6));
            npc.villager.legL.rotation.x = sSin * 0.48;
            npc.villager.legR.rotation.x = -sSin * 0.48;
            if (npc.villager.legL.userData.knee) {
              (npc.villager.legL.userData.knee as THREE.Object3D).rotation.x = Math.max(0.05, -Math.cos(npc.walkPhase) * 0.45);
              (npc.villager.legR.userData.knee as THREE.Object3D).rotation.x = Math.max(0.05, Math.cos(npc.walkPhase) * 0.45);
            }
            npc.villager.armL.rotation.x = -sSin * 0.36;
            npc.villager.armR.rotation.x =
              npc.id === 'archivist' ? -0.55 : sSin * 0.36;
          }
        }
      } else {
        npc.villager.legL.rotation.x *= 0.82;
        npc.villager.legR.rotation.x *= 0.82;
        npc.villager.armL.rotation.x = Math.sin(t * 2 + p.x) * 0.04;
        npc.villager.body.scale.y = 1 + Math.sin(t * 2.4 + p.x) * 0.015;
      }
    }

    // 2. Hens
    for (const h of this.hens) {
      const p = h.mesh.position;
      const distPlayer = Math.hypot(playerPos.x - p.x, playerPos.z - p.z);
      if (distPlayer > 46) continue;

      if (distPlayer < 2.2) {
        h.state = 'startled';
        h.timer = 0.9;
        const awayX = p.x - playerPos.x;
        const awayZ = p.z - playerPos.z;
        const len = Math.max(0.01, Math.hypot(awayX, awayZ));
        h.targetX = p.x + (awayX / len) * 2.6;
        h.targetZ = p.z + (awayZ / len) * 2.6;
        if (this.audioCooldown <= 0) {
          onNearbyCluck();
          this.audioCooldown = 2.4;
        }
      }

      h.timer -= dt;
      if (h.timer <= 0) {
        if (h.state === 'peck') {
          h.state = 'wander';
          h.timer = 1.8 + Math.random() * 1.5;
          const ang = Math.random() * Math.PI * 2;
          h.targetX = h.homeX + Math.cos(ang) * 2.1;
          h.targetZ = h.homeZ + Math.sin(ang) * 2.1;
        } else {
          h.state = 'peck';
          h.timer = 1.6 + Math.random() * 2.0;
        }
      }

      if (h.state === 'peck') {
        h.mesh.rotation.x = Math.max(0, Math.sin(t * 11 + p.x)) * 0.34;
        p.y = 0;
      } else {
        h.mesh.rotation.x *= 0.8;
        const dx = h.targetX - p.x;
        const dz = h.targetZ - p.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.25) {
          h.state = 'peck';
          h.timer = 1.4;
        } else {
          const avoid = computeSteeringAvoidance(p.x, p.z, h.radius, dynamicAgents);
          const spd = h.state === 'startled' ? 3.2 : 1.35;
          h.vx = THREE.MathUtils.lerp(h.vx, (dx / d) * spd + avoid.x * 1.4, Math.min(1, dt * 8));
          h.vz = THREE.MathUtils.lerp(h.vz, (dz / d) * spd + avoid.z * 1.4, Math.min(1, dt * 8));
          const pos2d = { x: p.x, z: p.z };
          moveWithSweptCollision(pos2d, h.vx, h.vz, dt, h.radius);
          p.x = pos2d.x;
          p.z = pos2d.z;
          p.y = Math.abs(Math.sin(t * 14 + p.x)) * (h.state === 'startled' ? 0.11 : 0.05);
          if (Math.hypot(h.vx, h.vz) > 0.2) {
            h.mesh.rotation.y = lerpAngle(h.mesh.rotation.y, Math.atan2(h.vx, h.vz), Math.min(1, dt * 10));
          }
        }
      }
    }

    // 3. Children
    for (const c of this.children) {
      const p = c.villager.root.position;
      const dPlayer = Math.hypot(playerPos.x - p.x, playerPos.z - p.z);
      if (dPlayer < 2.2) {
        c.pauseTimer = 0.6;
        c.villager.root.rotation.y = lerpAngle(
          c.villager.root.rotation.y,
          Math.atan2(playerPos.x - p.x, playerPos.z - p.z),
          Math.min(1, dt * 8)
        );
      }
      if (c.pauseTimer > 0) {
        c.pauseTimer = Math.max(0, c.pauseTimer - dt);
        c.villager.legL.rotation.x *= 0.85;
        c.villager.legR.rotation.x *= 0.85;
      } else {
        const wp = c.waypoints[c.wpIndex]!;
        const dx = wp.x - p.x;
        const dz = wp.z - p.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.35) {
          c.wpIndex = (c.wpIndex + 1) % c.waypoints.length;
          c.pauseTimer = 0.8 + Math.random() * 1.1;
        } else {
          const avoid = computeSteeringAvoidance(p.x, p.z, c.radius, dynamicAgents);
          const spd = 2.15;
          c.vx = THREE.MathUtils.lerp(c.vx, (dx / dist) * spd + avoid.x, Math.min(1, dt * 7));
          c.vz = THREE.MathUtils.lerp(c.vz, (dz / dist) * spd + avoid.z, Math.min(1, dt * 7));
          const pos2d = { x: p.x, z: p.z };
          moveWithSweptCollision(pos2d, c.vx, c.vz, dt, c.radius);
          p.x = pos2d.x;
          p.z = pos2d.z;
          c.walkPhase += dt * 10;
          c.villager.root.rotation.y = lerpAngle(c.villager.root.rotation.y, Math.atan2(c.vx, c.vz), Math.min(1, dt * 9));
          c.villager.legL.rotation.x = Math.sin(c.walkPhase) * 0.55;
          c.villager.legR.rotation.x = -Math.sin(c.walkPhase) * 0.55;
          c.villager.armL.rotation.x = -Math.sin(c.walkPhase) * 0.45;
          c.villager.armR.rotation.x = Math.sin(c.walkPhase) * 0.45;
        }
      }
      c.balloon.position.y = 1.88 + Math.sin(t * 3 + c.wpIndex) * 0.1;
    }

    // 4. Cyclists
    for (const cy of this.cyclists) {
      cy.bellCooldown = Math.max(0, cy.bellCooldown - dt);
      const wp = cy.waypoints[cy.wpIndex]!;
      const dx = wp.x - cy.mesh.position.x;
      const dz = wp.z - cy.mesh.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.7) cy.wpIndex = (cy.wpIndex + 1) % cy.waypoints.length;

      const dirX = dist > 0.01 ? dx / dist : 0;
      const dirZ = dist > 0.01 ? dz / dist : 1;
      const aheadX = cy.mesh.position.x + dirX * 2.2;
      const aheadZ = cy.mesh.position.z + dirZ * 2.2;
      const blocked = Math.hypot(playerPos.x - aheadX, playerPos.z - aheadZ) < 2.6;

      const targetSpd = blocked ? 0.25 : cy.baseSpeed;
      cy.currentSpeed = THREE.MathUtils.lerp(cy.currentSpeed, targetSpd, Math.min(1, dt * 6));

      if (blocked && cy.bellCooldown <= 0 && this.audioCooldown <= 0) {
        onNearbyBell();
        cy.bellCooldown = 3.2;
        this.audioCooldown = 2.0;
      }

      const pos2d = { x: cy.mesh.position.x, z: cy.mesh.position.z };
      moveWithSweptCollision(pos2d, dirX * cy.currentSpeed, dirZ * cy.currentSpeed, dt, cy.radius);
      cy.mesh.position.set(pos2d.x, 0, pos2d.z);
      if (dist > 0.05) {
        cy.mesh.rotation.y = lerpAngle(cy.mesh.rotation.y, Math.atan2(dirX, dirZ), Math.min(1, dt * 7));
      }
    }

    // 5. Ducks in Wishing Pond
    for (let i = 0; i < this.ducks.length; i++) {
      const d = this.ducks[i]!;
      let speedMult = 1.0;
      for (let j = 0; j < this.ducks.length; j++) {
        if (i === j) continue;
        const o = this.ducks[j]!;
        if (Math.abs(d.rad - o.rad) < 0.7 && Math.abs((o.angle - d.angle + Math.PI * 2) % (Math.PI * 2)) < 0.5) {
          speedMult = 0.65;
        }
      }
      d.angle += dt * d.baseSpeed * speedMult;
      const nx = 38.4 + Math.cos(d.angle) * d.rad;
      const nz = 8.0 + Math.sin(d.angle) * (d.rad * 0.84);
      d.mesh.position.set(nx, 0.11 + Math.sin(t * 4 + d.angle) * 0.02, nz);
      d.mesh.rotation.y = -d.angle;
      if (this.audioCooldown <= 0 && playerPos.distanceTo(d.mesh.position) < 6.2 && Math.random() < 0.01) {
        onNearbyQuack();
        this.audioCooldown = 2.6;
      }
    }

    // 6. Perched & Sky-Orbiting Songbirds
    for (const sb of this.songbirds) {
      sb.flightTimer -= dt;
      const dp = Math.hypot(playerPos.x - sb.bird.root.position.x, playerPos.z - sb.bird.root.position.z);
      if (!sb.flying && (dp < 3.4 || sb.flightTimer <= 0)) {
        sb.flying = true;
        sb.flightTimer = 5.5 + Math.random() * 5.0;
        if (dp < 6.0 && this.audioCooldown <= 0) {
          onNearbyBird?.();
          this.audioCooldown = 2.8;
        }
      } else if (sb.flying && sb.flightTimer <= 0) {
        sb.flying = false;
        sb.flightTimer = 5.0 + Math.random() * 6.0;
        sb.bird.root.position.set(sb.perchX, sb.perchY, sb.perchZ);
        sb.bird.wingL.rotation.z = 0;
        sb.bird.wingR.rotation.z = 0;
      }

      if (sb.flying) {
        sb.orbitAngle += dt * 0.52;
        const fx = sb.perchX + Math.cos(sb.orbitAngle) * sb.orbitRadius;
        const fz = sb.perchZ + Math.sin(sb.orbitAngle) * sb.orbitRadius;
        const fy = 6.5 + Math.sin(t * 1.8 + sb.phase) * 1.1;
        sb.bird.root.position.set(fx, fy, fz);
        sb.bird.root.rotation.y = -sb.orbitAngle;
        const flap = Math.sin(t * 19 + sb.phase) * 0.65;
        sb.bird.wingL.rotation.z = flap;
        sb.bird.wingR.rotation.z = -flap;
      } else {
        sb.bird.root.rotation.y = sb.phase + Math.sin(t * 1.6 + sb.phase) * 0.6;
        sb.bird.root.position.y = sb.perchY + Math.max(0, Math.sin(t * 5 + sb.phase)) * 0.03;
      }
    }

    // 7. Butterflies fluttering over flowerbeds & pond edge
    for (const b of this.butterflies) {
      const ang = t * 1.45 + b.phase;
      const nx = b.cx + Math.sin(ang) * b.rad;
      const nz = b.cz + Math.cos(ang * 2) * (b.rad * 0.62);
      const ny = b.cy + Math.sin(t * 3.8 + b.phase) * 0.24;
      b.bf.root.position.set(nx, ny, nz);
      b.bf.root.rotation.y = ang + Math.PI / 2;
      const beat = Math.sin(t * 22 + b.phase) * 0.72;
      b.bf.wingL.rotation.z = beat;
      b.bf.wingR.rotation.z = -beat;
    }

    // 8. Woodland Rabbits near NE trail & hedges
    for (const r of this.rabbits) {
      const p = r.mesh.position;
      const dp = Math.hypot(playerPos.x - p.x, playerPos.z - p.z);
      if (dp < 4.0) {
        r.fleeing = true;
        const awayX = r.homeX - playerPos.x;
        const awayZ = r.homeZ - playerPos.z;
        const len = Math.max(0.01, Math.hypot(awayX, awayZ));
        r.targetX = r.homeX + (awayX / len) * 2.5;
        r.targetZ = r.homeZ + (awayZ / len) * 2.5;
      } else if (dp > 7.5 && r.fleeing) {
        r.fleeing = false;
        r.targetX = r.homeX;
        r.targetZ = r.homeZ;
      }
      const dx = r.targetX - p.x;
      const dz = r.targetZ - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.22) {
        const spd = r.fleeing ? 3.8 : 1.5;
        const pos2d = { x: p.x, z: p.z };
        moveWithSweptCollision(pos2d, (dx / dist) * spd, (dz / dist) * spd, dt, 0.28);
        p.x = pos2d.x;
        p.z = pos2d.z;
        p.y = Math.abs(Math.sin(t * (r.fleeing ? 14 : 7))) * 0.22;
        r.mesh.rotation.y = lerpAngle(r.mesh.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 10));
      } else {
        p.y = 0;
      }
    }

    // 9. Friendly Village Dog trotting between Plaza & Market
    for (const dg of this.dogs) {
      const p = dg.dog.root.position;
      dg.dog.tail.rotation.z = Math.sin(t * 14) * 0.45;
      const wp = dg.waypoints[dg.wpIndex]!;
      const dx = wp.x - p.x;
      const dz = wp.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.45) {
        dg.wpIndex = (dg.wpIndex + 1) % dg.waypoints.length;
        dg.pauseTimer = 1.4;
      } else if (dg.pauseTimer > 0) {
        dg.pauseTimer = Math.max(0, dg.pauseTimer - dt);
      } else {
        const spd = 2.05;
        const pos2d = { x: p.x, z: p.z };
        moveWithSweptCollision(pos2d, (dx / d) * spd, (dz / d) * spd, dt, 0.34);
        p.x = pos2d.x;
        p.z = pos2d.z;
        p.y = Math.abs(Math.sin(t * 12)) * 0.05;
        dg.dog.root.rotation.y = lerpAngle(dg.dog.root.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 9));
      }
    }
  }
}
