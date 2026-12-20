import { ISLAND_REGIONS } from './data';
import type { RegionId, SurfaceType } from './types';

export interface CircleCollider {
  x: number;
  z: number;
  radius: number;
}

export interface BridgeDef {
  x: number;
  z: number;
  width: number; // along river normal (X)
  length: number; // deck span along X
  deckHalfZ: number;
  rotY: number;
  baseY: number;
  archH: number;
}

export const WATER_LEVEL = 0.0;
export const TERRAIN_SIZE = 440;
export const ISLAND_WORLD_RADIUS = 190;
export const FOG_GRID_SIZE = 32;
export const FOG_WORLD_HALF = 175;

// Primary Main Beach landmarks (player spawns facing inland toward jungle, river & volcano)
export const PLAYER_START = { x: 0, z: 58.0, yaw: 0.08 };
export const RECYCLER_POS = { x: -12.5, z: 45.5 };
export const RECYCLER_OUTPOST_POS = { x: -73.0, z: -34.0 };
export const RECYCLER_POSITIONS = [RECYCLER_POS, RECYCLER_OUTPOST_POS];
export const RECYCLER_INTERACT_RADIUS = 6.2;

// Believable Campsite Shelters (main beach + village outpost)
export const SHELTER_POS = { x: 13.5, z: 42.5 };
export const SHELTER_OUTPOST_POS = { x: -70.0, z: -15.5 };
export const SHELTER_POSITIONS = [
  { ...SHELTER_POS, label: 'Main Beach Camp', safeRadius: 7.5 },
  { ...SHELTER_OUTPOST_POS, label: 'Village Outpost Camp', safeRadius: 7.0 },
];
export const SHELTER_INTERACT_RADIUS = 6.5;

// Rescue Coastline Helipad (elevated bluff on east coast for Day 50 helicopter)
export const HELIPAD_POS = { x: 116.0, z: -16.0 };
export const HELIPAD_INTERACT_RADIUS = 9.0;

// Iconic Open-World Landmarks
export const WATERFALL_POS = { x: 6.0, z: -66.0, topY: 18.5, poolY: 2.2 };
export const LAKE_POS = { x: 68.0, z: 26.0, rx: 19.0, rz: 14.0, waterY: 1.45 };
export const CAVE_POS = { x: -25.0, z: -64.0, rotY: 0.25 };
export const RUINS_POS = { x: -54.0, z: -80.0 };
export const VOLCANO_POS = { x: 66.0, z: -96.0 };
export const BOAT_POS = { x: -32.0, z: 68.0, rotY: 0.62 };
export const PIER_POS = { x: 46.0, z: 74.0, rotY: -0.18 };

export const VILLAGE_HUTS = [
  { x: -84.0, z: -24.0, rotY: 0.42 },
  { x: -94.0, z: -34.0, rotY: 1.15 },
  { x: -78.0, z: -42.0, rotY: -0.35 },
  { x: -92.0, z: -12.0, rotY: 0.85 },
];

export const DESTRUCTIBLE_PROPS = [
  { x: 46, z: -32, kind: 'crate_stack' as const },
  { x: 64, z: -18, kind: 'dead_tree' as const },
  { x: 26, z: -34, kind: 'barricade' as const },
  { x: -16, z: -42, kind: 'crate_stack' as const },
  { x: 86, z: -40, kind: 'dead_tree' as const },
  { x: -46, z: 18, kind: 'barricade' as const },
];

// Elevated Safe High-Ground zones highlighted during Tsunami warnings
export const SAFE_HIGH_GROUNDS = [
  { x: -20, z: -8, label: 'Central Jungle Ridge' },
  { x: 116, z: -16, label: 'Rescue Bluff' },
  { x: -82, z: -26, label: 'Abandoned Village' },
  { x: -54, z: -80, label: 'Ruined Temple' },
];

/**
 * Center X coordinate of the wide winding river for a given Z (-64 waterfall basin -> +82 bay).
 */
export function riverCenterX(z: number): number {
  const t = (z + 64) / 146; // 0 at waterfall, 1 at bay mouth
  return (
    6.0 +
    Math.sin(t * Math.PI * 1.45) * 20.0 +
    Math.sin(t * Math.PI * 3.1) * 5.5 +
    t * 10.0
  );
}

/**
 * River surface elevation gradually descending from waterfall pool to sea level.
 */
