import * as THREE from 'three';
import { WATER_LEVEL } from './terrain';
import type { ActiveChaosInfo, ChaosEventId, TsunamiStage } from './types';

/**
 * Upgraded Chaos Director featuring the 4-stage Tsunami Disaster System
 * (Warning → Preparation → Impact → Recovery), Thunderstorms, Volcano Eruptions,
 * Whale Breaches, Bandit Ambushes, and Night Stalker encounters.
 */
export class ChaosDirector {
  public readonly group = new THREE.Group();
  public activeEvent: ActiveChaosInfo | null = null;
  public stormFactor = 0;
  public shakeAmount = 0;
  public oceanZOffset = 0;
  public tsunamiStage: TsunamiStage = 'none';
  public showSafeBeacons = false;
  public inFloodDanger = false;

  private cooldown = 65;
  private eventTimer = 0;
  private eventProgress = 0;
  private spawnedLitter = false;
  private hitPlayerThisWave = false;
  private eventIndex = 0;
  private eventOrder: ChaosEventId[] = ['whale', 'bandit', 'storm', 'tsunami', 'volcano', 'stalker'];

  // Sculpted curved breaking Tsunami Wave crest (NOT a flat wall!)
  private waveGroup = new THREE.Group();
  private foamPoints: THREE.Points;
  private splashPoints: THREE.Points;
  private splashPos: Float32Array;
  private splashVel: Float32Array;
  private splashLife: Float32Array;

  // Storm Rain Streaks & Lightning Flash
  private rainPoints: THREE.Points;
  private rainPos: Float32Array;
  private readonly rainCount = 460;

  private disposables: Array<{ dispose: () => void }> = [];

