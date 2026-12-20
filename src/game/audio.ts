/**
 * Procedural Web Audio synthesizer — zero external files, 100% browser generated.
 */
export class GameAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private vacGain: GainNode | null = null;
  private vacOsc: OscillatorNode | null = null;
  private vacFilter: BiquadFilterNode | null = null;
  private oceanGain: GainNode | null = null;
  private waterfallGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private volume = 0.65;
  private initialized = false;
  private comboCount = 0;
  private lastCollectTime = 0;
  private lastStepTime = 0;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);

      // Shared white noise buffer
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sr * 2, sr);
      const data = buf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.08 * white) / 1.08;
        lastOut = data[i];
      }
      this.noiseBuffer = buf;

      // Ambient ocean waves surf loop
      const oceanSrc = this.ctx.createBufferSource();
      oceanSrc.buffer = buf;
      oceanSrc.loop = true;
      const oceanFilter = this.ctx.createBiquadFilter();
      oceanFilter.type = 'lowpass';
      oceanFilter.frequency.value = 320;
      this.oceanGain = this.ctx.createGain();
      this.oceanGain.gain.value = 0.12;
      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 0.14;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain);
      lfoGain.connect(oceanFilter.frequency);
      oceanSrc.connect(oceanFilter);
      oceanFilter.connect(this.oceanGain);
      this.oceanGain.connect(this.masterGain);
      oceanSrc.start();
      lfo.start();

      // Continuous Waterfall roaring layer (volume modulated by distance)
      const wfSrc = this.ctx.createBufferSource();
      wfSrc.buffer = buf;
      wfSrc.loop = true;
      const wfFilter = this.ctx.createBiquadFilter();
      wfFilter.type = 'bandpass';
      wfFilter.frequency.value = 540;
      wfFilter.Q.value = 0.65;
      this.waterfallGain = this.ctx.createGain();
      this.waterfallGain.gain.value = 0;
      wfSrc.connect(wfFilter);
      wfFilter.connect(this.waterfallGain);
      this.waterfallGain.connect(this.masterGain);
      wfSrc.start();

      // Continuous vacuum turbine layer (muted when idle)
      const vacNoise = this.ctx.createBufferSource();
      vacNoise.buffer = buf;
      vacNoise.loop = true;
      this.vacFilter = this.ctx.createBiquadFilter();
      this.vacFilter.type = 'bandpass';
      this.vacFilter.frequency.value = 420;
      this.vacFilter.Q.value = 1.4;

      this.vacOsc = this.ctx.createOscillator();
      this.vacOsc.type = 'sawtooth';
      this.vacOsc.frequency.value = 88;
      const oscGain = this.ctx.createGain();
      oscGain.gain.value = 0.16;

      this.vacGain = this.ctx.createGain();
      this.vacGain.gain.value = 0;

      vacNoise.connect(this.vacFilter);
      this.vacFilter.connect(this.vacGain);
      this.vacOsc.connect(oscGain);
      oscGain.connect(this.vacGain);
      this.vacGain.connect(this.masterGain);

      vacNoise.start();
      this.vacOsc.start();
      this.initialized = true;
    } catch {
      // AudioContext unavailable in restricted environments
    }
  }

  public setSettings(muted: boolean, volume: number): void {
    this.muted = muted;
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.05);
    }
  }

  public updateVacuum(active: boolean, pullingCount: number, level: number): void {
    if (!this.ctx || !this.vacGain || !this.vacOsc || !this.vacFilter) return;
    const now = this.ctx.currentTime;
    if (active) {
      const targetVol = 0.22 + Math.min(0.12, pullingCount * 0.015);
      const basePitch = 92 + level * 14 + Math.min(45, pullingCount * 4.5);
      const filterFreq = 480 + level * 95 + Math.min(600, pullingCount * 60);
      this.vacGain.gain.setTargetAtTime(targetVol, now, 0.06);
      this.vacOsc.frequency.setTargetAtTime(basePitch, now, 0.08);
      this.vacFilter.frequency.setTargetAtTime(filterFreq, now, 0.08);
    } else {
      this.vacGain.gain.setTargetAtTime(0, now, 0.09);
      this.vacOsc.frequency.setTargetAtTime(65, now, 0.14);
    }
  }

  public playCollectPop(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCollectTime < 0.045) return; // avoid clipping on huge swarms
    if (now - this.lastCollectTime < 0.65) {
      this.comboCount = Math.min(12, this.comboCount + 1);
    } else {
      this.comboCount = 0;
    }
    this.lastCollectTime = now;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const freq = 390 * Math.pow(1.06, this.comboCount);
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.48, now + 0.085);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playRecycleFanfare(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.075;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playUpgrade(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.35);
    });
  }

  public playWarning(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.linearRampToValueAtTime(195, now + 0.25);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  public updateWaterfallVolume(level: number): void {
    if (!this.ctx || !this.waterfallGain) return;
    const target = Math.max(0, Math.min(0.28, level * 0.28));
    this.waterfallGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.14);
  }

  public playFootstep(sprinting: boolean, surface: 'sand' | 'grass' | 'wood' | 'stone' | 'water' = 'sand'): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const gap = sprinting ? 0.26 : 0.4;
    if (now - this.lastStepTime < gap) return;
    this.lastStepTime = now;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = surface === 'water' ? 'lowpass' : 'bandpass';
    const freqMap = { sand: 620, grass: 980, wood: 290, stone: 1320, water: 440 };
    filter.frequency.value = freqMap[surface] + Math.random() * 180;
    const g = this.ctx.createGain();
    const vol = surface === 'wood' ? 0.1 : surface === 'water' ? 0.095 : sprinting ? 0.08 : 0.05;
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (surface === 'water' ? 0.14 : 0.09));
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now, Math.random() * 0.5, surface === 'water' ? 0.16 : 0.1);
  }

  public playDisposalClatter(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const f = 220 + Math.random() * 240;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 0.65, now + 0.07);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  public playWhaleCall(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(108, now + 1.8);
    osc.frequency.exponentialRampToValueAtTime(132, now + 2.8);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.45);
    g.gain.exponentialRampToValueAtTime(0.001, now + 3.1);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 3.2);
  }

  public playMonsterRoar(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    sub.type = 'triangle';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 2.0);
    sub.frequency.setValueAtTime(46, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 2.0);
    lp.type = 'lowpass';
    lp.frequency.value = 340;
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.2);
    osc.connect(lp);
    sub.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    sub.start(now);
    osc.stop(now + 2.25);
    sub.stop(now + 2.25);
  }

  public playMonsterStomp(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(68, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.28);
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  public playEerieAmbience(fearLevel: number): void {
    if (!this.ctx || !this.masterGain || this.muted || fearLevel < 0.15) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const base = 180 + Math.random() * 90;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.linearRampToValueAtTime(base * 0.72, now + 1.4);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.04 + fearLevel * 0.04, now + 0.35);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.6);
  }

  public playChaosHorn(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.9);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.2);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}
