import type { CharacterMemoryState } from './characterRig';
import type { DistrictKey } from '../story/questEngine';

export type ZoneId =
  | 'guide'
  | 'academics'
  | 'projects_vision'
  | 'projects_cyber'
  | 'projects_arcade'
  | 'projects_ecology'
  | 'projects_fullstack'
  | 'townhall'
  | 'runes'
  | 'fisherman'
  | 'pond_ramp'
  | 'overlook'
  | 'townhall_clock'
  | 'townhall_notice'
  | 'market_fruit'
  | 'market_flower'
  | 'market_bakery'
  | 'bench_sit_w'
  | 'bench_sit_e'
  | 'stairs_boss'
  | 'castle_resume';

export interface InteractablePoint {
  id: ZoneId;
  title: string;
  subtitle: string;
  x: number;
  z: number;
  radius: number;
  district: DistrictKey;
  spawnX?: number;
  spawnZ?: number;
  memoryKey?: keyof CharacterMemoryState;
  fastTravelLabel?: string;
}

export const INTERACTABLES: InteractablePoint[] = [
  {
    id: 'guide',
    title: 'Town Guide',
    subtitle: 'Talk to Wobbleton in Town Square',
    x: 2.6,
    z: 5.2,
    radius: 3.4,
    district: 'plaza',
    spawnX: 0,
    spawnZ: 5.6,
    memoryKey: 'shoes',
    fastTravelLabel: 'Town Square (Start)',
  },
  {
    id: 'projects_vision',
    title: 'Vision Studio',
    subtitle: 'ClaimClarity AI (PyTorch + CV)',
    x: -22.2,
    z: 5.6,
    radius: 4.0,
    district: 'projects',
    spawnX: -20.2,
    spawnZ: 4.2,
    memoryKey: 'pants',
    fastTravelLabel: 'Project District',
  },
  {
    id: 'projects_cyber',
    title: 'Telegraph Post',
    subtitle: 'MailGuard TRACE-AI',
    x: -33.8,
    z: 9.5,
    radius: 4.0,
    district: 'projects',
    memoryKey: 'pants',
  },
  {
    id: 'projects_arcade',
    title: 'Signal Shopfront',
    subtitle: 'TV-Hub (ADB + WebSocket)',
    x: -42.0,
    z: -2.0,
    radius: 4.2,
    district: 'projects',
    memoryKey: 'pants',
  },
  {
    id: 'projects_ecology',
    title: 'Ecology Conservatory',
    subtitle: '4 Forestry & 3D Point Cloud Builds',
    x: -35.2,
    z: -13.6,
    radius: 4.2,
    district: 'projects',
    memoryKey: 'pants',
  },
  {
    id: 'projects_fullstack',
    title: 'Craft Foundry',
    subtitle: 'Secure-Regent, Dual Portfolio & Ops',
    x: -22.4,
    z: -13.6,
    radius: 4.2,
    district: 'projects',
    memoryKey: 'pants',
  },
  {
    id: 'townhall',
    title: 'Town Hall Courtyard',
    subtitle: '20 Verified Certifications & Badges',
    x: 0,
    z: -32.2,
    radius: 4.8,
    district: 'townhall',
    spawnX: 0,
    spawnZ: -30.5,
    memoryKey: 'shirt',
    fastTravelLabel: 'Town Hall (20 Certs)',
  },
  {
    id: 'runes',
    title: 'Rune Stone Cove',
    subtitle: 'Academics & Forest Ecology Internship',
    x: 34.0,
    z: -26.2,
    radius: 4.5,
    district: 'runes',
    spawnX: 30.2,
    spawnZ: -25.2,
    memoryKey: 'blazer',
    fastTravelLabel: 'Rune Cove (Experience)',
  },
  {
    id: 'fisherman',
    title: 'Stump Fisherman',
    subtitle: 'Sitting on the carved stump beside the pond',
    x: 29.8,
    z: 6.2,
    radius: 3.4,
    district: 'pond',
    spawnX: 27.6,
    spawnZ: 6.2,
    fastTravelLabel: 'Wishing Pond',
  },
  {
    id: 'pond_ramp',
    title: 'Timber Boat Ramp',
    subtitle: 'Toss Wishing Coin into the pond',
    x: 32.6,
    z: 6.8,
    radius: 3.4,
    district: 'pond',
    memoryKey: 'head',
  },
  {
    id: 'overlook',
    title: 'Brass Telescope',
    subtitle: 'Press [E] to peer across the valley hills',
    x: 45.2,
    z: -10.5,
    radius: 3.4,
    district: 'overlook',
    spawnX: 43.4,
    spawnZ: -10.5,
    fastTravelLabel: 'Scenic Overlook (Telescope)',
  },
  {
    id: 'townhall_clock',
    title: 'Town Hall Clock Plaque',
    subtitle: 'Check live local village timepiece',
    x: -3.2,
    z: -34.2,
    radius: 2.6,
    district: 'townhall',
  },
  {
    id: 'townhall_notice',
    title: 'Civic Noticeboard',
    subtitle: 'Village bulletins & live profile stats',
    x: 3.7,
    z: -33.1,
    radius: 2.6,
    district: 'townhall',
  },
  {
    id: 'market_fruit',
    title: 'Orchard Fruit Stall',
    subtitle: 'Chat with Maya the Greengrocer',
    x: -13.2,
    z: 2.8,
    radius: 2.8,
    district: 'plaza',
  },
  {
    id: 'market_flower',
    title: 'Meadow Blossom Stand',
    subtitle: 'Talk to Flora the Flower Seller',
    x: -14.6,
    z: 5.1,
    radius: 2.8,
    district: 'plaza',
  },
  {
    id: 'market_bakery',
    title: 'Village Hearth Bakery',
    subtitle: 'Meet Master Crumb at his pastry counter',
    x: -18.2,
    z: 2.0,
    radius: 2.8,
    district: 'projects',
  },
  {
    id: 'bench_sit_w',
    title: 'West Courtyard Bench',
    subtitle: 'Take a seat and watch village life',
    x: -3.4,
    z: -0.5,
    radius: 2.0,
    district: 'plaza',
  },
  {
    id: 'bench_sit_e',
    title: 'East Courtyard Bench',
    subtitle: 'Sit and rest in the warm sun',
    x: 3.4,
    z: -0.5,
    radius: 2.0,
    district: 'plaza',
  },
  {
    id: 'castle_resume',
    title: 'Resume Lectern',
    subtitle: 'Full Resume, Skills & Contact',
    x: -3.5,
    z: 2.2,
    radius: 3.2,
    district: 'plaza',
    spawnX: -2.0,
    spawnZ: 4.5,
    fastTravelLabel: 'Resume & Contact',
  },
  {
    id: 'stairs_boss',
    title: 'The Out-of-Place Stairs',
    subtitle: 'Oak 7-step staircase beyond the South Bridge',
    x: 0,
    z: 38.2,
    radius: 4.8,
    district: 'stairs',
    spawnX: 0,
    spawnZ: 34.5,
    fastTravelLabel: 'Sentient Stairs (South)',
  },
];

