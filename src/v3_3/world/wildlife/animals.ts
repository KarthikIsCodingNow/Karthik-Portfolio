import * as THREE from 'three';
import { createTaperedBranchGeometry } from '../geometry/organicMeshes';
import { cloneBlenderNatureNode, ensureBlenderAssetsLoaded } from '../gltfModelBank';
import type { MaterialBank } from '../materials/artBible';
import { createStylizedVillager } from '../characters/villagers';

function makeLathe(radii: Array<[number, number]>, segs = 14): THREE.BufferGeometry {
  const pts = radii.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, segs);
  geo.computeVertexNormals();
  return geo;
}

export function createSculptedDuck(bank: MaterialBank, mallard = false): THREE.Group {
  const g = new THREE.Group();
  const plumage = bank.feather(mallard ? 0xd9d3c7 : 0xf0ece0);
  const headMat = bank.feather(mallard ? 0x2f5e47 : 0xf0ece0);
  const wingMat = bank.feather(mallard ? 0x827565 : 0xe0dbd0);
  const billMat = bank.leather(0xd4792a);
  const eyeMat = bank.leather(0x16181a);

  const bodyGeo = makeLathe([
    [0.01, -0.26],
    [0.11, -0.18],
    [0.185, 0.02],
    [0.16, 0.18],
    [0.05, 0.26],
  ]);
  bodyGeo.rotateX(Math.PI / 2);
  bodyGeo.scale(0.9, 0.78, 1.08);
  const chest = new THREE.Mesh(bodyGeo, plumage);
  chest.castShadow = true;

  const neck = new THREE.Mesh(
    createTaperedBranchGeometry(
      [new THREE.Vector3(0, 0.05, 0.15), new THREE.Vector3(0, 0.19, 0.19), new THREE.Vector3(0, 0.28, 0.17)],
      0.075,
      0.055,
      8,
      10
    ),
    headMat
  );

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), headMat);
  head.scale.set(0.92, 0.92, 1.12);
  head.position.set(0, 0.3, 0.19);

  const billShape = new THREE.Shape();
  billShape.moveTo(-0.036, 0);
  billShape.lineTo(0.036, 0);
  billShape.quadraticCurveTo(0.042, 0.08, 0, 0.12);
  billShape.quadraticCurveTo(-0.042, 0.08, -0.036, 0);
  const billGeo = new THREE.ExtrudeGeometry(billShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelSize: 0.004,
    bevelThickness: 0.004,
  });
  billGeo.rotateX(Math.PI / 2);
  const bill = new THREE.Mesh(billGeo, billMat);
  bill.position.set(0, 0.285, 0.26);

  const wingL = new THREE.Mesh(
    createTaperedBranchGeometry(
      [new THREE.Vector3(-0.12, 0.05, 0.1), new THREE.Vector3(-0.145, 0.04, -0.05), new THREE.Vector3(-0.08, 0.06, -0.22)],
      0.065,
      0.02,
      6,
      8
    ),
    wingMat
  );
  const wingR = wingL.clone();
  wingR.scale.x = -1;

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), eyeMat);
  eyeL.position.set(-0.068, 0.32, 0.23);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.068;

  g.add(chest, neck, head, bill, wingL, wingR, eyeL, eyeR);

  // Hydrate Blender-sculpted duck mesh when loaded
  void ensureBlenderAssetsLoaded().then(() => {
    const glbDuck = cloneBlenderNatureNode(mallard ? 'Duck_mallard' : 'Duck_white');
    if (!glbDuck) return;
    while (g.children.length > 0) g.remove(g.children[0]!);
    g.add(glbDuck);
  });

  return g;
}

export function createSculptedHen(bank: MaterialBank, russet = false): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = bank.feather(russet ? 0xb07448 : 0xf2ece0);
  const wingMat = bank.feather(russet ? 0x8c5731 : 0xddd4c4);
  const combMat = bank.skin(0xc24036);
  const legMat = bank.leather(0xc98d30);

  const bodyGeo = makeLathe([
    [0.01, -0.2],
    [0.12, -0.14],
    [0.17, 0.02],
    [0.14, 0.16],
    [0.05, 0.22],
  ]);
  bodyGeo.rotateX(Math.PI / 2);
  bodyGeo.scale(0.88, 0.9, 1.0);
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = 0.24;
  body.castShadow = true;

  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0);
  tailShape.lineTo(0.09, 0.18);
  tailShape.lineTo(0.02, 0.22);
  tailShape.lineTo(-0.04, 0.16);
  tailShape.closePath();
  const tailGeo = new THREE.ExtrudeGeometry(tailShape, { depth: 0.04, bevelEnabled: false });
  tailGeo.rotateY(Math.PI / 2);
  const tail = new THREE.Mesh(tailGeo, wingMat);
  tail.position.set(-0.02, 0.26, -0.14);

  const neck = new THREE.Mesh(
    createTaperedBranchGeometry([new THREE.Vector3(0, 0.26, 0.12), new THREE.Vector3(0, 0.39, 0.16)], 0.07, 0.05, 6, 8),
    bodyMat
  );
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), bodyMat);
  head.position.set(0, 0.4, 0.16);
  const comb = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.06, 0.075), combMat);
  comb.position.set(0, 0.48, 0.16);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.07, 6), legMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.39, 0.25);

  const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.14, 6), legMat);
  legL.position.set(-0.055, 0.07, 0);
  const legR = legL.clone();
  legR.position.x = 0.055;

  g.add(body, tail, neck, head, comb, beak, legL, legR);
  return g;
}

