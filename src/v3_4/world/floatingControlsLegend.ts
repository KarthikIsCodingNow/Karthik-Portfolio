import * as THREE from 'three';
import { OCEAN_Y } from './pocketWorldData.ts';

export type ControlKeyId = 'W' | 'E' | 'A' | 'S' | 'D' | 'SPACE';

export interface FloatingControlsConfig {
  position: THREE.Vector3;
  rotationY: number;
  scale: number;
  spacing: number;
}

export const DEFAULT_CONTROLS_LEGEND_CONFIG: FloatingControlsConfig = {
  position: new THREE.Vector3(9.25, OCEAN_Y + 0.03, 5.55),
  rotationY: -0.18,
  scale: 0.94,
  spacing: 0.68,
};

interface FloatingBodyUnit {
  pivot: THREE.Group;
  bodyMesh: THREE.Mesh | THREE.Group;
  mat: THREE.MeshStandardMaterial;
  rippleMesh: THREE.Mesh;
  rippleMat: THREE.MeshBasicMaterial;
  homeLocalPos: THREE.Vector2;
  offsetXZ: THREE.Vector2;
  velXZ: THREE.Vector2;
  yawOffset: number;
  vYaw: number;
  pressDepth: number;
  pressed: boolean;
  phase: number;
  rippleBoost: number;
  driftDir: THREE.Vector2;
  baseEmissive: number;
}

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const r = Math.min(radius, hw * 0.45, hh * 0.45);
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

