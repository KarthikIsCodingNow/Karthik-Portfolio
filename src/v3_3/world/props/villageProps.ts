import * as THREE from 'three';
import { createIrregularStoneGeometry } from '../geometry/organicMeshes';
import { cloneBlenderPropNode, ensureBlenderAssetsLoaded } from '../gltfModelBank';
import { ART_PALETTE, type MaterialBank } from '../materials/artBible';

export function createVillageBench(bank: MaterialBank, x: number, z: number, rotY = 0): THREE.Group {
  const g = new THREE.Group();
  const oak = bank.timber(0xb0835a);
  const iron = bank.metal(ART_PALETTE.wroughtIron);

  for (let i = 0; i < 3; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.05, 0.13), oak);
    slat.position.set(0, 0.44, -0.15 + i * 0.15);
    slat.castShadow = true;
    g.add(slat);
  }
  for (let i = 0; i < 2; i++) {
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.12, 0.045), oak);
    back.position.set(0, 0.65 + i * 0.15, -0.25);
    back.rotation.x = -0.16;
    back.castShadow = true;
    g.add(back);
  }
  for (const lx of [-0.68, 0.68]) {
    const legF = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.44, 0.055), iron);
    legF.position.set(lx, 0.22, 0.17);
    const legB = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.88, 0.055), iron);
    legB.position.set(lx, 0.44, -0.22);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.045, 0.44), iron);
    arm.position.set(lx, 0.6, -0.02);
    g.add(legF, legB, arm);
  }

  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  void ensureBlenderAssetsLoaded().then(() => {
    const glbBench = cloneBlenderPropNode('Prop_Bench');
    if (!glbBench) return;
    while (g.children.length > 0) g.remove(g.children[0]!);
    g.add(glbBench);
  });
  return g;
}

export function createBrassStreetLamp(bank: MaterialBank, x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const iron = bank.metal(ART_PALETTE.wroughtIron);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.19, 0.42, 10), iron);
  plinth.position.y = 0.21;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.072, 2.55, 10), iron);
  post.position.y = 1.5;
  post.castShadow = true;

  const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.34, 6), iron);
  cage.position.y = 2.94;
  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(0.135, 10, 10),
    new THREE.MeshStandardMaterial({
      color: 0xfff0c7,
      emissive: 0xffc66e,
      emissiveIntensity: 0.65,
      roughness: 0.35,
    })
  );
  glass.position.y = 2.88;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.18, 6), iron);
  cap.position.y = 3.18;

  g.add(plinth, post, cage, glass, cap);
  g.position.set(x, 0, z);
  void ensureBlenderAssetsLoaded().then(() => {
    const glbLamp = cloneBlenderPropNode('Prop_Lamp');
    if (!glbLamp) return;
    while (g.children.length > 0) g.remove(g.children[0]!);
    g.add(glbLamp);
  });
  return g;
}

export function createBrickGardenWall(
  bank: MaterialBank,
  x1: number,
  z1: number,
  x2: number,
  z2: number
): THREE.Group {
  const g = new THREE.Group();
  const len = Math.hypot(x2 - x1, z2 - z1);
  const ang = Math.atan2(x2 - x1, z2 - z1);
  const brick = bank.brick();
  const coping = bank.stone(ART_PALETTE.curbStone);

  const wall = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.52, len), brick);
  wall.position.set((x1 + x2) / 2, 0.26, (z1 + z2) / 2);
  wall.rotation.y = ang;
  wall.castShadow = true;
  wall.receiveShadow = true;

  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.08, len + 0.08), coping);
  cap.position.set((x1 + x2) / 2, 0.56, (z1 + z2) / 2);
  cap.rotation.y = ang;
  cap.castShadow = true;

  g.add(wall, cap);
  return g;
}

