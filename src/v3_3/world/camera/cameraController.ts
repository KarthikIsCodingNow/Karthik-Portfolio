import * as THREE from 'three';

export type CameraMode = 'gameplay' | 'dialogue' | 'boss' | 'telescope';

export interface CameraInputState {
  yaw: number;
  pitch: number;
  zoomDist: number;
  pointerLocked: boolean;
  telescopeYaw: number;
  telescopePitch: number;
}

/**
 * Controllable Third-Person Exploration Camera (GTA-style free orbit + wheel zoom + Pointer Lock)
 * with smooth multi-mode transitions (Dialogue focus, Sentient Stairs boss arena, Brass Telescope magnification),
 * multi-ray solid building obstruction handling, and selective foreground foliage fading.
 */
export function createCameraController() {
  const raycaster = new THREE.Raycaster();
  const pivot = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const rightVec = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);
  const offsetPivot = new THREE.Vector3();
  const targetLook = new THREE.Vector3();
  const desiredCamPos = new THREE.Vector3();
  const smoothedCamPos = new THREE.Vector3(0, 4.4, 15.0);
  const smoothedLook = new THREE.Vector3(0, 1.5, 4.0);

  const feelers = [
    [0, 0],
    [-0.36, 0.14],
    [0.36, 0.14],
    [0, 0.34],
    [0, -0.2],
  ] as const;

  const state: CameraInputState = {
    yaw: 0, // 0 = camera behind south (+Z) looking north (-Z) along Civic Avenue
    pitch: 0.34, // gentle ~19 deg elevation downward
    zoomDist: 9.8,
    pointerLocked: false,
    telescopeYaw: -1.36, // aimed ESE toward the Eastern Hillside Portrait Pavilion (76.5, 9.2, -16.5)
    telescopePitch: 0.16,
  };

  let currentBoomDist = 9.8;
  let currentFov = 36;
  const previouslyFaded = new Set<THREE.MeshStandardMaterial>();
  let draggingLook = false;
  let lastDragX = 0;
  let lastDragY = 0;

  const addLookDelta = (
    dx: number,
    dy: number,
    mode: CameraMode,
    sensitivity = 0.0024,
    invertY = false
  ) => {
    const ySign = invertY ? -1 : 1;
    if (mode === 'telescope') {
      state.telescopeYaw = THREE.MathUtils.clamp(
        state.telescopeYaw - dx * sensitivity * 0.45,
        0.55,
        2.85
      );
      state.telescopePitch = THREE.MathUtils.clamp(
        state.telescopePitch - dy * ySign * sensitivity * 0.45,
        -0.16,
        0.52
      );
      return;
    }
    state.yaw -= dx * sensitivity;
    state.pitch = THREE.MathUtils.clamp(state.pitch + dy * ySign * sensitivity, -0.18, 1.15);
  };

  const addZoomDelta = (wheelDeltaY: number) => {
    state.zoomDist = THREE.MathUtils.clamp(state.zoomDist + wheelDeltaY * 0.0055, 4.6, 15.6);
  };

  const setDragging = (active: boolean, x = 0, y = 0) => {
    draggingLook = active;
    lastDragX = x;
    lastDragY = y;
  };

  const onDragMove = (
    x: number,
    y: number,
    mode: CameraMode,
    sensitivityMult = 1.0,
    invertY = false
  ) => {
    if (!draggingLook) return;
    addLookDelta(x - lastDragX, y - lastDragY, mode, 0.0042 * sensitivityMult, invertY);
    lastDragX = x;
    lastDragY = y;
  };

  const resetTelescopeAim = () => {
    // Points straight toward Eastern Hillside Portrait Tower at (76.5, 9.2, -16.5) from (46.2, 1.65, -10.5)
    state.telescopeYaw = Math.atan2(76.5 - 46.2, -16.5 - -10.5);
    state.telescopePitch = 0.21;
  };

  resetTelescopeAim();

  /**
   * Computes camera-relative world movement direction from horizontal WASD/Arrow/Touch inputs.
   */
  const getCameraRelativeMoveVector = (moveX: number, moveZ: number): { x: number; z: number } => {
    const len = Math.hypot(moveX, moveZ);
    if (len < 1e-4) return { x: 0, z: 0 };
    const ix = moveX / Math.max(1, len);
    const iz = moveZ / Math.max(1, len);

    // Forward along screen: -Z rotated by state.yaw => (-sin(yaw), -cos(yaw))
    const fwdX = -Math.sin(state.yaw);
    const fwdZ = -Math.cos(state.yaw);
    // Right along screen: +X rotated by state.yaw => (cos(yaw), -sin(yaw))
    const rgtX = Math.cos(state.yaw);
    const rgtZ = -Math.sin(state.yaw);

    // Recall moveZ = -1 for W (forward), +1 for S (backward)
    const wx = rgtX * ix + fwdX * -iz;
    const wz = rgtZ * ix + fwdZ * -iz;
    const wLen = Math.hypot(wx, wz);
    return wLen > 1e-4 ? { x: (wx / wLen) * Math.min(1, len), z: (wz / wLen) * Math.min(1, len) } : { x: 0, z: 0 };
  };

  const updateCamera = (
    dt: number,
    camera: THREE.PerspectiveCamera,
    playerPos: THREE.Vector3,
    playerVel: THREE.Vector3,
    mode: CameraMode,
    solidOccluders: THREE.Object3D[],
    foliageOccluders: THREE.Object3D[],
    telescopeOrigin?: THREE.Vector3
  ) => {
    // Smooth FOV shifts: ultra-telephoto 12deg when looking through the Cliff Brass Telescope!
    const targetFov = mode === 'telescope' ? 12 : mode === 'boss' ? 40 : 36;
    if (Math.abs(currentFov - targetFov) > 0.05) {
      currentFov = THREE.MathUtils.lerp(currentFov, targetFov, 1 - Math.exp(-8 * dt));
      camera.fov = currentFov;
      camera.updateProjectionMatrix();
    }

    if (mode === 'telescope' && telescopeOrigin) {
      desiredCamPos.copy(telescopeOrigin);
      const aimX = Math.sin(state.telescopeYaw) * Math.cos(state.telescopePitch);
      const aimY = Math.sin(state.telescopePitch);
      const aimZ = Math.cos(state.telescopeYaw) * Math.cos(state.telescopePitch);
      targetLook.set(
        telescopeOrigin.x + aimX * 32,
        telescopeOrigin.y + aimY * 32,
        telescopeOrigin.z + aimZ * 32
      );
      smoothedCamPos.lerp(desiredCamPos, 1 - Math.exp(-12 * dt));
      smoothedLook.lerp(targetLook, 1 - Math.exp(-14 * dt));
      camera.position.copy(smoothedCamPos);
      camera.lookAt(smoothedLook);
      return;
    }

    // Standard third-person mouse-orbit or framed boss/dialogue angle
    const effectivePitch =
      mode === 'boss' ? Math.max(0.36, state.pitch) : mode === 'dialogue' ? 0.24 : state.pitch;
    const effectiveDist = mode === 'boss' ? Math.max(11.4, state.zoomDist) : state.zoomDist;

    pivot.set(playerPos.x, playerPos.y + 1.44, playerPos.z);

    // Direction vector pointing FROM pivot TOWARD camera
    const cosP = Math.cos(effectivePitch);
    const camDirX = Math.sin(state.yaw) * cosP;
    const camDirY = Math.sin(effectivePitch);
    const camDirZ = Math.cos(state.yaw) * cosP;

    desiredCamPos.set(
      pivot.x + camDirX * effectiveDist + playerVel.x * 0.04,
      pivot.y + camDirY * effectiveDist,
      pivot.z + camDirZ * effectiveDist + playerVel.z * 0.04
    );

    dir.subVectors(desiredCamPos, pivot);
    const desiredDist = dir.length();
    if (desiredDist < 0.01) return;
    dir.normalize();
    rightVec.crossVectors(dir, upVec).normalize();

    // Solid obstacle obstruction check (5 volumetric feeler rays)
    let shortestHit = desiredDist;
    for (const [rx, ry] of feelers) {
      offsetPivot
        .copy(pivot)
        .addScaledVector(rightVec, rx)
        .addScaledVector(upVec, ry);
      raycaster.set(offsetPivot, dir);
      raycaster.far = desiredDist;
      const hits = raycaster.intersectObjects(solidOccluders, true);
      if (hits.length > 0 && hits[0]!.distance < shortestHit) {
        shortestHit = Math.max(2.1, hits[0]!.distance - 0.38);
      }
    }

    const dampSpeed = shortestHit < currentBoomDist ? 15 : 6.2;
    currentBoomDist = THREE.MathUtils.lerp(
      currentBoomDist,
      shortestHit,
      1 - Math.exp(-dampSpeed * dt)
    );

    desiredCamPos.copy(pivot).addScaledVector(dir, currentBoomDist);
    if (desiredCamPos.y < playerPos.y + 0.85) desiredCamPos.y = playerPos.y + 0.85;

    targetLook.set(
      playerPos.x + playerVel.x * 0.05,
      playerPos.y + (mode === 'boss' ? 1.7 : 1.48),
      playerPos.z + (mode === 'boss' ? -0.4 : 0) + playerVel.z * 0.05
    );

    smoothedCamPos.lerp(desiredCamPos, 1 - Math.exp(-16 * dt));
    smoothedLook.lerp(targetLook, 1 - Math.exp(-16 * dt));
    camera.position.copy(smoothedCamPos);
    camera.lookAt(smoothedLook);

    // Foliage canopy transparency fading along line of sight
    const activeFaded = new Set<THREE.MeshStandardMaterial>();
    raycaster.set(pivot, dir);
    raycaster.far = currentBoomDist;
    const leafHits = raycaster.intersectObjects(foliageOccluders, true);
    for (const hit of leafHits) {
      const mesh = hit.object as THREE.Mesh;
      const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
      if (mat && !Array.isArray(mat)) {
        if (!mat.userData.__clonedForFade) {
          const cloned = mat.clone();
          cloned.transparent = true;
          cloned.userData.__clonedForFade = true;
          mesh.material = cloned;
          activeFaded.add(cloned);
        } else {
          mat.transparent = true;
          activeFaded.add(mat);
        }
      }
    }

    for (const m of activeFaded) {
      m.opacity = THREE.MathUtils.lerp(m.opacity, 0.28, Math.min(1, dt * 10));
    }
    for (const m of previouslyFaded) {
      if (!activeFaded.has(m)) {
        m.opacity = THREE.MathUtils.lerp(m.opacity, 1.0, Math.min(1, dt * 7));
        if (m.opacity > 0.97) {
          m.opacity = 1.0;
          m.transparent = false;
          previouslyFaded.delete(m);
        } else {
          activeFaded.add(m);
        }
      }
    }
    previouslyFaded.clear();
    for (const m of activeFaded) previouslyFaded.add(m);
  };

  return {
    state,
    addLookDelta,
    addZoomDelta,
    setDragging,
    onDragMove,
    resetTelescopeAim,
    getCameraRelativeMoveVector,
    updateCamera,
  };
}
