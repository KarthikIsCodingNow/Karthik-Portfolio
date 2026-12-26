import * as THREE from 'three';
import { ART_PALETTE, type MaterialBank } from '../materials/artBible';

export interface ClockAngles {
  hours12: number;
  minutes: number;
  seconds: number;
  hourRad: number;
  minuteRad: number;
  secondRad: number;
  formattedTime: string;
}

/**
 * Computes continuous Town Hall analog clock hand angles (Three.js rotation.z clockwise)
 * and formatted local time directly from a Date instance.
 */
export function calculateClockAngles(now: Date): ClockAngles {
  const h24 = now.getHours();
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();
  const hours12 = h24 % 12;

  // Continuous movement: hour hand sweeps smoothly with minutes
  const hourFrac = (hours12 + minutes / 60 + seconds / 3600) / 12;
  const minFrac = (minutes + seconds / 60) / 60;
  const secFrac = seconds / 60;

  // Clock hand meshes extend +Y upwards; rotating negative Z swings clockwise!
  const hourRad = -hourFrac * Math.PI * 2;
  const minuteRad = -minFrac * Math.PI * 2;
  const secondRad = -secFrac * Math.PI * 2;

  const hh = String(h24).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');

  return {
    hours12,
    minutes,
    seconds,
    hourRad,
    minuteRad,
    secondRad,
    formattedTime: `${hh}:${mm}:${ss}`,
  };
}

export interface DaylightProfile {
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunDirection: THREE.Vector3;
  periodLabel: 'Morning' | 'Midday' | 'Afternoon' | 'Golden Evening';
}

/**
 * Computes cohesive outdoor daylight synced smoothly to the visitor's browser local hour,
 * keeping contrast bright and portfolio colors readable even during evening/night visits.
 */
export function computeDaylightProfile(now: Date): DaylightProfile {
  const hourFloat = now.getHours() + now.getMinutes() / 60;
  // Map 24h cycle smoothly into comfortable visual sun arc (never pitch-black night)
  const clampedSunHour =
    hourFloat >= 6 && hourFloat <= 18
      ? hourFloat
      : hourFloat < 6
        ? 7.5 + (hourFloat / 6) * 1.5 // gentle dawn clarity
        : 16.5 + Math.min(1, (hourFloat - 18) / 6) * 1.0; // warm golden-hour readability

  const sunFrac = (clampedSunHour - 6) / 12; // 0..1 across day
  const azimuth = THREE.MathUtils.lerp(-0.9, 1.15, sunFrac);
  const elevation = Math.sin(sunFrac * Math.PI) * 0.68 + 0.42;

  const sunDirection = new THREE.Vector3(
    Math.sin(azimuth) * Math.cos(elevation),
    Math.sin(elevation),
    Math.cos(azimuth) * Math.cos(elevation)
  ).normalize();

  if (hourFloat >= 17 || hourFloat < 6) {
    return {
      skyTop: new THREE.Color(0x98b5d4),
      skyHorizon: new THREE.Color(0xf2d7b8),
      sunColor: new THREE.Color(0xffe0b2),
      sunIntensity: 1.65,
      sunDirection,
      periodLabel: 'Golden Evening',
    };
  }
  if (hourFloat < 11) {
    return {
      skyTop: new THREE.Color(0xa6cde2),
      skyHorizon: new THREE.Color(0xebe7d5),
      sunColor: new THREE.Color(0xfff5db),
      sunIntensity: 1.72,
      sunDirection,
      periodLabel: 'Morning',
    };
  }
  return {
    skyTop: new THREE.Color(ART_PALETTE.skyTop),
    skyHorizon: new THREE.Color(ART_PALETTE.skyHorizon),
    sunColor: new THREE.Color(ART_PALETTE.sunLight),
    sunIntensity: 1.82,
    sunDirection,
    periodLabel: hourFloat < 15 ? 'Midday' : 'Afternoon',
  };
}

export interface SkyAtmosphereSystem {
  update: (dt: number, t: number, now: Date, playerPos: THREE.Vector3, windVx: number, windVz: number) => void;
  dispose: () => void;
}

/**
 * Storybook Atmospheric Sky Dome + Real-Position Solar Disc/Halo + Handcrafted Drifting Clouds.
 */
