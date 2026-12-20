import * as THREE from 'three';
import { GameAudio } from './audio';
import { ChaosDirector } from './chaos';
import { BlueWhaleEntity, EnemyManager, MythicMonsterEntity, PetCompanion } from './creatures';
import {
  CONSUMABLES,
  DEFAULT_SETTINGS,
  EQUIPMENT_LEVELS,
  ISLAND_REGIONS,
  MISSIONS,
  PETS,
  UPGRADE_SLOTS,
  WASTE_CATEGORY_MAP,
  createDefaultConsumables,
  createDefaultPetNames,
  createDefaultUpgradeLevels,
  createEmptyCategoryCounts,
  getDayBracket,
  getUpgradePrice,
} from './data';
import { createEnvironment, type EnvironmentRig } from './environment';
import { FirstPersonPlayer } from './player';
import { RescueHelicopter } from './rescue';
import {
  CAVE_POS,
  FOG_GRID_SIZE,
  FOG_WORLD_HALF,
  HELIPAD_POS,
  RECYCLER_POSITIONS,
  RUINS_POS,
  SAFE_HIGH_GROUNDS,
  SHELTER_POSITIONS,
  VILLAGE_HUTS,
  WATERFALL_POS,
  getRegionAt,
  getRegionName,
  walkableHeightAt,
} from './terrain';
import type {
  ChaosEventId,
  ConsumableId,
  GameMode,
  GameSettings,
  GameSnapshot,
  HubTab,
  MinimapEntity,
  MissionProgressInfo,
  PetId,
  RescueRequirementStatus,
  SaveDataV2,
  SaveDataV3,
  TimePhase,
  UpgradeSlotId,
  WasteCategoryId,
} from './types';
import { VacuumViewModel } from './vacuum';
import { WasteManager } from './waste';

const SAVE_KEY_V3 = 'eco_quest_save_v3';
const SAVE_KEY_V2 = 'eco_quest_save_v2';
const SAVE_KEY_V1 = 'eco_quest_save_v1';

