import * as THREE from 'three';
import { ISLAND_REGIONS, WASTE_CATEGORIES, WASTE_CATEGORY_MAP } from './data';
import {
  BOAT_POS,
  BRIDGE_POSITIONS,
  HELIPAD_POS,
  RECYCLER_POSITIONS,
  VILLAGE_HUTS,
  getRegionAt,
  groundHeightAt,
  isInRiverWater,
  isOnLakeWater,
  riverCenterX,
  seededRandom,
} from './terrain';
import type { RegionId, RegionStats, WasteCategoryId } from './types';

export interface WasteItem {
  id: number;
  category: WasteCategoryId;
  instanceIdx: number;
  region: RegionId;
  x: number;
  y: number;
  z: number;
  baseScale: number;
  scale: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  vx: number;
  vy: number;
  vz: number;
  state: 0 | 1 | 2;
  swirlAngle: number;
  pullAge: number;
  isBonus: boolean;
  cellKey: number;
}

interface DisposalPiece {
  mesh: THREE.Mesh;
  active: boolean;
  settled: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  binFloorY: number;
  binCenterX: number;
  binCenterZ: number;
  life: number;
  counted: boolean;
}

const CELL_SIZE = 8;
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

function makeCellKey(x: number, z: number): number {
  const cx = Math.floor(x / CELL_SIZE) + 128;
  const cz = Math.floor(z / CELL_SIZE) + 128;
  return (cx << 10) | (cz & 0x3ff);
}

function buildCategoryGeometry(id: WasteCategoryId): THREE.BufferGeometry {
  switch (id) {
    case 'bottle': {
      const pts = [
        new THREE.Vector2(0.01, 0),
        new THREE.Vector2(0.11, 0),
        new THREE.Vector2(0.115, 0.34),
        new THREE.Vector2(0.085, 0.44),
        new THREE.Vector2(0.042, 0.5),
        new THREE.Vector2(0.046, 0.56),
        new THREE.Vector2(0.01, 0.56),
      ];
      const g = new THREE.LatheGeometry(pts, 9);
      g.center();
      return g;
    }
    case 'can':
      return new THREE.CylinderGeometry(0.105, 0.105, 0.28, 9);
    case 'box':
      return new THREE.BoxGeometry(0.48, 0.34, 0.42);
    case 'bag': {
      const g = new THREE.IcosahedronGeometry(0.24, 1);
      g.scale(1.25, 0.42, 1.05);
      return g;
    }
    case 'wrapper':
      return new THREE.BoxGeometry(0.32, 0.045, 0.22);
    case 'wood':
      return new THREE.BoxGeometry(0.78, 0.1, 0.22);
    case 'net': {
      const g = new THREE.TorusKnotGeometry(0.28, 0.075, 18, 5, 2, 3);
      g.scale(1.2, 0.45, 1.2);
      return g;
    }
    case 'tire': {
      const g = new THREE.TorusGeometry(0.34, 0.13, 8, 16);
      g.rotateX(Math.PI / 2);
      return g;
    }
    case 'container':
      return new THREE.CylinderGeometry(0.26, 0.26, 0.62, 10);
    case 'equipment':
      return new THREE.BoxGeometry(0.62, 0.38, 0.48);
    case 'pile': {
      const g = new THREE.DodecahedronGeometry(0.56, 0);
      g.scale(1.35, 0.55, 1.2);
      return g;
    }
  }
}

function buildCategoryMaterial(id: WasteCategoryId): THREE.MeshStandardMaterial {
  switch (id) {
    case 'bottle':
      return new THREE.MeshStandardMaterial({ roughness: 0.18, metalness: 0.08, transparent: true, opacity: 0.86 });
    case 'can':
      return new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.82 });
    case 'wrapper':
      return new THREE.MeshStandardMaterial({ roughness: 0.36, metalness: 0.25 });
    case 'bag':
      return new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.02 });
    case 'tire':
      return new THREE.MeshStandardMaterial({ roughness: 0.94, metalness: 0.05 });
    case 'container':
      return new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.28 });
    case 'equipment':
      return new THREE.MeshStandardMaterial({ roughness: 0.48, metalness: 0.62 });
    default:
      return new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0.04 });
  }
}

export class WasteManager {
  public readonly group = new THREE.Group();
  public readonly items: WasteItem[] = [];
  public readonly initialCount: number;

