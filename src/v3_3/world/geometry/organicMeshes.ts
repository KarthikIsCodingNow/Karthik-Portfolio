import * as THREE from 'three';

/**
 * Bespoke Custom BufferGeometry & Lofted Mesh Builders
 * Replaces raw primitives (cones/spheres/boxes) with organically curved trunks,
 * asymmetric displaced tree boughs, irregular bevelled flagstones, and sculpted props.
 */

function seededNoise(x: number, y: number, z: number, seed = 1): number {
  const n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed * 43.17) * 43758.5453;
  return (n - Math.floor(n)) * 2 - 1;
}

/**
 * Smooth multi-section swept tube along a 3D CatmullRomCurve3 with custom radial tapering!
 * Produces curved tree trunks, flared roots, winding branches, curved coat collars & rods.
 */
export function createTaperedBranchGeometry(
  points: THREE.Vector3[],
  radiusStart: number,
  radiusEnd: number,
  tubularSegments = 14,
  radialSegments = 10,
  flareBase = false
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const center = curve.getPointAt(t);
    const N = frames.normals[i]!;
    const B = frames.binormals[i]!;
    let r = THREE.MathUtils.lerp(radiusStart, radiusEnd, Math.pow(t, 0.85));
    if (flareBase && t < 0.25) {
      r *= 1 + (1 - t / 0.25) * 0.42;
    }

    for (let j = 0; j <= radialSegments; j++) {
      const theta = (j / radialSegments) * Math.PI * 2;
      const rootFlute = flareBase && t < 0.3 ? 1 + 0.16 * Math.cos(theta * 4) * (1 - t / 0.3) : 1;
      const cos = Math.cos(theta) * r * rootFlute;
      const sin = Math.sin(theta) * r * rootFlute;

      vertices.push(
        center.x + cos * N.x + sin * B.x,
        center.y + cos * N.y + sin * B.y,
        center.z + cos * N.z + sin * B.z
      );
      uvs.push(j / radialSegments, t * 2);
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * (radialSegments + 1) + j;
      const b = (i + 1) * (radialSegments + 1) + j;
      const c = (i + 1) * (radialSegments + 1) + (j + 1);
      const d = i * (radialSegments + 1) + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth painterly leaf pillow mass (soft sine-modulated ellipsoid — zero jagged crystal spikes!).
 */
export function createSculptedCanopyGeometry(
  rx: number,
  ry: number,
  rz: number,
  seed: number,
  _detail = 2
): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 20, 14);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    // Smooth botanical pillow swells (continuous trig waves, never zig-zag triangle noise)
    const swell =
      1 +
      Math.sin(v.x * 2.8 + seed) * 0.075 +
      Math.cos(v.z * 2.6 - seed * 0.7) * 0.075 +
      Math.sin(v.y * 3.1 + seed * 1.3) * 0.04;
    const underFlatten = v.y < 0 ? 0.72 : 1.02;
    pos.setXYZ(i, v.x * rx * swell, v.y * ry * underFlatten * swell, v.z * rz * swell);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Soft drooping conifer bough tier (smooth botanical needles, zero zig-zag vertices).
 */
export function createConiferTierGeometry(
  radius: number,
  height: number,
  seed: number
): THREE.BufferGeometry {
  const radialSegs = 18;
  const rings = 5;
  const vertices: number[] = [];
  const indices: number[] = [];

  vertices.push(0, height, 0);

  for (let rIdx = 1; rIdx <= rings; rIdx++) {
    const t = rIdx / rings;
    const yBase = height * (1 - Math.pow(t, 0.9));
    const radBase = radius * Math.pow(t, 0.86);

    for (let j = 0; j < radialSegs; j++) {
      const ang = (j / radialSegs) * Math.PI * 2;
      const gentleScallop = 1 + Math.sin(ang * 6 + seed) * 0.085;
      const droop = rIdx === rings ? -0.14 * (0.5 + 0.5 * Math.cos(ang * 6 + seed)) : 0;
      const cr = radBase * gentleScallop;
      vertices.push(Math.cos(ang) * cr, yBase + droop, Math.sin(ang) * cr);
    }
  }

  // Cap bottom center
  const bottomCenterIdx = vertices.length / 3;
  vertices.push(0, 0.05, 0);

  // Apex triangles
  for (let j = 0; j < radialSegs; j++) {
    const next = (j + 1) % radialSegs;
    indices.push(0, 1 + next, 1 + j);
  }
  // Ring strips
  for (let rIdx = 1; rIdx < rings; rIdx++) {
    const r0 = 1 + (rIdx - 1) * radialSegs;
    const r1 = 1 + rIdx * radialSegs;
    for (let j = 0; j < radialSegs; j++) {
      const next = (j + 1) % radialSegs;
      indices.push(r0 + j, r0 + next, r1 + j, r0 + next, r1 + next, r1 + j);
    }
  }
  // Bottom cap triangles
  const lastRing = 1 + (rings - 1) * radialSegs;
  for (let j = 0; j < radialSegs; j++) {
    const next = (j + 1) % radialSegs;
    indices.push(bottomCenterIdx, lastRing + j, lastRing + next);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Irregular hand-hewn beveled stone slab for non-repetitive flagstones & shore boulders!
 */
export function createIrregularStoneGeometry(
  rx: number,
  rz: number,
  height: number,
  sides: number,
  seed: number
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < sides; i++) {
    const ang = (i / sides) * Math.PI * 2;
    const jitter = 0.8 + (seededNoise(Math.cos(ang), Math.sin(ang), 0, seed) * 0.5 + 0.5) * 0.35;
    const x = Math.cos(ang) * rx * jitter;
    const y = Math.sin(ang) * rz * jitter;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: Math.min(0.035, height * 0.35),
    bevelSize: Math.min(0.04, rx * 0.12),
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/**
 * Sculpted curved 3-blade grass tuft geometry for instanced perimeter clusters.
 */
export function createGrassClumpGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const blades = [
    { angle: 0.1, h: 0.28, w: 0.045, lean: 0.09 },
    { angle: 2.2, h: 0.23, w: 0.04, lean: 0.08 },
    { angle: 4.3, h: 0.31, w: 0.045, lean: 0.11 },
  ];

  for (const b of blades) {
    const cos = Math.cos(b.angle);
    const sin = Math.sin(b.angle);
    const px = -sin * b.w;
    const pz = cos * b.w;
    const lx = cos * b.lean;
    const lz = sin * b.lean;

    // Tapered quad strip up to sharp tip (2 triangles)
    const x0 = -px * 0.5 + lx * 0.15;
    const z0 = -pz * 0.5 + lz * 0.15;
    const x1 = px * 0.5 + lx * 0.15;
    const z1 = pz * 0.5 + lz * 0.15;
    const xTip = lx * 1.4;
    const zTip = lz * 1.4;

    positions.push(x0, 0, z0, x1, 0, z1, xTip, b.h, zTip);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}
