import * as THREE from 'three';
import type { ComputedNavRoute } from '../../story/navigationSystem';

export interface WindSample {
  vx: number;
  vz: number;
  strength: number;
}

/**
 * Pure helper computing world wind direction blended gently toward active quest direction
 * plus natural dual-octave gust turbulence so leaves, grass & awnings guide subconsciously.
 */
export function computeObjectiveWindSample(
  x: number,
  z: number,
  t: number,
  routeDirX: number,
  routeDirZ: number,
  objectiveActive: boolean
): WindSample {
  const baseX = 0.42 + Math.sin(t * 0.23) * 0.14;
  const baseZ = -0.22 + Math.cos(t * 0.19) * 0.14;

  // When an objective is active, blend 72% objective breeze into ambient wind
  const blend = objectiveActive ? 0.72 : 0.0;
  let dirX = THREE.MathUtils.lerp(baseX, routeDirX, blend);
  let dirZ = THREE.MathUtils.lerp(baseZ, routeDirZ, blend);
  const dLen = Math.max(0.001, Math.hypot(dirX, dirZ));
  dirX /= dLen;
  dirZ /= dLen;

  const gust =
    1.0 +
    0.34 * Math.sin(t * 1.45 + x * 0.07 + z * 0.05) +
    0.16 * Math.cos(t * 2.7 - z * 0.12);

  return {
    vx: dirX * gust,
    vz: dirZ * gust,
    strength: gust,
  };
}

/**
 * World-level Objective-Aware Breeze Particle Field + Drifting Leaves & Pollen +
 * Restrained Ground-Level Trail Stones guiding along active A* road routes.
 */
export function createWindAndWayfindingSystem(scene: THREE.Scene) {
  // 1. Pooled Drifting Autumn/Sage Leaves carried by the breeze (InstancedMesh -> 1 draw call!)
  const leafCount = 96;
  const leafGeo = new THREE.PlaneGeometry(0.16, 0.09);
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0xd9a84e,
    roughness: 0.75,
    side: THREE.DoubleSide,
  });
  const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
  leafInst.castShadow = false;
  const dummy = new THREE.Object3D();
  const leafTint = new THREE.Color();

  const leaves: Array<{ x: number; y: number; z: number; seed: number; phase: number }> = [];
  for (let i = 0; i < leafCount; i++) {
    leaves.push({
      x: ((i * 37) % 88) - 44,
      y: 0.5 + ((i * 19) % 45) * 0.1,
      z: ((i * 53) % 84) - 42,
      seed: i,
      phase: i * 0.71,
    });
    const colHex = i % 3 === 0 ? 0xc47b3b : i % 3 === 1 ? 0x829f54 : 0xdcb95e;
    leafTint.setHex(colHex);
    leafInst.setColorAt(i, leafTint);
  }
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  scene.add(leafInst);

  // 2. Subtle Warm Sunlit Route Stones / Breadcrumb Chevrons along next 16m of A* Path
  const guideCount = 12;
  const guideGeo = new THREE.RingGeometry(0.14, 0.23, 6);
  guideGeo.rotateX(-Math.PI / 2);
  const guideMat = new THREE.MeshBasicMaterial({
    color: 0xf4c96b,
    transparent: true,
    opacity: 0.44,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const guideMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < guideCount; i++) {
    const m = new THREE.Mesh(guideGeo, guideMat.clone());
    m.visible = false;
    scene.add(m);
    guideMeshes.push(m);
  }

  let currentRouteDirX = 0.5;
  let currentRouteDirZ = -0.3;
  let currentObjectiveActive = false;

  const update = (dt: number, t: number, playerPos: THREE.Vector3, route: ComputedNavRoute) => {
    currentRouteDirX = route.nextDirX;
    currentRouteDirZ = route.nextDirZ;
    currentObjectiveActive = route.active;

    // Advance wind-driven drifting leaves around a radius centered loosely on player
    for (let i = 0; i < leafCount; i++) {
      const l = leaves[i]!;
      const w = computeObjectiveWindSample(
        l.x,
        l.z,
        t,
        currentRouteDirX,
        currentRouteDirZ,
        currentObjectiveActive
      );
      const spd = 2.4 * w.strength;
      l.x += w.vx * spd * dt;
      l.z += w.vz * spd * dt;
      l.y += (Math.sin(t * 2.1 + l.phase) * 0.25 - 0.14) * dt;

      // Wrap smoothly inside +/- 34m around player so world feels richly alive wherever player walks
      if (l.x - playerPos.x > 34) l.x -= 68;
      if (l.x - playerPos.x < -34) l.x += 68;
      if (l.z - playerPos.z > 34) l.z -= 68;
      if (l.z - playerPos.z < -34) l.z += 68;
      if (l.y < 0.15) l.y = 4.6 + (l.seed % 14) * 0.18;

      dummy.position.set(l.x, l.y, l.z);
      dummy.rotation.set(t * 1.8 + l.phase, t * 2.3 + l.seed, Math.sin(t * 3 + l.phase) * 0.8);
      dummy.scale.setScalar(0.85 + (l.seed % 3) * 0.2);
      dummy.updateMatrix();
      leafInst.setMatrixAt(i, dummy.matrix);
    }
    leafInst.instanceMatrix.needsUpdate = true;

    // Place subtle sunlit trail rings along the next 15m of the valid A* road polyline
    if (!route.active || route.points.length < 2) {
      for (const gm of guideMeshes) gm.visible = false;
      return;
    }

    const sampledPts: Array<{ x: number; z: number; yaw: number }> = [];
    let accumDist = 0;
    const stepSpacing = 2.0;
    let nextSampleDist = 1.6;

    for (let i = 0; i < route.points.length - 1 && sampledPts.length < guideCount; i++) {
      const a = route.points[i]!;
      const b = route.points[i + 1]!;
      const segDx = b.x - a.x;
      const segDz = b.z - a.z;
      const segLen = Math.hypot(segDx, segDz);
      if (segLen < 0.05) continue;
      const segYaw = Math.atan2(segDx, segDz);

      while (accumDist + segLen >= nextSampleDist && sampledPts.length < guideCount) {
        const localT = (nextSampleDist - accumDist) / segLen;
        sampledPts.push({
          x: a.x + segDx * localT,
          z: a.z + segDz * localT,
          yaw: segYaw,
        });
        nextSampleDist += stepSpacing;
        if (nextSampleDist > 22) break;
      }
      accumDist += segLen;
      if (nextSampleDist > 22) break;
    }

    for (let i = 0; i < guideMeshes.length; i++) {
      const gm = guideMeshes[i]!;
      const pt = sampledPts[i];
      if (!pt) {
        gm.visible = false;
        continue;
      }
      gm.visible = true;
      gm.position.set(pt.x, 0.055, pt.z);
      gm.rotation.z = pt.yaw;
      const wave = 0.5 + 0.5 * Math.sin(t * 3.4 - i * 0.65);
      const fadeEnd = 1 - (i / guideMeshes.length) * 0.55;
      (gm.material as THREE.MeshBasicMaterial).opacity = (0.18 + wave * 0.28) * fadeEnd;
      gm.scale.setScalar(0.88 + wave * 0.2);
    }
  };

  return {
    update,
    getSampledWind: (x: number, z: number, t: number) =>
      computeObjectiveWindSample(
        x,
        z,
        t,
        currentRouteDirX,
        currentRouteDirZ,
        currentObjectiveActive
      ),
  };
}
