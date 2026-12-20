import * as THREE from 'three';
import { PETS } from './data';
import { SHELTER_POSITIONS, WATER_LEVEL, groundHeightAt } from './terrain';
import { createBanditClothTexture, createMonsterScaleTexture, createWhaleSkinTexture } from './textures';
import type { PetId } from './types';

/**
 * Anatomically recognisable 3D Blue Whale using a LatheGeometry streamlined body,
 * rounded rostrum, curved jaw & throat pleats texture, pectoral flippers,
 * dorsal fin, and sculpted horizontal tail flukes.
 * Preserved from v2 and widened for the expanded open-world ocean!
 */
export class BlueWhaleEntity {
  public readonly group = new THREE.Group();
  public isBreaching = false;
  public breachProgress = 0;
  private tailPivot = new THREE.Group();
  private flipperL: THREE.Mesh;
  private flipperR: THREE.Mesh;
  private patrolAngle = 0;
  private splashEmitted = false;
  private nextCallTimer = 18;
  private disposables: Array<{ dispose: () => void }> = [];

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    const skinTex = createWhaleSkinTexture(renderer);
    this.disposables.push(skinTex);

    const skinMat = new THREE.MeshStandardMaterial({
      map: skinTex,
      roughness: 0.36,
      metalness: 0.08,
    });
    const finMat = new THREE.MeshStandardMaterial({
      color: '#46617d',
      roughness: 0.42,
      metalness: 0.06,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: '#223244',
      roughness: 0.65,
    });

    const profile = [
      new THREE.Vector2(0.02, -10.5),
      new THREE.Vector2(0.7, -8.5),
      new THREE.Vector2(1.4, -5.8),
      new THREE.Vector2(2.2, -2.5),
      new THREE.Vector2(2.55, 0.8),
      new THREE.Vector2(2.4, 3.8),
      new THREE.Vector2(1.9, 6.2),
      new THREE.Vector2(1.1, 7.9),
      new THREE.Vector2(0.02, 8.8),
    ];
    const bodyGeo = new THREE.LatheGeometry(profile, 22);
    bodyGeo.rotateX(Math.PI / 2);
    bodyGeo.scale(1.06, 0.82, 1.0);
    const body = new THREE.Mesh(bodyGeo, skinMat);
    body.castShadow = true;
    this.group.add(body);
    this.disposables.push(bodyGeo, skinMat);

    const jawGeo = new THREE.SphereGeometry(1.75, 16, 12, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5);
    jawGeo.scale(1.05, 0.58, 2.3);
    const jaw = new THREE.Mesh(jawGeo, new THREE.MeshStandardMaterial({ color: '#8fa9c2', roughness: 0.45 }));
    jaw.position.set(0, -0.45, 4.4);
    this.group.add(jaw);

