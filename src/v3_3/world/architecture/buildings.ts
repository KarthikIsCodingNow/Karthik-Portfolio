import * as THREE from 'three';
import { ART_PALETTE, type MaterialBank } from '../materials/artBible';
import { calculateClockAngles } from '../environment/skyAndAtmosphere';
import { createIrregularStoneGeometry } from '../geometry/organicMeshes';
import {
  cloneBlenderArchitectureNode,
  cloneBlenderExhibitNode,
  cloneBlenderPropNode,
  ensureBlenderAssetsLoaded,
} from '../gltfModelBank';

/**
 * Creates a true pitched gabled roof with overhanging eaves, cream fascia trim & ridge cap
 * using THREE.ExtrudeGeometry rather than ConeGeometry pyramids!
 */
function createGabledRoof(
  bank: MaterialBank,
  spanX: number,
  depthZ: number,
  peakH: number,
  overhang: number,
  roofMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const halfW = spanX / 2 + overhang;
  const fullZ = depthZ + overhang * 2;
  const thick = 0.14;

  // Sloped roof deck planes (Left & Right slopes meeting crisply at ridge)
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-halfW, 0);
  roofShape.lineTo(0, peakH);
  roofShape.lineTo(halfW, 0);
  roofShape.lineTo(halfW - 0.1, -thick);
  roofShape.lineTo(0, peakH - thick);
  roofShape.lineTo(-halfW + 0.1, -thick);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: fullZ,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  roofGeo.translate(0, 0, -fullZ / 2);
  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  g.add(roofMesh);

  // Cream gable pediment wall fill inside triangle
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-spanX / 2, -0.02);
  gableShape.lineTo(spanX / 2, -0.02);
  gableShape.lineTo(0, peakH - thick);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: depthZ - 0.03, bevelEnabled: false });
  gableGeo.translate(0, 0, -(depthZ - 0.03) / 2);
  const gableWall = new THREE.Mesh(gableGeo, bank.plaster(ART_PALETTE.creamPlaster));
  gableWall.castShadow = true;
  g.add(gableWall);

  // Rounded clay/slate ridge tile beam along crown
  const ridge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, fullZ + 0.06, 8),
    bank.paintedWood(0x3a3e46)
  );
  ridge.rotation.x = Math.PI / 2;
  ridge.position.y = peakH + 0.02;
  ridge.castShadow = true;
  g.add(ridge);

  return g;
}

function addRecessedWindow(
  parent: THREE.Group,
  bank: MaterialBank,
  x: number,
  y: number,
  z: number,
  w = 0.85,
  h = 1.05,
  withShutters = false,
  flowerBox = false
) {
  const wg = new THREE.Group();
  const frameMat = bank.paintedWood(ART_PALETTE.paintedCream);
  const glassMat = bank.glass(0x354957, 1);

  // Strict non-coplanar Z separation: backing glass at +0.025, mullions at +0.052, outer trim around edges
  const innerGlass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassMat);
  innerGlass.position.z = 0.025;

  const topTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 0.09, 0.1), frameMat);
  topTrim.position.set(0, h / 2 + 0.045, 0.055);
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.08, h, 0.1), frameMat);
  sideL.position.set(-w / 2 - 0.04, 0, 0.055);
  const sideR = sideL.clone();
  sideR.position.x = w / 2 + 0.04;
  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.11, 0.16), bank.stone(ART_PALETTE.curbStone));
  sill.position.set(0, -h / 2 - 0.055, 0.085);
  sill.castShadow = true;

  const mV = new THREE.Mesh(new THREE.BoxGeometry(0.036, h - 0.02, 0.03), frameMat);
  mV.position.z = 0.052;
  const mH = new THREE.Mesh(new THREE.BoxGeometry(w - 0.02, 0.036, 0.03), frameMat);
  mH.position.z = 0.052;

  wg.add(innerGlass, topTrim, sideL, sideR, sill, mV, mH);

  if (withShutters) {
    const shMat = bank.paintedWood(ART_PALETTE.forestTrim);
    const shL = new THREE.Mesh(new THREE.BoxGeometry(w * 0.34, h, 0.05), shMat);
    shL.position.set(-w / 2 - 0.26, 0, 0.045);
    const shR = shL.clone();
    shR.position.x = w / 2 + 0.26;
    wg.add(shL, shR);
  }

  if (flowerBox) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.18, 0.24), bank.timber(0x7c5432));
    box.position.set(0, -h / 2 - 0.18, 0.12);
    box.castShadow = true;
    const soil = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, 0.18), bank.stone(0x4b3b2c));
    soil.position.set(0, -h / 2 - 0.09, 0.12);
    wg.add(box, soil);
    const bCols = [0xd98a96, 0xe8cd78, 0x769458];
    for (let f = -1; f <= 1; f++) {
      const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.09, 0), bank.foliage(bCols[f + 1]!));
      fl.position.set(f * 0.26, -h / 2 - 0.02, 0.13);
      wg.add(fl);
    }
  }

  wg.position.set(x, y, z);
  parent.add(wg);
}

