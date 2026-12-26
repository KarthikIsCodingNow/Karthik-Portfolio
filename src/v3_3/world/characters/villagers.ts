import * as THREE from 'three';
import { createTaperedBranchGeometry } from '../geometry/organicMeshes';
import { cloneBlenderVillagerNode, ensureBlenderAssetsLoaded } from '../gltfModelBank';
import type { MaterialBank } from '../materials/artBible';

export type VillagerArchetype =
  | 'guide'
  | 'archivist'
  | 'historian'
  | 'fisherman'
  | 'vendor_fruit'
  | 'vendor_flower'
  | 'baker'
  | 'courier'
  | 'sweeper'
  | 'townsperson'
  | 'kid_a'
  | 'kid_b'
  | 'cyclist';

export interface AnimatedVillager {
  root: THREE.Group;
  body: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  eyeL: THREE.Object3D;
  eyeR: THREE.Object3D;
  propTool?: THREE.Object3D;
}

function makeLatheGarment(radii: Array<[number, number]>, segs = 18): THREE.BufferGeometry {
  const pts = radii.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, segs);
  geo.computeVertexNormals();
  return geo;
}

function makeShoeProfile(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.07, 0);
  s.lineTo(0.115, 0);
  s.quadraticCurveTo(0.132, 0.032, 0.082, 0.048);
  s.lineTo(-0.01, 0.075);
  s.lineTo(-0.07, 0.075);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.088,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  geo.center();
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

const ARCHETYPE_SPECS: Record<
  VillagerArchetype,
  {
    heightScale: number;
    widthScale: number;
    skinTone: number;
    garmentColor: number;
    pantsColor: number;
    hairColor: number;
    posturePitch?: number;
  }
> = {
  guide: { heightScale: 1.0, widthScale: 1.08, skinTone: 0xe6c3b2, garmentColor: 0x578052, pantsColor: 0x4b5349, hairColor: 0x4a3525 },
  archivist: { heightScale: 1.08, widthScale: 0.94, skinTone: 0xedd1c0, garmentColor: 0x854957, pantsColor: 0x353b45, hairColor: 0x625a54 },
  historian: { heightScale: 0.96, widthScale: 1.02, skinTone: 0xdab49e, garmentColor: 0x5e5441, pantsColor: 0x3e3a32, hairColor: 0xd8d3cb, posturePitch: 0.14 },
  fisherman: { heightScale: 1.02, widthScale: 1.1, skinTone: 0xdba98d, garmentColor: 0x4f6d5c, pantsColor: 0x695d4a, hairColor: 0x6e5948 },
  vendor_fruit: { heightScale: 0.99, widthScale: 1.05, skinTone: 0xc98e6a, garmentColor: 0xbe6448, pantsColor: 0x4a4e57, hairColor: 0x262124 },
  vendor_flower: { heightScale: 0.97, widthScale: 0.92, skinTone: 0xedd0be, garmentColor: 0x6d9374, pantsColor: 0x695d4c, hairColor: 0x8e5232 },
  baker: { heightScale: 1.01, widthScale: 1.12, skinTone: 0xe8c4b0, garmentColor: 0xd9d2c4, pantsColor: 0x3f434a, hairColor: 0x4b382a },
  courier: { heightScale: 1.02, widthScale: 0.94, skinTone: 0xc48b6b, garmentColor: 0x476f94, pantsColor: 0x2f3842, hairColor: 0x1e1d21 },
  sweeper: { heightScale: 0.98, widthScale: 1.0, skinTone: 0xdba98c, garmentColor: 0x9b7a48, pantsColor: 0x49453e, hairColor: 0x7d766d },
  townsperson: { heightScale: 1.0, widthScale: 0.98, skinTone: 0xe0bba6, garmentColor: 0x74688f, pantsColor: 0x3d434a, hairColor: 0x3d2a20 },
  kid_a: { heightScale: 0.72, widthScale: 0.74, skinTone: 0xe8c5b4, garmentColor: 0xc98c44, pantsColor: 0x4a5547, hairColor: 0x3b2a20 },
  kid_b: { heightScale: 0.7, widthScale: 0.72, skinTone: 0xc79274, garmentColor: 0x4b7c9c, pantsColor: 0x3d4854, hairColor: 0x221f24 },
  cyclist: { heightScale: 0.9, widthScale: 0.88, skinTone: 0xe2bea8, garmentColor: 0x57758c, pantsColor: 0x353b42, hairColor: 0x2d221c },
};

