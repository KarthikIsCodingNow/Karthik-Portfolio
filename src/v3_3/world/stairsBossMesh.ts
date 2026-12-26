import * as THREE from 'three';
import type { MaterialBank } from './materials/artBible';

export interface StairsBossRig {
  root: THREE.Group;
  setStepsRemaining: (hp: number) => void;
  setAwakeningBlend: (t: number) => void;
  setTelegraph: (ratio: number) => void;
  triggerHitShake: (stepJustBroken?: number) => void;
  update: (dt: number, isBossActive: boolean, defeated: boolean) => void;
}

interface DebrisPiece {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
}

export function createStairsBossRig(bank: MaterialBank): StairsBossRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const shadowPad = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 4.5),
    new THREE.MeshBasicMaterial({ color: 0x1a2017, transparent: true, opacity: 0.24, depthWrite: false })
  );
  shadowPad.rotation.x = -Math.PI / 2;
  shadowPad.position.set(0, 0.015, 0.2);
  root.add(shadowPad);

  const woodTint = new THREE.Color(0xb88b62);
  const marbleTint = new THREE.Color(0xe6ebf0);
  const railWoodTint = new THREE.Color(0x754e2e);
  const railMarbleTint = new THREE.Color(0x6e7886);

  const stepMat = new THREE.MeshStandardMaterial({
    map: bank.woodMap,
    bumpMap: bank.woodBump,
    bumpScale: 0.025,
    color: woodTint.clone(),
    roughness: 0.74,
    metalness: 0.04,
  });
  const riserMat = new THREE.MeshStandardMaterial({
    map: bank.woodMap,
    color: railWoodTint.clone(),
    roughness: 0.8,
    metalness: 0.03,
  });
  const railMat = new THREE.MeshStandardMaterial({
    map: bank.woodMap,
    color: railWoodTint.clone(),
    roughness: 0.68,
    metalness: 0.08,
  });

  const steps: THREE.Group[] = [];
  const stepWidth = 2.66;

  for (let i = 0; i < 7; i++) {
    const stepGrp = new THREE.Group();
    const zBase = 1.65 - i * 0.48;
    const riserH = 0.34 + i * 0.34;

    const riser = new THREE.Mesh(new THREE.BoxGeometry(stepWidth, riserH, 0.48), riserMat);
    riser.position.set(0, riserH / 2, zBase);
    riser.castShadow = true;
    riser.receiveShadow = true;

    const tread = new THREE.Mesh(new THREE.BoxGeometry(stepWidth + 0.1, 0.08, 0.56), stepMat);
    tread.position.set(0, riserH + 0.04, zBase + 0.03);
    tread.castShadow = true;
    tread.receiveShadow = true;

    stepGrp.add(riser, tread);
    body.add(stepGrp);
    steps.push(stepGrp);
  }

  const addBalustrade = (side: -1 | 1) => {
    const x = side * 1.44;
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 4.1), railMat);
    stringer.position.set(x, 1.38, 0.2);
    stringer.rotation.x = 0.61;
    stringer.castShadow = true;
    body.add(stringer);

    const postBot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.35, 0.22), railMat);
    postBot.position.set(x, 0.675, 1.88);
    postBot.castShadow = true;
    const capBot = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), railMat);
    capBot.position.set(x, 1.4, 1.88);
    body.add(postBot, capBot);

    const postTop = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.25, 0.22), railMat);
    postTop.position.set(x, 1.625, -1.45);
    postTop.castShadow = true;
    const capTop = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), railMat);
    capTop.position.set(x, 3.3, -1.45);
    body.add(postTop, capTop);

    for (let b = 0; b < 5; b++) {
      const bz = 1.38 - b * 0.58;
      const by = 1.15 + b * 0.4;
      const baluster = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.045, 0.9, 8), railMat);
      baluster.position.set(x, by, bz);
      baluster.castShadow = true;
      body.add(baluster);
    }

    const rail = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 3.85, 6, 10), railMat);
    rail.position.set(x, 2.28, 0.22);
    rail.rotation.x = 0.96;
    rail.castShadow = true;
    body.add(rail);
  };

  addBalustrade(-1);
  addBalustrade(1);

  const eyeGroup = new THREE.Group();
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xe64a38,
    emissive: 0xd93829,
    emissiveIntensity: 1.0,
    roughness: 0.3,
  });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 12), eyeMat);
  eyeL.position.set(-0.46, 2.68, -0.72);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.46;
  eyeGroup.add(eyeL, eyeR);
  eyeGroup.visible = false;
  body.add(eyeGroup);

  const peaceFlora = new THREE.Group();
  const stemMat = bank.foliage(0x5c7d49);
  const petalCols = [0xf2e8cf, 0xe8b86d, 0xd88c9a, 0xc7d9a7];
  for (let i = 0; i < 6; i++) {
    const cluster = new THREE.Group();
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), stemMat);
    leaf.scale.set(1.2, 0.55, 1.2);
    const bloom = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 8, 6),
      bank.foliage(petalCols[i % petalCols.length]!)
    );
    bloom.position.y = 0.095;
    cluster.add(leaf, bloom);
    cluster.position.set(-1.15 + i * 0.46, 0.06, 2.02);
    peaceFlora.add(cluster);
  }
  peaceFlora.visible = false;
  root.add(peaceFlora);

  const debrisList: DebrisPiece[] = [];
  const spawnDebris = (stepIndex: number) => {
    const safeIdx = Math.max(0, Math.min(6, stepIndex));
    const ySrc = 0.4 + safeIdx * 0.34;
    const zSrc = 1.65 - safeIdx * 0.48;
    for (let i = 0; i < 6; i++) {
      const pieceMat = new THREE.MeshStandardMaterial({
        map: stepMat.map,
        color: stepMat.color.clone(),
        roughness: 0.75,
      });
      const piece = new THREE.Mesh(
        new THREE.BoxGeometry(0.26 + Math.random() * 0.16, 0.15, 0.24 + Math.random() * 0.14),
        pieceMat
      );
      piece.position.set((Math.random() - 0.5) * 1.8, ySrc, zSrc);
      piece.castShadow = true;
      root.add(piece);
      debrisList.push({
        mesh: piece,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 7.2,
          3.4 + Math.random() * 4.2,
          (Math.random() - 0.65) * 4.8
        ),
        rotVel: new THREE.Vector3(Math.random() * 9, Math.random() * 9, Math.random() * 9),
        life: 1.85,
      });
    }
  };

  let hitShake = 0;
  let telegraphRatio = 0;
  let clock = 0;

  const setStepsRemaining = (hp: number) => {
    for (let i = 0; i < 7; i++) {
      steps[i]!.visible = i < Math.max(1, hp);
    }
  };

  const setAwakeningBlend = (t: number) => {
    const clamped = Math.max(0, Math.min(1, t));
    const useMarble = clamped > 0.45;
    if (stepMat.map !== (useMarble ? bank.marbleMap : bank.woodMap)) {
      stepMat.map = useMarble ? bank.marbleMap : bank.woodMap;
      stepMat.needsUpdate = true;
    }
    stepMat.color.copy(woodTint).lerp(marbleTint, clamped);
    riserMat.color.copy(railWoodTint).lerp(railMarbleTint, clamped);
    railMat.color.copy(railWoodTint).lerp(railMarbleTint, clamped);
    eyeGroup.visible = clamped > 0.35;
  };

  const setTelegraph = (ratio: number) => {
    telegraphRatio = Math.max(0, Math.min(1, ratio));
  };

  const triggerHitShake = (stepJustBroken?: number) => {
    hitShake = 0.42;
    if (typeof stepJustBroken === 'number') {
      spawnDebris(stepJustBroken);
    }
  };

  const update = (dt: number, isBossActive: boolean, defeated: boolean) => {
    clock += dt;
    peaceFlora.visible = defeated;

    if (hitShake > 0) {
      hitShake = Math.max(0, hitShake - dt);
      body.position.x = Math.sin(clock * 65) * 0.22 * (hitShake / 0.42);
    } else {
      body.position.x = 0;
    }

    if (telegraphRatio > 0 && isBossActive && !defeated) {
      stepMat.emissive.setRGB(telegraphRatio * 0.35, telegraphRatio * 0.08, telegraphRatio * 0.05);
      eyeGroup.scale.setScalar(1 + telegraphRatio * 0.42);
    } else {
      stepMat.emissive.setRGB(0, 0, 0);
      eyeGroup.scale.setScalar(1);
    }

    if (isBossActive && !defeated) {
      body.position.y = Math.sin(clock * 3.1) * 0.12;
      body.rotation.z = Math.sin(clock * 1.9) * 0.032;
    } else {
      body.position.y = 0;
      body.rotation.z = 0;
    }

    for (let i = debrisList.length - 1; i >= 0; i--) {
      const d = debrisList[i]!;
      d.life -= dt;
      d.vel.y -= 16 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      d.mesh.rotation.x += d.rotVel.x * dt;
      d.mesh.rotation.y += d.rotVel.y * dt;
      if (d.mesh.position.y < 0.1) {
        d.mesh.position.y = 0.1;
        d.vel.y = Math.abs(d.vel.y) * 0.32;
        d.vel.x *= 0.7;
        d.vel.z *= 0.7;
      }
      if (d.life <= 0) {
        root.remove(d.mesh);
        (d.mesh.material as THREE.Material).dispose();
        debrisList.splice(i, 1);
      }
    }
  };

  return {
    root,
    setStepsRemaining,
    setAwakeningBlend,
    setTelegraph,
    triggerHitShake,
    update,
  };
}

export function createStairBlockProjectile(
  bank: MaterialBank,
  isMarble: boolean,
  glowing = false
): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: isMarble ? bank.marbleMap : bank.woodMap,
    color: isMarble ? 0xd9e0e7 : 0xa6764c,
    emissive: glowing ? 0x6b2214 : 0x101418,
    roughness: isMarble ? 0.55 : 0.72,
  });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.2, 0.44), mat);
  const tread = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.23), mat);
  tread.position.set(0, 0.11, 0.115);
  const riser = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.22, 0.22), mat);
  riser.position.set(0, 0.2, -0.11);
  const topTread = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.24), mat);
  topTread.position.set(0, 0.32, -0.11);
  base.castShadow = true;
  riser.castShadow = true;
  g.add(base, tread, riser, topTread);
  return g;
}