/**
 * Town Hall Civic Manor (`0, -39.2`)
 * Cross-winged stone-and-plaster civic hall with gabled end pavilions, turned portico columns,
 * clock cupola & spire, corner quoins, and recessed multi-pane sash windows.
 */
export function createTownHallLandmark(bank: MaterialBank, x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const w = 11.4;
  const h = 4.25;
  const d = 5.4;

  // Weathered brick + dressed limestone drip course plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.48, 0.56, d + 0.48), bank.brick());
  plinth.position.y = 0.28;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  const dripCourse = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.58, 0.1, d + 0.58),
    bank.stone(ART_PALETTE.curbStone)
  );
  dripCourse.position.y = 0.58;
  g.add(plinth, dripCourse);

  // Main plaster hall core
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bank.plaster(ART_PALETTE.creamPlaster));
  body.position.y = 0.56 + h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Stone corner quoin blocks on front outer edges
  const quoinMat = bank.stone(ART_PALETTE.curbStone);
  for (const sx of [-w / 2 - 0.04, w / 2 + 0.04]) {
    for (let q = 0; q < 5; q++) {
      const qBlock = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.55), quoinMat);
      qBlock.position.set(sx, 0.88 + q * 0.78, d / 2 - 0.12);
      qBlock.castShadow = true;
      g.add(qBlock);
    }
  }

  // Main pitched slate roof + cross-wing forward pavilions on East & West ends
  const mainRoof = createGabledRoof(bank, w, d, 2.05, 0.48, bank.slateRoof());
  mainRoof.position.y = 0.56 + h;
  g.add(mainRoof);

  for (const wx of [-3.95, 3.95]) {
    const wingBody = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, h - 0.35, 1.3),
      bank.plaster(ART_PALETTE.creamPlaster)
    );
    wingBody.position.set(wx, 0.56 + (h - 0.35) / 2, d / 2 + 0.42);
    wingBody.castShadow = true;
    wingBody.receiveShadow = true;

    const wingRoof = createGabledRoof(bank, 3.2, 4.4, 1.35, 0.3, bank.slateRoof());
    wingRoof.rotation.y = Math.PI / 2;
    wingRoof.position.set(wx, 0.56 + h - 0.35, d / 2 - 1.1);
    g.add(wingBody, wingRoof);

    // Chimneys rising above east & west cross wings
    const chim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.9, 0.56), bank.brick());
    chim.position.set(wx + (wx < 0 ? -0.95 : 0.95), h + 1.9, -0.5);
    chim.castShadow = true;
    g.add(chim);
  }

  // Central octagonal-style clock lantern cupola rising cleanly from ridge
  const cupola = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 1.3, 1.5),
    bank.paintedWood(ART_PALETTE.paintedCream)
  );
  cupola.position.y = 0.56 + h + 2.05;
  cupola.castShadow = true;
  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.12, 1.35, 4), bank.slateRoof());
  spire.rotation.y = Math.PI / 4;
  spire.position.y = 0.56 + h + 3.35;
  spire.castShadow = true;
  g.add(cupola, spire);

  // Stone entry steps + 4 classical turned columns + pitched portico canopy
  const stepMat = bank.stone(ART_PALETTE.curbStone);
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.2, 1.55), stepMat);
  step1.position.set(0, 0.1, d / 2 + 0.72);
  step1.receiveShadow = true;
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 1.15), stepMat);
  step2.position.set(0, 0.31, d / 2 + 0.52);
  g.add(step1, step2);

  const colMat = bank.paintedWood(ART_PALETTE.paintedCream);
  for (const cx of [-1.42, -0.68, 0.68, 1.42]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 3.65, 12), colMat);
    col.position.set(cx, 2.24, d / 2 + 0.95);
    col.castShadow = true;
    g.add(col);
  }
  const porticoRoof = createGabledRoof(bank, 3.55, 1.55, 1.0, 0.24, bank.slateRoof());
  porticoRoof.position.set(0, 4.08, d / 2 + 0.48);
  g.add(porticoRoof);

  // Live Analog Town Hall Clock centered on portico gable (rotates around dial center pivot)
  const clockCenterY = 4.55;
  const clockZ = d / 2 + 1.32;
  const clockRim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.52, 0.52, 0.14, 24),
    bank.metal(ART_PALETTE.antiqueBrass, true)
  );
  clockRim.rotation.x = Math.PI / 2;
  clockRim.position.set(0, clockCenterY, d / 2 + 1.24);
  const clockDial = new THREE.Mesh(new THREE.CircleGeometry(0.44, 24), bank.plaster(0xfcf8ef));
  clockDial.position.set(0, clockCenterY, clockZ);

  // 12 Roman tick marks around clock dial
  const darkMetal = bank.metal(0x22252a);
  for (let hr = 0; hr < 12; hr++) {
    const a = (hr / 12) * Math.PI * 2;
    const tick = new THREE.Mesh(
      new THREE.BoxGeometry(hr % 3 === 0 ? 0.032 : 0.018, hr % 3 === 0 ? 0.08 : 0.048, 0.015),
      darkMetal
    );
    tick.position.set(Math.sin(a) * 0.36, clockCenterY + Math.cos(a) * 0.36, clockZ + 0.01);
    tick.rotation.z = -a;
    g.add(tick);
  }

  const hourPivot = new THREE.Group();
  hourPivot.position.set(0, clockCenterY, clockZ + 0.02);
  const hBlade = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.22, 0.018), darkMetal);
  hBlade.position.y = 0.095;
  hourPivot.add(hBlade);

  const minutePivot = new THREE.Group();
  minutePivot.position.set(0, clockCenterY, clockZ + 0.035);
  const mBlade = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.33, 0.018), darkMetal);
  mBlade.position.y = 0.145;
  minutePivot.add(mBlade);

  const secondPivot = new THREE.Group();
  secondPivot.position.set(0, clockCenterY, clockZ + 0.048);
  const sBlade = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.36, 0.014), bank.fabric(0xb84032));
  sBlade.position.y = 0.15;
  secondPivot.add(sBlade);

  const centerPin = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), bank.metal(ART_PALETTE.antiqueBrass, true));
  centerPin.position.set(0, clockCenterY, clockZ + 0.055);
  g.add(clockRim, clockDial, hourPivot, minutePivot, secondPivot, centerPin);

  const updateClock = (now: Date) => {
    const angles = calculateClockAngles(now);
    const glbHp = g.userData.glbClockHour as THREE.Object3D | undefined;
    const glbMp = g.userData.glbClockMinute as THREE.Object3D | undefined;
    const glbSp = g.userData.glbClockSecond as THREE.Object3D | undefined;
    if (glbHp && glbMp && glbSp) {
      // glTF node ClockHourPivot rotates around Z in Three.js
      glbHp.rotation.z = angles.hourRad;
      glbMp.rotation.z = angles.minuteRad;
      glbSp.rotation.z = angles.secondRad;
    } else {
      hourPivot.rotation.z = angles.hourRad;
      minutePivot.rotation.z = angles.minuteRad;
      secondPivot.rotation.z = angles.secondRad;
    }
  };
  updateClock(new Date());
  g.userData.updateClock = updateClock;

  // Hydrate full Blender-modeled TownHall_Root seamlessly when GLB arrives
  void ensureBlenderAssetsLoaded().then(() => {
    const glbHall = cloneBlenderArchitectureNode('TownHall_Root');
    if (!glbHall) return;
    while (g.children.length > 0) g.remove(g.children[0]!);
    const hPiv = glbHall.getObjectByName('ClockHourPivot');
    const mPiv = glbHall.getObjectByName('ClockMinutePivot');
    const sPiv = glbHall.getObjectByName('ClockSecondPivot');
    // Check Clock rotation axis in glTF: Y-up converted (-Z_blender -> -Y_three, wait: Clock hands extend +Z_blender -> +Y_three, dial faces -Y_blender -> +Z_three! So clockwise rotation around +Z_three is rotation.z!)
    if (hPiv && mPiv && sPiv) {
      g.userData.glbClockHour = hPiv;
      g.userData.glbClockMinute = mPiv;
      g.userData.glbClockSecond = sPiv;
    }
    g.add(glbHall);
  });

  // Double paneled oak entrance doors with arched trim & brass handles
  const doorOak = bank.timber(0x825530);
  const doorTrim = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.5, 0.09), colMat);
  doorTrim.position.set(0, 1.66, d / 2 + 0.05);
  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.32, 0.09), doorOak);
  doorPanel.position.set(0, 1.6, d / 2 + 0.1);
  const handle = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 8), bank.metal(ART_PALETTE.antiqueBrass, true));
  handle.position.set(0.17, 1.56, d / 2 + 0.185);
  g.add(doorTrim, doorPanel, handle);

  for (const wx of [-4.0, -2.5, 2.5, 4.0]) {
    addRecessedWindow(
      g,
      bank,
      wx,
      2.65,
      d / 2 + (Math.abs(wx) > 3.2 ? 1.08 : 0.02),
      0.86,
      1.24,
      true,
      Math.abs(wx) > 3.2
    );
  }

  g.position.set(x, 0, z);
  return g;
}

