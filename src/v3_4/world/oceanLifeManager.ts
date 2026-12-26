import * as THREE from 'three';
import { OCEAN_Y, POCKET_ISLANDS } from './pocketWorldData.ts';
import { clonePocketScene, createPocketAnimatedInstance, type PocketMixerHandle } from './pocketAssetLoader.ts';
import { type LoopSheetHandle, WaterVfxSpritesheetPool } from './waterVfxSpritesheet.ts';

interface OceanCraft {
  root: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  progress: number;
  speed: number;
  baseY: number;
  bobAmp: number;
  bobFreq: number;
  rollAmp: number;
  wake?: LoopSheetHandle | null;
  mixerHandle?: PocketMixerHandle | null;
  isSurfer?: boolean;
}

interface SeaLifeCreature {
  root: THREE.Object3D;
  curve?: THREE.CatmullRomCurve3;
  progress: number;
  speed: number;
  baseY: number;
  bobAmp: number;
  phase: number;
}

const _pNow = new THREE.Vector3();
const _pNext = new THREE.Vector3();
const _dir = new THREE.Vector3();

function safeClearOfIslands(pts: Array<[number, number]>): THREE.Vector3[] {
  return pts.map(([x, z]) => {
    let px = x;
    let pz = z;
    // Push any spline control point outside every island footprint + generous wake buffer
    for (const isl of POCKET_ISLANDS) {
      const dx = px - isl.cx;
      const dz = pz - isl.cz;
      const minR = Math.max(isl.rx, isl.rz) + 2.4;
      const d = Math.hypot(dx, dz) || 1;
      if (d < minR) {
        px = isl.cx + (dx / d) * minR;
        pz = isl.cz + (dz / d) * minR;
      }
    }
    return new THREE.Vector3(px, OCEAN_Y, pz);
  });
}

/**
 * Cozy Ocean Surface & Subsea Ecosystem (`Sailboats, Fishing/Row Boats, Surfers, Swimmers, Seagulls, Sea Turtles, Reefs & Sharks`):
 * Built cleanly from curated `3.4.1-references` models scaled harmoniously to the miniature Six Islands diorama.
 */
function stripHarborLodAndCollider(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const nm = obj.name || '';
    if (nm.endsWith('_COL') || nm.endsWith('_LOD1')) {
      obj.visible = false;
    }
  });
}

function extractIndividualSurfboards(surfBoardRoot: THREE.Object3D | null): THREE.Object3D[] {
  if (!surfBoardRoot) return [];
  surfBoardRoot.updateMatrixWorld(true);
  const boards: THREE.Object3D[] = [];
  surfBoardRoot.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh || boards.length >= 6) return;
    if (m.name.includes('Cube.006')) return;
    const geom = m.geometry.clone();
    geom.applyMatrix4(m.matrixWorld);
    geom.computeBoundingBox();
    const box = geom.boundingBox!;
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    geom.translate(-center.x, -center.y, -center.z);

    const dims: Array<{ axis: 0 | 1 | 2; len: number }> = [
      { axis: 0, len: size.x },
      { axis: 1, len: size.y },
      { axis: 2, len: size.z },
    ];
    dims.sort((a, b) => a.len - b.len);
    const thinAxis = dims[0]!.axis;
    const longAxis = dims[2]!.axis;
    const midAxis = dims[1]!.axis;
    const axisUnit = (ax: 0 | 1 | 2) =>
      ax === 0 ? new THREE.Vector3(1, 0, 0) : ax === 1 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);

    const basis = new THREE.Matrix4().makeBasis(
      axisUnit(midAxis),
      axisUnit(thinAxis),
      axisUnit(longAxis)
    );
    geom.applyMatrix4(basis.transpose());
    geom.computeVertexNormals();

    const mat = Array.isArray(m.material) ? m.material[0]!.clone() : m.material.clone();
    const mesh = new THREE.Mesh(geom, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    boards.push(mesh);
  });
  return boards;
}