  private meshes = new Map<WasteCategoryId, THREE.InstancedMesh>();
  private meshCapacities = new Map<WasteCategoryId, number>();
  private meshCounts = new Map<WasteCategoryId, number>();
  private dirtyMeshes = new Set<WasteCategoryId>();
  private spatialGrid = new Map<number, number[]>();
  private activePullIndices: number[] = [];

  private regionTotals: Record<RegionId, number> = {
    cove: 0, driftwood: 0, lagoon: 0, jungle: 0, river: 0,
    waterfall: 0, settlement: 0, ruins: 0, volcano: 0, helipad: 0,
  };
  private regionRemaining: Record<RegionId, number> = {
    cove: 0, driftwood: 0, lagoon: 0, jungle: 0, river: 0,
    waterfall: 0, settlement: 0, ruins: 0, volcano: 0, helipad: 0,
  };
  private remainingCoreCount = 0;

  // Absorption pop spark pool
  private sparkGeo: THREE.BufferGeometry;
  private sparkMat: THREE.PointsMaterial;
  private sparkMesh: THREE.Points;
  private sparkPositions: Float32Array;
  private sparkVel: Float32Array;
  private sparkLife: Float32Array;
  private sparkCursor = 0;
  private readonly sparkCount = 180;

  // Physical Waste Disposal Projectile Pool (flies out of hands/nozzle -> bounces in sorting bin!)
  private disposalPool: DisposalPiece[] = [];
  private disposalColors = ['#38bdf8', '#ef4444', '#fbbf24', '#10b981', '#cbd5e1', '#b08253', '#f97316'];

  private disposables: Array<{ dispose: () => void }> = [];