/**
 * Five Architecturally Distinct Studios (NO toy props stacked on roofs!)
 */
export function createProjectStudio(
  bank: MaterialBank,
  variant: 'vision' | 'cyber' | 'arcade' | 'ecology' | 'foundry',
  x: number,
  z: number
): THREE.Group {
  const g = new THREE.Group();

  const specs = {
    vision: { w: 4.5, h: 2.85, d: 3.6, wall: bank.plaster(0xe3dbc9), roof: bank.brick(0xa86452) },
    cyber: { w: 4.2, h: 3.2, d: 3.4, wall: bank.plaster(0xc4ccd1), roof: bank.slateRoof() },
    arcade: { w: 4.6, h: 2.95, d: 3.4, wall: bank.paintedWood(ART_PALETTE.shopNavy), roof: bank.slateRoof() },
    ecology: { w: 5.2, h: 2.75, d: 3.7, wall: bank.paintedWood(0x697a63), roof: bank.slateRoof(0x708f75) },
    foundry: { w: 4.9, h: 3.05, d: 3.7, wall: bank.brick(), roof: bank.slateRoof() },
  }[variant];

  // Grounded masonry plinth
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(specs.w + 0.24, 0.4, specs.d + 0.24),
    bank.stone(ART_PALETTE.curbStone)
  );
  plinth.position.y = 0.2;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);

  const wall = new THREE.Mesh(new THREE.BoxGeometry(specs.w, specs.h, specs.d), specs.wall);
  wall.position.y = 0.4 + specs.h / 2;
  wall.castShadow = true;
  wall.receiveShadow = true;
  g.add(wall);

  // Authentic pitched gable roof + perpendicular cross-wing dormer bay so zero buildings are flat boxes!
  const roof = createGabledRoof(bank, specs.w, specs.d, 1.48, 0.38, specs.roof);
  roof.position.y = 0.4 + specs.h;
  g.add(roof);

  // Side cross-wing volume + pitched dormer roof giving genuine L-profile silhouette
  const wingW = specs.w * 0.44;
  const wingD = specs.d * 0.46;
  const wingWall = new THREE.Mesh(
    new THREE.BoxGeometry(wingW, specs.h - 0.18, wingD),
    specs.wall
  );
  wingWall.position.set(specs.w * 0.28, 0.4 + (specs.h - 0.18) / 2, specs.d * 0.24);
  wingWall.castShadow = true;
  wingWall.receiveShadow = true;
  const wingRoof = createGabledRoof(bank, wingW + 0.15, wingD + 0.25, 1.05, 0.24, specs.roof);
  wingRoof.rotation.y = Math.PI / 2;
  wingRoof.position.set(specs.w * 0.28, 0.4 + specs.h - 0.18, specs.d * 0.24);
  g.add(wingWall, wingRoof);

  // Corner timber framing beams + drip molding around plinth
  const trimBeamMat = bank.paintedWood(ART_PALETTE.paintedCream);
  for (const cx of [-specs.w / 2 - 0.02, specs.w / 2 + 0.02]) {
    const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.14, specs.h, 0.14), trimBeamMat);
    pilaster.position.set(cx, 0.4 + specs.h / 2, specs.d / 2 - 0.02);
    g.add(pilaster);
  }

  // Brick Chimney on cozy residential studios
  if (variant === 'vision' || variant === 'foundry' || variant === 'cyber') {
    const ch = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.5, 0.46), bank.brick());
    ch.position.set(specs.w * 0.26, specs.h + 1.25, -specs.d * 0.16);
    ch.castShadow = true;
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.24, 10), bank.ceramic(0x9e5942));
    pot.position.set(specs.w * 0.26, specs.h + 2.1, -specs.d * 0.16);
    g.add(ch, pot);
  }

  // Oak door & stone stoop (strict non-overlapping Z planes)
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.82, 0.08), bank.paintedWood(ART_PALETTE.paintedCream));
  doorFrame.position.set(-specs.w * 0.26, 1.31, specs.d / 2 + 0.045);
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.7, 0.08), bank.timber(0x825530));
  doorLeaf.position.set(-specs.w * 0.26, 1.26, specs.d / 2 + 0.095);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), bank.metal(ART_PALETTE.antiqueBrass, true));
  knob.position.set(-specs.w * 0.26 + 0.28, 1.22, specs.d / 2 + 0.165);
  const stoop = new THREE.Mesh(
    createIrregularStoneGeometry(0.7, 0.36, 0.12, 6, 4),
    bank.stone(ART_PALETTE.curbStone)
  );
  stoop.position.set(-specs.w * 0.26, 0.02, specs.d / 2 + 0.36);
  stoop.receiveShadow = true;
  g.add(doorFrame, doorLeaf, knob, stoop);

  // Bespoke Architectural Details per Studio
  if (variant === 'vision') {
    addRecessedWindow(g, bank, specs.w * 0.22, 1.85, specs.d / 2 + 0.01, 1.18, 1.12, true, true);
    // Natural grounded surveyor tripod standing next to garden wall
    const tripod = new THREE.Group();
    tripod.position.set(specs.w * 0.32, 0, specs.d / 2 + 0.85);
    const iron = bank.metal(ART_PALETTE.wroughtIron);
    for (const [lx, lz, rx, rz] of [[-0.14, 0.14, 0.2, 0.2], [0.14, 0.14, 0.2, -0.2], [0, -0.18, -0.22, 0]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.05, 6), iron);
      leg.position.set(lx, 0.52, lz);
      leg.rotation.set(rx, 0, rz);
      tripod.add(leg);
    }
    const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.17, 0.18), bank.metal(0x2d3238));
    camBody.position.y = 1.08;
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.065, 0.12, 12), bank.glass(0x5289a3, 1));
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 1.08, 0.12);
    tripod.add(camBody, lens);
    g.add(tripod);
  } else if (variant === 'cyber') {
    addRecessedWindow(g, bank, specs.w * 0.2, 2.0, specs.d / 2 + 0.01, 0.92, 1.02, true);
    // Architectural gable weathervane / compact signal receiver post
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.15, 8), bank.timber());
    post.position.set(specs.w * 0.32, 0.57, specs.d / 2 + 0.8);
    const relayBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.5), bank.paintedWood(0x3a546d));
    relayBox.position.set(specs.w * 0.32, 1.2, specs.d / 2 + 0.8);
    relayBox.castShadow = true;
    g.add(post, relayBox);
  } else if (variant === 'arcade') {
    // Proud projecting storefront bay (strictly non-intersecting Z layers to eliminate Z-fighting!)
    const backing = new THREE.Mesh(new THREE.BoxGeometry(1.86, 1.54, 0.14), bank.paintedWood(ART_PALETTE.paintedCream));
    backing.position.set(specs.w * 0.2, 1.45, specs.d / 2 + 0.075);
    const cavity = new THREE.Mesh(new THREE.BoxGeometry(1.66, 1.34, 0.06), bank.plaster(0x1b222a));
    cavity.position.set(specs.w * 0.2, 1.45, specs.d / 2 + 0.15);
    g.add(backing, cavity);

    const crtGlow = new THREE.MeshStandardMaterial({
      color: 0x7cb8ad,
      emissive: 0x356e64,
      emissiveIntensity: 0.72,
      roughness: 0.22,
    });
    for (const [tx, ty] of [[specs.w * 0.2 - 0.38, 1.15], [specs.w * 0.2 + 0.36, 1.15], [specs.w * 0.2, 1.68]]) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.38, 0.14), bank.paintedWood(0x63676e));
      box.position.set(tx, ty, specs.d / 2 + 0.22);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.25), crtGlow);
      scr.position.set(tx, ty, specs.d / 2 + 0.305);
      g.add(box, scr);
    }
  } else if (variant === 'ecology') {
    // Timber deck porch (environment1.jpeg!) + pitched framed glasshouse bay + potted saplings
    const deck = new THREE.Mesh(new THREE.BoxGeometry(specs.w + 0.35, 0.22, 1.4), bank.timber(0x9a704a));
    deck.position.set(0, 0.11, specs.d / 2 + 0.62);
    deck.receiveShadow = true;
    const glassBay = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 1.65, 1.25),
      bank.glass(0x9ec4b5, 0.56)
    );
    glassBay.position.set(specs.w * 0.22, 1.22, specs.d / 2 + 0.42);
    const frameBay = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.08, 1.32), bank.timber(0x57402d));
    frameBay.position.set(specs.w * 0.22, 2.06, specs.d / 2 + 0.42);
    g.add(deck, glassBay, frameBay);

    for (const px of [0.35, 1.05, 1.72]) {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.095, 0.22, 10), bank.ceramic(0x9c5540));
      pot.position.set(px, 0.33, specs.d / 2 + 0.98);
      const plant = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 1), bank.foliage(0x5c7d49));
      plant.position.set(px, 0.52, specs.d / 2 + 0.98);
      g.add(pot, plant);
    }
  } else {
    // Full-Stack Foundry shop awning + crates + wall sconce
    addRecessedWindow(g, bank, specs.w * 0.2, 1.92, specs.d / 2 + 0.01, 1.12, 1.02, true);
    const awning = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.1, 1.0), bank.fabric(0xa85243));
    awning.position.set(0.2, 2.32, specs.d / 2 + 0.42);
    awning.rotation.x = 0.28;
    awning.castShadow = true;
    const crate1 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.54, 0.62), bank.timber(0xa87c52));
    crate1.position.set(specs.w * 0.34, 0.27, specs.d / 2 + 0.72);
    crate1.castShadow = true;
    const crate2 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.46), bank.timber(0x8c633c));
    crate2.position.set(specs.w * 0.34, 0.75, specs.d / 2 + 0.72);
    crate2.rotation.y = 0.25;
    crate2.castShadow = true;
    g.add(awning, crate1, crate2);
  }

  // Hydrate Blender-sculpted studio GLB seamlessly while preserving position/collider footprint
  void ensureBlenderAssetsLoaded().then(() => {
    const glbStudio = cloneBlenderArchitectureNode(`Studio_${variant}`);
    if (!glbStudio) return;
    while (g.children.length > 0) g.remove(g.children[0]!);
    g.add(glbStudio);
  });

  g.position.set(x, 0, z);
  return g;
}