    const mouthLine = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.09, 6, 18, Math.PI), darkMat);
    mouthLine.rotation.x = Math.PI / 2 + 0.12;
    mouthLine.scale.set(1.02, 1.65, 1);
    mouthLine.position.set(0, 0.06, 5.1);
    this.group.add(mouthLine);

    for (const sx of [-1.72, 1.72]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.1 }));
      eye.position.set(sx, 0.28, 4.4);
      this.group.add(eye);
    }

    const blow = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.85), finMat);
    blow.position.set(0, 1.82, 3.8);
    this.group.add(blow);

    const flipGeo = new THREE.ConeGeometry(0.85, 4.8, 8);
    flipGeo.scale(0.32, 1, 0.85);
    flipGeo.rotateZ(Math.PI / 2);
    this.flipperL = new THREE.Mesh(flipGeo, finMat);
    this.flipperL.position.set(-3.1, -0.45, 1.6);
    this.flipperL.rotation.y = 0.45;
    this.flipperR = new THREE.Mesh(flipGeo, finMat);
    this.flipperR.position.set(3.1, -0.45, 1.6);
    this.flipperR.rotation.y = -0.45;
    this.flipperR.scale.x = -1;
    this.group.add(this.flipperL, this.flipperR);

    const dorsalGeo = new THREE.ConeGeometry(0.5, 1.25, 6);
    dorsalGeo.scale(0.28, 1, 1.3);
    const dorsal = new THREE.Mesh(dorsalGeo, finMat);
    dorsal.position.set(0, 1.45, -4.6);
    dorsal.rotation.x = -0.45;
    this.group.add(dorsal);

    this.tailPivot.position.set(0, 0, -8.2);
    const peduncle = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.85, 2.8, 10), finMat);
    peduncle.rotation.x = Math.PI / 2;
    peduncle.position.set(0, 0, -1.3);
    this.tailPivot.add(peduncle);

    const flukeShape = new THREE.Shape();
    flukeShape.moveTo(0, 0);
    flukeShape.quadraticCurveTo(2.4, -0.4, 4.2, -1.7);
    flukeShape.quadraticCurveTo(2.2, -1.55, 0.15, -0.95);
    flukeShape.quadraticCurveTo(-2.2, -1.55, -4.2, -1.7);
    flukeShape.quadraticCurveTo(-2.4, -0.4, 0, 0);
    const flukeGeo = new THREE.ExtrudeGeometry(flukeShape, { depth: 0.24, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2 });
    flukeGeo.rotateX(Math.PI / 2);
    const fluke = new THREE.Mesh(flukeGeo, finMat);
    fluke.position.set(0, 0.12, -2.55);
    this.tailPivot.add(fluke);
    this.group.add(this.tailPivot);

    this.group.scale.setScalar(1.45);
    this.group.position.set(0, -1.2, 126);
    scene.add(this.group);
  }

  public startBreach(): void {
    this.isBreaching = true;
    this.breachProgress = 0;
    this.splashEmitted = false;
  }

  public update(
    dt: number,
    elapsed: number,
    onBreachSplash?: (x: number, z: number) => void,
    onWhaleCall?: () => void,
  ): void {
    this.tailPivot.rotation.x = Math.sin(elapsed * (this.isBreaching ? 5.2 : 2.1)) * 0.26;
    const finWave = Math.sin(elapsed * 1.4) * 0.12;
    this.flipperL.rotation.z = -0.25 + finWave;
    this.flipperR.rotation.z = 0.25 - finWave;

    this.nextCallTimer -= dt;
    if (this.nextCallTimer <= 0) {
      this.nextCallTimer = 28 + Math.random() * 24;
      onWhaleCall?.();
    }

    if (this.isBreaching) {
      this.breachProgress += dt / 8.5;
      const t = Math.min(1, this.breachProgress);
      const arc = Math.sin(t * Math.PI);
      const x = THREE.MathUtils.lerp(-58, 58, t);
      const z = 108 - Math.sin(t * Math.PI) * 14;
      const y = -6.0 + arc * 23.0;
      this.group.position.set(x, y, z);
      this.group.rotation.set(-Math.cos(t * Math.PI) * 0.65, Math.PI * 0.5, 0);
      if (t > 0.5 && !this.splashEmitted) {
        this.splashEmitted = true;
        onBreachSplash?.(x, z);
        onWhaleCall?.();
      }
      if (t >= 1) this.isBreaching = false;
      return;
    }

    // Wide sweeping ocean patrol off the expanded island coastline
    this.patrolAngle += dt * 0.085;
    const cx = Math.sin(this.patrolAngle) * 118;
    const cz = 128 + Math.cos(this.patrolAngle * 0.72) * 32;
    const bob = Math.sin(elapsed * 0.75) * 1.25 - 0.6;
    this.group.position.set(cx, WATER_LEVEL + bob, cz);
    const dx = Math.cos(this.patrolAngle) * 118 * 0.085;
    const dz = -Math.sin(this.patrolAngle * 0.72) * 32 * 0.061;
    this.group.rotation.set(Math.sin(elapsed * 0.75) * 0.05, Math.atan2(dx, dz), 0);
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}

export interface HostileActor {
  id: number;
  kind: 'bandit' | 'stalker';
  group: THREE.Group;
  spine: THREE.Group;
  head: THREE.Group;
  shoulderL: THREE.Group;
  shoulderR: THREE.Group;
  elbowL: THREE.Group;
  elbowR: THREE.Group;
  hipL: THREE.Group;
  hipR: THREE.Group;
  kneeL: THREE.Group;
  kneeR: THREE.Group;
  state: 'patrol' | 'chase' | 'search' | 'attack' | 'flee' | 'stunned';
  patrolX: number;
  patrolZ: number;
  lastKnownX: number;
  lastKnownZ: number;
  searchTimer: number;
  attackCooldown: number;
  attackAnim: number;
  stunTimer: number;
  active: boolean;
}

export class EnemyManager {
  public readonly actors: HostileActor[] = [];
  private disposables: Array<{ dispose: () => void }> = [];

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    const clothTex = createBanditClothTexture(renderer);
    this.disposables.push(clothTex);

