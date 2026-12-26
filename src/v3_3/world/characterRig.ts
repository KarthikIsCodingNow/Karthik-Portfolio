import * as THREE from 'three';
import { createTaperedBranchGeometry } from './geometry/organicMeshes';
import { cloneBlenderPlayerRig, ensureBlenderAssetsLoaded } from './gltfModelBank';

export interface CharacterMemoryState {
  shoes: boolean;
  pants: boolean;
  shirt: boolean;
  blazer: boolean;
  head: boolean;
}

export interface PlayerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  torsoGroup: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  shieldGroup: THREE.Group;
  updateAnimation: (
    dt: number,
    speed: number,
    sprinting: boolean,
    shieldActive: boolean,
    parryFlash: number,
    bankTilt?: number,
    dashTimer?: number,
    celebrateTimer?: number,
    throwTimer?: number,
    sitting?: boolean,
    airborne?: boolean,
    vy?: number,
    landingTimer?: number,
    interactTimer?: number
  ) => void;
  applyMemoryState: (mem: CharacterMemoryState) => void;
}

function makeShieldTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  ctx.beginPath();
  ctx.moveTo(42, 34);
  ctx.quadraticCurveTo(128, 22, 214, 34);
  ctx.lineTo(212, 134);
  ctx.quadraticCurveTo(205, 198, 128, 232);
  ctx.quadraticCurveTo(51, 198, 44, 134);
  ctx.closePath();

  ctx.fillStyle = '#474c54';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#1f2226';
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(58, 48);
  ctx.quadraticCurveTo(128, 38, 198, 48);
  ctx.lineTo(196, 132);
  ctx.quadraticCurveTo(190, 184, 128, 212);
  ctx.quadraticCurveTo(66, 184, 60, 132);
  ctx.closePath();
  ctx.clip();

  const cols = ['#845330', '#915c36', '#7a4b29', '#8c5732', '#7e4e2c'];
  const pw = 140 / cols.length;
  cols.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(58 + i * pw, 40, pw + 1, 180);
    ctx.fillStyle = 'rgba(38, 22, 10, 0.5)';
    ctx.fillRect(58 + i * pw, 40, 2.5, 180);
  });
  ctx.restore();

  ctx.fillStyle = '#a0a6ae';
  for (const [rx, ry] of [
    [54, 46],
    [128, 35],
    [202, 46],
    [54, 128],
    [202, 128],
    [128, 221],
  ]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface SkinnedBoneSet {
  root: THREE.Object3D;
  bones: Record<string, { node: THREE.Object3D; rest: THREE.Quaternion }>;
  parts: {
    voidGeneral: THREE.Object3D[];
    voidShoes: THREE.Object3D[];
    voidPants: THREE.Object3D[];
    voidTorso: THREE.Object3D[];
    voidHead: THREE.Object3D[];
    realShoes: THREE.Object3D[];
    realPants: THREE.Object3D[];
    realShirt: THREE.Object3D[];
    realBlazer: THREE.Object3D[];
    realHands: THREE.Object3D[];
    realNeckAndHead: THREE.Object3D[];
    realEyeTris: THREE.Object3D[];
    voidEyeTris: THREE.Object3D[];
  };
}

export function createVaperCharacterRig(): PlayerRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Soft ground contact shadow
  const shadowMesh = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 28),
    new THREE.MeshBasicMaterial({ color: 0x1b2118, transparent: true, opacity: 0.28, depthWrite: false })
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.015;
  root.add(shadowMesh);

  // Instant minimalist fallback capsule while /models/player_character.glb finishes async load (<30ms)
  const fallbackGroup = new THREE.Group();
  const fbBody = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.18, 0.9, 6, 12),
    new THREE.MeshStandardMaterial({ color: 0x263544, roughness: 0.8 })
  );
  fbBody.position.y = 0.95;
  fbBody.castShadow = true;
  const fbHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0x3b5868, roughness: 0.8 })
  );
  fbHead.position.y = 1.66;
  fallbackGroup.add(fbBody, fbHead);
  bodyPivot.add(fallbackGroup);

  // Subtle trailing void aura mist ribbons while memories remain incomplete
  const voidWispGroup = new THREE.Group();
  const wispMat = new THREE.MeshBasicMaterial({
    color: 0x7bc2c8,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const wispCurves: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const a0 = (i / 3) * Math.PI * 2;
    const pts = [
      new THREE.Vector3(Math.cos(a0) * 0.26, 0.28 + i * 0.32, Math.sin(a0) * 0.22),
      new THREE.Vector3(Math.cos(a0 + 0.85) * 0.31, 0.52 + i * 0.32, Math.sin(a0 + 0.85) * 0.25),
      new THREE.Vector3(Math.cos(a0 + 1.7) * 0.22, 0.76 + i * 0.32, Math.sin(a0 + 1.7) * 0.18),
    ];
    const ribbon = new THREE.Mesh(createTaperedBranchGeometry(pts, 0.016, 0.004, 10, 6), wispMat);
    voidWispGroup.add(ribbon);
    wispCurves.push(ribbon);
  }
  bodyPivot.add(voidWispGroup);

  // Compatibility pivot groups exposed in PlayerRig interface
  const torsoGroup = new THREE.Group();
  const headGroup = new THREE.Group();
  const armL = new THREE.Group();
  const armR = new THREE.Group();
  const legL = new THREE.Group();
  const legR = new THREE.Group();

  // Matte Wooden Shield (mounted on Blender ArmL_Fore bone once loaded)
  const shieldGroup = new THREE.Group();
  const shieldTex = makeShieldTexture();
  const shieldFront = new THREE.Mesh(
    new THREE.PlaneGeometry(0.66, 0.74),
    new THREE.MeshStandardMaterial({ map: shieldTex, transparent: true, roughness: 0.78, side: THREE.DoubleSide })
  );
  shieldFront.position.set(-0.08, 0.14, -0.22);
  shieldFront.rotation.x = Math.PI;
  shieldGroup.add(shieldFront);
  shieldGroup.visible = false;
  armL.add(shieldGroup);

  let memState: CharacterMemoryState = {
    shoes: false,
    pants: false,
    shirt: false,
    blazer: false,
    head: false,
  };

  let glbSkin: SkinnedBoneSet | null = null;

  const applyMemoryState = (mem: CharacterMemoryState) => {
    memState = { ...mem };
    const unlockedCount = [mem.shoes, mem.pants, mem.shirt, mem.blazer, mem.head].filter(Boolean).length;
    voidWispGroup.visible = unlockedCount < 5;
    voidWispGroup.scale.setScalar(Math.max(0.32, 1 - unlockedCount * 0.14));

    if (!glbSkin) return;
    const p = glbSkin.parts;
    const setVis = (arr: THREE.Object3D[], vis: boolean) => {
      for (const o of arr) o.visible = vis;
    };

    setVis(p.realShoes, mem.shoes);
    setVis(p.voidShoes, !mem.shoes);

    setVis(p.realPants, mem.pants);
    setVis(p.voidPants, !mem.pants);

    setVis(p.realShirt, mem.shirt);
    setVis(p.realBlazer, mem.blazer);
    setVis(p.voidTorso, !mem.shirt && !mem.blazer);
    setVis(p.voidGeneral, !mem.shirt && !mem.blazer);

    // Blazer sleeves overlap shirt sleeves cleanly
    for (const o of p.realShirt) {
      if (o.name.includes('ShirtMesh') && mem.blazer) o.visible = false;
    }

    setVis(p.realHands, mem.shirt || mem.blazer);
    setVis(p.realNeckAndHead, mem.head);
    for (const o of p.realNeckAndHead) {
      if (o.name === 'Real_Neck') o.visible = mem.shirt || mem.blazer || mem.head;
    }
    setVis(p.voidHead, !mem.head);
  };

  // Async hydrate true Blender Sculpted & Skinned Armature Player Character (.glb)
  void ensureBlenderAssetsLoaded().then(() => {
    const cloned = cloneBlenderPlayerRig();
    if (!cloned) return;

    const bones: SkinnedBoneSet['bones'] = {};
    const parts: SkinnedBoneSet['parts'] = {
      voidGeneral: [],
      voidShoes: [],
      voidPants: [],
      voidTorso: [],
      voidHead: [],
      realShoes: [],
      realPants: [],
      realShirt: [],
      realBlazer: [],
      realHands: [],
      realNeckAndHead: [],
      realEyeTris: [],
      voidEyeTris: [],
    };

    cloned.traverse((obj) => {
      const n = obj.name || '';
      if (/^(Root|Spine|Head|ArmL_Upper|ArmL_Fore|ArmR_Upper|ArmR_Fore|LegL_Thigh|LegL_Shin|FootL|LegR_Thigh|LegR_Shin|FootR)$/.test(n)) {
        bones[n] = { node: obj, rest: obj.quaternion.clone() };
      }
      if (/^Shoe[LR]_Void/.test(n)) parts.voidShoes.push(obj);
      else if (/^Shoe[LR]_Real/.test(n)) parts.realShoes.push(obj);
      else if (/^Leg[LR]_Void/.test(n)) parts.voidPants.push(obj);
      else if (n === 'Real_Trousers') parts.realPants.push(obj);
      else if (n.startsWith('Void_Mantle') || n.startsWith('Void_Cowl') || /^Arm[LR]_Void/.test(n)) {
        parts.voidTorso.push(obj);
      } else if (n.startsWith('Void_Head') || n.startsWith('Void_Hood') || n.startsWith('Void_Eye')) {
        parts.voidHead.push(obj);
        if (n.startsWith('Void_Eye')) parts.voidEyeTris.push(obj);
      } else if (
        n.startsWith('Real_Shirt') ||
        n.startsWith('Shirt_') ||
        /^Arm[LR]_Shirt/.test(n)
      ) {
        parts.realShirt.push(obj);
      } else if (
        n.startsWith('Real_Blazer') ||
        n.startsWith('Blazer_') ||
        /^Arm[LR]_Blazer/.test(n)
      ) {
        parts.realBlazer.push(obj);
      } else if (/^Arm[LR]_RealHand/.test(n)) {
        parts.realHands.push(obj);
      } else if (
        n.startsWith('Real_Head') ||
        n.startsWith('Real_Ear') ||
        n.startsWith('Real_Nose') ||
        n.startsWith('Real_Mouth') ||
        n.startsWith('Real_Sclera') ||
        n.startsWith('Real_Iris') ||
        n.startsWith('Real_Glint') ||
        n.startsWith('Real_Brow') ||
        n.startsWith('Real_Hair') ||
        n.startsWith('Real_Lock') ||
        n.startsWith('Real_Neck') ||
        n.startsWith('Glasses_')
      ) {
        parts.realNeckAndHead.push(obj);
        if (n.startsWith('Real_Sclera') || n.startsWith('Real_Iris')) {
          parts.realEyeTris.push(obj);
        }
      }
    });

    if (bones.ArmL_Fore) {
      bones.ArmL_Fore.node.add(shieldGroup);
    }

    fallbackGroup.visible = false;
    bodyPivot.add(cloned);
    glbSkin = { root: cloned, bones, parts };
    applyMemoryState(memState);
  });

  const tmpQuat = new THREE.Quaternion();
  const tmpEuler = new THREE.Euler();

  const poseBone = (
    name: string,
    rx: number,
    ry = 0,
    rz = 0
  ) => {
    const b = glbSkin?.bones[name];
    if (!b) return;
    tmpEuler.set(rx, ry, rz, 'XYZ');
    tmpQuat.setFromEuler(tmpEuler);
    b.node.quaternion.copy(b.rest).multiply(tmpQuat);
  };

  let phase = 0;
  let clockSec = 0;
  let blinkTimer = 3.2;

  const updateAnimation = (
    dt: number,
    speed: number,
    sprinting: boolean,
    shieldActive: boolean,
    parryFlash: number,
    bankTilt = 0,
    dashTimer = 0,
    celebrateTimer = 0,
    throwTimer = 0,
    sitting = false,
    airborne = false,
    vy = 0,
    landingTimer = 0,
    interactTimer = 0
  ) => {
    clockSec += dt;

    // Periodic eye blinking
    blinkTimer -= dt;
    let blinkScale = 1.0;
    if (blinkTimer <= 0) {
      blinkScale = 0.12;
      if (blinkTimer <= -0.14) blinkTimer = 2.8 + (clockSec % 2.1);
    }
    if (glbSkin) {
      for (const eo of glbSkin.parts.realEyeTris) eo.scale.z = blinkScale;
      for (const eo of glbSkin.parts.voidEyeTris) eo.scale.z = blinkScale;
    }

    const moving = speed > 0.25 && !sitting;
    const rate = dashTimer > 0 ? 18 : moving ? (sprinting ? 14 : 9.4) : 2.3;
    phase += dt * rate;

    wispCurves.forEach((w, idx) => {
      w.rotation.y += dt * (0.85 + idx * 0.22);
    });

    bodyPivot.rotation.z += ((sitting ? 0 : bankTilt) - bodyPivot.rotation.z) * Math.min(1, dt * 11);

    if (sitting) {
      bodyPivot.position.y = -0.34;
      bodyPivot.scale.set(1, 1, 1);
      poseBone('Spine', 0.04, 0, 0);
      poseBone('Head', 0, 0, Math.sin(phase * 0.4) * 0.03);
      // Local flipped thigh X: negative bends thigh forward (+Z), positive shin drops calf downward!
      poseBone('LegL_Thigh', -1.42, 0, 0);
      poseBone('LegR_Thigh', -1.42, 0, 0);
      poseBone('LegL_Shin', 1.45, 0, 0);
      poseBone('LegR_Shin', 1.45, 0, 0);
      poseBone('ArmL_Upper', -0.32, 0, 0);
      poseBone('ArmR_Upper', -0.32, 0, 0);
      poseBone('ArmL_Fore', -0.45, 0, 0);
      poseBone('ArmR_Fore', -0.45, 0, 0);
    } else if (airborne) {
      // Expressive Jump Rise & Fall Pose (tucked legs on ascent, flared arms on descent)
      const rising = vy > 0.6;
      bodyPivot.position.y = 0;
      bodyPivot.scale.set(rising ? 0.94 : 0.97, rising ? 1.08 : 1.03, rising ? 0.94 : 0.97);
      poseBone('Spine', rising ? -0.06 : 0.10, 0, 0);
      poseBone('Head', rising ? -0.10 : 0.10, 0, 0);
      poseBone('LegL_Thigh', rising ? -0.58 : -0.22, 0, 0);
      poseBone('LegR_Thigh', rising ? 0.22 : -0.12, 0, 0);
      poseBone('LegL_Shin', rising ? 0.85 : 0.36, 0, 0);
      poseBone('LegR_Shin', rising ? 0.35 : 0.28, 0, 0);
      poseBone('ArmL_Upper', shieldActive ? -0.95 : rising ? -0.78 : -0.36, 0, rising ? 0.18 : 0.42);
      poseBone('ArmR_Upper', rising ? -0.78 : -0.36, 0, rising ? -0.18 : -0.42);
      poseBone('ArmL_Fore', shieldActive ? -0.75 : -0.42, 0, 0);
      poseBone('ArmR_Fore', -0.42, 0, 0);
    } else if (landingTimer > 0) {
      const tSquash = landingTimer / 0.18;
      bodyPivot.position.y = -0.08 * tSquash;
      bodyPivot.scale.set(1 + 0.08 * tSquash, 1 - 0.10 * tSquash, 1 + 0.08 * tSquash);
      poseBone('Spine', 0.16 * tSquash, 0, 0);
      poseBone('LegL_Thigh', -0.38 * tSquash, 0, 0);
      poseBone('LegR_Thigh', -0.38 * tSquash, 0, 0);
      poseBone('LegL_Shin', 0.65 * tSquash, 0, 0);
      poseBone('LegR_Shin', 0.65 * tSquash, 0, 0);
      poseBone('ArmL_Upper', shieldActive ? -0.95 : 0.22 * tSquash, 0, 0.14);
      poseBone('ArmR_Upper', 0.22 * tSquash, 0, -0.14);
    } else if (celebrateTimer > 0) {
      const cArc = Math.abs(Math.sin(celebrateTimer * Math.PI * 2.5));
      bodyPivot.position.y = cArc * 0.5;
      bodyPivot.scale.set(1 - cArc * 0.05, 1 + cArc * 0.07, 1 - cArc * 0.05);
      poseBone('ArmL_Upper', -2.35, 0, 0.2);
      poseBone('ArmR_Upper', -2.35, 0, -0.2);
      poseBone('ArmL_Fore', -0.22, 0, 0);
      poseBone('ArmR_Fore', -0.22, 0, 0);
      poseBone('LegL_Thigh', -cArc * 0.26, 0, 0);
      poseBone('LegR_Thigh', cArc * 0.26, 0, 0);
      poseBone('LegL_Shin', 0.25, 0, 0);
      poseBone('LegR_Shin', 0.25, 0, 0);
    } else if (dashTimer > 0) {
      bodyPivot.position.y = 0.14;
      bodyPivot.scale.set(0.95, 1.07, 0.95);
      poseBone('Spine', 0.34, 0, 0);
      poseBone('LegL_Thigh', -0.62, 0, 0);
      poseBone('LegR_Thigh', 0.58, 0, 0);
      poseBone('LegL_Shin', 0.45, 0, 0);
      poseBone('LegR_Shin', 0.72, 0, 0);
      poseBone('ArmL_Upper', shieldActive ? -1.0 : 0.62, 0, 0);
      poseBone('ArmR_Upper', 0.62, 0, 0);
      poseBone('ArmL_Fore', -0.65, 0, 0);
      poseBone('ArmR_Fore', -0.65, 0, 0);
    } else if (moving) {
      const swing = sprinting ? 0.78 : 0.46;
      const bounce = Math.abs(Math.sin(phase)) * (sprinting ? 0.09 : 0.04);
      bodyPivot.position.y = bounce;
      const stretch = 1 + Math.sin(phase * 2) * (sprinting ? 0.025 : 0.012);
      bodyPivot.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));

      const sSin = Math.sin(phase);
      poseBone('Spine', sprinting ? 0.16 : 0.055, 0, 0);
      poseBone('Head', -0.04, 0, Math.sin(phase * 0.5) * 0.025);
      poseBone('LegL_Thigh', -sSin * swing, 0, 0);
      poseBone('LegR_Thigh', sSin * swing, 0, 0);
      poseBone('LegL_Shin', Math.max(0.05, -Math.cos(phase) * (sprinting ? 0.85 : 0.48) + 0.12), 0, 0);
      poseBone('LegR_Shin', Math.max(0.05, Math.cos(phase) * (sprinting ? 0.85 : 0.48) + 0.12), 0, 0);
      poseBone('ArmL_Upper', shieldActive ? -0.92 : sSin * swing * 0.72, shieldActive ? -0.35 : 0, 0);
      poseBone('ArmR_Upper', -sSin * swing * 0.72, 0, 0);
      poseBone('ArmL_Fore', shieldActive ? -0.78 : -0.22 - Math.max(0, -sSin) * 0.36, 0, 0);
      poseBone('ArmR_Fore', -0.22 - Math.max(0, sSin) * 0.36, 0, 0);
    } else {
      bodyPivot.position.y = Math.sin(phase) * 0.014;
      bodyPivot.scale.set(1, 1 + Math.sin(phase) * 0.009, 1);
      poseBone('Spine', 0, 0, 0);
      poseBone('Head', 0, 0, Math.sin(phase * 0.7) * 0.018);
      poseBone('LegL_Thigh', 0, 0, 0);
      poseBone('LegR_Thigh', 0, 0, 0);
      poseBone('LegL_Shin', 0.04, 0, 0);
      poseBone('LegR_Shin', 0.04, 0, 0);
      poseBone('ArmL_Upper', shieldActive ? -1.02 : Math.sin(phase) * 0.032, shieldActive ? -0.4 : 0, 0);
      poseBone('ArmR_Upper', -Math.sin(phase) * 0.032, 0, 0);
      poseBone('ArmL_Fore', shieldActive ? -0.75 : -0.14, 0, 0);
      poseBone('ArmR_Fore', -0.14, 0, 0);
    }

    if (throwTimer > 0) {
      poseBone('ArmR_Upper', -2.0 * Math.sin((throwTimer / 0.5) * Math.PI), 0, 0);
      poseBone('ArmR_Fore', -0.35, 0, 0);
    } else if (interactTimer > 0) {
      const k = Math.sin(Math.min(1, interactTimer / 0.55) * Math.PI);
      poseBone('Spine', 0.08 * k, 0, 0);
      poseBone('Head', 0.06 * k, 0, 0);
      poseBone('ArmR_Upper', -0.82 * k, 0, 0);
      poseBone('ArmR_Fore', -0.54 * k, 0, 0);
    }

    shieldGroup.visible = shieldActive || parryFlash > 0;
    if (shieldGroup.visible) {
      shieldGroup.scale.setScalar(parryFlash > 0 ? 1.18 : 1);
    }
  };

  return {
    root,
    bodyPivot,
    headGroup,
    torsoGroup,
    armL,
    armR,
    legL,
    legR,
    shieldGroup,
    updateAnimation,
    applyMemoryState,
  };
}