export function riverWaterY(z: number): number {
  if (z <= -58) return WATERFALL_POS.poolY;
  if (z >= 56) return WATER_LEVEL;
  const t = Math.max(0, Math.min(1, (z + 58) / 114));
  return WATERFALL_POS.poolY * (1 - t * t * (3 - 2 * t));
}

export function riverHalfWidth(z: number): number {
  const base = z < -48 ? 11.5 : z > 46 ? 12.5 : 8.2;
  return base + Math.sin(z * 0.08) * 1.6;
}

export function getRiverPoints(count = 36): Array<{ x: number; z: number; y: number; width: number }> {
  const pts: Array<{ x: number; z: number; y: number; width: number }> = [];
  for (let i = 0; i < count; i++) {
    const z = -62 + (i / (count - 1)) * 138;
    pts.push({
      x: riverCenterX(z),
      z,
      y: riverWaterY(z),
      width: riverHalfWidth(z) * 2,
    });
  }
  return pts;
}

// 3 arched wooden footbridges crossing the winding river smoothly
export const BRIDGE_POSITIONS: BridgeDef[] = [
  { x: riverCenterX(30), z: 30, width: 16.5, length: 19.0, deckHalfZ: 2.8, rotY: 0.14, baseY: riverWaterY(30) + 0.55, archH: 2.1 },
  { x: riverCenterX(-8), z: -8, width: 16.0, length: 18.5, deckHalfZ: 2.6, rotY: -0.18, baseY: riverWaterY(-8) + 0.65, archH: 2.2 },
  { x: riverCenterX(-44), z: -44, width: 15.5, length: 18.0, deckHalfZ: 2.6, rotY: 0.1, baseY: riverWaterY(-44) + 0.7, archH: 2.0 },
];

export const STATIC_COLLIDERS: CircleCollider[] = [
  { x: RECYCLER_POS.x, z: RECYCLER_POS.z, radius: 2.5 },
  { x: RECYCLER_OUTPOST_POS.x, z: RECYCLER_OUTPOST_POS.z, radius: 2.5 },
  { x: SHELTER_POS.x, z: SHELTER_POS.z, radius: 2.1 },
  { x: SHELTER_OUTPOST_POS.x, z: SHELTER_OUTPOST_POS.z, radius: 2.1 },
  { x: BOAT_POS.x, z: BOAT_POS.z, radius: 3.1 },
  { x: BOAT_POS.x - 2.9, z: BOAT_POS.z - 2.1, radius: 2.4 },
  { x: BOAT_POS.x + 2.9, z: BOAT_POS.z + 2.1, radius: 2.4 },
  ...VILLAGE_HUTS.map((h) => ({ x: h.x, z: h.z, radius: 3.8 })),
];

