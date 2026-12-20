import * as THREE from 'three';
import {
  HELIPAD_INTERACT_RADIUS,
  HELIPAD_POS,
  PLAYER_START,
  RECYCLER_INTERACT_RADIUS,
  RECYCLER_POSITIONS,
  SHELTER_INTERACT_RADIUS,
  SHELTER_POS,
  SHELTER_POSITIONS,
  STATIC_COLLIDERS,
  isWalkableForPlayer,
  surfaceTypeAt,
  walkableHeightAt,
} from './terrain';
import type { ConsumableId, HubTab, SurfaceType } from './types';

const EYE_HEIGHT = 1.78;
const PLAYER_RADIUS = 0.6;
const GRAVITY = 26;
const JUMP_SPEED = 9.2;

export class FirstPersonPlayer {
  public readonly position = new THREE.Vector3();
  public yaw = PLAYER_START.yaw;
  public pitch = -0.14;
  public pointerLocked = false;
  public isVacuuming = false;
  public isSprintingNow = false;
  public currentSpeedRatio = 0;

  private vy = 0;
  private grounded = true;
  private keys = new Set<string>();
  private draggingLook = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private bobPhase = 0;
  private camera: THREE.PerspectiveCamera;
  private domElement: HTMLElement;
  private sensitivity = 1.0;
  private invertY = false;
  private active = false;

  private _forward = new THREE.Vector3();
  private _right = new THREE.Vector3();
  private _move = new THREE.Vector3();

  private onEscape?: () => void;
  private onInteract?: () => void;
  private onOpenHub?: (tab: HubTab) => void;
  private onPulse?: () => void;
  private onUseConsumable?: (id: ConsumableId) => void;
  private onUserInput?: () => void;

  constructor(
    camera: THREE.PerspectiveCamera,
    domElement: HTMLElement,
    callbacks: {
      onEscape?: () => void;
      onInteract?: () => void;
      onOpenHub?: (tab: HubTab) => void;
      onPulse?: () => void;
      onUseConsumable?: (id: ConsumableId) => void;
      onUserInput?: () => void;
    },
  ) {
    this.camera = camera;
    this.domElement = domElement;
    this.onEscape = callbacks.onEscape;
    this.onInteract = callbacks.onInteract;
    this.onOpenHub = callbacks.onOpenHub;
    this.onPulse = callbacks.onPulse;
    this.onUseConsumable = callbacks.onUseConsumable;
    this.onUserInput = callbacks.onUserInput;
    this.reset();
    this.bindEvents();
  }

  public reset(): void {
    const startH = walkableHeightAt(PLAYER_START.x, PLAYER_START.z);
    this.position.set(PLAYER_START.x, startH + EYE_HEIGHT, PLAYER_START.z);
    this.yaw = PLAYER_START.yaw;
    this.pitch = -0.14;
    this.vy = 0;
    this.grounded = true;
    this.isVacuuming = false;
    this.isSprintingNow = false;
    this.currentSpeedRatio = 0;
    this.applyCamera();
  }

  public teleportTo(x: number, z: number): void {
    const h = walkableHeightAt(x, z);
    this.position.set(x, h + EYE_HEIGHT, z);
    this.vy = 0;
    this.grounded = true;
    this.applyCamera();
  }

  public respawnAtShelter(): void {
    const sh = walkableHeightAt(SHELTER_POS.x, SHELTER_POS.z + 3.8);
    this.position.set(SHELTER_POS.x, sh + EYE_HEIGHT, SHELTER_POS.z + 3.8);
    this.vy = 0;
    this.grounded = true;
    this.applyCamera();
  }

  public setActive(active: boolean): void {
    this.active = active;
    if (!active) {
      this.keys.clear();
      this.isVacuuming = false;
      this.isSprintingNow = false;
      this.draggingLook = false;
    }
  }

