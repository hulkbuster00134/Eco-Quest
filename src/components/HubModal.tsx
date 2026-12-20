import {
  Check,
  Coins,
  Lock,
  Map as MapIcon,
  Package,
  PawPrint,
  Plane,
  ShoppingBag,
  Sliders,
  X,
} from 'lucide-react';
import {
  CONSUMABLES,
  DAY_BRACKETS,
  EQUIPMENT_LEVELS,
  PETS,
  UPGRADE_SLOTS,
  WASTE_CATEGORIES,
  getUpgradePrice,
} from '../game/data';
import type { ConsumableId, GameSnapshot, HubTab, PetId, UpgradeSlotId } from '../game/types';
import { Minimap } from './Minimap';

interface HubModalProps {
  snap: GameSnapshot;
  onTabChange: (tab: HubTab) => void;
  onPurchaseEquipment: (level: number) => void;
  onEquipEquipment: (level: number) => void;
  onUpgradeSlot: (slot: UpgradeSlotId) => void;
  onBuyConsumable: (id: ConsumableId) => void;
  onUseConsumable: (id: ConsumableId) => void;
  onAdoptPet: (id: PetId) => void;
  onRenamePet: (id: PetId, name: string) => void;
  onAdvanceTime: (target: 'morning' | 'sunset' | 'night' | 'next_day') => void;
  onStartRescue: () => void;
  onClose: () => void;
}

const TABS: Array<{ id: HubTab; label: string; icon: typeof ShoppingBag }> = [
  { id: 'equipment', label: 'Equipment (9 Tiers)', icon: ShoppingBag },
  { id: 'upgrades', label: 'Upgrades (7 Slots)', icon: Sliders },
  { id: 'inventory', label: 'Inventory & Supplies', icon: Package },
  { id: 'pets', label: 'Pets', icon: PawPrint },
  { id: 'campaign', label: 'Campaign & Map', icon: MapIcon },
];