  constructor(scene: THREE.Scene, targetCount = 4800) {
    this.initialCount = targetCount;
    const rng = seededRandom(1337);

    const bonusHeadroom = 420;
    for (const cat of WASTE_CATEGORIES) {
      const cap = Math.ceil(targetCount * cat.targetShare) + Math.ceil(bonusHeadroom * cat.targetShare) + 40;
      const geo = buildCategoryGeometry(cat.id);
      const mat = buildCategoryMaterial(cat.id);
      const inst = new THREE.InstancedMesh(geo, mat, cap);
      inst.castShadow = false;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      inst.count = 0;
      this.meshes.set(cat.id, inst);
      this.meshCapacities.set(cat.id, cap);
      this.meshCounts.set(cat.id, 0);
      this.group.add(inst);
      this.disposables.push(geo, mat);
    }

    const weighted: WasteCategoryId[] = [];
    for (const cat of WASTE_CATEGORIES) {
      const n = Math.max(1, Math.round(cat.targetShare * 100));
      for (let i = 0; i < n; i++) weighted.push(cat.id);
    }

    // Rich organic clusters across EVERY region of the expanded island!
    const clusterCenters = [
      // Main Beach dense coastal cleanup zone (immediately visible on spawn!)
      { x: 0, z: 50, r: 22 },
      { x: -24, z: 56, r: 20 },
      { x: 26, z: 54, r: 20 },
      { x: -32, z: 66, r: 16 },
      { x: 42, z: 62, r: 18 },
      // Driftwood Cove (West Beach)
      { x: -78, z: 48, r: 24 },
      { x: -102, z: 32, r: 22 },
      // Hidden Lagoon & Freshwater Lake Shore
      { x: 74, z: 44, r: 20 },
      { x: 52, z: 22, r: 16 },
      { x: 88, z: 18, r: 16 },
      // Riverbanks
      { x: riverCenterX(24) - 12, z: 24, r: 13 },
      { x: riverCenterX(2) + 12, z: 2, r: 14 },
      { x: riverCenterX(-26) - 12, z: -26, r: 14 },
      // Waterfall Basin
      { x: 6, z: -48, r: 16 },
      // Dense Jungle Trails
      { x: -26, z: 12, r: 24 },
      { x: -42, z: -22, r: 22 },
      { x: 42, z: -18, r: 20 },
      // Abandoned Village & Ruined Temple
      { x: -78, z: -24, r: 22 },
      { x: -54, z: -72, r: 16 },
      // Volcano Ridge Approach & Rescue Coastline
      { x: 58, z: -58, r: 18 },
      { x: 102, z: -14, r: 18 },
    ];

    let placed = 0;
    let attempts = 0;
    while (placed < targetCount && attempts < targetCount * 8) {
      attempts++;
      let x: number;
      let z: number;
      if (rng() < 0.78) {
        const c = clusterCenters[Math.floor(rng() * clusterCenters.length)];
        const angle = rng() * Math.PI * 2;
        const dist = Math.pow(rng(), 0.72) * c.r;
        x = c.x + Math.cos(angle) * dist;
        z = c.z + Math.sin(angle) * dist;
      } else {
        x = (rng() - 0.5) * 265;
        z = -90 + rng() * 165;
      }

      const h = groundHeightAt(x, z);
      if (h < -0.35 || h > 13.5) continue;
      if (isInRiverWater(x, z) || isOnLakeWater(x, z)) continue;
      if (RECYCLER_POSITIONS.some((rp) => Math.hypot(x - rp.x, z - rp.z) < 5.5)) continue;
      if (Math.hypot(x - BOAT_POS.x, z - BOAT_POS.z) < 4.5) continue;
      if (Math.hypot(x - HELIPAD_POS.x, z - HELIPAD_POS.z) < 9.5) continue;
      if (BRIDGE_POSITIONS.some((b) => Math.hypot(x - b.x, z - b.z) < 4.5)) continue;
      if (VILLAGE_HUTS.some((vh) => Math.hypot(x - vh.x, z - vh.z) < 4.5)) continue;

      const catId = weighted[Math.floor(rng() * weighted.length)];
      if (this.addItem(catId, x, z, h, rng, false)) placed++;
    }

    this.initialCount = this.items.length;
    this.remainingCoreCount = this.items.length;

    for (const [catId, inst] of this.meshes.entries()) {
      inst.count = this.meshCounts.get(catId) ?? 0;
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    }

    // Pop sparkle particles on absorption
    this.sparkPositions = new Float32Array(this.sparkCount * 3);
    this.sparkVel = new Float32Array(this.sparkCount * 3);
    this.sparkLife = new Float32Array(this.sparkCount);
    for (let i = 0; i < this.sparkCount; i++) this.sparkPositions[i * 3 + 1] = -999;
    this.sparkGeo = new THREE.BufferGeometry();
    this.sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPositions, 3));
    this.sparkMat = new THREE.PointsMaterial({
      color: '#7dd3fc', size: 0.28, transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.sparkMesh = new THREE.Points(this.sparkGeo, this.sparkMat);
    this.sparkMesh.frustumCulled = false;
    this.group.add(this.sparkMesh);
    this.disposables.push(this.sparkGeo, this.sparkMat);

    // Physical Waste Disposal Projectile Pool
    const projGeos = [
      new THREE.CylinderGeometry(0.11, 0.11, 0.34, 7),
      new THREE.BoxGeometry(0.32, 0.24, 0.26),
      new THREE.TorusGeometry(0.16, 0.06, 6, 10),
    ];
    projGeos.forEach((g) => this.disposables.push(g));
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: this.disposalColors[i % this.disposalColors.length],
        roughness: 0.45,
        metalness: i % 3 === 0 ? 0.45 : 0.08,
      });
      this.disposables.push(mat);
      const mesh = new THREE.Mesh(projGeos[i % projGeos.length], mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.disposalPool.push({
        mesh, active: false, settled: false,
        pos: new THREE.Vector3(), vel: new THREE.Vector3(), rotVel: new THREE.Vector3(),
        binFloorY: 0, binCenterX: 0, binCenterZ: 0, life: 0, counted: false,
      });
    }

    scene.add(this.group);
  }

  public spawnDisposalPiece(
    origin: THREE.Vector3,
    binTarget: THREE.Vector3,
    equipmentLevel: number,
  ): void {
    const piece = this.disposalPool.find((p) => !p.active);
    if (!piece) return;
    piece.active = true;
    piece.settled = false;
    piece.counted = false;
    piece.life = 1.65;
    piece.pos.copy(origin);
    const spreadX = (Math.random() - 0.5) * 1.8;
    const spreadZ = (Math.random() - 0.5) * 0.45;
    piece.binCenterX = binTarget.x + spreadX * 0.65;
    piece.binCenterZ = binTarget.z + spreadZ;
    piece.binFloorY = binTarget.y - 0.25;

    // Different throw arc feel per equipment tier!
    const flightTime = equipmentLevel <= 2 ? 0.58 : equipmentLevel <= 6 ? 0.44 : 0.36;
    const gravity = 20.0;
    piece.vel.set(
      (piece.binCenterX - origin.x) / flightTime,
      (binTarget.y + 0.55 - origin.y + 0.5 * gravity * flightTime * flightTime) / flightTime,
      (piece.binCenterZ - origin.z) / flightTime,
    );
    piece.rotVel.set(
      (Math.random() - 0.5) * 14,
      (Math.random() - 0.5) * 14,
      (Math.random() - 0.5) * 14,
    );
    piece.mesh.position.copy(piece.pos);
    piece.mesh.scale.setScalar(0.85 + Math.random() * 0.45);
    piece.mesh.visible = true;
  }

  public updateDisposalPieces(dt: number, onPieceLanded: () => void): boolean {
    let anyActive = false;
    for (const p of this.disposalPool) {
      if (!p.active) continue;
      anyActive = true;
      p.life -= dt;
      if (!p.settled) {
        p.vel.y -= 20.0 * dt;
        p.pos.addScaledVector(p.vel, dt);
        p.mesh.rotation.x += p.rotVel.x * dt;
        p.mesh.rotation.y += p.rotVel.y * dt;
        p.mesh.rotation.z += p.rotVel.z * dt;

        // Bounce inside the open sorting bin floor!
        if (p.pos.y <= p.binFloorY) {
          p.pos.y = p.binFloorY;
          p.vel.y = Math.abs(p.vel.y) * 0.34;
          p.vel.x *= 0.45;
          p.vel.z *= 0.45;
          p.rotVel.multiplyScalar(0.45);
          if (!p.counted) {
            p.counted = true;
            this.emitSparks(p.pos.x, p.pos.y + 0.35, p.pos.z, 4);
            onPieceLanded();
          }
          if (Math.abs(p.vel.y) < 0.85) p.settled = true;
        }
      }
      if (p.life < 0.35) {
        p.mesh.scale.setScalar(Math.max(0.01, (p.life / 0.35) * 0.9));
      }
      p.mesh.position.copy(p.pos);
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        if (!p.counted) {
          p.counted = true;
          onPieceLanded();
        }
      }
    }
    return anyActive;
  }

  private addItem(
    catId: WasteCategoryId,
    x: number,
    z: number,
    groundY: number,
    rng: () => number,
    isBonus: boolean,
  ): boolean {
    const inst = this.meshes.get(catId);
    const cap = this.meshCapacities.get(catId) ?? 0;
    const count = this.meshCounts.get(catId) ?? 0;
    if (!inst || count >= cap) return false;

    const cat = WASTE_CATEGORY_MAP[catId];
    const baseScale = catId === 'pile' ? 1.0 + rng() * 0.5 : 0.88 + rng() * 0.58;
    const yOffset =
      catId === 'container' ? 0.28 * baseScale :
      catId === 'box' || catId === 'equipment' ? 0.16 * baseScale :
      catId === 'pile' ? 0.2 * baseScale :
      catId === 'tire' ? 0.12 * baseScale : 0.08 * baseScale;
    const y = Math.max(groundY, -0.04) + yOffset;

    const rotX = catId === 'bottle' ? Math.PI * 0.5 + (rng() - 0.5) * 0.45 : (rng() - 0.5) * 0.38;
    const rotY = rng() * Math.PI * 2;
    const rotZ = (rng() - 0.5) * 0.38;

    const region = getRegionAt(x, z);
    const cellKey = makeCellKey(x, z);
    const itemId = this.items.length;

    const item: WasteItem = {
      id: itemId, category: catId, instanceIdx: count, region,
      x, y, z, baseScale, scale: baseScale,
      rotX, rotY, rotZ, vx: 0, vy: 0, vz: 0,
      state: 0, swirlAngle: rng() * Math.PI * 2, pullAge: 0, isBonus, cellKey,
    };

    this.items.push(item);
    this.meshCounts.set(catId, count + 1);
    inst.count = count + 1;

    if (!isBonus) {
      this.regionTotals[region]++;
      this.regionRemaining[region]++;
    }

    let bucket = this.spatialGrid.get(cellKey);
    if (!bucket) {
      bucket = [];
      this.spatialGrid.set(cellKey, bucket);
    }
    bucket.push(itemId);

    this.writeItemMatrix(item);

    const colorHex = cat.colors[Math.floor(rng() * cat.colors.length)];
    _color.set(colorHex);
    _color.offsetHSL((rng() - 0.5) * 0.03, (rng() - 0.5) * 0.06, (rng() - 0.5) * 0.08);
    inst.setColorAt(count, _color);
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;

    return true;
  }

  private writeItemMatrix(item: WasteItem): void {
    const inst = this.meshes.get(item.category);
    if (!inst) return;
    if (item.state === 2) {
      _pos.set(0, -100, 0);
      _scale.setScalar(0.0001);
      _quat.identity();
    } else {
      _pos.set(item.x, item.y, item.z);
      _euler.set(item.rotX, item.rotY, item.rotZ);
      _quat.setFromEuler(_euler);
      _scale.setScalar(item.scale);
    }
    _mat4.compose(_pos, _quat, _scale);
    inst.setMatrixAt(item.instanceIdx, _mat4);
    this.dirtyMeshes.add(item.category);
  }

  public spawnBonusLitter(count: number, centerX: number, centerZ: number, spread: number): number {
    const rng = () => Math.random();
    const cats: WasteCategoryId[] = ['bottle', 'can', 'wrapper', 'bag', 'wood', 'net', 'tire', 'container'];
    let added = 0;
    for (let i = 0; i < count * 3 && added < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() * spread;
      const x = centerX + Math.cos(a) * d;
      const z = centerZ + Math.sin(a) * d;
      const h = groundHeightAt(x, z);
      if (h < -0.25 || h > 9.0) continue;
      if (RECYCLER_POSITIONS.some((rp) => Math.hypot(x - rp.x, z - rp.z) < 5.5)) continue;
      const cat = cats[Math.floor(Math.random() * cats.length)];
      if (this.addItem(cat, x, z, h, rng, true)) added++;
    }
    this.flushDirty();
    return added;
  }

  public applyCleanedIndices(indices: number[]): void {
    for (const id of indices) {
      const item = this.items[id];
      if (!item || item.state === 2) continue;
      item.state = 2;
      if (!item.isBonus) {
        this.remainingCoreCount = Math.max(0, this.remainingCoreCount - 1);
        this.regionRemaining[item.region] = Math.max(0, this.regionRemaining[item.region] - 1);
      }
      this.writeItemMatrix(item);
    }
    this.flushDirty();
  }

  public getCleanedCoreIndices(): number[] {
    const out: number[] = [];
    for (const item of this.items) {
      if (item.state === 2 && !item.isBonus) out.push(item.id);
    }
    return out;
  }

  public resetAll(): void {
    const rng = seededRandom(4242);
    this.activePullIndices.length = 0;
    this.remainingCoreCount = 0;
    for (const r of ISLAND_REGIONS) this.regionRemaining[r.id] = 0;
    for (const item of this.items) {
      if (item.isBonus) {
        item.state = 2;
        this.writeItemMatrix(item);
        continue;
      }
      item.state = 0;
      item.scale = item.baseScale;
      item.pullAge = 0;
      const h = groundHeightAt(item.x, item.z);
      item.y = Math.max(h, -0.04) + (item.category === 'container' ? 0.28 : 0.1) * item.baseScale;
      item.vx = item.vy = item.vz = 0;
      item.rotX = item.category === 'bottle' ? Math.PI * 0.5 + (rng() - 0.5) * 0.45 : (rng() - 0.5) * 0.38;
      this.remainingCoreCount++;
      this.regionRemaining[item.region]++;
      this.writeItemMatrix(item);
    }
    this.flushDirty();
  }

  private emitSparks(x: number, y: number, z: number, count = 6): void {
    for (let i = 0; i < count; i++) {
      const idx = this.sparkCursor % this.sparkCount;
      this.sparkCursor++;
      this.sparkPositions[idx * 3] = x;
      this.sparkPositions[idx * 3 + 1] = y;
      this.sparkPositions[idx * 3 + 2] = z;
      const a = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 2.4;
      this.sparkVel[idx * 3] = Math.cos(a) * spd;
      this.sparkVel[idx * 3 + 1] = 0.8 + Math.random() * 1.8;
      this.sparkVel[idx * 3 + 2] = Math.sin(a) * spd;
      this.sparkLife[idx] = 0.32 + Math.random() * 0.18;
    }
  }

  public updateSuction(
    dt: number,
    active: boolean,
    canCollect: boolean,
    playerPos: THREE.Vector3,
    lookDir: THREE.Vector3,
    nozzleWorldPos: THREE.Vector3,
    suctionRadius: number,
    coneCos: number,
    suctionStrength: number,
    collectSpeed: number,
    droneWorldPos: THREE.Vector3 | null,
    onCollect: (category: WasteCategoryId, worldX: number, worldY: number, worldZ: number) => void,
  ): number {
    let pullingCount = 0;

    if (active && canCollect) {
      const minCellX = Math.floor((playerPos.x - suctionRadius) / CELL_SIZE) + 128;
      const maxCellX = Math.floor((playerPos.x + suctionRadius) / CELL_SIZE) + 128;
      const minCellZ = Math.floor((playerPos.z - suctionRadius) / CELL_SIZE) + 128;
      const maxCellZ = Math.floor((playerPos.z + suctionRadius) / CELL_SIZE) + 128;
      const radSq = suctionRadius * suctionRadius;

      for (let cx = minCellX; cx <= maxCellX; cx++) {
        for (let cz = minCellZ; cz <= maxCellZ; cz++) {
          const bucket = this.spatialGrid.get((cx << 10) | (cz & 0x3ff));
          if (!bucket) continue;
          for (let b = 0; b < bucket.length; b++) {
            const item = this.items[bucket[b]];
            if (item.state !== 0) continue;

            const dx = item.x - playerPos.x;
            const dy = item.y - (playerPos.y - 0.5);
            const dz = item.z - playerPos.z;
            const distSq = dx * dx + dz * dz + dy * dy * 0.4;
            if (distSq > radSq) continue;

            const dist = Math.sqrt(distSq) || 0.001;
            const dot = (dx * lookDir.x + dy * lookDir.y + dz * lookDir.z) / dist;
            if (dist > 3.0 && dot < coneCos) continue;

            item.state = 1;
            item.pullAge = 0;
            this.activePullIndices.push(item.id);
          }
        }
      }
    }

    if (droneWorldPos && canCollect) {
      const dr = 9.0;
      const minCellX = Math.floor((droneWorldPos.x - dr) / CELL_SIZE) + 128;
      const maxCellX = Math.floor((droneWorldPos.x + dr) / CELL_SIZE) + 128;
      const minCellZ = Math.floor((droneWorldPos.z - dr) / CELL_SIZE) + 128;
      const maxCellZ = Math.floor((droneWorldPos.z + dr) / CELL_SIZE) + 128;
      let added = 0;
      for (let cx = minCellX; cx <= maxCellX && added < 3; cx++) {
        for (let cz = minCellZ; cz <= maxCellZ && added < 3; cz++) {
          const bucket = this.spatialGrid.get((cx << 10) | (cz & 0x3ff));
          if (!bucket) continue;
          for (let b = 0; b < bucket.length && added < 3; b++) {
            const item = this.items[bucket[b]];
            if (item.state !== 0) continue;
            if (Math.hypot(item.x - droneWorldPos.x, item.z - droneWorldPos.z) < dr) {
              item.state = 1;
              item.pullAge = 0;
              this.activePullIndices.push(item.id);
              added++;
            }
          }
        }
      }
    }

    for (let i = this.activePullIndices.length - 1; i >= 0; i--) {
      const id = this.activePullIndices[i];
      const item = this.items[id];
      if (!item || item.state !== 1) {
        this.activePullIndices.splice(i, 1);
        continue;
      }

      if (!active && !droneWorldPos) {
        item.vy -= 18 * dt;
        item.x += item.vx * dt;
        item.y += item.vy * dt;
        item.z += item.vz * dt;
        const gY = Math.max(groundHeightAt(item.x, item.z), -0.04) + 0.08 * item.baseScale;
        if (item.y <= gY) {
          item.y = gY;
          item.vx = item.vy = item.vz = 0;
          item.scale = item.baseScale;
          item.state = 0;
          const newKey = makeCellKey(item.x, item.z);
          if (newKey !== item.cellKey) {
            const oldB = this.spatialGrid.get(item.cellKey);
            if (oldB) {
              const idx = oldB.indexOf(item.id);
              if (idx >= 0) oldB.splice(idx, 1);
            }
            item.cellKey = newKey;
            let nb = this.spatialGrid.get(newKey);
            if (!nb) {
              nb = [];
              this.spatialGrid.set(newKey, nb);
            }
            nb.push(item.id);
          }
          this.activePullIndices.splice(i, 1);
        }
        this.writeItemMatrix(item);
        continue;
      }

      pullingCount++;
      item.pullAge += dt;
      const cat = WASTE_CATEGORY_MAP[item.category];
      const toX = nozzleWorldPos.x - item.x;
      const toY = nozzleWorldPos.y - item.y;
      const toZ = nozzleWorldPos.z - item.z;
      const dist = Math.hypot(toX, toY, toZ) || 0.001;

      if (dist < 0.72) {
        if (canCollect) {
          item.state = 2;
          if (!item.isBonus) {
            this.remainingCoreCount = Math.max(0, this.remainingCoreCount - 1);
            this.regionRemaining[item.region] = Math.max(0, this.regionRemaining[item.region] - 1);
          }
          this.writeItemMatrix(item);
          this.emitSparks(nozzleWorldPos.x, nozzleWorldPos.y, nozzleWorldPos.z, 5);
          onCollect(item.category, nozzleWorldPos.x, nozzleWorldPos.y, nozzleWorldPos.z);
          this.activePullIndices.splice(i, 1);
          continue;
        }
      }

      const speedFactor = (suctionStrength * collectSpeed) / Math.max(0.5, cat.pullResistance);
      const accel = (speedFactor * (0.9 + item.pullAge * 3.2)) / Math.max(0.75, dist * 0.42);
      const nx = toX / dist;
      const ny = toY / dist;
      const nz = toZ / dist;

      item.swirlAngle += dt * 11.5;
      const swirlAmt = Math.min(2.6, dist * 0.52) * Math.max(0, 1 - item.pullAge * 0.7);
      const moveSpeed = Math.min(34, accel);
      item.vx = THREE.MathUtils.lerp(item.vx, nx * moveSpeed - nz * Math.cos(item.swirlAngle) * swirlAmt, Math.min(1, dt * 8));
      item.vy = THREE.MathUtils.lerp(item.vy, ny * moveSpeed + Math.sin(item.swirlAngle) * swirlAmt * 0.45 + (dist > 1.8 ? 1.8 : 0), Math.min(1, dt * 8));
      item.vz = THREE.MathUtils.lerp(item.vz, nz * moveSpeed + nx * Math.cos(item.swirlAngle) * swirlAmt, Math.min(1, dt * 8));

      item.x += item.vx * dt;
      item.y += item.vy * dt;
      item.z += item.vz * dt;
      item.rotX += dt * 9.5;
      item.rotY += dt * 12.2;
      item.rotZ += dt * 7.4;
      item.scale = item.baseScale * THREE.MathUtils.clamp((dist - 0.5) / 2.2, 0.14, 1);
      this.writeItemMatrix(item);
    }

    this.flushDirty();

    let sparksAlive = false;
    for (let i = 0; i < this.sparkCount; i++) {
      if (this.sparkLife[i] <= 0) continue;
      sparksAlive = true;
      this.sparkLife[i] -= dt;
      if (this.sparkLife[i] <= 0) {
        this.sparkPositions[i * 3 + 1] = -999;
        continue;
      }
      this.sparkPositions[i * 3] += this.sparkVel[i * 3] * dt;
      this.sparkPositions[i * 3 + 1] += this.sparkVel[i * 3 + 1] * dt;
      this.sparkPositions[i * 3 + 2] += this.sparkVel[i * 3 + 2] * dt;
    }
    if (sparksAlive) this.sparkGeo.attributes.position.needsUpdate = true;

    return pullingCount;
  }

  private flushDirty(): void {
    for (const catId of this.dirtyMeshes) {
      const inst = this.meshes.get(catId);
      if (inst) inst.instanceMatrix.needsUpdate = true;
    }
    this.dirtyMeshes.clear();
  }

  public getRemainingCoreCount(): number {
    return this.remainingCoreCount;
  }

  public getCleanlinessPct(): number {
    if (this.initialCount === 0) return 100;
    return THREE.MathUtils.clamp(((this.initialCount - this.remainingCoreCount) / this.initialCount) * 100, 0, 100);
  }

  public getRegionStats(): RegionStats[] {
    return ISLAND_REGIONS.map((r) => {
      const total = this.regionTotals[r.id];
      const remaining = this.regionRemaining[r.id];
      const pct = total === 0 ? 100 : THREE.MathUtils.clamp(((total - remaining) / total) * 100, 0, 100);
      return { id: r.id, name: r.name, total, remaining, cleanPct: pct, unlocked: true };
    });
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
