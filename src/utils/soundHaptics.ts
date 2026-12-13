import { TactileEngine } from '../lib/tactile/TactileEngine';

let sharedAudioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let lastSwooshAt = 0;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.28);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

export function triggerHaptic(pattern: number | number[] = 10): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore blocked vibration calls
    }
  }
}

export function playUiClick(enabled = true): void {
  if (!enabled) return;
  TactileEngine.impact('light');
}

export function playUiTick(enabled = true): void {
  if (!enabled) return;
  TactileEngine.selection();
}

export function playUiPop(enabled = true): void {
  if (!enabled) return;
  TactileEngine.impact('medium');
}

export function playWindSwoosh(enabled = true, intensity = 1): void {
  if (!enabled || !TactileEngine.isAcousticEnabled()) return;
  const perfNow = performance.now();
  if (perfNow - lastSwooshAt < 150) return;
  lastSwooshAt = perfNow;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(1.8, now);
    filter.frequency.setValueAtTime(260, now);
    filter.frequency.exponentialRampToValueAtTime(1150, now + 0.11);
    filter.frequency.exponentialRampToValueAtTime(340, now + 0.24);

    const gain = ctx.createGain();
    const vol = Math.min(0.06, Math.max(0.018, 0.036 * intensity));
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.23);
  } catch {
    // Ignore audio errors
  }
}

export function playImpactHit(enabled = true, heavy = false): void {
  if (!enabled) return;
  TactileEngine.impact(heavy ? 'heavy' : 'medium');
}

export function playSuccessChime(enabled = true): void {
  if (!enabled) return;
  TactileEngine.notify('success');
}
