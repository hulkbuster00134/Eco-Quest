export type GameMode =
  | 'menu'
  | 'playing'
  | 'paused'
  | 'hub'
  | 'settings'
  | 'howto'
  | 'mission_complete'
  | 'rescue_cinematic'
  | 'rescue_complete';

export type HubTab = 'equipment' | 'upgrades' | 'inventory' | 'pets' | 'campaign';

export type WasteCategoryId =
  | 'bottle'
  | 'can'
  | 'box'
  | 'bag'
  | 'wrapper'
  | 'wood'
  | 'net'
  | 'tire'
  | 'container'
  | 'equipment'
  | 'pile';

export type RegionId =
  | 'cove'
  | 'driftwood'
  | 'lagoon'
  | 'jungle'
  | 'river'
  | 'waterfall'
  | 'settlement'
  | 'ruins'
  | 'volcano'
  | 'helipad';

export type SurfaceType = 'sand' | 'grass' | 'wood' | 'stone' | 'water';

export type ChaosEventId = 'whale' | 'storm' | 'tsunami' | 'bandit' | 'volcano' | 'stalker' | 'monster';

export type UpgradeSlotId =
  | 'power'
  | 'capacity'
  | 'range'
  | 'battery'
  | 'speed'
  | 'movement'
  | 'defence';

export type ConsumableId = 'coconut' | 'medkit' | 'battery_cell' | 'flare';

export type PetId = 'dog' | 'cat' | 'bird' | 'monkey' | 'crab';

export type TimePhase = 'Morning' | 'Day' | 'Sunset' | 'Night';

export type TsunamiStage = 'none' | 'warning' | 'preparation' | 'impact' | 'recovery';

export interface RescueRequirementStatus {
  id: string;
  label: string;
  currentText: string;
  met: boolean;
}

export interface WasteCategoryDef {
  id: WasteCategoryId;
  name: string;
  weightKg: number;
  coinValue: number;
  ecoValue: number;
  pullResistance: number;
  colors: string[];
  targetShare: number;
}

export interface EquipmentDef {
  level: number;
  name: string;
  shortName: string;
  description: string;
  price: number;
  unlockCleanPct: number;
  suctionRadius: number;
  suctionConeCos: number;
  suctionStrength: number;
  collectSpeed: number;
  capacity: number;
  moveSpeed: number;
  batteryMax: number;
  batteryDrainPerSec: number;
  batteryRegenPerSec: number;
  defenceBonus: number;
  accentColor: string;
  bodyColor: string;
  hasRobot: boolean;
  hasVehicle: boolean;
  nozzleScale: number;
  barrelCount: number;
  mode: 'hands' | 'grabber' | 'vac' | 'backpack' | 'dual' | 'vehicle' | 'robot' | 'titan';
}

export interface UpgradeSlotDef {
  id: UpgradeSlotId;
  name: string;
  description: string;
  maxLevel: number;
  basePrice: number;
  priceStep: number;
  perLevelBonus: number;
  unit: string;
}

export interface ConsumableDef {
  id: ConsumableId;
  name: string;
  description: string;
  price: number;
  hotkey: string;
  color: string;
}

export interface PetDef {
  id: PetId;
  name: string;
  species: string;
  description: string;
  bonusLabel: string;
  unlockCleanPct: number;
  unlockDay: number;
  adoptPrice: number;
  primaryColor: string;
  accentColor: string;
}

export interface RegionDef {
  id: RegionId;
  name: string;
  centerX: number;
  centerZ: number;
  radius: number;
  unlockDay: number;
}

export interface MissionDef {
  id: string;
  title: string;
  description: string;
  type: 'collect' | 'recycle' | 'clean_pct' | 'region_pct' | 'upgrade' | 'day' | 'adopt_pet';
  regionId?: RegionId;
  target: number;
  rewardCoins: number;
  rewardEco: number;
}

export interface DayBracketDef {
  start: number;
  end: number;
  title: string;
  summary: string;
  threatLevel: string;
}

export interface GameSettings {
  muted: boolean;
  masterVolume: number;
  mouseSensitivity: number;
  chaosEnabled: boolean;
  invertY: boolean;
  daySpeedMultiplier: number;
}

export interface RegionStats {
  id: RegionId;
  name: string;
  total: number;
  remaining: number;
  cleanPct: number;
  unlocked: boolean;
}

export interface ActiveChaosInfo {
  id: ChaosEventId;
  title: string;
  message: string;
  timeLeft: number;
  tsunamiStage?: TsunamiStage;
  safeElevationNeeded?: number;
}

export interface MissionProgressInfo {
  mission: MissionDef;
  current: number;
  target: number;
  pct: number;
}

