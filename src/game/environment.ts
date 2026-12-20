import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BOAT_POS,
  BRIDGE_POSITIONS,
  CAVE_POS,
  DESTRUCTIBLE_PROPS,
  HELIPAD_POS,
  LAKE_POS,
  PIER_POS,
  PLAYER_START,
  RECYCLER_POS,
  RECYCLER_POSITIONS,
  RUINS_POS,
  SAFE_HIGH_GROUNDS,
  SHELTER_POS,
  SHELTER_POSITIONS,
  STATIC_COLLIDERS,
  TERRAIN_SIZE,
  VILLAGE_HUTS,
  VOLCANO_POS,
  WATERFALL_POS,
  WATER_LEVEL,
  getRiverPoints,
  groundHeightAt,
  isInRiverWater,
  isOnLakeWater,
  seededRandom,
} from './terrain';
import {
  createCliffRockTexture,
  createContactShadowTexture,
  createFabricTarpTexture,
  createHelipadTexture,
  createLeafClusterTexture,
  createPalmBarkTexture,
  createPalmFrondTexture,
  createRecyclerSignTexture,
  createSandTexture,
  createStoneRuinTexture,
  createThatchTexture,
  createWaterFlowTexture,
  createWoodTexture,
} from './textures';

export interface RecyclerRig {
  group: THREE.Group;
  x: number;
  z: number;
  beacon: THREE.Mesh;
  ring: THREE.Mesh;
  lids: THREE.Group[]; // hinged sorting bin lids!
  binCenterWorld: THREE.Vector3;
}

export interface DestructiblePropRig {
  group: THREE.Group;
  x: number;
  z: number;
  toppled: boolean;
  toppleProgress: number;
  toppleDirX: number;
  toppleDirZ: number;
}

export interface EnvironmentRig {
  group: THREE.Group;
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  skyMat: THREE.ShaderMaterial;
  ocean: THREE.Mesh;
  oceanGeo: THREE.PlaneGeometry;
  oceanBaseY: Float32Array;
  oceanMat: THREE.MeshStandardMaterial;
  recyclers: RecyclerRig[];
  shelterLights: THREE.PointLight[];
  shelterFlames: THREE.Mesh[];
  helipadLights: THREE.Mesh[];
  safeBeacons: THREE.Mesh[];
  volcanoSmoke: THREE.Points;
  waterfallMist: THREE.Points;
  stars: THREE.Points;
  moonMesh: THREE.Mesh;
  palmCrowns: THREE.Group[];
  destructibles: DestructiblePropRig[];
  fishList: Array<{ mesh: THREE.Group; centerX: number; centerZ: number; y: number; radius: number; speed: number; phase: number }>;
  birds: Array<{
    group: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    orbitRadius: number;
    orbitSpeed: number;
    height: number;
    phase: number;
    cx: number;
    cz: number;
  }>;
  clouds: THREE.Group[];
  disposables: Array<{ dispose: () => void }>;
  setRecyclerLidOpen: (stationIdx: number, openFactor: number) => void;
  topplePropNear: (x: number, z: number, radius: number) => boolean;
  resetDestructibles: () => void;
  update: (
    elapsed: number,
    dt: number,
    cleanlinessPct: number,
    stormFactor: number,
    timeOfDay: number,
    oceanZOffset: number,
    showSafeBeacons: boolean,
    rescueActive: boolean,
    fearLevel: number,
  ) => void;
}

function buildPalmTree(
  barkMat: THREE.MeshStandardMaterial,
  frondMat: THREE.MeshStandardMaterial,
  coconutMat: THREE.MeshStandardMaterial,
  rng: () => number,
): { tree: THREE.Group; crown: THREE.Group } {
  const tree = new THREE.Group();
  const segments = 6;
  const height = 7.4 + rng() * 3.8;
  const leanX = (rng() - 0.5) * 2.8;
  const leanZ = (rng() - 0.5) * 2.8;
  let topX = 0;
  let topY = 0;
  let topZ = 0;

  for (let i = 0; i < segments; i++) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const segH = height / segments + 0.16;
    const rBot = THREE.MathUtils.lerp(0.42, 0.17, t0);
    const rTop = THREE.MathUtils.lerp(0.42, 0.17, t1);
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, segH, 7), barkMat);
    const px = leanX * Math.pow((t0 + t1) * 0.5, 1.45);
    const py = ((t0 + t1) * 0.5) * height;
    const pz = leanZ * Math.pow((t0 + t1) * 0.5, 1.45);
    seg.position.set(px, py, pz);
    seg.rotation.z = -leanX * 0.11 * (t0 + 0.35);
    seg.rotation.x = leanZ * 0.11 * (t0 + 0.35);
    seg.castShadow = true;
    seg.receiveShadow = true;
    tree.add(seg);
    topX = leanX * Math.pow(t1, 1.45);
    topY = t1 * height;
    topZ = leanZ * Math.pow(t1, 1.45);
  }

  const crown = new THREE.Group();
  crown.position.set(topX, topY, topZ);
  tree.add(crown);

  for (let c = 0; c < 4; c++) {
    const a = (c / 4) * Math.PI * 2 + rng() * 0.4;
    const coco = new THREE.Mesh(new THREE.SphereGeometry(0.19, 7, 6), coconutMat);
    coco.position.set(Math.cos(a) * 0.24, -0.18, Math.sin(a) * 0.24);
    crown.add(coco);
  }

  // Curved alpha-mapped serrated palm frond cards (no boxy placeholders!)
  const frondGeo = new THREE.PlaneGeometry(1.65, 3.8, 1, 4);
  const fPos = frondGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < fPos.count; i++) {
    const fy = fPos.getY(i);
    const norm = (fy + 1.9) / 3.8; // 0 at base -> 1 at tip
    const archY = Math.sin(norm * Math.PI * 0.85) * 0.55 - norm * norm * 1.15;
    fPos.setZ(i, archY);
  }
  frondGeo.translate(0, 1.9, 0);
  frondGeo.computeVertexNormals();

  const frondCount = 9 + Math.floor(rng() * 3);
  for (let f = 0; f < frondCount; f++) {
    const angle = (f / frondCount) * Math.PI * 2 + (rng() - 0.5) * 0.28;
    const frond = new THREE.Mesh(frondGeo, frondMat);
    frond.rotation.order = 'YXZ';
    frond.rotation.y = angle;
    frond.rotation.x = Math.PI * 0.36 + rng() * 0.24;
    frond.scale.setScalar(0.88 + rng() * 0.32);
    crown.add(frond);
  }
  return { tree, crown };
}