  public setSettings(sensitivity: number, invertY: boolean): void {
    this.sensitivity = sensitivity;
    this.invertY = invertY;
  }

  public requestPointerLock(): void {
    try {
      if (document.pointerLockElement !== this.domElement && this.domElement.requestPointerLock) {
        const res = this.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') res.catch(() => {});
      }
    } catch {}
  }

  public exitPointerLock(): void {
    try {
      if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
    } catch {}
  }

  public getNearestRecyclerIndex(): number {
    for (let i = 0; i < RECYCLER_POSITIONS.length; i++) {
      const rp = RECYCLER_POSITIONS[i];
      if (Math.hypot(this.position.x - rp.x, this.position.z - rp.z) <= RECYCLER_INTERACT_RADIUS) {
        return i;
      }
    }
    return -1;
  }

  public isNearRecycler(): boolean {
    return this.getNearestRecyclerIndex() >= 0;
  }

  public isNearShelter(): boolean {
    return SHELTER_POSITIONS.some(
      (sp) => Math.hypot(this.position.x - sp.x, this.position.z - sp.z) <= SHELTER_INTERACT_RADIUS,
    );
  }

  public isNearHelipad(): boolean {
    return Math.hypot(this.position.x - HELIPAD_POS.x, this.position.z - HELIPAD_POS.z) <= HELIPAD_INTERACT_RADIUS;
  }

  public getSurfaceType(): SurfaceType {
    return surfaceTypeAt(this.position.x, this.position.z);
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.onUserInput?.();
    if (e.code === 'Escape') {
      this.onEscape?.();
      return;
    }
    if (!this.active) return;

    if (e.code === 'KeyE') return this.onInteract?.();
    if (e.code === 'KeyQ') return this.onPulse?.();
    if (e.code === 'KeyB' || e.code === 'Tab') {
      e.preventDefault();
      return this.onOpenHub?.('equipment');
    }
    if (e.code === 'KeyI') return this.onOpenHub?.('inventory');
    if (e.code === 'KeyP') return this.onOpenHub?.('pets');
    if (e.code === 'KeyM') return this.onOpenHub?.('campaign');
    if (e.code === 'Digit1') return this.onUseConsumable?.('coconut');
    if (e.code === 'Digit2') return this.onUseConsumable?.('medkit');
    if (e.code === 'Digit3') return this.onUseConsumable?.('battery_cell');
    if (e.code === 'Digit4') return this.onUseConsumable?.('flare');
    if (e.code === 'KeyF') this.isVacuuming = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    this.keys.add(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.code === 'KeyF') this.isVacuuming = false;
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (!this.active) return;
    const scale = 0.0023 * this.sensitivity;
    const ySign = this.invertY ? 1 : -1;
    if (this.pointerLocked) {
      this.yaw -= e.movementX * scale;
      this.pitch = THREE.MathUtils.clamp(this.pitch + e.movementY * scale * ySign, -1.25, 1.15);
    } else if (this.draggingLook) {
      const dx = e.clientX - this.lastDragX;
      const dy = e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.yaw -= dx * scale * 1.65;
      this.pitch = THREE.MathUtils.clamp(this.pitch + dy * scale * 1.65 * ySign, -1.25, 1.15);
    }
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (!this.active) return;
    this.onUserInput?.();
    if (e.button === 0) {
      this.isVacuuming = true;
      if (!this.pointerLocked) this.requestPointerLock();
    } else if (e.button === 2) {
      this.draggingLook = true;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) this.isVacuuming = false;
    else if (e.button === 2) this.draggingLook = false;
  };

  private handleContextMenu = (e: MouseEvent): void => {
    if (this.active) e.preventDefault();
  };