    // 4 Articulated Jungle Bandits across village, jungle, river & eastern trails (group encounters!)
    const banditHomes = [
      { x: -64, z: -18 },
      { x: -56, z: -12 }, // pairs with village bandit
      { x: -24, z: 4 },
      { x: 46, z: -6 },
    ];
    banditHomes.forEach((home, idx) => {
      const b = this.buildArticulatedBandit(idx, clothTex);
      b.patrolX = home.x;
      b.patrolZ = home.z;
      b.group.position.set(home.x, groundHeightAt(home.x, home.z), home.z);
      scene.add(b.group);
      this.actors.push(b);
    });

    // 3 Articulated Night Stalkers patrolling dark jungle, ruins & riverbanks
    const stalkerHomes = [
      { x: -42, z: -48 },
      { x: 18, z: -38 },
      { x: -16, z: -18 },
    ];
    stalkerHomes.forEach((home, idx) => {
      const s = this.buildArticulatedStalker(idx + 10);
      s.patrolX = home.x;
      s.patrolZ = home.z;
      s.group.position.set(home.x, groundHeightAt(home.x, home.z), home.z);
      s.group.visible = false;
      scene.add(s.group);
      this.actors.push(s);
    });
  }

  private buildArticulatedBandit(id: number, clothTex: THREE.CanvasTexture): HostileActor {
    const g = new THREE.Group();
    const shirt = new THREE.MeshStandardMaterial({ map: clothTex, roughness: 0.84 });
    const vest = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.78 });
    const pants = new THREE.MeshStandardMaterial({ color: '#27272a', roughness: 0.88 });
    const skin = new THREE.MeshStandardMaterial({ color: '#c89268', roughness: 0.68 });
    const dark = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.65 });
    const wood = new THREE.MeshStandardMaterial({ color: '#5c3c22', roughness: 0.9 });

    // Spine / torso hierarchy
    const spine = new THREE.Group();
    spine.position.y = 0.96;
    g.add(spine);

    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.28), pants);
    spine.add(pelvis);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.58, 0.34), shirt);
    chest.position.y = 0.38;
    chest.castShadow = true;
    spine.add(chest);

    const tacticalVest = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.42, 0.38), vest);
    tacticalVest.position.y = 0.36;
    spine.add(tacticalVest);

    const satchel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.22), new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.9 }));
    satchel.position.set(0, 0.34, -0.26);
    spine.add(satchel);

    // Sculpted Head with brow, nose, eyes, hair & bandana
    const head = new THREE.Group();
    head.position.set(0, 0.72, 0);
    spine.add(head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), skin);
    skull.scale.set(0.95, 1.08, 1.0);
    skull.position.y = 0.2;
    head.add(skull);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.22), dark); // bandana mask
    jaw.position.set(0, 0.11, 0.1);
    head.add(jaw);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 5), skin);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0.2, 0.21);
    head.add(nose);
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.14, 10), dark);
    hat.position.set(0, 0.35, -0.02);
    head.add(hat);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.18), dark);
    brim.position.set(0, 0.29, 0.16);
    head.add(brim);
    for (const ex of [-0.075, 0.075]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 6), new THREE.MeshBasicMaterial({ color: '#fef08a' }));
      eye.position.set(ex, 0.23, 0.185);
      head.add(eye);
    }

    // Articulated Arms (shoulder -> upper -> elbow -> forearm -> hand)
    const makeArm = (side: -1 | 1, withClub: boolean) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.36, 0.62, 0);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.072, 0.34, 8), shirt);
      upper.position.y = -0.17;
      shoulder.add(upper);
      const elbow = new THREE.Group();
      elbow.position.y = -0.34;
      const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.32, 8), skin);
      fore.position.y = -0.16;
      elbow.add(fore);
      if (withClub) {
        const club = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.03, 0.68, 7), wood);
        club.rotation.x = Math.PI / 2 - 0.35;
        club.position.set(0, -0.28, 0.28);
        elbow.add(club);
      }
      shoulder.add(elbow);
      spine.add(shoulder);
      return { shoulder, elbow };
    };
    const armL = makeArm(-1, false);
    const armR = makeArm(1, true);

    // Articulated Legs (hip -> thigh -> knee -> shin -> boot)
    const makeLeg = (side: -1 | 1) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.15, 0.88, 0);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.44, 8), pants);
      thigh.position.y = -0.22;
      hip.add(thigh);
      const knee = new THREE.Group();
      knee.position.y = -0.44;
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.07, 0.4, 8), pants);
      shin.position.y = -0.2;
      knee.add(shin);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.28), dark);
      boot.position.set(0, -0.41, 0.06);
      knee.add(boot);
      hip.add(knee);
      g.add(hip);
      return { hip, knee };
    };
    const legL = makeLeg(-1);
    const legR = makeLeg(1);

    return {
      id, kind: 'bandit', group: g, spine, head,
      shoulderL: armL.shoulder, shoulderR: armR.shoulder, elbowL: armL.elbow, elbowR: armR.elbow,
      hipL: legL.hip, hipR: legR.hip, kneeL: legL.knee, kneeR: legR.knee,
      state: 'patrol', patrolX: 0, patrolZ: 0, lastKnownX: 0, lastKnownZ: 0,
      searchTimer: 0, attackCooldown: 0, attackAnim: 0, stunTimer: 0, active: false,
    };
  }

  private buildArticulatedStalker(id: number): HostileActor {
    const g = new THREE.Group();
    const cloak = new THREE.MeshStandardMaterial({ color: '#0c1220', emissive: '#1e1b4b', emissiveIntensity: 0.45, roughness: 0.9 });
    const bone = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.72 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#fbbf24' });

    const spine = new THREE.Group();
    spine.position.y = 1.15;
    g.add(spine);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.92, 9), cloak);
    torso.position.y = 0.4;
    spine.add(torso);
    const mantle = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.45, 9), cloak);
    mantle.position.y = 0.72;
    spine.add(mantle);

    const head = new THREE.Group();
    head.position.set(0, 0.98, 0.08);
    spine.add(head);
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 9), cloak);
    hood.scale.set(0.92, 1.15, 1.12);
    hood.position.y = 0.14;
    head.add(hood);
    for (const sx of [-0.095, 0.095]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeMat);
      eye.position.set(sx, 0.16, 0.25);
      head.add(eye);
    }

    const makeArm = (side: -1 | 1) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.44, 0.75, 0.04);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.05, 0.56, 7), cloak);
      upper.position.y = -0.28;
      shoulder.add(upper);
      const elbow = new THREE.Group();
      elbow.position.y = -0.56;
      const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.025, 0.52, 7), bone);
      fore.position.y = -0.26;
      elbow.add(fore);
      shoulder.add(elbow);
      spine.add(shoulder);
      return { shoulder, elbow };
    };
    const armL = makeArm(-1);
    const armR = makeArm(1);

    const makeLeg = (side: -1 | 1) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.18, 1.0, 0);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.52, 7), cloak);
      thigh.position.y = -0.26;
      hip.add(thigh);
      const knee = new THREE.Group();
      knee.position.y = -0.52;
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.04, 0.5, 7), cloak);
      shin.position.y = -0.25;
      knee.add(shin);
      hip.add(knee);
      g.add(hip);
      return { hip, knee };
    };
    const legL = makeLeg(-1);
    const legR = makeLeg(1);

    return {
      id, kind: 'stalker', group: g, spine, head,
      shoulderL: armL.shoulder, shoulderR: armR.shoulder, elbowL: armL.elbow, elbowR: armR.elbow,
      hipL: legL.hip, hipR: legR.hip, kneeL: legL.knee, kneeR: legR.knee,
      state: 'patrol', patrolX: 0, patrolZ: 0, lastKnownX: 0, lastKnownZ: 0,
      searchTimer: 0, attackCooldown: 0, attackAnim: 0, stunTimer: 0, active: false,
    };
  }

  public stunNearby(playerPos: THREE.Vector3, radius: number): number {
    let stunned = 0;
    for (const a of this.actors) {
      if (!a.group.visible) continue;
      const d = Math.hypot(a.group.position.x - playerPos.x, a.group.position.z - playerPos.z);
      if (d <= radius) {
        a.state = 'flee';
        a.stunTimer = 6.5;
        stunned++;
      }
    }
    return stunned;
  }

  public summonAmbush(kind: 'bandit' | 'stalker', playerPos: THREE.Vector3): void {
    // Group encounter for bandits when day >= 6
    const candidates = this.actors.filter((x) => x.kind === kind).slice(0, kind === 'bandit' ? 2 : 1);
    candidates.forEach((a, idx) => {
      const ang = Math.random() * Math.PI * 2 + idx * 0.9;
      const tx = THREE.MathUtils.clamp(playerPos.x + Math.cos(ang) * (18 + idx * 5), -110, 110);
      const tz = THREE.MathUtils.clamp(playerPos.z + Math.sin(ang) * (18 + idx * 5), -78, 56);
      a.group.position.set(tx, groundHeightAt(tx, tz), tz);
      a.group.visible = true;
      a.active = true;
      a.state = 'chase';
      a.lastKnownX = playerPos.x;
      a.lastKnownZ = playerPos.z;
    });
  }

  public update(
    dt: number,
    elapsed: number,
    day: number,
    isNight: boolean,
    playerPos: THREE.Vector3,
    isPlaying: boolean,
    callbacks: {
      onHitPlayer: (kind: 'bandit' | 'stalker', dmg: number) => void;
    },
  ): void {
    const nearAnyShelter = SHELTER_POSITIONS.some(
      (s) => Math.hypot(playerPos.x - s.x, playerPos.z - s.z) < s.safeRadius,
    );

    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];
      const shouldShow =
        a.kind === 'bandit'
          ? day >= 2 || a.state === 'chase' || a.state === 'search' || a.state === 'flee'
          : isNight || a.state === 'chase' || a.state === 'search' || a.state === 'flee';

      a.group.visible = shouldShow;
      if (!shouldShow || !isPlaying) continue;

      if (a.attackCooldown > 0) a.attackCooldown -= dt;
      if (a.attackAnim > 0) a.attackAnim = Math.max(0, a.attackAnim - dt * 3.2);
      if (a.stunTimer > 0) {
        a.stunTimer -= dt;
        if (a.stunTimer <= 0) a.state = 'patrol';
      }

      const px = a.group.position.x;
      const pz = a.group.position.z;
      const dx = playerPos.x - px;
      const dz = playerPos.z - pz;
      const dist = Math.hypot(dx, dz) || 1;
      const detectRange = a.kind === 'bandit' ? 18 + Math.min(12, day * 0.28) : 20 + Math.min(14, day * 0.35);

      if (a.state !== 'flee') {
        if (nearAnyShelter && a.kind === 'stalker') {
          a.state = 'flee';
          a.stunTimer = 3.5;
        } else if (dist < detectRange && !nearAnyShelter) {
          a.state = 'chase';
          a.lastKnownX = playerPos.x;
          a.lastKnownZ = playerPos.z;
          // Group alert: nearby allies join chase!
          if (a.kind === 'bandit') {
            for (const ally of this.actors) {
              if (ally.kind === 'bandit' && ally.id !== a.id && ally.state === 'patrol') {
                if (Math.hypot(ally.group.position.x - px, ally.group.position.z - pz) < 22) {
                  ally.state = 'chase';
                  ally.lastKnownX = playerPos.x;
                  ally.lastKnownZ = playerPos.z;
                }
              }
            }
          }
        } else if (a.state === 'chase') {
          // Player broke range -> transition to SEARCH state at last known position!
          a.state = 'search';
          a.searchTimer = 5.5;
        } else if (a.state === 'search') {
          a.searchTimer -= dt;
          if (a.searchTimer <= 0) a.state = 'patrol';
        }
      }

      let moveX = 0;
      let moveZ = 0;
      let speed = 2.8;
      if (a.state === 'chase') {
        speed = a.kind === 'bandit' ? 5.6 + Math.min(2.2, day * 0.045) : 4.8 + Math.min(2.4, day * 0.05);
        moveX = dx / dist;
        moveZ = dz / dist;
        if (dist < 2.5 && a.attackCooldown <= 0) {
          a.attackCooldown = 2.2;
          a.attackAnim = 1.0;
          callbacks.onHitPlayer(a.kind, a.kind === 'bandit' ? 9 : 14);
        }
      } else if (a.state === 'search') {
        speed = 3.6;
        const sdx = a.lastKnownX - px;
        const sdz = a.lastKnownZ - pz;
        const sDist = Math.hypot(sdx, sdz);
        if (sDist > 1.8) {
          moveX = sdx / sDist;
          moveZ = sdz / sDist;
        } else {
          a.head.rotation.y = Math.sin(elapsed * 2.8 + i) * 0.65; // looking around
        }
      } else if (a.state === 'flee') {
        speed = 8.4;
        moveX = -dx / dist;
        moveZ = -dz / dist;
      } else {
        const tx = a.patrolX + Math.cos(elapsed * 0.32 + i * 2) * 14;
        const tz = a.patrolZ + Math.sin(elapsed * 0.32 + i * 2) * 14;
        const pdx = tx - px;
        const pdz = tz - pz;
        const pdist = Math.hypot(pdx, pdz) || 1;
        moveX = pdx / pdist;
        moveZ = pdz / pdist;
      }

      const moving = Math.hypot(moveX, moveZ) > 0.05;
      const nx = THREE.MathUtils.clamp(px + moveX * speed * dt, -135, 135);
      const nz = THREE.MathUtils.clamp(pz + moveZ * speed * dt, -96, 68);
      const gy = Math.max(groundHeightAt(nx, nz), 0.15);
      a.group.position.set(nx, gy + (a.kind === 'stalker' ? Math.sin(elapsed * 3.2 + i) * 0.16 : 0), nz);
      if (moving) a.group.rotation.y = Math.atan2(moveX, moveZ);

      // Articulated skeletal animation cycle
      const runFreq = a.state === 'chase' || a.state === 'flee' ? 11.5 : 5.8;
      const amp = moving ? (a.state === 'patrol' || a.state === 'search' ? 0.38 : 0.78) : 0.06;
      const swing = Math.sin(elapsed * runFreq + i * 1.4) * amp;

      a.spine.rotation.x = a.state === 'chase' ? 0.18 : a.state === 'flee' ? 0.24 : Math.sin(elapsed * 2 + i) * 0.04;
      a.hipL.rotation.x = swing;
      a.hipR.rotation.x = -swing;
      a.kneeL.rotation.x = Math.max(0, -swing * 0.7);
      a.kneeR.rotation.x = Math.max(0, swing * 0.7);

      if (a.attackAnim > 0) {
        a.shoulderR.rotation.x = -1.6 + (1 - a.attackAnim) * 2.1;
        a.elbowR.rotation.x = -0.35;
      } else {
        a.shoulderL.rotation.x = a.kind === 'stalker' ? -1.1 + swing * 0.25 : -swing;
        a.shoulderR.rotation.x = a.kind === 'stalker' ? -1.1 - swing * 0.25 : swing;
        a.elbowL.rotation.x = a.kind === 'stalker' ? -0.45 : -0.25 - Math.abs(swing) * 0.35;
        a.elbowR.rotation.x = a.kind === 'stalker' ? -0.45 : -0.25 - Math.abs(swing) * 0.35;
      }
      if (a.state !== 'search') a.head.rotation.y = 0;
    }
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}