/**
 * Rune Stone Cove (`34.5, -30.5`) — hand-hewn tapered monoliths with inlaid glowing sigils.
 */
export function createRuneCove(bank: MaterialBank, cx = 34.5, cz = -30.5): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = bank.stone(ART_PALETTE.monolithSlate);
  const mossMat = bank.foliage(ART_PALETTE.leafMoss);
  const runeGlow = new THREE.MeshStandardMaterial({
    color: 0x73dad6,
    emissive: 0x3eb8b4,
    emissiveIntensity: 0.78,
    roughness: 0.35,
  });

  const gravel = new THREE.Mesh(new THREE.CircleGeometry(4.4, 28), bank.stone(0x9e988c));
  gravel.rotation.x = -Math.PI / 2;
  gravel.position.set(0, 0.015, 0);
  gravel.receiveShadow = true;
  g.add(gravel);

  const monolithConfigs: Array<{
    node: string;
    px: number;
    pz: number;
    h: number;
    rot: number;
  }> = [
    { node: 'Rune_Academics', px: -2.5, pz: 0.2, h: 2.35, rot: 0.18 },
    { node: 'Rune_Internship', px: -0.7, pz: -0.8, h: 2.95, rot: -0.09 },
    { node: 'Rune_Skills', px: 1.3, pz: -0.4, h: 2.6, rot: 0.12 },
    { node: 'Rune_Research', px: 2.8, pz: 0.8, h: 2.15, rot: -0.2 },
  ];

  monolithConfigs.forEach(({ node, px, pz, h, rot }) => {
    const pGrp = new THREE.Group();
    const stone = new THREE.Mesh(
      createIrregularStoneGeometry(0.68, 0.56, h, 7, Math.round((px + 10) * 11)),
      stoneMat
    );
    stone.castShadow = true;
    stone.receiveShadow = true;

    const crownMoss = new THREE.Mesh(
      createIrregularStoneGeometry(0.62, 0.5, 0.16, 7, Math.round((px + 15) * 7)),
      mossMat
    );
    crownMoss.position.y = h * 0.96;

    const runeV = new THREE.Mesh(new THREE.BoxGeometry(0.085, h * 0.42, 0.05), runeGlow);
    runeV.position.set(0, h * 0.54, 0.32);
    const runeH = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.05), runeGlow);
    runeH.position.set(0, h * 0.62, 0.32);

    pGrp.add(stone, crownMoss, runeV, runeH);
    pGrp.position.set(px, 0, pz);
    pGrp.rotation.y = rot;
    g.add(pGrp);

    void ensureBlenderAssetsLoaded().then(() => {
      const glbRune = cloneBlenderPropNode(node);
      if (!glbRune) return;
      while (pGrp.children.length > 0) pGrp.remove(pGrp.children[0]!);
      pGrp.add(glbRune);
    });
  });

  // Grounded stone study cairn in center of clearing
  const cairn = new THREE.Mesh(createIrregularStoneGeometry(0.85, 0.72, 0.48, 6, 42), stoneMat);
  cairn.position.set(0, 0.02, 1.45);
  cairn.castShadow = true;
  cairn.receiveShadow = true;
  g.add(cairn);

  g.position.set(cx, 0, cz);
  return g;
}