export function createSkyAndAtmosphere(
  scene: THREE.Scene,
  bank: MaterialBank,
  sunLight: THREE.DirectionalLight
): SkyAtmosphereSystem {
  const skyGeo = new THREE.SphereGeometry(148, 28, 18);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(ART_PALETTE.skyTop) },
      uHorizon: { value: new THREE.Color(ART_PALETTE.skyHorizon) },
      uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.42).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(vWorldDir.y * 1.85, 0.0, 1.0);
        vec3 base = mix(uHorizon, uTop, h);
        float sunGlow = pow(max(0.0, dot(normalize(vWorldDir), uSunDir)), 12.0);
        vec3 col = mix(base, vec3(1.0, 0.96, 0.85), sunGlow * 0.42);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyMesh);

  // Visible glowing sun sphere + corona ring in the sky
  const sunGroup = new THREE.Group();
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(4.2, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff4cf, fog: false })
  );
  const sunHalo = new THREE.Mesh(
    new THREE.SphereGeometry(7.2, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xffe5a8, transparent: true, opacity: 0.24, fog: false, depthWrite: false })
  );
  sunGroup.add(sunDisc, sunHalo);
  scene.add(sunGroup);

  // Sculpted Multi-Puff Indie Clouds drifting peacefully with world wind
  const cloudMat = bank.plaster(0xfaf7ee);
  const clouds: Array<{ mesh: THREE.Group; speedMul: number; baseY: number; phase: number }> = [];
  for (let i = 0; i < 11; i++) {
    const cGrp = new THREE.Group();
    const puffs = 3 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const r = 1.8 + ((i * 7 + p * 3) % 5) * 0.42;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), cloudMat);
      puff.scale.set(1.45, 0.56, 1.05);
      puff.position.set((p - (puffs - 1) * 0.5) * 2.35, Math.abs(p - 1) * -0.22, ((p * 3) % 3 - 1) * 0.85);
      cGrp.add(puff);
    }
    cGrp.position.set(
      ((i * 31) % 150) - 75,
      24 + (i % 4) * 3.5,
      ((i * 47) % 130) - 65
    );
    cGrp.rotation.y = (i * 0.65) % Math.PI;
    scene.add(cGrp);
    clouds.push({ mesh: cGrp, speedMul: 0.55 + (i % 4) * 0.18, baseY: cGrp.position.y, phase: i * 1.1 });
  }

  let syncClock = 0;

  const update = (
    dt: number,
    t: number,
    now: Date,
    playerPos: THREE.Vector3,
    windVx: number,
    windVz: number
  ) => {
    syncClock -= dt;
    if (syncClock <= 0) {
      syncClock = 1.0;
      const prof = computeDaylightProfile(now);
      skyMat.uniforms.uTop!.value.lerp(prof.skyTop, 0.15);
      skyMat.uniforms.uHorizon!.value.lerp(prof.skyHorizon, 0.15);
      skyMat.uniforms.uSunDir!.value.copy(prof.sunDirection);
      sunLight.color.copy(prof.sunColor);
      sunLight.intensity = prof.sunIntensity;

      sunGroup.position.copy(prof.sunDirection).multiplyScalar(118).add(playerPos);
      sunLight.position
        .copy(prof.sunDirection)
        .multiplyScalar(42)
        .add(playerPos);
    } else {
      // Keep shadow rig smoothly anchored on player every frame
      const dir = skyMat.uniforms.uSunDir!.value as THREE.Vector3;
      sunLight.position.copy(dir).multiplyScalar(42).add(playerPos);
    }
    sunLight.target.position.copy(playerPos);
    sunLight.target.updateMatrixWorld();

    // Drift sculpted clouds gently along ambient wind direction
    for (const c of clouds) {
      c.mesh.position.x += (windVx * 0.6 + 0.35) * c.speedMul * dt;
      c.mesh.position.z += windVz * 0.5 * c.speedMul * dt;
      c.mesh.position.y = c.baseY + Math.sin(t * 0.35 + c.phase) * 0.25;
      if (c.mesh.position.x > 88) c.mesh.position.x = -88;
      if (c.mesh.position.x < -88) c.mesh.position.x = 88;
      if (c.mesh.position.z > 84) c.mesh.position.z = -84;
      if (c.mesh.position.z < -84) c.mesh.position.z = 84;
    }
  };

  return {
    update,
    dispose: () => {
      skyGeo.dispose();
      skyMat.dispose();
    },
  };
}
