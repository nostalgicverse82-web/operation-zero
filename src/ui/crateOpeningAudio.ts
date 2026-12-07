/**
 * Procedural Web Audio sound cues synchronized to the 4-stage Five-Weapon Vault opening sequence.
 * Zero external audio file dependencies, respects user mute & volume controls gracefully.
 */

export type VaultAudioCue =
  | 'arrival'
  | 'charging'
  | 'unlocking'
  | 'opening'
  | 'emerging'
  | 'letter'
  | 'congrats_complete'
  | 'reveal'
  | 'ui_click';

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedCtx || sharedCtx.state === 'closed') {
      sharedCtx = new AudioCtx();
    }
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume().catch(() => {});
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

export function playVaultAudioCue(
  cue: VaultAudioCue,
  opts?: { muted?: boolean; volume?: number; letterIndex?: number }
): void {
  if (opts?.muted) return;
  const vol = Math.max(0, Math.min(1, opts?.volume ?? 0.65));
  if (vol <= 0.005) return;

  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(vol, now);
    master.connect(ctx.destination);

    switch (cue) {
      case 'arrival': {
        // Deep armored vault touchdown thud + warm resonant pad
        const sub = ctx.createOscillator();
        const subGain = ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(125, now);
        sub.frequency.exponentialRampToValueAtTime(42, now + 0.34);
        subGain.gain.setValueAtTime(0.001, now);
        subGain.gain.linearRampToValueAtTime(0.24, now + 0.025);
        subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        sub.connect(subGain);
        subGain.connect(master);
        sub.start(now);
        sub.stop(now + 0.48);

        const pad = ctx.createOscillator();
        const padGain = ctx.createGain();
        pad.type = 'triangle';
        pad.frequency.setValueAtTime(196, now + 0.04);
        padGain.gain.setValueAtTime(0.001, now + 0.04);
        padGain.gain.linearRampToValueAtTime(0.08, now + 0.18);
        padGain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
        pad.connect(padGain);
        padGain.connect(master);
        pad.start(now + 0.04);
        pad.stop(now + 0.75);
        break;
      }

      case 'charging': {
        // Controlled harmonic plasma charge swell
        const oscA = ctx.createOscillator();
        const oscB = ctx.createOscillator();
        const g = ctx.createGain();
        oscA.type = 'sine';
        oscB.type = 'triangle';
        oscA.frequency.setValueAtTime(180, now);
        oscA.frequency.exponentialRampToValueAtTime(440, now + 0.85);
        oscB.frequency.setValueAtTime(270, now);
        oscB.frequency.exponentialRampToValueAtTime(660, now + 0.85);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.085, now + 0.45);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
        oscA.connect(g);
        oscB.connect(g);
        g.connect(master);
        oscA.start(now);
        oscB.start(now);
        oscA.stop(now + 0.95);
        oscB.stop(now + 0.95);
        break;
      }

      case 'unlocking': {
        // Dual sequential metallic mag-lock clicks
        [0, 0.22].forEach((offset, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(idx === 0 ? 520 : 620, now + offset);
          osc.frequency.exponentialRampToValueAtTime(160, now + offset + 0.09);
          g.gain.setValueAtTime(0.001, now + offset);
          g.gain.linearRampToValueAtTime(0.11, now + offset + 0.01);
          g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);
          osc.connect(g);
          g.connect(master);
          osc.start(now + offset);
          osc.stop(now + offset + 0.16);
        });
        break;
      }

      case 'opening': {
        // Vault lid pneumatic release + ascending golden chord
        const freqs = [293.66, 440.0, 587.33, 880.0];
        freqs.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(f * 0.96, now + idx * 0.055);
          osc.frequency.exponentialRampToValueAtTime(f, now + idx * 0.055 + 0.14);
          g.gain.setValueAtTime(0.001, now + idx * 0.055);
          g.gain.linearRampToValueAtTime(0.095, now + idx * 0.055 + 0.07);
          g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.85);
          osc.connect(g);
          g.connect(master);
          osc.start(now + idx * 0.055);
          osc.stop(now + idx * 0.055 + 0.9);
        });
        break;
      }

      case 'emerging': {
        // Uplifting luminous sweep into Congratulations
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(784, now + 0.52);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.09, now + 0.12);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
        osc.connect(g);
        g.connect(master);
        osc.start(now);
        osc.stop(now + 0.68);
        break;
      }

      case 'letter': {
        // Soft crystalline tick rising subtly per letter
        const idx = Math.max(0, Math.min(15, opts?.letterIndex ?? 0));
        const baseFreq = 520 + idx * 24;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.042, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
        osc.connect(g);
        g.connect(master);
        osc.start(now);
        osc.stop(now + 0.095);
        break;
      }

      case 'congrats_complete': {
        // Celebratory finishing triad on "!"
        const triad = [523.25, 659.25, 783.99, 1046.5];
        triad.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = idx === 3 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(f, now + idx * 0.035);
          g.gain.setValueAtTime(0.001, now + idx * 0.035);
          g.gain.linearRampToValueAtTime(0.085, now + idx * 0.035 + 0.03);
          g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.035 + 0.68);
          osc.connect(g);
          g.connect(master);
          osc.start(now + idx * 0.035);
          osc.stop(now + idx * 0.035 + 0.72);
        });
        break;
      }

      case 'reveal': {
        // Heroic 3D weapon showcase chord
        const chord = [261.63, 392.0, 523.25, 659.25, 783.99];
        chord.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = idx < 2 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(f, now + idx * 0.04);
          g.gain.setValueAtTime(0.001, now + idx * 0.04);
          g.gain.linearRampToValueAtTime(0.08, now + idx * 0.04 + 0.06);
          g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.04 + 0.95);
          osc.connect(g);
          g.connect(master);
          osc.start(now + idx * 0.04);
          osc.stop(now + idx * 0.04 + 1.0);
        });
        break;
      }

      case 'ui_click': {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(720, now);
        osc.frequency.exponentialRampToValueAtTime(480, now + 0.045);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.055, now + 0.006);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
        osc.connect(g);
        g.connect(master);
        osc.start(now);
        osc.stop(now + 0.06);
        break;
      }
    }
  } catch {
    // Ignore restricted autoplay contexts cleanly
  }
}
