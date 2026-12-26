import * as THREE from 'three';
import {
  createIrregularStoneGeometry,
  createTaperedBranchGeometry,
} from '../geometry/organicMeshes';
import { ART_PALETTE, type MaterialBank } from '../materials/artBible';
import { createStylizedVillager } from '../characters/villagers';

export const POND_CENTER_X = 38.4;
export const POND_CENTER_Z = 8.0;

export interface WishingPondSystem {
  waterMesh: THREE.Mesh;
  triggerSplash: () => void;
  update: (dt: number, t: number) => void;
}

function createPondWaterShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uShallow: { value: new THREE.Color(ART_PALETTE.waterShallow) },
      uDeep: { value: new THREE.Color(ART_PALETTE.waterDeep) },
      uSunHighlight: { value: new THREE.Color(0xf2faf7) },
    },
    transparent: true,
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vUv = uv;
        vec3 p = position;
        float w = sin(p.x * 2.2 + uTime * 1.9) * 0.014 + cos(p.y * 2.6 - uTime * 1.5) * 0.012;
        p.z += w;
        vWave = w;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      uniform vec3 uSunHighlight;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        float dist = length(vUv - 0.5) * 2.0;
        vec3 base = mix(uDeep, uShallow, smoothstep(0.15, 0.95, dist));
        float shimmer = smoothstep(0.014, 0.024, vWave + 0.015 * sin(vUv.x * 38.0 + uTime * 2.4));
        float edgeFoam = smoothstep(0.88, 0.98, dist) * 0.35;
        vec3 col = mix(base, uSunHighlight, shimmer * 0.45 + edgeFoam);
        gl_FragColor = vec4(col, 0.87);
      }
    `,
  });
}

export function createWishingPond(scene: THREE.Scene, bank: MaterialBank): WishingPondSystem {
  const cx = POND_CENTER_X;
  const cz = POND_CENTER_Z;

  // Recessed silt bed
  const pondBed = new THREE.Mesh(new THREE.CircleGeometry(5.2, 36), bank.stone(0x3a4748));
  pondBed.rotation.x = -Math.PI / 2;
  pondBed.scale.set(1.06, 0.94, 1);
  pondBed.position.set(cx, 0.015, cz);
  scene.add(pondBed);

  // Shimmering Shader Water Surface
  const waterGeo = new THREE.CircleGeometry(4.95, 44);
  const waterMat = createPondWaterShader();
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.scale.set(1.06, 0.94, 1);
  waterMesh.position.set(cx, 0.075, cz);
  scene.add(waterMesh);

  // Natural mossy shoreline boulders around basin
  const rockMat = bank.stone(0x747b7d);
  for (const [rx, rz, rw, rh, rot] of [
    [cx - 3.9, cz - 3.8, 0.72, 0.42, 0.4],
    [cx + 3.4, cz - 3.0, 0.92, 0.48, 1.1],
    [cx + 4.1, cz + 3.1, 0.88, 0.52, 2.3],
    [cx - 2.9, cz + 3.9, 0.68, 0.38, 0.8],
  ] as Array<[number, number, number, number, number]>) {
    const rock = new THREE.Mesh(
      createIrregularStoneGeometry(rw, rw * 0.78, rh, 7, Math.round(rx * 13)),
      rockMat
    );
    rock.position.set(rx, 0.02, rz);
    rock.rotation.y = rot;
    rock.castShadow = true;
    rock.receiveShadow = true;
    scene.add(rock);
  }

  // Swaying Shoreline Reed Clusters & Cattails
  const reedMat = bank.foliage(0x4f7545);
  const catMat = bank.leather(0x573a22);
  for (const [rx, rz] of [
    [cx - 4.1, cz + 2.8],
    [cx - 3.5, cz + 3.3],
    [cx + 3.6, cz - 1.6],
    [cx + 2.9, cz + 3.6],
  ] as Array<[number, number]>) {
    const pts = [
      new THREE.Vector3(rx, 0, rz),
      new THREE.Vector3(rx + 0.08, 0.52, rz + 0.04),
      new THREE.Vector3(rx + 0.14, 1.05, rz + 0.07),
    ];
    const stalk = new THREE.Mesh(createTaperedBranchGeometry(pts, 0.024, 0.008, 6, 6), reedMat);
    const tip = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.14, 4, 8), catMat);
    tip.position.set(rx + 0.12, 0.92, rz + 0.06);
    scene.add(stalk, tip);
  }

  // Notched Lilypads + Sculpted Lotus Blooms
  const padMat = bank.foliage(0x52824b);
  const lotusMat = bank.fabric(0xe29aa9);
  for (const [lx, lz, bloom] of [
    [cx + 1.8, cz + 1.6, true],
    [cx - 1.6, cz + 2.1, false],
    [cx + 2.4, cz - 1.6, true],
  ] as Array<[number, number, boolean]>) {
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.022, 18, 1, false, 0.25, Math.PI * 1.85),
      padMat
    );
    pad.position.set(lx, 0.09, lz);
    scene.add(pad);
    if (bloom) {
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.15, 7), lotusMat);
      fl.rotation.x = Math.PI;
      fl.position.set(lx, 0.17, lz);
      scene.add(fl);
    }
  }

  // Timber Boat-Launch Ramp (apron at x=31.8..34.4, z=5.5..8.1; interactable center 32.6, 6.8)
  const rampMat = bank.timber(0xb88b62);
  const darkOak = bank.timber(ART_PALETTE.oakDark);
  const rampGroup = new THREE.Group();
  const rampAngleZ = -0.145;
  const rxStart = 31.8;

  for (let p = 0; p < 7; p++) {
    const px = rxStart + p * 0.38;
    const py = 0.28 - p * 0.052;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 2.75), rampMat);
    plank.position.set(px, py, 6.8);
    plank.rotation.z = rampAngleZ;
    plank.castShadow = true;
    plank.receiveShadow = true;
    rampGroup.add(plank);
  }
  for (const sz of [5.6, 8.0]) {
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.14, 0.14), darkOak);
    stringer.position.set(rxStart + 1.15, 0.08, sz);
    stringer.rotation.z = rampAngleZ;
    rampGroup.add(stringer);
  }
  const rPost1 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.15, 0.11), darkOak);
  rPost1.position.set(rxStart + 0.05, 0.65, 5.48);
  rPost1.castShadow = true;
  const rPost2 = rPost1.clone();
  rPost2.position.set(rxStart + 1.95, 0.42, 5.48);
  const handrail = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.25, 8), darkOak);
  handrail.rotation.z = Math.PI / 2 + rampAngleZ;
  handrail.position.set(rxStart + 1.0, 1.1, 5.48);
  handrail.castShadow = true;
  rampGroup.add(rPost1, rPost2, handrail);
  scene.add(rampGroup);

  // Carved Tree-Stump Seat at (29.8, 6.2) + Captain Stump Fisherman
  const stumpX = 29.8;
  const stumpZ = 6.2;
  const stumpGeo = createTaperedBranchGeometry(
    [new THREE.Vector3(stumpX, 0, stumpZ), new THREE.Vector3(stumpX, 0.62, stumpZ)],
    0.52,
    0.44,
    6,
    12,
    true
  );
  const stump = new THREE.Mesh(stumpGeo, bank.timber(0x8a613c));
  stump.castShadow = true;
  stump.receiveShadow = true;
  const cutFace = new THREE.Mesh(new THREE.CircleGeometry(0.42, 16), bank.timber(0xd4b282));
  cutFace.rotation.x = -Math.PI / 2;
  cutFace.position.set(stumpX, 0.625, stumpZ);
  scene.add(stump, cutFace);

  const fisherman = createStylizedVillager(bank, 'fisherman');
  fisherman.root.position.set(stumpX, 0.34, stumpZ);
  fisherman.root.rotation.y = Math.PI * 0.44;
  scene.add(fisherman.root);

  // Bobber + Fishing Line into Wishing Pond
  const bobber = new THREE.Group();
  const bobTop = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), bank.ceramic(0xd44b3b));
  bobTop.position.y = 0.04;
  const bobBot = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 10), bank.ceramic(0xfaf6eb));
  bobber.add(bobTop, bobBot);
  bobber.position.set(35.4, 0.11, 7.3);
  scene.add(bobber);

  const linePts = [
    new THREE.Vector3(33.0, 2.25, 6.8),
    new THREE.Vector3(34.3, 1.05, 7.1),
    new THREE.Vector3(35.4, 0.14, 7.3),
  ];
  const fishingLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(linePts),
    new THREE.LineBasicMaterial({ color: 0xe6ecee, transparent: true, opacity: 0.72 })
  );
  scene.add(fishingLine);

  // Coin Splash & Golden Memory Pillar centered in pond
  const splashGroup = new THREE.Group();
  splashGroup.position.set(37.5, 0.13, 7.8);
  const splashRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(
      new THREE.RingGeometry(0.28 + i * 0.12, 0.4 + i * 0.12, 28),
      new THREE.MeshBasicMaterial({
        color: i === 2 ? 0xf2d16b : 0xf2fafc,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      })
    );
    r.rotation.x = -Math.PI / 2;
    splashGroup.add(r);
    splashRings.push(r);
  }
  const magicPillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 0.88, 6.2, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xf7db7c, transparent: true, opacity: 0.34, side: THREE.DoubleSide })
  );
  magicPillar.position.y = 3.0;
  splashGroup.add(magicPillar);

  const splashDrops: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3 }> = [];
  for (let i = 0; i < 12; i++) {
    const drop = new THREE.Mesh(
      new THREE.SphereGeometry(0.088, 8, 8),
      new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xf7db7c : 0xe4f7fa })
    );
    splashGroup.add(drop);
    splashDrops.push({ mesh: drop, vel: new THREE.Vector3() });
  }
  splashGroup.visible = false;
  scene.add(splashGroup);

  let splashTimer = 0;

  return {
    waterMesh,
    triggerSplash: () => {
      splashTimer = 2.2;
      splashGroup.visible = true;
      for (let i = 0; i < splashDrops.length; i++) {
        const dr = splashDrops[i]!;
        const ang = (i / splashDrops.length) * Math.PI * 2;
        dr.mesh.position.set(0, 0.18, 0);
        dr.vel.set(
          Math.cos(ang) * (1.7 + (i % 3) * 0.65),
          4.0 + (i % 4) * 1.0,
          Math.sin(ang) * (1.7 + (i % 3) * 0.65)
        );
      }
    },
    update: (dt: number, t: number) => {
      waterMat.uniforms.uTime!.value = t;
      fisherman.head.rotation.z = Math.sin(t * 1.3) * 0.05;
      bobber.position.y = 0.105 + Math.sin(t * 3.1) * 0.032;

      if (splashTimer > 0) {
        splashTimer = Math.max(0, splashTimer - dt);
        const p = 1 - splashTimer / 2.2;
        splashRings.forEach((ring, ri) => {
          const rp = Math.max(0, p - ri * 0.15);
          ring.scale.setScalar(0.6 + rp * 6.2);
          (ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - rp) * 0.9);
        });
        (magicPillar.material as THREE.MeshBasicMaterial).opacity =
          Math.sin(Math.min(1, p * 1.2) * Math.PI) * 0.36;
        magicPillar.rotation.y += dt * 2.2;
        for (const dr of splashDrops) {
          dr.vel.y -= 13 * dt;
          dr.mesh.position.addScaledVector(dr.vel, dt);
          dr.mesh.visible = dr.mesh.position.y >= 0;
        }
        if (splashTimer <= 0) splashGroup.visible = false;
      }
    },
  };
}
