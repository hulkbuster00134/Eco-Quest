import {
  CloudRain,
  Flame,
  HelpCircle,
  Play,
  RotateCcw,
  Settings,
  ShoppingBag,
  Skull,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import type { ChaosEventId, GameSettings, GameSnapshot } from '../game/types';

export function MainMenu({
  snap,
  onPlay,
  onContinue,
  onOpenHub,
  onOpenHowTo,
  onOpenSettings,
}: {
  snap: GameSnapshot;
  onPlay: () => void;
  onContinue: () => void;
  onOpenHub: () => void;
  onOpenHowTo: () => void;
  onOpenSettings: () => void;
}) {
  return (
    <div className="fixed inset-0 z-20 flex items-center bg-gradient-to-r from-slate-950/82 via-slate-950/40 to-transparent p-8 sm:p-16">
      <div className="max-w-lg text-white">
        <div className="font-mono text-xs font-semibold tracking-widest text-emerald-300">
          3D SURVIVAL &amp; CLEANING ADVENTURE
        </div>
        <h1 className="mt-2 font-display text-5xl sm:text-6xl font-extrabold tracking-tight leading-[1.03]">
          ECO QUEST
        </h1>
        <p className="mt-2 font-display text-xl font-medium text-sky-100">
          The 50-Day Island Survival
        </p>
        <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-200">
          Start with bare hands on a polluted tropical island. Progress sequentially
          through 9 cleaning machines and 7 upgrade slots, survive day/night threats,
          blue whale encounters, bandits, and 4-stage tsunamis, adopt pets, and earn
          your Day 50 helicopter rescue.
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          {snap.hasSave ? (
            <>
              <button
                onClick={onContinue}
                className="flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 font-display text-base font-bold text-slate-950 shadow-lg hover:bg-emerald-400 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                Continue (Day {snap.day})
              </button>
              <button
                onClick={onPlay}
                className="hud-panel rounded-xl px-5 py-3 text-sm font-semibold text-white hover:bg-sky-900/90 cursor-pointer"
              >
                New Campaign
              </button>
            </>
          ) : (
            <button
              onClick={onPlay}
              className="flex items-center gap-2 rounded-xl bg-emerald-500 px-7 py-3.5 font-display text-base font-bold text-slate-950 shadow-lg hover:bg-emerald-400 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              Start Day 1
            </button>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-5 text-sm font-medium text-slate-100">
          <button onClick={onOpenHub} className="flex items-center gap-1.5 hover:text-amber-300 cursor-pointer">
            <ShoppingBag className="h-4 w-4 text-amber-300" /> Equipment Hub
          </button>
          <button onClick={onOpenHowTo} className="flex items-center gap-1.5 hover:text-cyan-300 cursor-pointer">
            <HelpCircle className="h-4 w-4 text-cyan-300" /> How to Play
          </button>
          <button onClick={onOpenSettings} className="flex items-center gap-1.5 hover:text-emerald-300 cursor-pointer">
            <Settings className="h-4 w-4 text-emerald-300" /> Settings
          </button>
        </div>

        <div className="mt-8 text-xs text-slate-300 tabular-nums">
          {snap.initialWasteCount.toLocaleString()} items · {snap.regions.length} regions · 9 sequential tiers · 5 adoptable pets
        </div>
      </div>
    </div>
  );
}

export function PauseMenu({
  snap,
  onResume,
  onRestart,
  onOpenHub,
  onOpenSettings,
  onMainMenu,
  onTriggerChaos,
}: {
  snap: GameSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onOpenHub: () => void;
  onOpenSettings: () => void;
  onMainMenu: () => void;
  onTriggerChaos: (id: ChaosEventId) => void;
}) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/68 p-4">
      <div className="hud-panel-light w-full max-w-md rounded-2xl p-6 text-white">
        <h2 className="font-display text-2xl font-bold">Paused · Day {snap.day}</h2>
        <p className="mt-1 text-xs text-slate-300 tabular-nums">
          {snap.timePhase} ({snap.clockLabel}) · Clean: {snap.cleanlinessPct.toFixed(1)}% · HP: {Math.round(snap.health)}
        </p>

        <div className="mt-5 flex flex-col gap-2">
          <button onClick={onResume} className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer">
            <Play className="h-4 w-4 fill-current" /> Resume
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={onOpenHub} className="flex items-center justify-center gap-1.5 rounded-xl bg-white/10 py-2.5 text-xs font-semibold hover:bg-white/18 cursor-pointer">
              <ShoppingBag className="h-3.5 w-3.5 text-amber-300" /> Gear &amp; Upgrades
            </button>
            <button onClick={onOpenSettings} className="flex items-center justify-center gap-1.5 rounded-xl bg-white/10 py-2.5 text-xs font-semibold hover:bg-white/18 cursor-pointer">
              <Settings className="h-3.5 w-3.5 text-cyan-300" /> Settings
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={onRestart} className="flex items-center justify-center gap-1.5 rounded-xl bg-white/10 py-2 text-xs font-semibold hover:bg-white/18 cursor-pointer">
              <RotateCcw className="h-3.5 w-3.5" /> New Campaign
            </button>
            <button onClick={onMainMenu} className="flex items-center justify-center gap-1.5 rounded-xl bg-white/10 py-2 text-xs font-semibold hover:bg-white/18 cursor-pointer">
              Main Menu
            </button>
          </div>
        </div>

        <div className="mt-5 border-t border-white/12 pt-4">
          <div className="text-[11px] font-semibold text-amber-300">Trigger Island Event</div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button onClick={() => onTriggerChaos('whale')} className="flex items-center gap-1 rounded-lg bg-sky-900/75 px-2.5 py-1.5 text-[11px] hover:bg-sky-800 cursor-pointer"><Waves className="h-3 w-3" /> Blue Whale</button>
            <button onClick={() => onTriggerChaos('tsunami')} className="flex items-center gap-1 rounded-lg bg-cyan-900/75 px-2.5 py-1.5 text-[11px] hover:bg-cyan-800 cursor-pointer"><Waves className="h-3 w-3" /> Tsunami</button>
            <button onClick={() => onTriggerChaos('storm')} className="flex items-center gap-1 rounded-lg bg-slate-700/80 px-2.5 py-1.5 text-[11px] hover:bg-slate-600 cursor-pointer"><CloudRain className="h-3 w-3" /> Storm</button>
            <button onClick={() => onTriggerChaos('bandit')} className="flex items-center gap-1 rounded-lg bg-red-900/75 px-2.5 py-1.5 text-[11px] hover:bg-red-800 cursor-pointer"><Sparkles className="h-3 w-3" /> Bandits</button>
            <button onClick={() => onTriggerChaos('stalker')} className="flex items-center gap-1 rounded-lg bg-indigo-900/80 px-2.5 py-1.5 text-[11px] hover:bg-indigo-800 cursor-pointer"><Skull className="h-3 w-3" /> Stalker</button>
            <button onClick={() => onTriggerChaos('volcano')} className="flex items-center gap-1 rounded-lg bg-orange-900/75 px-2.5 py-1.5 text-[11px] hover:bg-orange-800 cursor-pointer"><Flame className="h-3 w-3" /> Volcano</button>
            <button onClick={() => onTriggerChaos('monster')} className="flex items-center gap-1 rounded-lg bg-amber-900/80 px-2.5 py-1.5 text-[11px] hover:bg-amber-800 cursor-pointer"><Skull className="h-3 w-3" /> Rare Beast</button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SettingsModal({
  settings,
  onChange,
  onClose,
}: {
  settings: GameSettings;
  onChange: (partial: Partial<GameSettings>) => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/65 p-4">
      <div className="hud-panel-light w-full max-w-md rounded-2xl p-6 text-white">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold">Settings</h2>
          <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"><X className="h-4 w-4" /></button>
        </div>

        <div className="mt-5 space-y-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-slate-200">
              {settings.muted ? <VolumeX className="h-4 w-4 text-red-300" /> : <Volume2 className="h-4 w-4 text-emerald-300" />} Audio
            </span>
            <button onClick={() => onChange({ muted: !settings.muted })} className="rounded-lg bg-white/12 px-3 py-1 text-xs font-semibold cursor-pointer">
              {settings.muted ? 'Muted' : 'Enabled'}
            </button>
          </div>

          <div>
            <div className="flex justify-between text-xs text-slate-300"><span>Master Volume</span><span className="font-mono">{Math.round(settings.masterVolume * 100)}%</span></div>
            <input type="range" min={0} max={1} step={0.05} value={settings.masterVolume} onChange={(e) => onChange({ masterVolume: parseFloat(e.target.value) })} className="mt-1.5 w-full accent-emerald-400" />
          </div>

          <div>
            <div className="flex justify-between text-xs text-slate-300"><span>Day/Night Cycle Speed</span><span className="font-mono">{settings.daySpeedMultiplier.toFixed(1)}x</span></div>
            <input type="range" min={0.5} max={4.0} step={0.5} value={settings.daySpeedMultiplier} onChange={(e) => onChange({ daySpeedMultiplier: parseFloat(e.target.value) })} className="mt-1.5 w-full accent-amber-400" />
          </div>

          <div>
            <div className="flex justify-between text-xs text-slate-300"><span>Mouse Sensitivity</span><span className="font-mono">{settings.mouseSensitivity.toFixed(1)}x</span></div>
            <input type="range" min={0.4} max={2.2} step={0.1} value={settings.mouseSensitivity} onChange={(e) => onChange({ mouseSensitivity: parseFloat(e.target.value) })} className="mt-1.5 w-full accent-cyan-400" />
          </div>

          <div className="flex items-center justify-between">
            <span className="text-slate-200">Chaos Director Events</span>
            <button onClick={() => onChange({ chaosEnabled: !settings.chaosEnabled })} className="rounded-lg bg-white/12 px-3 py-1 text-xs font-semibold cursor-pointer">
              {settings.chaosEnabled ? 'On' : 'Off'}
            </button>
          </div>
        </div>

        <button onClick={onClose} className="mt-6 w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer">
          Done
        </button>
      </div>
    </div>
  );
}

export function HowToPlayModal({ onClose }: { onClose: () => void }) {
  const rows = [
    ['W / A / S / D', 'Explore all 10 island regions'],
    ['Mouse / Right-Drag', 'Look around (click viewport to lock pointer)'],
    ['Hold Click / F', 'Pick up / vacuum rubbish into container'],
    ['Shift / Space', 'Sprint (uses Stamina) / Jump'],
    ['E', 'Recycle at Eco Station, Rest at Shelter, or Board Helicopter'],
    ['Q', 'Defensive Stun Pulse — repel bandits & night stalkers'],
    ['1 / 2 / 3 / 4', 'Use Coconut, First-Aid Kit, Solar Cell, or Stun Flare'],
    ['B / I / P / M', 'Open Gear Hub, Inventory, Pets, or Campaign Map'],
  ];
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/65 p-4">
      <div className="hud-panel-light w-full max-w-lg rounded-2xl p-6 text-white">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold">How to Play</h2>
          <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"><X className="h-4 w-4" /></button>
        </div>
        <div className="mt-4 space-y-1.5">
          {rows.map(([k, d]) => (
            <div key={k} className="flex items-center justify-between gap-4 border-b border-white/8 py-2 text-xs">
              <kbd className="rounded bg-white/12 px-2 py-1 font-mono text-cyan-200 whitespace-nowrap">{k}</kbd>
              <span className="text-right text-slate-200">{d}</span>
            </div>
          ))}
        </div>
        <button onClick={onClose} className="mt-5 w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer">
          Got It
        </button>
      </div>
    </div>
  );
}

export function MissionCompleteModal({ snap, onNext }: { snap: GameSnapshot; onNext: () => void }) {
  const r = snap.completedMissionReward;
  if (!r) return null;
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/68 p-4">
      <div className="hud-panel-light w-full max-w-md rounded-2xl p-7 text-center text-white">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
          <Trophy className="h-7 w-7" />
        </div>
        <div className="mt-3 text-xs font-semibold text-emerald-300">Mission Complete</div>
        <h2 className="mt-1 font-display text-2xl font-bold">{r.title}</h2>
        <div className="mt-5 grid grid-cols-3 gap-3 rounded-xl bg-white/6 p-4 tabular-nums">
          <div><div className="text-[11px] text-slate-400">Coins</div><div className="font-mono text-base font-bold text-amber-300">+{r.coins}</div></div>
          <div><div className="text-[11px] text-slate-400">Eco Pts</div><div className="font-mono text-base font-bold text-emerald-300">+{r.eco}</div></div>
          <div><div className="text-[11px] text-slate-400">Clean</div><div className="font-mono text-base font-bold text-cyan-200">{r.cleanPct.toFixed(1)}%</div></div>
        </div>
        <button onClick={onNext} className="mt-6 w-full rounded-xl bg-emerald-500 py-3 font-display text-base font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer">
          Continue Campaign
        </button>
      </div>
    </div>
  );
}

export function RescueCompleteModal({
  snap,
  onKeepPlaying,
  onNewCampaign,
}: {
  snap: GameSnapshot;
  onKeepPlaying: () => void;
  onNewCampaign: () => void;
}) {
  const stats = [
    ['Days Survived', `${snap.day}`],
    ['Waste Collected', snap.totalCollected.toLocaleString()],
    ['Coins Earned', snap.totalCoinsEarned.toLocaleString()],
    ['Equipment Unlocked', `${snap.ownedEquipmentLevels.length} / 9`],
    ['Disasters Survived', `${snap.disastersSurvived}`],
    ['Pets Adopted', `${snap.adoptedPets.length} / 5`],
    ['Final Cleanliness', `${snap.cleanlinessPct.toFixed(1)}%`],
    ['Regions Restored', `${snap.regions.filter((r) => r.cleanPct >= 60).length} / ${snap.regions.length}`],
  ];
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/78 p-4">
      <div className="hud-panel-light w-full max-w-lg rounded-2xl p-8 text-center text-white">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-400/20 text-amber-300">
          <Trophy className="h-8 w-8" />
        </div>
        <h2 className="mt-3 font-display text-3xl font-extrabold text-emerald-300">
          Rescued!
        </h2>
        <p className="mt-1 text-sm text-slate-200">
          You restored the lost island and boarded the rescue helicopter.
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2.5 text-left tabular-nums">
          {stats.map(([label, val]) => (
            <div key={label} className="rounded-lg bg-white/6 px-3.5 py-2.5">
              <div className="text-[11px] text-slate-400">{label}</div>
              <div className="font-mono text-sm font-bold text-white">{val}</div>
            </div>
          ))}
        </div>
        <div className="mt-6 flex gap-3">
          <button onClick={onKeepPlaying} className="flex-1 rounded-xl bg-emerald-500 py-3 text-sm font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer">
            Keep Cleaning
          </button>
          <button onClick={onNewCampaign} className="flex-1 rounded-xl bg-white/12 py-3 text-sm font-semibold hover:bg-white/20 cursor-pointer">
            New Campaign
          </button>
        </div>
      </div>
    </div>
  );
}