export interface DistrictRegion {
  id: DistrictKey;
  label: string;
  x: number;
  z: number;
  radius: number;
}

export const DISTRICT_REGIONS: DistrictRegion[] = [
  { id: 'plaza', label: 'Town Square', x: 0, z: 3.5, radius: 11 },
  { id: 'projects', label: 'Project District', x: -34, z: -2, radius: 17 },
  { id: 'townhall', label: 'North Town Hall', x: 0, z: -34, radius: 13 },
  { id: 'runes', label: 'Rune Stone Cove', x: 34, z: -28, radius: 13 },
  { id: 'pond', label: 'Wishing Pond', x: 36, z: 7.5, radius: 12 },
  { id: 'overlook', label: 'Cliff Overlook', x: 45, z: -10.5, radius: 9 },
  { id: 'stairs', label: 'Southern Orchard', x: 0, z: 38, radius: 14 },
];

export interface ColliderBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface ColliderCircle {
  id: string;
  x: number;
  z: number;
  radius: number;
  treeKind?: 'oak' | 'birch' | 'autumn' | 'pine';
  treeScale?: number;
}

/**
 * Synchronized static AABB obstacles matching every building plinth, porch,
 * coping wall, creek channel (with bridge openings), benches, monoliths, pond & stairs.
 */