/**
 * Framed High-Res Oak Courtyard Signboards (1024x288 legible typography, architectural post & bracket)
 */
export function createArchitecturalSignpost(
  bank: MaterialBank,
  x: number,
  z: number,
  title: string,
  subtitle?: string,
  rotY = 0
): THREE.Group {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 288;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f5efe1';
  ctx.beginPath();
  ctx.roundRect(12, 12, 1000, 264, 22);
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#5c422a';
  ctx.stroke();

  ctx.fillStyle = '#292522';
  ctx.textAlign = 'center';
  ctx.font = '800 66px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(title, 512, subtitle ? 124 : 172);

  if (subtitle) {
    ctx.fillStyle = '#735b43';
    ctx.font = '700 42px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(subtitle, 512, 204);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const g = new THREE.Group();
  const oakMat = bank.timber(0x805633);
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 0.08), oakMat);
  postL.position.set(-0.78, 0.575, 0);
  postL.castShadow = true;
  const postR = postL.clone();
  postR.position.x = 0.78;

  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.52, 0.07), oakMat);
  frame.position.y = 0.96;
  frame.castShadow = true;

  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(1.64, 0.44),
    new THREE.MeshBasicMaterial({
      map: tex,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  board.position.set(0, 0.96, 0.052);

  g.add(postL, postR, frame, board);
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  return g;
}

export interface ProjectWallDisplayHandle {
  group: THREE.Group;
  updateContent: (title: string, subtitle: string, stack: string, imageUrl?: string) => void;
  dispose: () => void;
}

/**
 * Diegetic Workshop Station outside each Project District studio — replaces oversized floating billboards
 * with a true crafted functional Blender workstation + discreet brass desk plaque synced with live data.
 */
export function createProjectDisplayWall(
  bank: MaterialBank,
  x: number,
  z: number,
  rotY = 0,
  initialTitle = 'Project Showcase',
  workstationNode = 'Workstation_vision'
): ProjectWallDisplayHandle {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 192;
  const ctx = c.getContext('2d')!;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const drawCanvas = (
    title: string,
    subtitle: string,
    stack: string
  ) => {
    ctx.fillStyle = '#f5eedc';
    ctx.fillRect(0, 0, 640, 192);
    ctx.strokeStyle = '#6c4d2e';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 630, 182);

    ctx.fillStyle = '#252d36';
    ctx.font = '800 32px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(title.slice(0, 28), 26, 60);

    ctx.fillStyle = '#52493f';
    ctx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
    const sub = subtitle || stack || 'Live Engineering Build';
    ctx.fillText(sub.slice(0, 42), 26, 108);

    ctx.fillStyle = '#9b5c2d';
    ctx.font = '800 20px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('[E] USE WORKSTATION', 26, 154);

    tex.needsUpdate = true;
  };

  drawCanvas(initialTitle, 'Active Workshop Station', 'Neon Postgres');

  const g = new THREE.Group();
  const oak = bank.timber(0x7c5432);

  // Instant minimalist wooden craft table fallback while GLB finishes loading
  const fallbackGrp = new THREE.Group();
  const tabletop = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 0.78), oak);
  tabletop.position.set(0, 0.82, 0);
  tabletop.castShadow = true;
  fallbackGrp.add(tabletop);
  for (const lx of [-0.66, 0.66]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.8, 0.62), bank.metal(ART_PALETTE.wroughtIron));
    leg.position.set(lx, 0.4, 0);
    leg.castShadow = true;
    fallbackGrp.add(leg);
  }
  g.add(fallbackGrp);

  // Compact low wooden workshop nameplate standing cleanly off-center (no oversized billboard!)
  const standPost = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.74, 0.07), oak);
  standPost.position.set(1.18, 0.37, 0.16);
  standPost.castShadow = true;
  const plaqueBoard = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.32, 0.05), oak);
  plaqueBoard.position.set(1.18, 0.74, 0.16);
  plaqueBoard.rotation.x = -0.35;
  const frontPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.88, 0.26),
    new THREE.MeshBasicMaterial({
      map: tex,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  frontPanel.position.set(1.18, 0.755, 0.188);
  frontPanel.rotation.x = -0.35;
  g.add(standPost, plaqueBoard, frontPanel);

  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  void ensureBlenderAssetsLoaded().then(() => {
    const glbStation = cloneBlenderExhibitNode(workstationNode);
    if (!glbStation) return;
    g.remove(fallbackGrp);
    g.add(glbStation);
  });

  let disposed = false;

  return {
    group: g,
    updateContent: (title, subtitle, stack) => {
      if (disposed) return;
      drawCanvas(title, subtitle, stack);
    },
    dispose: () => {
      disposed = true;
      tex.dispose();
    },
  };
}

/**
 * Places Town Hall exterior Archive Bookshelves & Glass Credential Display Cases.
 */
export function createTownHallArchiveFixtures(bank: MaterialBank, x = 0, z = -34.2): THREE.Group {
  const g = new THREE.Group();
  const oak = bank.timber(0x7c5432);
  const fallbackShelf = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.9, 0.36), oak);
  fallbackShelf.position.set(-4.1, 0.95, 0);
  fallbackShelf.castShadow = true;
  g.add(fallbackShelf);

  void ensureBlenderAssetsLoaded().then(() => {
    const shelf = cloneBlenderExhibitNode('Archive_Bookshelf');
    const dispCase = cloneBlenderExhibitNode('Archive_DisplayCase');
    if (shelf || dispCase) {
      g.remove(fallbackShelf);
      if (shelf) {
        shelf.position.set(-4.2, 0, 0);
        shelf.rotation.y = 0.28;
        g.add(shelf);
      }
      if (dispCase) {
        dispCase.position.set(4.1, 0, 0.35);
        dispCase.rotation.y = -0.28;
        g.add(dispCase);
      }
    }
  });

  g.position.set(x, 0, z);
  return g;
}

