import * as THREE from 'three';
import {
  createConiferTierGeometry,
  createSculptedCanopyGeometry,
  createTaperedBranchGeometry,
} from '../geometry/organicMeshes';
import { cloneBlenderNatureNode, ensureBlenderAssetsLoaded } from '../gltfModelBank';
import { ART_PALETTE, type MaterialBank } from '../materials/artBible';

/**
 * Handcrafted branching trees with curved trunks, flared roots, multi-bough splits,
 * sculpted organic leaf canopies, and attached wind-sway crown group.
 */
export function createSculptedTree(
  bank: MaterialBank,
  x: number,
  z: number,
  kind: 'oak' | 'birch' | 'autumn' | 'pine',
  scale = 1,
  seed = 1
): THREE.Group {
  const g = new THREE.Group();

  const sh = new THREE.Mesh(
    new THREE.CircleGeometry(1.45, 22),
    new THREE.MeshBasicMaterial({ color: 0x1b2418, transparent: true, opacity: 0.22, depthWrite: false })
  );
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.015;
  g.add(sh);

  const barkColor =
    kind === 'birch' ? 0xd9d3c7 : kind === 'pine' ? 0x523c2a : ART_PALETTE.barkWarm;
  const barkMat = bank.timber(barkColor);

  const swayGroup = new THREE.Group();
  g.add(swayGroup);
  g.userData.swayGroup = swayGroup;
  g.userData.windSeed = seed * 0.73;

  if (kind === 'pine') {
    const trunkPts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.05, 1.4, -0.04),
      new THREE.Vector3(-0.04, 2.8, 0.03),
      new THREE.Vector3(0, 4.1, 0),
    ];
    const trunk = new THREE.Mesh(createTaperedBranchGeometry(trunkPts, 0.24, 0.07, 12, 10, true), barkMat);
    trunk.castShadow = true;
    g.add(trunk);

    const tierCols = [0x436341, 0x4b6e47, 0x567a50, 0x628558];
    const tiers: Array<[number, number, number, number]> = [
      [1.42, 1.45, 1.15, 0],
      [1.16, 1.35, 1.98, 0.55],
      [0.88, 1.25, 2.75, 1.1],
      [0.58, 1.05, 3.45, 1.7],
    ];
    tiers.forEach(([r, h, y, rot], idx) => {
      const m = new THREE.Mesh(
        createConiferTierGeometry(r, h, seed + idx * 3),
        bank.foliage(tierCols[idx]!)
      );
      m.position.y = y;
      m.rotation.y = rot;
      m.castShadow = true;
      m.receiveShadow = true;
      swayGroup.add(m);
    });
  } else {
    const twist = (seed % 5) * 0.25 - 0.5;
    const mainPts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.08 * twist, 0.85, 0.05),
      new THREE.Vector3(-0.06 * twist, 1.85, -0.04),
      new THREE.Vector3(0.05, 2.55, 0.02),
    ];
    const trunk = new THREE.Mesh(createTaperedBranchGeometry(mainPts, 0.28, 0.13, 12, 10, true), barkMat);
    trunk.castShadow = true;
    trunk.receiveShadow = true;

    const b1Pts = [
      new THREE.Vector3(-0.03, 1.7, 0),
      new THREE.Vector3(-0.55, 2.25, 0.22),
      new THREE.Vector3(-0.98, 2.6, 0.34),
    ];
    const b2Pts = [
      new THREE.Vector3(0.02, 1.85, -0.03),
      new THREE.Vector3(0.58, 2.4, -0.26),
      new THREE.Vector3(1.02, 2.75, -0.36),
    ];
    const b3Pts = [
      new THREE.Vector3(0.02, 2.05, 0.04),
      new THREE.Vector3(0.14, 2.65, 0.55),
      new THREE.Vector3(0.24, 3.05, 0.82),
    ];

    for (const bp of [b1Pts, b2Pts, b3Pts]) {
      const br = new THREE.Mesh(createTaperedBranchGeometry(bp, 0.12, 0.045, 8, 8), barkMat);
      br.castShadow = true;
      swayGroup.add(br);
    }
    g.add(trunk);

    const cols =
      kind === 'autumn'
        ? [0x9c5333, 0xb56d3b, 0xc98c44]
        : kind === 'birch'
          ? [0x6f8d53, 0x85a163, 0x99b06d]
          : [0x4c6e41, 0x5c7d49, 0x729156];

    const crowns: Array<[number, number, number, number, number, number, number]> = [
      [-0.92, 2.72, 0.32, 1.05, 0.72, 0.96, 0],
      [0.98, 2.86, -0.32, 1.08, 0.76, 1.0, 2],
      [0.18, 3.25, 0.42, 1.24, 0.82, 1.12, 1],
      [-0.14, 2.95, -0.52, 0.95, 0.68, 0.92, 2],
    ];

    crowns.forEach(([cx, cy, cz, rx, ry, rz, ci], idx) => {
      const leafMesh = new THREE.Mesh(
        createSculptedCanopyGeometry(rx, ry, rz, seed + idx * 7, 2),
        bank.foliage(cols[ci]!)
      );
      leafMesh.position.set(cx, cy, cz);
      leafMesh.castShadow = true;
      leafMesh.receiveShadow = true;
      swayGroup.add(leafMesh);
    });
  }

  // Hydrate Blender-modeled tree while retaining ground contact shadow & sway pivot
  void ensureBlenderAssetsLoaded().then(() => {
    const glbTree = cloneBlenderNatureNode(`Tree_${kind}`);
    if (!glbTree) return;
    g.remove(swayGroup);
    const crown = glbTree.children.find((c) => c.name.startsWith('SwayCrown')) ?? glbTree;
    g.userData.swayGroup = crown;
    g.add(glbTree);
  });

  g.position.set(x, 0, z);
  g.rotation.y = (seed * 1.17) % (Math.PI * 2);
  g.scale.setScalar(scale);
  return g;
}

export function createSculptedShrub(
  bank: MaterialBank,
  x: number,
  z: number,
  color: number = ART_PALETTE.leafOlive,
  scale = 1,
  seed = 1
): THREE.Group {
  const g = new THREE.Group();
  const mat = bank.foliage(color);
  const bush = new THREE.Mesh(createSculptedCanopyGeometry(0.62, 0.46, 0.56, seed, 2), mat);
  bush.position.y = 0.28;
  bush.castShadow = true;
  bush.receiveShadow = true;
  g.add(bush);
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);
  return g;
}