export const WORLD_COLLIDERS: ColliderBox[] = [
  // Project District studios (expanded spacious positions)
  { id: 'vision_main', minX: -28.4, maxX: -22.2, minZ: 7.2, maxZ: 12.2 },
  { id: 'cyber_main', minX: -40.5, maxX: -34.5, minZ: 11.2, maxZ: 16.0 },
  { id: 'arcade_main', minX: -50.8, maxX: -44.2, minZ: -4.8, maxZ: 0.8 },
  { id: 'ecology_main', minX: -42.8, maxX: -36.2, minZ: -22.5, maxZ: -16.8 },
  { id: 'foundry_main', minX: -27.8, maxX: -21.2, minZ: -22.2, maxZ: -16.6 },

  // Project Exhibition Boards
  { id: 'kiosk_vision', minX: -22.5, maxX: -20.5, minZ: 6.2, maxZ: 7.4 },
  { id: 'kiosk_cyber', minX: -34.4, maxX: -32.4, minZ: 10.2, maxZ: 11.4 },
  { id: 'kiosk_arcade', minX: -43.5, maxX: -41.5, minZ: 0.2, maxZ: 1.4 },
  { id: 'kiosk_ecology', minX: -35.6, maxX: -33.6, minZ: -16.2, maxZ: -15.0 },
  { id: 'kiosk_foundry', minX: -22.2, maxX: -20.2, minZ: -16.2, maxZ: -15.0 },

  // North Town Hall Civic Complex (larger cross-wing footprint + portico steps)
  { id: 'townhall_main', minX: -6.2, maxX: 6.2, minZ: -42.5, maxZ: -35.8 },
  { id: 'townhall_portico', minX: -2.1, maxX: 2.1, minZ: -35.8, maxZ: -34.5 },

  // Town Hall courtyard coping walls
  { id: 'wall_th_l', minX: -7.5, maxX: -4.5, minZ: -30.2, maxZ: -29.6 },
  { id: 'wall_th_r', minX: 4.5, maxX: 7.5, minZ: -30.2, maxZ: -29.6 },

  // Plaza wooden benches
  { id: 'bench_w', minX: -4.3, maxX: -2.5, minZ: -2.1, maxZ: -1.1 },
  { id: 'bench_e', minX: 2.5, maxX: 4.3, minZ: -2.1, maxZ: -1.1 },

  // Market Lane stalls (flanking z=4 lane cleanly)
  { id: 'market_stall_fruit', minX: -14.8, maxX: -11.6, minZ: 0.4, maxZ: 2.1 },
  { id: 'market_stall_flower', minX: -16.2, maxX: -13.0, minZ: 5.8, maxZ: 7.5 },
  { id: 'market_stall_bakery', minX: -19.8, maxX: -16.6, minZ: -0.4, maxZ: 1.3 },
  { id: 'townhall_noticeboard', minX: 3.2, maxX: 4.2, minZ: -34.6, maxZ: -33.9 },

  // Garden Terrace Pergola (east of plaza, north of path z=-1.5..-0.2)
  { id: 'garden_pergola', minX: 16.5, maxX: 20.5, minZ: -2.2, maxZ: -0.2 },

  // Northeast Rune Stone Cove monolith ridge
  { id: 'rune_cluster', minX: 31.0, maxX: 38.2, minZ: -32.6, maxZ: -28.6 },

  // Wishing Pond basin (leaves Fisherman stump (29.8, 6.2) and Boat Ramp apron (31.5..33.4) walkable)
  { id: 'pond_basin', minX: 33.7, maxX: 44.2, minZ: 2.6, maxZ: 13.4 },

  // Cliff Scenic Overlook low stone parapet
  { id: 'overlook_ledge', minX: 47.6, maxX: 50.2, minZ: -14.2, maxZ: -6.8 },

  // Southern Creek & Outflow Spillway split safely by two bridges!
  { id: 'creek_west', minX: -60.0, maxX: -2.35, minZ: 20.4, maxZ: 23.6 },
  { id: 'creek_mid', minX: 2.35, maxX: 21.85, minZ: 20.2, maxZ: 23.4 },
  { id: 'creek_east', minX: 26.15, maxX: 42.5, minZ: 17.8, maxZ: 22.8 },
  { id: 'creek_spillway', minX: 43.2, maxX: 60.0, minZ: -3.2, maxZ: 5.5 },

  // Natural World Perimeter Stone Walls & Timber Fencing (aligned with creek culverts & hillside borders)
  { id: 'fence_n_w', minX: -60.0, maxX: -4.0, minZ: -55.4, maxZ: -54.4 },
  { id: 'fence_n_e', minX: 4.0, maxX: 60.0, minZ: -55.4, maxZ: -54.4 },
  { id: 'fence_s_w', minX: -60.0, maxX: -4.5, minZ: 54.4, maxZ: 55.4 },
  { id: 'fence_s_e', minX: 4.5, maxX: 60.0, minZ: 54.4, maxZ: 55.4 },
  { id: 'fence_w_n', minX: -59.5, maxX: -58.5, minZ: -56.0, maxZ: 19.6 },
  { id: 'fence_w_s', minX: -59.5, maxX: -58.5, minZ: 26.2, maxZ: 56.0 },
  { id: 'fence_e_n', minX: 58.5, maxX: 59.5, minZ: -56.0, maxZ: -4.2 },
  { id: 'fence_e_s', minX: 58.5, maxX: 59.5, minZ: 5.8, maxZ: 56.0 },

  // Bridge Stone & Timber side parapets (keep bridge decks [-1.95..1.95] & [22.2..25.8] wide open!)
  { id: 'stone_bridge_rail_l', minX: -2.4, maxX: -1.95, minZ: 18.8, maxZ: 25.2 },
  { id: 'stone_bridge_rail_r', minX: 1.95, maxX: 2.4, minZ: 18.8, maxZ: 25.2 },
  { id: 'wood_bridge_rail_l', minX: 21.85, maxX: 22.2, minZ: 18.6, maxZ: 24.4 },
  { id: 'wood_bridge_rail_r', minX: 25.8, maxX: 26.15, minZ: 18.6, maxZ: 24.4 },

  // Southern Sentient Stairs
  { id: 'stairs_main', minX: -2.1, maxX: 2.1, minZ: 40.0, maxZ: 44.6 },
];