export function HubModal(props: HubModalProps) {
  const { snap } = props;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/72 p-4">
      <div className="hud-panel-light flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl text-white">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/12 px-6 py-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = snap.hubTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => props.onTabChange(t.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active ? 'bg-emerald-500 text-slate-950' : 'bg-white/8 text-slate-200 hover:bg-white/16'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 rounded-lg bg-white/8 px-3 py-1.5 font-mono text-sm font-semibold text-amber-300 tabular-nums">
              <Coins className="h-4 w-4 text-amber-400" />
              {snap.coins.toLocaleString()}
            </div>
            <button
              onClick={props.onClose}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* TAB 1: SEQUENTIAL 9-TIER EQUIPMENT */}
          {snap.hubTab === 'equipment' && (
            <div>
              <p className="mb-4 text-xs text-slate-300">
                Strict sequential unlocking: you must purchase each tier before unlocking the next. Ownership and equipped machine are separate — switch between any owned tier freely.
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {EQUIPMENT_LEVELS.map((eq) => {
                  const owned = snap.ownedEquipmentLevels.includes(eq.level);
                  const equipped = snap.equippedLevel === eq.level;
                  const isNext = snap.nextBuyableLevel === eq.level;
                  const canAfford = snap.coins >= eq.price;

                  return (
                    <div
                      key={eq.level}
                      className={`flex flex-col justify-between rounded-xl border p-4 ${
                        equipped
                          ? 'border-emerald-400/80 bg-emerald-950/45'
                          : owned
                            ? 'border-cyan-400/35 bg-white/6'
                            : isNext
                              ? 'border-amber-400/60 bg-slate-900/75'
                              : 'border-white/10 bg-slate-950/60 opacity-70'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono font-semibold text-slate-300">Tier {eq.level} / 9</span>
                          <span
                            className={`font-semibold ${
                              equipped
                                ? 'text-emerald-300'
                                : owned
                                  ? 'text-cyan-300'
                                  : isNext
                                    ? 'text-amber-300'
                                    : 'text-slate-400'
                            }`}
                          >
                            {equipped ? 'EQUIPPED' : owned ? 'OWNED' : isNext ? 'AVAILABLE' : 'LOCKED'}
                          </span>
                        </div>
                        <h3 className="mt-1.5 font-display text-base font-bold text-white">{eq.name}</h3>
                        <p className="mt-1 text-xs text-slate-300 min-h-[2.6rem]">{eq.description}</p>
                        <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-white/10 pt-2.5 text-[11px] tabular-nums">
                          <div className="flex justify-between"><span className="text-slate-400">Range</span><span className="font-mono text-cyan-200">{eq.suctionRadius.toFixed(1)}m</span></div>
                          <div className="flex justify-between"><span className="text-slate-400">Power</span><span className="font-mono">{eq.suctionStrength}</span></div>
                          <div className="flex justify-between"><span className="text-slate-400">Capacity</span><span className="font-mono">{eq.capacity}</span></div>
                          <div className="flex justify-between"><span className="text-slate-400">Defence</span><span className="font-mono">+{eq.defenceBonus}%</span></div>
                        </div>
                      </div>
                      <div className="mt-4">
                        {equipped ? (
                          <div className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600/30 py-2 text-xs font-semibold text-emerald-200">
                            <Check className="h-3.5 w-3.5" /> Equipped
                          </div>
                        ) : owned ? (
                          <button
                            onClick={() => props.onEquipEquipment(eq.level)}
                            className="w-full rounded-lg bg-cyan-500/85 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer"
                          >
                            Equip Tier {eq.level}
                          </button>
                        ) : isNext ? (
                          <button
                            onClick={() => props.onPurchaseEquipment(eq.level)}
                            disabled={!canAfford}
                            className="w-full rounded-lg bg-amber-400 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:bg-white/10 disabled:text-slate-400 cursor-pointer tabular-nums"
                          >
                            Buy · {eq.price.toLocaleString()} Coins
                          </button>
                        ) : (
                          <div className="flex items-center justify-center gap-1.5 rounded-lg bg-slate-800/80 py-2 text-xs text-slate-300">
                            <Lock className="h-3.5 w-3.5" /> Buy Tier {eq.level - 1} first
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: 7 INDEPENDENT UPGRADE SLOTS */}
          {snap.hubTab === 'upgrades' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {UPGRADE_SLOTS.map((slot) => {
                const lv = snap.upgradeLevels[slot.id];
                const isMax = lv >= slot.maxLevel;
                const price = getUpgradePrice(slot, lv);
                const canAfford = snap.coins >= price;
                const curBonus = ((lv - 1) * slot.perLevelBonus).toFixed(slot.perLevelBonus < 1 ? 2 : 1);
                const nextBonus = (lv * slot.perLevelBonus).toFixed(slot.perLevelBonus < 1 ? 2 : 1);

                return (
                  <div key={slot.id} className="flex flex-col justify-between rounded-xl border border-white/15 bg-white/5 p-4">
                    <div>
                      <div className="flex items-baseline justify-between">
                        <h3 className="font-display text-base font-bold text-white">{slot.name}</h3>
                        <span className="font-mono text-xs text-emerald-300 tabular-nums">Lv {lv} / {slot.maxLevel}</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-300">{slot.description}</p>
                      <div className="mt-3 h-2 rounded-full bg-white/12">
                        <div className="h-full rounded-full bg-cyan-400" style={{ width: `${(lv / slot.maxLevel) * 100}%` }} />
                      </div>
                      <div className="mt-2.5 flex justify-between text-xs tabular-nums">
                        <span className="text-slate-400">Bonus</span>
                        <span className="font-mono text-white">
                          +{curBonus}{slot.unit}{!isMax && <span className="text-emerald-300"> → +{nextBonus}{slot.unit}</span>}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => props.onUpgradeSlot(slot.id)}
                      disabled={isMax || !canAfford}
                      className="mt-4 w-full rounded-lg bg-emerald-500 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:bg-white/10 disabled:text-slate-400 cursor-pointer tabular-nums"
                    >
                      {isMax ? 'Max Level' : `Upgrade · ${price.toLocaleString()} Coins`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 3: INVENTORY & SURVIVAL SUPPLIES */}
          {snap.hubTab === 'inventory' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div>
                <h3 className="font-display text-lg font-bold text-white mb-3">Survival Supplies</h3>
                <div className="space-y-3">
                  {CONSUMABLES.map((c) => {
                    const count = snap.consumables[c.id] ?? 0;
                    return (
                      <div key={c.id} className="flex items-center justify-between gap-4 rounded-xl border border-white/12 bg-white/5 p-3.5">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm text-white">{c.name}</span>
                            <kbd className="rounded bg-white/12 px-1.5 py-0.5 font-mono text-[10px] text-cyan-200">{c.hotkey}</kbd>
                            <span className="font-mono text-xs text-amber-300 tabular-nums">x{count}</span>
                          </div>
                          <div className="text-xs text-slate-300 mt-0.5">{c.description}</div>
                        </div>
                        <div className="flex gap-2 shrink-0">
                          <button
                            onClick={() => props.onUseConsumable(c.id)}
                            disabled={count <= 0}
                            className="rounded-lg bg-emerald-500/85 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-35 cursor-pointer"
                          >
                            Use
                          </button>
                          <button
                            onClick={() => props.onBuyConsumable(c.id)}
                            disabled={snap.coins < c.price}
                            className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-35 cursor-pointer tabular-nums"
                          >
                            +{c.price}c
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="font-display text-lg font-bold text-white mb-3">Waste Collected Breakdown</h3>
                <div className="space-y-2 rounded-xl border border-white/12 bg-white/5 p-4 tabular-nums">
                  {WASTE_CATEGORIES.map((w) => (
                    <div key={w.id} className="flex items-center justify-between text-xs border-b border-white/8 py-1.5 last:border-0">
                      <span className="text-slate-200">{w.name}</span>
                      <span className="font-mono font-semibold text-cyan-200">
                        {(snap.categoryCounts[w.id] ?? 0).toLocaleString()}
                      </span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between pt-2 text-sm font-bold text-white">
                    <span>Total Mass Collected</span>
                    <span className="font-mono text-emerald-300">{snap.totalWeightKg.toFixed(1)} kg</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: PET COMPANIONS */}
          {snap.hubTab === 'pets' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {PETS.map((p) => {
                const adopted = snap.adoptedPets.includes(p.id);
                const active = snap.activePet === p.id;
                const unlocked = snap.cleanlinessPct >= p.unlockCleanPct;
                const canAfford = snap.coins >= p.adoptPrice;

                return (
                  <div
                    key={p.id}
                    className={`flex flex-col justify-between rounded-xl border p-4 ${
                      active ? 'border-cyan-400 bg-cyan-950/40' : adopted ? 'border-white/20 bg-white/6' : 'border-white/12 bg-slate-900/65'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-300">{p.species}</span>
                        <div className="flex gap-1">
                          <span className="h-3 w-3 rounded-full" style={{ backgroundColor: p.primaryColor }} />
                          <span className="h-3 w-3 rounded-full" style={{ backgroundColor: p.accentColor }} />
                        </div>
                      </div>
                      <h3 className="mt-1 font-display text-lg font-bold text-white">
                        {snap.petNames[p.id]}
                      </h3>
                      <p className="mt-1 text-xs text-slate-300">{p.description}</p>
                      <div className="mt-2.5 text-xs font-semibold text-emerald-300">{p.bonusLabel}</div>
                      {adopted && (
                        <input
                          type="text"
                          value={snap.petNames[p.id]}
                          maxLength={16}
                          onChange={(e) => props.onRenamePet(p.id, e.target.value)}
                          className="mt-2.5 w-full rounded-lg border border-white/15 bg-slate-950/60 px-2.5 py-1 text-xs text-white"
                          placeholder="Pet nickname"
                        />
                      )}
                    </div>
                    <div className="mt-4">
                      {active ? (
                        <div className="rounded-lg bg-cyan-500/25 py-2 text-center text-xs font-semibold text-cyan-200">
                          Active Companion
                        </div>
                      ) : adopted ? (
                        <button
                          onClick={() => props.onAdoptPet(p.id)}
                          className="w-full rounded-lg bg-cyan-400 py-2 text-xs font-bold text-slate-950 cursor-pointer"
                        >
                          Follow Me
                        </button>
                      ) : !unlocked ? (
                        <div className="rounded-lg bg-slate-800/80 py-2 text-center text-xs text-slate-300">
                          Clean {p.unlockCleanPct}% to discover
                        </div>
                      ) : (
                        <button
                          onClick={() => props.onAdoptPet(p.id)}
                          disabled={!canAfford}
                          className="w-full rounded-lg bg-amber-400 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:bg-white/10 disabled:text-slate-400 cursor-pointer tabular-nums"
                        >
                          Adopt · {p.adoptPrice} Coins
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 5: 50-DAY CAMPAIGN, REGIONS & TIME CONTROLS */}
          {snap.hubTab === 'campaign' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="space-y-4">
                <div className="rounded-xl border border-white/15 bg-white/5 p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-lg font-bold text-white">Day {snap.day} / 50</h3>
                    <span className="text-xs font-semibold text-amber-300">{snap.dayBracketTitle}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-300">
                    Test different lighting phases or advance campaign days anytime.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button onClick={() => props.onAdvanceTime('morning')} className="rounded-lg bg-sky-600/70 px-3 py-1.5 text-xs font-semibold hover:bg-sky-500 cursor-pointer">Morning</button>
                    <button onClick={() => props.onAdvanceTime('sunset')} className="rounded-lg bg-orange-600/70 px-3 py-1.5 text-xs font-semibold hover:bg-orange-500 cursor-pointer">Sunset</button>
                    <button onClick={() => props.onAdvanceTime('night')} className="rounded-lg bg-indigo-700/80 px-3 py-1.5 text-xs font-semibold hover:bg-indigo-600 cursor-pointer">Night</button>
                    <button onClick={() => props.onAdvanceTime('next_day')} className="rounded-lg bg-emerald-600/80 px-3 py-1.5 text-xs font-semibold hover:bg-emerald-500 cursor-pointer">+1 Day</button>
                  </div>
                </div>

                <div className={`rounded-xl border p-4 ${snap.rescueAvailable ? 'border-emerald-400/60 bg-emerald-950/35' : 'border-amber-400/35 bg-amber-950/20'}`}>
                  <h4 className="font-display text-sm font-bold text-amber-200 flex items-center gap-2">
                    {snap.rescueAvailable ? <Plane className="h-4 w-4 text-emerald-300" /> : <Lock className="h-4 w-4 text-amber-300" />}
                    Day 50 Rescue Requirements
                  </h4>
                  <div className="mt-2.5 space-y-1.5 text-xs tabular-nums">
                    {snap.rescueRequirements.map((req) => (
                      <div key={req.id} className="flex items-center justify-between gap-2">
                        <span className={`flex items-center gap-1.5 ${req.met ? 'text-emerald-200' : 'text-slate-300'}`}>
                          {req.met ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Lock className="h-3 w-3 text-slate-400" />}
                          {req.label}
                        </span>
                        <span className={`font-mono ${req.met ? 'text-emerald-300' : 'text-amber-300'}`}>{req.currentText}</span>
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={props.onStartRescue}
                    disabled={!snap.rescueAvailable}
                    className="mt-3 w-full rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-400 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {snap.rescueAvailable ? 'Signal Rescue Helicopter' : 'Rescue Locked — Complete Requirements'}
                  </button>
                </div>

                <div className="rounded-xl border border-white/12 bg-white/5 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="font-display text-sm font-bold text-white">Region Cleanliness ({snap.regions.length} Areas)</h4>
                    <span className="font-mono text-[11px] text-sky-300 tabular-nums">{snap.exploredPct.toFixed(0)}% Explored</span>
                  </div>
                  {snap.regions.map((r) => (
                    <div key={r.id}>
                      <div className="flex justify-between text-xs tabular-nums">
                        <span className="text-slate-200">{r.name}</span>
                        <span className="font-mono text-emerald-300">{r.cleanPct.toFixed(0)}%</span>
                      </div>
                      <div className="mt-0.5 h-1.5 rounded-full bg-white/12">
                        <div className="h-full rounded-full bg-emerald-400" style={{ width: `${r.cleanPct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <div className="rounded-xl border border-white/15 bg-white/5 p-4">
                  <div className="flex items-center justify-between mb-2.5">
                    <h3 className="font-display text-sm font-bold text-white">Explored World Map</h3>
                    <span className="font-mono text-[11px] text-cyan-200 tabular-nums">{snap.exploredPct.toFixed(0)}% mapped</span>
                  </div>
                  <div className="flex justify-center">
                    <Minimap
                      entities={snap.minimapEntities}
                      tsunamiStage={snap.tsunamiStage}
                      exploredCells={snap.exploredCells}
                      size={280}
                      worldMode
                    />
                  </div>
                  <div className="mt-2.5 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[10px] text-slate-300">
                    <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-emerald-400" /> Recycler</span>
                    <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-orange-400" /> Camp</span>
                    <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-sky-300" /> Waterfall</span>
                    <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-amber-200" /> Village</span>
                    <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-stone-300" /> Ruins</span>
                    <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-yellow-400" /> Helipad</span>
                  </div>
                </div>

                <h3 className="font-display text-sm font-bold text-white">50-Day Survival Roadmap</h3>
                <div className="space-y-2 max-h-[30vh] overflow-y-auto pr-1">
                  {DAY_BRACKETS.map((b) => {
                    const current = snap.day >= b.start && snap.day <= b.end;
                    return (
                      <div
                        key={b.start}
                        className={`rounded-lg border px-3.5 py-2 text-xs ${
                          current ? 'border-emerald-400 bg-emerald-950/45' : 'border-white/10 bg-white/4'
                        }`}
                      >
                        <div className="flex justify-between">
                          <span className="font-semibold text-white">
                            Days {b.start}{b.end > b.start ? `–${b.end}` : ''}: {b.title}
                          </span>
                          <span className="font-mono text-[10px] text-amber-300">{b.threatLevel}</span>
                        </div>
                        <div className="mt-0.5 text-slate-300">{b.summary}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
