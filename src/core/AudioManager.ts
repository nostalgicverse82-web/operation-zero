import { WEAPONS, WeaponId } from '../../shared/weapons';
import { GameSettings } from './SettingsManager';

export type FootstepSurface = 'concrete' | 'metal' | 'wood' | 'dirt';

export function resolveFootstepSurface(
  mapId?: string,
  worldY = 0,
  worldX = 0,
  worldZ = 0
): FootstepSurface {
  // Elevated catwalks, ramps, and platforms across industrial maps are steel deck plate
  if (worldY > 1.35) return 'metal';
  if (mapId === 'neon_foundry' || mapId === 'orbital_station') {
    // Center industrial bay & metal walkways
    if (Math.abs(worldX) < 10 && Math.abs(worldZ) < 14) return 'metal';
    return 'concrete';
  }
  if (mapId === 'dustline_outpost' || mapId === 'desert_outpost' || mapId === 'canyon_citadel') {
    return Math.abs(worldX) + Math.abs(worldZ) > 22 ? 'dirt' : 'concrete';
  }
  if (mapId === 'skyport_terminal') {
    if (Math.abs(worldX) < 8 && Math.abs(worldZ) < 13) return 'metal';
    return 'concrete';
  }
  if (mapId === 'cyberia_city') {
    return worldY > 0.25 ? 'wood' : 'concrete';
  }
  return 'concrete';
}

class AudioManagerImpl {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private settings: GameSettings | null = null;
  private lastFootstepMs = 0;
  private lastEventMs = new Map<string, number>();
  private unlockListenersBound = false;
  private userHasInteracted = false;

  // Ambient lobby bed + smooth ducking gain bus
  private ambientBus: GainNode | null = null;
  private ambientOscA: OscillatorNode | null = null;
  private ambientOscB: OscillatorNode | null = null;
  private ambientActive = false;

  // Map-specific gameplay ambient soundscape (very low bed, never drowns footsteps/gunfire)
  private mapAmbientBus: GainNode | null = null;
  private mapAmbientNodes: Array<{ stop?: () => void; disconnect: () => void }> = [];
  private activeMapAmbientId: string | null = null;

  // Adaptive audio voice polyphony cap for 4GB mobile stability
  private maxConcurrentVoices = 24;
  private activeVoiceExpiries: number[] = [];

  constructor() {
    this.bindAutoplayUnlockListeners();
  }

  private bindAutoplayUnlockListeners(): void {
    if (this.unlockListenersBound || typeof window === 'undefined') return;
    this.unlockListenersBound = true;
    const unlock = () => {
      this.userHasInteracted = true;
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.ambientActive) {
        this.ensureLobbyAmbienceRunning();
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
  }

  public configure(settings: GameSettings): void {
    this.settings = settings;
    if (this.ambientBus && this.ctx) {
      const target = this.settings.muted ? 0.0001 : Math.max(0.0001, this.getVolume('ambient') * 0.09);
      try {
        this.ambientBus.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
      } catch {
        // ignore closed context
      }
    }
    if (this.mapAmbientBus && this.ctx) {
      const mapTarget = this.settings.muted ? 0.0001 : Math.max(0.0001, this.getVolume('ambient') * 0.055);
      try {
        this.mapAmbientBus.gain.setTargetAtTime(mapTarget, this.ctx.currentTime, 0.1);
      } catch {
        // ignore closed context
      }
    }
  }

  public setMaxVoices(limit: number): void {
    this.maxConcurrentVoices = Math.max(6, Math.min(48, Math.floor(limit || 24)));
  }

  private tryAcquireVoice(durationMs: number, highPriority = false): boolean {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    // Prune expired voice slots in place
    let write = 0;
    for (let i = 0; i < this.activeVoiceExpiries.length; i++) {
      if (this.activeVoiceExpiries[i] > now) {
        this.activeVoiceExpiries[write++] = this.activeVoiceExpiries[i];
      }
    }
    this.activeVoiceExpiries.length = write;

    const effectiveLimit = highPriority
      ? this.maxConcurrentVoices + 4
      : this.maxConcurrentVoices;
    if (this.activeVoiceExpiries.length >= effectiveLimit) {
      return false;
    }
    this.activeVoiceExpiries.push(now + Math.max(40, durationMs));
    return true;
  }

  private shouldDebounce(eventKey: string, cooldownMs: number): boolean {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.lastEventMs.get(eventKey) ?? -Infinity;
    if (now - prev < cooldownMs) return true;
    this.lastEventMs.set(eventKey, now);
    return false;
  }

  private ensureContext(): AudioContext | null {
    if (this.settings?.muted) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
        this.createNoiseBuffer(this.ctx);
      } catch {
        return null;
      }
    }