/**
 * Cylindrical obstacle colliders for Sundial, Lectern, Stump, Lamps, and ALL Village Trees.
 * cozyWorldBuilder reads `id.startsWith('tree_')` directly so visuals and physics are locked 1:1.
 */
export const WORLD_CIRCLES: ColliderCircle[] = [
  // Plaza focal points & props
  { id: 'sundial', x: 0, z: 2.0, radius: 0.92 },
  { id: 'lectern', x: -3.5, z: 2.2, radius: 0.8 },
  { id: 'fisherman_stump', x: 29.8, z: 6.2, radius: 0.68 },
  { id: 'spyglass_post', x: 46.2, z: -10.5, radius: 0.55 },

  // Street lamps along Plaza & Civic Avenue & Market Lane
  { id: 'lamp_plaza_nw', x: -5.2, z: -0.6, radius: 0.3 },
  { id: 'lamp_plaza_ne', x: 5.2, z: -0.6, radius: 0.3 },
  { id: 'lamp_ave_l', x: -3.8, z: -15.0, radius: 0.3 },
  { id: 'lamp_ave_r', x: 3.8, z: -15.0, radius: 0.3 },
  { id: 'lamp_th_l', x: -4.2, z: -30.0, radius: 0.3 },
  { id: 'lamp_th_r', x: 4.2, z: -30.0, radius: 0.3 },
  { id: 'lamp_market_w', x: -16.5, z: 3.2, radius: 0.3 },
  { id: 'lamp_bridge_n', x: -3.2, z: 17.5, radius: 0.3 },

  // Curated Trees across districts, woodland trail & Southern Orchard (shared 1:1 with visuals!)
  { id: 'tree_01', x: -9.5, z: -5.2, radius: 0.58, treeKind: 'oak', treeScale: 1.08 },
  { id: 'tree_02', x: 9.2, z: -4.8, radius: 0.58, treeKind: 'autumn', treeScale: 1.04 },
  { id: 'tree_03', x: -8.6, z: -17.5, radius: 0.56, treeKind: 'birch', treeScale: 1.05 },
  { id: 'tree_04', x: 8.8, z: -18.5, radius: 0.58, treeKind: 'oak', treeScale: 1.1 },
  { id: 'tree_05', x: -10.5, z: -33.0, radius: 0.58, treeKind: 'autumn', treeScale: 1.05 },
  { id: 'tree_06', x: 10.5, z: -33.0, radius: 0.58, treeKind: 'birch', treeScale: 1.06 },
  { id: 'tree_07', x: -17.5, z: -2.2, radius: 0.55, treeKind: 'oak', treeScale: 0.96 },
  { id: 'tree_08', x: -30.2, z: -3.5, radius: 0.58, treeKind: 'birch', treeScale: 1.08 },
  { id: 'tree_09', x: -46.5, z: 10.5, radius: 0.6, treeKind: 'pine', treeScale: 1.15 },
  { id: 'tree_10', x: -48.5, z: -15.0, radius: 0.6, treeKind: 'pine', treeScale: 1.2 },
  { id: 'tree_11', x: -32.0, z: -26.5, radius: 0.58, treeKind: 'oak', treeScale: 1.1 },
  { id: 'tree_12', x: 18.2, z: -25.5, radius: 0.6, treeKind: 'pine', treeScale: 1.18 },
  { id: 'tree_13', x: 24.5, z: -34.2, radius: 0.6, treeKind: 'pine', treeScale: 1.22 },
  { id: 'tree_14', x: 40.8, z: -36.0, radius: 0.6, treeKind: 'pine', treeScale: 1.2 },
  { id: 'tree_15', x: 44.5, z: -24.0, radius: 0.58, treeKind: 'birch', treeScale: 1.05 },
  { id: 'tree_16', x: 26.8, z: -15.5, radius: 0.58, treeKind: 'autumn', treeScale: 1.02 },
  { id: 'tree_17', x: 26.5, z: 12.2, radius: 0.56, treeKind: 'oak', treeScale: 1.02 },
  { id: 'tree_18', x: 46.8, z: 12.8, radius: 0.58, treeKind: 'birch', treeScale: 1.1 },
  { id: 'tree_19', x: -9.5, z: 31.5, radius: 0.58, treeKind: 'autumn', treeScale: 1.12 },
  { id: 'tree_20', x: 9.8, z: 31.5, radius: 0.58, treeKind: 'oak', treeScale: 1.12 },
  { id: 'tree_21', x: -12.5, z: 42.5, radius: 0.6, treeKind: 'oak', treeScale: 1.16 },
  { id: 'tree_22', x: 12.5, z: 42.5, radius: 0.6, treeKind: 'autumn', treeScale: 1.16 },
  { id: 'tree_23', x: 28.0, z: 31.0, radius: 0.58, treeKind: 'birch', treeScale: 1.05 },
  { id: 'tree_24', x: -24.5, z: 32.0, radius: 0.6, treeKind: 'pine', treeScale: 1.2 },
  { id: 'tree_25', x: 2.8, z: -47.5, radius: 0.6, treeKind: 'pine', treeScale: 1.24 },
  { id: 'tree_26', x: -6.2, z: -47.0, radius: 0.6, treeKind: 'pine', treeScale: 1.18 },
];

export const WORLD_BOUNDS = {
  minX: -60,
  maxX: 60,
  minZ: -56,
  maxZ: 56,
};

export function computeMemoryPercent(mem: CharacterMemoryState): number {
  const keys: Array<keyof CharacterMemoryState> = ['shoes', 'pants', 'shirt', 'blazer', 'head'];
  const done = keys.filter((k) => mem[k]).length;
  return Math.round((done / keys.length) * 100);
}