export class OceanLifeManager {
  private scene: THREE.Scene;
  private vfxPool: WaterVfxSpritesheetPool;
  private crafts: OceanCraft[] = [];
  private seaCreatures: SeaLifeCreature[] = [];
  private readonly vesselPosOut: THREE.Vector3[] = [];
  private seagulls: Array<{ root: THREE.Object3D; cx: number; cz: number; rx: number; rz: number; y: number; speed: number; phase: number }> = [];
  private buoys: Array<{ root: THREE.Object3D; phase: number }> = [];
  private boatBeacons: Array<{ red: THREE.Mesh; white: THREE.Mesh; phase: number }> = [];
  private underwaterProps: THREE.Object3D[] = [];
  private surfaceBoatsHydrated = false;
  private surfersHydrated = false;
  private swimmersHydrated = false;
  private buoysHydrated = false;
  private gullsHydrated = false;
  private underwaterHydrated = false;
  private nightMode = false;
  private clk = 0;

  constructor(scene: THREE.Scene, vfxPool: WaterVfxSpritesheetPool) {
    this.scene = scene;
    this.vfxPool = vfxPool;
    this.hydrateSurface();
    this.hydrateUnderwater();
  }

  public hydrateSurface(): void {
    const scene = this.scene;
    const vfxPool = this.vfxPool;
    // 1. Boats & Ships cruising gently on wide outer sea lanes clear of islands & Island 5 waterfall
    const boatConfigs: Array<{
      url: string;
      scale: number;
      rotYModel: number;
      pts: Array<[number, number]>;
      speed: number;
      wakeW: number;
      wakeL: number;
      wakeZ: number;
      baseYOffset: number;
    }> = [
      {
        // Classic Sailboat gliding gracefully behind and right of islands
        url: '/models/v3_4/ocean/sailboat.glb',
        scale: 0.28,
        rotYModel: -Math.PI * 0.5,
        pts: [[12.8, 3.8], [13.6, -4.5], [10.4, -12.6], [1.2, -13.8], [-8.8, -11.4], [0.5, -6.5], [11.2, -1.0]],
        speed: 0.022,
        wakeW: 1.35,
        wakeL: 2.45,
        wakeZ: -1.65,
        baseYOffset: 0.05,
      },
      {
        // Fishing boat cruising outer foreground-left bay
        url: '/models/v3_4/ocean/fishing_boat.glb',
        scale: 0.24,
        rotYModel: -Math.PI * 0.5,
        pts: [[-12.2, 8.8], [-4.2, 11.4], [7.8, 10.6], [12.5, 4.5], [8.4, 2.8], [-1.8, 9.6], [-11.5, 4.8]],
        speed: 0.019,
        wakeW: 1.25,
        wakeL: 2.25,
        wakeZ: -1.55,
        baseYOffset: 0.06,
      },
      {
        // Cozy small wooden rowboat gently drifting near central-south cove
        url: '/models/v3_4/ocean/rowboat.glb',
        scale: 0.28,
        rotYModel: -Math.PI * 0.5,
        pts: [[-2.6, 5.2], [-1.6, 9.2], [6.4, 10.4], [8.8, 6.4], [0.8, 3.4]],
        speed: 0.015,
        wakeW: 0.78,
        wakeL: 1.35,
        wakeZ: -0.92,
        baseYOffset: 0.05,
      },
    ];

    if (!this.surfaceBoatsHydrated) {
      let spawnedAnyBoat = false;
      for (const cfg of boatConfigs) {
        const m = clonePocketScene(cfg.url);
        if (!m) continue;
        spawnedAnyBoat = true;
        stripHarborLodAndCollider(m);
        const root = new THREE.Group();
        m.scale.setScalar(cfg.scale);
        m.rotation.y = cfg.rotYModel;
        root.add(m);
        const wake = vfxPool.createAttachedLoopSheet('boatWake', cfg.wakeW, cfg.wakeL, 0.56, 26, true);
        if (wake) {
          wake.mesh.rotation.set(-Math.PI / 2, 0, Math.PI);
          wake.mesh.position.set(0, 0.07, cfg.wakeZ);
          root.add(wake.mesh);
        }

        // Airplane-style navigation blinker lights for Moonlit Night Mode
        const redBeacon = new THREE.Mesh(
          new THREE.SphereGeometry(0.068, 8, 6),
          new THREE.MeshBasicMaterial({ color: 0xff3b30, toneMapped: false })
        );
        redBeacon.position.set(-0.24, 0.56, 0.16);
        redBeacon.visible = false;

        const whiteBeacon = new THREE.Mesh(
          new THREE.SphereGeometry(0.062, 8, 6),
          new THREE.MeshBasicMaterial({ color: 0xfff8dc, toneMapped: false })
        );
        whiteBeacon.position.set(0.24, 0.64, -0.22);
        whiteBeacon.visible = false;

        root.add(redBeacon, whiteBeacon);
        this.boatBeacons.push({ red: redBeacon, white: whiteBeacon, phase: this.boatBeacons.length * 0.62 });

        scene.add(root);
        this.crafts.push({
          root,
          curve: new THREE.CatmullRomCurve3(safeClearOfIslands(cfg.pts), true, 'centripetal'),
          progress: Math.random(),
          speed: cfg.speed,
          baseY: OCEAN_Y + cfg.baseYOffset,
          bobAmp: 0.055,
          bobFreq: 1.65,
          rollAmp: 0.05,
          wake,
        });
      }
      if (spawnedAnyBoat) this.surfaceBoatsHydrated = true;
    }

    // 2. Animated Surfers (each riding one distinct extracted flat surfboard from surfboards.glb) & Swimmers
    const surfBoardRoot = !this.surfersHydrated ? clonePocketScene('/models/v3_4/ocean/surfboards.glb') : null;
    if (surfBoardRoot) {
      this.surfersHydrated = true;
      const individualBoards = extractIndividualSurfboards(surfBoardRoot);
      const surferLoops: Array<[Array<[number, number]>, number, number, number]> = [
        [[[-11.0, -2.5], [-10.4, 5.8], [-4.8, 10.5], [-9.2, 1.5]], 0.036, 0.15, 0],
        [[[11.4, -7.8], [13.0, -1.2], [11.6, 5.4], [9.8, -1.8]], 0.032, 0.62, 1],
        [[[-3.5, -11.2], [3.8, -12.6], [8.5, -9.2], [1.2, -9.8]], 0.034, 0.42, 3],
      ];
      for (const [sPts, spd, startProg, boardIdx] of surferLoops) {
        const surferGroup = new THREE.Group();
        const srcBoard = individualBoards[boardIdx % Math.max(1, individualBoards.length)];
        if (srcBoard) {
          const boardMesh = srcBoard.clone();
          boardMesh.position.set(0, 0.02, 0);
          boardMesh.scale.setScalar(0.58);
          surferGroup.add(boardMesh);
        }
        const swimmerAnim = createPocketAnimatedInstance('/models/v3_4/ocean/ocean_swimmer.glb', 'Jump_Loop');
        if (swimmerAnim) {
          swimmerAnim.root.scale.setScalar(0.36);
          swimmerAnim.root.position.set(0, 0.07, 0);
          swimmerAnim.root.rotation.y = Math.PI * 0.25;
          surferGroup.add(swimmerAnim.root);
        }
        const wake = vfxPool.createAttachedLoopSheet('boatWake', 0.68, 1.35, 0.50, 30, true);
        if (wake) {
          wake.mesh.rotation.set(-Math.PI / 2, 0, Math.PI);
          wake.mesh.position.set(0, 0.06, -0.95);
          surferGroup.add(wake.mesh);
        }
        if (srcBoard || swimmerAnim) {
          surferGroup.visible = !this.nightMode;
          scene.add(surferGroup);
          this.crafts.push({
            root: surferGroup,
            curve: new THREE.CatmullRomCurve3(safeClearOfIslands(sPts), true, 'centripetal'),
            progress: startProg,
            speed: spd,
            baseY: OCEAN_Y + 0.02,
            bobAmp: 0.045,
            bobFreq: 2.3,
            rollAmp: 0.09,
            wake,
            mixerHandle: swimmerAnim,
            isSurfer: true,
          });
        }
      }
    }

    if (!this.swimmersHydrated) {
      const swimmerLoops: Array<[Array<[number, number]>, number, number]> = [
        [[[7.4, 8.6], [3.6, 10.6], [-0.4, 9.6], [3.8, 8.2]], 0.022, 0.10],
        [[[-1.5, 1.2], [2.4, 1.9], [4.2, -3.2], [-1.0, -4.2]], 0.020, 0.55],
      ];
      let spawnedSwimmers = false;
      for (const [sPts, spd, startProg] of swimmerLoops) {
        const anim = createPocketAnimatedInstance('/models/v3_4/ocean/ocean_swimmer.glb', 'Swim_Fwd_Loop');
        if (!anim) continue;
        spawnedSwimmers = true;
        const g = new THREE.Group();
        anim.root.scale.setScalar(0.35);
        anim.root.rotation.x = Math.PI * 0.42;
        anim.root.position.set(0, -0.05, 0);
        g.add(anim.root);
        const wake = vfxPool.createAttachedLoopSheet('boatWake', 0.55, 0.90, 0.42, 26, true);
        if (wake) {
          wake.mesh.rotation.set(-Math.PI / 2, 0, Math.PI);
          wake.mesh.position.set(0, 0.10, -0.58);
          g.add(wake.mesh);
        }
        scene.add(g);
        this.crafts.push({
          root: g,
          curve: new THREE.CatmullRomCurve3(safeClearOfIslands(sPts), true, 'centripetal'),
          progress: startProg,
          speed: spd,
          baseY: OCEAN_Y - 0.04,
          bobAmp: 0.028,
          bobFreq: 2.8,
          rollAmp: 0.05,
          wake,
          mixerHandle: anim,
        });
      }
      if (spawnedSwimmers) this.swimmersHydrated = true;
    }

    // 3. Harbor Marker Buoys & High Wheel-Soaring Seagulls
    if (!this.buoysHydrated) {
      let spawnedBuoys = false;
      for (const [idx, [bx, bz]] of [[-9.8, 8.2], [11.2, 6.2]].entries()) {
        const buoy = clonePocketScene('/models/v3_4/ocean/buoy.glb');
        if (!buoy) continue;
        spawnedBuoys = true;
        buoy.scale.setScalar(0.28);
        buoy.position.set(bx, OCEAN_Y - 0.05, bz);
        scene.add(buoy);
        this.buoys.push({ root: buoy, phase: idx * 1.9 });
      }
      if (spawnedBuoys) this.buoysHydrated = true;
    }

    if (!this.gullsHydrated) {
      let spawnedGulls = false;
      for (const [idx, [cx, cz, rx, rz, y]] of [
        [-2.0, -2.5, 9.5, 6.2, 9.6],
        [3.5, 1.5, 7.8, 5.4, 10.4],
        [-5.5, 3.0, 6.4, 4.8, 8.9],
      ].entries()) {
        const gull = clonePocketScene('/models/v3_4/ocean/seagull_flying.glb');
        if (!gull) continue;
        spawnedGulls = true;
        gull.scale.setScalar(0.45);
        scene.add(gull);
        this.seagulls.push({ root: gull, cx, cz, rx, rz, y, speed: 0.24 + idx * 0.05, phase: idx * 2.1 });
      }
      if (spawnedGulls) this.gullsHydrated = true;
    }
  }