/**
 * Artisanal multi-segment villager builder with distinct height/build proportions,
 * sculpted layered garments, individualized hair/headwear, eye blinking & working tools.
 */
export function createStylizedVillager(
  bank: MaterialBank,
  kind: VillagerArchetype,
  accentColor?: number
): AnimatedVillager {
  const spec = ARCHETYPE_SPECS[kind];
  const root = new THREE.Group();
  const body = new THREE.Group();
  const torso = new THREE.Group();
  root.add(body);

  const sitting = kind === 'fisherman';
  root.scale.set(spec.widthScale, spec.heightScale, spec.widthScale);

  if (!sitting) {
    const sh = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 22),
      new THREE.MeshBasicMaterial({ color: 0x1b2118, transparent: true, opacity: 0.24, depthWrite: false })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.014;
    root.add(sh);
  }

  const skin = bank.skin(spec.skinTone);
  const scleraMat = bank.plaster(0xfaf8f2);
  const irisMat = bank.leather(0x1b1e23);
  const shoeMat = bank.leather(0x47301e);
  const shoeGeo = makeShoeProfile();
  const pantsMat = bank.fabric(spec.pantsColor);
  const garmentMat = bank.fabric(accentColor ?? spec.garmentColor);
  const hairMat = bank.fabric(spec.hairColor);

  // Two-Segment Leg (Thigh + Knee + Calf)
  const thighGeo = makeLatheGarment([[0.068, -0.34], [0.08, -0.16], [0.088, -0.04], [0.074, 0]], 14);
  const calfGeo = makeLatheGarment([[0.052, -0.32], [0.064, -0.16], [0.068, -0.03], [0.056, 0]], 14);

  const makeLeg = (side: -1 | 1) => {
    const lg = new THREE.Group();
    lg.position.set(side * 0.125, sitting ? 0.36 : 0.74, sitting ? 0.18 : 0);
    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.castShadow = true;
    const knee = new THREE.Group();
    knee.position.set(0, -0.34, 0);
    const calf = new THREE.Mesh(calfGeo, pantsMat);
    calf.castShadow = true;
    const boot = new THREE.Mesh(shoeGeo, shoeMat);
    boot.position.set(0, -0.34, 0.045);
    boot.castShadow = true;
    knee.add(calf, boot);
    lg.add(thigh, knee);
    if (sitting) {
      lg.rotation.x = -0.52;
      knee.rotation.x = 0.25;
    }
    lg.userData = { knee };
    return lg;
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);
  body.add(legL, legR);

  const torsoY = sitting ? 0.42 : 0.72;
  torso.position.y = torsoY;
  if (spec.posturePitch) torso.rotation.x = spec.posturePitch;
  body.add(torso);

  // Distinct Torso & Costume Layering
  if (kind === 'guide') {
    const sweaterGeo = makeLatheGarment([
      [0.24, -0.04],
      [0.29, 0.18],
      [0.25, 0.44],
      [0.19, 0.64],
      [0.09, 0.72],
    ]);
    sweaterGeo.scale(1.06, 1, 0.84);
    const sweater = new THREE.Mesh(sweaterGeo, garmentMat);
    sweater.castShadow = true;
    const scarfMat = bank.fabric(0xc9963b);
    const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.048, 8, 20), scarfMat);
    scarfRing.rotation.x = Math.PI / 2;
    scarfRing.position.y = 0.68;
    const scarfEnd = new THREE.Mesh(
      createTaperedBranchGeometry(
        [new THREE.Vector3(0.08, 0.64, 0.18), new THREE.Vector3(0.11, 0.46, 0.22), new THREE.Vector3(0.13, 0.28, 0.2)],
        0.048,
        0.036,
        6,
        8
      ),
      scarfMat
    );
    torso.add(sweater, scarfRing, scarfEnd);
  } else if (kind === 'archivist') {
    const coatGeo = makeLatheGarment([
      [0.28, -0.14],
      [0.24, 0.16],
      [0.23, 0.45],
      [0.21, 0.66],
      [0.09, 0.73],
    ]);
    coatGeo.scale(1.08, 1, 0.78);
    const coat = new THREE.Mesh(coatGeo, garmentMat);
    coat.castShadow = true;
    const shirtBib = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.5, 0.04), bank.fabric(0xf2ede0));
    shirtBib.position.set(0, 0.42, 0.175);
    const bowtie = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 0.03), bank.fabric(0x9c3934));
    bowtie.position.set(0, 0.65, 0.195);
    torso.add(coat, shirtBib, bowtie);
  } else if (kind === 'historian') {
    const cloakGeo = makeLatheGarment([
      [0.34, -0.12],
      [0.3, 0.15],
      [0.24, 0.48],
      [0.18, 0.68],
      [0.1, 0.74],
    ]);
    const cloak = new THREE.Mesh(cloakGeo, garmentMat);
    cloak.castShadow = true;
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.022, 6, 20), bank.leather(0x5e3c23));
    strap.rotation.set(0.45, 0.25, 0.72);
    strap.position.set(0, 0.38, 0.02);
    torso.add(cloak, strap);
  } else {
    const tunicGeo = makeLatheGarment([
      [0.21, -0.02],
      [0.23, 0.25],
      [0.22, 0.52],
      [0.17, 0.66],
      [0.09, 0.71],
    ]);
    tunicGeo.scale(1.06, 1, 0.78);
    const tunic = new THREE.Mesh(tunicGeo, garmentMat);
    tunic.castShadow = true;
    torso.add(tunic);

    if (kind === 'fisherman') {
      const vest = new THREE.Mesh(
        makeLatheGarment([[0.225, 0.05], [0.24, 0.35], [0.22, 0.6], [0.16, 0.68]]),
        bank.fabric(0x9e8c68)
      );
      vest.scale.set(1.06, 1, 0.8);
      torso.add(vest);
    } else if (kind === 'vendor_fruit' || kind === 'vendor_flower' || kind === 'baker') {
      const apronColor = kind === 'baker' ? 0xf6f1e4 : kind === 'vendor_flower' ? 0xe5dfb8 : 0xc9be9f;
      const apron = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.52, 0.05), bank.fabric(apronColor));
      apron.position.set(0, 0.32, 0.165);
      torso.add(apron);
    } else if (kind === 'courier') {
      const satchel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.08), bank.leather(0x6e4727));
      satchel.position.set(-0.22, 0.22, 0.04);
      satchel.rotation.z = 0.15;
      torso.add(satchel);
    }
  }

  // Two-Segment Articulated Arms
  const upperArmGeo = makeLatheGarment([[0.056, -0.22], [0.06, -0.11], [0.064, -0.02], [0.048, 0]], 12);
  const foreGeo = makeLatheGarment([[0.042, -0.22], [0.048, -0.11], [0.053, 0]], 12);

  const makeArm = (side: -1 | 1) => {
    const ag = new THREE.Group();
    ag.position.set(side * 0.265, 0.61, 0);
    ag.rotation.z = side * 0.07;
    const upper = new THREE.Mesh(upperArmGeo, garmentMat);
    upper.castShadow = true;
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.22, 0);
    const fore = new THREE.Mesh(foreGeo, kind === 'baker' || kind === 'vendor_fruit' ? skin : garmentMat);
    fore.castShadow = true;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.07, 0.042), skin);
    hand.position.y = -0.24;
    elbow.add(fore, hand);
    ag.add(upper, elbow);
    ag.userData = { elbow };
    return ag;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);
  torso.add(armL, armR);

  let propTool: THREE.Object3D | undefined;
  if (kind === 'archivist') {
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.025), bank.timber(0x7c5534));
    board.position.set(0.02, -0.22, 0.14);
    board.rotation.x = -0.8;
    const paper = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.26, 0.01), bank.plaster(0xfaf6eb));
    paper.position.z = 0.018;
    board.add(paper);
    (armR.userData.elbow as THREE.Group).add(board);
    armR.rotation.x = -0.55;
    propTool = board;
  } else if (kind === 'fisherman') {
    const rodPts = [
      new THREE.Vector3(0, -0.24, 0.05),
      new THREE.Vector3(0, 0.6, 1.1),
      new THREE.Vector3(0, 1.45, 2.3),
      new THREE.Vector3(0, 1.65, 3.25),
    ];
    const rod = new THREE.Mesh(createTaperedBranchGeometry(rodPts, 0.028, 0.008, 12, 8), bank.timber(0x785630));
    rod.castShadow = true;
    (armR.userData.elbow as THREE.Group).add(rod);
    armR.rotation.x = -0.38;
    propTool = rod;
  } else if (kind === 'sweeper') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 1.35, 8), bank.timber(0x885f36));
    handle.position.set(0, -0.1, 0.16);
    handle.rotation.x = 0.45;
    const bristles = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 8), bank.fabric(0xc6ab6e));
    bristles.position.set(0, -0.68, 0.44);
    bristles.rotation.x = 0.45;
    const broom = new THREE.Group();
    broom.add(handle, bristles);
    (armR.userData.elbow as THREE.Group).add(broom);
    armR.rotation.x = -0.45;
    propTool = broom;
  } else if (kind === 'vendor_flower') {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.2, 10), bank.metal(0x6e8fa3));
    can.position.set(0, -0.28, 0.08);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.032, 0.18, 8), bank.metal(0x6e8fa3));
    spout.rotation.x = 1.05;
    spout.position.set(0, -0.25, 0.2);
    const groupCan = new THREE.Group();
    groupCan.add(can, spout);
    (armR.userData.elbow as THREE.Group).add(groupCan);
    propTool = groupCan;
  } else if (kind === 'historian') {
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, 1.65, 8), bank.timber(0x5c3e24));
    staff.position.set(0.03, -0.12, 0.08);
    staff.castShadow = true;
    (armL.userData.elbow as THREE.Group).add(staff);
    propTool = staff;
  }

  // Sculpted Expressive Head with Eyelids, Nose Bridge, Hair Locks & Individual Hats
  const head = new THREE.Group();
  head.position.set(0, 0.72, 0);

  const neck = new THREE.Mesh(makeLatheGarment([[0.068, 0], [0.058, 0.06], [0.062, 0.12]]), skin);
  const skull = new THREE.Mesh(
    makeLatheGarment([
      [0.01, 0.05],
      [0.112, 0.1],
      [0.162, 0.21],
      [0.158, 0.31],
      [0.09, 0.39],
      [0.01, 0.41],
    ]),
    skin
  );
  skull.scale.set(0.95, 1, 0.98);
  skull.castShadow = true;

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.052, 8), bank.skin(spec.skinTone));
  nose.rotation.x = Math.PI * 0.35;
  nose.position.set(0, 0.215, 0.164);

  const makeEye = (sx: number) => {
    const eg = new THREE.Group();
    eg.position.set(sx * 0.056, 0.244, 0.146);
    const sc = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 8), scleraMat);
    sc.scale.set(1, 1.1, 0.55);
    const ir = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), irisMat);
    ir.position.z = 0.01;
    eg.add(sc, ir);
    return eg;
  };
  const eyeL = makeEye(-1);
  const eyeR = makeEye(1);

  const mouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.024, 0.005, 5, 10, Math.PI * 0.72),
    bank.skin(0x8c5144)
  );
  mouth.rotation.set(Math.PI * 0.12, 0, Math.PI * 1.14);
  mouth.position.set(0, 0.152, 0.148);

  head.add(neck, skull, nose, eyeL, eyeR, mouth);

  if (kind === 'guide') {
    const cap = new THREE.Mesh(
      makeLatheGarment([[0.175, 0.26], [0.165, 0.36], [0.09, 0.43], [0.01, 0.45]]),
      bank.fabric(0x3a6452)
    );
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), bank.fabric(0xc9963b));
    pom.position.y = 0.47;
    head.add(cap, pom);
  } else if (kind === 'archivist') {
    const fMat = bank.metal(0x282b30);
    const rimL = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.006, 6, 16), fMat);
    rimL.position.set(-0.056, 0.244, 0.164);
    const rimR = rimL.clone();
    rimR.position.x = 0.056;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.172, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
    hair.position.set(0, 0.25, -0.015);
    head.add(rimL, rimR, hair);
  } else if (kind === 'historian') {
    const hood = new THREE.Mesh(makeLatheGarment([[0.195, 0.22], [0.185, 0.35], [0.11, 0.45], [0.02, 0.47]]), garmentMat);
    hood.position.z = -0.02;
    hood.rotation.x = -0.22;
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.18, 8), hairMat);
    beard.rotation.x = Math.PI;
    beard.position.set(0, 0.09, 0.115);
    head.add(hood, beard);
  } else if (kind === 'fisherman' || kind === 'sweeper' || kind === 'vendor_flower') {
    const brimCol = kind === 'vendor_flower' ? 0xd8c382 : 0xcbb375;
    const hatGeo = makeLatheGarment([
      [0.34, 0.32],
      [0.24, 0.35],
      [0.175, 0.365],
      [0.165, 0.46],
      [0.11, 0.49],
      [0.01, 0.5],
    ]);
    const hat = new THREE.Mesh(hatGeo, bank.fabric(brimCol));
    hat.castShadow = true;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.178, 0.032, 16), bank.fabric(kind === 'vendor_flower' ? 0xb5594c : 0x4b634d));
    band.position.y = 0.38;
    head.add(hat, band);
  } else if (kind === 'baker') {
    const toque = new THREE.Mesh(
      makeLatheGarment([[0.16, 0.31], [0.17, 0.4], [0.2, 0.5], [0.16, 0.56], [0.01, 0.57]]),
      bank.fabric(0xf8f5ec)
    );
    toque.castShadow = true;
    head.add(toque);
  } else {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.168, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
    crown.position.set(0, 0.25, -0.015);
    const frontLock = new THREE.Mesh(
      createTaperedBranchGeometry([new THREE.Vector3(-0.04, 0.39, 0.02), new THREE.Vector3(0.06, 0.36, 0.13)], 0.048, 0.018, 6, 6),
      hairMat
    );
    head.add(crown, frontLock);
    if (kind === 'courier') {
      const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.024, 0.11), bank.fabric(0x2a4563));
      capBrim.position.set(0, 0.32, 0.16);
      capBrim.rotation.x = 0.16;
      head.add(capBrim);
    }
  }

  torso.add(head);

  const GLB_VILLAGER_MAP: Partial<Record<VillagerArchetype, string>> = {
    guide: 'Villager_guide',
    archivist: 'Villager_archivist',
    historian: 'Villager_historian',
    fisherman: 'Villager_fisherman',
    vendor_fruit: 'Villager_vendor',
    vendor_flower: 'Villager_flower_vendor',
    baker: 'Villager_baker',
    courier: 'Villager_courier',
    sweeper: 'Villager_sweeper',
    townsperson: 'Villager_townsperson',
    kid_a: 'Villager_kid',
    kid_b: 'Villager_kid',
  };
  const glbName = GLB_VILLAGER_MAP[kind];
  if (glbName) {
    void ensureBlenderAssetsLoaded().then(() => {
      const glbVillager = cloneBlenderVillagerNode(glbName);
      if (!glbVillager) return;
      root.scale.set(1, 1, 1);

      while (torso.children.length > 0) torso.remove(torso.children[0]!);
      while (head.children.length > 0) head.remove(head.children[0]!);
      while (armL.children.length > 0) armL.remove(armL.children[0]!);
      while (armR.children.length > 0) armR.remove(armR.children[0]!);
      while (legL.children.length > 0) legL.remove(legL.children[0]!);
      while (legR.children.length > 0) legR.remove(legR.children[0]!);

      const ws = spec.widthScale;
      torso.position.set(0, torsoY, 0);
      torso.rotation.set(0, 0, 0);
      head.position.set(0, 0.7, 0);
      armL.position.set(-0.185 * ws, 0.5, 0);
      armR.position.set(0.185 * ws, 0.5, 0);
      armL.rotation.set(0, 0, 0);
      armR.rotation.set(0, 0, 0);
      legL.position.set(-0.09 * ws, 0.72, 0);
      legR.position.set(0.09 * ws, 0.72, 0);
      legL.rotation.set(0, 0, 0);
      legR.rotation.set(0, 0, 0);
      torso.add(armL, armR, head);

      const box = new THREE.Box3();
      const center = new THREE.Vector3();
      const children = [...glbVillager.children];
      for (const ch of children) {
        glbVillager.remove(ch);
        ch.updateMatrixWorld(true);
        box.setFromObject(ch);
        box.getCenter(center);

        const nm = ch.name;
        let target: THREE.Group = torso;
        let ox = 0;
        let oy = torsoY;

        if (nm.includes('_Skull') || nm.includes('_Hat') || nm.includes('_Hair') || center.y > torsoY + 0.73) {
          target = head;
          oy = torsoY + 0.7;
        } else if (
          nm.includes('_ArmL') ||
          (!nm.includes('Torso') && !nm.includes('Apron') && !nm.includes('Leg') && center.x < -0.19 && center.y > torsoY)
        ) {
          target = armL;
          ox = armL.position.x;
          oy = torsoY + armL.position.y;
        } else if (
          nm.includes('_ArmR') ||
          (!nm.includes('Torso') && !nm.includes('Apron') && !nm.includes('Leg') && center.x > 0.19 && center.y > torsoY)
        ) {
          target = armR;
          ox = armR.position.x;
          oy = torsoY + armR.position.y;
        } else if (
          !sitting &&
          (nm.includes('_LegL') || (!nm.includes('Torso') && !nm.includes('Apron') && center.y < 0.45 && center.x < -0.02))
        ) {
          target = legL;
          ox = legL.position.x;
          oy = legL.position.y;
        } else if (
          !sitting &&
          (nm.includes('_LegR') || (!nm.includes('Torso') && !nm.includes('Apron') && center.y < 0.45 && center.x > 0.02))
        ) {
          target = legR;
          ox = legR.position.x;
          oy = legR.position.y;
        } else if (sitting && center.y < 0.42 && !nm.includes('Torso')) {
          target = body;
          oy = 0;
        }

        ch.position.set(ch.position.x - ox, ch.position.y - oy, ch.position.z);
        target.add(ch);
      }

      if (propTool && !sitting) {
        armR.add(propTool);
        propTool.position.set(0.06, -0.34, 0.04);
      }
    });
  }

  return { root, body, torso, head, armL, armR, legL, legR, eyeL, eyeR, propTool };
}