  private handlePointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.domElement;
    if (!this.pointerLocked && !this.draggingLook) this.isVacuuming = false;
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    this.domElement.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    this.domElement.addEventListener('contextmenu', this.handleContextMenu);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
  }

  public update(
    dt: number,
    baseMoveSpeed: number,
    canSprint: boolean,
    onStep?: (sprinting: boolean, surface: SurfaceType) => void,
    shakeAmt = 0,
  ): void {
    if (!this.active) return;

    const fwd =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const strafe =
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);

    this._forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this._right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    this._move.set(0, 0, 0);
    if (fwd !== 0) this._move.addScaledVector(this._forward, fwd);
    if (strafe !== 0) this._move.addScaledVector(this._right, strafe);

    const moving = this._move.lengthSq() > 0.001;
    const sprinting = canSprint && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && moving && fwd >= 0;
    this.isSprintingNow = sprinting;
    const surface = this.getSurfaceType();

    if (moving) {
      this._move.normalize();
      // Slight natural water drag when wading rivers/shoreline
      const surfaceMult = surface === 'water' ? 0.78 : surface === 'stone' ? 1.04 : 1.0;
      const speed = baseMoveSpeed * surfaceMult * (sprinting ? 1.52 : 1.0);
      const nextX = this.position.x + this._move.x * speed * dt;
      const nextZ = this.position.z + this._move.z * speed * dt;

      let rx = this.position.x;
      let rz = this.position.z;
      if (this.canStandAt(nextX, this.position.z)) rx = nextX;
      if (this.canStandAt(rx, nextZ)) rz = nextZ;
      this.position.x = rx;
      this.position.z = rz;
      this.currentSpeedRatio = THREE.MathUtils.damp(this.currentSpeedRatio, sprinting ? 1.3 : 0.9, 10, dt);
      this.bobPhase += dt * (sprinting ? 12.5 : 8.5);
      if (this.grounded) onStep?.(sprinting, surface);
    } else {
      this.currentSpeedRatio = THREE.MathUtils.damp(this.currentSpeedRatio, 0, 10, dt);
    }

    // Smooth push-out safeguard so the player never gets trapped inside rocks/trees
    for (let i = 0; i < STATIC_COLLIDERS.length; i++) {
      const c = STATIC_COLLIDERS[i];
      const dx = this.position.x - c.x;
      const dz = this.position.z - c.z;
      const dist = Math.hypot(dx, dz);
      const minD = c.radius + PLAYER_RADIUS - 0.06;
      if (dist > 0.001 && dist < minD) {
        this.position.x = c.x + (dx / dist) * (minD + 0.08);
        this.position.z = c.z + (dz / dist) * (minD + 0.08);
      }
    }

    if (this.keys.has('Space') && this.grounded) {
      this.vy = JUMP_SPEED;
      this.grounded = false;
    }

    const groundY = Math.max(walkableHeightAt(this.position.x, this.position.z), -0.45) + EYE_HEIGHT;
    this.vy -= GRAVITY * dt;
    this.position.y += this.vy * dt;
    if (this.position.y <= groundY) {
      this.position.y = groundY;
      this.vy = 0;
      this.grounded = true;
    }

    const targetFov = sprinting ? 72 : 66;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    this.applyCamera(shakeAmt);
  }

  private canStandAt(x: number, z: number): boolean {
    if (!isWalkableForPlayer(x, z)) return false;
    for (let i = 0; i < STATIC_COLLIDERS.length; i++) {
      const c = STATIC_COLLIDERS[i];
      if (Math.hypot(x - c.x, z - c.z) < c.radius + PLAYER_RADIUS) return false;
    }
    return true;
  }

  private applyCamera(shakeAmt = 0): void {
    const bobOffset = this.grounded ? Math.sin(this.bobPhase) * 0.045 * this.currentSpeedRatio : 0;
    const sx = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;
    const sy = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;
    this.camera.position.set(this.position.x + sx, this.position.y + bobOffset + sy, this.position.z);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
    this.camera.rotation.z = 0;
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    this.domElement.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    this.domElement.removeEventListener('contextmenu', this.handleContextMenu);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
  }
}
