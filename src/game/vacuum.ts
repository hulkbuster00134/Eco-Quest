import * as THREE from 'three';
import { EQUIPMENT_LEVELS } from './data';
import { createGaugeTexture, createSoftGlowTexture } from './textures';

/**
 * First-person viewmodel that visibly transforms across ALL 9 sequential tiers:
 * 1: Bare gloved hands (manual scoop)
 * 2: Mechanical claw pickup grabber
 * 3-4: Handheld / electric industrial vacuums
 * 5: Pressurized backpack vac with dual hose indicator
 * 6: Dual-suction twin vortex vac
 * 7: Motorised eco-cart hood / front bumper intake
 * 8: Autonomous hovering cleaning robot companion
 * 9: Ultimate triple-vortex island harvester + eco-drone + armored bumper
 */
export class VacuumViewModel {
  public readonly root = new THREE.Group();
  public readonly nozzleAnchor = new THREE.Object3D();
  public readonly droneGroup = new THREE.Group();

  private rigGroup = new THREE.Group();
  private handsOnlyGroup = new THREE.Group();
  private grabberGroup = new THREE.Group();
  private machineGroup = new THREE.Group();
  private vehicleHoodGroup = new THREE.Group();
  private barrelGroup = new THREE.Group();

  private bodyMat: THREE.MeshStandardMaterial;
  private accentMat: THREE.MeshStandardMaterial;
  private chromeMat: THREE.MeshStandardMaterial;
  private darkMat: THREE.MeshStandardMaterial;
  private gloveMat: THREE.MeshStandardMaterial;
  private glowRingMat: THREE.MeshBasicMaterial;
  private coneMat: THREE.MeshBasicMaterial;
  private canisterFillMesh: THREE.Mesh;
  private canisterFillMat: THREE.MeshStandardMaterial;
  private vortexRings: THREE.Mesh[] = [];
  private streamGeo: THREE.BufferGeometry;
  private streamMat: THREE.PointsMaterial;
  private streamPoints: THREE.Points;
  private streamData: Array<{ t: number; angle: number; radius: number; speed: number }> = [];
  private turbineMesh: THREE.Mesh;
  private nozzleLight: THREE.PointLight;
  private energyCone: THREE.Mesh;
  private pulseFlash: THREE.Mesh;
  private pulseFlashTimer = 0;

  private grabClawL: THREE.Mesh;
  private grabClawR: THREE.Mesh;
  private bareLeft: THREE.Group;
  private bareRight: THREE.Group;

  private currentLevel = 1;
  private pulseTime = 0;
  private activeBlend = 0;
  private disposables: Array<{ dispose: () => void }> = [];

