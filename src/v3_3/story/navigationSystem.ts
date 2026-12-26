import type { StoryProgressState } from './questEngine';

export interface NavPoint {
  x: number;
  z: number;
}

interface NavNode extends NavPoint {
  id: string;
  southOfCreek?: boolean;
}

export interface ComputedNavRoute {
  points: NavPoint[];
  nextDirX: number;
  nextDirZ: number;
  distToTarget: number;
  active: boolean;
  target: NavPoint;
}

/**
 * Connected walkable road, lane & bridge graph across the expanded village.
 * Cross-creek paths pass strictly over South Stone Bridge (`bridge_s_*`) or East Timber Bridge (`bridge_e_*`).
 */
export const NAV_NODES: NavNode[] = [
  { id: 'plaza', x: 0, z: 4.5 },
  { id: 'guide_spot', x: 2.2, z: 5.2 },
  { id: 'plaza_n', x: 0, z: -13.0 },
  { id: 'ave_mid', x: 0, z: -24.5 },
  { id: 'townhall', x: 0, z: -32.2 },

  // Market Lane & West Project Loop
  { id: 'market_e', x: -9.5, z: 4.2 },
  { id: 'market_w', x: -18.2, z: 4.2 },
  { id: 'proj_vision', x: -22.2, z: 5.4 },
  { id: 'proj_cyber', x: -33.5, z: 9.2 },
  { id: 'proj_arcade', x: -42.0, z: -2.0 },
  { id: 'proj_ecology', x: -35.2, z: -13.6 },
  { id: 'proj_foundry', x: -22.4, z: -13.6 },

  // Northeast Woodland Trail & Rune Cove
  { id: 'woodland_w', x: 9.5, z: -24.5 },
  { id: 'woodland_e', x: 21.5, z: -26.0 },
  { id: 'runes', x: 31.2, z: -26.2 },

  // East Botanical Garden, Wishing Pond & Overlook
  { id: 'garden_w', x: 10.5, z: 4.5 },
  { id: 'garden_e', x: 22.8, z: 5.5 },
  { id: 'fisherman', x: 27.6, z: 6.2 },
  { id: 'pond_ramp', x: 32.6, z: 6.8 },
  { id: 'overlook_turn', x: 31.5, z: -3.5 },
  { id: 'overlook', x: 43.4, z: -10.5 },

  // Southern Bridges & South Orchard (strictly separated across creek!)
  { id: 'bridge_s_n', x: 0, z: 16.5 },
  { id: 'bridge_s_mid', x: 0, z: 22.0 },
  { id: 'bridge_s_s', x: 0, z: 27.5, southOfCreek: true },
  { id: 'stairs', x: 0, z: 36.2, southOfCreek: true },

  { id: 'bridge_e_n', x: 24.0, z: 16.2 },
  { id: 'bridge_e_mid', x: 24.0, z: 21.5 },
  { id: 'bridge_e_s', x: 24.0, z: 26.8, southOfCreek: true },
  { id: 'orchard_mid', x: 12.0, z: 31.0, southOfCreek: true },
];

const NAV_EDGES: Array<[string, string]> = [
  ['plaza', 'guide_spot'],
  ['plaza', 'plaza_n'],
  ['plaza_n', 'ave_mid'],
  ['ave_mid', 'townhall'],

  ['plaza', 'market_e'],
  ['market_e', 'market_w'],
  ['market_w', 'proj_vision'],
  ['proj_vision', 'proj_cyber'],
  ['proj_cyber', 'proj_arcade'],
  ['proj_arcade', 'proj_ecology'],
  ['proj_ecology', 'proj_foundry'],
  ['proj_foundry', 'market_w'],

  ['ave_mid', 'woodland_w'],
  ['woodland_w', 'woodland_e'],
  ['woodland_e', 'runes'],

  ['plaza', 'garden_w'],
  ['garden_w', 'garden_e'],
  ['garden_e', 'fisherman'],
  ['fisherman', 'pond_ramp'],
  ['garden_e', 'overlook_turn'],
  ['overlook_turn', 'overlook'],
  ['woodland_e', 'overlook_turn'],

  ['plaza', 'bridge_s_n'],
  ['bridge_s_n', 'bridge_s_mid'],
  ['bridge_s_mid', 'bridge_s_s'],
  ['bridge_s_s', 'stairs'],

  ['garden_e', 'bridge_e_n'],
  ['bridge_e_n', 'bridge_e_mid'],
  ['bridge_e_mid', 'bridge_e_s'],
  ['bridge_e_s', 'orchard_mid'],
  ['orchard_mid', 'bridge_s_s'],
];

const NODE_MAP = new Map<string, NavNode>(NAV_NODES.map((n) => [n.id, n]));
const ADJACENCY = new Map<string, string[]>();
for (const n of NAV_NODES) ADJACENCY.set(n.id, []);
for (const [a, b] of NAV_EDGES) {
  ADJACENCY.get(a)?.push(b);
  ADJACENCY.get(b)?.push(a);
}

/**
 * Returns the exact chapter-aware objective target node ID & world coordinate.
 */