export function createResumeLectern(bank: MaterialBank, x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const step = new THREE.Mesh(createIrregularStoneGeometry(0.85, 0.85, 0.14, 8, 17), bank.stone(ART_PALETTE.curbStone));
  step.receiveShadow = true;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.9, 12), bank.timber(0x8a5f38));
  post.position.y = 0.58;
  post.castShadow = true;
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.07, 0.62), bank.timber(0xa4744a));
  board.position.y = 1.05;
  board.rotation.x = 0.35;
  board.castShadow = true;
  const folio = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.04, 0.48), bank.plaster(0xfaf3e2));
  folio.position.set(0, 1.09, 0.01);
  folio.rotation.x = 0.35;
  g.add(step, post, board, folio);
  g.position.set(x, 0, z);
  void ensureBlenderAssetsLoaded().then(() => {
    const glbLectern = cloneBlenderPropNode('Prop_Lectern');
    if (!glbLectern) return;
    while (g.children.length > 0) g.remove(g.children[0]!);
    g.add(glbLectern);
  });
  return g;
}

export function createPicnicVignette(bank: MaterialBank, x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const blanket = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.85), bank.fabric(0xb5594c));
  blanket.rotation.x = -Math.PI / 2;
  blanket.rotation.z = 0.22;
  blanket.position.y = 0.022;
  blanket.receiveShadow = true;

  const basket = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.32, 0.36), bank.timber(0xa87d4c));
  basket.position.set(-0.35, 0.18, -0.2);
  basket.rotation.y = 0.3;
  basket.castShadow = true;
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.1, 10), bank.ceramic(0xf4efe4));
  mug.position.set(0.25, 0.07, 0.15);

  g.add(blanket, basket, mug);
  g.position.set(x, 0, z);
  return g;
}

/**
 * Operational Market Stall (fruit / flower / bakery) with wind-reactive awning + hanging sign.
 */
export function createMarketStall(
  bank: MaterialBank,
  x: number,
  z: number,
  kind: 'fruit' | 'flower' | 'bakery',
  rotY = 0
): { group: THREE.Group; canopySway: THREE.Object3D; signSway: THREE.Object3D } {
  const g = new THREE.Group();
  const oak = bank.timber(0x885c37);
  const darkOak = bank.timber(0x634024);

  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.88, 1.12), oak);
  counter.position.y = 0.44;
  counter.castShadow = true;
  counter.receiveShadow = true;
  const topBoard = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.08, 1.26), darkOak);
  topBoard.position.y = 0.9;
  topBoard.castShadow = true;

  for (const px of [-1.3, 1.3]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.34, 0.11), darkOak);
    post.position.set(px, 1.17, -0.48);
    post.castShadow = true;
    g.add(post);
  }

  const awningColor = kind === 'fruit' ? 0xb85947 : kind === 'flower' ? 0x4b745d : 0xd29c4b;
  const canopySway = new THREE.Group();
  canopySway.position.set(0, 2.28, -0.45);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.98, 0.1, 1.65), bank.fabric(awningColor));
  canopy.position.set(0, -0.05, 0.65);
  canopy.rotation.x = 0.24;
  canopy.castShadow = true;
  canopySway.add(canopy);
  g.add(canopySway);

  // Hanging swinging wooden market signboard
  const signSway = new THREE.Group();
  signSway.position.set(-1.3, 2.02, 0.12);
  const signPlank = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.64), bank.timber(0xf2e8d2));
  signPlank.position.y = -0.22;
  signPlank.castShadow = true;
  signSway.add(signPlank);
  g.add(signSway);

  // Thematic Wares on Counter
  if (kind === 'fruit') {
    const appleMat = bank.ceramic(0xc94238);
    const pearMat = bank.ceramic(0x88aa45);
    const orangeMat = bank.ceramic(0xdf822c);
    for (let cx = -0.8; cx <= 0.8; cx += 0.8) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.2, 0.5), bank.timber(0xb58656));
      box.position.set(cx, 1.04, 0.04);
      g.add(box);
      const mat = cx < 0 ? appleMat : cx === 0 ? orangeMat : pearMat;
      for (let i = 0; i < 4; i++) {
        const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), mat);
        fruit.position.set(cx + (i % 2 === 0 ? -0.11 : 0.11), 1.15, i < 2 ? -0.08 : 0.14);
        g.add(fruit);
      }
    }
  } else if (kind === 'flower') {
    const bCols = [0xd9738c, 0xf2cd5c, 0x8974bd, 0xe8894c];
    for (let i = 0; i < 4; i++) {
      const px = -0.9 + i * 0.6;
      const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.28, 10), bank.metal(0x87959e));
      bucket.position.set(px, 1.08, 0.05);
      const bloom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.17, 1), bank.fabric(bCols[i]!));
      bloom.position.set(px, 1.28, 0.05);
      g.add(bucket, bloom);
    }
  } else {
    const loafMat = bank.fabric(0xc98b44);
    const tray = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.06, 0.72), bank.timber(0x704a2b));
    tray.position.set(0, 0.96, 0.04);
    g.add(tray);
    for (let i = -0.55; i <= 0.55; i += 0.55) {
      const loaf = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.22, 4, 8), loafMat);
      loaf.rotation.z = Math.PI / 2;
      loaf.position.set(i, 1.08, 0.04);
      g.add(loaf);
    }
  }

  g.add(counter, topBoard);
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  return { group: g, canopySway, signSway };
}