  public hydrateUnderwater(): void {
    if (this.underwaterHydrated) return;
    const scene = this.scene;
    let spawnedAny = false;

    // 4. Real LowPolyUnderwaterPack Corals, Shipwreck, Kelp, Sea Turtles, Schooling Fish & Sharks beneath translucent Sea
    const reefPlacements: Array<[string, number, number, number, number, number]> = [
      ['/models/v3_4/underwater/shipwreck_hull.glb', -8.8, OCEAN_Y - 4.4, 7.4, 0.72, 0.65],
      ['/models/v3_4/underwater/treasure_chest.glb', -7.2, OCEAN_Y - 4.5, 7.9, 0.55, -0.4],
      ['/models/v3_4/underwater/coral_branch.glb', 6.2, OCEAN_Y - 4.2, 4.2, 0.92, 0.4],
      ['/models/v3_4/underwater/coral_brain.glb', -2.8, OCEAN_Y - 4.3, 6.8, 0.95, 1.1],
      ['/models/v3_4/underwater/coral_fan.glb', 8.8, OCEAN_Y - 4.1, -4.6, 1.05, 0.8],
      ['/models/v3_4/underwater/kelp.glb', -6.4, OCEAN_Y - 4.4, -0.6, 1.25, 0.3],
      ['/models/v3_4/underwater/kelp.glb', 4.6, OCEAN_Y - 4.3, 8.8, 1.15, 1.8],
      ['/models/v3_4/underwater/sea_rock_big.glb', 1.8, OCEAN_Y - 4.6, -5.8, 1.35, 0.5],
      ['/models/v3_4/underwater/sea_rock_small.glb', -4.2, OCEAN_Y - 4.5, 2.5, 1.15, 2.1],
      ['/models/v3_4/underwater/starfish.glb', 3.0, OCEAN_Y - 4.1, 4.4, 0.85, 0.2],
      ['/models/v3_4/underwater/crab.glb', -1.8, OCEAN_Y - 4.2, 8.2, 0.75, -0.8],
    ];
    for (const [url, ux, uy, uz, sc, ry] of reefPlacements) {
      const m = clonePocketScene(url);
      if (!m) continue;
      spawnedAny = true;
      m.position.set(ux, uy, uz);
      m.scale.setScalar(sc);
      m.rotation.y = ry;
      scene.add(m);
      this.underwaterProps.push(m);
    }

    // Swimming Fish Schools, Sea Turtles, Jellyfish & Patrolling Underwater Sharks
    for (let f = 0; f < 14; f++) {
      const url = f % 2 === 0 ? '/models/v3_4/underwater/fish_clown.glb' : '/models/v3_4/underwater/fish_small.glb';
      const fm = clonePocketScene(url);
      if (!fm) continue;
      spawnedAny = true;
      fm.scale.setScalar(0.85 + (f % 3) * 0.25);
      scene.add(fm);
      const ang = f * 1.45;
      const rX = 3.0 + (f % 4) * 1.9;
      const rZ = 2.4 + (f % 3) * 1.6;
      const cx = Math.cos(ang) * 3.8;
      const cz = Math.sin(ang) * 3.2;
      const pts = [0, 1, 2, 3].map((k) => {
        const a = (k / 4) * Math.PI * 2;
        return new THREE.Vector3(cx + Math.cos(a) * rX, OCEAN_Y - (1.2 + (f % 4) * 0.5), cz + Math.sin(a) * rZ);
      });
      this.seaCreatures.push({
        root: fm,
        curve: new THREE.CatmullRomCurve3(pts, true),
        progress: (f * 0.19) % 1,
        speed: 0.045 + (f % 4) * 0.012,
        baseY: OCEAN_Y - (1.2 + (f % 4) * 0.5),
        bobAmp: 0.08,
        phase: f * 0.9,
      });
    }

    for (let t = 0; t < 2; t++) {
      const tm = clonePocketScene('/models/v3_4/underwater/sea_turtle.glb');
      if (!tm) continue;
      spawnedAny = true;
      tm.scale.setScalar(0.65);
      scene.add(tm);
      const pts = [0, 1, 2, 3].map((k) => {
        const a = (k / 4) * Math.PI * 2 + t * 1.6;
        return new THREE.Vector3(Math.cos(a) * (6.2 + t * 2.5), OCEAN_Y - (1.4 + t * 0.5), Math.sin(a) * (4.8 + t * 1.8));
      });
      this.seaCreatures.push({
        root: tm,
        curve: new THREE.CatmullRomCurve3(pts, true),
        progress: t * 0.5,
        speed: 0.025,
        baseY: OCEAN_Y - (1.4 + t * 0.5),
        bobAmp: 0.10,
        phase: t * 2.0,
      });
    }

    for (let j = 0; j < 4; j++) {
      const jm = clonePocketScene('/models/v3_4/underwater/jellyfish.glb');
      if (!jm) continue;
      spawnedAny = true;
      jm.scale.setScalar(0.75);
      jm.position.set(-7 + j * 4.6, OCEAN_Y - 1.9, (j % 2 === 0 ? 5.2 : -5.6));
      scene.add(jm);
      this.seaCreatures.push({
        root: jm,
        progress: 0,
        speed: 0,
        baseY: OCEAN_Y - 1.9,
        bobAmp: 0.28,
        phase: j * 1.7,
      });
    }

    for (let s = 0; s < 2; s++) {
      const sm = clonePocketScene('/models/v3_4/underwater/shark.glb');
      if (!sm) continue;
      spawnedAny = true;
      sm.scale.setScalar(0.95);
      scene.add(sm);
      const pts = [0, 1, 2, 3, 4].map((k) => {
        const a = (k / 5) * Math.PI * 2 * (s === 0 ? 1 : -1);
        return new THREE.Vector3(
          (s === 0 ? -1.5 : 2.2) + Math.cos(a) * (8.4 + s * 1.4),
          OCEAN_Y - (1.85 + s * 0.45),
          (s === 0 ? 1.0 : -1.5) + Math.sin(a) * (5.6 + s * 1.1)
        );
      });
      this.seaCreatures.push({
        root: sm,
        curve: new THREE.CatmullRomCurve3(pts, true),
        progress: s * 0.42,
        speed: 0.032,
        baseY: OCEAN_Y - (1.85 + s * 0.45),
        bobAmp: 0.08,
        phase: s * 2.5,
      });
    }
    if (spawnedAny) this.underwaterHydrated = true;
  }

