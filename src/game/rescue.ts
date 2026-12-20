import * as THREE from 'three';
import { HELIPAD_POS, groundHeightAt } from './terrain';

/**
 * Day 50 Rescue Helicopter cinematic actor — flies in from the bay,
 * descends onto the Rescue Coastline Helipad, and climbs skyward on departure.
 */
export class RescueHelicopter {
  public readonly group = new THREE.Group();
  public state: 'hidden' | 'approaching' | 'landed' | 'departing' = 'hidden';
  private mainRotor = new THREE.Group();
  private tailRotor = new THREE.Group();
  private navRed: THREE.Mesh;
  private navGreen: THREE.Mesh;
  private spotlightCone: THREE.Mesh;
  private timer = 0;

  constructor(scene: THREE.Scene) {
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3, metalness: 0.35 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.4 });
    const glassMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.12, metalness: 0.88 });
    const metalMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.72 });

    // Fuselage
    const hull = new THREE.Mesh(new THREE.CapsuleGeometry(1.45, 3.8, 10, 14), bodyMat);
    hull.rotation.x = Math.PI / 2;
    this.group.add(hull);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.45, 4.2), stripeMat);
    stripe.position.y = -0.1;
    this.group.add(stripe);
    const cockpit = new THREE.Mesh(new THREE.SphereGeometry(1.36, 12, 10), glassMat);
    cockpit.scale.set(0.95, 0.85, 1.15);
    cockpit.position.set(0, 0.25, 2.1);
    this.group.add(cockpit);

    // Tail boom & vertical fin
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.56, 5.2, 8), bodyMat);
    boom.rotation.x = Math.PI / 2;
    boom.position.set(0, 0.35, -4.4);
    this.group.add(boom);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.0, 1.1), stripeMat);
    fin.position.set(0, 1.0, -6.7);
    this.group.add(fin);

    // Landing skids
    for (const sx of [-1.25, 1.25]) {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 4.8, 8), metalMat);
      skid.rotation.x = Math.PI / 2;
      skid.position.set(sx, -1.75, 0.2);
      this.group.add(skid);
      for (const sz of [-1.0, 1.4]) {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.9, 6), metalMat);
        strut.position.set(sx * 0.85, -1.35, sz);
        this.group.add(strut);
      }
    }

    // Main rotor
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.8, 8), metalMat);
    mast.position.set(0, 1.7, 0);
    this.group.add(mast);
    this.mainRotor.position.set(0, 2.15, 0);
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.06, 0.36), metalMat);
      b.rotation.y = (i / 4) * Math.PI * 2;
      this.mainRotor.add(b);
    }
    this.group.add(this.mainRotor);

    // Tail rotor
    this.tailRotor.position.set(0.28, 1.2, -6.8);
    const tb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.7, 0.22), stripeMat);
    this.tailRotor.add(tb);
    this.group.add(this.tailRotor);

    // Nav lights & sweeping searchlight cone
    this.navRed = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
    this.navRed.position.set(-1.55, -0.2, 0.6);
    this.navGreen = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), new THREE.MeshBasicMaterial({ color: '#22c55e' }));
    this.navGreen.position.set(1.55, -0.2, 0.6);
    this.group.add(this.navRed, this.navGreen);

    this.spotlightCone = new THREE.Mesh(
      new THREE.ConeGeometry(4.5, 18, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: '#fef08a', transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    this.spotlightCone.position.set(0, -10.5, 2.2);
    this.group.add(this.spotlightCone);

    this.group.visible = false;
    scene.add(this.group);
  }

  public summon(): void {
    if (this.state !== 'hidden') return;
    this.state = 'approaching';
    this.timer = 0;
    this.group.visible = true;
    this.group.position.set(HELIPAD_POS.x + 88, 42, HELIPAD_POS.z + 92);
  }

  public depart(): void {
    this.state = 'departing';
    this.timer = 0;
  }

  public reset(): void {
    this.state = 'hidden';
    this.group.visible = false;
  }

  public update(dt: number, elapsed: number): void {
    if (this.state === 'hidden') return;

    this.mainRotor.rotation.y += dt * 22;
    this.tailRotor.rotation.x += dt * 28;
    const blink = Math.sin(elapsed * 9) > 0;
    this.navRed.visible = blink;
    this.navGreen.visible = !blink;

    const padY = groundHeightAt(HELIPAD_POS.x, HELIPAD_POS.z) + 1.95;

    if (this.state === 'approaching') {
      this.timer += dt;
      const t = Math.min(1, this.timer / 9.5);
      const ease = 1 - Math.pow(1 - t, 3);
      this.group.position.set(
        THREE.MathUtils.lerp(HELIPAD_POS.x + 88, HELIPAD_POS.x, ease),
        THREE.MathUtils.lerp(42, padY, ease),
        THREE.MathUtils.lerp(HELIPAD_POS.z + 92, HELIPAD_POS.z, ease),
      );
      this.group.rotation.y = Math.atan2(-88, -92) + Math.PI;
      this.spotlightCone.visible = t < 0.92;
      if (t >= 1) this.state = 'landed';
    } else if (this.state === 'landed') {
      this.spotlightCone.visible = false;
      this.group.position.y = padY + Math.sin(elapsed * 1.4) * 0.04;
    } else if (this.state === 'departing') {
      this.timer += dt;
      this.group.position.y += dt * (4 + this.timer * 3.5);
      this.group.position.z += dt * (5 + this.timer * 4.5);
      this.group.position.x += dt * 3;
      this.group.rotation.x = -0.14;
    }
  }
}
