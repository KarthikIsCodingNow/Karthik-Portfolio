import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

interface LoadedAssetPack {
  player?: GLTF;
  architecture?: GLTF;
  nature?: GLTF;
  villagers?: GLTF;
  props?: GLTF;
  exhibits?: GLTF;
}

const packCache: LoadedAssetPack = {};
let loadPromise: Promise<LoadedAssetPack> | null = null;

function prepareGlbMeshes(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (mat && 'isMeshStandardMaterial' in mat && mat.isMeshStandardMaterial) {
        const std = mat as THREE.MeshStandardMaterial;
        if (!std.emissive || std.emissive.getHex() === 0) {
          std.roughness = Math.max(std.roughness, 0.78);
        }
        std.envMapIntensity = 0.65;
      }
    }
  });
}

function loadSingleGlb(loader: GLTFLoader, url: string): Promise<GLTF | undefined> {
  return new Promise((resolve) => {
    loader.load(
      url,
      (gltf) => {
        prepareGlbMeshes(gltf.scene);
        resolve(gltf);
      },
      undefined,
      () => resolve(undefined)
    );
  });
}

/**
 * Loads all Blender-authored .glb asset packs once cleanly from /models/*.glb.
 * Safe in headless Node tests (returns empty resolved packs without failing if window/fetch is absent).
 */
export function ensureBlenderAssetsLoaded(): Promise<LoadedAssetPack> {
  if (typeof window === 'undefined') return Promise.resolve(packCache);
  if (loadPromise) return loadPromise;

  const loader = new GLTFLoader();
  loadPromise = Promise.all([
    loadSingleGlb(loader, '/models/player_character.glb'),
    loadSingleGlb(loader, '/models/town_hall_and_studios.glb'),
    loadSingleGlb(loader, '/models/trees_and_wildlife.glb'),
    loadSingleGlb(loader, '/models/villagers.glb'),
    loadSingleGlb(loader, '/models/runes_and_props.glb'),
    loadSingleGlb(loader, '/models/exhibits_and_archive.glb'),
  ]).then(([player, architecture, nature, villagers, props, exhibits]) => {
    packCache.player = player;
    packCache.architecture = architecture;
    packCache.nature = nature;
    packCache.villagers = villagers;
    packCache.props = props;
    packCache.exhibits = exhibits;
    return packCache;
  });

  return loadPromise;
}

export function cloneBlenderPlayerRig(): THREE.Object3D | null {
  if (!packCache.player) return null;
  const clone = SkeletonUtils.clone(packCache.player.scene);
  prepareGlbMeshes(clone);
  return clone;
}

function cloneNamedFromPack(pack: GLTF | undefined, nodeName: string, resetScale = false): THREE.Object3D | null {
  if (!pack) return null;
  const src = pack.scene.getObjectByName(nodeName);
  if (!src) return null;
  const clone = src.clone(true);
  clone.position.set(0, 0, 0);
  if (resetScale) clone.scale.setScalar(1);
  prepareGlbMeshes(clone);
  return clone;
}

export function cloneBlenderArchitectureNode(nodeName: string): THREE.Object3D | null {
  return cloneNamedFromPack(packCache.architecture, nodeName);
}

export function cloneBlenderNatureNode(nodeName: string): THREE.Object3D | null {
  return cloneNamedFromPack(packCache.nature, nodeName);
}

export function cloneBlenderVillagerNode(nodeName: string): THREE.Object3D | null {
  return cloneNamedFromPack(packCache.villagers, nodeName, true);
}

export function cloneBlenderPropNode(nodeName: string): THREE.Object3D | null {
  return cloneNamedFromPack(packCache.props, nodeName);
}

export function cloneBlenderExhibitNode(nodeName: string): THREE.Object3D | null {
  return cloneNamedFromPack(packCache.exhibits, nodeName);
}