function buildBroadleafJungleTree(
  barkMat: THREE.MeshStandardMaterial,
  leafMat: THREE.MeshStandardMaterial,
  leafCardGeo: THREE.BufferGeometry,
  rng: () => number,
): THREE.Group {
  const tree = new THREE.Group();
  const h = 10.5 + rng() * 5.8;

  // Main gnarled trunk
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.72, h * 0.68, 8), barkMat);
  trunk.position.y = h * 0.32;
  trunk.rotation.z = (rng() - 0.5) * 0.14;
  trunk.rotation.x = (rng() - 0.5) * 0.14;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  // Flared buttress roots gripping the soil
  for (let r = 0; r < 4; r++) {
    const a = (r / 4) * Math.PI * 2 + rng() * 0.4;
    const root = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.2, 1.25), barkMat);
    root.position.set(Math.cos(a) * 0.68, 0.65, Math.sin(a) * 0.68);
    root.rotation.y = -a + Math.PI * 0.5;
    root.rotation.x = 0.52;
    tree.add(root);
  }

  // Primary spreading limbs + layered alpha-mapped leaf cluster cards
  const limbCount = 4 + Math.floor(rng() * 2);
  for (let b = 0; b < limbCount; b++) {
    const a = (b / limbCount) * Math.PI * 2 + (rng() - 0.5) * 0.45;
    const limbLen = 2.6 + rng() * 1.9;
    const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.24, limbLen, 6), barkMat);
    const baseY = h * (0.5 + rng() * 0.15);
    limb.position.set(Math.cos(a) * limbLen * 0.35, baseY + limbLen * 0.28, Math.sin(a) * limbLen * 0.35);
    limb.rotation.order = 'YXZ';
    limb.rotation.y = a;
    limb.rotation.z = 0.65 + rng() * 0.22;
    tree.add(limb);

    // Crossed overlapping alpha foliage cards at each branch tip
    const cx = Math.cos(a) * limbLen * 0.72;
    const cy = baseY + limbLen * 0.58;
    const cz = Math.sin(a) * limbLen * 0.72;
    for (let c = 0; c < 3; c++) {
      const card = new THREE.Mesh(leafCardGeo, leafMat);
      card.position.set(cx + (rng() - 0.5) * 1.4, cy + (rng() - 0.5) * 1.0, cz + (rng() - 0.5) * 1.4);
      card.rotation.set((rng() - 0.5) * 0.9, rng() * Math.PI * 2, (rng() - 0.5) * 0.9);
      card.scale.setScalar(2.6 + rng() * 1.6);
      tree.add(card);
    }
  }

  // Crown apex leaf layers
  for (let c = 0; c < 4; c++) {
    const card = new THREE.Mesh(leafCardGeo, leafMat);
    card.position.set((rng() - 0.5) * 1.8, h * 0.74 + rng() * 1.8, (rng() - 0.5) * 1.8);
    card.rotation.set(Math.PI * 0.2 + (rng() - 0.5) * 0.7, rng() * Math.PI * 2, (rng() - 0.5) * 0.5);
    card.scale.setScalar(3.2 + rng() * 1.5);
    tree.add(card);
  }
  return tree;
}

function buildRecyclingStation(
  x: number,
  z: number,
  rotY: number,
  woodTex: THREE.CanvasTexture,
  signTex: THREE.CanvasTexture,
  contactTex: THREE.CanvasTexture,
): RecyclerRig {
  const group = new THREE.Group();
  const baseY = groundHeightAt(x, z);
  group.position.set(x, baseY, z);
  group.rotation.y = rotY;

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(7.8, 7.8),
    new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, opacity: 0.45 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  group.add(shadow);

  const deckMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.85, metalness: 0.05 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.36, 3.8), deckMat);
  deck.position.y = 0.16;
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  const steelMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.38, metalness: 0.72 });
  for (const [px, pz] of [[-2.15, -1.5], [2.15, -1.5], [-2.15, 1.5], [2.15, 1.5]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.25, 8), steelMat);
    post.position.set(px, 1.82, pz);
    post.castShadow = true;
    group.add(post);
  }

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(5.5, 0.18, 4.3),
    new THREE.MeshStandardMaterial({ color: '#0f766e', roughness: 0.35, metalness: 0.35 }),
  );
  roof.position.y = 3.5;
  roof.rotation.x = 0.08;
  roof.castShadow = true;
  group.add(roof);

  const panelMat = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.18, metalness: 0.75 });
  for (const ox of [-1.3, 1.3]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 3.0), panelMat);
    panel.position.set(ox, 3.63, 0);
    panel.rotation.x = 0.08;
    group.add(panel);
  }

  // 3 Sorting Bins with HINGED Animated Lids for physical disposal!
  const lids: THREE.Group[] = [];
  const darkInsideMat = new THREE.MeshStandardMaterial({ color: '#0b1220', roughness: 0.95 });
  for (const b of [
    { color: '#0ea5e9', bx: -1.35 },
    { color: '#10b981', bx: 0 },
    { color: '#f59e0b', bx: 1.35 },
  ]) {
    const bin = new THREE.Mesh(
      new THREE.BoxGeometry(1.12, 1.24, 1.18),
      new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.42, metalness: 0.18 }),
    );
    bin.position.set(b.bx, 0.94, -0.35);
    bin.castShadow = true;
    group.add(bin);

    // Dark recessed mouth inside the open bin
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 1.02), darkInsideMat);
    hole.rotation.x = -Math.PI / 2;
    hole.position.set(b.bx, 1.57, -0.35);
    group.add(hole);

    // Hinged lid pivot at rear edge (-0.94) so it flips UP and BACK when dumping waste!
    const lidPivot = new THREE.Group();
    lidPivot.position.set(b.bx, 1.58, -0.94);
    const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.11, 1.24), steelMat);
    lidMesh.position.set(0, 0.04, 0.6);
    lidPivot.add(lidMesh);
    const lidHandle = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.08), new THREE.MeshStandardMaterial({ color: b.color }));
    lidHandle.position.set(0, 0.12, 1.05);
    lidPivot.add(lidHandle);
    group.add(lidPivot);
    lids.push(lidPivot);
  }

  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 1.2, 0.14),
    new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: '#065f46',
      emissiveMap: signTex,
      emissiveIntensity: 0.65,
      roughness: 0.35,
    }),
  );
  sign.position.set(0, 2.85, 1.75);
  group.add(sign);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(4.0, 4.5, 40),
    new THREE.MeshBasicMaterial({ color: '#34d399', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  group.add(ring);

  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 1.45, 22, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: '#34d399', transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  beacon.position.y = 12;
  group.add(beacon);

  const binCenterWorld = new THREE.Vector3(0, 1.35, -0.35);
  group.updateMatrixWorld(true);
  binCenterWorld.applyMatrix4(group.matrixWorld);

  return { group, x, z, beacon, ring, lids, binCenterWorld };
}

/**
 * Believable Campsite Shelter: woven tarp A-frame with tension ropes, sleeping mat,
 * pillow, wooden supply crates, hanging lantern, stone campfire ring with embers, and log seating.
 */
function buildDetailedCampsite(
  x: number,
  z: number,
  rotY: number,
  woodTex: THREE.CanvasTexture,
  tarpTex: THREE.CanvasTexture,
  rockTex: THREE.CanvasTexture,
): { group: THREE.Group; light: THREE.PointLight; flame: THREE.Mesh } {
  const group = new THREE.Group();
  group.position.set(x, groundHeightAt(x, z), z);
  group.rotation.y = rotY;

  const poleMat = new THREE.MeshStandardMaterial({ color: '#6b4423', roughness: 0.92 });
  const tarpMat = new THREE.MeshStandardMaterial({ map: tarpTex, roughness: 0.85, side: THREE.DoubleSide });
  const crateMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.88 });
  const rockMat = new THREE.MeshStandardMaterial({ map: rockTex, roughness: 0.95 });

  // Ground wooden pallet / floor mat under tent
  const floor = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.14, 3.6), crateMat);
  floor.position.set(0, 0.05, 0);
  floor.receiveShadow = true;
  group.add(floor);

  // Ridge pole + upright timber frame
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.1, 7), poleMat);
  ridge.rotation.x = Math.PI / 2;
  ridge.position.set(0, 2.38, 0);
  group.add(ridge);
  for (const pz of [-1.75, 1.75]) {
    const up = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.55, 7), poleMat);
    up.position.set(0, 1.25, pz);
    up.castShadow = true;
    group.add(up);
  }

  // Draped canvas A-frame tarp slopes
  for (const side of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.06, 3.9), tarpMat);
    panel.position.set(side * 0.96, 1.56, 0);
    panel.rotation.z = -side * 0.72;
    panel.castShadow = true;
    panel.receiveShadow = true;
    group.add(panel);
    // Guy-rope lines anchored to stakes
    for (const pz of [-1.7, 1.7]) {
      const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.02, 0.4, 5), poleMat);
      stake.position.set(side * 2.5, 0.14, pz);
      group.add(stake);
    }
  }

  // Sleeping roll mat & canvas pillow inside
  const mat = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.12, 2.25),
    new THREE.MeshStandardMaterial({ color: '#c2410c', roughness: 0.88 }),
  );
  mat.position.set(-0.55, 0.18, -0.1);
  group.add(mat);
  const pillow = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.16, 0.46),
    new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.9 }),
  );
  pillow.position.set(-0.55, 0.28, -0.95);
  group.add(pillow);

  // Wooden storage crates & backpack supply corner
  const crate1 = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.65, 0.72), crateMat);
  crate1.position.set(0.95, 0.44, -0.95);
  crate1.rotation.y = 0.18;
  crate1.castShadow = true;
  group.add(crate1);
  const crate2 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.48, 0.56), crateMat);
  crate2.position.set(0.92, 0.98, -0.88);
  crate2.rotation.y = -0.35;
  group.add(crate2);

  // Hanging glowing lantern on front ridge pole
  const lanternBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.12, 0.26, 8),
    new THREE.MeshBasicMaterial({ color: '#fde68a' }),
  );
  lanternBody.position.set(0, 2.02, 1.88);
  group.add(lanternBody);

  // Stone campfire circle + crossed logs + multi-layer animated flame
  const fireZ = 3.15;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24 + (i % 2) * 0.06, 0), rockMat);
    stone.scale.set(1.1, 0.65, 0.95);
    stone.position.set(Math.cos(a) * 0.74, 0.12, fireZ + Math.sin(a) * 0.74);
    group.add(stone);
  }
  for (let i = 0; i < 3; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.05, 6), poleMat);
    log.position.set(0, 0.16, fireZ);
    log.rotation.set(0.25, (i * Math.PI) / 3, Math.PI / 2 - 0.18);
    group.add(log);
  }
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.32, 0.92, 7),
    new THREE.MeshBasicMaterial({ color: '#fb923c' }),
  );
  flame.position.set(0, 0.56, fireZ);
  group.add(flame);

  // Split-log bench seats around campfire
  for (const bx of [-1.85, 1.85]) {
    const bench = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 1.9, 7), poleMat);
    bench.rotation.x = Math.PI / 2;
    bench.position.set(bx, 0.34, fireZ - 0.2);
    bench.rotation.z = bx < 0 ? 0.08 : -0.08;
    bench.castShadow = true;
    group.add(bench);
  }

  const light = new THREE.PointLight('#fb923c', 3.4, 24, 1.45);
  light.position.set(0, 1.8, fireZ);
  group.add(light);

  return { group, light, flame };
}

