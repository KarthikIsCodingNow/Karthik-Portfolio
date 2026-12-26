import * as THREE from 'three';
import type { PocketPlateId } from '../settings/pocketSettings.ts';
import { POCKET_ISLANDS, POCKET_PLATES, type PocketPlateDef } from './pocketWorldData.ts';

export interface ActivePressurePlate {
  def: PocketPlateDef;
  insideNow: boolean;
  isPressed: boolean;
  depressT: number;
  padNode?: THREE.Object3D;
  ringMesh?: THREE.Mesh;
}

export interface PlateStepOutput {
  activatedPlate: PocketPlateDef | null;
  hoveredPlate: PocketPlateDef | null;
}

export interface IslandPoseLookup {
  pos: { x: number; y: number; z: number };
  quat: { x: number; y: number; z: number; w: number };
}

const _invQuat = new THREE.Quaternion();
const _localPt = new THREE.Vector3();

/**
 * Physical Pressure-Plate State Machine supporting moving/tilting Dynamic Floating Islands:
 * - Evaluates player foot coordinates in each plate's dynamic parent island local space!
 * - Only activates when player is genuinely GROUNDED on the plate (never when flying past overhead!)
 * - Triggers strictly once per grounded entry; requires stepping out beyond `resetRadius` before re-triggering
 * - Animates Blender `PlatePad` smoothly downward (-0.088m)
 */
export class PressurePlateSystem {
  public plates: ActivePressurePlate[];

  constructor(defs: PocketPlateDef[] = POCKET_PLATES) {
    this.plates = defs.map((def) => ({
      def,
      insideNow: false,
      isPressed: false,
      depressT: 0,
    }));
  }

  public bindVisuals(
    id: PocketPlateId,
    padNode: THREE.Object3D | undefined,
    ringMesh: THREE.Mesh | undefined
  ): void {
    const p = this.plates.find((item) => item.def.id === id);
    if (!p) return;
    p.padNode = padNode;
    p.ringMesh = ringMesh;
  }

  public step(
    dt: number,
    px: number,
    footY: number,
    pz: number,
    grounded: boolean,
    suppressTriggers = false,
    islandPoses?: ReadonlyMap<string, IslandPoseLookup>
  ): PlateStepOutput {
    let activatedPlate: PocketPlateDef | null = null;
    let hoveredPlate: PocketPlateDef | null = null;

    for (const plate of this.plates) {
      const isl = POCKET_ISLANDS.find((i) => i.id === plate.def.islandId);
      const pose = islandPoses?.get(plate.def.islandId);

      // Transform world foot position into the dynamic island's tilted local space
      const originX = pose ? pose.pos.x : isl ? isl.cx : 0;
      const originY = pose ? pose.pos.y : isl ? isl.y : 0;
      const originZ = pose ? pose.pos.z : isl ? isl.cz : 0;

      _localPt.set(px - originX, footY - originY, pz - originZ);
      if (pose) {
        _invQuat.set(pose.quat.x, pose.quat.y, pose.quat.z, pose.quat.w).invert();
        _localPt.applyQuaternion(_invQuat);
      }

      const distXZ = Math.hypot(_localPt.x - plate.def.localX, _localPt.z - plate.def.localZ);
      const heightOk = Math.abs(_localPt.y) <= 0.45;

      const standingOn = grounded && heightOk && distXZ <= plate.def.triggerRadius;
      const clearlyExited = !grounded || !heightOk || distXZ > plate.def.resetRadius;

      if (standingOn) {
        hoveredPlate = plate.def;
        if (!plate.insideNow && !suppressTriggers) {
          plate.insideNow = true;
          plate.isPressed = true;
          activatedPlate = plate.def;
        }
      } else if (clearlyExited) {
        plate.insideNow = false;
        plate.isPressed = false;
      }

      const targetT = plate.isPressed ? 1.0 : 0.0;
      const alpha = 1 - Math.exp(-16 * dt);
      plate.depressT += (targetT - plate.depressT) * alpha;

      if (plate.padNode) {
        plate.padNode.position.y = Math.abs(plate.depressT) < 1e-5 ? 0 : -0.088 * plate.depressT;
      }
      if (plate.ringMesh) {
        const mat = plate.ringMesh.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.28 + plate.depressT * 0.62;
        plate.ringMesh.scale.setScalar(1.0 + plate.depressT * 0.14);
      }
    }

    return { activatedPlate, hoveredPlate };
  }
}