    if (this.ctx.state === 'suspended') {
      if (this.userHasInteracted) {
        this.ctx.resume().catch(() => {});
      } else {
        // Respect browser autoplay policy without repeatedly hammering resume
        return null;
      }
    }
    return this.ctx;
  }

  private ensureLobbyAmbienceRunning(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.ambientOscA && this.ambientBus) return;
    try {
      const bus = ctx.createGain();
      const baseVol = Math.max(0.0001, this.getVolume('ambient') * 0.09);
      bus.gain.setValueAtTime(0.0001, ctx.currentTime);
      bus.gain.linearRampToValueAtTime(baseVol, ctx.currentTime + 0.9);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(240, ctx.currentTime);

      const oscA = ctx.createOscillator();
      oscA.type = 'sine';
      oscA.frequency.setValueAtTime(55, ctx.currentTime);

      const oscB = ctx.createOscillator();
      oscB.type = 'triangle';
      oscB.frequency.setValueAtTime(82.41, ctx.currentTime);

      const oscBGain = ctx.createGain();
      oscBGain.gain.setValueAtTime(0.32, ctx.currentTime);

      oscA.connect(filter);
      oscB.connect(oscBGain);
      oscBGain.connect(filter);
      filter.connect(bus);
      bus.connect(ctx.destination);

      oscA.start();
      oscB.start();
      this.ambientBus = bus;
      this.ambientOscA = oscA;
      this.ambientOscB = oscB;
    } catch {
      // ignore audio graph errors
    }
  }

  public startLobbyAmbience(): void {
    this.ambientActive = true;
    this.ensureLobbyAmbienceRunning();
  }

  public stopLobbyAmbience(): void {
    this.ambientActive = false;
    try {
      if (this.ambientBus && this.ctx) {
        const now = this.ctx.currentTime;
        this.ambientBus.gain.cancelScheduledValues(now);
        this.ambientBus.gain.setTargetAtTime(0.0001, now, 0.12);
      }
      const oldA = this.ambientOscA;
      const oldB = this.ambientOscB;
      this.ambientOscA = null;
      this.ambientOscB = null;
      this.ambientBus = null;
      if (oldA || oldB) {
        window.setTimeout(() => {
          try {
            oldA?.stop();
            oldB?.stop();
          } catch {
            // ignore
          }
        }, 320);
      }
    } catch {
      // ignore
    }
  }

  public startMapAmbience(mapId: string): void {
    // Synthesize location-tailored subtle ambience for all four maps (never drowns footsteps/gunfire)
    if (
      mapId !== 'neon_foundry' &&
      mapId !== 'dustline_outpost' &&
      mapId !== 'skyport_terminal' &&
      mapId !== 'cyberia_1999'
    ) {
      this.stopMapAmbience();
      return;
    }
    if (this.activeMapAmbientId === mapId && this.mapAmbientBus) return;
    this.stopMapAmbience();
    this.activeMapAmbientId = mapId;

    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const bus = ctx.createGain();
      const targetVol = this.settings?.muted ? 0.0001 : Math.max(0.0001, this.getVolume('ambient') * 0.055);
      bus.gain.setValueAtTime(0.0001, ctx.currentTime);
      bus.gain.linearRampToValueAtTime(targetVol, ctx.currentTime + 0.8);
      bus.connect(ctx.destination);

      const nodes: Array<{ stop?: () => void; disconnect: () => void }> = [bus];

      if (mapId === 'neon_foundry') {
        // Layered industrial foundry bed: breathing turbine sub-hum + high-altitude cooling steam air
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(165, ctx.currentTime);
        lp.connect(bus);

        const lpLfo = ctx.createOscillator();
        lpLfo.type = 'sine';
        lpLfo.frequency.setValueAtTime(0.09, ctx.currentTime);
        const lpLfoGain = ctx.createGain();
        lpLfoGain.gain.setValueAtTime(28, ctx.currentTime);
        lpLfo.connect(lpLfoGain);
        lpLfoGain.connect(lp.frequency);
        lpLfo.start();

        const humA = ctx.createOscillator();
        humA.type = 'sawtooth';
        humA.frequency.setValueAtTime(52, ctx.currentTime);
        const humAGain = ctx.createGain();
        humAGain.gain.setValueAtTime(0.26, ctx.currentTime);
        humA.connect(humAGain);
        humAGain.connect(lp);
        humA.start();

        const humB = ctx.createOscillator();
        humB.type = 'sine';
        humB.frequency.setValueAtTime(104, ctx.currentTime);
        const humBGain = ctx.createGain();
        humBGain.gain.setValueAtTime(0.2, ctx.currentTime);
        humB.connect(humBGain);
        humBGain.connect(lp);
        humB.start();
        nodes.push(lp, lpLfo, lpLfoGain, humA, humAGain, humB, humBGain);

        if (this.noiseBuffer) {
          // Subtle overhead cooling-vent / molten-draft hiss kept above primary footstep band
          const steamSrc = ctx.createBufferSource();
          steamSrc.buffer = this.noiseBuffer;
          steamSrc.loop = true;

          const steamBp = ctx.createBiquadFilter();
          steamBp.type = 'bandpass';
          steamBp.frequency.setValueAtTime(1950, ctx.currentTime);
          steamBp.Q.setValueAtTime(1.8, ctx.currentTime);

          const steamGain = ctx.createGain();
          steamGain.gain.setValueAtTime(0.075, ctx.currentTime);

          const steamLfo = ctx.createOscillator();
          steamLfo.type = 'sine';
          steamLfo.frequency.setValueAtTime(0.17, ctx.currentTime);
          const steamLfoGain = ctx.createGain();
          steamLfoGain.gain.setValueAtTime(0.025, ctx.currentTime);
          steamLfo.connect(steamLfoGain);
          steamLfoGain.connect(steamGain.gain);

          steamSrc.connect(steamBp);
          steamBp.connect(steamGain);
          steamGain.connect(bus);
          steamSrc.start();
          steamLfo.start();
          nodes.push(steamSrc, steamBp, steamGain, steamLfo, steamLfoGain);
        }
      } else if (mapId === 'dustline_outpost') {
        // Dual-band arid canyon wind: deep rolling mesa gusts + sparse high sand-drift shimmer
        if (this.noiseBuffer) {
          const src = ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          src.loop = true;

          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(320, ctx.currentTime);
          bp.Q.setValueAtTime(2.4, ctx.currentTime);

          const windGain = ctx.createGain();
          windGain.gain.setValueAtTime(0.72, ctx.currentTime);

          const lfo = ctx.createOscillator();
          lfo.type = 'sine';
          lfo.frequency.setValueAtTime(0.11, ctx.currentTime);
          const lfoGain = ctx.createGain();
          lfoGain.gain.setValueAtTime(135, ctx.currentTime);
          lfo.connect(lfoGain);
          lfoGain.connect(bp.frequency);

          src.connect(bp);
          bp.connect(windGain);
          windGain.connect(bus);
          src.start();
          lfo.start();
          nodes.push(src, bp, windGain, lfo, lfoGain);

          const sandSrc = ctx.createBufferSource();
          sandSrc.buffer = this.noiseBuffer;
          sandSrc.loop = true;

          const sandBp = ctx.createBiquadFilter();
          sandBp.type = 'bandpass';
          sandBp.frequency.setValueAtTime(2150, ctx.currentTime);
          sandBp.Q.setValueAtTime(3.4, ctx.currentTime);

          const sandGain = ctx.createGain();
          sandGain.gain.setValueAtTime(0.085, ctx.currentTime);

          const sandLfo = ctx.createOscillator();
          sandLfo.type = 'sine';
          sandLfo.frequency.setValueAtTime(0.19, ctx.currentTime);
          const sandLfoGain = ctx.createGain();
          sandLfoGain.gain.setValueAtTime(0.035, ctx.currentTime);
          sandLfo.connect(sandLfoGain);
          sandLfoGain.connect(sandGain.gain);

          sandSrc.connect(sandBp);
          sandBp.connect(sandGain);
          sandGain.connect(bus);
          sandSrc.start();
          sandLfo.start();
          nodes.push(sandSrc, sandBp, sandGain, sandLfo, sandLfoGain);
        }
      } else if (mapId === 'skyport_terminal') {
        // High-altitude pressurized concourse ventilation + refined warm fifth room-tone
        const lp = ctx.createBiquadFilter();
        lp.type = 'bandpass';
        lp.frequency.setValueAtTime(380, ctx.currentTime);
        lp.Q.setValueAtTime(1.5, ctx.currentTime);
        lp.connect(bus);

        const hvacLfo = ctx.createOscillator();
        hvacLfo.type = 'sine';
        hvacLfo.frequency.setValueAtTime(0.07, ctx.currentTime);
        const hvacLfoGain = ctx.createGain();
        hvacLfoGain.gain.setValueAtTime(45, ctx.currentTime);
        hvacLfo.connect(hvacLfoGain);
        hvacLfoGain.connect(lp.frequency);
        hvacLfo.start();
        nodes.push(lp, hvacLfo, hvacLfoGain);

        if (this.noiseBuffer) {
          const air = ctx.createBufferSource();
          air.buffer = this.noiseBuffer;
          air.loop = true;
          const airGain = ctx.createGain();
          airGain.gain.setValueAtTime(0.42, ctx.currentTime);
          air.connect(airGain);
          airGain.connect(lp);
          air.start();
          nodes.push(air, airGain);
        }

        const toneA = ctx.createOscillator();
        toneA.type = 'sine';
        toneA.frequency.setValueAtTime(110, ctx.currentTime);
        const toneAGain = ctx.createGain();
        toneAGain.gain.setValueAtTime(0.13, ctx.currentTime);
        toneA.connect(toneAGain);
        toneAGain.connect(bus);
        toneA.start();

        const toneB = ctx.createOscillator();
        toneB.type = 'sine';
        toneB.frequency.setValueAtTime(164.81, ctx.currentTime);
        const toneBGain = ctx.createGain();
        toneBGain.gain.setValueAtTime(0.065, ctx.currentTime);
        toneB.connect(toneBGain);
        toneBGain.connect(bus);
        toneB.start();
        nodes.push(toneA, toneAGain, toneB, toneBGain);
      } else if (mapId === 'cyberia_1999') {
        // Nocturnal megacity distant skyline wind + subtle metro transformer hum
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(220, ctx.currentTime);
        lp.connect(bus);

        if (this.noiseBuffer) {
          const cityAir = ctx.createBufferSource();
          cityAir.buffer = this.noiseBuffer;
          cityAir.loop = true;
          const airGain = ctx.createGain();
          airGain.gain.setValueAtTime(0.32, ctx.currentTime);
          cityAir.connect(airGain);
          airGain.connect(lp);
          cityAir.start();
          nodes.push(cityAir, airGain);
        }

        const railHum = ctx.createOscillator();
        railHum.type = 'triangle';
        railHum.frequency.setValueAtTime(60, ctx.currentTime);
        const railGain = ctx.createGain();
        railGain.gain.setValueAtTime(0.2, ctx.currentTime);
        railHum.connect(railGain);
        railGain.connect(lp);
        railHum.start();
        nodes.push(lp, railHum, railGain);
      }

      this.mapAmbientBus = bus;
      this.mapAmbientNodes = nodes;
    } catch {
      // ignore audio graph errors
    }
  }

  public stopMapAmbience(): void {
    this.activeMapAmbientId = null;
    const oldBus = this.mapAmbientBus;
    const oldNodes = this.mapAmbientNodes;
    this.mapAmbientBus = null;
    this.mapAmbientNodes = [];
    try {
      if (oldBus && this.ctx) {
        const now = this.ctx.currentTime;
        oldBus.gain.cancelScheduledValues(now);
        oldBus.gain.setTargetAtTime(0.0001, now, 0.1);
      }
      if (oldNodes.length > 0) {
        window.setTimeout(() => {
          for (const n of oldNodes) {
            try {
              n.stop?.();
              n.disconnect();
            } catch {
              // ignore
            }
          }
        }, 280);
      }
    } catch {
      // ignore
    }
  }

  public duckAmbience(durationMs = 900): void {
    if (!this.ambientBus || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const normalVol = Math.max(0.0001, this.getVolume('ambient') * 0.09);
      const duckedVol = Math.max(0.0001, normalVol * 0.25);
      this.ambientBus.gain.cancelScheduledValues(now);
      this.ambientBus.gain.setTargetAtTime(duckedVol, now, 0.04);
      this.ambientBus.gain.setTargetAtTime(normalVol, now + durationMs * 0.001, 0.28);
    } catch {
      // ignore
    }
  }

  private createNoiseBuffer(ctx: AudioContext): void {
    const bufferSize = ctx.sampleRate * 0.5;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  private getVolume(category: 'sfx' | 'ui' | 'weapon' | 'movement' | 'ambient'): number {
    if (!this.settings || this.settings.muted) return 0;
    const master = this.settings.masterVolume ?? 0.75;
    const sfx = this.settings.sfxVolume ?? 0.85;
    if (category === 'ui') {
      return Math.max(0, Math.min(1, master * (this.settings.uiVolume ?? 0.7)));
    }
    if (category === 'weapon') {
      return Math.max(0, Math.min(1, master * sfx * (this.settings.weaponVolume ?? 0.9)));
    }
    if (category === 'movement') {
      return Math.max(0, Math.min(1, master * sfx * (this.settings.movementVolume ?? 0.75)));
    }
    if (category === 'ambient') {
      return Math.max(0, Math.min(1, master * (this.settings.ambientVolume ?? 0.45)));
    }
    return Math.max(0, Math.min(1, master * sfx));
  }

  private gainValue(
    base: number,
    category: 'sfx' | 'ui' | 'weapon' | 'movement' | 'ambient' = 'sfx'
  ): number {
    return Math.max(0.001, base * this.getVolume(category));
  }

  public playBootChord(): void {
    const ctx = this.ensureContext();
    const vol = this.getVolume('ui') * 0.25;
    if (!ctx || vol <= 0.001) return;

    const now = ctx.currentTime;
    const freqs = [110, 164.81, 220, 329.63];
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f * 0.98, now);
      osc.frequency.exponentialRampToValueAtTime(f, now + 0.35);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol * 0.3, now + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.0);
    }
  }

  public playUiClick(): void {
    const ctx = this.ensureContext();
    const vol = this.getVolume('ui') * 0.3;
    if (!ctx || vol <= 0.001) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.045);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playUiConfirm(): void {
    const ctx = this.ensureContext();
    const vol = this.getVolume('ui') * 0.35;
    if (!ctx || vol <= 0.001) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.setValueAtTime(783.99, now + 0.055);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playScopeZoom(): void {
    const ctx = this.ensureContext();
    const vol = this.getVolume('weapon') * 0.22;
    if (!ctx || vol <= 0.001) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.045);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playWeaponFire(weaponId: WeaponId): void {
    const ctx = this.ensureContext();
    const vol = this.getVolume('weapon') * 0.48;
    if (!ctx || vol <= 0.001) return;
    if (!this.tryAcquireVoice(190, true)) return;

    const def = WEAPONS[weaponId] || WEAPONS.assault_rifle;
    const arch = def.archetype || 'assault_rifle';
    const family = def.family;
    const delivery = def.delivery;
    const isSuppressed = Boolean(def.suppressed);

    const now = ctx.currentTime;
    const pitchJitter = 0.94 + Math.random() * 0.12;

    // 1. Sub/Body punch oscillator
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();

    let startFreq = 190 * pitchJitter;
    let endFreq = 45;
    let duration = 0.11;
    let bodyGain = isSuppressed ? vol * 0.58 : vol;

    if (delivery === 'support_heal' || (def.healAmount ?? 0) > 0) {
      startFreq = 720 * pitchJitter;
      endFreq = 980;
      duration = 0.085;
      osc.type = 'sine';
      bodyGain = vol * 0.72;
    } else if (delivery === 'cone_beam' || weaponId === 'flamethrower') {
      startFreq = 115 * pitchJitter;
      endFreq = 58;
      duration = 0.12;
      osc.type = 'triangle';
      bodyGain = vol * 0.65;
    } else if (weaponId === 'crossbow') {
      startFreq = 340 * pitchJitter;
      endFreq = 92;
      duration = 0.095;
      osc.type = 'triangle';
      bodyGain = vol * 0.78;
    } else if (family === 'launcher' || delivery === 'explosive_projectile') {
      startFreq = 110 * pitchJitter;
      endFreq = 26;
      duration = 0.29;
      osc.type = 'triangle';
      bodyGain = vol * 1.1;
    } else if (isSuppressed) {
      startFreq = 310 * pitchJitter;
      endFreq = 75;
      duration = 0.055;
      osc.type = 'triangle';
    } else if (arch === 'experimental') {
      startFreq = 580 * pitchJitter;
      endFreq = 115;
      duration = 0.13;
      osc.type = 'sawtooth';
    } else if (family === 'dmr') {
      startFreq = 165 * pitchJitter;
      endFreq = 38;
      duration = 0.18;
      osc.type = 'sawtooth';
      bodyGain = vol * 1.02;
    } else if (family === 'lmg') {
      startFreq = 155 * pitchJitter;
      endFreq = 40;
      duration = 0.14;
      osc.type = 'sawtooth';
      bodyGain = vol * 1.04;
    } else if (arch === 'pistol') {
      startFreq = (def.bodyDamage >= 45 ? 165 : 290) * pitchJitter;
      endFreq = def.bodyDamage >= 45 ? 38 : 72;
      duration = def.bodyDamage >= 45 ? 0.16 : 0.075;
      osc.type = 'sawtooth';
    } else if (arch === 'smg') {
      startFreq = 260 * pitchJitter;
      endFreq = 65;
      duration = 0.08;
      osc.type = 'sawtooth';
    } else if (arch === 'sniper_rifle') {
      startFreq = 140 * pitchJitter;
      endFreq = 28;
      duration = 0.28;
      osc.type = 'sawtooth';
      bodyGain = vol * 1.08;
    } else if (arch === 'shotgun') {
      startFreq = 125 * pitchJitter;
      endFreq = 32;
      duration = 0.22;
      osc.type = 'triangle';
      bodyGain = vol * 1.05;
    } else {
      osc.type = 'sawtooth';
    }

    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);

    oscGain.gain.setValueAtTime(bodyGain, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);

    // 2. Crisp mechanical / acoustic noise burst
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type =
        isSuppressed || delivery === 'cone_beam' ? 'lowpass' : 'bandpass';
      filter.frequency.setValueAtTime(
        isSuppressed
          ? 900
          : delivery === 'cone_beam'
          ? 680
          : delivery === 'support_heal'
          ? 2800
          : family === 'launcher'
          ? 720
          : arch === 'experimental'
          ? 2400
          : arch === 'sniper_rifle'
          ? 1800
          : arch === 'shotgun'
          ? 950
          : arch === 'pistol'
          ? 1650
          : 1400,
        now
      );
      filter.Q.setValueAtTime(isSuppressed ? 0.8 : 1.2, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(vol * (isSuppressed ? 0.35 : 0.75), now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + duration * 0.85);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + duration);
    }
  }

  public playEmptyClick(): void {
    const ctx = this.ensureContext();
    const vol = this.getVolume('weapon') * 0.3;
    if (!ctx || vol <= 0.001) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1100, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.03);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playReload(
    stage:
      | 'start'
      | 'mag_out'
      | 'mag_in'
      | 'bolt'
      | 'hk_slap'
      | 'paddle_slap'
      | 'drum_out'
      | 'drum_in'
      | 'complete',
    weaponId?: WeaponId
  ): void {
    if (this.shouldDebounce(`reload_${stage}`, 70)) return;
    const ctx = this.ensureContext();
    const vol = this.getVolume('weapon') * 0.36;
    if (!ctx || vol <= 0.001) return;

    const def = weaponId ? WEAPONS[weaponId] : undefined;
    const isHeavy =
      def?.category === 'Sniper' ||
      def?.category === 'LMG' ||
      def?.category === 'Launcher' ||
      weaponId === 'heavy_assault_rifle' ||
      weaponId === 'heavy_rifle';
    const isLight = def?.category === 'Pistol' || def?.category === 'SMG';
    const pitchScale = isHeavy ? 0.78 : isLight ? 1.2 : 1.0;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    let durationSec = 0.115;
    let noiseFreq = 1450;
    let noiseQ = 2.6;
    let noiseGainScale = 0.42;

    if (stage === 'hk_slap') {
      // Iconic MP5-SD open-palm slap + spring-loaded roller-delayed bolt slam forward
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(640 * pitchScale, now);
      osc.frequency.exponentialRampToValueAtTime(190 * pitchScale, now + 0.032);
      osc.frequency.setValueAtTime(480 * pitchScale, now + 0.035);
      osc.frequency.exponentialRampToValueAtTime(920 * pitchScale, now + 0.095);
      durationSec = 0.11;
      noiseFreq = 2900;
      noiseQ = 1.9;
      noiseGainScale = 0.72;
    } else if (stage === 'paddle_slap') {
      // M16A4 ping-pong bolt catch paddle tap + sharp aluminum receiver bolt snap
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520 * pitchScale, now);
      osc.frequency.exponentialRampToValueAtTime(860 * pitchScale, now + 0.075);
      durationSec = 0.09;
      noiseFreq = 2650;
      noiseQ = 3.1;
      noiseGainScale = 0.58;
    } else if (stage === 'drum_out') {
      // PP-90M1 heavy steel drum twist-unlatch & weighty low-mid clunk
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(115, now + 0.13);
      durationSec = 0.145;
      noiseFreq = 980;
      noiseQ = 2.0;
      noiseGainScale = 0.55;
    } else if (stage === 'drum_in') {
      // PP-90M1 heavy drum seat thump + steel lock click
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.09);
      durationSec = 0.13;
      noiseFreq = 1320;
      noiseQ = 2.2;
      noiseGainScale = 0.6;
    } else if (stage === 'start' || stage === 'mag_out') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420 * pitchScale, now);
      osc.frequency.linearRampToValueAtTime(220 * pitchScale, now + 0.09);
      noiseFreq = 1480;
    } else if (stage === 'mag_in') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(270 * pitchScale, now);
      osc.frequency.exponentialRampToValueAtTime(540 * pitchScale, now + 0.068);
      noiseFreq = 1820;
      noiseGainScale = 0.5;
    } else {
      // bolt rack / reload complete metallic lock
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(360 * pitchScale, now);
      osc.frequency.linearRampToValueAtTime(760 * pitchScale, now + 0.095);
      noiseFreq = 2450;
      noiseGainScale = 0.54;
    }

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.01);

    // Synchronized mechanical metallic transient overlay
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(noiseFreq * pitchScale, now);
      bp.Q.setValueAtTime(noiseQ, now);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(vol * noiseGainScale, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + Math.min(0.085, durationSec * 0.65));
      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + Math.min(0.09, durationSec * 0.7));
    }
  }

  public playWeaponSwitch(weaponId?: WeaponId): void {
    if (this.shouldDebounce('weapon_switch', 90)) return;
    const ctx = this.ensureContext();
    const vol = this.getVolume('weapon') * 0.25;
    if (!ctx || vol <= 0.001) return;

    const def = weaponId ? WEAPONS[weaponId] : undefined;
    const isHeavy = def?.category === 'Sniper' || def?.category === 'LMG' || def?.category === 'Launcher';
    const isLight = def?.category === 'Pistol' || def?.category === 'SMG';
    const pitchScale = isHeavy ? 0.76 : isLight ? 1.28 : 1.0;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(300 * pitchScale, now);
    osc.frequency.exponentialRampToValueAtTime(560 * pitchScale, now + 0.065);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.072);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.078);

    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(1100 * pitchScale, now);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(vol * 0.35, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      noise.connect(hp);
      hp.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.075);
    }
  }

  public playHitmarker(isHeadshot: boolean): void {
    const ctx = this.ensureContext();
    const vol = this.getVolume('sfx') * 0.45;
    if (!ctx || vol <= 0.001) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isHeadshot ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isHeadshot ? 1950 : 1280, now);
    osc.frequency.exponentialRampToValueAtTime(isHeadshot ? 980 : 620, now + 0.065);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  public playElimination(): void {
    const ctx = this.ensureContext();
    const vol = this.getVolume('sfx') * 0.48;
    if (!ctx || vol <= 0.001) return;

    const now = ctx.currentTime;
    const notes = [587.33, 880, 1174.66];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.19);
    });
  }

  public playDamageTaken(): void {
    const ctx = this.ensureContext();
    const vol = this.getVolume('sfx') * 0.42;
    if (!ctx || vol <= 0.001) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.14);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playJump(): void {
    const ctx = this.ensureContext();
    const vol = this.getVolume('movement') * 0.24;
    if (!ctx || vol <= 0.001) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.08);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playLand(fallSpeed = 4.0, surface: FootstepSurface = 'concrete'): void {
    if (this.shouldDebounce('land', 140)) return;
    const ctx = this.ensureContext();
    const scale = Math.max(0.45, Math.min(1.3, fallSpeed / 7.5));
    const vol = this.getVolume('movement') * 0.28 * scale;
    if (!ctx || vol <= 0.001) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = surface === 'metal' ? 'triangle' : 'sine';
    const startFreq = surface === 'metal' ? 148 : surface === 'wood' ? 128 : surface === 'dirt' ? 92 : 115;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.09);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.105);

    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(
        surface === 'metal' ? 1450 : surface === 'dirt' ? 620 : surface === 'wood' ? 840 : 960,
        now
      );
      filter.Q.setValueAtTime(surface === 'metal' ? 2.4 : 1.1, now);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(vol * 0.45, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.095);
    }
  }

  public playSlide(): void {
    const ctx = this.ensureContext();
    const vol = this.getVolume('movement') * 0.28;
    if (!ctx || vol <= 0.001 || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.25);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.27);
  }

  public playFootstep(
    sprinting: boolean,
    surface: FootstepSurface = 'concrete',
    foot: 'left' | 'right' = 'left',
    phaseTriggered = false
  ): void {
    const nowMs = performance.now();
    // Phase-locked calls use a tight anti-double-trigger guard; legacy fallback keeps interval gating
    const minInterval = phaseTriggered ? 130 : sprinting ? 260 : 370;
    if (nowMs - this.lastFootstepMs < minInterval) return;
    this.lastFootstepMs = nowMs;

    const ctx = this.ensureContext();
    const sprintBoost = sprinting ? 1.24 : 1.0;
    const vol = this.getVolume('movement') * 0.16 * sprintBoost;
    if (!ctx || vol <= 0.001) return;

    const now = ctx.currentTime;
    const footPitchOffset = foot === 'left' ? 0.96 : 1.05;
    const jitter = 0.94 + Math.random() * 0.12;

    // 1. Sub-heel impact body
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = surface === 'metal' ? 'triangle' : 'sine';
    const baseFreq =
      surface === 'metal'
        ? 142
        : surface === 'wood'
          ? 118
          : surface === 'dirt'
            ? 84
            : 102;
    osc.frequency.setValueAtTime(baseFreq * footPitchOffset * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.048);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.052);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.058);

    // 2. Surface-dependent grit / deck-clank transient
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      const surfFreq =
        surface === 'metal'
          ? 1950
          : surface === 'wood'
            ? 780
            : surface === 'dirt'
              ? 560
              : 1220;
      filter.frequency.setValueAtTime(surfFreq * jitter, now);
      filter.Q.setValueAtTime(surface === 'metal' ? 3.2 : surface === 'dirt' ? 0.8 : 1.5, now);

      const nGain = ctx.createGain();
      const gritGain = surface === 'dirt' ? 0.42 : surface === 'metal' ? 0.36 : 0.28;
      nGain.gain.setValueAtTime(vol * gritGain, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.052);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.058);
    }
  }

  public playWallImpact(): void {
    const ctx = this.ensureContext();
    const vol = this.getVolume('sfx') * 0.16;
    if (!ctx || vol <= 0.001) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640 + Math.random() * 180, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.04);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playMatchEvent(event: 'start' | 'end' | 'objective'): void {
    const ctx = this.ensureContext();
    const vol = this.getVolume('ui') * 0.34;
    if (!ctx || vol <= 0.001) return;

    const now = ctx.currentTime;
    const notes =
      event === 'start'
        ? [440, 554.37, 659.25]
        : event === 'end'
        ? [659.25, 523.25, 329.63]
        : [523.25, 659.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.08;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.23);
    });
  }

  public playExplosion(distanceMeters = 6, isRocket = false): void {
    const ctx = this.ensureContext();
    const atten = Math.max(0.18, Math.min(1.0, 1 - distanceMeters / 55));
    const vol = this.getVolume('weapon') * 0.72 * atten;
    if (!ctx || vol <= 0.001) return;

    const now = ctx.currentTime;

    // 1. Deep sub-bass concussion boom
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(isRocket ? 105 : 88, now);
    subOsc.frequency.exponentialRampToValueAtTime(22, now + 0.52);
    subGain.gain.setValueAtTime(vol, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
    subOsc.connect(subGain);
    subGain.connect(ctx.destination);
    subOsc.start(now);
    subOsc.stop(now + 0.58);

    // 2. Mid-punch detonation transient
    const punchOsc = ctx.createOscillator();
    const punchGain = ctx.createGain();
    punchOsc.type = 'triangle';
    punchOsc.frequency.setValueAtTime(260, now);
    punchOsc.frequency.exponentialRampToValueAtTime(38, now + 0.19);
    punchGain.gain.setValueAtTime(vol * 0.85, now);
    punchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    punchOsc.connect(punchGain);
    punchGain.connect(ctx.destination);
    punchOsc.start(now);
    punchOsc.stop(now + 0.22);

    // 3. Filtered blast wave noise roar & debris tail
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(isRocket ? 1150 : 920, now);
      filter.frequency.exponentialRampToValueAtTime(140, now + 0.48);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(vol * 0.9, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.49);
    }
  }

  public playIntroAtmosphere(): void {
    if (this.shouldDebounce('intro_atmo', 600)) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      this.duckAmbience(2100);
      const now = ctx.currentTime;
      const vol = this.gainValue(0.18, 'sfx');

      for (const [freq, mult] of [
        [55, 1.0],
        [82.4, 0.55],
        [110, 0.35],
      ] as const) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(160, now);
        filter.frequency.exponentialRampToValueAtTime(640, now + 1.4);

        osc.frequency.setValueAtTime(freq * 0.96, now);
        osc.frequency.exponentialRampToValueAtTime(freq, now + 1.6);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(vol * mult, now + 0.45);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 2.2);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 2.25);
      }
    } catch {
      // ignore autoplay block
    }
  }

  public playLogoReveal(): void {
    if (this.shouldDebounce('logo_reveal', 450)) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      this.duckAmbience(1200);
      const now = ctx.currentTime;
      const vol = this.gainValue(0.24, 'sfx');

      const sub = ctx.createOscillator();
      const subG = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(130, now);
      sub.frequency.exponentialRampToValueAtTime(34, now + 0.48);
      subG.gain.setValueAtTime(vol, now);
      subG.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      sub.connect(subG);
      subG.connect(ctx.destination);
      sub.start(now);
      sub.stop(now + 0.52);

      const notes = [220, 330, 440, 659.25];
      notes.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        const t0 = now + idx * 0.06;
        osc.frequency.setValueAtTime(f, t0);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(vol * 0.55, t0 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.65);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.68);
      });
    } catch {
      // ignore
    }
  }

  public playWelcomeReveal(): void {
    if (this.shouldDebounce('welcome_reveal', 500)) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      this.duckAmbience(1100);
      const now = ctx.currentTime;
      const vol = this.gainValue(0.22, 'sfx');

      const chord = [261.63, 329.63, 392.0, 523.25];
      chord.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = i === 0 ? 'triangle' : 'sine';
        const start = now + i * 0.055;
        osc.frequency.setValueAtTime(freq, start);
        g.gain.setValueAtTime(0.001, start);
        g.gain.linearRampToValueAtTime(vol * (0.65 - i * 0.1), start + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, start + 0.72);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.75);
      });
    } catch {
      // ignore
    }
  }

  public playPageTransition(): void {
    if (this.shouldDebounce('page_transition', 110)) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const vol = this.gainValue(0.11, 'ui');

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(680, now + 0.075);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    } catch {
      // ignore
    }
  }

  public playTabSwitch(): void {
    if (this.shouldDebounce('tab_switch', 75)) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const vol = this.gainValue(0.14, 'ui');
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.04);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    } catch {
      // ignore
    }
  }

  public playModalOpen(): void {
    if (this.shouldDebounce('modal_open', 100)) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const vol = this.gainValue(0.16, 'ui');
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(560, now + 0.09);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);
    } catch {
      // ignore
    }
  }

  public playModalClose(): void {
    if (this.shouldDebounce('modal_close', 100)) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const vol = this.gainValue(0.13, 'ui');
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.08);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.095);
    } catch {
      // ignore
    }
  }

  public playEquipItem(): void {
    if (this.shouldDebounce('equip_item', 120)) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const vol = this.gainValue(0.22, 'ui');
      const notes = [440, 659.25];
      notes.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        const t = now + idx * 0.045;
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.13);
      });
    } catch {
      // ignore
    }
  }

  public playPurchaseConfirm(): void {
    if (this.shouldDebounce('purchase_confirm', 180)) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      this.duckAmbience(800);
      const now = ctx.currentTime;
      const vol = this.gainValue(0.24, 'ui');
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const t = now + idx * 0.045;
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(vol * 0.65, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.26);
      });
    } catch {
      // ignore
    }
  }

  public playLevelUpCelebration(): void {
    if (this.shouldDebounce('level_up', 500)) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      this.duckAmbience(1800);
      const now = ctx.currentTime;
      const vol = this.gainValue(0.28, 'sfx');

      const sub = ctx.createOscillator();
      const subG = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(110, now);
      sub.frequency.exponentialRampToValueAtTime(36, now + 0.45);
      subG.gain.setValueAtTime(vol, now);
      subG.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      sub.connect(subG);
      subG.connect(ctx.destination);
      sub.start(now);
      sub.stop(now + 0.5);

      const fanfare = [293.66, 369.99, 440.0, 587.33, 739.99, 880.0];
      fanfare.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        const t0 = now + idx * 0.065;
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(vol * 0.65, t0 + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + (idx === fanfare.length - 1 ? 0.85 : 0.38));
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + (idx === fanfare.length - 1 ? 0.88 : 0.4));
      });
    } catch {
      // ignore
    }
  }

  public playMissionComplete(): void {
    if (this.shouldDebounce('mission_complete', 400)) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      this.duckAmbience(1200);
      const now = ctx.currentTime;
      const vol = this.gainValue(0.24, 'sfx');

      const notes = [392.0, 493.88, 587.33, 783.99];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        const t0 = now + idx * 0.06;
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(vol * 0.6, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.48);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.5);
      });
    } catch {
      // ignore
    }
  }

  public playRewardReveal(): void {
    if (this.shouldDebounce('reward_reveal', 400)) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      this.duckAmbience(1400);
      const now = ctx.currentTime;
      const vol = this.gainValue(0.26, 'sfx');

      const notes = [329.63, 440.0, 554.37, 659.25, 880.0];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const t0 = now + idx * 0.05;
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(vol * 0.58, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.62);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.65);
      });
    } catch {
      // ignore
    }
  }

  /** Distinct crisp precision chime for confirmed Headshot Elimination */
  public playHeadshotElimination(): void {
    if (this.shouldDebounce('headshot_elim', 90)) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const vol = this.gainValue(0.32, 'sfx');
      if (vol <= 0.001) return;

      // High-impact metallic precision crack + harmonic double-ping
      const freqs = [1174.66, 1760.0, 2349.32];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        const t0 = now + idx * 0.032;
        osc.frequency.setValueAtTime(f, t0);
        osc.frequency.exponentialRampToValueAtTime(f * 1.06, t0 + 0.14);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(vol * (idx === 0 ? 0.85 : 0.55), t0 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.24);
      });
    } catch {
      // ignore
    }
  }

  /** Distinct crisp mechanical + upward tactical chime for +30 AMMO reserve resupply */
  public playAmmoReward(ammoFull = false): void {
    if (this.shouldDebounce('ammo_reward', 110)) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const vol = this.gainValue(ammoFull ? 0.16 : 0.24, 'sfx');
      if (vol <= 0.001) return;

      const seq = ammoFull ? [523.25, 587.33] : [587.33, 880.0, 1174.66];
      seq.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        const t0 = now + idx * 0.045;
        osc.frequency.setValueAtTime(f, t0);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(vol * 0.6, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.18);
      });
    } catch {
      // ignore
    }
  }

  /** Gift Opening Stage 1: Arrival & anticipation swell */
  public playGiftArrival(): void {
    if (this.shouldDebounce('gift_arrival', 300)) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      this.duckAmbience(5200);
      const now = ctx.currentTime;
      const vol = this.gainValue(0.24, 'ui');
      if (vol <= 0.001) return;

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(196.0, now);
      osc.frequency.exponentialRampToValueAtTime(523.25, now + 0.85);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(vol * 0.65, now + 0.45);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.0);
    } catch {
      // ignore
    }
  }

  /** Gift Opening Stage 2: Crate burst open chord */
  public playGiftBurst(): void {
    if (this.shouldDebounce('gift_burst', 300)) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const vol = this.gainValue(0.32, 'ui');
      if (vol <= 0.001) return;

      const chord = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99];
      chord.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx < 2 ? 'triangle' : 'sine';
        const t0 = now + idx * 0.025;
        osc.frequency.setValueAtTime(f, t0);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(vol * 0.45, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.85);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.9);
      });
    } catch {
      // ignore
    }
  }

  /** Gift Opening Stage 3: Individual item reveal chime */
  public playGiftItemReveal(tier: 'currency' | 'cosmetic' | 'legendary' | 'entitlement' = 'currency'): void {
    if (this.shouldDebounce(`gift_item_${tier}`, 120)) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const vol = this.gainValue(0.25, 'ui');
      if (vol <= 0.001) return;

      const map: Record<string, number[]> = {
        currency: [523.25, 659.25, 783.99],
        cosmetic: [440.0, 554.37, 659.25, 880.0],
        legendary: [392.0, 493.88, 587.33, 783.99, 1046.5],
        entitlement: [329.63, 493.88, 659.25, 987.77, 1318.5],
      };
      const notes = map[tier] || map.currency;
      notes.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = tier === 'legendary' || tier === 'entitlement' ? 'triangle' : 'sine';
        const t0 = now + idx * 0.045;
        osc.frequency.setValueAtTime(f, t0);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(vol * 0.55, t0 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.42);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.45);
      });
    } catch {
      // ignore
    }
  }

  /** Crisp tactical chime when a game controller connects */
  public playControllerConnect(): void {
    if (this.shouldDebounce('controller_connect', 400)) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const vol = this.gainValue(0.22, 'ui');
      if (vol <= 0.001) return;

      [440, 587.33, 880].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        const t0 = now + idx * 0.055;
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(vol * 0.6, t0 + 0.014);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.26);
      });
    } catch {
      // ignore
    }
  }

  /** Clean descending tone when a game controller disconnects */
  public playControllerDisconnect(): void {
    if (this.shouldDebounce('controller_disconnect', 400)) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const vol = this.gainValue(0.2, 'ui');
      if (vol <= 0.001) return;

      [523.25, 349.23].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const t0 = now + idx * 0.07;
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(vol * 0.55, t0 + 0.014);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.24);
      });
    } catch {
      // ignore
    }
  }

  /** Matchmaking UI sound helper (respects muted state & UI volume) */
  private playToneSequence(
    key: string,
    cooldownMs: number,
    notes: Array<{ freq: number; delaySec: number; durSec: number; type?: OscillatorType; gain?: number }>
  ): void {
    if (this.shouldDebounce(key, cooldownMs)) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const baseVol = this.gainValue(0.2, 'ui');
      if (baseVol <= 0.001) return;

      for (const n of notes) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = n.type || 'triangle';
        const t0 = now + n.delaySec;
        osc.frequency.setValueAtTime(n.freq, t0);
        g.gain.setValueAtTime(0.0008, t0);
        g.gain.linearRampToValueAtTime(baseVol * (n.gain ?? 0.55), t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0008, t0 + n.durSec);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + n.durSec + 0.02);
      }
    } catch {
      // ignore
    }
  }

  public playMatchmakingOpen(): void {
    this.playToneSequence('mm_open', 160, [
      { freq: 330, delaySec: 0, durSec: 0.14, type: 'sine', gain: 0.45 },
      { freq: 494, delaySec: 0.05, durSec: 0.18, type: 'triangle', gain: 0.5 },
    ]);
  }

  public playQueueStart(): void {
    this.playToneSequence('mm_queue_start', 220, [
      { freq: 392, delaySec: 0, durSec: 0.15, type: 'triangle', gain: 0.5 },
      { freq: 523.25, delaySec: 0.06, durSec: 0.18, type: 'triangle', gain: 0.55 },
      { freq: 659.25, delaySec: 0.12, durSec: 0.24, type: 'sine', gain: 0.5 },
    ]);
  }

  public playPlayerFound(): void {
    this.playToneSequence('mm_player_found', 260, [
      { freq: 587.33, delaySec: 0, durSec: 0.14, type: 'triangle', gain: 0.55 },
      { freq: 880, delaySec: 0.06, durSec: 0.22, type: 'sine', gain: 0.55 },
    ]);
  }

  public playTeamFormed(): void {
    this.playToneSequence('mm_team_formed', 300, [
      { freq: 440, delaySec: 0, durSec: 0.15, type: 'triangle', gain: 0.5 },
      { freq: 554.37, delaySec: 0.07, durSec: 0.17, type: 'triangle', gain: 0.55 },
      { freq: 659.25, delaySec: 0.14, durSec: 0.28, type: 'sine', gain: 0.6 },
    ]);
  }

  public playMatchConfirmed(): void {
    this.playToneSequence('mm_match_confirmed', 400, [
      { freq: 523.25, delaySec: 0, durSec: 0.16, type: 'triangle', gain: 0.65 },
      { freq: 659.25, delaySec: 0.065, durSec: 0.18, type: 'triangle', gain: 0.65 },
      { freq: 783.99, delaySec: 0.13, durSec: 0.22, type: 'triangle', gain: 0.7 },
      { freq: 1046.5, delaySec: 0.2, durSec: 0.36, type: 'sine', gain: 0.72 },
    ]);
  }

  public playCountdownTick(finalTick = false): void {
    this.playToneSequence(finalTick ? 'mm_tick_final' : 'mm_tick', 200, [
      { freq: finalTick ? 987.77 : 659.25, delaySec: 0, durSec: finalTick ? 0.24 : 0.1, type: 'sine', gain: finalTick ? 0.68 : 0.45 },
    ]);
  }

  public playMatchLaunch(): void {
    this.playToneSequence('mm_launch', 500, [
      { freq: 261.63, delaySec: 0, durSec: 0.26, type: 'sawtooth', gain: 0.25 },
      { freq: 523.25, delaySec: 0.04, durSec: 0.28, type: 'triangle', gain: 0.6 },
      { freq: 783.99, delaySec: 0.1, durSec: 0.34, type: 'sine', gain: 0.65 },
    ]);
  }
}

export const AudioManager = new AudioManagerImpl();


