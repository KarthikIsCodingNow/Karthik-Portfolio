import type { PocketPlateId } from '../settings/pocketSettings';

export interface IslandDef {
  id: string;
  nodeName: string;
  label: string;
  cx: number;
  cz: number;
  y: number;
  rx: number;
  rz: number;
  thickness: number;
  seed: number;
  thrusters: Array<{ x: number; y: number; z: number }>;
}

export interface PocketPlateDef {
  id: PocketPlateId;
  nodeName: string;
  shortcutNum: number;
  title: string;
  shortLabel: string;
  islandId: string;
  localX: number;
  localZ: number;
  triggerRadius: number;
  resetRadius: number;
  accentHex: number;
}

export interface PocketBenchDef {
  id: string;
  islandId: string;
  localX: number;
  localZ: number;
  rotY: number;
  seatHeight: number;
}

export interface PocketPropCollider {
  id: string;
  islandId: string;
  localX: number;
  localZ: number;
  radius: number;
  height: number;
}

export const OCEAN_Y = -3.65;

export const POND_ISLAND4_LOCAL = {
  islandId: 'island_04_education',
  x: 1.60,
  y: 0.01,
  z: 1.08,
  radius: 0.86,
} as const;

export const NEST_ISLAND4_LOCAL = {
  islandId: 'island_04_education',
  x: 0.46,
  y: 0.02,
  z: 1.72,
} as const;

export const WATERFALL_ISLAND5_LOCAL = {
  islandId: 'island_05_skills',
  x: -2.42,
  y: 0.01,
  z: 0.68,
  outDirX: -0.82,
  outDirZ: 0.57,
} as const;

export const POCKET_BOUNDS = {
  minX: -13.5,
  maxX: 14.5,
  minZ: -13.5,
  maxZ: 12.5,
  minY: -4.6, // Void recovery below -7.1 so MC sinks cleanly to OCEAN_Y - 1.95 (-5.60) before deep Kraken rescue
  maxY: 16.5,
} as const;

export const POCKET_SPAWN = {
  x: 4.1,
  y: 0.95,
  z: 7.45,
} as const;

function makeThrusterQuads(rx: number, rz: number): Array<{ x: number; y: number; z: number }> {
  const tx = rx * 0.68;
  const tz = rz * 0.68;
  return [
    { x: -tx, y: -0.82, z: tz },
    { x: tx, y: -0.82, z: tz },
    { x: -tx, y: -0.82, z: -tz },
    { x: tx, y: -0.82, z: -tz },
  ];
}

export const POCKET_ISLANDS: IslandDef[] = [
  {
    id: 'island_01_profile',
    nodeName: 'Island_1',
    label: '1. Profile Island',
    cx: 3.2,
    cz: 6.2,
    y: 0.0,
    rx: 3.7,
    rz: 3.3,
    thickness: 3.5,
    seed: 1.3,
    thrusters: makeThrusterQuads(3.7, 3.3),
  },
  {
    id: 'island_02_projects',
    nodeName: 'Island_2',
    label: '2. Projects Island',
    cx: -5.8,
    cz: 3.4,
    y: 1.4,
    rx: 3.6,
    rz: 3.2,
    thickness: 3.7,
    seed: 2.7,
    thrusters: makeThrusterQuads(3.6, 3.2),
  },
  {
    id: 'island_03_certifications',
    nodeName: 'Island_3',
    label: '3. Certifications Island',
    cx: 0.2,
    cz: -1.6,
    y: 2.9,
    rx: 3.65,
    rz: 3.25,
    thickness: 4.6,
    seed: 4.1,
    thrusters: makeThrusterQuads(3.65, 3.25),
  },
  {
    id: 'island_04_education',
    nodeName: 'Island_4',
    label: '4. Education & Experience Island',
    cx: 6.8,
    cz: -1.0,
    y: 4.4,
    rx: 3.5,
    rz: 3.1,
    thickness: 3.6,
    seed: 5.5,
    thrusters: makeThrusterQuads(3.5, 3.1),
  },
  {
    id: 'island_05_skills',
    nodeName: 'Island_5',
    label: '5. Skills & Achievements Island',
    cx: -3.4,
    cz: -5.0,
    y: 5.9,
    rx: 3.55,
    rz: 3.15,
    thickness: 3.6,
    seed: 6.8,
    thrusters: makeThrusterQuads(3.55, 3.15),
  },
  {
    id: 'island_06_resume',
    nodeName: 'Island_6',
    label: '6. Resume & Contact Summit',
    cx: 5.2,
    cz: -7.6,
    y: 7.4,
    rx: 3.75,
    rz: 3.35,
    thickness: 4.3,
    seed: 8.2,
    thrusters: makeThrusterQuads(3.75, 3.35),
  },
];