export interface MinimapEntity {
  x: number;
  z: number;
  kind:
    | 'player'
    | 'recycler'
    | 'shelter'
    | 'helipad'
    | 'safe'
    | 'bandit'
    | 'stalker'
    | 'whale'
    | 'pet'
    | 'waterfall'
    | 'village'
    | 'ruins'
    | 'cave'
    | 'monster';
  yaw?: number;
}

export interface GameSnapshot {
  mode: GameMode;
  hubTab: HubTab;
  pointerLocked: boolean;
  isSoftwareGl: boolean;
  hasSave: boolean;

  // Campaign & Time
  day: number;
  timeOfDay: number; // 0..1
  timePhase: TimePhase;
  clockLabel: string;
  dayBracketTitle: string;
  disastersSurvived: number;
  fearLevel: number; // 0..1 day-by-day suspense scaling
  monsterSighted: boolean;
  monsterActive: boolean;
  rescueAvailable: boolean;
  rescueActive: boolean;
  rescueRequirements: RescueRequirementStatus[];

  // Player & Currency
  coins: number;
  totalCoinsEarned: number;
  ecoPoints: number;

  // Sequential Equipment Progression (ownership != equipped)
  ownedEquipmentLevels: number[];
  equippedLevel: number;
  nextBuyableLevel: number | null;
  upgradeLevels: Record<UpgradeSlotId, number>;

  // Computed effective stats
  effectiveSuctionRadius: number;
  effectiveSuctionStrength: number;
  effectiveCollectSpeed: number;
  effectiveCapacity: number;
  effectiveMoveSpeed: number;
  effectiveBatteryMax: number;
  effectiveDefence: number;

  // Survival
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  battery: number;
  batteryMax: number;
  carryingCount: number;
  carryingWeightKg: number;
  carryingValueCoins: number;
  carryingValueEco: number;
  containerFull: boolean;
  vacuumActive: boolean;
  vacuumPullingCount: number;
  disposalAnimating: boolean;
  disposalRemaining: number;
  pulseCooldown: number;
  nearRecycler: boolean;
  nearShelter: boolean;
  nearShelterSafe: boolean;
  nearHelipad: boolean;
  inFloodDanger: boolean;
  elevation: number;
  surfaceType: SurfaceType;

  // Inventory & Pets
  consumables: Record<ConsumableId, number>;
  adoptedPets: PetId[];
  activePet: PetId | null;
  petNames: Record<PetId, string>;

  // Totals & cleanliness
  totalCollected: number;
  totalRecycled: number;
  totalWeightKg: number;
  initialWasteCount: number;
  remainingWasteCount: number;
  cleanlinessPct: number;
  categoryCounts: Record<WasteCategoryId, number>;
  regions: RegionStats[];
  currentRegionName: string;

  // Exploration Fog-of-War World Map
  fogGridSize: number;
  exploredPct: number;
  exploredCells: number[];
  minimapEntities: MinimapEntity[];
  tsunamiStage: TsunamiStage;

  // Missions
  missionIndex: number;
  totalMissions: number;
  missionProgress: MissionProgressInfo | null;
  completedMissionReward: {
    title: string;
    coins: number;
    eco: number;
    cleanPct: number;
    collected: number;
  } | null;

  // Active event & toast
  activeChaos: ActiveChaosInfo | null;
  toast: { id: number; text: string; tone: 'eco' | 'coin' | 'warn' | 'chaos' } | null;

  // Settings
  settings: GameSettings;
}

export interface SaveDataV2 {
  version: 2;
  day: number;
  timeOfDay: number;
  disastersSurvived: number;
  coins: number;
  totalCoinsEarned: number;
  ecoPoints: number;
  ownedEquipmentLevels: number[];
  equippedLevel: number;
  upgradeLevels: Record<UpgradeSlotId, number>;
  health: number;
  stamina: number;
  consumables: Record<ConsumableId, number>;
  adoptedPets: PetId[];
  activePet: PetId | null;
  petNames: Record<PetId, string>;
  totalCollected: number;
  totalRecycled: number;
  totalWeightKg: number;
  carryingCount: number;
  carryingWeightKg: number;
  carryingValueCoins: number;
  carryingValueEco: number;
  categoryCounts: Record<WasteCategoryId, number>;
  missionIndex: number;
  cleanedIndices: number[];
  settings: GameSettings;
}

export interface SaveDataV3 extends Omit<SaveDataV2, 'version'> {
  version: 3;
  exploredCells: number[];
  monsterSighted: boolean;
  lastX?: number;
  lastZ?: number;
}