function buildArchedBridge(
  def: (typeof BRIDGE_POSITIONS)[number],
  woodTex: THREE.CanvasTexture,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(def.x, def.baseY, def.z);
  g.rotation.y = def.rotY;

  const plankMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.88 });
  const postMat = new THREE.MeshStandardMaterial({ color: '#5c3c22', roughness: 0.92 });
  const planks = 18;
  const span = def.length;
  for (let i = 0; i < planks; i++) {
    const t = -1 + ((i + 0.5) / planks) * 2;
    const px = t * (span * 0.5);
    const py = Math.max(0, 1 - t * t) * def.archH;
    const slope = -2 * t * def.archH / (span * 0.5);
    const plank = new THREE.Mesh(new THREE.BoxGeometry(span / planks + 0.08, 0.18, def.deckHalfZ * 2), plankMat);
    plank.position.set(px, py, 0);
    plank.rotation.z = Math.atan(slope);
    plank.castShadow = true;
    plank.receiveShadow = true;
    g.add(plank);

    if (i % 3 === 0 || i === planks - 1) {
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.35, 6), postMat);
        post.position.set(px, py + 0.65, side * (def.deckHalfZ - 0.12));
        g.add(post);
        // Support piling reaching riverbed
        if (i === 3 || i === 14) {
          const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.4, 7), postMat);
          piling.position.set(px, py - 2.1, side * (def.deckHalfZ - 0.2));
          g.add(piling);
        }
      }
    }
  }
  // Curved handrails
  for (const side of [-1, 1]) {
    const railPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = -1 + (i / 10) * 2;
      railPts.push(new THREE.Vector3(t * span * 0.5, Math.max(0, 1 - t * t) * def.archH + 1.15, side * (def.deckHalfZ - 0.12)));
    }
    const curve = new THREE.CatmullRomCurve3(railPts);
    const rail = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.075, 6, false), postMat);
    g.add(rail);
  }
  return g;
}

function buildVillageHut(
  x: number,
  z: number,
  rotY: number,
  woodTex: THREE.CanvasTexture,
  thatchTex: THREE.CanvasTexture,
): THREE.Group {
  const g = new THREE.Group();
  const baseY = groundHeightAt(x, z);
  g.position.set(x, baseY, z);
  g.rotation.y = rotY;

  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.9 });
  const thatchMat = new THREE.MeshStandardMaterial({ map: thatchTex, roughness: 0.96 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1e1b18', roughness: 0.95 });

  // Stilt foundation
  for (const [sx, sz] of [[-2.3, -1.9], [2.3, -1.9], [-2.3, 1.9], [2.3, 1.9]]) {
    const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.8, 7), woodMat);
    stilt.position.set(sx, 0.4, sz);
    g.add(stilt);
  }
  const deck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.22, 5.2), woodMat);
  deck.position.set(0, 1.15, 0.2);
  deck.receiveShadow = true;
  g.add(deck);

  // Walls
  const wall = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.7, 4.0), woodMat);
  wall.position.set(0, 2.55, -0.1);
  wall.castShadow = true;
  wall.receiveShadow = true;
  g.add(wall);

  // Recessed doorway + shuttered windows
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.95, 0.14), darkMat);
  door.position.set(0, 2.2, 1.94);
  g.add(door);
  for (const wx of [-1.55, 1.55]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.14), darkMat);
    win.position.set(wx, 2.65, 1.94);
    g.add(win);
  }

  // Pitched tropical thatch roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.45, 2.65, 4), thatchMat);
  roof.position.set(0, 5.05, 0);
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  g.add(roof);

  return g;
}

function buildAncientRuins(stoneTex: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  const baseY = groundHeightAt(RUINS_POS.x, RUINS_POS.z);
  g.position.set(RUINS_POS.x, baseY, RUINS_POS.z);
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.94 });

  // Stepped mossy temple plinth
  const base1 = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.9, 14.0), stoneMat);
  base1.position.y = 0.25;
  base1.receiveShadow = true;
  g.add(base1);
  const base2 = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.75, 9.8), stoneMat);
  base2.position.y = 1.05;
  base2.receiveShadow = true;
  g.add(base2);

  // Carved columns (some broken at varied heights for authentic ruin look)
  const cols = [
    [-4.8, -3.6, 5.8], [4.8, -3.6, 6.2],
    [-4.8, 3.6, 4.1], [4.8, 3.6, 5.4],
    [-1.8, -3.6, 6.0], [1.8, -3.6, 3.2],
  ];
  for (const [cx, cz, ch] of cols) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, ch, 10), stoneMat);
    col.position.set(cx, 1.3 + ch * 0.5, cz);
    col.castShadow = true;
    col.receiveShadow = true;
    g.add(col);
  }
  // Broken lintel archway spanning rear left columns
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.85, 1.25), stoneMat);
  lintel.position.set(-3.3, 7.25, -3.6);
  lintel.castShadow = true;
  g.add(lintel);

  // Central mossy altar pedestal with soft teal eco-relic crystal
  const altar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.25, 1.6), stoneMat);
  altar.position.set(0, 1.9, 0);
  g.add(altar);
  const relic = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.45, 0),
    new THREE.MeshStandardMaterial({ color: '#2dd4bf', emissive: '#0d9488', emissiveIntensity: 0.7, roughness: 0.2 }),
  );
  relic.position.set(0, 3.0, 0);
  g.add(relic);

  return g;
}