export interface AnimatedSongbird {
  root: THREE.Group;
  wingL: THREE.Object3D;
  wingR: THREE.Object3D;
}

export function createSongbird(
  bank: MaterialBank,
  backHex = 0x5c758e,
  breastHex = 0xd9804c
): AnimatedSongbird {
  const root = new THREE.Group();
  const backMat = bank.feather(backHex);
  const breastMat = bank.feather(breastHex);
  const beakMat = bank.leather(0xd49635);

  const torso = new THREE.Mesh(makeLathe([[0.008, -0.14], [0.065, -0.06], [0.08, 0.03], [0.04, 0.1]]), backMat);
  torso.rotation.x = Math.PI * 0.42;
  torso.castShadow = true;

  const breast = new THREE.Mesh(new THREE.SphereGeometry(0.064, 10, 8), breastMat);
  breast.position.set(0, -0.005, 0.025);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), backMat);
  head.position.set(0, 0.065, 0.07);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.045, 6), beakMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.06, 0.125);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.01, 0.14), backMat);
  tail.position.set(0, 0.01, -0.14);
  tail.rotation.x = 0.25;

  const wShape = new THREE.Shape();
  wShape.moveTo(0, 0);
  wShape.quadraticCurveTo(-0.14, 0.04, -0.22, -0.06);
  wShape.lineTo(-0.08, -0.09);
  wShape.closePath();
  const wGeo = new THREE.ExtrudeGeometry(wShape, { depth: 0.012, bevelEnabled: false });
  wGeo.rotateX(Math.PI / 2);

  const wingL = new THREE.Group();
  wingL.position.set(-0.055, 0.04, 0.02);
  wingL.add(new THREE.Mesh(wGeo, backMat));
  const wingR = new THREE.Group();
  wingR.position.set(0.055, 0.04, 0.02);
  const rw = new THREE.Mesh(wGeo, backMat);
  rw.scale.x = -1;
  wingR.add(rw);

  root.add(torso, breast, head, beak, tail, wingL, wingR);
  return { root, wingL, wingR };
}

export interface AnimatedButterfly {
  root: THREE.Group;
  wingL: THREE.Object3D;
  wingR: THREE.Object3D;
}

export function createButterfly(bank: MaterialBank, colorHex = 0xe8b94d): AnimatedButterfly {
  const root = new THREE.Group();
  const wingMat = bank.fabric(colorHex);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.09, 4, 6), bank.leather(0x282320));
  body.rotation.x = Math.PI / 2;

  const shape = new THREE.Shape();
  shape.moveTo(0, 0.03);
  shape.quadraticCurveTo(0.14, 0.12, 0.13, 0.01);
  shape.quadraticCurveTo(0.11, -0.09, 0, -0.05);
  shape.closePath();
  const wGeo = new THREE.ShapeGeometry(shape);
  wGeo.rotateX(-Math.PI / 2);

  const wingL = new THREE.Mesh(wGeo, wingMat);
  wingL.scale.x = -1;
  const wingR = new THREE.Mesh(wGeo, wingMat);

  root.add(body, wingL, wingR);
  return { root, wingL, wingR };
}