function makeKeyDecalTexture(label: string, widthPx = 256, heightPx = 256): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = widthPx;
  c.height = heightPx;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, widthPx, heightPx);

  ctx.fillStyle = '#3b2c1a';
  ctx.font =
    label === 'SPACE'
      ? '800 92px "Plus Jakarta Sans", "Helvetica Neue", Arial, sans-serif'
      : '800 138px "Plus Jakarta Sans", "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, widthPx * 0.5, heightPx * 0.53);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function makeFoamRingTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, 128, 128);
  const g = ctx.createRadialGradient(64, 64, 14, 64, 64, 62);
  g.addColorStop(0.0, 'rgba(255, 224, 138, 0.58)');
  g.addColorStop(0.45, 'rgba(255, 214, 124, 0.42)');
  g.addColorStop(0.74, 'rgba(255, 245, 210, 0.58)');
  g.addColorStop(1.0, 'rgba(255, 232, 168, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds slim cylindrical pool-noodle letter stroke meshes laying horizontally on the XZ plane.
 */
function buildPoolNoodleLetter(letter: string, mat: THREE.MeshStandardMaterial): { group: THREE.Group; geos: THREE.BufferGeometry[] } {
  const grp = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const w = 0.14;
  const h = 0.22;
  const y = 0.04;

  const strokesMap: Record<string, Array<Array<[number, number]>>> = {
    C: [[[w, -h * 0.72], [0, -h], [-w, -h * 0.45], [-w, h * 0.45], [0, h], [w, h * 0.72]]],
    O: [[[0, -h], [w, -h * 0.5], [w, h * 0.5], [0, h], [-w, h * 0.5], [-w, -h * 0.5], [0, -h]]],
    N: [[[-w, h], [-w, -h], [w, h], [w, -h]]],
    T: [[[0, h], [0, -h]], [[-w * 1.15, -h], [w * 1.15, -h]]],
    R: [
      [[-w, h], [-w, -h], [w * 0.85, -h], [w, -h * 0.45], [-w, 0.0]],
      [[-w * 0.2, 0.0], [w, h]],
    ],
    L: [[[-w * 0.85, -h], [-w * 0.85, h], [w, h]]],
    S: [[[w * 0.9, -h * 0.72], [0, -h], [-w, -h * 0.55], [w, h * 0.35], [0, h], [-w * 0.9, h * 0.68]]],
  };

  const strokes = strokesMap[letter] ?? [[[0, h], [0, -h]]];
  for (const pts2d of strokes) {
    const curvePts = pts2d.map(([lx, lz]) => new THREE.Vector3(lx, y, lz));
    const curve = new THREE.CatmullRomCurve3(curvePts, false, 'centripetal', 0.25);
    const tube = new THREE.TubeGeometry(curve, Math.max(8, curvePts.length * 4), 0.036, 7, false);
    geos.push(tube);
    const mesh = new THREE.Mesh(tube, mat);
    mesh.castShadow = true;
    grp.add(mesh);
  }
  return { group: grp, geos };
}

/**
 * Diegetic 3D Floating Controls Cluster on the Sea Surface:
 * - Top slim pool-noodle floating word "CONTROLS" (each letter floats & drifts independently)
 * - Middle & bottom warm halogen-glowing beveled blocks: W A S D + spaced E + wide SPACE bar below.
 */
export class FloatingControlsLegend {
  public readonly group: THREE.Group;
  private readonly keys = new Map<ControlKeyId, FloatingBodyUnit>();
  private readonly noodles: FloatingBodyUnit[] = [];
  private readonly geosToDispose: THREE.BufferGeometry[] = [];
  private readonly foamTex: THREE.CanvasTexture | null;
  private readonly decalTextures: THREE.CanvasTexture[] = [];
  private readonly halogenLight: THREE.PointLight;
  private readonly _tileWorld = new THREE.Vector3();

  private elapsed = 0;
  private keyActivityCount = 0;
  private nightMode = false;

  constructor(scene: THREE.Scene, customCfg: Partial<FloatingControlsConfig> = {}) {
    const cfg: FloatingControlsConfig = {
      ...DEFAULT_CONTROLS_LEGEND_CONFIG,
      ...customCfg,
      position: customCfg.position ? customCfg.position.clone() : DEFAULT_CONTROLS_LEGEND_CONFIG.position.clone(),
    };

    this.group = new THREE.Group();
    this.group.name = 'FloatingControlsLegend_Group';
    this.group.position.copy(cfg.position);
    this.group.rotation.y = cfg.rotationY;
    this.group.scale.setScalar(cfg.scale);
    scene.add(this.group);

    this.foamTex = makeFoamRingTexture();
    const rippleGeo = new THREE.PlaneGeometry(0.84, 0.84);
    rippleGeo.rotateX(-Math.PI * 0.5);
    const wideRippleGeo = new THREE.PlaneGeometry(2.3, 0.78);
    wideRippleGeo.rotateX(-Math.PI * 0.5);
    const noodleRippleGeo = new THREE.PlaneGeometry(0.42, 0.42);
    noodleRippleGeo.rotateX(-Math.PI * 0.5);
    this.geosToDispose.push(rippleGeo, wideRippleGeo, noodleRippleGeo);

    // Strong warm halogen ambient glow floating above the keys in both day & night
    this.halogenLight = new THREE.PointLight(0xffcf70, 1.85, 8.6, 1.6);
    this.halogenLight.position.set(0.35, 1.05, 0.45);
    this.group.add(this.halogenLight);

    const sp = cfg.spacing;

    // 1. Top "CONTROLS" slim pool-noodle letters centered cleanly above the key cluster
    const word = 'CONTROLS';
    const letterStep = 0.34;
    const wordStartX = -((word.length - 1) * letterStep) * 0.5 + sp * 0.32;
    for (let li = 0; li < word.length; li++) {
      const ch = word[li]!;
      const noodleMat = new THREE.MeshStandardMaterial({
        color: li % 2 === 0 ? 0xfff5e2 : 0x9df3f5,
        roughness: 0.68,
        metalness: 0.04,
        emissive: li % 2 === 0 ? 0xffd27a : 0x62ebef,
        emissiveIntensity: 0.42,
      });
      const { group: letterGrp, geos } = buildPoolNoodleLetter(ch, noodleMat);
      this.geosToDispose.push(...geos);

      const lx = wordStartX + li * letterStep;
      const lz = -1.14 + Math.sin(li * 0.65) * 0.015;
      const pivot = new THREE.Group();
      pivot.position.set(lx, 0, lz);
      pivot.add(letterGrp);

      const rippleMat = new THREE.MeshBasicMaterial({
        map: this.foamTex ?? undefined,
        color: 0xffffff,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      });
      const rippleMesh = new THREE.Mesh(noodleRippleGeo, rippleMat);
      rippleMesh.position.y = -0.012;
      pivot.add(rippleMesh);
      this.group.add(pivot);

      this.noodles.push({
        pivot,
        bodyMesh: letterGrp,
        mat: noodleMat,
        rippleMesh,
        rippleMat,
        homeLocalPos: new THREE.Vector2(lx, lz),
        offsetXZ: new THREE.Vector2(0, 0),
        velXZ: new THREE.Vector2(0, 0),
        yawOffset: (li - 3.5) * 0.012,
        vYaw: 0,
        pressDepth: 0,
        pressed: false,
        phase: li * 0.62,
        rippleBoost: 0,
        driftDir: new THREE.Vector2((li - 3.5) * 0.28, -0.82 - (li % 2) * 0.16).normalize(),
        baseEmissive: 0.42,
      });
    }

    // 2. Warm Halogen Beveled Keys: W A S D, spaced E beside them, and wide SPACE below
    const sqShape = createRoundedRectShape(0.54, 0.54, 0.11);
    const sqGeo = new THREE.ExtrudeGeometry(sqShape, {
      depth: 0.13,
      bevelEnabled: true,
      bevelThickness: 0.042,
      bevelSize: 0.036,
      bevelSegments: 2,
      curveSegments: 5,
    });
    sqGeo.rotateX(-Math.PI * 0.5);
    sqGeo.translate(0, -0.055, 0);

    const spShape = createRoundedRectShape(2.12, 0.44, 0.11);
    const spGeo = new THREE.ExtrudeGeometry(spShape, {
      depth: 0.13,
      bevelEnabled: true,
      bevelThickness: 0.042,
      bevelSize: 0.036,
      bevelSegments: 2,
      curveSegments: 5,
    });
    spGeo.rotateX(-Math.PI * 0.5);
    spGeo.translate(0, -0.055, 0);

    const sqDecalGeo = new THREE.PlaneGeometry(0.46, 0.46);
    sqDecalGeo.rotateX(-Math.PI * 0.5);
    const spDecalGeo = new THREE.PlaneGeometry(1.72, 0.36);
    spDecalGeo.rotateX(-Math.PI * 0.5);
    this.geosToDispose.push(sqGeo, spGeo, sqDecalGeo, spDecalGeo);

    const keySpecs: Array<{
      id: ControlKeyId;
      lx: number;
      lz: number;
      wide?: boolean;
      phase: number;
    }> = [
      { id: 'W', lx: 0.0, lz: -0.26, phase: 0.6 },
      { id: 'E', lx: sp * 1.48, lz: -0.26, phase: 1.5 }, // Spaced E cleanly beside WASD
      { id: 'A', lx: -sp * 0.96, lz: sp * 0.70, phase: 2.3 },
      { id: 'S', lx: 0.0, lz: sp * 0.70, phase: 3.1 },
      { id: 'D', lx: sp * 0.96, lz: sp * 0.70, phase: 3.9 },
      { id: 'SPACE', lx: sp * 0.28, lz: sp * 1.72, wide: true, phase: 4.8 },
    ];

    for (const ks of keySpecs) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xfff3d8,
        roughness: 0.62,
        metalness: 0.04,
        emissive: 0xffc152,
        emissiveIntensity: 0.96, // strong inviting warm light source in both day & night
      });

      const pivot = new THREE.Group();
      pivot.position.set(ks.lx, 0, ks.lz);

      const bodyMesh = new THREE.Mesh(ks.wide ? spGeo : sqGeo, mat);
      bodyMesh.castShadow = true;
      bodyMesh.receiveShadow = true;
      pivot.add(bodyMesh);

      const dTex = makeKeyDecalTexture(ks.id, ks.wide ? 512 : 256, ks.wide ? 128 : 256);
      if (dTex) {
        this.decalTextures.push(dTex);
        const decalMat = new THREE.MeshBasicMaterial({
          map: dTex,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        });
        const decalMesh = new THREE.Mesh(ks.wide ? spDecalGeo : sqDecalGeo, decalMat);
        decalMesh.position.y = 0.125;
        bodyMesh.add(decalMesh);
      }

      const rippleMat = new THREE.MeshBasicMaterial({
        map: this.foamTex ?? undefined,
        color: 0xffe08a,
        transparent: true,
        opacity: 0.56,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const rippleMesh = new THREE.Mesh(ks.wide ? wideRippleGeo : rippleGeo, rippleMat);
      rippleMesh.position.y = -0.015;
      pivot.add(rippleMesh);

      this.group.add(pivot);
      const dl = Math.hypot(ks.lx, ks.lz) || 1;
      this.keys.set(ks.id, {
        pivot,
        bodyMesh,
        mat,
        rippleMesh,
        rippleMat,
        homeLocalPos: new THREE.Vector2(ks.lx, ks.lz),
        offsetXZ: new THREE.Vector2(0, 0),
        velXZ: new THREE.Vector2(0, 0),
        yawOffset: (ks.phase - 2.5) * 0.01,
        vYaw: 0,
        pressDepth: 0,
        pressed: false,
        phase: ks.phase,
        rippleBoost: 0,
        driftDir: new THREE.Vector2((ks.lx + 0.3) / dl, (ks.lz + 0.4) / dl).normalize(),
        baseEmissive: 0.96,
      });
    }
  }

  public setNightMode(isNight: boolean): void {
    this.nightMode = isNight;
  }

  public setKeyState(code: string, isDown: boolean): void {
    let targetId: ControlKeyId | null = null;
    if (code === 'KeyW' || code === 'ArrowUp') targetId = 'W';
    else if (code === 'KeyA' || code === 'ArrowLeft') targetId = 'A';
    else if (code === 'KeyS' || code === 'ArrowDown') targetId = 'S';
    else if (code === 'KeyD' || code === 'ArrowRight') targetId = 'D';
    else if (code === 'KeyE') targetId = 'E';
    else if (code === 'Space') targetId = 'SPACE';

    if (!targetId) return;
    const unit = this.keys.get(targetId);
    if (!unit) return;

    if (isDown && !unit.pressed) {
      unit.rippleBoost = 1.0;
      this.keyActivityCount += 1;
      unit.velXZ.x += unit.driftDir.x * 0.04;
      unit.velXZ.y += unit.driftDir.y * 0.04;
    }
    unit.pressed = isDown;
  }

  private stepFloatingUnit(
    unit: FloatingBodyUnit,
    dt: number,
    paused: boolean,
    driftFactor: number,
    vesselWorldPositions: readonly THREE.Vector3[],
    isNoodle = false
  ): void {
    // Only surface craft (boats/swimmers near OCEAN_Y) nudge keys temporarily; ignore submerged sea life!
    if (!paused && vesselWorldPositions.length > 0) {
      unit.pivot.getWorldPosition(this._tileWorld);
      const pushScale = isNoodle ? 0.16 : 1.0;
      for (const vp of vesselWorldPositions) {
        if (Math.abs(vp.y - OCEAN_Y) > 0.35) continue;
        const dx = this._tileWorld.x - vp.x;
        const dz = this._tileWorld.z - vp.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.15 && d > 0.01) {
          const push = (1.15 - d) * 1.35 * pushScale;
          unit.velXZ.x += (dx / d) * push * dt * 4.2;
          unit.velXZ.y += (dz / d) * push * dt * 4.2;
          unit.vYaw += (dx > 0 ? 1 : -1) * 0.25 * pushScale * dt;
          unit.rippleBoost = Math.max(unit.rippleBoost, 0.85);
        }
      }
    }

    // Hold ordered formation for first 10 seconds, then gently begin drifting outward across the water
    if (driftFactor > 0.005 && !paused) {
      const accel = isNoodle ? 0.085 : 0.14;
      unit.velXZ.x += unit.driftDir.x * accel * driftFactor * dt;
      unit.velXZ.y += unit.driftDir.y * accel * driftFactor * dt;
      unit.vYaw += Math.sin(unit.phase) * (isNoodle ? 0.025 : 0.045) * driftFactor * dt;
    } else {
      unit.velXZ.x -= unit.offsetXZ.x * 2.8 * dt;
      unit.velXZ.y -= unit.offsetXZ.y * 2.8 * dt;
      unit.yawOffset *= Math.exp(-1.5 * dt);
    }
    const seaDrag = Math.exp(-2.4 * dt);
    unit.velXZ.multiplyScalar(seaDrag);
    unit.offsetXZ.addScaledVector(unit.velXZ, dt);
    const maxDrift = driftFactor > 0.005 ? (isNoodle ? 0.92 : 1.85) : 0.14;
    if (unit.offsetXZ.length() > maxDrift) {
      unit.offsetXZ.setLength(maxDrift);
      unit.velXZ.multiplyScalar(0.5);
    }
    unit.yawOffset += unit.vYaw * dt;
    unit.vYaw *= Math.exp(-2.2 * dt);

    const targetPress = unit.pressed ? 0.12 : 0.0;
    unit.pressDepth += (targetPress - unit.pressDepth) * Math.min(1, dt * 18);

    // Catchy warm halogen light-source pulse in both day & night modes
    const warmPulse = Math.sin(this.elapsed * 3.1 + unit.phase) * 0.22 + Math.cos(this.elapsed * 5.2 + unit.phase) * 0.08;
    const baseGlow = unit.baseEmissive * (this.nightMode ? 2.45 : 1.55) + warmPulse;
    const tgtEmissive = unit.pressed ? 2.85 : Math.max(0.55, baseGlow);
    unit.mat.emissiveIntensity += (tgtEmissive - unit.mat.emissiveIntensity) * Math.min(1, dt * 14);
    unit.rippleBoost = Math.max(0, unit.rippleBoost - dt * 1.4);

    const waveY =
      Math.sin(this.elapsed * 2.35 + unit.phase) * 0.058 +
      Math.cos(this.elapsed * 1.45 + unit.phase * 1.4) * 0.024;
    const tiltX = Math.sin(this.elapsed * 1.85 + unit.phase * 1.3) * 0.075;
    const tiltZ = Math.cos(this.elapsed * 2.05 + unit.phase * 0.9) * 0.075;

    unit.pivot.position.set(
      unit.homeLocalPos.x + unit.offsetXZ.x,
      waveY,
      unit.homeLocalPos.y + unit.offsetXZ.y
    );
    unit.bodyMesh.position.y = -unit.pressDepth;
    unit.bodyMesh.rotation.set(tiltX, unit.yawOffset, tiltZ);

    const rPulse = 1.04 + Math.sin(this.elapsed * 2.6 + unit.phase) * 0.12 + unit.rippleBoost * 0.42;
    unit.rippleMesh.scale.setScalar(rPulse);
    unit.rippleMesh.position.y = -waveY - 0.01;
    unit.rippleMat.opacity = Math.min(
      0.92,
      0.34 + unit.rippleBoost * 0.48 + Math.sin(this.elapsed * 2.6 + unit.phase) * 0.10
    );
  }

  public update(dt: number, paused: boolean, vesselWorldPositions: readonly THREE.Vector3[] = []): void {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    this.elapsed += safeDt;

    // Remain neatly arranged for 10s after landing, then gently drift apart over the sea
    const driftFactor = Math.min(1, Math.max(0, (this.elapsed - 10.0) / 14.0));

    this.group.updateMatrixWorld();
    let anyPressed = false;
    for (const k of this.keys.values()) {
      if (k.pressed) anyPressed = true;
      this.stepFloatingUnit(k, safeDt, paused, driftFactor, vesselWorldPositions);
    }
    for (const nd of this.noodles) {
      this.stepFloatingUnit(nd, safeDt, paused, driftFactor, vesselWorldPositions, true);
    }

    // Keep floating keys and CONTROLS letters readable without overlapping after drift/vessel nudges
    const keyList = Array.from(this.keys.values());
    const enforceMinSpacing = (units: readonly FloatingBodyUnit[], minDist: number) => {
      for (let i = 0; i < units.length; i += 1) {
        const a = units[i]!;
        const ax = a.homeLocalPos.x + a.offsetXZ.x;
        const az = a.homeLocalPos.y + a.offsetXZ.y;
        for (let j = i + 1; j < units.length; j += 1) {
          const b = units[j]!;
          const bx = b.homeLocalPos.x + b.offsetXZ.x;
          const bz = b.homeLocalPos.y + b.offsetXZ.y;
          const dx = bx - ax;
          const dz = bz - az;
          const dist = Math.hypot(dx, dz);
          if (dist < minDist && dist > 0.0001) {
            const push = (minDist - dist) * 0.52;
            const nx = dx / dist;
            const nz = dz / dist;
            a.offsetXZ.x -= nx * push;
            a.offsetXZ.y -= nz * push;
            b.offsetXZ.x += nx * push;
            b.offsetXZ.y += nz * push;
          }
        }
      }
    };
    const separateNoodlesFromKeys = (minDist: number) => {
      for (const nd of this.noodles) {
        for (const k of keyList) {
          const nxPos = nd.homeLocalPos.x + nd.offsetXZ.x;
          const nzPos = nd.homeLocalPos.y + nd.offsetXZ.y;
          const kx = k.homeLocalPos.x + k.offsetXZ.x;
          const kz = k.homeLocalPos.y + k.offsetXZ.y;
          const dx = nxPos - kx;
          const dz = nzPos - kz;
          const dist = Math.hypot(dx, dz);
          if (dist < minDist && dist > 0.0001) {
            const push = minDist - dist;
            nd.offsetXZ.x += (dx / dist) * push * 0.85;
            nd.offsetXZ.y += Math.min(0, dz / dist) * push * 0.95 - 0.08 * push;
          }
        }
      }
    };
    for (let pass = 0; pass < 3; pass += 1) {
      enforceMinSpacing(this.noodles, 0.34);
      enforceMinSpacing(keyList, 0.60);
      separateNoodlesFromKeys(0.64);
    }
    for (const nd of this.noodles) {
      nd.pivot.position.x = nd.homeLocalPos.x + nd.offsetXZ.x;
      nd.pivot.position.z = nd.homeLocalPos.y + nd.offsetXZ.y;
    }
    for (const k of keyList) {
      k.pivot.position.x = k.homeLocalPos.x + k.offsetXZ.x;
      k.pivot.position.z = k.homeLocalPos.y + k.offsetXZ.y;
    }

    const tgtHalogen = (this.nightMode ? 2.75 : 1.75) + (anyPressed ? 0.95 : Math.sin(this.elapsed * 2.5) * 0.18);
    this.halogenLight.intensity += (tgtHalogen - this.halogenLight.intensity) * Math.min(1, safeDt * 10);
  }

  public dispose(): void {
    for (const g of this.geosToDispose) g.dispose();
    this.foamTex?.dispose();
    for (const dt of this.decalTextures) dt.dispose();
    const cleanUnit = (u: FloatingBodyUnit) => {
      u.mat.dispose();
      u.rippleMat.dispose();
      u.bodyMesh.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.isMesh && m.material && m.material !== u.mat) {
          (m.material as THREE.Material).dispose();
        }
      });
    };
    for (const u of this.keys.values()) cleanUnit(u);
    for (const u of this.noodles) cleanUnit(u);
    this.keys.clear();
    this.noodles.length = 0;
  }
}
