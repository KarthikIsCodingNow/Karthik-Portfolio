import { getCachedAudioBytes, POCKET_AUDIO_URLS } from '../world/pocketAssetLoader.ts';
import { POCKET_ISLANDS, WATERFALL_ISLAND5_LOCAL } from '../world/pocketWorldData.ts';

interface AmbientTrack {
  url: string;
  gain: GainNode;
  started: boolean;
}

const LOOP_AUDIO_URLS = [
  '/audio/v3_4/garden_ambience.mp3',
  '/audio/v3_4/birds_wind.mp3',
  '/audio/v3_4/ducks_pond.mp3',
  '/audio/v3_4/stream_water_birds.mp3',
  '/audio/v3_4/ocean_waves.m4a',
  '/audio/v3_4/waterfall_flow.mp3',
  '/audio/v3_4/underwater_ambience.mp3',
  '/audio/v3_4/daylight_birds.mp3',
] as const;

/**
 * Cozy Environmental & Spatial Sound Engine for V3.4:
 * - Crossfades preloaded Pixabay field recordings (`garden_ambience`, `birds_wind`,
 *   `ducks_pond`, `stream_water_birds`) cleanly by island proximity without restarting loops.
 * - Replaces harsh creature sounds with a warm, bubbly, gentle magical Kraken shimmer.
 * - Synthesizes subtle spatial duck quacks, chick chirps, wing flaps & water droplets.
 */