export function getObjectiveTargetForState(state: StoryProgressState): {
  nodeId: string;
  x: number;
  z: number;
  active: boolean;
} {
  switch (state.chapter) {
    case 'PROLOGUE':
      return { nodeId: 'guide_spot', x: 2.2, z: 5.2, active: true };
    case 'CHAPTER_1_PROJECTS':
      return { nodeId: 'proj_vision', x: -22.2, z: 5.4, active: true };
    case 'CHAPTER_2_TOWNHALL':
      return { nodeId: 'townhall', x: 0, z: -32.2, active: true };
    case 'CHAPTER_3_RUNES':
      return { nodeId: 'runes', x: 31.2, z: -26.2, active: true };
    case 'CHAPTER_4_POND':
      return state.hasCoin
        ? { nodeId: 'pond_ramp', x: 32.6, z: 6.8, active: true }
        : { nodeId: 'fisherman', x: 27.6, z: 6.2, active: true };
    case 'EPILOGUE':
      if (!state.epilogueConcluded) {
        return { nodeId: 'guide_spot', x: 2.2, z: 5.2, active: true };
      }
      if (!state.bossDefeated) {
        return { nodeId: 'stairs', x: 0, z: 36.2, active: true };
      }
      return { nodeId: 'plaza', x: 0, z: 4.5, active: false };
  }
}

function findNearestNodeOnSide(x: number, z: number): NavNode {
  const playerIsSouth = z > 22.0;
  let best: NavNode | null = null;
  let bestDist = Infinity;
  for (const n of NAV_NODES) {
    if (Boolean(n.southOfCreek) !== playerIsSouth && !n.id.includes('_mid')) {
      continue;
    }
    const d = Math.hypot(n.x - x, n.z - z);
    if (d < bestDist) {
      bestDist = d;
      best = n;
    }
  }
  return best ?? NAV_NODES[0]!;
}

/**
 * A* shortest road/bridge route computation from player `(px, pz)` to active quest destination.
 */
export function computeNavigationRoute(
  px: number,
  pz: number,
  state: StoryProgressState
): ComputedNavRoute {
  const obj = getObjectiveTargetForState(state);
  const distToTarget = Math.hypot(obj.x - px, obj.z - pz);

  if (!obj.active || distToTarget < 3.4) {
    const dx = obj.x - px;
    const dz = obj.z - pz;
    const len = Math.max(0.001, Math.hypot(dx, dz));
    return {
      points: [{ x: px, z: pz }, { x: obj.x, z: obj.z }],
      nextDirX: dx / len,
      nextDirZ: dz / len,
      distToTarget,
      active: obj.active && distToTarget >= 2.2,
      target: { x: obj.x, z: obj.z },
    };
  }

  const startNode = findNearestNodeOnSide(px, pz);
  const goalId = obj.nodeId;

  const open = new Set<string>([startNode.id]);
  const cameFrom = new Map<string, string>();
  const gScore = new Map<string, number>([[startNode.id, 0]]);
  const fScore = new Map<string, number>([
    [startNode.id, Math.hypot(obj.x - startNode.x, obj.z - startNode.z)],
  ]);

  while (open.size > 0) {
    let currId: string | null = null;
    let lowestF = Infinity;
    for (const id of open) {
      const f = fScore.get(id) ?? Infinity;
      if (f < lowestF) {
        lowestF = f;
        currId = id;
      }
    }
    if (!currId) break;
    if (currId === goalId) break;

    open.delete(currId);
    const currNode = NODE_MAP.get(currId)!;
    for (const nbrId of ADJACENCY.get(currId) ?? []) {
      const nbr = NODE_MAP.get(nbrId)!;
      const tentative = (gScore.get(currId) ?? Infinity) + Math.hypot(nbr.x - currNode.x, nbr.z - currNode.z);
      if (tentative < (gScore.get(nbrId) ?? Infinity)) {
        cameFrom.set(nbrId, currId);
        gScore.set(nbrId, tentative);
        fScore.set(nbrId, tentative + Math.hypot(obj.x - nbr.x, obj.z - nbr.z));
        open.add(nbrId);
      }
    }
  }

  // Reconstruct polyline starting at player position
  const nodePath: NavNode[] = [];
  let trace: string | undefined = goalId;
  while (trace) {
    const n = NODE_MAP.get(trace);
    if (n) nodePath.unshift(n);
    trace = cameFrom.get(trace);
  }

  // Skip leading nav node when player is already right at it or further along toward nodePath[1]
  if (
    nodePath.length >= 2 &&
    (Math.hypot(nodePath[0]!.x - px, nodePath[0]!.z - pz) < 1.4 ||
      Math.hypot(nodePath[1]!.x - px, nodePath[1]!.z - pz) <
        Math.hypot(nodePath[1]!.x - nodePath[0]!.x, nodePath[1]!.z - nodePath[0]!.z))
  ) {
    nodePath.shift();
  }

  const points: NavPoint[] = [{ x: px, z: pz }, ...nodePath.map((n) => ({ x: n.x, z: n.z }))];
  const nextPt = points[1] ?? { x: obj.x, z: obj.z };
  const dx = nextPt.x - px;
  const dz = nextPt.z - pz;
  const len = Math.max(0.001, Math.hypot(dx, dz));

  return {
    points,
    nextDirX: dx / len,
    nextDirZ: dz / len,
    distToTarget,
    active: true,
    target: { x: obj.x, z: obj.z },
  };
}