function buildCaveArch(rockTex: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  const baseY = groundHeightAt(CAVE_POS.x, CAVE_POS.z);
  g.position.set(CAVE_POS.x, baseY, CAVE_POS.z);
  g.rotation.y = CAVE_POS.rotY;
  const rockMat = new THREE.MeshStandardMaterial({ map: rockTex, roughness: 0.96 });

  const arch = new THREE.Mesh(new THREE.TorusGeometry(6.2, 2.8, 7, 14, Math.PI), rockMat);
  arch.position.y = 0.2;
  arch.scale.set(1.25, 1.15, 1.65);
  arch.castShadow = true;
  arch.receiveShadow = true;
  g.add(arch);

  const backWall = new THREE.Mesh(new THREE.DodecahedronGeometry(6.5, 1), rockMat);
  backWall.scale.set(1.4, 1.0, 0.7);
  backWall.position.set(0, 3.4, -6.2);
  g.add(backWall);

  // Subtle glowing cave mineral crystals inside
  const crysMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.65, roughness: 0.18 });
  for (const [cx, cy, cz, sc] of [[-2.4, 1.2, -3.2, 0.6], [2.1, 0.9, -2.8, 0.75], [0.4, 1.6, -3.6, 0.5]]) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.32 * sc, 1.4 * sc, 5), crysMat);
    c.position.set(cx, cy, cz);
    c.rotation.z = (cx > 0 ? -1 : 1) * 0.28;
    g.add(c);
  }
  return g;
}

function buildHelipad(heliTex: THREE.CanvasTexture): { group: THREE.Group; lights: THREE.Mesh[] } {
  const group = new THREE.Group();
  const baseY = groundHeightAt(HELIPAD_POS.x, HELIPAD_POS.z);
  group.position.set(HELIPAD_POS.x, baseY + 0.08, HELIPAD_POS.z);

  const concrete = new THREE.Mesh(
    new THREE.CylinderGeometry(9.6, 10.6, 0.52, 28),
    new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.92 }),
  );
  concrete.receiveShadow = true;
  group.add(concrete);

  const pad = new THREE.Mesh(
    new THREE.CircleGeometry(8.6, 32),
    new THREE.MeshStandardMaterial({ map: heliTex, roughness: 0.85 }),
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.28;
  pad.receiveShadow = true;
  group.add(pad);

  const lights: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 8, 8),
      new THREE.MeshBasicMaterial({ color: '#fbbf24' }),
    );
    bulb.position.set(Math.cos(a) * 9.0, 0.45, Math.sin(a) * 9.0);
    group.add(bulb);
    lights.push(bulb);
  }
  return { group, lights };
}

function buildBeachedBoat(woodTex: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();
  const baseY = groundHeightAt(BOAT_POS.x, BOAT_POS.z);
  group.position.set(BOAT_POS.x, baseY + 0.16, BOAT_POS.z);
  group.rotation.set(0.08, BOAT_POS.rotY, 0.2);

  const hullMat = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.62, metalness: 0.12 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.65 });
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.88 });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(8.6, 1.85, 3.6), hullMat);
  hull.position.y = 0.9;
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(2.55, 4.0, 4), hullMat);
  bow.rotation.set(0, Math.PI / 4, Math.PI / 2);
  bow.scale.set(0.75, 1, 1);
  bow.position.set(-6.1, 0.9, 0);
  group.add(bow);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(8.7, 0.28, 3.68), trimMat);
  stripe.position.y = 1.6;
  group.add(stripe);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.8, 2.5), trimMat);
  cabin.position.set(1.4, 2.6, 0);
  cabin.castShadow = true;
  group.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.2, 2.9), hullMat);
  roof.position.set(1.4, 3.55, 0);
  group.add(roof);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.14, 3.2), woodMat);
  deck.position.y = 1.86;
  group.add(deck);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 5.2, 8), woodMat);
  mast.position.set(-1.3, 4.4, 0);
  group.add(mast);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.8, 7), woodMat);
  boom.rotation.z = Math.PI / 2;
  boom.position.set(-2.9, 3.2, 0);
  group.add(boom);

  return group;
}

function buildPier(woodTex: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.9 });
  g.position.set(PIER_POS.x, WATER_LEVEL + 0.95, PIER_POS.z);
  g.rotation.y = PIER_POS.rotY;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.26, 20.0), mat);
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);
  for (let i = -2; i <= 2; i++) {
    for (const sx of [-1.85, 1.85]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.4, 8), mat);
      p.position.set(sx, -1.25, i * 4.4);
      g.add(p);
    }
  }
  return g;
}

function buildFish(colorHex: string): THREE.Group {
  const f = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.25, metalness: 0.35 });
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.72, 6), mat);
  body.rotation.x = Math.PI / 2;
  body.scale.set(0.45, 1, 1);
  f.add(body);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.32, 3), mat);
  tail.rotation.x = -Math.PI / 2;
  tail.scale.set(0.3, 1, 1);
  tail.position.z = -0.42;
  f.add(tail);
  return f;
}