  constructor(camera: THREE.PerspectiveCamera, scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    this.root.position.set(0.38, -0.34, -0.62);
    this.root.rotation.set(0.05, -0.1, 0.02);
    this.root.add(this.rigGroup);
    camera.add(this.root);

    const gaugeTex = createGaugeTexture(renderer);
    const glowTex = createSoftGlowTexture();
    this.disposables.push(gaugeTex, glowTex);

    this.bodyMat = new THREE.MeshStandardMaterial({ color: '#0f766e', roughness: 0.34, metalness: 0.28 });
    this.accentMat = new THREE.MeshStandardMaterial({ color: '#34d399', emissive: '#059669', emissiveIntensity: 0.7, roughness: 0.25, metalness: 0.45 });
    this.chromeMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.18, metalness: 0.92 });
    this.darkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.68, metalness: 0.25 });
    this.gloveMat = new THREE.MeshStandardMaterial({ color: '#0f766e', roughness: 0.78, metalness: 0.06 });

    // --- TIER 1: Bare gloved hands ---
    this.bareLeft = new THREE.Group();
    const blArm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 0.38, 10), this.gloveMat);
    blArm.rotation.x = Math.PI / 2 - 0.3;
    this.bareLeft.add(blArm);
    const blPalm = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), this.gloveMat);
    blPalm.scale.set(1.1, 0.65, 1.3);
    blPalm.position.set(0, 0.06, -0.2);
    this.bareLeft.add(blPalm);
    this.bareLeft.position.set(-0.62, -0.08, 0.08);
    this.bareLeft.rotation.y = 0.22;

    this.bareRight = new THREE.Group();
    const brArm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 0.38, 10), this.gloveMat);
    brArm.rotation.x = Math.PI / 2 - 0.3;
    this.bareRight.add(brArm);
    const brPalm = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), this.gloveMat);
    brPalm.scale.set(1.1, 0.65, 1.3);
    brPalm.position.set(0, 0.06, -0.2);
    this.bareRight.add(brPalm);
    this.bareRight.position.set(-0.08, -0.08, 0.06);
    this.bareRight.rotation.y = -0.18;
    this.handsOnlyGroup.add(this.bareLeft, this.bareRight);
    this.rigGroup.add(this.handsOnlyGroup);

    // --- TIER 2: Mechanical Pickup Claw Grabber ---
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.92, 10), this.chromeMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, 0.02, -0.22);
    this.grabberGroup.add(shaft);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.16), this.bodyMat);
    grip.position.set(0, -0.03, 0.24);
    this.grabberGroup.add(grip);
    this.grabClawL = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.05, 0.24), this.accentMat);
    this.grabClawL.position.set(-0.08, 0.02, -0.76);
    this.grabClawR = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.05, 0.24), this.accentMat);
    this.grabClawR.position.set(0.08, 0.02, -0.76);
    this.grabberGroup.add(this.grabClawL, this.grabClawR);
    this.rigGroup.add(this.grabberGroup);

    // --- TIERS 3–9: Industrial Vacuum Machine Chassis ---
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.21, 0.52), this.bodyMat);
    housing.position.set(0, 0.02, 0.08);
    this.machineGroup.add(housing);
    const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.42, 14), this.bodyMat);
    cowl.rotation.x = Math.PI / 2;
    cowl.position.set(0, 0.12, 0.1);
    this.machineGroup.add(cowl);
    for (const sx of [-0.125, 0.125]) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.1, 0.28), this.darkMat);
      vent.position.set(sx, 0.03, 0.12);
      this.machineGroup.add(vent);
    }

    const canisterGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.105, 0.26, 16),
      new THREE.MeshPhysicalMaterial({ color: '#e0f2fe', roughness: 0.08, transparent: true, opacity: 0.32, depthWrite: false }),
    );
    canisterGlass.position.set(0, 0.16, 0.22);
    canisterGlass.renderOrder = 3;
    this.machineGroup.add(canisterGlass);

    this.canisterFillMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.72 });
    this.canisterFillMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.23, 14), this.canisterFillMat);
    this.canisterFillMesh.position.set(0, 0.055, 0.22);
    this.canisterFillMesh.scale.y = 0.05;
    this.machineGroup.add(this.canisterFillMesh);

    const capRing = new THREE.Mesh(new THREE.TorusGeometry(0.106, 0.015, 8, 20), this.accentMat);
    capRing.rotation.x = Math.PI / 2;
    capRing.position.set(0, 0.29, 0.22);
    this.machineGroup.add(capRing);

    const gaugeFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.064, 0.028, 16), this.chromeMat);
    gaugeFrame.rotation.x = Math.PI / 2 - 0.3;
    gaugeFrame.position.set(-0.04, 0.16, 0.37);
    this.machineGroup.add(gaugeFrame);
    const gaugeFace = new THREE.Mesh(new THREE.CircleGeometry(0.05, 18), new THREE.MeshBasicMaterial({ map: gaugeTex }));
    gaugeFace.rotation.x = -0.3;
    gaugeFace.position.set(-0.04, 0.165, 0.386);
    this.machineGroup.add(gaugeFace);

    this.turbineMesh = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.018, 6, 6), this.accentMat);
    this.turbineMesh.position.set(0.065, 0.07, 0.345);
    this.machineGroup.add(this.turbineMesh);

    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.02, 8, 14, Math.PI), this.darkMat);
    handle.position.set(0, 0.22, -0.02);
    handle.rotation.y = Math.PI / 2;
    this.machineGroup.add(handle);

    const rightHand = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.08, 6, 10), this.gloveMat);
    rightHand.rotation.z = 0.25;
    rightHand.position.set(0.09, -0.06, 0.2);
    this.machineGroup.add(rightHand);

    this.machineGroup.add(this.barrelGroup);
    this.rigGroup.add(this.machineGroup);

    // --- TIER 7 & 9: Motorised Eco-Vehicle Front Bumper Hood ---
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.12, 0.44), this.darkMat);
    hood.position.set(-0.34, -0.22, -0.28);
    this.vehicleHoodGroup.add(hood);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.05, 0.08), this.accentMat);
    bar.position.set(-0.34, -0.15, -0.5);
    this.vehicleHoodGroup.add(bar);
    this.rigGroup.add(this.vehicleHoodGroup);

    // Nozzle anchor & lighting
    this.nozzleAnchor.position.set(0, 0.04, -0.78);
    this.rigGroup.add(this.nozzleAnchor);
    this.nozzleLight = new THREE.PointLight('#22d3ee', 0, 6.5, 2);
    this.nozzleLight.position.set(0, 0.04, -0.82);
    this.rigGroup.add(this.nozzleLight);

    // Suction VFX Cone
    const coneGeo = new THREE.ConeGeometry(0.85, 2.5, 20, 1, true);
    coneGeo.rotateX(Math.PI / 2);
    this.coneMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    this.energyCone = new THREE.Mesh(coneGeo, this.coneMat);
    this.energyCone.position.set(0, 0.04, -1.98);
    this.rigGroup.add(this.energyCone);
    this.disposables.push(coneGeo, this.coneMat);

    // Defensive Stun Pulse flash ring (Q key)
    this.pulseFlash = new THREE.Mesh(
      new THREE.TorusGeometry(0.4, 0.06, 8, 28),
      new THREE.MeshBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.pulseFlash.position.set(-0.15, 0.04, -1.1);
    this.rigGroup.add(this.pulseFlash);

    // Suction Vortex Rings
    this.glowRingMat = new THREE.MeshBasicMaterial({ color: '#67e8f9', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.014, 8, 28), this.glowRingMat);
      ring.position.set(0, 0.04, -0.9 - i * 0.65);
      this.rigGroup.add(ring);
      this.vortexRings.push(ring);
    }

    // Inward stream particles
    const streamCount = 96;
    const sPos = new Float32Array(streamCount * 3);
    for (let i = 0; i < streamCount; i++) {
      this.streamData.push({ t: i / streamCount, angle: Math.random() * Math.PI * 2, radius: 0.25 + Math.random() * 0.95, speed: 0.8 + Math.random() * 1.15 });
    }
    this.streamGeo = new THREE.BufferGeometry();
    this.streamGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    this.streamMat = new THREE.PointsMaterial({ map: glowTex, color: '#7dd3fc', size: 0.16, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    this.streamPoints = new THREE.Points(this.streamGeo, this.streamMat);
    this.rigGroup.add(this.streamPoints);
    this.disposables.push(this.streamGeo, this.streamMat);

    this.buildDrone(scene);
    this.setLevel(1);
  }

  private buildDrone(scene: THREE.Scene): void {
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 14, 12),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.28, metalness: 0.45 }),
    );
    body.scale.set(1.2, 0.72, 1.2);
    this.droneGroup.add(body);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.06, 8, 22),
      new THREE.MeshStandardMaterial({ color: '#10b981', emissive: '#059669', emissiveIntensity: 0.85 }),
    );
    ring.rotation.x = Math.PI / 2;
    this.droneGroup.add(ring);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshBasicMaterial({ color: '#22d3ee' }));
    eye.position.set(0, 0.04, 0.48);
    this.droneGroup.add(eye);
    const suctionCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.95, 2.2, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: '#34d399', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    suctionCone.position.set(0, -1.25, 0);
    suctionCone.rotation.x = Math.PI;
    this.droneGroup.add(suctionCone);
    this.droneGroup.visible = false;
    scene.add(this.droneGroup);
  }

  private rebuildBarrels(count: number): void {
    while (this.barrelGroup.children.length > 0) this.barrelGroup.remove(this.barrelGroup.children[0]);
    const offsets = count === 1 ? [0] : count === 2 ? [-0.095, 0.095] : [-0.14, 0, 0.14];
    for (const ox of offsets) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.078, 0.56, 14), this.chromeMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(ox, 0.04, -0.36);
      this.barrelGroup.add(barrel);
      const flare = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.064, 0.17, 16), this.darkMat);
      flare.rotation.x = Math.PI / 2;
      flare.position.set(ox, 0.04, -0.68);
      this.barrelGroup.add(flare);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.014, 8, 22), this.accentMat);
      halo.position.set(ox, 0.04, -0.76);
      this.barrelGroup.add(halo);
    }
  }

  public triggerDefensivePulse(): void {
    this.pulseFlashTimer = 0.45;
  }

  public setLevel(level: number): void {
    this.currentLevel = level;
    const eq = EQUIPMENT_LEVELS[Math.max(0, Math.min(EQUIPMENT_LEVELS.length - 1, level - 1))];
    this.bodyMat.color.set(eq.bodyColor);
    this.accentMat.color.set(eq.accentColor);
    this.accentMat.emissive.set(eq.accentColor);
    this.glowRingMat.color.set(eq.accentColor);
    this.coneMat.color.set(eq.accentColor);
    this.streamMat.color.set(eq.accentColor);
    this.nozzleLight.color.set(eq.accentColor);

    this.handsOnlyGroup.visible = eq.mode === 'hands';
    this.grabberGroup.visible = eq.mode === 'grabber';
    this.machineGroup.visible = eq.mode !== 'hands' && eq.mode !== 'grabber';
    this.vehicleHoodGroup.visible = eq.hasVehicle;
    this.droneGroup.visible = eq.hasRobot;

    if (this.machineGroup.visible) {
      this.barrelGroup.scale.setScalar(eq.nozzleScale * 0.8 + 0.2);
      this.rebuildBarrels(eq.barrelCount);
    }
  }

  public update(
    dt: number,
    elapsed: number,
    active: boolean,
    pullingCount: number,
    fillRatio: number,
    moveSpeedRatio: number,
    playerPos: THREE.Vector3,
    playerYaw: number,
    hasRobot: boolean,
    disposalAnimating = false,
  ): void {
    this.pulseTime += dt;
    this.activeBlend = THREE.MathUtils.damp(this.activeBlend, active ? 1 : 0, 11, dt);

    const walkBobX = Math.sin(elapsed * 8.5) * 0.018 * moveSpeedRatio;
    const walkBobY = Math.abs(Math.cos(elapsed * 8.5)) * 0.022 * moveSpeedRatio;
    const idleY = Math.sin(elapsed * 1.9) * 0.008;
    const vibrate = (this.activeBlend * (this.currentLevel >= 3 ? 0.007 : 0.002)) + (disposalAnimating ? 0.01 : 0);

    const dumpDip = disposalAnimating ? -0.14 + Math.sin(elapsed * 16) * 0.04 : 0;
    const dumpTilt = disposalAnimating ? -0.48 + Math.sin(elapsed * 14) * 0.1 : 0;
    this.rigGroup.position.set(walkBobX + Math.sin(elapsed * 62) * vibrate, idleY + walkBobY + Math.cos(elapsed * 71) * vibrate + dumpDip, this.activeBlend * 0.03 - (disposalAnimating ? 0.08 : 0));
    this.rigGroup.rotation.x = THREE.MathUtils.damp(this.rigGroup.rotation.x, this.activeBlend * 0.025 + dumpTilt, 10, dt);

    // Tier 1 hands scooping / tossing motion
    if (this.handsOnlyGroup.visible) {
      const reach = (this.activeBlend * Math.sin(elapsed * 14) * 0.08) + (disposalAnimating ? Math.sin(elapsed * 16) * 0.11 : 0);
      this.bareLeft.position.z = 0.08 - this.activeBlend * 0.14 + reach;
      this.bareRight.position.z = 0.06 - this.activeBlend * 0.14 - reach;
    }

    // Tier 2 mechanical claw pinching motion
    if (this.grabberGroup.visible) {
      const pinch = this.activeBlend * (0.04 + Math.abs(Math.sin(elapsed * 12)) * 0.045);
      this.grabClawL.position.x = -0.09 + pinch;
      this.grabClawR.position.x = 0.09 - pinch;
    }

    // Machine gauge/canister/turbine
    if (this.machineGroup.visible) {
      this.turbineMesh.rotation.z += dt * (2.5 + this.activeBlend * 22);
      const cf = THREE.MathUtils.clamp(fillRatio, 0.03, 1);
      this.canisterFillMesh.scale.y = THREE.MathUtils.damp(this.canisterFillMesh.scale.y, cf, 6, dt);
      this.canisterFillMesh.position.y = 0.045 + this.canisterFillMesh.scale.y * 0.115;
      this.canisterFillMat.color.set(fillRatio >= 0.99 ? '#ef4444' : fillRatio >= 0.78 ? '#f59e0b' : '#38bdf8');
    }

    // Defensive Stun Pulse visual ring
    if (this.pulseFlashTimer > 0) {
      this.pulseFlashTimer = Math.max(0, this.pulseFlashTimer - dt);
      const p = 1 - this.pulseFlashTimer / 0.45;
      this.pulseFlash.scale.setScalar(1 + p * 6.5);
      (this.pulseFlash.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.85;
      this.pulseFlash.visible = true;
    } else {
      this.pulseFlash.visible = false;
    }

    // Suction VFX cone & vortex rings (scaled gentler for Tier 1 hands, full blast for vacuums!)
    const vfxMult = this.currentLevel === 1 ? 0.25 : this.currentLevel === 2 ? 0.45 : 1.0;
    this.coneMat.opacity = this.activeBlend * vfxMult * (0.14 + Math.min(0.1, pullingCount * 0.015));
    this.energyCone.visible = this.activeBlend > 0.02 && this.currentLevel >= 2;
    this.energyCone.rotation.z = elapsed * 2.5;
    this.nozzleLight.intensity = this.activeBlend * vfxMult * 3.2;

    this.glowRingMat.opacity = this.activeBlend * vfxMult * 0.65;
    for (let i = 0; i < this.vortexRings.length; i++) {
      const ring = this.vortexRings[i];
      ring.visible = this.activeBlend > 0.02;
      const phase = (this.pulseTime * 2.4 + i / this.vortexRings.length) % 1;
      ring.position.z = -THREE.MathUtils.lerp(3.2, 0.78, phase);
      ring.scale.setScalar(THREE.MathUtils.lerp(2.2, 0.34, phase) * (this.currentLevel === 1 ? 0.65 : 1));
      ring.rotation.z = elapsed * (i % 2 === 0 ? 4 : -4);
    }

    this.streamPoints.visible = this.activeBlend > 0.02;
    this.streamMat.opacity = this.activeBlend * vfxMult * 0.85;
    if (this.streamPoints.visible) {
      const sp = this.streamGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.streamData.length; i++) {
        const d = this.streamData[i];
        d.t = (d.t + dt * d.speed * (1.2 + this.activeBlend * 1.4)) % 1;
        const z = THREE.MathUtils.lerp(-4.2, -0.76, d.t);
        const r = d.radius * (1 - d.t * 0.86);
        const a = d.angle + d.t * 7.5 + elapsed * 3.2;
        sp.setXYZ(i, Math.cos(a) * r, 0.04 + Math.sin(a) * r * 0.85, z);
      }
      sp.needsUpdate = true;
    }

    // Autonomous Cleaning Robot Companion (Lv 8 & 9)
    this.droneGroup.visible = hasRobot;
    if (hasRobot) {
      const ox = playerPos.x + Math.sin(playerYaw + 0.9) * 3.6 + Math.cos(elapsed * 1.1) * 1.4;
      const oz = playerPos.z + Math.cos(playerYaw + 0.9) * 3.6 + Math.sin(elapsed * 1.1) * 1.4;
      const oy = playerPos.y + 0.8 + Math.sin(elapsed * 3.2) * 0.25;
      this.droneGroup.position.x = THREE.MathUtils.damp(this.droneGroup.position.x || ox, ox, 4, dt);
      this.droneGroup.position.y = THREE.MathUtils.damp(this.droneGroup.position.y || oy, oy, 4, dt);
      this.droneGroup.position.z = THREE.MathUtils.damp(this.droneGroup.position.z || oz, oz, 4, dt);
      this.droneGroup.rotation.y += dt * 1.6;
    }
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
