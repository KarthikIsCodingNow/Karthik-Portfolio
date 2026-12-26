import * as THREE from 'three';

interface ClonedMatRecord {
  mat: THREE.MeshStandardMaterial;
  baseColor: THREE.Color;
  baseRoughness: number;
  baseMetalness: number;
  baseEnvMapIntensity: number;
}

interface WetDroplet {
  alive: boolean;
  age: number;
  maxAge: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
}

const WETNESS_DURATION_SEC = 12.5;
const WETNESS_STORAGE_KEY = 'v3_4_player_soaked_at_ms';
const DROPLET_POOL_SIZE = 28;
const PUDDLE_POOL_SIZE = 36;
const EMITTER_BONE_NAMES = ['Head', 'ScarfTip', 'Forearm_L', 'Forearm_R', 'Thigh_L', 'Thigh_R'];

interface WetPuddle {
  alive: boolean;
  age: number;
  maxAge: number;
  x: number;
  y: number;
  z: number;
  baseScale: number;
}

/**
 * Pure wetness decay helper for deterministic simulation & unit verification.
 */
export function stepWetnessLevel(
  currentWetness: number,
  dt: number,
  horizontalSpeed = 0,
  durationSec = WETNESS_DURATION_SEC
): number {
  if (currentWetness <= 0) return 0;
  // Moving through warm sunlight & island breeze dries clothes slightly faster (up to +35%)
  const breezeBoost = 1 + Math.min(0.35, Math.max(0, horizontalSpeed) * 0.055);
  const next = currentWetness - (dt * breezeBoost) / Math.max(0.5, durationSec);
  return next <= 0.002 ? 0 : Math.min(1, next);
}

/**
 * Manages character wetness visual sheen + gravity dripping droplets without mutating
 * shared materials or any world meshes:
 * - Clones player MeshStandardMaterials individually on setup.
 * - While wet (1.0 -> 0.0 over ~12.5s), darkens fabrics slightly, drops roughness for crisp wet gleam,
 *   and drips instanced gravity water droplets from head, scarf, forearms, and legs.
 * - Persists timestamp safely in sessionStorage so reloading mid-drip still dries down cleanly.
 */
export class CharacterWetnessController {
  private wetness = 0;
  private matRecords: ClonedMatRecord[] = [];
  private emitterNodes: THREE.Object3D[] = [];
  private scene: THREE.Scene | null = null;
  private dropletMesh: THREE.InstancedMesh | null = null;
  private dropletGeo: THREE.SphereGeometry | null = null;
  private dropletMat: THREE.MeshBasicMaterial | null = null;
  private droplets: WetDroplet[] = [];
  private puddleMesh: THREE.InstancedMesh | null = null;
  private puddleGeo: THREE.PlaneGeometry | null = null;
  private puddleMat: THREE.MeshBasicMaterial | null = null;
  private puddleTex: THREE.CanvasTexture | null = null;
  private puddles: WetPuddle[] = [];
  private puddleCursor = 0;
  private puddleTrailDist = 0;
  private lastTrailPos = new THREE.Vector3(999, 999, 999);
  private emitAccum = 0;

  private _tmpPos = new THREE.Vector3();
  private _tmpQuat = new THREE.Quaternion();
  private _tmpScale = new THREE.Vector3();
  private _tmpMat = new THREE.Matrix4();
  private _wetTint = new THREE.Color(0x88b8cc);

