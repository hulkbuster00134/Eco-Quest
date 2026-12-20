import {
  BatteryCharging,
  Coins,
  Flame,
  Heart,
  Leaf,
  Map as MapIcon,
  Moon,
  Package,
  Pause,
  PawPrint,
  Plane,
  Recycle,
  Shield,
  ShoppingBag,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Wind,
  Zap,
} from 'lucide-react';
import { CONSUMABLES, EQUIPMENT_LEVELS } from '../game/data';
import type { ConsumableId, GameSnapshot, HubTab } from '../game/types';
import { Minimap } from './Minimap';

interface GameHudProps {
  snap: GameSnapshot;
  onPause: () => void;
  onOpenHub: (tab: HubTab) => void;
  onRecycle: () => void;
  onPulse: () => void;
  onUseConsumable: (id: ConsumableId) => void;
}

export function GameHud({
  snap,
  onPause,
  onOpenHub,
  onRecycle,
  onPulse,
  onUseConsumable,
}: GameHudProps) {
  const eq = EQUIPMENT_LEVELS[Math.max(0, Math.min(EQUIPMENT_LEVELS.length - 1, snap.equippedLevel - 1))];
  const capPct = snap.effectiveCapacity > 0 ? Math.min(100, (snap.carryingCount / snap.effectiveCapacity) * 100) : 0;
  const batPct = snap.batteryMax > 0 ? Math.min(100, (snap.battery / snap.batteryMax) * 100) : 0;
  const hpPct = Math.max(0, Math.min(100, (snap.health / snap.maxHealth) * 100));
  const stamPct = Math.max(0, Math.min(100, (snap.stamina / snap.maxStamina) * 100));

  const PhaseIcon =
    snap.timePhase === 'Morning'
      ? Sunrise
      : snap.timePhase === 'Day'
        ? Sun
        : snap.timePhase === 'Sunset'
          ? Sunset
          : Moon;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3.5 sm:p-4">
      {/* TOP ROW */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Day Clock + Cleanliness + Survival Bars */}
        <div className="flex flex-col gap-2">
          <div className="hud-panel w-64 sm:w-72 rounded-xl px-3.5 py-2.5 text-white">
            <div className="flex items-center justify-between text-xs">
              <span className="font-display text-sm font-bold text-amber-300 tabular-nums">
                Day {snap.day} / 50
              </span>
              <span className="flex items-center gap-1 font-mono text-[11px] text-sky-200 tabular-nums">
                <PhaseIcon className="h-3.5 w-3.5" />
                {snap.timePhase} · {snap.clockLabel}
              </span>
            </div>

            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="text-[11px] font-medium text-emerald-300">Island cleanliness</span>
              <span className="font-mono text-sm font-semibold text-white tabular-nums">
                {snap.cleanlinessPct.toFixed(1)}%
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-300"
                style={{ width: `${Math.max(1, snap.cleanlinessPct)}%` }}
              />
            </div>

            {/* Survival Bars: Health & Stamina */}
            <div className="mt-2.5 grid grid-cols-2 gap-2.5 text-[11px] tabular-nums">
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 text-red-200">
                    <Heart className="h-3 w-3 text-red-400" /> HP
                  </span>
                  <span>{Math.round(snap.health)}</span>
                </div>
                <div className="mt-0.5 h-1.5 rounded-full bg-white/15">
                  <div
                    className={`h-full rounded-full ${hpPct < 30 ? 'bg-red-500' : 'bg-rose-400'}`}
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 text-amber-200">
                    <Zap className="h-3 w-3 text-amber-400" /> Stam
                  </span>
                  <span>{Math.round(snap.stamina)}</span>
                </div>
                <div className="mt-0.5 h-1.5 rounded-full bg-white/15">
                  <div className="h-full rounded-full bg-amber-400" style={{ width: `${stamPct}%` }} />
                </div>
              </div>
            </div>

            <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-300 tabular-nums">
              <span>{snap.currentRegionName}</span>
              <span>Elev {snap.elevation.toFixed(1)}m · {snap.totalCollected.toLocaleString()} collected</span>
            </div>
          </div>
        </div>

        {/* Top-Center: Active Disaster / Tsunami Evacuation Banner */}
        {snap.activeChaos && (
          <div className={`hud-panel max-w-md rounded-xl px-5 py-2.5 text-center ${snap.inFloodDanger ? 'border-red-400/80 bg-red-950/88' : 'border-amber-400/60'}`}>
            <div className={`font-display text-sm font-bold tracking-wide ${snap.inFloodDanger ? 'text-red-200' : 'text-amber-300'}`}>
              {snap.activeChaos.title} · {snap.activeChaos.timeLeft}s
            </div>
            <div className="text-xs text-slate-100">{snap.activeChaos.message}</div>
            {snap.inFloodDanger && (
              <div className="mt-1 font-mono text-[11px] font-bold text-red-300">
                WARNING: BELOW SAFE ELEVATION (NEED 3.8m+)
              </div>
            )}
          </div>
        )}

        {/* Top-Right: Currency + Quick Hub Buttons + Minimap */}
        <div className="flex flex-col items-end gap-2">
          <div className="hud-panel rounded-xl px-3.5 py-2 flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <Coins className="h-4 w-4 text-amber-400 shrink-0" />
              <span className="font-mono text-sm font-semibold text-amber-300 tabular-nums">
                {snap.coins.toLocaleString()}
              </span>
            </div>
            <div className="h-4 w-px bg-white/15" />
            <div className="flex items-center gap-1.5">
              <Leaf className="h-4 w-4 text-emerald-400 shrink-0" />
              <span className="font-mono text-sm font-semibold text-emerald-300 tabular-nums">
                {snap.ecoPoints.toLocaleString()}
              </span>
            </div>
            <div className="h-4 w-px bg-white/15" />
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
              <span className="font-mono text-xs font-semibold text-cyan-200 whitespace-nowrap">
                T{snap.equippedLevel}/9
              </span>
            </div>
          </div>

          <div className="pointer-events-auto flex flex-wrap justify-end gap-1.5">
            <button onClick={() => onOpenHub('equipment')} className="hud-panel flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold hover:bg-sky-900/90 cursor-pointer">
              <ShoppingBag className="h-3 w-3 text-amber-300" /> Gear (B)
            </button>
            <button onClick={() => onOpenHub('inventory')} className="hud-panel flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold hover:bg-sky-900/90 cursor-pointer">
              <Package className="h-3 w-3 text-cyan-300" /> Bag (I)
            </button>
            <button onClick={() => onOpenHub('pets')} className="hud-panel flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold hover:bg-sky-900/90 cursor-pointer">
              <PawPrint className="h-3 w-3 text-emerald-300" /> Pets (P)
            </button>
            <button onClick={() => onOpenHub('campaign')} className="hud-panel flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold hover:bg-sky-900/90 cursor-pointer">
              <MapIcon className="h-3 w-3 text-sky-300" /> Map (M)
            </button>
            <button onClick={onPause} className="hud-panel flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold hover:bg-sky-900/90 cursor-pointer">
              <Pause className="h-3 w-3" /> ESC
            </button>
          </div>

          {/* Live Minimap Radar */}
          <div className="hidden sm:block opacity-92">
            <Minimap
              entities={snap.minimapEntities}
              tsunamiStage={snap.tsunamiStage}
              exploredCells={snap.exploredCells}
            />
          </div>
        </div>
      </div>

      {/* CENTER RETICLE & CONTEXTUAL PROMPTS */}
      <div className="relative flex flex-1 flex-col items-center justify-center">
        {snap.toast && (
          <div
            className={`mb-14 rounded-lg px-4 py-1.5 text-xs font-semibold shadow-lg ${
              snap.toast.tone === 'warn'
                ? 'bg-red-950/90 text-red-100 border border-red-400/50'
                : snap.toast.tone === 'coin'
                  ? 'bg-amber-950/90 text-amber-100 border border-amber-400/50'
                  : snap.toast.tone === 'chaos'
                    ? 'bg-orange-950/90 text-orange-100 border border-orange-400/60'
                    : 'bg-emerald-950/90 text-emerald-100 border border-emerald-400/50'
            }`}
          >
            {snap.toast.text}
          </div>
        )}

        <div
          className={`flex items-center justify-center rounded-full border-2 transition-transform duration-100 ${
            snap.vacuumActive
              ? 'h-11 w-11 scale-110 border-cyan-300/90 shadow-[0_0_18px_rgba(34,211,238,0.65)]'
              : 'h-6 w-6 border-white/65'
          }`}
        >
          <div className={`h-1.5 w-1.5 rounded-full ${snap.vacuumActive ? 'bg-cyan-200' : 'bg-white/90'}`} />
        </div>

        {/* Contextual Action Prompts */}
        {snap.nearHelipad && snap.rescueActive && (
          <button
            onClick={onRecycle}
            className="pointer-events-auto mt-5 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-950/92 px-5 py-2.5 text-sm font-bold text-amber-100 cursor-pointer"
          >
            <Plane className="h-4 w-4 text-amber-300" />
            Press E to Board Rescue Helicopter!
          </button>
        )}
        {snap.nearShelter && !snap.nearHelipad && (
          <button
            onClick={onRecycle}
            className="pointer-events-auto mt-5 flex items-center gap-2 rounded-xl border border-amber-300/60 bg-orange-950/90 px-4 py-2 text-xs font-semibold text-amber-100 cursor-pointer"
          >
            <Flame className="h-4 w-4 text-orange-400" />
            {snap.nearShelterSafe
              ? 'Press E to Rest at Campsite (Heal + Restore Stamina)'
              : 'Enemies Nearby — Repel with [Q] before resting'}
          </button>
        )}
        {snap.nearRecycler && (
          <button
            onClick={onRecycle}
            disabled={snap.disposalAnimating}
            className="pointer-events-auto mt-5 flex items-center gap-2 rounded-xl border border-emerald-300/60 bg-emerald-950/90 px-4 py-2 text-sm font-semibold text-emerald-100 cursor-pointer disabled:opacity-80"
          >
            <Recycle className="h-4 w-4 text-emerald-300" />
            {snap.disposalAnimating
              ? `Unloading into Eco Sorting Bin... (${snap.carryingCount} left)`
              : snap.carryingCount > 0
                ? `Press E to Empty ${snap.carryingCount} items (+${snap.carryingValueCoins} coins)`
                : 'Eco Station Ready — Collect litter first'}
          </button>
        )}
        {snap.containerFull && !snap.nearRecycler && (
          <div className="mt-4 rounded-lg border border-red-400/60 bg-red-950/90 px-4 py-1.5 text-xs font-semibold text-red-100">
            Container full — follow the green beam to the Eco Recycling Station
          </div>
        )}
      </div>

      {/* BOTTOM ROW */}
      <div className="flex items-end justify-between gap-3">
        {/* Bottom-Left: Mission + Rescue CTA */}
        <div className="hud-panel w-64 sm:w-72 rounded-xl px-3.5 py-2.5 text-white">
          {snap.missionProgress ? (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[11px] font-medium text-sky-300">
                  Mission {snap.missionIndex + 1}/{snap.totalMissions}
                </span>
                <span className="font-mono text-xs text-slate-200 tabular-nums">
                  {snap.missionProgress.current}/{snap.missionProgress.target}
                </span>
              </div>
              <div className="mt-0.5 font-display text-sm font-bold text-white">
                {snap.missionProgress.mission.title}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-300 leading-snug">
                {snap.missionProgress.mission.description}
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-white/15">
                <div className="h-full rounded-full bg-sky-400" style={{ width: `${snap.missionProgress.pct}%` }} />
              </div>
            </>
          ) : (
            <div className="text-xs font-semibold text-emerald-300">
              {snap.rescueAvailable ? 'Rescue Unlocked! Signal Helicopter in Map (M)!' : 'Core missions complete — keep restoring & survive to Day 50!'}
            </div>
          )}
        </div>

        {/* Bottom-Center: Quick Consumables + Defensive Pulse */}
        <div className="pointer-events-auto hidden md:flex items-center gap-2">
          {CONSUMABLES.map((c) => {
            const count = snap.consumables[c.id] ?? 0;
            return (
              <button
                key={c.id}
                onClick={() => onUseConsumable(c.id)}
                disabled={count <= 0}
                className="hud-panel flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] hover:bg-sky-900/80 disabled:opacity-45 cursor-pointer"
                title={c.description}
              >
                <kbd className="font-mono text-cyan-200">{c.hotkey}</kbd>
                <span className="text-slate-100">{c.name.split(' ')[0]}</span>
                <span className="font-mono text-amber-300 tabular-nums">x{count}</span>
              </button>
            );
          })}
          <button
            onClick={onPulse}
            disabled={snap.pulseCooldown > 0}
            className="hud-panel flex items-center gap-1.5 rounded-lg border-amber-400/40 px-3 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-950/80 disabled:opacity-50 cursor-pointer"
          >
            <Shield className="h-3.5 w-3.5" />
            {snap.pulseCooldown > 0 ? `Q ${snap.pulseCooldown.toFixed(0)}s` : 'Pulse (Q)'}
          </button>
        </div>

        {/* Bottom-Right: Equipped Machine + Container + Battery */}
        <div className="hud-panel w-60 sm:w-68 rounded-xl px-3.5 py-2.5 text-white">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 truncate">
              <Wind className={`h-4 w-4 shrink-0 ${snap.vacuumActive ? 'text-cyan-300' : 'text-slate-400'}`} />
              <span className="font-display text-sm font-bold truncate">{eq.shortName}</span>
            </div>
            <span className="text-[11px] font-mono text-cyan-200">
              {snap.vacuumActive ? `Pull ${snap.vacuumPullingCount}` : 'Idle'}
            </span>
          </div>
          <div className="mt-1.5">
            <div className="flex justify-between text-[11px] text-slate-200 tabular-nums">
              <span>Container</span>
              <span className={snap.containerFull ? 'font-bold text-red-300' : ''}>
                {snap.carryingCount}/{snap.effectiveCapacity}
              </span>
            </div>
            <div className="mt-0.5 h-1.5 rounded-full bg-white/15">
              <div
                className={`h-full rounded-full ${snap.containerFull ? 'bg-red-500' : capPct > 78 ? 'bg-amber-400' : 'bg-cyan-400'}`}
                style={{ width: `${capPct}%` }}
              />
            </div>
          </div>
          <div className="mt-1.5">
            <div className="flex justify-between text-[11px] text-slate-200 tabular-nums">
              <span className="flex items-center gap-1"><BatteryCharging className="h-3 w-3 text-emerald-300" /> Battery</span>
              <span>{Math.round(batPct)}%</span>
            </div>
            <div className="mt-0.5 h-1.5 rounded-full bg-white/15">
              <div className={`h-full rounded-full ${batPct < 20 ? 'bg-red-400' : 'bg-emerald-400'}`} style={{ width: `${batPct}%` }} />
            </div>
          </div>
          <div className="mt-1.5 flex justify-between text-[10px] text-slate-300 tabular-nums">
            <span>{snap.effectiveSuctionRadius.toFixed(1)}m</span>
            <span>Pwr {snap.effectiveSuctionStrength.toFixed(0)}</span>
            <span>Def {snap.effectiveDefence}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