export function createWoodlandRabbit(bank: MaterialBank, furHex = 0xb89c7c): THREE.Group {
  const g = new THREE.Group();
  const fur = bank.feather(furHex);
  const tailMat = bank.feather(0xf6f2ea);
  const eyeMat = bank.leather(0x181616);

  const body = new THREE.Mesh(makeLathe([[0.01, -0.18], [0.11, -0.1], [0.13, 0.04], [0.07, 0.16]]), fur);
  body.rotation.x = Math.PI * 0.42;
  body.position.y = 0.14;
  body.castShadow = true;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 10), fur);
  head.scale.set(0.92, 0.9, 1.12);
  head.position.set(0, 0.25, 0.16);

  for (const sx of [-0.036, 0.036]) {
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.14, 4, 6), fur);
    ear.position.set(sx, 0.39, 0.14);
    ear.rotation.z = -sx * 2.2;
    ear.rotation.x = -0.18;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 6), eyeMat);
    eye.position.set(sx * 1.6, 0.27, 0.225);
    g.add(ear, eye);
  }
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), tailMat);
  tail.position.set(0, 0.12, -0.17);

  g.add(body, head, tail);
  return g;
}

export interface AnimatedDog {
  root: THREE.Group;
  tail: THREE.Object3D;
}

export function createVillageDog(bank: MaterialBank): AnimatedDog {
  const root = new THREE.Group();
  const coat = bank.feather(0xc28a52);
  const darkPatch = bank.feather(0x523925);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.34, 6, 10), coat);
  torso.rotation.x = Math.PI / 2;
  torso.position.y = 0.3;
  torso.castShadow = true;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 10), coat);
  head.scale.set(0.92, 0.95, 1.12);
  head.position.set(0, 0.44, 0.24);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.08, 0.12), coat);
  snout.position.set(0, 0.41, 0.36);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), darkPatch);
  nose.position.set(0, 0.43, 0.425);

  for (const sx of [-0.09, 0.09]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.1, 0.065), darkPatch);
    ear.position.set(sx, 0.48, 0.23);
    ear.rotation.z = sx * 2.5;
    root.add(ear);
  }
  for (const [lx, lz] of [[-0.08, 0.16], [0.08, 0.16], [-0.08, -0.16], [0.08, -0.16]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, 0.26, 8), coat);
    leg.position.set(lx, 0.13, lz);
    leg.castShadow = true;
    root.add(leg);
  }

  const tail = new THREE.Mesh(
    createTaperedBranchGeometry([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.15, -0.12)], 0.028, 0.015, 6, 6),
    coat
  );
  tail.position.set(0, 0.35, -0.2);

  root.add(torso, head, snout, nose, tail);
  return { root, tail };
}

export function createBicycleWithRider(bank: MaterialBank, frameHex: number): THREE.Group {
  const g = new THREE.Group();
  const tireMat = bank.leather(0x282b2e);
  const metalMat = bank.metal(0xadb4bd);
  const frameMat = bank.paintedWood(frameHex);
  const leatherMat = bank.leather(0x5e3c23);

  const makeWheel = (z: number) => {
    const wg = new THREE.Group();
    wg.position.set(0, 0.34, z);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.042, 8, 22), tireMat);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.015, 6, 20), metalMat);
    rim.rotation.y = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.09, 8), metalMat);
    hub.rotation.z = Math.PI / 2;
    wg.add(tire, rim, hub);
    for (let s = 0; s < 4; s++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.54, 4), metalMat);
      spoke.rotation.x = (s / 4) * Math.PI;
      wg.add(spoke);
    }
    return wg;
  };

  g.add(makeWheel(-0.52), makeWheel(0.54));

  const tube = (p1: [number, number, number], p2: [number, number, number], mat: THREE.Material) => {
    const mesh = new THREE.Mesh(
      createTaperedBranchGeometry([new THREE.Vector3(...p1), new THREE.Vector3(...p2)], 0.025, 0.025, 6, 8),
      mat
    );
    mesh.castShadow = true;
    g.add(mesh);
  };
  tube([0, 0.34, -0.52], [0, 0.72, -0.14], frameMat);
  tube([0, 0.72, -0.14], [0, 0.78, 0.38], frameMat);
  tube([0, 0.34, 0.0], [0, 0.78, 0.38], frameMat);
  tube([0, 0.34, 0.0], [0, 0.78, -0.14], frameMat);
  tube([0, 0.34, 0.54], [0, 0.94, 0.36], metalMat);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.24), leatherMat);
  saddle.position.set(0, 0.83, -0.16);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.52, 8), metalMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.96, 0.36);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), bank.metal(0xc9963b, true));
  bell.position.set(0.14, 0.99, 0.36);
  g.add(saddle, bar, bell);

  const rider = createStylizedVillager(bank, 'cyclist', frameHex);
  rider.root.position.set(0, 0.58, -0.14);
  rider.legL.rotation.x = -0.7;
  rider.legR.rotation.x = -0.3;
  rider.armL.rotation.x = -0.95;
  rider.armR.rotation.x = -0.95;
  g.add(rider.root);

  return g;
}