/**
 * Pushable Physical Dynamic Prop (crate / barrel / picnic basket) simulated at 60Hz by PhysicsWorld.
 */
export function createDynamicMarketProp(
  bank: MaterialBank,
  kind: 'crate' | 'barrel' | 'basket',
  x: number,
  z: number
): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'crate') {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.62, 0.68), bank.timber(0xb08252));
    mesh.position.y = 0.31;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.7), bank.timber(0x734d2d));
    band.position.y = 0.31;
    g.add(mesh, band);
  } else if (kind === 'barrel') {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.3, 0.82, 12), bank.timber(0x8e5c37));
    barrel.position.y = 0.41;
    barrel.castShadow = true;
    barrel.receiveShadow = true;
    const hoop = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.06, 12), bank.metal(0x3a3d42));
    hoop.position.y = 0.24;
    const hoop2 = hoop.clone();
    hoop2.position.y = 0.58;
    g.add(barrel, hoop, hoop2);
  } else {
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.38, 12), bank.timber(0xc79f68));
    basket.position.y = 0.19;
    basket.castShadow = true;
    g.add(basket);
  }
  g.position.set(x, 0, z);
  return g;
}

/**
 * Wind Chime Oak Post whose brass tubes sway dynamically with wind turbulence.
 */
export function createWindChimePost(
  bank: MaterialBank,
  x: number,
  z: number
): { group: THREE.Group; swayPivot: THREE.Group } {
  const g = new THREE.Group();
  const oak = bank.timber(0x6d4728);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 2.25, 8), oak);
  post.position.y = 1.125;
  post.castShadow = true;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 0.07), oak);
  arm.position.set(0.24, 2.22, 0);
  arm.castShadow = true;

  const swayPivot = new THREE.Group();
  swayPivot.position.set(0.48, 2.18, 0);
  const brass = bank.metal(ART_PALETTE.antiqueBrass, true);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 12), oak);
  ring.position.y = -0.08;
  swayPivot.add(ring);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const h = 0.26 + (i % 2) * 0.09;
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, h, 8), brass);
    tube.position.set(Math.cos(a) * 0.07, -0.1 - h / 2, Math.sin(a) * 0.07);
    swayPivot.add(tube);
  }
  g.add(post, arm, swayPivot);
  g.position.set(x, 0, z);
  return { group: g, swayPivot };
}

