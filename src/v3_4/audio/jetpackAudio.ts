/**
 * Smooth Anti-Clipping WebAudio Synth for Jetpack Thrust & Water Entry Splash:
 * Uses soft brown/pink noise, DynamicsCompressor limiter, and throttled parameter updates
 * (prevents Chrome/Safari 60Hz `setTargetAtTime` timeline saturation / graininess).
 */
export class JetpackAudioController {
  private ctx: AudioContext | null = null;
  private noiseGain: GainNode | null = null;
  private humGain: GainNode | null = null;
  private humOsc: OscillatorNode | null = null;
  private noiseFilter: BiquadFilterNode | null = null;
  private outBus: GainNode | null = null;
  private initialized = false;
  private lastThrottleSent = -1;
  private lastUpdatePerfMs = 0;

  public unlockAndStart(muted: boolean): void {
    if (this.initialized) return;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      this.ctx = ctx;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -8;
      compressor.knee.value = 24;
      compressor.ratio.value = 2.0;
      compressor.attack.value = 0.015;
      compressor.release.value = 0.22;

      const outBus = ctx.createGain();
      outBus.gain.value = 0.55;
      outBus.connect(compressor);
      compressor.connect(ctx.destination);
      this.outBus = outBus;

      // Soft warm pink/brown integrated noise buffer (eliminates grainy white static!)
      const bufSize = ctx.sampleRate * 3;
      const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      for (let i = 0; i < bufSize; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.965 * b0 + 0.035 * w;
        b1 = 0.91 * b1 + 0.09 * b0;
        data[i] = Math.max(-0.9, Math.min(0.9, b1 * 3.8));
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = buffer;
      noiseSrc.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      filter.Q.value = 0.7;

      const nGain = ctx.createGain();
      nGain.gain.value = 0;

      noiseSrc.connect(filter);
      filter.connect(nGain);
      nGain.connect(outBus);
      noiseSrc.start();

      // Gentle warm low turbine hum synchronized to thrust
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 88;
      const hGain = ctx.createGain();
      hGain.gain.value = 0;
      osc.connect(hGain);
      hGain.connect(outBus);
      osc.start();

      this.noiseFilter = filter;
      this.noiseGain = nGain;
      this.humOsc = osc;
      this.humGain = hGain;
      this.initialized = true;
      if (muted && ctx.state === 'running') {
        void ctx.suspend();
      }
    } catch {
      // Ignore browser audio restrictions until gesture
    }
  }

  public updateThrust(throttle: number, muted: boolean): void {
    if (!this.initialized || !this.ctx || !this.noiseGain || !this.humGain || !this.noiseFilter || !this.humOsc) return;
    const clamped = muted || throttle <= 0.01 ? 0 : Math.max(0, Math.min(1, throttle));
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
    // Throttle automation updates (~14Hz or significant delta) so WebAudio scheduler never saturates!
    if (
      Math.abs(clamped - this.lastThrottleSent) < 0.02 &&
      nowPerf - this.lastUpdatePerfMs < 75
    ) {
      return;
    }
    this.lastThrottleSent = clamped;
    this.lastUpdatePerfMs = nowPerf;

    const t = this.ctx.currentTime;
    this.noiseGain.gain.cancelScheduledValues(t);
    this.humGain.gain.cancelScheduledValues(t);
    this.noiseFilter.frequency.cancelScheduledValues(t);
    this.humOsc.frequency.cancelScheduledValues(t);

    if (clamped === 0) {
      this.noiseGain.gain.setTargetAtTime(0.0, t, 0.06);
      this.humGain.gain.setTargetAtTime(0.0, t, 0.06);
      return;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    this.noiseFilter.frequency.setTargetAtTime(260 + clamped * 300, t, 0.06);
    this.noiseGain.gain.setTargetAtTime(0.032 * clamped, t, 0.06);
    this.humOsc.frequency.setTargetAtTime(84 + clamped * 44, t, 0.06);
    this.humGain.gain.setTargetAtTime(0.016 * clamped, t, 0.06);
  }

  public playWaterSplash(muted: boolean): void {
    if (muted || !this.initialized || !this.ctx || !this.outBus) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const len = Math.floor(ctx.sampleRate * 0.44);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        lp = lp * 0.86 + (Math.random() * 2 - 1) * 0.14;
        ch[i] = lp * 3.2 * Math.exp((-i / len) * 3.5);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1100, now);
      filter.frequency.exponentialRampToValueAtTime(240, now + 0.40);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.004, now + 0.42);

      src.connect(filter);
      filter.connect(g);
      g.connect(this.outBus);
      src.onended = () => {
        src.disconnect();
        filter.disconnect();
        g.disconnect();
      };
      src.start(now);

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.16);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.06, now);
      og.gain.exponentialRampToValueAtTime(0.002, now + 0.18);
      osc.connect(og);
      og.connect(this.outBus);
      osc.onended = () => {
        osc.disconnect();
        og.disconnect();
      };
      osc.start(now);
      osc.stop(now + 0.19);
    } catch {
      // ignore audio context edge cases
    }
  }

  public dispose(): void {
    try {
      this.humOsc?.stop();
      if (this.ctx && this.ctx.state !== 'closed') {
        void this.ctx.close();
      }
    } catch {
      // Ignore
    }
    this.initialized = false;
  }
}