export interface PortraitPavilionHandle {
  group: THREE.Group;
  updatePortrait: (imageUrl: string, fullName: string) => void;
  dispose: () => void;
}

/**
 * Eastern Hillside Scenic Observation Tower displaying the real live portfolio portrait
 * framed cleanly toward the Cliff Overlook Brass Telescope (`46.2, 1.65, -10.5`).
 */
export function createDistantPortraitPavilion(
  bank: MaterialBank,
  x = 76.5,
  y = 4.6,
  z = -16.5
): PortraitPavilionHandle {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 768;
  const ctx = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const drawFrame = (name: string, img?: HTMLImageElement) => {
    ctx.fillStyle = '#f6f1e4';
    ctx.fillRect(0, 0, 640, 768);
    ctx.fillStyle = '#252d36';
    ctx.fillRect(0, 0, 640, 82);
    ctx.fillStyle = '#ffe5a3';
    ctx.font = '800 28px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PORTFOLIO AUTHOR', 320, 52);

    const px = 44;
    const py = 104;
    const pw = 552;
    const ph = 540;
    ctx.fillStyle = '#384654';
    ctx.fillRect(px, py, pw, ph);

    if (img && img.naturalWidth > 0) {
      const sr = img.naturalWidth / img.naturalHeight;
      const dr = pw / ph;
      let sx = 0;
      let sy = 0;
      let sw = img.naturalWidth;
      let sh = img.naturalHeight;
      if (sr > dr) {
        sw = img.naturalHeight * dr;
        sx = (img.naturalWidth - sw) / 2;
      } else {
        sh = img.naturalWidth / dr;
        sy = 0; // Keep head/portrait framing near top
      }
      ctx.drawImage(img, sx, sy, sw, sh, px, py, pw, ph);
    } else {
      ctx.fillStyle = '#f4efe2';
      ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText('Loading Portrait...', 320, 380);
    }

    ctx.strokeStyle = '#c49849';
    ctx.lineWidth = 10;
    ctx.strokeRect(px, py, pw, ph);

    ctx.fillStyle = '#252d36';
    ctx.font = '800 32px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(name.toUpperCase().slice(0, 26), 320, 704);
    ctx.fillStyle = '#7c5432';
    ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('VIEWED VIA CLIFF TELESCOPE', 320, 740);
    tex.needsUpdate = true;
  };

  drawFrame('Karthikeya Ganugula');

  const g = new THREE.Group();
  const stone = bank.stone(ART_PALETTE.curbStone);
  const timber = bank.timber(0x6b4528);

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(5.8, 2.2, 5.2), stone);
  plinth.position.y = 1.1;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  const board = new THREE.Mesh(new THREE.BoxGeometry(4.2, 4.8, 0.35), timber);
  board.position.y = 4.6;
  board.castShadow = true;

  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 4.4),
    new THREE.MeshBasicMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: -1 })
  );
  face.position.set(0, 4.6, 0.22);

  const capRoof = createGabledRoof(bank, 5.2, 2.4, 1.4, 0.35, bank.slateRoof());
  capRoof.position.set(0, 7.0, 0);

  g.add(plinth, board, face, capRoof);
  g.position.set(x, y, z);
  // Orient front face toward the Cliff Overlook Brass Telescope at (46.2, -10.5)
  g.rotation.y = Math.atan2(46.2 - x, -10.5 - z);

  let disposed = false;

  return {
    group: g,
    updatePortrait: (imageUrl, fullName) => {
      if (disposed) return;
      drawFrame(fullName);
      if (!imageUrl) return;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (!disposed) drawFrame(fullName, img);
      };
      img.src = imageUrl;
    },
    dispose: () => {
      disposed = true;
      tex.dispose();
    },
  };
}