/**
 * Rare, non-guaranteed Mythic Giant Reptilian Monster.
 * Appears only on a low per-session chance or manual debug trigger,
 * emerges near the volcano/mountains, shakes the ground, roars with hinged jaw,
 * topples destructible props, scatters debris, and retreats into the sea/mist.
 */
export class MythicMonsterEntity {
  public readonly group = new THREE.Group();
  public state: 'hidden' | 'emerging' | 'approaching' | 'retreating' = 'hidden';
  public hasSightedEver = false;
  public readonly canSpawnThisSession: boolean;

  private jawPivot = new THREE.Group();
  private tailSegments: THREE.Group[] = [];
  private legL: THREE.Group;
  private legR: THREE.Group;
  private timer = 0;
  private stepAccum = 0;
  private roarCooldown = 0;
  private targetX = 0;
  private targetZ = 0;
  private disposables: Array<{ dispose: () => void }> = [];

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    // NOT guaranteed every game! ~18% natural chance during a campaign run
    this.canSpawnThisSession = Math.random() < 0.18;

    const scaleTex = createMonsterScaleTexture(renderer);
    this.disposables.push(scaleTex);
    const bodyMat = new THREE.MeshStandardMaterial({ map: scaleTex, roughness: 0.52, metalness: 0.15 });
    const spineMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.48 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });
    const toothMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.35 });

    // Muscular hunched torso
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(3.4, 8.2, 8, 12), bodyMat);
    torso.position.set(0, 10.5, 0);
    torso.rotation.x = 0.32;
    this.group.add(torso);

    // Dorsal ridge spines along back
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.8 + (i % 2) * 0.9, 5), spineMat);
      sp.position.set(0, 15.2 - i * 0.9, -1.6 - i * 1.15);
      sp.rotation.x = -0.55;
      this.group.add(sp);
    }

    // Thick neck + broad reptilian head + hinged roaring jaw
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.8, 5.2, 10), bodyMat);
    neck.position.set(0, 15.6, 2.8);
    neck.rotation.x = 0.45;
    this.group.add(neck);

    const head = new THREE.Group();
    head.position.set(0, 18.0, 4.4);
    const cranium = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.3, 4.8), bodyMat);
    cranium.position.set(0, 0.5, 1.2);
    head.add(cranium);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.6, 3.2), bodyMat);
    snout.position.set(0, 0.25, 4.2);
    head.add(snout);
    for (const sx of [-1.45, 1.45]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 8), eyeMat);
      eye.position.set(sx, 0.85, 2.8);
      head.add(eye);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.2, 6), spineMat);
      horn.position.set(sx * 0.95, 2.2, 0.2);
      horn.rotation.x = -0.6;
      head.add(horn);
    }

    // Hinged lower jaw with teeth
    this.jawPivot.position.set(0, -0.35, 1.0);
    const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 4.6), bodyMat);
    lowerJaw.position.set(0, -0.25, 2.2);
    this.jawPivot.add(lowerJaw);
    for (let t = -1; t <= 1; t++) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.72, 4), toothMat);
      tooth.position.set(t * 0.75, 0.42, 4.0);
      this.jawPivot.add(tooth);
    }
    head.add(this.jawPivot);
    this.group.add(head);

    // Powerful articulated legs with claws
    const makeLeg = (sx: number) => {
      const lg = new THREE.Group();
      lg.position.set(sx, 8.2, 0);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.35, 5.4, 9), bodyMat);
      thigh.position.y = -2.2;
      lg.add(thigh);
      const calf = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.4, 4.4, 8), bodyMat);
      calf.position.set(0, -5.8, -0.4);
      lg.add(calf);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.2, 4.2), bodyMat);
      foot.position.set(0, -7.8, 0.9);
      lg.add(foot);
      this.group.add(lg);
      return lg;
    };
    this.legL = makeLeg(-3.2);
    this.legR = makeLeg(3.2);

    // Segmented whipping tail
    let parent: THREE.Object3D = this.group;
    for (let i = 0; i < 4; i++) {
      const seg = new THREE.Group();
      seg.position.set(0, i === 0 ? 7.2 : 0, i === 0 ? -4.2 : -4.2);
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(1.6 - i * 0.34, 2.0 - i * 0.36, 4.6, 8),
        bodyMat,
      );
      mesh.rotation.x = Math.PI / 2;
      mesh.position.z = -2.1;
      seg.add(mesh);
      parent.add(seg);
      this.tailSegments.push(seg);
      parent = seg;
    }

    this.group.visible = false;
    scene.add(this.group);
  }

  public triggerSighting(playerPos: THREE.Vector3): void {
    this.state = 'emerging';
    this.hasSightedEver = true;
    this.timer = 0;
    this.roarCooldown = 1.2;
    this.targetX = playerPos.x;
    this.targetZ = playerPos.z;
    // Emerge dramatically from northern volcano/mountain flank
    this.group.position.set(62, Math.max(2, groundHeightAt(62, -62)), -62);
    this.group.visible = true;
  }

  public update(
    dt: number,
    elapsed: number,
    callbacks: {
      onRoar: () => void;
      onStomp: (shake: number) => void;
      onToppleNear: (x: number, z: number, radius: number) => void;
      onScatterWaste: (count: number, x: number, z: number, spread: number) => void;
    },
  ): void {
    if (this.state === 'hidden') return;
    this.timer += dt;
    this.roarCooldown = Math.max(0, this.roarCooldown - dt);

    // Tail whip & jaw breathing
    this.tailSegments.forEach((seg, idx) => {
      seg.rotation.y = Math.sin(elapsed * 2.2 - idx * 0.7) * (0.14 + idx * 0.05);
    });
    const roarOpen = this.roarCooldown > 0 ? Math.abs(Math.sin(elapsed * 9)) * 0.45 : 0.08 + Math.sin(elapsed * 1.8) * 0.04;
    this.jawPivot.rotation.x = roarOpen;

    let gx = this.group.position.x;
    let gz = this.group.position.z;
    if (this.state === 'emerging') {
      if (this.timer > 0.5 && this.roarCooldown <= 0) {
        this.roarCooldown = 2.8;
        callbacks.onRoar();
      }
      if (this.timer > 4.0) this.state = 'approaching';
    } else if (this.state === 'approaching') {
      const dx = this.targetX - gx;
      const dz = this.targetZ - gz;
      const dist = Math.hypot(dx, dz) || 1;
      gx += (dx / dist) * 6.5 * dt;
      gz += (dz / dist) * 6.5 * dt;
      this.group.rotation.y = Math.atan2(dx, dz);
      this.stepAccum += dt;
      if (this.stepAccum > 1.35) {
        this.stepAccum = 0;
        callbacks.onStomp(0.24);
        callbacks.onToppleNear(gx, gz, 18);
        callbacks.onScatterWaste(8, gx, gz, 16);
      }
      if (this.timer > 22 || dist < 24) {
        this.state = 'retreating';
        callbacks.onRoar();
      }
    } else if (this.state === 'retreating') {
      gx += 6.2 * dt;
      gz -= 6.8 * dt;
      this.group.rotation.y = Math.atan2(6.2, -6.8);
      if (this.timer > 36 || gz < -120) {
        this.state = 'hidden';
        this.group.visible = false;
        return;
      }
    }

    const walkSwing = Math.sin(elapsed * 2.8) * (this.state === 'emerging' ? 0.05 : 0.34);
    this.legL.rotation.x = walkSwing;
    this.legR.rotation.x = -walkSwing;
    const gy = Math.max(0, groundHeightAt(gx, gz));
    this.group.position.set(gx, gy, gz);
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}

