import { Component, type ErrorInfo, type ReactNode, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { HubModal } from './components/HubModal';
import {
  HowToPlayModal,
  MainMenu,
  MissionCompleteModal,
  PauseMenu,
  RescueCompleteModal,
  SettingsModal,
} from './components/MenuOverlays';
import { EcoQuestEngine } from './game/engine';
import type { GameSnapshot } from './game/types';

class GameErrorBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state: { error: string | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error: error.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ECO QUEST runtime error:', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-sky-950 p-6 text-center text-white">
          <div className="font-display text-3xl font-extrabold tracking-tight">ECO QUEST</div>
          <div className="mt-3 max-w-md rounded-xl border border-amber-400/30 bg-slate-900/80 p-4 text-sm text-sky-100">
            <div className="font-semibold text-amber-300">Unable to start the game</div>
            <p className="mt-2 text-xs text-slate-300">{this.state.error}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function EcoQuestApp() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<EcoQuestEngine | null>(null);
  const [snap, setSnap] = useState<GameSnapshot | null>(null);
  const [initError, setInitError] = useState<string | null>(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    let engine: EcoQuestEngine | null = null;
    try {
      engine = new EcoQuestEngine(el, (nextSnap) => {
        setSnap(nextSnap);
      });
      engineRef.current = engine;
    } catch (err) {
      console.error('Failed to initialize EcoQuestEngine:', err);
      setInitError(
        err instanceof Error
          ? err.message
          : 'WebGL failed to initialize. Please enable hardware acceleration or try a modern browser.',
      );
    }
    return () => {
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  const engine = engineRef.current;

  return (
    <div className="relative h-full w-full overflow-hidden bg-sky-950">
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {initError && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-sky-950 p-6 text-center text-white">
          <div className="font-display text-3xl font-extrabold tracking-tight">ECO QUEST</div>
          <div className="mt-3 max-w-md rounded-xl border border-amber-400/30 bg-slate-900/80 p-4 text-sm text-sky-100">
            <div className="font-semibold text-amber-300">3D Graphics Initialization Failed</div>
            <p className="mt-2 text-xs text-slate-300">{initError}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {!snap && !initError && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-sky-950 text-white">
          <div className="font-display text-3xl font-extrabold tracking-tight">ECO QUEST</div>
          <div className="mt-2 text-sm text-sky-200">Loading 50-Day Island Survival...</div>
        </div>
      )}

      {snap && snap.mode === 'menu' && (
        <MainMenu
          snap={snap}
          onPlay={() => engine?.startNewGame()}
          onContinue={() => engine?.continueSavedGame()}
          onOpenHub={() => engine?.openHub('equipment')}
          onOpenHowTo={() => engine?.setMode('howto')}
          onOpenSettings={() => engine?.setMode('settings')}
        />
      )}

      {snap && snap.mode === 'playing' && (
        <GameHud
          snap={snap}
          onPause={() => engine?.setMode('paused')}
          onOpenHub={(tab) => engine?.openHub(tab)}
          onRecycle={() => {
            if (snap.nearHelipad || snap.nearShelter) {
              window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }));
            } else {
              engine?.tryRecycle();
            }
          }}
          onPulse={() => engine?.triggerDefensivePulse()}
          onUseConsumable={(id) => engine?.useConsumable(id)}
        />
      )}

      {snap && snap.mode === 'paused' && (
        <PauseMenu
          snap={snap}
          onResume={() => engine?.resumeGame()}
          onRestart={() => engine?.startNewGame()}
          onOpenHub={() => engine?.openHub('equipment')}
          onOpenSettings={() => engine?.setMode('settings')}
          onMainMenu={() => engine?.setMode('menu')}
          onTriggerChaos={(id) => engine?.triggerChaosManual(id)}
        />
      )}

      {snap && snap.mode === 'hub' && (
        <HubModal
          snap={snap}
          onTabChange={(t) => engine?.setHubTab(t)}
          onPurchaseEquipment={(lv) => engine?.purchaseEquipment(lv)}
          onEquipEquipment={(lv) => engine?.equipEquipment(lv)}
          onUpgradeSlot={(slot) => engine?.upgradeSlot(slot)}
          onBuyConsumable={(id) => engine?.buyConsumable(id)}
          onUseConsumable={(id) => engine?.useConsumable(id)}
          onAdoptPet={(id) => engine?.adoptPet(id)}
          onRenamePet={(id, name) => engine?.renamePet(id, name)}
          onAdvanceTime={(target) => engine?.advanceTime(target)}
          onStartRescue={() => engine?.startRescueSequence()}
          onClose={() => engine?.returnFromModal()}
        />
      )}

      {snap && snap.mode === 'settings' && (
        <SettingsModal
          settings={snap.settings}
          onChange={(p) => engine?.updateSettings(p)}
          onClose={() => engine?.returnFromModal()}
        />
      )}

      {snap && snap.mode === 'howto' && (
        <HowToPlayModal onClose={() => engine?.returnFromModal()} />
      )}

      {snap && snap.mode === 'mission_complete' && (
        <MissionCompleteModal snap={snap} onNext={() => engine?.nextMission()} />
      )}

      {snap && snap.mode === 'rescue_cinematic' && (
        <div className="pointer-events-none fixed inset-x-0 bottom-12 z-20 flex justify-center">
          <div className="hud-panel rounded-xl px-6 py-3 text-center text-white">
            <div className="font-display text-xl font-bold text-amber-300">Airborne — Rescue Successful!</div>
            <div className="text-xs text-slate-200">Leaving the restored island after Day {snap.day}...</div>
          </div>
        </div>
      )}

      {snap && snap.mode === 'rescue_complete' && (
        <RescueCompleteModal
          snap={snap}
          onKeepPlaying={() => engine?.resumeGame()}
          onNewCampaign={() => engine?.startNewGame()}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <GameErrorBoundary>
      <EcoQuestApp />
    </GameErrorBoundary>
  );
}