  constructor(scene: THREE.Scene) {
    // --- Sculpted Breaking Tsunami Wave Crest ---
    const shape = new THREE.Shape();
    shape.moveTo(0, -1);
    shape.quadraticCurveTo(3.5, 4.8, 0.8, 7.6);
    shape.quadraticCurveTo(-0.8, 8.2, -1.6, 6.2); // curling crest lip!
    shape.quadraticCurveTo(-2.5, 3.0, -7.5, 2.2);
    shape.lineTo(-18, -1);
    shape.closePath();

    const waveGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 260,
      bevelEnabled: false,
      curveSegments: 14,
    });
    waveGeo.rotateY(Math.PI / 2);
    waveGeo.translate(-130, 0, 0);
    const waveMat = new THREE.MeshStandardMaterial({
      color: '#0369a1',
      emissive: '#0c4a6e',
      emissiveIntensity: 0.3,
      roughness: 0.16,
      metalness: 0.25,
      transparent: true,
      opacity: 0.86,
    });
    const waveMesh = new THREE.Mesh(waveGeo, waveMat);
    this.waveGroup.add(waveMesh);
    this.disposables.push(waveGeo, waveMat);

    // White sea-foam crest droplets along the wave curl
    const foamCount = 240;
    const foamPos = new Float32Array(foamCount * 3);
    for (let i = 0; i < foamCount; i++) {
      foamPos[i * 3] = (Math.random() - 0.5) * 124;
      foamPos[i * 3 + 1] = 5.4 + Math.random() * 3.0;
      foamPos[i * 3 + 2] = -2.2 + (Math.random() - 0.5) * 3.2;
    }
    const foamGeo = new THREE.BufferGeometry();
    foamGeo.setAttribute('position', new THREE.BufferAttribute(foamPos, 3));
    const foamMat = new THREE.PointsMaterial({ color: '#e0f2fe', size: 1.8, transparent: true, opacity: 0.9, depthWrite: false });
    this.foamPoints = new THREE.Points(foamGeo, foamMat);
    this.waveGroup.add(this.foamPoints);
    this.disposables.push(foamGeo, foamMat);
    this.waveGroup.visible = false;
    this.group.add(this.waveGroup);

    // Splash droplet burst pool (used by Whale & Tsunami!)
    const splashCount = 110;
    this.splashPos = new Float32Array(splashCount * 3);
    this.splashVel = new Float32Array(splashCount * 3);
    this.splashLife = new Float32Array(splashCount);
    for (let i = 0; i < splashCount; i++) this.splashPos[i * 3 + 1] = -999;
    const spGeo = new THREE.BufferGeometry();
    spGeo.setAttribute('position', new THREE.BufferAttribute(this.splashPos, 3));
    const spMat = new THREE.PointsMaterial({ color: '#e0f2fe', size: 1.15, transparent: true, opacity: 0.85, depthWrite: false });
    this.splashPoints = new THREE.Points(spGeo, spMat);
    this.splashPoints.frustumCulled = false;
    this.group.add(this.splashPoints);
    this.disposables.push(spGeo, spMat);

    // Rain particles
    this.rainPos = new Float32Array(this.rainCount * 3);
    for (let i = 0; i < this.rainCount; i++) {
      this.rainPos[i * 3] = (Math.random() - 0.5) * 60;
      this.rainPos[i * 3 + 1] = Math.random() * 28;
      this.rainPos[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
    const rMat = new THREE.PointsMaterial({ color: '#bae6fd', size: 0.24, transparent: true, opacity: 0.65, depthWrite: false });
    this.rainPoints = new THREE.Points(rGeo, rMat);
    this.rainPoints.visible = false;
    this.rainPoints.frustumCulled = false;
    this.group.add(this.rainPoints);
    this.disposables.push(rGeo, rMat);

    scene.add(this.group);
  }

  public emitSplash(x: number, y: number, z: number): void {
    for (let i = 0; i < this.splashLife.length; i++) {
      this.splashPos[i * 3] = x + (Math.random() - 0.5) * 8;
      this.splashPos[i * 3 + 1] = y + Math.random() * 2;
      this.splashPos[i * 3 + 2] = z + (Math.random() - 0.5) * 6;
      const a = Math.random() * Math.PI * 2;
      const spd = 4 + Math.random() * 10;
      this.splashVel[i * 3] = Math.cos(a) * spd;
      this.splashVel[i * 3 + 1] = 8 + Math.random() * 15;
      this.splashVel[i * 3 + 2] = Math.sin(a) * spd;
      this.splashLife[i] = 1.4 + Math.random() * 1.1;
    }
  }

  public trigger(
    id: ChaosEventId,
    onHorn: () => void,
    onNotify: (text: string) => void,
    onWhaleBreach?: () => void,
    onAmbush?: (kind: 'bandit' | 'stalker') => void,
  ): void {
    this.spawnedLitter = false;
    this.hitPlayerThisWave = false;
    this.eventProgress = 0;
    onHorn();

    switch (id) {
      case 'whale':
        this.eventTimer = 9;
        this.activeEvent = { id, title: 'Blue Whale Encounter', message: 'A giant Blue Whale is breaching in the bay!', timeLeft: 9 };
        onWhaleBreach?.();
        onNotify('Blue Whale spotted breaching off Sunset Cove!');
        break;
      case 'tsunami':
        this.eventTimer = 24;
        this.tsunamiStage = 'warning';
        this.showSafeBeacons = true;
        this.activeEvent = {
          id,
          title: 'Tsunami Warning',
          message: 'Ocean retreating! Evacuate uphill to green beacons!',
          timeLeft: 24,
          tsunamiStage: 'warning',
          safeElevationNeeded: 3.4,
        };
        onNotify('TSUNAMI WARNING! Run uphill to high ground!');
        break;
      case 'storm':
        this.eventTimer = 16;
        this.activeEvent = { id, title: 'Tropical Thunderstorm', message: 'Heavy rain and gusts sweeping across the island!', timeLeft: 16 };
        this.rainPoints.visible = true;
        onNotify('Thunderstorm rolling across the island!');
        break;
      case 'bandit':
        this.eventTimer = 12;
        this.activeEvent = { id, title: 'Bandit Ambush', message: 'Jungle bandits approaching! Press [Q] for defensive pulse!', timeLeft: 12 };
        onAmbush?.('bandit');
        onNotify('Jungle bandits spotted nearby! Use [Q] to scare them!');
        break;
      case 'stalker':
        this.eventTimer = 13;
        this.activeEvent = { id, title: 'Night Stalker Sighting', message: 'Glowing eyes in the mist! Retreat to the campfire or press [Q]!', timeLeft: 13 };
        onAmbush?.('stalker');
        onNotify('Night Stalker nearby! Head to Shelter light!');
        break;
      case 'volcano':
        this.eventTimer = 12;
        this.activeEvent = { id, title: 'Volcano Eruption', message: 'Tremors and ash falling from the crater!', timeLeft: 12 };
        onNotify('Volcano erupting! Expect falling debris!');
        break;
      case 'monster':
        this.eventTimer = 20;
        this.activeEvent = { id, title: 'Mythic Creature Sighting', message: 'Something massive is emerging near the volcanic ridge!', timeLeft: 20 };
        onNotify('The ground trembles... something colossal approaches!');
        break;
    }
  }

  public update(
    dt: number,
    elapsed: number,
    enabled: boolean,
    isPlaying: boolean,
    day: number,
    playerPos: THREE.Vector3,
    callbacks: {
      onSpawnLitter: (count: number, cx: number, cz: number, spread: number) => void;
      onWaveDamage: (dmg: number) => void;
      onHorn: () => void;
      onNotify: (text: string) => void;
      onEventSurvived: () => void;
      onWhaleBreach: () => void;
      onAmbush: (kind: 'bandit' | 'stalker') => void;
    },
  ): void {
    this.shakeAmount = THREE.MathUtils.damp(this.shakeAmount, 0, 5, dt);

    // Update splash droplets
    let splashAlive = false;
    for (let i = 0; i < this.splashLife.length; i++) {
      if (this.splashLife[i] <= 0) continue;
      splashAlive = true;
      this.splashLife[i] -= dt;
      if (this.splashLife[i] <= 0) {
        this.splashPos[i * 3 + 1] = -999;
        continue;
      }
      this.splashVel[i * 3 + 1] -= 20 * dt;
      this.splashPos[i * 3] += this.splashVel[i * 3] * dt;
      this.splashPos[i * 3 + 1] += this.splashVel[i * 3 + 1] * dt;
      this.splashPos[i * 3 + 2] += this.splashVel[i * 3 + 2] * dt;
    }
    if (splashAlive) this.splashPoints.geometry.attributes.position.needsUpdate = true;

    if (!this.activeEvent) {
      this.stormFactor = THREE.MathUtils.damp(this.stormFactor, 0, 2, dt);
      this.oceanZOffset = THREE.MathUtils.damp(this.oceanZOffset, 0, 1.8, dt);
      this.rainPoints.visible = false;
      this.waveGroup.visible = false;
      this.showSafeBeacons = false;
      this.inFloodDanger = false;
      this.tsunamiStage = 'none';

      if (enabled && isPlaying) {
        this.cooldown -= dt;
        if (this.cooldown <= 0) {
          // Difficulty scaling: events become slightly more frequent on later days
          this.cooldown = Math.max(32, 74 - day * 0.65) + Math.random() * 20;
          const next = this.eventOrder[this.eventIndex % this.eventOrder.length];
          this.eventIndex++;
          this.trigger(next, callbacks.onHorn, callbacks.onNotify, callbacks.onWhaleBreach, callbacks.onAmbush);
        }
      }
      return;
    }

    this.eventTimer -= dt;
    this.eventProgress += dt;
    this.activeEvent.timeLeft = Math.max(0, Math.ceil(this.eventTimer));

    switch (this.activeEvent.id) {
      case 'tsunami': {
        const p = this.eventProgress;
        if (p < 5) {
          // Stage 1: Warning — ocean retreats seaward!
          this.tsunamiStage = 'warning';
          this.oceanZOffset = 20;
          this.activeEvent.title = 'Tsunami Warning';
          this.activeEvent.message = 'Ocean retreating fast! Head uphill to green beacons!';
          this.inFloodDanger = playerPos.y - 1.78 < 3.4;
        } else if (p < 11) {
          // Stage 2: Preparation — countdown & beacons
          this.tsunamiStage = 'preparation';
          this.oceanZOffset = 24;
          this.activeEvent.title = 'Evacuate High Ground!';
          this.activeEvent.message = `Wave strikes in ${Math.max(1, Math.ceil(11 - p))}s — climb above 3.4m!`;
          this.inFloodDanger = playerPos.y - 1.78 < 3.4;
        } else if (p < 19) {
          // Stage 3: Impact — curved wave surges onto beach!
          this.tsunamiStage = 'impact';
          this.waveGroup.visible = true;
          this.oceanZOffset = 0;
          const wt = (p - 11) / 8;
          const wz = wt < 0.65 ? THREE.MathUtils.lerp(132, 34, wt / 0.65) : THREE.MathUtils.lerp(34, 128, (wt - 0.65) / 0.35);
          this.waveGroup.position.set(0, WATER_LEVEL + 0.1, wz);
          this.shakeAmount = 0.12;
          this.activeEvent.title = 'TSUNAMI IMPACT';
          this.activeEvent.message = 'Stay above the flood line until the wave recedes!';
          this.inFloodDanger = playerPos.y - 1.78 < 3.8;
          if (wt > 0.45 && !this.spawnedLitter) {
            this.spawnedLitter = true;
            this.emitSplash(0, WATER_LEVEL + 2, 56);
            callbacks.onSpawnLitter(28, 0, 52, 34);
          }
          if (wt > 0.35 && wt < 0.72 && this.inFloodDanger && !this.hitPlayerThisWave) {
            this.hitPlayerThisWave = true;
            callbacks.onWaveDamage(28);
          }
        } else {
          // Stage 4: Recovery
          this.tsunamiStage = 'recovery';
          this.waveGroup.visible = false;
          this.showSafeBeacons = false;
          this.inFloodDanger = false;
          this.activeEvent.title = 'Tsunami Receding';
          this.activeEvent.message = 'Safe to return and clean up freshly washed debris.';
        }
        this.activeEvent.tsunamiStage = this.tsunamiStage;
        break;
      }
      case 'storm': {
        this.stormFactor = THREE.MathUtils.damp(this.stormFactor, 0.88, 2.2, dt);
        const rp = this.rainPoints.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < this.rainCount; i++) {
          let y = rp.getY(i) - 34 * dt;
          if (y < 0) y = 26 + Math.random() * 6;
          rp.setXYZ(
            i,
            playerPos.x + ((rp.getX(i) - playerPos.x + 30 + 60) % 60) - 30 + dt * 2.5,
            y,
            playerPos.z + ((rp.getZ(i) - playerPos.z + 30 + 60) % 60) - 30,
          );
        }
        rp.needsUpdate = true;
        break;
      }
      case 'volcano': {
        this.shakeAmount = 0.055 + Math.sin(elapsed * 20) * 0.025;
        if (this.eventProgress > 3.5 && !this.spawnedLitter) {
          this.spawnedLitter = true;
          callbacks.onSpawnLitter(16, 4, -8, 16);
        }
        break;
      }
      default:
        break;
    }

    if (this.eventTimer <= 0) {
      this.activeEvent = null;
      this.waveGroup.visible = false;
      this.rainPoints.visible = false;
      this.showSafeBeacons = false;
      this.inFloodDanger = false;
      this.tsunamiStage = 'none';
      this.oceanZOffset = 0;
      callbacks.onEventSurvived();
    }
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