export class PetCompanion {
  public readonly group = new THREE.Group();
  private currentPet: PetId | null = null;
  private glowLight: THREE.PointLight;

  constructor(scene: THREE.Scene) {
    this.glowLight = new THREE.PointLight('#67e8f9', 0, 12, 1.8);
    this.glowLight.position.y = 0.8;
    this.group.add(this.glowLight);
    this.group.visible = false;
    scene.add(this.group);
  }

  public setPet(petId: PetId | null): void {
    if (petId === this.currentPet) return;
    this.currentPet = petId;
    while (this.group.children.length > 1) this.group.remove(this.group.children[1]);
    if (!petId) {
      this.group.visible = false;
      this.glowLight.intensity = 0;
      return;
    }
    const def = PETS.find((p) => p.id === petId)!;
    const pMat = new THREE.MeshStandardMaterial({ color: def.primaryColor, roughness: 0.65 });
    const aMat = new THREE.MeshStandardMaterial({ color: def.accentColor, roughness: 0.5 });

    if (petId === 'bird') {
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), pMat);
      body.scale.set(0.9, 0.9, 1.3);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.38, 6), aMat);
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 0.04, 0.42);
      const wl = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 0.24), pMat);
      wl.position.set(-0.36, 0.08, 0);
      const wr = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 0.24), pMat);
      wr.position.set(0.36, 0.08, 0);
      this.group.add(body, beak, wl, wr);
    } else if (petId === 'crab') {
      const shell = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), pMat);
      shell.scale.set(1.25, 0.55, 0.95);
      shell.position.y = 0.25;
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), new THREE.MeshBasicMaterial({ color: '#67e8f9' }));
      glow.position.y = 0.36;
      this.group.add(shell, glow);
    } else {
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.45, 6, 10), pMat);
      body.rotation.x = petId === 'monkey' ? 0 : Math.PI / 2;
      body.position.y = petId === 'monkey' ? 0.52 : 0.42;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), pMat);
      head.position.set(0, petId === 'monkey' ? 0.98 : 0.68, petId === 'monkey' ? 0.05 : 0.35);
      const patch = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), aMat);
      patch.position.set(0, head.position.y - 0.04, head.position.z + 0.16);
      this.group.add(body, head, patch);
    }
    this.glowLight.intensity = petId === 'crab' ? 2.4 : 0;
    this.group.visible = true;
  }

  public update(dt: number, elapsed: number, playerPos: THREE.Vector3, playerYaw: number): void {
    if (!this.currentPet) return;
    const tx = playerPos.x - Math.sin(playerYaw - 0.85) * 2.8;
    const tz = playerPos.z - Math.cos(playerYaw - 0.85) * 2.8;
    const gx = THREE.MathUtils.damp(this.group.position.x || tx, tx, 3.8, dt);
    const gz = THREE.MathUtils.damp(this.group.position.z || tz, tz, 3.8, dt);
    const groundY = Math.max(groundHeightAt(gx, gz), 0);
    const gy = this.currentPet === 'bird'
      ? groundY + 2.4 + Math.sin(elapsed * 4.5) * 0.28
      : groundY + Math.abs(Math.sin(elapsed * 7.5)) * 0.14;
    this.group.position.set(gx, gy, gz);
    this.group.rotation.y = Math.atan2(tx - gx, tz - gz);
  }
}
