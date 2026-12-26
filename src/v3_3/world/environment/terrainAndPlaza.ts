import * as THREE from 'three';
import {
  createGrassClumpGeometry,
  createIrregularStoneGeometry,
} from '../geometry/organicMeshes';
import { ART_PALETTE, type MaterialBank } from '../materials/artBible';

/**
 * Expanded 180x180 Undulating Horizon Terrain + Compact Flagstone Courtyard +
 * 650 Instanced Botanical Grass Clusters framing clearings, creek banks & woodland glades.
 */
export function createTerrainAndPlaza(scene: THREE.Scene, bank: MaterialBank): void {
  // 1. Subdivided terrain heightfield: level playable village [-58..58 x -54..54], gentle Cotswold hills beyond
  const terrainGeo = new THREE.PlaneGeometry(180, 180, 128, 128);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const edgeDistX = Math.max(0, Math.abs(x) - 58);
    const edgeDistZ = Math.max(0, Math.abs(z) - 54);
    const out = Math.hypot(edgeDistX, edgeDistZ);
    if (out > 0.1) {
      const hillFade = Math.min(1, out / 26);
      const undulation =
        1.0 +
        0.55 * Math.sin(x * 0.11 + 0.8) * Math.cos(z * 0.1 - 0.5) +
        0.25 * Math.sin((x + z) * 0.2);
      const y = Math.pow(hillFade, 1.35) * 7.2 * undulation;
      pos.setY(i, y);
    }
  }
  terrainGeo.computeVertexNormals();

  const ground = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({
      map: bank.terrainMap,
      bumpMap: bank.terrainBump,
      bumpScale: 0.05,
      roughness: 0.94,
      metalness: 0.0,
    })
  );
  ground.receiveShadow = true;
  scene.add(ground);

  // 2. Compact Warm Sandstone Courtyard around Sundial (0, 2) — understated & uncrowded
  const plazaCenter = new THREE.Vector3(0, 0, 2);

  const mortarBed = new THREE.Mesh(
    new THREE.CircleGeometry(4.55, 36),
    bank.stone(0x9a907d)
  );
  mortarBed.rotation.x = -Math.PI / 2;
  mortarBed.position.set(plazaCenter.x, 0.011, plazaCenter.z);
  mortarBed.receiveShadow = true;
  scene.add(mortarBed);

  // Subtle recessed paving joints with fewer, larger flat flagstone slabs (avoids busy cobblestone grid)
  const slabGeos = [
    createIrregularStoneGeometry(0.84, 0.68, 0.048, 6, 11),
    createIrregularStoneGeometry(0.72, 0.88, 0.048, 5, 23),
    createIrregularStoneGeometry(0.92, 0.62, 0.048, 7, 37),
    createIrregularStoneGeometry(0.68, 0.74, 0.048, 6, 51),
  ];

  const slabPositions: Array<{
    x: number;
    z: number;
    rot: number;
    sx: number;
    sz: number;
    gIdx: number;
    colIdx: number;
  }> = [];

  const rings = [
    { radius: 1.75, count: 8 },
    { radius: 3.15, count: 14 },
  ];
  rings.forEach((ring, rIdx) => {
    for (let i = 0; i < ring.count; i++) {
      const a = (i / ring.count) * Math.PI * 2 + rIdx * 0.34 + Math.sin(i * 3.1) * 0.08;
      const radJitter = ring.radius + Math.cos(i * 5.7 + rIdx) * 0.14;
      slabPositions.push({
        x: plazaCenter.x + Math.cos(a) * radJitter,
        z: plazaCenter.z + Math.sin(a) * radJitter,
        rot: a + Math.sin(i * 4.3) * 0.5,
        sx: 0.92 + ((i * 7) % 4) * 0.06,
        sz: 0.92 + ((i * 11) % 4) * 0.06,
        gIdx: (i + rIdx * 2) % slabGeos.length,
        colIdx: (i * 3 + rIdx) % ART_PALETTE.flagstones.length,
      });
    }
  });

  const slabMats = ART_PALETTE.flagstones.map((c) => bank.stone(c));
  for (const sp of slabPositions) {
    const stoneMesh = new THREE.Mesh(slabGeos[sp.gIdx]!, slabMats[sp.colIdx]!);
    stoneMesh.position.set(sp.x, 0.008 + (sp.colIdx % 2) * 0.004, sp.z);
    stoneMesh.rotation.y = sp.rot;
    stoneMesh.scale.set(sp.sx, 1, sp.sz);
    stoneMesh.receiveShadow = true;
    scene.add(stoneMesh);
  }

  // Dressed low border curb chunks broken at N / S / E / W trail openings
  const curbGeo = createIrregularStoneGeometry(0.46, 0.24, 0.1, 5, 71);
  const curbMat = bank.stone(ART_PALETTE.curbStone);
  for (let i = 0; i < 28; i++) {
    const ang = (i / 28) * Math.PI * 2;
    if (
      Math.abs(ang) < 0.42 ||
      Math.abs(ang - Math.PI / 2) < 0.42 ||
      Math.abs(ang - Math.PI) < 0.42 ||
      Math.abs(ang - Math.PI * 1.5) < 0.42
    ) {
      continue;
    }
    const cStone = new THREE.Mesh(curbGeo, curbMat);
    cStone.position.set(plazaCenter.x + Math.cos(ang) * 4.55, 0.018, plazaCenter.z + Math.sin(ang) * 4.55);
    cStone.rotation.y = -ang + Math.PI / 2;
    cStone.receiveShadow = true;
    cStone.castShadow = true;
    scene.add(cStone);
  }

  // Central Stone Sundial Focal Point at (0, 2.0)
  const centerpiece = new THREE.Group();
  const cStep = new THREE.Mesh(createIrregularStoneGeometry(0.88, 0.88, 0.14, 8, 9), bank.stone(0xb4ad9d));
  cStep.receiveShadow = true;
  cStep.castShadow = true;
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.62, 12), bank.stone(0xc4bdb0));
  plinth.position.y = 0.42;
  plinth.castShadow = true;
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.32, 0.24, 14), bank.stone(0xc8c1b4));
  bowl.position.y = 0.84;
  bowl.castShadow = true;
  const dialPlate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 0.04, 16),
    bank.metal(ART_PALETTE.antiqueBrass, true)
  );
  dialPlate.position.y = 0.98;
  const gnomon = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 3), bank.metal(ART_PALETTE.antiqueBrass, true));
  gnomon.position.set(0, 1.12, 0);
  gnomon.rotation.x = 0.35;
  centerpiece.add(cStep, plinth, bowl, dialPlate, gnomon);
  centerpiece.position.set(plazaCenter.x, 0, plazaCenter.z);
  scene.add(centerpiece);

  // 3. Instanced Botanical Grass Clusters across expanded clearings (skipping avenues, pond & creek)
  const grassGeo = createGrassClumpGeometry();
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x67884e,
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  const count = 640;
  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, count);
  grassInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  let idx = 0;
  for (let i = 0; i < count * 2 && idx < count; i++) {
    const angle = i * 2.39996;
    const rad = 5.4 + ((i * 13.71) % 48.0);
    const gx = Math.cos(angle) * rad;
    const gz = Math.sin(angle) * rad;
    // Keep stone avenues, Town Hall square, pond & creek clear
    if (Math.abs(gx) < 2.8 && gz > -36 && gz < 44) continue;
    if (Math.abs(gz - 4) < 2.4 && gx > -24 && gx < 33) continue;
    if (Math.hypot(gx - 38.4, gz - 8.0) < 6.5) continue;
    if (gz > 19.2 && gz < 24.4 && gx < 46) continue;
    if (Math.abs(gx) > 56 || Math.abs(gz) > 52) continue;

    dummy.position.set(gx, 0, gz);
    dummy.rotation.y = (i * 1.7) % (Math.PI * 2);
    const s = 0.8 + (i % 5) * 0.14;
    dummy.scale.set(s, 0.85 + (i % 3) * 0.2, s);
    dummy.updateMatrix();
    grassInst.setMatrixAt(idx, dummy.matrix);

    tint.setHex(i % 3 === 0 ? 0x769458 : i % 3 === 1 ? 0x5c7d49 : 0x849c5a);
    grassInst.setColorAt(idx, tint);
    idx++;
  }
  grassInst.count = idx;
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  scene.add(grassInst);
}