function hash2D(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function smoothNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x: number, z: number): number {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    v += amp * smoothNoise(x * freq, z * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Huge connected tropical open-world island heightmap (~340m across):
 * Long beaches & dunes, hidden coves, wide winding river + waterfall basin & cliff,
 * freshwater lagoon lake, dense jungle plateau, village terrace, ancient ruins overlook,
 * volcano caldera, and elevated Rescue Coastline bluff.
 */
export function groundHeightAt(x: number, z: number): number {
  // Sweeping south crescent coastline + west/east coves
  const bayCurve = Math.exp(-(x * x) / (92 * 92)) * 22.0;
  const westCove = Math.exp(-((x + 88) ** 2) / (34 * 34)) * 12.0;
  const eastCove = Math.exp(-((x - 78) ** 2) / (36 * 36)) * 10.0;
  const shoreZ =
    82.0 -
    bayCurve +
    westCove -
    eastCove +
    Math.sin(x * 0.032) * 8.0 +
    Math.cos(x * 0.017) * 5.2;

  // Radial island landmass silhouette
  const nx = x / 168;
  const nz = (z + 8) / 146;
  const radial = Math.sqrt(nx * nx + nz * nz);
  const edgeNoise = (fbm(x * 0.014 + 3.1, z * 0.014 + 7.4) - 0.5) * 0.24;
  const islandMask = 1 - smoothstep(0.68, 1.04, radial + edgeNoise);

  const distInland = shoreZ - z;
  const beachSlope = smoothstep(-16, 48, distInland) * 5.6;
  const dunes =
    (fbm(x * 0.025 + 11.2, z * 0.025 - 4.7) - 0.44) * 3.8 * smoothstep(-4, 28, distInland);

  // Rolling jungle interior & headlands
  const leftHeadland = Math.exp(-((x + 126) ** 2 / 1450 + (z - 28) ** 2 / 1800)) * 17.5;
  const rightHeadland = Math.exp(-((x - 128) ** 2 / 1380 + (z - 24) ** 2 / 1700)) * 14.5;
  const jungleUndulation =
    (fbm(x * 0.022 - 4.2, z * 0.022 + 2.1) - 0.4) *
    8.5 *
    smoothstep(24, -40, z) *
    islandMask;

  // Northern cliff ridge behind the Waterfall Basin
  const ridgeDist = Math.max(0, -56 - z);
  const backRidge =
    smoothstep(0, 42, ridgeDist) *
    (16.0 + fbm(x * 0.02 + 1.8, z * 0.02 - 2.3) * 18.0) *
    smoothstep(1.06, 0.72, radial + edgeNoise * 0.4);

  // Dramatic Volcano Peak + caldera dip in northeast
  const vdx = x - VOLCANO_POS.x;
  const vdz = z - VOLCANO_POS.z;
  const vDist = Math.hypot(vdx, vdz);
  const volcano = Math.exp(-(vdx * vdx) / 1400 - (vdz * vdz) / 1150) * 38.0;
  const craterDip = vDist < 12.5 ? (1 - vDist / 12.5) * 9.5 : 0;

  let h =
    -6.4 +
    islandMask * (6.6 + beachSlope + dunes) +
    leftHeadland +
    rightHeadland +
    jungleUndulation +
    backRidge +
    (volcano - craterDip) * smoothstep(1.22, 0.85, radial);

  // Deep ocean drop-off beyond southern shore
  if (z > shoreZ + 10) {
    const seaDrop = smoothstep(shoreZ + 10, shoreZ + 62, z);
    h = h * (1 - seaDrop * 0.58) - seaDrop * 5.2;
  }

  // Carve wide winding river channel from waterfall basin to ocean bay
  if (z > -72 && z < 88) {
    const rcx = riverCenterX(z);
    const rw = riverHalfWidth(z);
    const distR = Math.abs(x - rcx);
    if (distR < rw + 14) {
      const bankBlend = 1 - smoothstep(rw * 0.65, rw + 13.5, distR);
      const bedY = riverWaterY(z) - 1.65;
      h = h * (1 - bankBlend) + bedY * bankBlend;
    }
  }

  // Carve Waterfall Basin pool right below the cliff face
  const wfDist = Math.hypot(x - WATERFALL_POS.x, z - (WATERFALL_POS.z + 8));
  if (wfDist < 22) {
    const poolBlend = 1 - smoothstep(9, 21, wfDist);
    h = h * (1 - poolBlend) + (WATERFALL_POS.poolY - 1.8) * poolBlend;
  }

  // Enforce dramatic cliff shelf behind waterfall top
  if (z < -62 && z > -108 && Math.abs(x - WATERFALL_POS.x) < 28) {
    const cx = 1 - smoothstep(14, 28, Math.abs(x - WATERFALL_POS.x));
    const cz = smoothstep(-62, -74, z);
    h = Math.max(h, 4.0 + cx * cz * 15.8);
  }

  // Carve Freshwater Hidden Lagoon / Lake on the east flank
  const ldx = (x - LAKE_POS.x) / LAKE_POS.rx;
  const ldz = (z - LAKE_POS.z) / LAKE_POS.rz;
  const lDist = Math.hypot(ldx, ldz);
  if (lDist < 1.55) {
    const lBlend = 1 - smoothstep(0.55, 1.5, lDist);
    h = h * (1 - lBlend) + (LAKE_POS.waterY - 1.75) * lBlend;
  }

  // Flatten key settlements & landmarks seamlessly
  const flatten = (tx: number, tz: number, inner: number, outer: number, targetY: number, weight = 0.9) => {
    const d = Math.hypot(x - tx, z - tz);
    if (d < outer) {
      const f = (1 - smoothstep(inner, outer, d)) * weight;
      h = h * (1 - f) + targetY * f;
    }
  };

  flatten(RECYCLER_POS.x, RECYCLER_POS.z, 5.5, 13.5, 2.35, 0.92);
  flatten(SHELTER_POS.x, SHELTER_POS.z, 5.5, 13.0, 2.85, 0.9);
  flatten(PLAYER_START.x, PLAYER_START.z, 4.0, 12.0, 1.85, 0.85);
  flatten(-82, -26, 16.0, 29.0, 6.2, 0.82); // Abandoned village terrace
  flatten(RUINS_POS.x, RUINS_POS.z, 10.0, 21.0, 10.4, 0.88); // Ruined Temple overlook
  flatten(HELIPAD_POS.x, HELIPAD_POS.z, 9.5, 22.0, 7.6, 0.94); // Rescue Bluff Helipad

  // Smooth climbing path ramp connecting eastern beach/river to Rescue Bluff
  const rampDist = Math.abs(z - (-10 + (x - 62) * -0.1));
  if (x > 52 && x < 114 && rampDist < 12) {
    const rt = (x - 52) / 62;
    const rampY = 3.2 + rt * 4.4;
    const rf = (1 - smoothstep(4, 12, rampDist)) * 0.72;
    h = h * (1 - rf) + rampY * rf;
  }

  return h;
}

/**
 * Returns deck height if the player is standing on one of the 3 river footbridges.
 */
export function getBridgeHeightAt(x: number, z: number): number | null {
  for (const b of BRIDGE_POSITIONS) {
    const dx = x - b.x;
    const dz = z - b.z;
    const cos = Math.cos(-b.rotY);
    const sin = Math.sin(-b.rotY);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (Math.abs(lx) <= b.length * 0.52 && Math.abs(lz) <= b.deckHalfZ) {
      const t = lx / (b.length * 0.5);
      return b.baseY + Math.max(0, 1 - t * t) * b.archH;
    }
  }
  return null;
}

/**
 * Effective walkable floor height (terrain OR bridge deck).
 */
export function walkableHeightAt(x: number, z: number): number {
  const th = groundHeightAt(x, z);
  const bh = getBridgeHeightAt(x, z);
  if (bh !== null) return Math.max(th, bh);
  return th;
}

export function isOnLakeWater(x: number, z: number): boolean {
  const ldx = (x - LAKE_POS.x) / LAKE_POS.rx;
  const ldz = (z - LAKE_POS.z) / LAKE_POS.rz;
  return ldx * ldx + ldz * ldz < 0.88;
}

export function isInRiverWater(x: number, z: number): boolean {
  if (z < -68 || z > 72) return false;
  return Math.abs(x - riverCenterX(z)) < riverHalfWidth(z) * 0.85;
}

export function surfaceTypeAt(x: number, z: number): SurfaceType {
  if (getBridgeHeightAt(x, z) !== null) return 'wood';
  const h = groundHeightAt(x, z);
  if (h < WATER_LEVEL + 0.12 || isInRiverWater(x, z) || isOnLakeWater(x, z)) return 'water';
  if (Math.hypot(x - HELIPAD_POS.x, z - HELIPAD_POS.z) < 10) return 'stone';
  if (Math.hypot(x - RUINS_POS.x, z - RUINS_POS.z) < 12) return 'stone';
  if (h > 11.2) return 'stone';
  if (h < 3.4) return 'sand';
  return 'grass';
}

export function groundNormalAt(x: number, z: number): { x: number; y: number; z: number } {
  const e = 1.0;
  const hL = groundHeightAt(x - e, z);
  const hR = groundHeightAt(x + e, z);
  const hD = groundHeightAt(x, z - e);
  const hU = groundHeightAt(x, z + e);
  const nx = hL - hR;
  const ny = 2 * e;
  const nz = hD - hU;
  const len = Math.hypot(nx, ny, nz) || 1;
  return { x: nx / len, y: ny / len, z: nz / len };
}

export function isWalkableForPlayer(x: number, z: number): boolean {
  if (Math.hypot(x, z) > 168) return false;
  // Bridges allow effortless crossing over the river
  if (getBridgeHeightAt(x, z) !== null) return true;
  const h = groundHeightAt(x, z);
  if (h < -0.65) return false;
  if (h > 20.5) return false;
  return true;
}

export function getRegionAt(x: number, z: number): RegionId {
  let bestId: RegionId = ISLAND_REGIONS[0].id;
  let bestDist = Infinity;
  for (const r of ISLAND_REGIONS) {
    const d = Math.hypot(x - r.centerX, z - r.centerZ);
    if (d < bestDist) {
      bestDist = d;
      bestId = r.id;
    }
  }
  return bestId;
}

export function getRegionName(id: RegionId): string {
  return ISLAND_REGIONS.find((r) => r.id === id)?.name ?? 'Main Beach';
}

export function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