  public getCraftAndCreaturePositions(): readonly THREE.Vector3[] {
    let idx = 0;
    for (const c of this.crafts) {
      if (idx < this.vesselPosOut.length) this.vesselPosOut[idx]!.copy(c.root.position);
      else this.vesselPosOut.push(c.root.position.clone());
      idx++;
    }
    for (const sc of this.seaCreatures) {
      if (idx < this.vesselPosOut.length) this.vesselPosOut[idx]!.copy(sc.root.position);
      else this.vesselPosOut.push(sc.root.position.clone());
      idx++;
    }
    this.vesselPosOut.length = idx;
    return this.vesselPosOut;
  }

  public setNightMode(isNight: boolean): void {
    this.nightMode = isNight;
    for (const c of this.crafts) {
      if (c.isSurfer) {
        c.root.visible = !isNight;
      }
    }
    if (!isNight) {
      for (const bb of this.boatBeacons) {
        bb.red.visible = false;
        bb.white.visible = false;
      }
    }
  }

  public update(dt: number, paused: boolean, stormStrength = 0): void {
    const safeDt = Number.isFinite(dt) && dt > 0 ? dt : 0.016;
    const step = paused ? safeDt * 0.25 : safeDt;
    this.clk += step;

    const swellBobMul = 1.0 + stormStrength * 2.4;
    const swellRollMul = 1.0 + stormStrength * 2.8;
    const speedMul = 1.0 + stormStrength * 0.35;

    for (const c of this.crafts) {
      c.mixerHandle?.mixer.update(step);
      c.progress = (((c.progress + step * c.speed * speedMul) % 1.0) + 1.0) % 1.0;
      const nextU = (c.progress + 0.01) % 1.0;
      c.curve.getPointAt(c.progress, _pNow);
      c.curve.getPointAt(nextU, _pNext);
      _dir.subVectors(_pNext, _pNow);
      const bob = Math.sin(this.clk * c.bobFreq * (1 + stormStrength * 0.45) + c.progress * 12) * c.bobAmp * swellBobMul;
      c.root.position.set(_pNow.x, c.baseY + bob, _pNow.z);
      c.root.rotation.order = 'YXZ';
      c.root.rotation.y = Math.atan2(_dir.x, _dir.z);
      c.root.rotation.z = Math.sin(this.clk * (c.bobFreq * 0.85) + c.progress * 10) * c.rollAmp * swellRollMul;
      c.root.rotation.x = Math.cos(this.clk * (c.bobFreq * 0.72) + c.progress * 8) * (c.rollAmp * 0.55) * swellRollMul;
    }

    if (this.nightMode) {
      // Double-strobe aeroplane-style navigation blinkers at night
      for (const bb of this.boatBeacons) {
        const t = (this.clk + bb.phase) % 1.85;
        const pulseA = (t >= 0.0 && t < 0.09) || (t >= 0.20 && t < 0.29);
        const pulseB = (t >= 0.55 && t < 0.64) || (t >= 0.76 && t < 0.85);
        bb.red.visible = pulseA;
        bb.white.visible = pulseB;
      }
    }

    for (const b of this.buoys) {
      b.root.position.y = OCEAN_Y - 0.05 + Math.sin(this.clk * 1.7 + b.phase) * 0.05 * swellBobMul;
      b.root.rotation.z = Math.sin(this.clk * 1.3 + b.phase) * 0.08 * swellRollMul;
      b.root.rotation.x = Math.cos(this.clk * 1.1 + b.phase) * 0.06 * swellRollMul;
    }

    for (const sg of this.seagulls) {
      const ang = this.clk * sg.speed + sg.phase;
      const nx = sg.cx + Math.cos(ang) * sg.rx;
      const nz = sg.cz + Math.sin(ang) * sg.rz;
      const dx = -Math.sin(ang) * sg.rx * sg.speed;
      const dz = Math.cos(ang) * sg.rz * sg.speed;
      sg.root.position.set(nx, sg.y + Math.sin(this.clk * 1.4 + sg.phase) * 0.25, nz);
      sg.root.rotation.order = 'YXZ';
      sg.root.rotation.y = Math.atan2(dx, dz);
      sg.root.rotation.z = Math.sin(this.clk * 1.2 + sg.phase) * 0.14;
    }

    for (const sc of this.seaCreatures) {
      if (sc.curve && sc.curve.points.length >= 2) {
        sc.progress = (((sc.progress + step * sc.speed) % 1.0) + 1.0) % 1.0;
        const nextU = (sc.progress + 0.012) % 1.0;
        sc.curve.getPointAt(sc.progress, _pNow);
        sc.curve.getPointAt(nextU, _pNext);
        _dir.subVectors(_pNext, _pNow);
        sc.root.position.set(
          _pNow.x,
          sc.baseY + Math.sin(this.clk * 1.6 + sc.phase) * sc.bobAmp,
          _pNow.z
        );
        sc.root.rotation.y = Math.atan2(_dir.x, _dir.z);
      } else {
        // Bobbing jellyfish
        sc.root.position.y = sc.baseY + Math.sin(this.clk * 1.2 + sc.phase) * sc.bobAmp;
        sc.root.rotation.y = this.clk * 0.35 + sc.phase;
      }
    }
  }

  public dispose(): void {
    for (const c of this.crafts) {
      this.scene.remove(c.root);
      c.mixerHandle?.mixer.stopAllAction();
    }
    for (const sc of this.seaCreatures) this.scene.remove(sc.root);
    for (const b of this.buoys) this.scene.remove(b.root);
    for (const sg of this.seagulls) this.scene.remove(sg.root);
    for (const up of this.underwaterProps) this.scene.remove(up);
  }
}