export class CozyAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private tracks = new Map<string, AmbientTrack>();
  private oneShotBuffers = new Map<string, AudioBuffer>();
  private initialized = false;
  private decodingStarted = false;
  private musicTimer = 0;
  private musicStep = 0;
  private lastSfxTime = new Map<string, number>();

  private canPlaySfx(tag: string, minGapMs = 180): boolean {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.lastSfxTime.get(tag) ?? 0;
    if (now - prev < minGapMs) return false;
    this.lastSfxTime.set(tag, now);
    return true;
  }

  public unlockAndStart(muted: boolean): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const warmthFilter = this.ctx.createBiquadFilter();
      warmthFilter.type = 'lowpass';
      warmthFilter.frequency.value = 2500;
      warmthFilter.Q.value = 0.45;

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -8;
      compressor.knee.value = 24;
      compressor.ratio.value = 1.8;
      compressor.attack.value = 0.02;
      compressor.release.value = 0.25;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = muted ? 0 : 0.34;
      this.masterGain.connect(warmthFilter);
      warmthFilter.connect(compressor);
      compressor.connect(this.ctx.destination);
      this.initialized = true;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (!this.decodingStarted) {
      this.decodingStarted = true;
      void this.startPreloadedLoops();
    }
  }

  private async startPreloadedLoops(): Promise<void> {
    if (!this.ctx || !this.masterGain) return;
    for (const url of LOOP_AUDIO_URLS) {
      const raw = getCachedAudioBytes(url);
      if (!raw) continue;
      try {
        // Clone ArrayBuffer slice because decodeAudioData detaches its input
        const decoded = await this.ctx.decodeAudioData(raw.slice(0));
        const src = this.ctx.createBufferSource();
        src.buffer = decoded;
        src.loop = true;
        const startOff = Math.random() * Math.max(0.1, decoded.duration * 0.5);
        const gain = this.ctx.createGain();
        gain.gain.value = 0.001;
        src.connect(gain);
        gain.connect(this.masterGain);
        src.start(0, startOff);
        this.tracks.set(url, { url, gain, started: true });
      } catch {
        // Safely continue if a browser blocks background audio codec
      }
    }
    for (const sfxUrl of ['/audio/v3_4/water_splash.mp3', '/audio/v3_4/water_bubbles.mp3']) {
      const raw = getCachedAudioBytes(sfxUrl);
      if (!raw) continue;
      try {
        const decoded = await this.ctx.decodeAudioData(raw.slice(0));
        this.oneShotBuffers.set(sfxUrl, decoded);
      } catch {
        // Ignore decode failure gracefully
      }
    }
    void POCKET_AUDIO_URLS;
  }

  /**
   * Smooth spatial ambient crossfade based on player world coordinates:
   * Never restarts tracks when flying between islands!
   */
  public updateSpatialAmbience(
    dt: number,
    playerPos: { x: number; y: number; z: number },
    muted: boolean,
    paused: boolean
  ): void {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    const smoothAlpha = 1 - Math.exp(-2.4 * Math.min(0.05, dt));
    const targetMaster = muted || paused ? 0 : 0.42;
    this.masterGain.gain.value += (targetMaster - this.masterGain.gain.value) * smoothAlpha;

    const isl1 = POCKET_ISLANDS.find((i) => i.id === 'island_01_profile') ?? POCKET_ISLANDS[0]!;
    const isl4 = POCKET_ISLANDS.find((i) => i.id === 'island_04_education') ?? POCKET_ISLANDS[3]!;
    const isl5 = POCKET_ISLANDS.find((i) => i.id === 'island_05_skills') ?? POCKET_ISLANDS[4]!;
    const dist1 = Math.hypot(playerPos.x - isl1.cx, playerPos.z - isl1.cz);
    const dist4 = Math.hypot(playerPos.x - isl4.cx, playerPos.z - isl4.cz);
    const wfX = isl5.cx + WATERFALL_ISLAND5_LOCAL.x;
    const wfZ = isl5.cz + WATERFALL_ISLAND5_LOCAL.z;
    const distWaterfall = Math.hypot(playerPos.x - wfX, playerPos.z - wfZ);

    const birdProx = Math.max(0.0, Math.min(1.0, 1.0 - dist1 / 8.5));
    const pondProx = Math.max(0.0, Math.min(1.0, 1.0 - dist4 / 7.5));
    const waterfallProx = Math.max(0.0, Math.min(1.0, 1.0 - distWaterfall / 6.5));
    const seaProx = Math.max(0.05, Math.min(1.0, 1.0 - (playerPos.y + 3.65) / 11.0));
    const underwaterFactor = playerPos.y < -2.9 ? Math.min(1.0, (-2.9 - playerPos.y) / 1.4) : 0.0;
    const breezeBoost = Math.max(0.18, Math.min(0.70, 0.25 + playerPos.y * 0.04));

    // Ultra-clean headroom mix: zero 8-track dense summing/clipping
    const weights: Record<string, number> = {
      '/audio/v3_4/garden_ambience.mp3': 0.048 * breezeBoost,
      '/audio/v3_4/birds_wind.mp3': 0.042 * birdProx,
      '/audio/v3_4/daylight_birds.mp3': 0.0,
      '/audio/v3_4/ducks_pond.mp3': 0.045 * pondProx,
      '/audio/v3_4/stream_water_birds.mp3': 0.0,
      '/audio/v3_4/waterfall_flow.mp3': 0.032 * waterfallProx,
      '/audio/v3_4/ocean_waves.m4a': 0.028 * seaProx,
      '/audio/v3_4/underwater_ambience.mp3': 0.045 * underwaterFactor,
    };

    for (const [url, tr] of this.tracks.entries()) {
      const tgt = weights[url] ?? 0.12;
      tr.gain.gain.value += (tgt - tr.gain.gain.value) * smoothAlpha;
    }

    // Gentle acoustic kalimba/marimba pastoral theme pulse while exploring the sky islands
    if (!muted && !paused && this.ctx.state === 'running') {
      this.musicTimer += dt;
      if (this.musicTimer >= 2.1) {
        this.musicTimer = 0;
        const melody = [329.63, 392.0, 493.88, 587.33, 440.0, 523.25, 392.0, 329.63];
        const freq = melody[this.musicStep % melody.length]!;
        const bass = this.musicStep % 2 === 0 ? freq * 0.5 : 0;
        this.musicStep++;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.022, now + 0.035);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.55);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 1.6);

        if (bass > 0) {
          const bOsc = this.ctx.createOscillator();
          const bg = this.ctx.createGain();
          bOsc.type = 'triangle';
          bOsc.frequency.setValueAtTime(bass, now);
          bg.gain.setValueAtTime(0.0001, now);
          bg.gain.linearRampToValueAtTime(0.014, now + 0.06);
          bg.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);
          bOsc.connect(bg);
          bg.connect(this.masterGain);
          bOsc.start(now);
          bOsc.stop(now + 1.9);
        }
      }
    }
  }

  private spatialVol(pos?: { x: number; y: number; z: number }, refPos?: { x: number; y: number; z: number }): number {
    if (!pos || !refPos) return 0.75;
    const d = Math.hypot(pos.x - refPos.x, pos.y - refPos.y, pos.z - refPos.z);
    return Math.max(0.12, Math.min(1.0, 1.12 - d / 16.0));
  }

  /**
   * Warm, friendly, bubbly magical Kraken entrance sound:
   * Soft rising water bubbles + gentle wooden marimba fifth chord — ZERO scary or horror bass!
   */
  public playKrakenGentleEmerge(muted: boolean): void {
    if (muted || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;

    // 4 playful rising water bubbles (`bloop-bloop-bloop`)
    const bubbleFreqs = [260, 340, 440, 580];
    bubbleFreqs.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      const st = t + idx * 0.075;
      osc.frequency.setValueAtTime(f * 0.78, st);
      osc.frequency.exponentialRampToValueAtTime(f * 1.45, st + 0.09);
      gain.gain.setValueAtTime(0.001, st);
      gain.gain.linearRampToValueAtTime(0.09, st + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, st + 0.13);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(st);
      osc.stop(st + 0.14);
    });

    // Warm cozy marimba/celesta shimmer (D4 -> A4 -> F#5 gentle playful triad)
    [293.66, 440.0, 587.33].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      const st = t + 0.12 + idx * 0.07;
      osc.frequency.setValueAtTime(freq, st);
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.065, st + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.42);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(st);
      osc.stop(st + 0.44);
    });
  }

  public playKrakenGentleSubmerge(muted: boolean): void {
    if (muted || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    [520, 390, 290].forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      const st = t + idx * 0.08;
      osc.frequency.setValueAtTime(f, st);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, st + 0.12);
      gain.gain.setValueAtTime(0.001, st);
      gain.gain.linearRampToValueAtTime(0.06, st + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, st + 0.15);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(st);
      osc.stop(st + 0.16);
    });
  }

  public playDuckQuack(muted: boolean, pos?: { x: number; y: number; z: number }, refPos?: { x: number; y: number; z: number }): void {
    if (muted || !this.ctx || !this.masterGain || !this.canPlaySfx('quack', 450)) return;
    const vol = 0.045 * this.spatialVol(pos, refPos);
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, t);
    osc.frequency.exponentialRampToValueAtTime(245, t + 0.14);
    filt.type = 'bandpass';
    filt.frequency.value = 820;
    filt.Q.value = 2.6;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(filt);
    filt.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  public playChickChirp(muted: boolean, pos?: { x: number; y: number; z: number }, refPos?: { x: number; y: number; z: number }): void {
    if (muted || !this.ctx || !this.masterGain || !this.canPlaySfx('chirp', 520)) return;
    const vol = 0.038 * this.spatialVol(pos, refPos);
    const t = this.ctx.currentTime;
    for (let k = 0; k < 2; k++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const st = t + k * 0.11;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1650, st);
      osc.frequency.exponentialRampToValueAtTime(2200, st + 0.06);
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(vol, st + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.08);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + 0.09);
    }
  }

  public playBirdWingFlap(muted: boolean, pos?: { x: number; y: number; z: number }, refPos?: { x: number; y: number; z: number }): void {
    if (muted || !this.ctx || !this.masterGain || !this.canPlaySfx('flap', 260)) return;
    const vol = 0.028 * this.spatialVol(pos, refPos);
    const t = this.ctx.currentTime;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * 0.12), this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    let lp = 0;
    for (let i = 0; i < d.length; i++) {
      lp = lp * 0.86 + (Math.random() * 2 - 1) * 0.14;
      d[i] = lp * 2.4 * Math.sin((i / d.length) * Math.PI);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 500;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(filt);
    filt.connect(g);
    g.connect(this.masterGain);
    src.onended = () => {
      src.disconnect();
      filt.disconnect();
      g.disconnect();
    };
    src.start(t);
  }

  public playWaterSplashSfx(muted: boolean): void {
    if (muted || !this.ctx || !this.masterGain || !this.canPlaySfx('splashSfx', 260)) return;
    const buf = this.oneShotBuffers.get('/audio/v3_4/water_splash.mp3');
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = 0.94 + Math.random() * 0.12;
      const g = this.ctx.createGain();
      g.gain.value = 0.14;
      src.connect(g);
      g.connect(this.masterGain);
      src.onended = () => {
        src.disconnect();
        g.disconnect();
      };
      src.start(0, 0, Math.min(1.6, buf.duration));
    }
  }

  public playGentleBubbleSfx(muted: boolean): void {
    if (muted || !this.ctx || !this.masterGain || !this.canPlaySfx('bubbleSfx', 320)) return;
    const buf = this.oneShotBuffers.get('/audio/v3_4/water_bubbles.mp3');
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const offset = Math.random() * Math.max(0, buf.duration - 0.8);
      const g = this.ctx.createGain();
      // Deliberately very quiet & soft bubble detail!
      g.gain.value = 0.032;
      src.connect(g);
      g.connect(this.masterGain);
      src.onended = () => {
        src.disconnect();
        g.disconnect();
      };
      src.start(0, offset, 0.55);
      return;
    }
    this.playWaterDroplet(muted);
  }

  public playWaterDroplet(muted: boolean): void {
    if (muted || !this.ctx || !this.masterGain || !this.canPlaySfx('droplet', 340)) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const base = 780 + Math.random() * 420;
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 1.48, t + 0.045);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.025, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  public playBirdCookPop(muted: boolean): void {
    if (muted || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const pop = this.ctx.createOscillator();
    const pg = this.ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(300, t);
    pop.frequency.exponentialRampToValueAtTime(980, t + 0.055);
    pop.frequency.exponentialRampToValueAtTime(220, t + 0.11);
    pg.gain.setValueAtTime(0.001, t);
    pg.gain.linearRampToValueAtTime(0.16, t + 0.012);
    pg.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    pop.connect(pg);
    pg.connect(this.masterGain);
    pop.start(t);
    pop.stop(t + 0.13);
  }

  public playCloudPoof(muted: boolean): void {
    if (muted || !this.ctx || !this.masterGain || !this.canPlaySfx('poof', 220)) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(160, t + 0.15);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.072, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.tracks.clear();
  }
}