const _lookDir = new THREE.Vector3();
const _nozzleWorld = new THREE.Vector3();
const _droneWorld = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class EcoQuestEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private env: EnvironmentRig;
  private waste: WasteManager;
  private player: FirstPersonPlayer;
  private vacuum: VacuumViewModel;
  private audio = new GameAudio();
  private chaos: ChaosDirector;
  private whale: BlueWhaleEntity;
  private enemies: EnemyManager;
  private monster: MythicMonsterEntity;
  private pet: PetCompanion;
  private rescueHeli: RescueHelicopter;

  private onSnapshot: (snap: GameSnapshot) => void;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private lastSnapshotTime = 0;
  private saveTimer = 0;
  private eerieTimer = 18;
  private monsterRollCooldown = 140;

  // Game mode & navigation
  private mode: GameMode = 'menu';
  private previousMode: GameMode = 'menu';
  private hubTab: HubTab = 'equipment';

  // Campaign & Time (1 full day ~150s at 1x speed)
  private day = 1;
  private timeOfDay = 0.22;
  private disastersSurvived = 0;
  private rescueCinematicTimer = 0;

  // Exploration Fog-of-War grid
  private exploredCells = new Set<number>();

  // Economy & Sequential Equipment Progression
  private coins = 0;
  private totalCoinsEarned = 0;
  private ecoPoints = 0;
  private ownedEquipmentLevels: number[] = [1];
  private equippedLevel = 1;
  private upgradeLevels: Record<UpgradeSlotId, number> = createDefaultUpgradeLevels();

  // Survival & Inventory
  private health = 100;
  private readonly maxHealth = 100;
  private stamina = 100;
  private readonly maxStamina = 100;
  private battery = 100;
  private pulseCooldown = 0;
  private consumables: Record<ConsumableId, number> = createDefaultConsumables();

  // Pets
  private adoptedPets: PetId[] = [];
  private activePet: PetId | null = null;
  private petNames: Record<PetId, string> = createDefaultPetNames();

  // Waste stats & Physical Disposal state
  private totalCollected = 0;
  private totalRecycled = 0;
  private totalWeightKg = 0;
  private carryingCount = 0;
  private carryingWeightKg = 0;
  private carryingValueCoins = 0;
  private carryingValueEco = 0;
  private categoryCounts = createEmptyCategoryCounts();

  private disposalActive = false;
  private disposalStationIdx = 0;
  private disposalSpawnRemaining = 0;
  private disposalSpawnTimer = 0;
  private disposalTotalItems = 0;
  private disposalPendingCoins = 0;
  private disposalPendingEco = 0;
  private disposalFullBonus = 0;
  private disposalPiecesLanded = 0;
  private disposalVisualPiecesTotal = 0;
  private recyclerLidOpen = [0, 0];

  private missionIndex = 0;
  private completedMissionReward: GameSnapshot['completedMissionReward'] = null;
  private toast: GameSnapshot['toast'] = null;
  private toastTimer = 0;
  private toastCounter = 0;
  private settings: GameSettings = { ...DEFAULT_SETTINGS };
  private hasSave = false;
  private lastFullWarnTime = 0;
  private vacuumPullingCount = 0;

  private contextLostHandler = (e: Event) => e.preventDefault();
  private resizeHandler = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  constructor(container: HTMLElement, onSnapshot: (snap: GameSnapshot) => void) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.isSoftwareGl = detectSoftwareGl();

    this.scene = new THREE.Scene();
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(66, w / h, 0.1, 680);
    this.scene.add(this.camera);

    this.renderer = new THREE.WebGLRenderer({ antialias: !this.isSoftwareGl, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.addEventListener('webglcontextlost', this.contextLostHandler);
    container.appendChild(this.renderer.domElement);

    // Modular 3D open-world systems
    this.env = createEnvironment(this.scene, this.renderer, this.isSoftwareGl);
    this.waste = new WasteManager(this.scene, 4800);
    this.vacuum = new VacuumViewModel(this.camera, this.scene, this.renderer);
    this.vacuum.root.visible = false;
    this.chaos = new ChaosDirector(this.scene);
    this.whale = new BlueWhaleEntity(this.scene, this.renderer);
    this.enemies = new EnemyManager(this.scene, this.renderer);
    this.monster = new MythicMonsterEntity(this.scene, this.renderer);
    this.pet = new PetCompanion(this.scene);
    this.rescueHeli = new RescueHelicopter(this.scene);

    this.player = new FirstPersonPlayer(this.camera, this.renderer.domElement, {
      onEscape: () => this.handleEscape(),
      onInteract: () => this.handleInteract(),
      onOpenHub: (tab) => this.toggleHub(tab),
      onPulse: () => this.triggerDefensivePulse(),
      onUseConsumable: (id) => this.useConsumable(id),
      onUserInput: () => this.audio.unlock(),
    });

    if (!this.isSoftwareGl) this.renderer.compile(this.scene, this.camera);

    this.revealFogAround(this.player.position.x, this.player.position.z, 2);
    this.hasSave = this.peekHasSave();
    this.loadSettingsOnly();
    this.audio.setSettings(this.settings.muted, this.settings.masterVolume);
    this.player.setSettings(this.settings.mouseSensitivity, this.settings.invertY);

    window.addEventListener('resize', this.resizeHandler);
    this.publishSnapshot();
    this.startLoop();
  }

  private getCurrentEquipment() {
    return EQUIPMENT_LEVELS[Math.max(0, Math.min(EQUIPMENT_LEVELS.length - 1, this.equippedLevel - 1))];
  }

  private getFearLevel(): number {
    return THREE.MathUtils.clamp((this.day - 1) / 42, 0, 1);
  }

  private getEffectiveStats() {
    const eq = this.getCurrentEquipment();
    const u = this.upgradeLevels;
    const pet = this.activePet;
    return {
      suctionRadius: eq.suctionRadius + (u.range - 1) * 1.0,
      suctionStrength: eq.suctionStrength + (u.power - 1) * 3.5,
      collectSpeed: eq.collectSpeed * (1 + (u.speed - 1) * 0.22) * (pet === 'monkey' ? 1.12 : 1),
      capacity: eq.capacity + (u.capacity - 1) * 35,
      moveSpeed: eq.moveSpeed + (u.movement - 1) * 0.55,
      batteryMax: eq.batteryMax + (u.battery - 1) * 24,
      batteryRegen: eq.batteryRegenPerSec * (pet === 'crab' ? 1.2 : 1),
      defence: Math.min(82, eq.defenceBonus + (u.defence - 1) * 6 + (pet === 'dog' ? 10 : 0)),
      coinMult: pet === 'bird' ? 1.15 : 1.0,
      staminaRegenMult: pet === 'cat' ? 1.25 : 1.0,
    };
  }

  private getRescueRequirements(): RescueRequirementStatus[] {
    const cleanPct = this.waste.getCleanlinessPct();
    const regions = this.waste.getRegionStats();
    const restoredCount = regions.filter((r) => r.cleanPct >= 60).length;
    const requiredRegions = 6;
    return [
      {
        id: 'day',
        label: 'Survive to Day 50',
        currentText: `Day ${this.day} / 50`,
        met: this.day >= 50,
      },
      {
        id: 'clean',
        label: 'Global island cleanliness ≥ 85%',
        currentText: `${cleanPct.toFixed(1)}% / 85%`,
        met: cleanPct >= 85,
      },
      {
        id: 'regions',
        label: `Restore ${requiredRegions} regions (≥ 60% clean)`,
        currentText: `${restoredCount} / ${requiredRegions}`,
        met: restoredCount >= requiredRegions,
      },
      {
        id: 'disasters',
        label: 'Survive island disasters (≥ 3)',
        currentText: `${this.disastersSurvived} / 3`,
        met: this.disastersSurvived >= 3,
      },
    ];
  }

  private areRescueRequirementsMet(): boolean {
    return this.getRescueRequirements().every((r) => r.met);
  }

  private revealFogAround(x: number, z: number, cellRadius = 2): void {
    const cx = Math.floor(((x + FOG_WORLD_HALF) / (FOG_WORLD_HALF * 2)) * FOG_GRID_SIZE);
    const cz = Math.floor(((z + FOG_WORLD_HALF) / (FOG_WORLD_HALF * 2)) * FOG_GRID_SIZE);
    for (let dx = -cellRadius; dx <= cellRadius; dx++) {
      for (let dz = -cellRadius; dz <= cellRadius; dz++) {
        if (dx * dx + dz * dz > cellRadius * cellRadius + 1) continue;
        const gx = cx + dx;
        const gz = cz + dz;
        if (gx >= 0 && gx < FOG_GRID_SIZE && gz >= 0 && gz < FOG_GRID_SIZE) {
          this.exploredCells.add(gz * FOG_GRID_SIZE + gx);
        }
      }
    }
  }

  private isShelterSafeFromEnemies(): boolean {
    for (const a of this.enemies.actors) {
      if (!a.group.visible) continue;
      if (Math.hypot(a.group.position.x - this.player.position.x, a.group.position.z - this.player.position.z) < 13) {
        return false;
      }
    }
    return true;
  }

  private getTimePhase(): TimePhase {
    const t = this.timeOfDay;
    if (t < 0.16) return 'Morning';
    if (t < 0.55) return 'Day';
    if (t < 0.72) return 'Sunset';
    return 'Night';
  }

  private getClockLabel(): string {
    const hoursFloat = (6 + this.timeOfDay * 24) % 24;
    const hh = Math.floor(hoursFloat);
    const mm = Math.floor((hoursFloat - hh) * 60);
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }

  private getNextBuyableLevel(): number | null {
    const maxOwned = Math.max(...this.ownedEquipmentLevels);
    return maxOwned < EQUIPMENT_LEVELS.length ? maxOwned + 1 : null;
  }

  private peekHasSave(): boolean {
    try {
      return !!(localStorage.getItem(SAVE_KEY_V3) || localStorage.getItem(SAVE_KEY_V2) || localStorage.getItem(SAVE_KEY_V1));
    } catch {
      return false;
    }
  }

  private loadSettingsOnly(): void {
    try {
      const raw = localStorage.getItem(SAVE_KEY_V3) || localStorage.getItem(SAVE_KEY_V2) || localStorage.getItem(SAVE_KEY_V1);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<SaveDataV3>;
      if (parsed.settings) this.settings = { ...DEFAULT_SETTINGS, ...parsed.settings };
    } catch {}
  }

  public saveGame(): void {
    try {
      const data: SaveDataV3 = {
        version: 3,
        day: this.day,
        timeOfDay: this.timeOfDay,
        disastersSurvived: this.disastersSurvived,
        coins: this.coins,
        totalCoinsEarned: this.totalCoinsEarned,
        ecoPoints: this.ecoPoints,
        ownedEquipmentLevels: [...this.ownedEquipmentLevels],
        equippedLevel: this.equippedLevel,
        upgradeLevels: { ...this.upgradeLevels },
        health: this.health,
        stamina: this.stamina,
        consumables: { ...this.consumables },
        adoptedPets: [...this.adoptedPets],
        activePet: this.activePet,
        petNames: { ...this.petNames },
        totalCollected: this.totalCollected,
        totalRecycled: this.totalRecycled,
        totalWeightKg: this.totalWeightKg,
        carryingCount: this.carryingCount,
        carryingWeightKg: this.carryingWeightKg,
        carryingValueCoins: this.carryingValueCoins,
        carryingValueEco: this.carryingValueEco,
        categoryCounts: { ...this.categoryCounts },
        missionIndex: this.missionIndex,
        cleanedIndices: this.waste.getCleanedCoreIndices(),
        exploredCells: Array.from(this.exploredCells),
        monsterSighted: this.monster.hasSightedEver,
        lastX: this.player.position.x,
        lastZ: this.player.position.z,
        settings: { ...this.settings },
      };
      localStorage.setItem(SAVE_KEY_V3, JSON.stringify(data));
      this.hasSave = true;
    } catch {}
  }

  public continueSavedGame(): void {
    this.audio.unlock();
    try {
      const rawV3 = localStorage.getItem(SAVE_KEY_V3);
      if (rawV3) {
        const d = JSON.parse(rawV3) as SaveDataV3;
        this.applySaveFields(d);
        this.exploredCells = new Set(Array.isArray(d.exploredCells) ? d.exploredCells : []);
        this.monster.hasSightedEver = !!d.monsterSighted;
        if (typeof d.lastX === 'number' && typeof d.lastZ === 'number') {
          this.player.teleportTo(d.lastX, d.lastZ);
        } else {
          this.player.reset();
        }
        this.revealFogAround(this.player.position.x, this.player.position.z, 2);
        this.setMode('playing');
        this.showToast(`Welcome back — Day ${this.day}!`, 'eco');
        return;
      }

      const rawV2 = localStorage.getItem(SAVE_KEY_V2);
      if (rawV2) {
        const d = JSON.parse(rawV2) as SaveDataV2;
        this.applySaveFields(d);
        this.exploredCells.clear();
        this.player.reset();
        this.revealFogAround(this.player.position.x, this.player.position.z, 2);
        this.setMode('playing');
        this.showToast(`Upgraded island to 3.0 — Day ${this.day}!`, 'eco');
        this.saveGame();
        return;
      }

      const rawV1 = localStorage.getItem(SAVE_KEY_V1);
      if (rawV1) {
        const d = JSON.parse(rawV1) as { coins?: number; ecoPoints?: number; equipmentLevel?: number; totalCollected?: number; totalRecycled?: number; totalWeightKg?: number; cleanedIndices?: number[] };
        this.startNewGame();
        this.coins = d.coins ?? 0;
        this.totalCoinsEarned = this.coins;
        this.ecoPoints = d.ecoPoints ?? 0;
        const lv = Math.max(1, Math.min(EQUIPMENT_LEVELS.length, d.equipmentLevel ?? 1));
        this.ownedEquipmentLevels = Array.from({ length: lv }, (_, i) => i + 1);
        this.equippedLevel = lv;
        this.totalCollected = d.totalCollected ?? 0;
        this.totalRecycled = d.totalRecycled ?? 0;
        this.totalWeightKg = d.totalWeightKg ?? 0;
        if (Array.isArray(d.cleanedIndices)) this.waste.applyCleanedIndices(d.cleanedIndices);
        this.vacuum.setLevel(lv);
        this.saveGame();
        return;
      }
      this.startNewGame();
    } catch {
      this.startNewGame();
    }
  }

  private applySaveFields(d: Partial<SaveDataV2> | Partial<SaveDataV3>): void {
    this.day = Math.max(1, d.day ?? 1);
    this.timeOfDay = d.timeOfDay ?? 0.22;
    this.disastersSurvived = d.disastersSurvived ?? 0;
    this.coins = d.coins ?? 0;
    this.totalCoinsEarned = d.totalCoinsEarned ?? this.coins;
    this.ecoPoints = d.ecoPoints ?? 0;
    this.ownedEquipmentLevels = Array.isArray(d.ownedEquipmentLevels) && d.ownedEquipmentLevels.length > 0 ? d.ownedEquipmentLevels : [1];
    this.equippedLevel = this.ownedEquipmentLevels.includes(d.equippedLevel ?? 1) ? (d.equippedLevel ?? 1) : this.ownedEquipmentLevels[0];
    this.upgradeLevels = { ...createDefaultUpgradeLevels(), ...(d.upgradeLevels ?? {}) };
    this.health = Math.max(25, Math.min(100, d.health ?? 100));
    this.stamina = Math.max(20, Math.min(100, d.stamina ?? 100));
    this.consumables = { ...createDefaultConsumables(), ...(d.consumables ?? {}) };
    this.adoptedPets = Array.isArray(d.adoptedPets) ? d.adoptedPets : [];
    this.activePet = d.activePet && this.adoptedPets.includes(d.activePet) ? d.activePet : null;
    this.petNames = { ...createDefaultPetNames(), ...(d.petNames ?? {}) };
    this.totalCollected = d.totalCollected ?? 0;
    this.totalRecycled = d.totalRecycled ?? 0;
    this.totalWeightKg = d.totalWeightKg ?? 0;
    this.carryingCount = d.carryingCount ?? 0;
    this.carryingWeightKg = d.carryingWeightKg ?? 0;
    this.carryingValueCoins = d.carryingValueCoins ?? 0;
    this.carryingValueEco = d.carryingValueEco ?? 0;
    this.categoryCounts = { ...createEmptyCategoryCounts(), ...(d.categoryCounts ?? {}) };
    this.missionIndex = d.missionIndex ?? 0;
    if (d.settings) this.settings = { ...DEFAULT_SETTINGS, ...d.settings };
    this.waste.resetAll();
    if (Array.isArray(d.cleanedIndices)) this.waste.applyCleanedIndices(d.cleanedIndices);
    this.vacuum.setLevel(this.equippedLevel);
    this.pet.setPet(this.activePet);
    this.battery = this.getEffectiveStats().batteryMax;
    this.audio.setSettings(this.settings.muted, this.settings.masterVolume);
    this.player.setSettings(this.settings.mouseSensitivity, this.settings.invertY);
  }

  public startNewGame(): void {
    this.audio.unlock();
    this.day = 1;
    this.timeOfDay = 0.22;
    this.disastersSurvived = 0;
    this.coins = 0;
    this.totalCoinsEarned = 0;
    this.ecoPoints = 0;
    this.ownedEquipmentLevels = [1];
    this.equippedLevel = 1;
    this.upgradeLevels = createDefaultUpgradeLevels();
    this.health = 100;
    this.stamina = 100;
    this.consumables = createDefaultConsumables();
    this.adoptedPets = [];
    this.activePet = null;
    this.petNames = createDefaultPetNames();
    this.totalCollected = 0;
    this.totalRecycled = 0;
    this.totalWeightKg = 0;
    this.carryingCount = 0;
    this.carryingWeightKg = 0;
    this.carryingValueCoins = 0;
    this.carryingValueEco = 0;
    this.disposalActive = false;
    this.categoryCounts = createEmptyCategoryCounts();
    this.missionIndex = 0;
    this.completedMissionReward = null;
    this.exploredCells.clear();
    this.env.resetDestructibles();
    this.rescueHeli.reset();
    this.waste.resetAll();
    this.vacuum.setLevel(1);
    this.pet.setPet(null);
    this.battery = this.getEffectiveStats().batteryMax;
    this.player.reset();
    this.revealFogAround(this.player.position.x, this.player.position.z, 2);
    this.setMode('playing');
    this.showToast('Day 1 — Hold Left Click to scoop rubbish across the expanded island!', 'eco');
    this.saveGame();
  }

  public setMode(next: GameMode): void {
    if (
      (next === 'hub' || next === 'settings' || next === 'howto') &&
      (this.mode === 'menu' || this.mode === 'playing' || this.mode === 'paused')
    ) {
      this.previousMode = this.mode;
    }
    this.mode = next;
    const isPlaying = next === 'playing';
    this.player.setActive(isPlaying);
    this.vacuum.root.visible = next !== 'menu' && next !== 'rescue_cinematic' && next !== 'rescue_complete';
    if (!isPlaying) {
      this.audio.updateVacuum(false, 0, this.equippedLevel);
      this.player.exitPointerLock();
    } else {
      this.player.requestPointerLock();
    }
    this.publishSnapshot();
  }

  public returnFromModal(): void {
    this.setMode(this.previousMode);
  }

  public openHub(tab: HubTab = 'equipment'): void {
    this.audio.unlock();
    this.hubTab = tab;
    this.setMode('hub');
  }

  public setHubTab(tab: HubTab): void {
    this.hubTab = tab;
    this.publishSnapshot();
  }

  public toggleHub(tab: HubTab): void {
    if (this.mode === 'hub' && this.hubTab === tab) this.returnFromModal();
    else if (this.mode === 'playing' || this.mode === 'paused' || this.mode === 'hub') {
      this.hubTab = tab;
      if (this.mode !== 'hub') this.setMode('hub');
      else this.publishSnapshot();
    }
  }

  public resumeGame(): void {
    this.audio.unlock();
    this.setMode('playing');
  }

  private handleEscape(): void {
    if (this.mode === 'playing') this.setMode('paused');
    else if (this.mode === 'paused') this.setMode('playing');
    else if (this.mode === 'hub' || this.mode === 'settings' || this.mode === 'howto') this.returnFromModal();
  }

  public updateSettings(partial: Partial<GameSettings>): void {
    this.settings = { ...this.settings, ...partial };
    this.audio.setSettings(this.settings.muted, this.settings.masterVolume);
    this.player.setSettings(this.settings.mouseSensitivity, this.settings.invertY);
    this.saveGame();
    this.publishSnapshot();
  }

  public purchaseEquipment(targetLevel: number): boolean {
    const nextAllowed = this.getNextBuyableLevel();
    if (targetLevel !== nextAllowed) {
      this.showToast(
        nextAllowed ? `Unlock Tier ${nextAllowed} before purchasing Tier ${targetLevel}!` : 'All 9 equipment tiers unlocked!',
        'warn',
      );
      return false;
    }
    const def = EQUIPMENT_LEVELS.find((e) => e.level === targetLevel);
    if (!def) return false;
    if (this.coins < def.price) {
      this.showToast(`Need ${def.price - this.coins} more coins to buy ${def.name}.`, 'warn');
      return false;
    }
    this.coins -= def.price;
    this.ownedEquipmentLevels.push(targetLevel);
    this.equippedLevel = targetLevel;
    this.vacuum.setLevel(targetLevel);
    this.battery = this.getEffectiveStats().batteryMax;
    this.audio.playUpgrade();
    this.showToast(`Purchased & equipped ${def.name}!`, 'eco');
    this.checkMissionProgress();
    this.saveGame();
    this.publishSnapshot();
    return true;
  }

  public equipEquipment(targetLevel: number): boolean {
    if (!this.ownedEquipmentLevels.includes(targetLevel)) {
      this.showToast('You do not own this machine yet.', 'warn');
      return false;
    }
    this.equippedLevel = targetLevel;
    this.vacuum.setLevel(targetLevel);
    this.battery = Math.min(this.battery, this.getEffectiveStats().batteryMax);
    this.audio.playCollectPop();
    this.showToast(`Equipped ${this.getCurrentEquipment().name}.`, 'eco');
    this.saveGame();
    this.publishSnapshot();
    return true;
  }

  public upgradeSlot(slotId: UpgradeSlotId): boolean {
    const slot = UPGRADE_SLOTS.find((s) => s.id === slotId);
    if (!slot) return false;
    const curLv = this.upgradeLevels[slotId];
    if (curLv >= slot.maxLevel) return false;
    const price = getUpgradePrice(slot, curLv);
    if (this.coins < price) {
      this.showToast(`Need ${price - this.coins} more coins for ${slot.name}.`, 'warn');
      return false;
    }
    this.coins -= price;
    this.upgradeLevels[slotId] = curLv + 1;
    if (slotId === 'battery') this.battery = this.getEffectiveStats().batteryMax;
    this.audio.playUpgrade();
    this.showToast(`${slot.name} upgraded to Lv ${curLv + 1}!`, 'eco');
    this.saveGame();
    this.publishSnapshot();
    return true;
  }

  public buyConsumable(id: ConsumableId): boolean {
    const def = CONSUMABLES.find((c) => c.id === id);
    if (!def) return false;
    if (this.coins < def.price) {
      this.showToast(`Need ${def.price - this.coins} more coins.`, 'warn');
      return false;
    }
    this.coins -= def.price;
    this.consumables[id] = (this.consumables[id] ?? 0) + 1;
    this.audio.playCollectPop();
    this.showToast(`Bought ${def.name}.`, 'coin');
    this.saveGame();
    this.publishSnapshot();
    return true;
  }

  public useConsumable(id: ConsumableId): boolean {
    if ((this.consumables[id] ?? 0) <= 0) {
      this.showToast('Out of stock — buy more in Inventory (I)!', 'warn');
      return false;
    }
    this.consumables[id]--;
    switch (id) {
      case 'coconut':
        this.stamina = Math.min(this.maxStamina, this.stamina + 45);
        this.health = Math.min(this.maxHealth, this.health + 18);
        this.showToast('Fresh Coconut! +45 Stamina, +18 Health', 'eco');
        break;
      case 'medkit':
        this.health = Math.min(this.maxHealth, this.health + 55);
        this.showToast('First-Aid Kit applied! +55 Health', 'eco');
        break;
      case 'battery_cell':
        this.battery = this.getEffectiveStats().batteryMax;
        this.showToast('Solar Cell installed! Battery 100%', 'eco');
        break;
      case 'flare': {
        this.vacuum.triggerDefensivePulse();
        const cnt = this.enemies.stunNearby(this.player.position, 32);
        this.audio.playUpgrade();
        this.showToast(cnt > 0 ? `Stun Flare scared away ${cnt} threat(s)!` : 'Stun Flare lit!', 'coin');
        break;
      }
    }
    this.audio.playCollectPop();
    this.saveGame();
    this.publishSnapshot();
    return true;
  }

  public adoptPet(petId: PetId): boolean {
    if (this.adoptedPets.includes(petId)) {
      this.activePet = petId;
      this.pet.setPet(petId);
      this.showToast(`${this.petNames[petId]} is now following you!`, 'eco');
      this.saveGame();
      this.publishSnapshot();
      return true;
    }
    const def = PETS.find((p) => p.id === petId);
    if (!def) return false;
    if (this.waste.getCleanlinessPct() < def.unlockCleanPct) {
      this.showToast(`Reach ${def.unlockCleanPct}% cleanliness to discover ${def.name}.`, 'warn');
      return false;
    }
    if (this.coins < def.adoptPrice) {
      this.showToast(`Need ${def.adoptPrice - this.coins} more coins to adopt ${def.name}.`, 'warn');
      return false;
    }
    this.coins -= def.adoptPrice;
    this.adoptedPets.push(petId);
    this.activePet = petId;
    this.pet.setPet(petId);
    this.audio.playUpgrade();
    this.showToast(`Adopted ${def.name} (${def.species})!`, 'eco');
    this.checkMissionProgress();
    this.saveGame();
    this.publishSnapshot();
    return true;
  }

  public renamePet(petId: PetId, name: string): void {
    const clean = name.trim().slice(0, 16);
    if (!clean) return;
    this.petNames[petId] = clean;
    this.saveGame();
    this.publishSnapshot();
  }

  public triggerDefensivePulse(): void {
    if (this.pulseCooldown > 0) return;
    this.pulseCooldown = 4.0;
    this.vacuum.triggerDefensivePulse();
    const stunned = this.enemies.stunNearby(this.player.position, 15);
    this.audio.playWarning();
    this.showToast(stunned > 0 ? `Defensive Pulse repelled ${stunned} creature(s)!` : 'Defensive Pulse fired!', 'eco');
    this.publishSnapshot();
  }

  public advanceTime(target: 'morning' | 'sunset' | 'night' | 'next_day'): void {
    if (target === 'morning') this.timeOfDay = 0.2;
    else if (target === 'sunset') this.timeOfDay = 0.62;
    else if (target === 'night') this.timeOfDay = 0.84;
    else {
      this.day++;
      this.timeOfDay = 0.16;
      this.showToast(`Day ${this.day}: ${getDayBracket(this.day).title}`, 'eco');
      this.checkAndMaybeSummonRescue();
    }
    this.saveGame();
    this.publishSnapshot();
  }

  private checkAndMaybeSummonRescue(): void {
    if (this.areRescueRequirementsMet() && this.rescueHeli.state === 'hidden') {
      this.rescueHeli.summon();
      this.showToast('ALL RESCUE REQUIREMENTS MET! Helicopter inbound to Rescue Bluff!', 'coin');
    }
  }

  public startRescueSequence(): void {
    if (!this.areRescueRequirementsMet()) {
      this.showToast('Rescue locked! Complete all Day 50 & island restoration requirements first.', 'warn');
      return;
    }
    this.rescueHeli.summon();
    this.showToast('Rescue helicopter approaching the Rescue Bluff Helipad!', 'coin');
    this.setMode('playing');
  }

  private handleInteract(): void {
    if (this.player.isNearHelipad() && this.rescueHeli.state === 'landed' && this.areRescueRequirementsMet()) {
      this.rescueHeli.depart();
      this.rescueCinematicTimer = 0;
      this.audio.playUpgrade();
      this.setMode('rescue_cinematic');
      return;
    }
    if (this.player.isNearShelter()) {
      if (!this.isShelterSafeFromEnemies()) {
        this.showToast('Enemies too close to rest safely! Repel them with [Q] first.', 'warn');
        return;
      }
      this.health = this.maxHealth;
      this.stamina = this.maxStamina;
      this.battery = this.getEffectiveStats().batteryMax;
      if (this.timeOfDay >= 0.72 || this.timeOfDay < 0.08) {
        this.day++;
        this.timeOfDay = 0.18;
        this.showToast(`Slept until morning — Day ${this.day}! HP, Stamina & Battery restored.`, 'eco');
        this.checkAndMaybeSummonRescue();
      } else {
        this.showToast('Rested at Campsite — Health, Stamina & Battery restored!', 'eco');
      }
      this.audio.playRecycleFanfare();
      this.saveGame();
      this.publishSnapshot();
      return;
    }
    this.tryRecycle();
  }

  /**
   * PHYSICAL WASTE DISPOSAL: Opens bin lids, throws tumbling 3D items into the sorting bin,
   * and updates inventory/coins/eco incrementally synchronized with landing!
   */
  public tryRecycle(): void {
    const idx = this.player.getNearestRecyclerIndex();
    if (idx < 0) return;
    if (this.disposalActive) return;
    if (this.carryingCount <= 0) {
      this.showToast('Container is empty — collect some litter first!', 'warn');
      return;
    }
    const stats = this.getEffectiveStats();
    const recycledNow = this.carryingCount;
    const baseCoins = Math.round(this.carryingValueCoins * stats.coinMult);
    const fullBonus = recycledNow >= Math.floor(stats.capacity * 0.8) ? Math.round(baseCoins * 0.2) : 0;

    this.disposalActive = true;
    this.disposalStationIdx = idx;
    this.disposalTotalItems = recycledNow;
    this.disposalPendingCoins = baseCoins + fullBonus;
    this.disposalPendingEco = this.carryingValueEco;
    this.disposalFullBonus = fullBonus;
    this.disposalVisualPiecesTotal = Math.min(26, Math.max(5, recycledNow));
    this.disposalSpawnRemaining = this.disposalVisualPiecesTotal;
    this.disposalPiecesLanded = 0;
    this.disposalSpawnTimer = 0.05;
    this.battery = stats.batteryMax;

    this.showToast(`Unloading ${recycledNow} items into Eco Sorting Bin...`, 'eco');
    this.publishSnapshot();
  }

  public triggerChaosManual(id: ChaosEventId): void {
    this.audio.unlock();
    if (id === 'monster') {
      this.monster.triggerSighting(this.player.position);
      this.audio.playMonsterRoar();
      this.showToast('Mythic creature emerging near the volcanic ridge!', 'chaos');
      if (this.mode !== 'playing') this.setMode('playing');
      else this.publishSnapshot();
      return;
    }
    this.chaos.trigger(
      id,
      () => this.audio.playChaosHorn(),
      (text) => this.showToast(text, 'chaos'),
      () => this.whale.startBreach(),
      (kind) => this.enemies.summonAmbush(kind, this.player.position),
    );
    if (this.mode !== 'playing') this.setMode('playing');
    else this.publishSnapshot();
  }

  public nextMission(): void {
    this.completedMissionReward = null;
    this.setMode('playing');
  }

  private applyDamage(rawDmg: number, source: string): void {
    const stats = this.getEffectiveStats();
    const actual = Math.max(2, Math.round(rawDmg * (1 - stats.defence / 100)));
    this.health = Math.max(0, this.health - actual);
    this.chaos.shakeAmount = 0.16;
    this.audio.playWarning();
    if (this.health <= 0) {
      this.health = 75;
      this.stamina = 80;
      this.player.respawnAtShelter();
      this.showToast(`Rescued to Camp Shelter after ${source}! Progress kept.`, 'warn');
    } else {
      this.showToast(`${source}: -${actual} Health`, 'warn');
    }
  }

  private showToast(text: string, tone: 'eco' | 'coin' | 'warn' | 'chaos'): void {
    this.toastCounter++;
    this.toast = { id: this.toastCounter, text, tone };
    this.toastTimer = 3.8;
  }

  private getMissionProgress(): MissionProgressInfo | null {
    const m = MISSIONS[this.missionIndex];
    if (!m) return null;
    let current = 0;
    switch (m.type) {
      case 'collect': current = this.totalCollected; break;
      case 'recycle': current = this.totalRecycled; break;
      case 'upgrade': current = Math.max(...this.ownedEquipmentLevels); break;
      case 'adopt_pet': current = this.adoptedPets.length; break;
      case 'clean_pct': current = Math.floor(this.waste.getCleanlinessPct()); break;
      case 'day': current = this.day; break;
      case 'region_pct': {
        const reg = this.waste.getRegionStats().find((r) => r.id === m.regionId);
        current = reg ? Math.floor(reg.cleanPct) : 0;
        break;
      }
    }
    return { mission: m, current: Math.min(current, m.target), target: m.target, pct: Math.min(100, (current / m.target) * 100) };
  }

  private checkMissionProgress(): void {
    const mp = this.getMissionProgress();
    if (!mp || mp.current < mp.target || this.mode !== 'playing') return;
    const m = mp.mission;
    this.coins += m.rewardCoins;
    this.totalCoinsEarned += m.rewardCoins;
    this.ecoPoints += m.rewardEco;
    this.missionIndex++;
    this.completedMissionReward = {
      title: m.title,
      coins: m.rewardCoins,
      eco: m.rewardEco,
      cleanPct: this.waste.getCleanlinessPct(),
      collected: this.totalCollected,
    };
    this.audio.playRecycleFanfare();
    this.setMode('mission_complete');
    this.saveGame();
  }

  private handleCollectedItem = (category: WasteCategoryId): void => {
    const def = WASTE_CATEGORY_MAP[category];
    const stats = this.getEffectiveStats();
    this.totalCollected++;
    this.totalWeightKg += def.weightKg;
    this.categoryCounts[category] = (this.categoryCounts[category] ?? 0) + 1;
    this.carryingCount = Math.min(stats.capacity, this.carryingCount + 1);
    this.carryingWeightKg += def.weightKg;
    this.carryingValueCoins += def.coinValue;
    this.carryingValueEco += def.ecoValue;
    this.audio.playCollectPop();
    this.checkMissionProgress();
  };

  private buildMinimapEntities(): MinimapEntity[] {
    const out: MinimapEntity[] = [
      { x: this.player.position.x, z: this.player.position.z, kind: 'player', yaw: this.player.yaw },
      ...RECYCLER_POSITIONS.map((r) => ({ x: r.x, z: r.z, kind: 'recycler' as const })),
      ...SHELTER_POSITIONS.map((s) => ({ x: s.x, z: s.z, kind: 'shelter' as const })),
      { x: HELIPAD_POS.x, z: HELIPAD_POS.z, kind: 'helipad' },
      { x: WATERFALL_POS.x, z: WATERFALL_POS.z, kind: 'waterfall' },
      { x: RUINS_POS.x, z: RUINS_POS.z, kind: 'ruins' },
      { x: CAVE_POS.x, z: CAVE_POS.z, kind: 'cave' },
      { x: VILLAGE_HUTS[0].x, z: VILLAGE_HUTS[0].z, kind: 'village' },
      { x: this.whale.group.position.x, z: this.whale.group.position.z, kind: 'whale' },
    ];
    if (this.monster.state !== 'hidden') {
      out.push({ x: this.monster.group.position.x, z: this.monster.group.position.z, kind: 'monster' });
    }
    if (this.chaos.showSafeBeacons) {
      for (const s of SAFE_HIGH_GROUNDS) out.push({ x: s.x, z: s.z, kind: 'safe' });
    }
    for (const a of this.enemies.actors) {
      if (a.group.visible) out.push({ x: a.group.position.x, z: a.group.position.z, kind: a.kind });
    }
    if (this.activePet) {
      out.push({ x: this.pet.group.position.x, z: this.pet.group.position.z, kind: 'pet' });
    }
    return out;
  }

  private publishSnapshot(): void {
    const stats = this.getEffectiveStats();
    const cleanPct = this.waste.getCleanlinessPct();
    const regions = this.waste.getRegionStats();
    const curRegionId = getRegionAt(this.player.position.x, this.player.position.z);
    const rescueRequirements = this.getRescueRequirements();
    const rescueAvailable = rescueRequirements.every((r) => r.met);
    const exploredPct = (this.exploredCells.size / (FOG_GRID_SIZE * FOG_GRID_SIZE)) * 100;

    this.onSnapshot({
      mode: this.mode,
      hubTab: this.hubTab,
      pointerLocked: this.player.pointerLocked,
      isSoftwareGl: this.isSoftwareGl,
      hasSave: this.hasSave,
      day: this.day,
      timeOfDay: this.timeOfDay,
      timePhase: this.getTimePhase(),
      clockLabel: this.getClockLabel(),
      dayBracketTitle: getDayBracket(this.day).title,
      disastersSurvived: this.disastersSurvived,
      fearLevel: this.getFearLevel(),
      monsterSighted: this.monster.hasSightedEver,
      monsterActive: this.monster.state !== 'hidden',
      rescueAvailable,
      rescueActive: this.rescueHeli.state !== 'hidden',
      rescueRequirements,
      coins: this.coins,
      totalCoinsEarned: this.totalCoinsEarned,
      ecoPoints: this.ecoPoints,
      ownedEquipmentLevels: [...this.ownedEquipmentLevels],
      equippedLevel: this.equippedLevel,
      nextBuyableLevel: this.getNextBuyableLevel(),
      upgradeLevels: { ...this.upgradeLevels },
      effectiveSuctionRadius: stats.suctionRadius,
      effectiveSuctionStrength: stats.suctionStrength,
      effectiveCollectSpeed: stats.collectSpeed,
      effectiveCapacity: stats.capacity,
      effectiveMoveSpeed: stats.moveSpeed,
      effectiveBatteryMax: stats.batteryMax,
      effectiveDefence: stats.defence,
      health: this.health,
      maxHealth: this.maxHealth,
      stamina: this.stamina,
      maxStamina: this.maxStamina,
      battery: this.battery,
      batteryMax: stats.batteryMax,
      carryingCount: this.carryingCount,
      carryingWeightKg: this.carryingWeightKg,
      carryingValueCoins: Math.round(this.carryingValueCoins * stats.coinMult),
      carryingValueEco: this.carryingValueEco,
      containerFull: this.carryingCount >= stats.capacity,
      vacuumActive: this.mode === 'playing' && this.player.isVacuuming && this.battery > 1 && this.carryingCount < stats.capacity && !this.disposalActive,
      vacuumPullingCount: this.vacuumPullingCount,
      disposalAnimating: this.disposalActive,
      disposalRemaining: this.disposalSpawnRemaining,
      pulseCooldown: this.pulseCooldown,
      nearRecycler: this.player.isNearRecycler(),
      nearShelter: this.player.isNearShelter(),
      nearShelterSafe: this.isShelterSafeFromEnemies(),
      nearHelipad: this.player.isNearHelipad(),
      inFloodDanger: this.chaos.inFloodDanger,
      elevation: Math.max(0, walkableHeightAt(this.player.position.x, this.player.position.z)),
      surfaceType: this.player.getSurfaceType(),
      consumables: { ...this.consumables },
      adoptedPets: [...this.adoptedPets],
      activePet: this.activePet,
      petNames: { ...this.petNames },
      totalCollected: this.totalCollected,
      totalRecycled: this.totalRecycled,
      totalWeightKg: this.totalWeightKg,
      initialWasteCount: this.waste.initialCount,
      remainingWasteCount: this.waste.getRemainingCoreCount(),
      cleanlinessPct: cleanPct,
      categoryCounts: { ...this.categoryCounts },
      regions,
      currentRegionName: getRegionName(curRegionId),
      fogGridSize: FOG_GRID_SIZE,
      exploredPct,
      exploredCells: Array.from(this.exploredCells),
      minimapEntities: this.buildMinimapEntities(),
      tsunamiStage: this.chaos.tsunamiStage,
      missionIndex: Math.min(this.missionIndex, MISSIONS.length),
      totalMissions: MISSIONS.length,
      missionProgress: this.getMissionProgress(),
      completedMissionReward: this.completedMissionReward,
      activeChaos: this.chaos.activeEvent ? { ...this.chaos.activeEvent } : null,
      toast: this.toast,
      settings: { ...this.settings },
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) this.frameId = window.setTimeout(poll, 5);
      else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(0.05, this.clock.getDelta() || 0.016);
      this.elapsed += dt;
      this.step(dt);
      this.renderer.render(this.scene, this.camera);
      if (this.isSoftwareGl) this.afterDraw(tick);
      else this.frameId = requestAnimationFrame(tick);
    };
    this.frameId = requestAnimationFrame(tick);
  }

  private step(dt: number): void {
    const cleanPct = this.waste.getCleanlinessPct();
    const eq = this.getCurrentEquipment();
    const stats = this.getEffectiveStats();
    const isNight = this.timeOfDay >= 0.72 || this.timeOfDay < 0.08;
    const fearLevel = this.getFearLevel();

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toast = null;
    }
    if (this.pulseCooldown > 0) this.pulseCooldown = Math.max(0, this.pulseCooldown - dt);

    // Living Blue Whale patrolling expanded ocean + occasional song call
    this.whale.update(
      dt,
      this.elapsed,
      (x, z) => {
        this.chaos.emitSplash(x, 0.5, z);
        this.chaos.shakeAmount = 0.08;
        this.waste.spawnBonusLitter(16, x * 0.25, 62, 22);
      },
      () => this.audio.playWhaleCall(),
    );

    this.rescueHeli.update(dt, this.elapsed);

    // Animate hinged recycling bin lids smoothly
    for (let i = 0; i < this.env.recyclers.length; i++) {
      const target = this.disposalActive && this.disposalStationIdx === i ? 1 : 0;
      this.recyclerLidOpen[i] = THREE.MathUtils.damp(this.recyclerLidOpen[i], target, 8, dt);
      this.env.setRecyclerLidOpen(i, this.recyclerLidOpen[i]);
    }

    // Main menu scenic camera orbit over the massive new island
    if (this.mode === 'menu') {
      const a = this.elapsed * 0.11;
      this.camera.position.set(Math.sin(a) * 58, 22 + Math.sin(a * 0.7) * 4, 62 + Math.cos(a) * 26);
      this.camera.lookAt(0, 6, -6);
      this.env.update(this.elapsed, dt, cleanPct, 0, 0.25, 0, false, false, 0);
      return;
    }

    if (this.mode === 'rescue_cinematic') {
      this.rescueCinematicTimer += dt;
      const hp = this.rescueHeli.group.position;
      this.camera.position.set(hp.x + 22, hp.y + 5, hp.z + 28);
      this.camera.lookAt(hp);
      this.env.update(this.elapsed, dt, cleanPct, 0, 0.56, 0, false, true, fearLevel);
      if (this.rescueCinematicTimer > 6.5) this.setMode('rescue_complete');
      return;
    }

    const isPlaying = this.mode === 'playing';
    if (isPlaying) {
      this.timeOfDay += (dt / 150) * this.settings.daySpeedMultiplier;
      if (this.timeOfDay >= 1) {
        this.timeOfDay -= 1;
        this.day++;
        this.showToast(`Day ${this.day} — ${getDayBracket(this.day).title}`, 'eco');
        this.checkAndMaybeSummonRescue();
        this.saveGame();
      }

      // Reveal fog-of-war map cells as player explores
      this.revealFogAround(this.player.position.x, this.player.position.z, 2);

      // Distance-modulated Waterfall rushing audio
      const wfDist = Math.hypot(this.player.position.x - WATERFALL_POS.x, this.player.position.z - WATERFALL_POS.z);
      this.audio.updateWaterfallVolume(THREE.MathUtils.clamp(1 - (wfDist - 12) / 68, 0, 1));

      // Eerie night suspense ambience scaled by fear progression
      if (isNight && fearLevel > 0.15) {
        this.eerieTimer -= dt;
        if (this.eerieTimer <= 0) {
          this.eerieTimer = Math.max(11, 28 - fearLevel * 16) + Math.random() * 14;
          this.audio.playEerieAmbience(fearLevel);
        }
      }

      // Rare non-guaranteed Mythic Giant Monster sighting check (only if rolled for this session!)
      if (this.monster.canSpawnThisSession && !this.monster.hasSightedEver && this.day >= 12) {
        this.monsterRollCooldown -= dt;
        if (this.monsterRollCooldown <= 0) {
          this.monsterRollCooldown = 180 + Math.random() * 120;
          if (Math.random() < 0.28) {
            this.monster.triggerSighting(this.player.position);
            this.audio.playMonsterRoar();
            this.showToast('The mountains rumble... something colossal moves in the distance!', 'chaos');
          }
        }
      }

      this.monster.update(dt, this.elapsed, {
        onRoar: () => this.audio.playMonsterRoar(),
        onStomp: (shake) => {
          this.chaos.shakeAmount = Math.max(this.chaos.shakeAmount, shake);
          this.audio.playMonsterStomp();
        },
        onToppleNear: (x, z, r) => {
          this.env.topplePropNear(x, z, r);
        },
        onScatterWaste: (cnt, x, z, sp) => {
          this.waste.spawnBonusLitter(cnt, x, z, sp);
        },
      });

      this.player.update(
        dt,
        stats.moveSpeed,
        this.stamina > 8,
        (sp, surf) => this.audio.playFootstep(sp, surf),
        this.chaos.shakeAmount,
      );

      if (this.player.isSprintingNow) {
        this.stamina = Math.max(0, this.stamina - 16 * dt);
      } else {
        const bonus = this.player.isNearShelter() ? 2.4 : 1.0;
        this.stamina = Math.min(this.maxStamina, this.stamina + 14 * stats.staminaRegenMult * bonus * dt);
      }
      if (this.player.isNearShelter() && this.isShelterSafeFromEnemies() && this.health < this.maxHealth) {
        this.health = Math.min(this.maxHealth, this.health + 4.5 * dt);
      }

      // Physical Waste Disposal Stream Animation
      if (this.disposalActive) {
        const rec = this.env.recyclers[this.disposalStationIdx];
        if (this.disposalSpawnRemaining > 0) {
          this.disposalSpawnTimer -= dt;
          if (this.disposalSpawnTimer <= 0) {
            this.disposalSpawnTimer = eq.level <= 2 ? 0.14 : eq.level <= 6 ? 0.08 : 0.055;
            this.vacuum.nozzleAnchor.getWorldPosition(_nozzleWorld);
            this.waste.spawnDisposalPiece(_nozzleWorld, rec.binCenterWorld, eq.level);
            this.disposalSpawnRemaining--;
          }
        }
        const stillFlying = this.waste.updateDisposalPieces(dt, () => {
          this.disposalPiecesLanded++;
          this.audio.playDisposalClatter();
          const frac = this.disposalPiecesLanded / Math.max(1, this.disposalVisualPiecesTotal);
          const targetCarry = Math.max(0, Math.round(this.disposalTotalItems * (1 - frac)));
          this.carryingCount = targetCarry;
        });

        if (this.disposalSpawnRemaining <= 0 && !stillFlying) {
          // Finalize synchronized reward!
          this.disposalActive = false;
          this.coins += this.disposalPendingCoins;
          this.totalCoinsEarned += this.disposalPendingCoins;
          this.ecoPoints += this.disposalPendingEco;
          this.totalRecycled += this.disposalTotalItems;
          this.carryingCount = 0;
          this.carryingWeightKg = 0;
          this.carryingValueCoins = 0;
          this.carryingValueEco = 0;
          this.audio.playRecycleFanfare();
          this.showToast(
            `Recycled ${this.disposalTotalItems} items · +${this.disposalPendingCoins} Coins${this.disposalFullBonus > 0 ? ` (+${this.disposalFullBonus} Full Bonus!)` : ''}`,
            'coin',
          );
          this.checkMissionProgress();
          this.checkAndMaybeSummonRescue();
          this.saveGame();
        }
      } else {
        this.waste.updateDisposalPieces(dt, () => {});
      }

      // Vacuum & Battery
      const containerFull = this.carryingCount >= stats.capacity;
      const tryingVac = this.player.isVacuuming && !this.disposalActive;
      if (tryingVac && containerFull && this.elapsed - this.lastFullWarnTime > 2.2) {
        this.lastFullWarnTime = this.elapsed;
        this.audio.playWarning();
        this.showToast('Container full! Press [E] at an Eco Recycling Station.', 'warn');
      }
      const vacOn = tryingVac && !containerFull && this.battery > 0.5;
      this.battery = vacOn
        ? Math.max(0, this.battery - eq.batteryDrainPerSec * dt)
        : Math.min(stats.batteryMax, this.battery + stats.batteryRegen * dt);

      this.camera.getWorldDirection(_lookDir);
      this.vacuum.nozzleAnchor.getWorldPosition(_nozzleWorld);
      const dronePos = eq.hasRobot ? this.vacuum.droneGroup.getWorldPosition(_droneWorld) : null;

      this.vacuumPullingCount = this.waste.updateSuction(
        dt, vacOn, !containerFull && !this.disposalActive,
        this.player.position, _lookDir, _nozzleWorld,
        stats.suctionRadius, eq.suctionConeCos, stats.suctionStrength, stats.collectSpeed,
        dronePos, this.handleCollectedItem,
      );

      this.vacuum.update(
        dt, this.elapsed, vacOn, this.vacuumPullingCount,
        this.carryingCount / stats.capacity, this.player.currentSpeedRatio,
        this.player.position, this.player.yaw, eq.hasRobot, this.disposalActive,
      );
      this.audio.updateVacuum(vacOn, this.vacuumPullingCount, eq.level);

      // Pets & Hostile AI
      this.pet.update(dt, this.elapsed, this.player.position, this.player.yaw);
      this.enemies.update(dt, this.elapsed, this.day, isNight, this.player.position, true, {
        onHitPlayer: (kind, dmg) => {
          if (kind === 'bandit' && this.coins > 0) {
            const stole = Math.min(this.coins, 8);
            this.coins -= stole;
            this.applyDamage(dmg, `Jungle bandit swiped ${stole} coins`);
          } else {
            this.applyDamage(dmg, kind === 'stalker' ? 'Night Stalker' : 'Jungle Bandit');
          }
        },
      });

      this.chaos.update(dt, this.elapsed, this.settings.chaosEnabled, true, this.day, this.player.position, {
        onSpawnLitter: (cnt, cx, cz, spread) => this.waste.spawnBonusLitter(cnt, cx, cz, spread),
        onWaveDamage: (dmg) => this.applyDamage(dmg, 'Tsunami wave'),
        onHorn: () => this.audio.playChaosHorn(),
        onNotify: (text) => this.showToast(text, 'chaos'),
        onEventSurvived: () => {
          this.disastersSurvived++;
          this.ecoPoints += 40;
          this.showToast('Survived island event! +40 Eco Points', 'eco');
          this.checkAndMaybeSummonRescue();
        },
        onWhaleBreach: () => this.whale.startBreach(),
        onAmbush: (kind) => this.enemies.summonAmbush(kind, this.player.position),
      });

      this.saveTimer += dt;
      if (this.saveTimer >= 12) {
        this.saveTimer = 0;
        this.saveGame();
      }
    } else {
      this.audio.updateVacuum(false, 0, eq.level);
      this.audio.updateWaterfallVolume(0);
    }

    this.env.update(
      this.elapsed, dt, cleanPct, this.chaos.stormFactor,
      this.timeOfDay, this.chaos.oceanZOffset, this.chaos.showSafeBeacons,
      this.rescueHeli.state !== 'hidden', fearLevel,
    );

    if (this.elapsed - this.lastSnapshotTime >= 0.085) {
      this.lastSnapshotTime = this.elapsed;
      this.publishSnapshot();
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.resizeHandler);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.contextLostHandler);
    this.player.dispose();
    this.vacuum.dispose();
    this.waste.dispose();
    this.chaos.dispose();
    this.whale.dispose();
    this.enemies.dispose();
    this.monster.dispose();
    this.audio.dispose();
    for (const d of this.env.disposables) d.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
