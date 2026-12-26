import * as THREE from 'three';
import { createIrregularStoneGeometry } from '../geometry/organicMeshes';
import { ART_PALETTE, type MaterialBank } from '../materials/artBible';
import { WORLD_BOUNDS } from '../worldData';

export interface CreekSystem {
  update: (t: number) => void;
}

function createCreekShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uShallow: { value: new THREE.Color(ART_PALETTE.waterShallow) },
      uDeep: { value: new THREE.Color(ART_PALETTE.waterDeep) },
    },
    transparent: true,
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying float vRipple;
      void main() {
        vUv = uv;
        vec3 p = position;
        float r = sin(p.x * 1.4 + uTime * 2.2) * 0.015 + cos(p.y * 2.0 - uTime * 1.8) * 0.01;
        p.z += r;
        vRipple = r;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      varying vec2 vUv;
      varying float vRipple;
      void main() {
        float bankFade = abs(vUv.y - 0.5) * 2.0;
        vec3 col = mix(uDeep, uShallow, smoothstep(0.25, 0.9, bankFade));
        float flow = smoothstep(0.012, 0.024, vRipple + 0.016 * sin(vUv.x * 46.0 - uTime * 2.8));
        col = mix(col, vec3(0.92, 0.97, 0.95), flow * 0.42 + smoothstep(0.84, 0.98, bankFade) * 0.28);
        gl_FragColor = vec4(col, 0.88);
      }
    `,
  });
}

/**
 * Continuous Geography-Aware River Network (Zero Abrupt Cutoffs!):
 * Flows seamlessly from Western Hillside Culvert (-88, 24.5) under the Southern Stone Arch Bridge (0, 22)
 * and Eastern Timber Footbridge (24, 21.5), feeds directly into Wishing Pond (38.4, 8.0),
 * and exits via the NE Spillway Channel into distant hills (+88, -6).
 */
export function createSouthernCreekAndBridges(scene: THREE.Scene, bank: MaterialBank): CreekSystem {
  const creekMat = createCreekShaderMaterial();
  const bedMat = bank.stone(0x3a4748);
  const stoneMat = bank.stone(ART_PALETTE.curbStone);

  const riverPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-88, 0, 25.0),
    new THREE.Vector3(-58, 0, 23.0),
    new THREE.Vector3(-22, 0, 21.9),
    new THREE.Vector3(0, 0, 22.0),
    new THREE.Vector3(14, 0, 21.9),
    new THREE.Vector3(24, 0, 21.5),
    new THREE.Vector3(34.5, 0, 17.0),
    new THREE.Vector3(38.4, 0, 8.0), // Flows straight into Wishing Pond!
    new THREE.Vector3(44.0, 0, 4.5), // Spillway outflow continuing east toward hills
    new THREE.Vector3(62.0, 0, -1.5),
    new THREE.Vector3(88.0, 0, -6.0),
  ]);

  const samples = riverPath.getSpacedPoints(46);
  for (let i = 0; i < samples.length - 1; i++) {
    const a = samples[i]!;
    const b = samples[i + 1]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) + 0.65;
    const cx = (a.x + b.x) * 0.5;
    const cz = (a.z + b.z) * 0.5;
    const ang = -Math.atan2(dz, dx);
    const width = cx > 34 && cx < 42 && cz < 12 && cz > 5 ? 3.8 : 3.05;

    const bed = new THREE.Mesh(new THREE.PlaneGeometry(len, width + 0.85), bedMat);
    bed.rotation.order = 'YXZ';
    bed.rotation.y = ang;
    bed.rotation.x = -Math.PI / 2;
    bed.position.set(cx, 0.012, cz);
    scene.add(bed);

    const water = new THREE.Mesh(new THREE.PlaneGeometry(len, width, 6, 4), creekMat);
    water.rotation.order = 'YXZ';
    water.rotation.y = ang;
    water.rotation.x = -Math.PI / 2;
    water.position.set(cx, 0.056, cz);
    scene.add(water);
  }

  // Western & Eastern Stone Culvert Archways framing river exit into perimeter hillsides
  for (const [cx, cz, rot] of [
    [-59.2, 23.0, Math.PI / 2],
    [59.0, -0.5, Math.PI / 2 - 0.28],
  ] as Array<[number, number, number]>) {
    const arch = new THREE.Group();
    for (const sx of [-2.2, 2.2]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.8, 1.4), stoneMat);
      pier.position.set(sx, 0.9, 0);
      pier.castShadow = true;
      arch.add(pier);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.72, 1.5), stoneMat);
    lintel.position.set(0, 1.95, 0);
    lintel.castShadow = true;
    arch.add(lintel);
    arch.position.set(cx, 0, cz);
    arch.rotation.y = rot;
    scene.add(arch);
  }

  // Shoreline Boulders & Stones along creek & pond feeder
  const rockMat = bank.stone(0x73797b);
  for (const [rx, rz, rw, rot] of [
    [-34.0, 20.1, 0.75, 0.6],
    [-14.5, 20.1, 0.62, 0.3],
    [-8.0, 23.6, 0.72, 1.4],
    [8.4, 20.2, 0.65, 2.0],
    [15.6, 23.3, 0.75, 0.7],
    [31.8, 18.4, 0.72, 1.2],
    [35.2, 14.2, 0.68, 0.9],
    [43.8, 3.2, 0.74, 2.1],
  ] as Array<[number, number, number, number]>) {
    const rock = new THREE.Mesh(
      createIrregularStoneGeometry(rw, rw * 0.75, rw * 0.48, 6, Math.round(Math.abs(rx * 7))),
      rockMat
    );
    rock.position.set(rx, 0.02, rz);
    rock.rotation.y = rot;
    rock.castShadow = true;
    rock.receiveShadow = true;
    scene.add(rock);
  }

  // 1. SOUTHERN ARCHED STONE BRIDGE at (0, 22)
  const stoneBridge = new THREE.Group();
  stoneBridge.position.set(0, 0, 22.0);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.34, 6.4), stoneMat);
  deck.position.y = 0.24;
  deck.castShadow = true;
  deck.receiveShadow = true;
  stoneBridge.add(deck);

  const northApron = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.28, 1.5), stoneMat);
  northApron.position.set(0, 0.14, -3.55);
  northApron.rotation.x = 0.18;
  northApron.receiveShadow = true;
  const southApron = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.28, 1.5), stoneMat);
  southApron.position.set(0, 0.14, 3.55);
  southApron.rotation.x = -0.18;
  southApron.receiveShadow = true;
  stoneBridge.add(northApron, southApron);

  for (const sx of [-2.12, 2.12]) {
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.92, 6.5), stoneMat);
    parapet.position.set(sx, 0.56, 0);
    parapet.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.12, 6.7), stoneMat);
    cap.position.set(sx, 1.04, 0);
    cap.castShadow = true;
    stoneBridge.add(parapet, cap);
    for (const bz of [-3.35, 3.35]) {
      const bollard = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.18, 0.56), stoneMat);
      bollard.position.set(sx, 0.62, bz);
      bollard.castShadow = true;
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), stoneMat);
      finial.position.set(sx, 1.32, bz);
      stoneBridge.add(bollard, finial);
    }
  }
  scene.add(stoneBridge);

  // 2. EASTERN TIMBER FOOTBRIDGE at (24, 21.5)
  const woodBridge = new THREE.Group();
  woodBridge.position.set(24.0, 0, 21.5);
  const timberMat = bank.timber(0x8a5d3b);
  const darkWoodMat = bank.timber(0x694429);

  for (let i = -8; i <= 8; i++) {
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 0.1, 0.31),
      i % 2 === 0 ? timberMat : darkWoodMat
    );
    plank.position.set(0, 0.24 - Math.abs(i) * 0.015, i * 0.34);
    plank.castShadow = true;
    plank.receiveShadow = true;
    woodBridge.add(plank);
  }
  for (const bx of [-1.85, 1.85]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 5.8), timberMat);
    rail.position.set(bx, 1.02, 0);
    rail.castShadow = true;
    woodBridge.add(rail);
    for (const pz of [-2.6, 0, 2.6]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.18, 0.18), darkWoodMat);
      post.position.set(bx, 0.58, pz);
      post.castShadow = true;
      woodBridge.add(post);
    }
  }
  scene.add(woodBridge);

  return {
    update: (t: number) => {
      creekMat.uniforms.uTime!.value = t;
    },
  };
}

/**
 * Natural World Perimeter Fencing, Cotswold Boundary Walls & Timber Meadow Gates
 * aligned cleanly along WORLD_BOUNDS so edges feel handcrafted rather than invisible walls.
 */
export function createNaturalWorldPerimeter(scene: THREE.Scene, bank: MaterialBank): void {
  const timberMat = bank.timber(0x7c5534);
  const postMat = bank.timber(0x5c3d22);
  const stoneMat = bank.stone(ART_PALETTE.curbStone);

  const buildFenceSegment = (x1: number, z1: number, x2: number, z2: number, stoneWall = false) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 1) return;
    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;
    const ang = Math.atan2(x2 - x1, z2 - z1);

    const g = new THREE.Group();
    if (stoneWall) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.92, len), stoneMat);
      wall.position.y = 0.46;
      wall.castShadow = true;
      wall.receiveShadow = true;
      const coping = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.14, len + 0.12), bank.stone(0xb0a794));
      coping.position.y = 0.96;
      g.add(wall, coping);
    } else {
      for (const ry of [0.52, 0.96]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, len), timberMat);
        rail.position.y = ry;
        rail.castShadow = true;
        g.add(rail);
      }
      const posts = Math.max(2, Math.floor(len / 3.4) + 1);
      for (let i = 0; i < posts; i++) {
        const pz = -len / 2 + (i / (posts - 1)) * len;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.24, 0.18), postMat);
        post.position.set(0, 0.62, pz);
        post.castShadow = true;
        g.add(post);
      }
    }
    g.position.set(cx, 0, cz);
    g.rotation.y = ang;
    scene.add(g);
  };

  const { minX, maxX, minZ, maxZ } = WORLD_BOUNDS;
  // North boundary with closed scenic oak arch gate behind Town Hall (z = -54)
  buildFenceSegment(minX + 1.2, minZ + 1.0, -4.0, minZ + 1.0, true);
  buildFenceSegment(4.0, minZ + 1.0, maxX - 1.2, minZ + 1.0, true);

  // South meadow post-and-rail boundary (z = +54)
  buildFenceSegment(minX + 1.2, maxZ - 1.0, -4.5, maxZ - 1.0, false);
  buildFenceSegment(4.5, maxZ - 1.0, maxX - 1.2, maxZ - 1.0, false);

  // West boundary (broken gracefully at creek culvert z=20..26)
  buildFenceSegment(minX + 1.0, minZ + 1.2, minX + 1.0, 19.6, false);
  buildFenceSegment(minX + 1.0, 26.2, minX + 1.0, maxZ - 1.2, false);

  // East boundary (broken gracefully at river spillway z=-4..3)
  buildFenceSegment(maxX - 1.0, minZ + 1.2, maxX - 1.0, -4.2, true);
  buildFenceSegment(maxX - 1.0, 3.4, maxX - 1.0, maxZ - 1.2, false);
}