export const POCKET_PLATES: PocketPlateDef[] = [
  {
    id: 'profile',
    nodeName: 'Plate_profile',
    shortcutNum: 1,
    title: 'Profile & About',
    shortLabel: 'Profile',
    islandId: 'island_01_profile',
    localX: 0.0,
    localZ: -0.4,
    triggerRadius: 1.05,
    resetRadius: 1.55,
    accentHex: 0x4ea3db,
  },
  {
    id: 'projects',
    nodeName: 'Plate_projects',
    shortcutNum: 2,
    title: 'Projects Showcase',
    shortLabel: 'Projects',
    islandId: 'island_02_projects',
    localX: 0.0,
    localZ: -0.1,
    triggerRadius: 1.05,
    resetRadius: 1.55,
    accentHex: 0x4ea3db,
  },
  {
    id: 'certifications',
    nodeName: 'Plate_certifications',
    shortcutNum: 3,
    title: 'Certifications & Badges',
    shortLabel: 'Certs',
    islandId: 'island_03_certifications',
    localX: 0.0,
    localZ: 0.0,
    triggerRadius: 1.05,
    resetRadius: 1.55,
    accentHex: 0x4ea3db,
  },
  {
    id: 'education',
    nodeName: 'Plate_education',
    shortcutNum: 4,
    title: 'Education & Experience',
    shortLabel: 'Edu & Exp',
    islandId: 'island_04_education',
    localX: 0.0,
    localZ: 0.0,
    triggerRadius: 1.05,
    resetRadius: 1.55,
    accentHex: 0x4ea3db,
  },
  {
    id: 'skills',
    nodeName: 'Plate_skills',
    shortcutNum: 5,
    title: 'Skills & Achievements',
    shortLabel: 'Skills',
    islandId: 'island_05_skills',
    localX: 0.0,
    localZ: 0.0,
    triggerRadius: 1.05,
    resetRadius: 1.55,
    accentHex: 0x4ea3db,
  },
  {
    id: 'resume',
    nodeName: 'Plate_resume',
    shortcutNum: 6,
    title: 'Resume & Contact',
    shortLabel: 'Resume',
    islandId: 'island_06_resume',
    localX: 0.0,
    localZ: -0.1,
    triggerRadius: 1.05,
    resetRadius: 1.55,
    accentHex: 0xf5c756,
  },
];

export const POCKET_BENCHES: PocketBenchDef[] = [
  { id: 'bench_i1', islandId: 'island_01_profile', localX: 1.85, localZ: 1.25, rotY: -0.65, seatHeight: 0.34 },
  { id: 'bench_i5', islandId: 'island_05_skills', localX: 1.75, localZ: -1.35, rotY: -0.50, seatHeight: 0.34 },
  { id: 'bench_i6', islandId: 'island_06_resume', localX: 1.95, localZ: -1.55, rotY: -0.70, seatHeight: 0.34 },
];

export const POCKET_PROP_COLLIDERS: PocketPropCollider[] = [
  { id: 'c_i1_oak', islandId: 'island_01_profile', localX: -2.05, localZ: -1.45, radius: 0.48, height: 2.2 },
  { id: 'c_i1_bench', islandId: 'island_01_profile', localX: 1.85, localZ: 1.25, radius: 0.30, height: 0.78 },
  { id: 'c_i2_pine', islandId: 'island_02_projects', localX: -1.95, localZ: -1.55, radius: 0.44, height: 2.2 },
  { id: 'c_i3_rock', islandId: 'island_03_certifications', localX: 1.85, localZ: -1.55, radius: 0.50, height: 0.85 },
  { id: 'c_i4_apple', islandId: 'island_04_education', localX: 1.95, localZ: -1.35, radius: 0.46, height: 2.0 },
  { id: 'c_i5_pine', islandId: 'island_05_skills', localX: -1.95, localZ: -1.35, radius: 0.44, height: 2.2 },
  { id: 'c_i5_wf_rock', islandId: 'island_05_skills', localX: -2.42, localZ: 0.56, radius: 0.72, height: 1.05 },
  { id: 'c_i5_bench', islandId: 'island_05_skills', localX: 1.75, localZ: -1.35, radius: 0.30, height: 0.78 },
  { id: 'c_i6_maple', islandId: 'island_06_resume', localX: -1.95, localZ: -1.65, radius: 0.48, height: 2.2 },
  { id: 'c_i6_bench', islandId: 'island_06_resume', localX: 1.95, localZ: -1.55, radius: 0.30, height: 0.78 },
];

export function sampleIslandHullVertices(
  rx: number,
  rz: number,
  thickness: number,
  seed: number
): { topVerts: Float32Array; rockVerts: Float32Array } {
  const segs = 20;
  const top: number[] = [];
  const rock: number[] = [];

  const ring = (radX: number, radZ: number, yVal: number, amp: number, phase: number, dest: number[]) => {
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const n = 1.0 + amp * Math.sin(a * 3 + seed + phase) + amp * 0.50 * Math.cos(a * 5 - seed * 1.3);
      dest.push(Math.cos(a) * radX * n, yVal, -Math.sin(a) * radZ * n);
    }
  };

  ring(rx * 0.97, rz * 0.97, 0.0, 0.072, 0.0, top);
  ring(rx * 0.96, rz * 0.96, -0.26, 0.08, 0.2, top);

  ring(rx * 0.94, rz * 0.94, -0.22, 0.08, 0.2, rock);
  ring(rx * 0.78, rz * 0.78, -thickness * 0.36, 0.11, 0.65, rock);
  ring(rx * 0.40, rz * 0.40, -thickness * 0.72, 0.14, 1.15, rock);
  rock.push(Math.sin(seed * 1.4) * 0.30, -thickness, -Math.cos(seed * 1.2) * 0.30);

  return {
    topVerts: new Float32Array(top),
    rockVerts: new Float32Array(rock),
  };
}