export function createEnvironment(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): EnvironmentRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const group = new THREE.Group();
  scene.add(group);

  // PMREM Lighting Environment
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.7;
  disposables.push(envTex);
  pmrem.dispose();

  // Dynamic Sky Dome Shader
  const skyGeo = new THREE.SphereGeometry(560, 28, 18);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color('#2563eb') },
      horizonColor: { value: new THREE.Color('#9edfff') },
      sunDir: { value: new THREE.Vector3(0.45, 0.55, 0.3).normalize() },
      stormMix: { value: 0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      uniform float stormMix;
      varying vec3 vWorldPos;
      void main() {
        vec3 d = normalize(vWorldPos);
        float h = pow(max(d.y, 0.0), 0.55);
        vec3 col = mix(horizonColor, topColor, h);
        float sunAmt = max(dot(d, sunDir), 0.0);
        col += vec3(1.0, 0.88, 0.62) * pow(sunAmt, 96.0) * 1.1 * (1.0 - stormMix * 0.8);
        col += vec3(1.0, 0.8, 0.52) * pow(sunAmt, 8.0) * 0.28 * (1.0 - stormMix * 0.8);
        col = mix(col, vec3(0.16, 0.22, 0.29), stormMix * 0.76);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  group.add(new THREE.Mesh(skyGeo, skyMat));
  disposables.push(skyGeo, skyMat);

  // Starfield & Moon (visible at Sunset/Night)
  const starCount = 460;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.44;
    const r = 490;
    starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    starPos[i * 3 + 1] = Math.cos(phi) * r;
    starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: '#f8fafc', size: 1.9, transparent: true, opacity: 0, depthWrite: false });
  const stars = new THREE.Points(starGeo, starMat);
  group.add(stars);
  disposables.push(starGeo, starMat);

  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(12, 16, 12),
    new THREE.MeshBasicMaterial({ color: '#e2e8f0', transparent: true, opacity: 0 }),
  );
  moonMesh.position.set(-140, 175, -240);
  group.add(moonMesh);

  // Lighting & Fog (farther view distance for the massive open-world island!)
  scene.fog = new THREE.FogExp2('#9ad9ee', 0.0028);

  const sunLight = new THREE.DirectionalLight('#fff2d2', 2.8);
  sunLight.position.set(110, 125, 85);
  sunLight.castShadow = !isSoftwareGl;
  if (!isSoftwareGl) {
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 20;
    sunLight.shadow.camera.far = 360;
    const d = 135;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0006;
    sunLight.shadow.normalBias = 0.05;
  }
  group.add(sunLight);

  const hemiLight = new THREE.HemisphereLight('#8dd5f5', '#9e8458', 0.92);
  group.add(hemiLight);

  const rimLight = new THREE.DirectionalLight('#38bdf8', 0.65);
  rimLight.position.set(-110, 52, -90);
  group.add(rimLight);

  // Procedural Canvas Textures
  const sandTex = createSandTexture(renderer);
  sandTex.repeat.set(38, 38);
  const woodTex = createWoodTexture(renderer);
  const barkTex = createPalmBarkTexture(renderer);
  const signTex = createRecyclerSignTexture(renderer);
  const heliTex = createHelipadTexture(renderer);
  const contactTex = createContactShadowTexture();
  const leafClusterTex = createLeafClusterTexture(renderer);
  const palmFrondTex = createPalmFrondTexture(renderer);
  const waterFlowTex = createWaterFlowTexture(renderer);
  const rockTex = createCliffRockTexture(renderer);
  const ruinTex = createStoneRuinTexture(renderer);
  const thatchTex = createThatchTexture(renderer);
  const tarpTex = createFabricTarpTexture(renderer);
  disposables.push(
    sandTex, woodTex, barkTex, signTex, heliTex, contactTex,
    leafClusterTex, palmFrondTex, waterFlowTex, rockTex, ruinTex, thatchTex, tarpTex,
  );

  // --- HUGE 440×440 VERTEX-COLORED TERRAIN ---
  const segs = isSoftwareGl ? 104 : 132;
  const terrainGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const cSeabed = new THREE.Color('#2d7485');
  const cWetSand = new THREE.Color('#b69766');
  const cDrySand = new THREE.Color('#e6d09c');
  const cGrass = new THREE.Color('#4a8d3c');
  const cJungle = new THREE.Color('#2c662d');
  const cRock = new THREE.Color('#6b665d');
  const cVolcano = new THREE.Color('#3b3736');
  const cTemp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const h = groundHeightAt(x, z);
    posAttr.setY(i, h);
    const inVolc = Math.hypot(x - VOLCANO_POS.x, z - VOLCANO_POS.z) < 42;
    if (h < -0.7) {
      cTemp.copy(cSeabed);
    } else if (h < 0.75) {
      cTemp.copy(cWetSand).lerp(cDrySand, Math.max(0, (h + 0.7) / 1.45));
    } else if (h < 3.4) {
      cTemp.copy(cDrySand).lerp(cGrass, Math.max(0, (h - 2.3) / 1.1));
    } else if (h < 9.6) {
      cTemp.copy(cGrass).lerp(cJungle, Math.max(0, (h - 3.4) / 6.2));
    } else if (h < 18.0) {
      cTemp.copy(cJungle).lerp(inVolc ? cVolcano : cRock, (h - 9.6) / 8.4);
    } else {
      cTemp.copy(inVolc ? cVolcano : cRock);
    }
    colors[i * 3] = cTemp.r;
    colors[i * 3 + 1] = cTemp.g;
    colors[i * 3 + 2] = cTemp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  const terrainMat = new THREE.MeshStandardMaterial({
    map: sandTex,
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02,
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  group.add(terrain);
  disposables.push(terrainGeo, terrainMat);

  // --- WIDE WINDING ANIMATED RIVER RIBBON ---
  const riverPts = getRiverPoints(38);
  const rPositions: number[] = [];
  const rUvs: number[] = [];
  const rIndices: number[] = [];
  for (let i = 0; i < riverPts.length; i++) {
    const p = riverPts[i];
    const hw = p.width * 0.54;
    rPositions.push(p.x - hw, p.y, p.z, p.x + hw, p.y, p.z);
    const v = i / (riverPts.length - 1);
    rUvs.push(0, v, 1, v);
    if (i < riverPts.length - 1) {
      const a = i * 2;
      rIndices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const riverGeo = new THREE.BufferGeometry();
  riverGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPositions, 3));
  riverGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUvs, 2));
  riverGeo.setIndex(rIndices);
  riverGeo.computeVertexNormals();
  const riverMat = new THREE.MeshStandardMaterial({
    map: waterFlowTex,
    color: '#38c7e0',
    roughness: 0.14,
    metalness: 0.35,
    transparent: true,
    opacity: 0.84,
  });
  const riverMesh = new THREE.Mesh(riverGeo, riverMat);
  group.add(riverMesh);
  disposables.push(riverGeo, riverMat);

  // --- FRESHWATER HIDDEN LAGOON / LAKE ---
  const lakeGeo = new THREE.CircleGeometry(1, 28);
  lakeGeo.rotateX(-Math.PI / 2);
  lakeGeo.scale(LAKE_POS.rx, 1, LAKE_POS.rz);
  const lakeMesh = new THREE.Mesh(
    lakeGeo,
    new THREE.MeshStandardMaterial({ color: '#0ea5c6', roughness: 0.12, metalness: 0.42, transparent: true, opacity: 0.85 }),
  );
  lakeMesh.position.set(LAKE_POS.x, LAKE_POS.waterY, LAKE_POS.z);
  group.add(lakeMesh);
  disposables.push(lakeGeo);

  // --- MULTI-TIER CASCADING WATERFALL + MIST PLUME ---
  const wfSheetMat = new THREE.MeshBasicMaterial({
    map: waterFlowTex,
    color: '#e0f7ff',
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const wfMain = new THREE.Mesh(new THREE.PlaneGeometry(14.5, WATERFALL_POS.topY - WATERFALL_POS.poolY + 1.5), wfSheetMat);
  wfMain.position.set(WATERFALL_POS.x, (WATERFALL_POS.topY + WATERFALL_POS.poolY) * 0.5, WATERFALL_POS.z + 1.0);
  wfMain.rotation.x = -0.18;
  group.add(wfMain);
  const wfVeil = new THREE.Mesh(new THREE.PlaneGeometry(11.0, WATERFALL_POS.topY - WATERFALL_POS.poolY + 0.5), wfSheetMat);
  wfVeil.position.set(WATERFALL_POS.x + 1.2, (WATERFALL_POS.topY + WATERFALL_POS.poolY) * 0.5, WATERFALL_POS.z + 2.4);
  wfVeil.rotation.x = -0.24;
  group.add(wfVeil);
  disposables.push(wfSheetMat);

  // Waterfall Mist & Splash Particles
  const mistCount = 120;
  const mistPos = new Float32Array(mistCount * 3);
  for (let i = 0; i < mistCount; i++) {
    mistPos[i * 3] = WATERFALL_POS.x + (Math.random() - 0.5) * 18;
    mistPos[i * 3 + 1] = WATERFALL_POS.poolY + Math.random() * 8;
    mistPos[i * 3 + 2] = WATERFALL_POS.z + 3 + (Math.random() - 0.5) * 8;
  }
  const mistGeo = new THREE.BufferGeometry();
  mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
  const mistMat = new THREE.PointsMaterial({ color: '#e0f2fe', size: 2.2, transparent: true, opacity: 0.42, depthWrite: false });
  const waterfallMist = new THREE.Points(mistGeo, mistMat);
  group.add(waterfallMist);
  disposables.push(mistGeo, mistMat);

  // --- MASSIVE 1000×1000 ANIMATED OCEAN (wide patrol for Blue Whale!) ---
  const oceanGeo = new THREE.PlaneGeometry(1000, 1000, 48, 48);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanPosAttr = oceanGeo.attributes.position as THREE.BufferAttribute;
  const oceanBaseY = new Float32Array(oceanPosAttr.count);
  for (let i = 0; i < oceanPosAttr.count; i++) oceanBaseY[i] = WATER_LEVEL;
  const oceanMat = new THREE.MeshStandardMaterial({
    color: '#0e7fa6',
    roughness: 0.14,
    metalness: 0.46,
    transparent: true,
    opacity: 0.87,
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.y = WATER_LEVEL;
  ocean.receiveShadow = true;
  group.add(ocean);
  disposables.push(oceanGeo, oceanMat);

  // Distant volcanic mountain islets on the ocean horizon
  const isletMat = new THREE.MeshStandardMaterial({ color: '#3f5a4a', roughness: 0.92 });
  for (const ix of [
    { x: -195, z: -135, r: 34, h: 36 },
    { x: 185, z: -115, r: 40, h: 42 },
    { x: -145, z: 165, r: 28, h: 18 },
    { x: 195, z: 145, r: 36, h: 24 },
    { x: 10, z: -235, r: 48, h: 52 },
  ]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(ix.r, ix.h, 8), isletMat);
    cone.position.set(ix.x, ix.h * 0.32 - 3, ix.z);
    group.add(cone);
  }
  disposables.push(isletMat);

  // Volcano Smoke Plume
  const smokeCount = 56;
  const smokePos = new Float32Array(smokeCount * 3);
  for (let i = 0; i < smokeCount; i++) {
    smokePos[i * 3] = VOLCANO_POS.x + (Math.random() - 0.5) * 9;
    smokePos[i * 3 + 1] = 28 + Math.random() * 28;
    smokePos[i * 3 + 2] = VOLCANO_POS.z + (Math.random() - 0.5) * 9;
  }
  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
  const smokeMat = new THREE.PointsMaterial({ color: '#64748b', size: 3.4, transparent: true, opacity: 0.45, depthWrite: false });
  const volcanoSmoke = new THREE.Points(smokeGeo, smokeMat);
  group.add(volcanoSmoke);
  disposables.push(smokeGeo, smokeMat);

  // --- REALISTIC VEGETATION (Alpha cards + trunks, NO spheres!) ---
  const rng = seededRandom(2026);
  const barkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.94 });
  const frondMat = new THREE.MeshStandardMaterial({
    map: palmFrondTex,
    alphaTest: 0.32,
    side: THREE.DoubleSide,
    roughness: 0.68,
  });
  const leafCardMat = new THREE.MeshStandardMaterial({
    map: leafClusterTex,
    alphaTest: 0.32,
    side: THREE.DoubleSide,
    roughness: 0.72,
  });
  const coconutMat = new THREE.MeshStandardMaterial({ color: '#6d4c2c', roughness: 0.85 });
  const leafCardGeo = new THREE.PlaneGeometry(2.2, 2.2);
  disposables.push(barkMat, frondMat, leafCardMat, coconutMat, leafCardGeo);

  const palmCrowns: THREE.Group[] = [];
  let palmCount = 0;
  for (let i = 0; i < 420 && palmCount < 76; i++) {
    const x = (rng() - 0.5) * 265;
    const z = -65 + rng() * 145;
    const h = groundHeightAt(x, z);
    if (h < 1.2 || h > 8.2) continue;
    if (isInRiverWater(x, z) || isOnLakeWater(x, z)) continue;
    if (Math.hypot(x - RECYCLER_POS.x, z - RECYCLER_POS.z) < 9.5) continue;
    if (Math.hypot(x - SHELTER_POS.x, z - SHELTER_POS.z) < 8.5) continue;
    if (Math.hypot(x - HELIPAD_POS.x, z - HELIPAD_POS.z) < 16) continue;
    if (Math.hypot(x - PLAYER_START.x, z - PLAYER_START.z) < 10) continue;
    if (Math.hypot(x - BOAT_POS.x, z - BOAT_POS.z) < 9.5) continue;
    if (BRIDGE_POSITIONS.some((b) => Math.hypot(x - b.x, z - b.z) < 10)) continue;
    if (VILLAGE_HUTS.some((vh) => Math.hypot(x - vh.x, z - vh.z) < 8)) continue;

    const { tree, crown } = buildPalmTree(barkMat, frondMat, coconutMat, rng);
    tree.position.set(x, h - 0.18, z);
    tree.scale.setScalar(0.86 + rng() * 0.42);
    group.add(tree);
    palmCrowns.push(crown);
    STATIC_COLLIDERS.push({ x, z, radius: 0.48 });
    palmCount++;
  }

  // Dense Broadleaf Jungle Canopy Trees inland
  let jungleCount = 0;
  for (let i = 0; i < 380 && jungleCount < 58; i++) {
    const x = (rng() - 0.5) * 240;
    const z = -102 + rng() * 124;
    const h = groundHeightAt(x, z);
    if (h < 3.8 || h > 16.5) continue;
    if (isInRiverWater(x, z) || isOnLakeWater(x, z)) continue;
    if (Math.hypot(x - RUINS_POS.x, z - RUINS_POS.z) < 14) continue;
    if (Math.hypot(x - WATERFALL_POS.x, z - WATERFALL_POS.z) < 20) continue;
    if (Math.hypot(x - HELIPAD_POS.x, z - HELIPAD_POS.z) < 18) continue;
    if (Math.hypot(x - VOLCANO_POS.x, z - VOLCANO_POS.z) < 26) continue;
    if (VILLAGE_HUTS.some((vh) => Math.hypot(x - vh.x, z - vh.z) < 10)) continue;

    const jTree = buildBroadleafJungleTree(barkMat, leafCardMat, leafCardGeo, rng);
    jTree.position.set(x, h - 0.25, z);
    jTree.scale.setScalar(0.85 + rng() * 0.55);
    group.add(jTree);
    STATIC_COLLIDERS.push({ x, z, radius: 0.72 });
    jungleCount++;
  }

  // Instanced Stratified Faceted Coastal & Cliff Boulders
  const rockGeo = new THREE.DodecahedronGeometry(1.15, 0);
  const rockMat = new THREE.MeshStandardMaterial({ map: rockTex, roughness: 0.94 });
  const rockCap = 140;
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCap);
  rockInst.castShadow = !isSoftwareGl;
  rockInst.receiveShadow = true;
  let rockCount = 0;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const pv = new THREE.Vector3();
  const sv = new THREE.Vector3();
  for (let i = 0; i < 420 && rockCount < rockCap; i++) {
    const x = (rng() - 0.5) * 290;
    const z = -105 + rng() * 195;
    const h = groundHeightAt(x, z);
    if (h < -0.5 || h > 21) continue;
    if (Math.hypot(x - RECYCLER_POS.x, z - RECYCLER_POS.z) < 9) continue;
    if (Math.hypot(x - SHELTER_POS.x, z - SHELTER_POS.z) < 8) continue;
    if (Math.hypot(x - PLAYER_START.x, z - PLAYER_START.z) < 11) continue;
    if (Math.hypot(x - HELIPAD_POS.x, z - HELIPAD_POS.z) < 14) continue;
    if (BRIDGE_POSITIONS.some((b) => Math.hypot(x - b.x, z - b.z) < 9)) continue;
    const sc = 0.75 + rng() * 2.25;
    pv.set(x, h + sc * 0.25, z);
    e.set(rng() * 0.6, rng() * Math.PI * 2, rng() * 0.6);
    q.setFromEuler(e);
    sv.set(sc * (0.9 + rng() * 0.5), sc * (0.55 + rng() * 0.45), sc * (0.9 + rng() * 0.5));
    m4.compose(pv, q, sv);
    rockInst.setMatrixAt(rockCount++, m4);
    if (sc > 1.45 && h > 0.2) STATIC_COLLIDERS.push({ x, z, radius: sc * 0.85 });
  }
  rockInst.count = rockCount;
  rockInst.computeBoundingSphere();
  group.add(rockInst);
  disposables.push(rockGeo, rockMat);

  // Instanced Crossed Leaf-Card Ferns & Bushes (NO spheres!)
  const bushCap = 320;
  const bushInst = new THREE.InstancedMesh(leafCardGeo, leafCardMat, bushCap);
  bushInst.receiveShadow = true;
  let bCount = 0;
  for (let i = 0; i < 420 && bCount < bushCap - 2; i++) {
    const x = (rng() - 0.5) * 260;
    const z = -96 + rng() * 172;
    const h = groundHeightAt(x, z);
    if (h < 2.2 || h > 13.5) continue;
    if (isInRiverWater(x, z) || isOnLakeWater(x, z)) continue;
    if (Math.hypot(x - RECYCLER_POS.x, z - RECYCLER_POS.z) < 7) continue;
    if (Math.hypot(x - SHELTER_POS.x, z - SHELTER_POS.z) < 6) continue;
    const sc = 0.75 + rng() * 0.85;
    const yaw = rng() * Math.PI;
    for (let k = 0; k < 2; k++) {
      pv.set(x, h + 0.55 * sc, z);
      e.set(0.18, yaw + k * (Math.PI * 0.5), 0);
      q.setFromEuler(e);
      sv.set(sc * 1.15, sc * 0.9, sc);
      m4.compose(pv, q, sv);
      bushInst.setMatrixAt(bCount++, m4);
    }
  }
  bushInst.count = bCount;
  bushInst.computeBoundingSphere();
  group.add(bushInst);

  // --- STRUCTURES & LANDMARKS ---
  const recyclers = RECYCLER_POSITIONS.map((rp, idx) => {
    const rig = buildRecyclingStation(rp.x, rp.z, idx === 0 ? 0.35 : 1.05, woodTex, signTex, contactTex);
    group.add(rig.group);
    return rig;
  });

  const shelterLights: THREE.PointLight[] = [];
  const shelterFlames: THREE.Mesh[] = [];
  SHELTER_POSITIONS.forEach((sp, idx) => {
    const camp = buildDetailedCampsite(sp.x, sp.z, idx === 0 ? -0.45 : 0.7, woodTex, tarpTex, rockTex);
    group.add(camp.group);
    shelterLights.push(camp.light);
    shelterFlames.push(camp.flame);
  });

  // 3 Arched River Footbridges
  for (const bDef of BRIDGE_POSITIONS) {
    group.add(buildArchedBridge(bDef, woodTex));
  }

  // Abandoned Village Huts
  for (const vh of VILLAGE_HUTS) {
    group.add(buildVillageHut(vh.x, vh.z, vh.rotY, woodTex, thatchTex));
  }

  // Ancient Ruined Temple & Cave Arch
  group.add(buildAncientRuins(ruinTex));
  group.add(buildCaveArch(rockTex));

  // Beached Fishing Trawler, Wooden Pier & Rescue Bluff Helipad
  group.add(buildBeachedBoat(woodTex));
  group.add(buildPier(woodTex));
  const helipad = buildHelipad(heliTex);
  group.add(helipad.group);

  // Destructible props for rare Mythic Giant Monster encounters
  const destructibles: DestructiblePropRig[] = DESTRUCTIBLE_PROPS.map((dp) => {
    const g = new THREE.Group();
    const gy = groundHeightAt(dp.x, dp.z);
    g.position.set(dp.x, gy, dp.z);
    const matWood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.9 });
    if (dp.kind === 'crate_stack') {
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 1.4), matWood);
      c1.position.y = 0.6;
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 1.1), matWood);
      c2.position.set(0.15, 1.7, -0.1);
      c2.rotation.y = 0.3;
      g.add(c1, c2);
    } else if (dp.kind === 'dead_tree') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.42, 6.2, 7), barkMat);
      trunk.position.y = 3.0;
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 2.4, 6), barkMat);
      limb.position.set(0.8, 4.4, 0);
      limb.rotation.z = -0.8;
      g.add(trunk, limb);
    } else {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.4, 0.42), matWood);
      wall.position.y = 0.7;
      g.add(wall);
    }
    group.add(g);
    return { group: g, x: dp.x, z: dp.z, toppled: false, toppleProgress: 0, toppleDirX: 1, toppleDirZ: 0 };
  });

  // Safe High-Ground Tsunami Beacons
  const safeBeacons: THREE.Mesh[] = [];
  for (const s of SAFE_HIGH_GROUNDS) {
    const sy = groundHeightAt(s.x, s.z);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 2.8, 36, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: '#10b981', transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    beam.position.set(s.x, sy + 18, s.z);
    beam.visible = false;
    group.add(beam);
    safeBeacons.push(beam);
  }

  // Swimming tropical fish in the Freshwater Lagoon & River mouth
  const fishList: EnvironmentRig['fishList'] = [];
  const fishColors = ['#fb923c', '#38bdf8', '#facc15', '#fb7185'];
  for (let i = 0; i < 10; i++) {
    const fm = buildFish(fishColors[i % fishColors.length]);
    const inLake = i < 6;
    const cx = inLake ? LAKE_POS.x : 18;
    const cz = inLake ? LAKE_POS.z : 12;
    const y = inLake ? LAKE_POS.waterY - 0.35 : 0.4;
    group.add(fm);
    fishList.push({ mesh: fm, centerX: cx, centerZ: cz, y, radius: inLake ? 6 + (i % 3) * 3 : 4 + (i % 2) * 2.5, speed: 0.55 + (i % 4) * 0.18, phase: i * 1.1 });
  }

  // Clouds & Seagulls
  const cloudMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.72 });
  const clouds: THREE.Group[] = [];
  for (let i = 0; i < 14; i++) {
    const cg = new THREE.Group();
    const puffs = 3 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(6 + rng() * 5, 8, 6), cloudMat);
      puff.scale.set(1.5, 0.5, 1.0);
      puff.position.set((p - 1.2) * 8, (rng() - 0.5) * 1.8, (rng() - 0.5) * 4);
      cg.add(puff);
    }
    cg.position.set((rng() - 0.5) * 360, 56 + rng() * 24, -140 + rng() * 260);
    group.add(cg);
    clouds.push(cg);
  }

  const birds: EnvironmentRig['birds'] = [];
  const birdMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 });
  for (let i = 0; i < 10; i++) {
    const bg = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.52), birdMat);
    const lw = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.04, 0.24), birdMat);
    lw.position.x = -0.35;
    const rw = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.04, 0.24), birdMat);
    rw.position.x = 0.35;
    bg.add(body, lw, rw);
    group.add(bg);
    birds.push({
      group: bg,
      leftWing: lw,
      rightWing: rw,
      orbitRadius: 22 + rng() * 34,
      orbitSpeed: 0.25 + rng() * 0.25,
      height: 16 + rng() * 14,
      phase: rng() * Math.PI * 2,
      cx: (rng() - 0.5) * 80,
      cz: -20 + rng() * 65,
    });
  }

  // Temp colors for zero-GC updates
  const cTop = new THREE.Color();
  const cHor = new THREE.Color();
  const cFog = new THREE.Color();

  return {
    group,
    sunLight,
    hemiLight,
    rimLight,
    skyMat,
    ocean,
    oceanGeo,
    oceanBaseY,
    oceanMat,
    recyclers,
    shelterLights,
    shelterFlames,
    helipadLights: helipad.lights,
    safeBeacons,
    volcanoSmoke,
    waterfallMist,
    stars,
    moonMesh,
    palmCrowns,
    destructibles,
    fishList,
    birds,
    clouds,
    disposables,
    setRecyclerLidOpen(stationIdx: number, openFactor: number) {
      const rec = recyclers[stationIdx];
      if (!rec) return;
      const angle = -openFactor * 1.95; // swing lid up & back
      for (const lid of rec.lids) lid.rotation.x = angle;
    },
    topplePropNear(x: number, z: number, radius: number): boolean {
      let didTopple = false;
      for (const d of destructibles) {
        if (d.toppled) continue;
        const dist = Math.hypot(d.x - x, d.z - z);
        if (dist <= radius) {
          d.toppled = true;
          d.toppleDirX = (d.x - x) / (dist || 1);
          d.toppleDirZ = (d.z - z) / (dist || 1);
          didTopple = true;
        }
      }
      return didTopple;
    },
    resetDestructibles() {
      for (const d of destructibles) {
        d.toppled = false;
        d.toppleProgress = 0;
        d.group.rotation.set(0, 0, 0);
      }
    },
    update(elapsed, dt, cleanlinessPct, stormFactor, timeOfDay, oceanZOffset, showSafeBeacons, rescueActive, fearLevel) {
      // Animate scrolling river & waterfall water flow!
      waterFlowTex.offset.y -= dt * 0.55;

      // Waterfall mist rising swirl
      const mp = waterfallMist.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < mp.count; i++) {
        let my = mp.getY(i) + dt * 1.4;
        if (my > WATERFALL_POS.poolY + 9) my = WATERFALL_POS.poolY + 0.5;
        mp.setY(i, my);
      }
      mp.needsUpdate = true;

      // Day / Sunset / Night Cycle + Fear-scaled moody darkness
      const sunAngle = timeOfDay * Math.PI * 2;
      const sunElev = Math.sin(sunAngle); // >0 daytime, <0 night
      const dayAmt = THREE.MathUtils.clamp((sunElev + 0.14) / 0.55, 0, 1);
      const sunsetAmt = THREE.MathUtils.clamp(1 - Math.abs(sunElev - 0.08) / 0.25, 0, 1);
      const nightAmt = 1 - dayAmt;

      cTop.set('#020617').lerp(new THREE.Color('#2563eb'), dayAmt).lerp(new THREE.Color('#7c2d12'), sunsetAmt * 0.65);
      cHor.set(fearLevel > 0.5 ? '#070f1d' : '#0f1d35').lerp(new THREE.Color('#9edfff'), dayAmt).lerp(new THREE.Color('#fb923c'), sunsetAmt * 0.85);
      skyMat.uniforms.topColor.value.copy(cTop);
      skyMat.uniforms.horizonColor.value.copy(cHor);
      skyMat.uniforms.sunDir.value.set(Math.cos(sunAngle) * 0.7, Math.max(-0.2, sunElev), 0.35).normalize();
      skyMat.uniforms.stormMix.value = stormFactor;

      cFog.copy(cHor).lerp(new THREE.Color('#334155'), stormFactor * 0.62);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(cFog);
        // Fear progression thickens night fog slightly for suspense
        scene.fog.density = 0.0026 + nightAmt * (0.0032 + fearLevel * 0.0045) + stormFactor * 0.0052;
      }

      sunLight.intensity = Math.max(0.18, dayAmt * 2.85) * (1 - stormFactor * 0.55);
      sunLight.position.set(Math.cos(sunAngle) * 125, Math.max(12, sunElev * 145), 78);
      hemiLight.intensity = (0.28 - fearLevel * nightAmt * 0.1) + dayAmt * 0.68;
      starMat.opacity = THREE.MathUtils.clamp((nightAmt - 0.15) * 1.15, 0, 0.92);
      (moonMesh.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.clamp(nightAmt * 0.95, 0, 0.92);

      // Shelter campfires flicker warmly (stronger at night)
      shelterFlames.forEach((f, idx) => {
        const flicker = 0.85 + Math.sin(elapsed * 14 + idx * 2) * 0.18;
        f.scale.set(flicker, 0.85 + Math.cos(elapsed * 19 + idx) * 0.22, flicker);
        shelterLights[idx].intensity = (2.8 + nightAmt * 4.8) * flicker;
      });

      // Recycler & safe ground beacons
      const cleanBlend = cleanlinessPct / 100;
      for (const rec of recyclers) {
        rec.ring.rotation.z = elapsed * 0.6;
        (rec.beacon.material as THREE.MeshBasicMaterial).opacity = 0.08 + nightAmt * 0.12;
      }
      for (const b of safeBeacons) {
        b.visible = showSafeBeacons;
        if (showSafeBeacons) b.rotation.y = elapsed * 1.2;
      }
      helipad.lights.forEach((l, idx) => {
        const pulse = rescueActive ? (Math.sin(elapsed * 8 + idx) > 0 ? '#22d3ee' : '#10b981') : '#fbbf24';
        (l.material as THREE.MeshBasicMaterial).color.set(pulse);
      });

      // Ocean wave motion & tsunami retreat
      ocean.position.z = THREE.MathUtils.damp(ocean.position.z, oceanZOffset, 1.5, dt);
      oceanMat.color.set('#0e7fa6').lerp(new THREE.Color('#0284c7'), cleanBlend * 0.3).lerp(new THREE.Color('#1e293b'), stormFactor * 0.45);
      const op = oceanGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < op.count; i++) {
        const ox = op.getX(i);
        const oz = op.getZ(i);
        op.setY(i, Math.sin(ox * 0.055 + elapsed * 1.5) * 0.35 + Math.cos(oz * 0.06 + elapsed * 1.2) * 0.28);
      }
      op.needsUpdate = true;

      // Palm sway
      for (let i = 0; i < palmCrowns.length; i++) {
        palmCrowns[i].rotation.z = Math.sin(elapsed * (1.2 + stormFactor * 2.8) + i * 0.9) * (0.045 + stormFactor * 0.09);
      }

      // Volcano smoke drifting upward
      const sp = volcanoSmoke.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < sp.count; i++) {
        let sy = sp.getY(i) + dt * 2.6;
        if (sy > 60) sy = 28;
        sp.setY(i, sy);
      }
      sp.needsUpdate = true;

      // Destructible props toppling smoothly when struck by the mythic monster
      for (const d of destructibles) {
        if (d.toppled && d.toppleProgress < 1) {
          d.toppleProgress = Math.min(1, d.toppleProgress + dt * 1.6);
          const ang = d.toppleProgress * d.toppleProgress * 1.48;
          d.group.rotation.z = -d.toppleDirX * ang;
          d.group.rotation.x = d.toppleDirZ * ang;
        }
      }

      // Swimming fish
      for (const f of fishList) {
        const a = elapsed * f.speed + f.phase;
        const nx = f.centerX + Math.cos(a) * f.radius;
        const nz = f.centerZ + Math.sin(a * 0.9) * (f.radius * 0.72);
        f.mesh.position.set(nx, f.y + Math.sin(elapsed * 2 + f.phase) * 0.08, nz);
        f.mesh.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a * 0.9) * 0.72);
      }

      // Clouds & Seagulls
      for (const c of clouds) {
        c.position.x += dt * (1.2 + stormFactor * 2.4);
        if (c.position.x > 210) c.position.x = -210;
      }
      for (const b of birds) {
        const a = elapsed * b.orbitSpeed + b.phase;
        const bx = b.cx + Math.cos(a) * b.orbitRadius;
        const bz = b.cz + Math.sin(a) * b.orbitRadius;
        b.group.position.set(bx, b.height + Math.sin(elapsed * 2 + b.phase) * 0.8, bz);
        b.group.rotation.y = -a;
        const flap = Math.sin(elapsed * 7.5 + b.phase) * 0.45;
        b.leftWing.rotation.z = flap;
        b.rightWing.rotation.z = -flap;
      }
    },
  };
}
