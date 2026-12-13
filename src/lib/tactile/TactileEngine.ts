/**
 * TactileEngine: Unified multi-sensory feedback engine combining
 * physical actuator pulses, synthesized micro-acoustics, and
 * synchronized visual micro-motion.
 */

export type TactileWeight = 'light' | 'medium' | 'heavy' | 'soft' | 'rigid';
export type TactileNoticeType = 'success' | 'warning' | 'error';

const ACOUSTIC_STORAGE_KEY = 'kg_tactile_acoustic_assist';
const SELECTION_COOLDOWN_MS = 28;
const IMPACT_COOLDOWN_MS = 22;

class TactileEngineCore {
  private audioCtx: AudioContext | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private unlocked = false;
  private lastSelectionAt = 0;
  private lastImpactAt = 0;
  private acousticAssist = true;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(ACOUSTIC_STORAGE_KEY);
        if (stored === 'false') this.acousticAssist = false;
      } catch {
        // Ignore storage read errors
      }
    }
  }

  private prefersReducedMotion(): boolean {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        this.audioCtx = new Ctx();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    this.unlocked = true;
  }

  public isAcousticEnabled(): boolean {
    return this.acousticAssist;
  }

  public setAcousticAssist(enabled: boolean): void {
    this.acousticAssist = enabled;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(ACOUSTIC_STORAGE_KEY, String(enabled));
      } catch {
        // Ignore storage write errors
      }
      window.dispatchEvent(
        new CustomEvent('portfolio:tactile-sound-changed', { detail: enabled })
      );
    }
    if (enabled) {
      this.unlock();
      this.impact('light');
    }
  }

  private pulseActuator(pattern: number | number[]): void {
    if (this.prefersReducedMotion()) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore blocked actuator calls
      }
    }
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuf && this.noiseBuf.sampleRate === ctx.sampleRate) {
      return this.noiseBuf;
    }
    const len = Math.floor(ctx.sampleRate * 0.024);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    this.noiseBuf = buf;
    return buf;
  }

  private playTransientClick(
    startFreq: number,
    endFreq: number,
    durationSec: number,
    gainLevel: number,
    waveform: OscillatorType = 'triangle',
    addNoise = false
  ): void {
    if (!this.acousticAssist || this.prefersReducedMotion()) return;
    if (!this.unlocked) this.unlock();
    const ctx = this.audioCtx;
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = waveform;
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationSec);

      gain.gain.setValueAtTime(Math.min(0.06, gainLevel), now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + durationSec);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.004);

      if (addNoise) {
        const src = ctx.createBufferSource();
        src.buffer = this.getNoiseBuffer(ctx);
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(startFreq * 1.4, now);
        filter.Q.setValueAtTime(2.2, now);
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(Math.min(0.035, gainLevel * 0.6), now);
        nGain.gain.exponentialRampToValueAtTime(0.0008, now + Math.min(0.014, durationSec));
        src.connect(filter);
        filter.connect(nGain);
        nGain.connect(ctx.destination);
        src.start(now);
        src.stop(now + 0.02);
      }
    } catch {
      // Ignore Web Audio failures
    }
  }

  public selection(): void {
    const now = performance.now();
    if (now - this.lastSelectionAt < SELECTION_COOLDOWN_MS) return;
    this.lastSelectionAt = now;
    this.pulseActuator(5);
    this.playTransientClick(1320, 420, 0.008, 0.024, 'sine', false);
  }

  public impact(weight: TactileWeight = 'medium'): void {
    const now = performance.now();
    if (now - this.lastImpactAt < IMPACT_COOLDOWN_MS) return;
    this.lastImpactAt = now;

    switch (weight) {
      case 'light':
        this.pulseActuator(9);
        this.playTransientClick(980, 260, 0.009, 0.028, 'triangle', false);
        break;
      case 'soft':
        this.pulseActuator(12);
        this.playTransientClick(440, 140, 0.013, 0.032, 'sine', false);
        break;
      case 'heavy':
        this.pulseActuator(24);
        this.playTransientClick(240, 68, 0.015, 0.055, 'triangle', true);
        break;
      case 'rigid':
        this.pulseActuator(26);
        this.playTransientClick(640, 95, 0.012, 0.05, 'square', true);
        break;
      case 'medium':
      default:
        this.pulseActuator(16);
        this.playTransientClick(760, 180, 0.011, 0.042, 'triangle', true);
        break;
    }
  }

  public notify(type: TactileNoticeType): void {
    if (type === 'success') {
      this.pulseActuator([10, 45, 18]);
      this.playTransientClick(660, 990, 0.012, 0.035, 'sine', false);
      window.setTimeout(() => {
        this.playTransientClick(880, 1320, 0.014, 0.04, 'sine', false);
      }, 55);
    } else if (type === 'warning') {
      this.pulseActuator([16, 60, 16]);
      this.playTransientClick(520, 320, 0.014, 0.04, 'triangle', true);
    } else {
      this.pulseActuator([22, 40, 22, 40, 30]);
      this.playTransientClick(280, 110, 0.015, 0.055, 'sawtooth', true);
    }
  }
}

export const TactileEngine = new TactileEngineCore();