export function createTownHallNoticeboard(
  bank: MaterialBank,
  x: number,
  z: number
): THREE.Group {
  const g = new THREE.Group();
  const oak = bank.timber(0x70492b);
  for (const px of [-0.46, 0.46]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.8, 0.09), oak);
    p.position.set(px, 0.9, 0);
    p.castShadow = true;
    g.add(p);
  }
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.88, 0.08), oak);
  board.position.set(0, 1.38, 0);
  board.castShadow = true;
  const backing = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.74), bank.plaster(0xefe6d1));
  backing.position.set(0, 1.38, 0.045);

  const pins = [0xc94f3d, 0x3f6fa3, 0x548a54];
  for (let i = 0; i < 3; i++) {
    const note = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.3), bank.plaster(0xfdfbf4));
    note.position.set(-0.28 + i * 0.28, 1.42 - (i % 2) * 0.14, 0.052);
    note.rotation.z = (i - 1) * 0.06;
    const tack = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), bank.fabric(pins[i]!));
    tack.position.set(-0.28 + i * 0.28, 1.54 - (i % 2) * 0.14, 0.062);
    g.add(note, tack);
  }

  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.09, 0.26), bank.slateRoof());
  hood.position.set(0, 1.86, 0.02);
  g.add(board, backing, hood);
  g.position.set(x, 0, z);
  return g;
}

export function createGardenPergola(bank: MaterialBank, x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const oak = bank.timber(0x7c5432);
  const stone = bank.stone(ART_PALETTE.curbStone);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.14, 1.8), stone);
  deck.position.y = 0.07;
  deck.receiveShadow = true;
  g.add(deck);

  for (const px of [-1.55, 1.55]) {
    for (const pz of [-0.68, 0.68]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.35, 0.14), oak);
      post.position.set(px, 1.24, pz);
      post.castShadow = true;
      g.add(post);
    }
  }
  for (let i = -3; i <= 3; i++) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.9), oak);
    beam.position.set(i * 0.52, 2.42, 0);
    beam.castShadow = true;
    g.add(beam);
  }
  const vine = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.18, 0.6), bank.foliage(0x527a44));
  vine.position.set(0, 2.52, 0);
  vine.castShadow = true;
  g.add(vine);

  g.position.set(x, 0, z);
  return g;
}

export function createScenicOverlookVignette(
  bank: MaterialBank,
  x: number,
  z: number
): { group: THREE.Group; scopePivot: THREE.Group; eyepieceWorldPos: THREE.Vector3 } {
  const g = new THREE.Group();
  const stone = bank.stone(ART_PALETTE.curbStone);
  const coping = bank.stone(ART_PALETTE.curbStone);
  const brass = bank.metal(ART_PALETTE.antiqueBrass, true);

  const pad = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.12, 7.8), stone);
  pad.position.set(0, 0.06, 0);
  pad.receiveShadow = true;
  g.add(pad);

  const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.92, 7.2), stone);
  parapet.position.set(2.4, 0.46, 0);
  parapet.castShadow = true;
  parapet.receiveShadow = true;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.12, 7.4), coping);
  cap.position.set(2.4, 0.96, 0);
  g.add(parapet, cap);

  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 1.38, 10), bank.timber(0x694429));
  pillar.position.set(0.2, 0.69, 0);
  pillar.castShadow = true;

  const scopePivot = new THREE.Group();
  scopePivot.position.set(0.2, 1.44, 0);
  const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.095, 0.85, 14), brass);
  scope.rotation.x = Math.PI / 2;
  scope.castShadow = true;
  scopePivot.add(scope);
  g.add(pillar, scopePivot);

  g.position.set(x, 0, z);
  const eyepieceWorldPos = new THREE.Vector3(x + 0.2, 1.56, z);
  const out = { group: g, scopePivot, eyepieceWorldPos };

  void ensureBlenderAssetsLoaded().then(() => {
    const glbScope = cloneBlenderPropNode('Prop_Telescope');
    if (!glbScope) return;
    g.remove(pillar);
    g.remove(scopePivot);
    glbScope.position.set(0.2, 0.12, 0);
    g.add(glbScope);
    const glbPiv = glbScope.getObjectByName('ScopePivot');
    if (glbPiv) {
      out.scopePivot = glbPiv as THREE.Group;
    }
  });

  return out;
}