  constructor(playerRoot: THREE.Object3D | null, scene: THREE.Scene | null) {
    this.scene = scene;

    if (playerRoot) {
      const seenMats = new WeakMap<THREE.Material, THREE.MeshStandardMaterial>();
      playerRoot.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh || !mesh.material) return;
        // Skip self-lit exhaust / glasses lens / gauges so only cloth/hair/skin get soaked sheen
        const n = mesh.name;
        if (n === 'JetCore_L' || n === 'JetCore_R' || n === 'JetpackGauge') return;

        const processMat = (m: THREE.Material): THREE.Material => {
          const std = m as THREE.MeshStandardMaterial;
          if (!std.isMeshStandardMaterial) return m;
          const existing = seenMats.get(std);
          if (existing) return existing;
          const cloned = std.clone();
          seenMats.set(std, cloned);
          this.matRecords.push({
            mat: cloned,
            baseColor: cloned.color.clone(),
            baseRoughness: cloned.roughness ?? 0.72,
            baseMetalness: cloned.metalness ?? 0.04,
            baseEnvMapIntensity: cloned.envMapIntensity ?? 1.0,
          });
          return cloned;
        };

        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map(processMat);
        } else {
          mesh.material = processMat(mesh.material);
        }
      });

      for (const bName of EMITTER_BONE_NAMES) {
        const bone = playerRoot.getObjectByName(bName);
        if (bone) this.emitterNodes.push(bone);
      }
      if (this.emitterNodes.length === 0) {
        this.emitterNodes.push(playerRoot);
      }
    }

    if (scene) {
      this.dropletGeo = new THREE.SphereGeometry(0.032, 6, 6);
      this.dropletGeo.scale(0.85, 1.45, 0.85);
      this.dropletMat = new THREE.MeshBasicMaterial({
        color: 0xaef6ff,
        transparent: true,
        opacity: 0.88,
      });
      this.dropletMesh = new THREE.InstancedMesh(this.dropletGeo, this.dropletMat, DROPLET_POOL_SIZE);
      this.dropletMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.dropletMesh.frustumCulled = false;
      for (let i = 0; i < DROPLET_POOL_SIZE; i++) {
        this.droplets.push({
          alive: false,
          age: 0,
          maxAge: 0.55,
          px: 0,
          py: -20,
          pz: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          scale: 1,
        });
        this._tmpMat.makeScale(0, 0, 0);
        this.dropletMesh.setMatrixAt(i, this._tmpMat);
      }
      scene.add(this.dropletMesh);

      // Pooled wet ground puddles & footstep water trail decals on island surfaces before MC dries
      if (typeof document !== 'undefined') {
        const pc = document.createElement('canvas');
        pc.width = 96;
        pc.height = 96;
        const ctx = pc.getContext('2d')!;
        const g = ctx.createRadialGradient(48, 48, 6, 48, 48, 46);
        g.addColorStop(0.0, 'rgba(14, 72, 92, 0.72)');
        g.addColorStop(0.55, 'rgba(22, 102, 126, 0.45)');
        g.addColorStop(0.82, 'rgba(145, 224, 240, 0.25)');
        g.addColorStop(1.0, 'rgba(22, 102, 126, 0.0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 96, 96);
        this.puddleTex = new THREE.CanvasTexture(pc);
        this.puddleTex.colorSpace = THREE.SRGBColorSpace;
      }
      this.puddleGeo = new THREE.PlaneGeometry(0.52, 0.52);
      this.puddleGeo.rotateX(-Math.PI / 2);
      this.puddleMat = new THREE.MeshBasicMaterial({
        map: this.puddleTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      this.puddleMesh = new THREE.InstancedMesh(this.puddleGeo, this.puddleMat, PUDDLE_POOL_SIZE);
      this.puddleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.puddleMesh.frustumCulled = false;
      this.puddleMesh.renderOrder = 3;
      for (let i = 0; i < PUDDLE_POOL_SIZE; i++) {
        this.puddles.push({ alive: false, age: 0, maxAge: 4.5, x: 0, y: -30, z: 0, baseScale: 1 });
        this._tmpMat.makeScale(0, 0, 0);
        this.puddleMesh.setMatrixAt(i, this._tmpMat);
      }
      scene.add(this.puddleMesh);
    }

    // Resume any recent soak across quick reload without sticking forever
    if (typeof window !== 'undefined' && typeof sessionStorage !== 'undefined') {
      try {
        const raw = sessionStorage.getItem(WETNESS_STORAGE_KEY);
        if (raw) {
          const elapsedSec = (Date.now() - Number(raw)) / 1000;
          if (Number.isFinite(elapsedSec) && elapsedSec >= 0 && elapsedSec < WETNESS_DURATION_SEC) {
            this.wetness = Math.max(0, 1 - elapsedSec / WETNESS_DURATION_SEC);
            this.applyMaterialWetness();
          } else {
            sessionStorage.removeItem(WETNESS_STORAGE_KEY);
          }
        }
      } catch {
        // Ignore private browsing storage restrictions
      }
    }
  }

  public soak(amount = 1.0): void {
    this.wetness = Math.max(this.wetness, Math.min(1, Math.max(0, amount)));
    if (typeof window !== 'undefined' && typeof sessionStorage !== 'undefined') {
      try {
        sessionStorage.setItem(WETNESS_STORAGE_KEY, String(Date.now()));
      } catch {
        // Ignore storage quota errors
      }
    }
    this.applyMaterialWetness();
  }

  public getWetness(): number {
    return this.wetness;
  }

  private applyMaterialWetness(): void {
    const w = this.wetness;
    for (const rec of this.matRecords) {
      // Darken & slightly cool saturated fabric / skin when soaked, then smoothly lighten back
      rec.mat.color.copy(rec.baseColor).lerp(
        rec.baseColor.clone().multiply(this._wetTint),
        w * 0.42
      );
      rec.mat.roughness = THREE.MathUtils.lerp(rec.baseRoughness, Math.min(rec.baseRoughness, 0.16), w);
      rec.mat.metalness = THREE.MathUtils.lerp(rec.baseMetalness, Math.max(rec.baseMetalness, 0.20), w * 0.85);
      rec.mat.envMapIntensity = rec.baseEnvMapIntensity + w * 0.85;
    }
  }

  private spawnDroplet(): void {
    if (this.emitterNodes.length === 0) return;
    const node = this.emitterNodes[Math.floor(Math.random() * this.emitterNodes.length)]!;
    node.getWorldPosition(this._tmpPos);
    const slot = this.droplets.find((d) => !d.alive);
    if (!slot) return;
    slot.alive = true;
    slot.age = 0;
    slot.maxAge = 0.42 + Math.random() * 0.28;
    slot.px = this._tmpPos.x + (Math.random() - 0.5) * 0.14;
    slot.py = this._tmpPos.y + (Math.random() - 0.5) * 0.08;
    slot.pz = this._tmpPos.z + (Math.random() - 0.5) * 0.14;
    slot.vx = (Math.random() - 0.5) * 0.24;
    slot.vy = -0.35 - Math.random() * 0.35;
    slot.vz = (Math.random() - 0.5) * 0.24;
    slot.scale = 0.72 + this.wetness * 0.65;
  }

  public stampWetPatch(x: number, groundY: number, z: number, scale = 1.0, maxAge = 5.2): void {
    if (!this.puddleMesh) return;
    const slot = this.puddles[this.puddleCursor]!;
    this.puddleCursor = (this.puddleCursor + 1) % PUDDLE_POOL_SIZE;
    slot.alive = true;
    slot.age = 0;
    slot.maxAge = maxAge;
    slot.x = x;
    slot.y = groundY + 0.028;
    slot.z = z;
    slot.baseScale = scale;
  }

  public update(
    dt: number,
    horizontalSpeed = 0,
    grounded = false,
    groundX = 0,
    groundY = 0,
    groundZ = 0
  ): void {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    if (this.wetness > 0) {
      this.wetness = stepWetnessLevel(this.wetness, safeDt, horizontalSpeed);
      this.applyMaterialWetness();
      if (this.wetness === 0 && typeof window !== 'undefined' && typeof sessionStorage !== 'undefined') {
        try {
          sessionStorage.removeItem(WETNESS_STORAGE_KEY);
        } catch {
          // Ignore
        }
      }
    }

    // Stamp damp footstep puddles behind MC while moving across grass before drying
    if (this.puddleMesh) {
      if (grounded && this.wetness > 0.08 && groundY > -3.0) {
        if (this.lastTrailPos.y > 500) {
          this.lastTrailPos.set(groundX, groundY, groundZ);
        }
        const moveD = Math.hypot(groundX - this.lastTrailPos.x, groundZ - this.lastTrailPos.z);
        this.puddleTrailDist += moveD;
        this.lastTrailPos.set(groundX, groundY, groundZ);
        if (this.puddleTrailDist >= 0.42) {
          this.puddleTrailDist = 0;
          this.stampWetPatch(
            groundX + (Math.random() - 0.5) * 0.14,
            groundY,
            groundZ + (Math.random() - 0.5) * 0.14,
            0.62 + this.wetness * 0.55,
            3.8 + this.wetness * 1.6
          );
        }
      } else {
        this.lastTrailPos.set(999, 999, 999);
      }

      let puddleDirty = false;
      for (let i = 0; i < PUDDLE_POOL_SIZE; i++) {
        const pd = this.puddles[i]!;
        if (!pd.alive) continue;
        puddleDirty = true;
        pd.age += safeDt;
        if (pd.age >= pd.maxAge) {
          pd.alive = false;
          this._tmpMat.makeScale(0, 0, 0);
          this.puddleMesh.setMatrixAt(i, this._tmpMat);
          continue;
        }
        const u = pd.age / pd.maxAge;
        const sc = Math.max(0.01, pd.baseScale * (1.0 - Math.pow(u, 1.8)));
        this._tmpPos.set(pd.x, pd.y, pd.z);
        this._tmpScale.set(sc, 1, sc);
        this._tmpMat.compose(this._tmpPos, this._tmpQuat.identity(), this._tmpScale);
        this.puddleMesh.setMatrixAt(i, this._tmpMat);
      }
      if (puddleDirty) {
        this.puddleMesh.instanceMatrix.needsUpdate = true;
      }
    }

    if (!this.dropletMesh) return;

    if (this.wetness > 0.04) {
      this.emitAccum += safeDt * (4 + this.wetness * 18);
      while (this.emitAccum >= 1) {
        this.emitAccum -= 1;
        this.spawnDroplet();
      }
    } else {
      this.emitAccum = 0;
    }

    let anyUpdated = false;
    for (let i = 0; i < DROPLET_POOL_SIZE; i++) {
      const d = this.droplets[i]!;
      if (!d.alive) continue;
      anyUpdated = true;
      d.age += safeDt;
      if (d.age >= d.maxAge) {
        d.alive = false;
        this._tmpMat.makeScale(0, 0, 0);
        this.dropletMesh.setMatrixAt(i, this._tmpMat);
        continue;
      }
      d.vy -= 9.8 * safeDt;
      d.px += d.vx * safeDt;
      d.py += d.vy * safeDt;
      d.pz += d.vz * safeDt;
      const u = d.age / d.maxAge;
      const s = Math.max(0.01, d.scale * (1 - u * 0.65));
      this._tmpPos.set(d.px, d.py, d.pz);
      this._tmpScale.setScalar(s);
      this._tmpMat.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
      this.dropletMesh.setMatrixAt(i, this._tmpMat);
    }
    if (anyUpdated) {
      this.dropletMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    for (const rec of this.matRecords) rec.mat.dispose();
    if (this.dropletMesh && this.scene) this.scene.remove(this.dropletMesh);
    if (this.puddleMesh && this.scene) this.scene.remove(this.puddleMesh);
    this.dropletGeo?.dispose();
    this.dropletMat?.dispose();
    this.puddleGeo?.dispose();
    this.puddleMat?.dispose();
    this.puddleTex?.dispose();
  }
}
