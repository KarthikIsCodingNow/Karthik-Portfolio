// Procedural Web Audio API + Vibration Haptics Engine for V3.3 RPG

class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;
  private ambienceTimer: number | null = null;
  public ambienceEnabled = true;
  public masterVolume = 0.85;
  public sfxVolume = 1.0;
  public dialogueVolume = 1.0;
  private captionListener: ((text: string) => void) | null = null;

  public setCaptionListener(fn: ((text: string) => void) | null): void {
    this.captionListener = fn;
  }

  public emitCaption(label: string): void {
    this.captionListener?.(label);
  }

  public setVolumes(master: number, sfx: number, dialogue: number): void {
    this.masterVolume = Math.max(0, Math.min(1, master));
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    this.dialogueVolume = Math.max(0, Math.min(1, dialogue));
  }

  private ensureCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctor) this.ctx = new Ctor();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.ensureCtx();
    if (ctx && this.ambienceEnabled && this.ambienceTimer === null) {
      this.startAmbienceLoop();
    }
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (m) {
      this.stopAmbienceLoop();
    } else {
      this.unlock();
    }
  }

  private startAmbienceLoop(): void {
    if (this.ambienceTimer !== null || typeof window === 'undefined') return;
    // Soft cozy acoustic pasture chord progressions (Untitled Goose Game / A Short Hike mood)
    const chords = [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0], // G6
    ];
    let chordIdx = 0;

    const playGentleChord = () => {
      if (this.muted || !this.ambienceEnabled) return;
      const chord = chords[chordIdx % chords.length]!;
      chordIdx++;
      chord.forEach((freq, i) => {
        this.tone(freq, freq, 2.2, 'sine', 0.014, i * 0.14);
      });
    };

    playGentleChord();
    this.ambienceTimer = window.setInterval(playGentleChord, 3800);
  }

  private stopAmbienceLoop(): void {
    if (this.ambienceTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.ambienceTimer);
      this.ambienceTimer = null;
    }
  }

  public vibrate(pattern: number | number[]): void {
    if (this.muted || typeof navigator === 'undefined' || !navigator.vibrate) return;
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore unsupported browsers
    }
  }

  private tone(
    freq: number,
    endFreq: number,
    dur: number,
    type: OscillatorType = 'sine',
    gainVal = 0.08,
    delay = 0,
    channel: 'sfx' | 'dialogue' | 'ambience' = 'sfx'
  ): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const chMult = channel === 'dialogue' ? this.dialogueVolume : this.sfxVolume;
    const effectiveGain = Math.max(0.0001, gainVal * this.masterVolume * chMult);
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(effectiveGain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.025);
  }

  public playFootstep(sprint: boolean, surface: 'grass' | 'stone' | 'wood' = 'grass'): void {
    const base = surface === 'stone' ? 195 : surface === 'wood' ? 148 : 112;
    const jitter = (Math.random() - 0.5) * 28;
    this.tone(base + jitter, 56, sprint ? 0.048 : 0.064, 'triangle', sprint ? 0.048 : 0.032);
    if (sprint) this.vibrate(6);
  }

  public playDash(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const bufSize = Math.floor(ctx.sampleRate * 0.16);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(1400, ctx.currentTime + 0.14);
    const gain = ctx.createGain();
    gain.gain.value = 0.11;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    this.tone(320, 620, 0.12, 'sine', 0.05);
    this.vibrate(16);
  }

  public playBlip(pitch = 420): void {
    const jitter = (Math.random() - 0.5) * 65;
    this.tone(pitch + jitter, pitch + jitter * 0.5, 0.045, 'square', 0.022);
  }

  public playMenuClick(): void {
    this.tone(540, 720, 0.05, 'triangle', 0.06);
    this.vibrate(12);
  }

  public playStairFallThud(stepIndex: number): void {
    this.tone(175 - stepIndex * 11, 46, 0.11, 'sawtooth', 0.09);
    this.vibrate(25);
  }

  public playConcussionRing(): void {
    this.tone(110, 42, 0.35, 'triangle', 0.14);
    this.tone(1950, 1780, 1.1, 'sine', 0.03, 0.08);
    this.vibrate([80, 40, 120]);
  }

  public playMemoryUnlock(crossedHalfway: boolean): void {
    const notes = crossedHalfway
      ? [440, 554.37, 659.25, 880, 1108.73, 1318.5]
      : [392, 493.88, 587.33, 783.99];
    notes.forEach((f, idx) => {
      this.tone(f, f * 1.01, 0.26, 'triangle', 0.075, idx * 0.07);
    });
    this.vibrate([25, 35, 55]);
  }

  public playCoinToss(): void {
    this.tone(880, 1520, 0.16, 'sine', 0.065);
    this.tone(1320, 1760, 0.12, 'triangle', 0.04, 0.08);
    this.vibrate(18);
  }

  public playWaterSplash(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const bufSize = Math.floor(ctx.sampleRate * 0.34);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.1));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(650, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(1700, ctx.currentTime + 0.28);
    const gain = ctx.createGain();
    gain.gain.value = 0.2;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    // Magical shimmering pond reveal arpeggio
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
      this.tone(f, f, 0.32, 'sine', 0.06, 0.12 + idx * 0.075);
    });
    this.vibrate([20, 30, 45, 25, 60]);
  }

  public playDuckQuack(): void {
    this.tone(390, 285, 0.12, 'sawtooth', 0.045);
    this.tone(370, 255, 0.11, 'sawtooth', 0.04, 0.15);
  }

  public playHenCluck(): void {
    this.tone(620, 480, 0.06, 'triangle', 0.035);
    this.tone(680, 510, 0.06, 'triangle', 0.03, 0.09);
  }

  public playBikeBell(): void {
    this.tone(1760, 1760, 0.18, 'sine', 0.045);
    this.tone(1760, 1760, 0.2, 'sine', 0.045, 0.12);
  }

  public playShieldRaise(): void {
    this.tone(240, 320, 0.07, 'triangle', 0.055);
    this.vibrate(14);
  }

  public playShieldParry(perfect = false): void {
    if (perfect) {
      this.tone(660, 1320, 0.14, 'triangle', 0.12);
      this.tone(1567.98, 1975.53, 0.18, 'sine', 0.07, 0.03);
      this.vibrate([35, 15, 60]);
    } else {
      this.tone(520, 980, 0.12, 'triangle', 0.11);
      this.tone(1180, 880, 0.14, 'square', 0.045, 0.02);
      this.vibrate([28, 20, 40]);
    }
  }

  public playBossTelegraph(): void {
    this.tone(320, 440, 0.16, 'sine', 0.045);
  }

  public playStairCrack(): void {
    this.tone(240, 72, 0.24, 'sawtooth', 0.12);
    this.tone(140, 42, 0.28, 'square', 0.08, 0.04);
    this.vibrate([45, 25, 70]);
  }

  public playHealHeart(): void {
    [523.25, 659.25, 783.99].forEach((f, idx) => {
      this.tone(f, f * 1.02, 0.16, 'sine', 0.06, idx * 0.06);
    });
    this.vibrate(18);
  }

  public playPlayerHit(): void {
    this.tone(190, 75, 0.18, 'sawtooth', 0.1);
    this.vibrate([55, 30, 55]);
  }

  public playBossAwaken(): void {
    [130.81, 164.81, 196, 261.63].forEach((f, idx) => {
      this.tone(f, f * 0.96, 0.4, 'sawtooth', 0.06, idx * 0.11);
    });
    this.vibrate([60, 40, 90]);
  }

  public playVictory(): void {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
      this.tone(f, f, 0.28, 'triangle', 0.085, idx * 0.095);
    });
    this.vibrate([35, 30, 35, 30, 95]);
  }

  public playPropBump(intensity = 1): void {
    this.tone(135, 58, 0.08, 'triangle', Math.min(0.08, 0.035 * intensity));
    this.vibrate(10);
  }

  public playWindChime(): void {
    const notes = [1046.5, 1174.66, 1318.51, 1567.98];
    const n1 = notes[Math.floor(Math.random() * notes.length)]!;
    const n2 = notes[(notes.indexOf(n1) + 1) % notes.length]!;
    this.tone(n1, n1, 0.35, 'sine', 0.025);
    this.tone(n2, n2, 0.42, 'sine', 0.022, 0.09);
  }

  public playBirdChirp(): void {
    const base = 1850 + Math.random() * 550;
    this.tone(base, base * 1.28, 0.065, 'sine', 0.022);
    this.tone(base * 1.15, base * 0.92, 0.075, 'sine', 0.02, 0.085);
  }

  public playTelescopeClick(): void {
    this.tone(480, 740, 0.07, 'triangle', 0.055);
    this.tone(920, 640, 0.05, 'sine', 0.04, 0.05);
    this.vibrate(14);
  }

  public playBenchCreak(): void {
    this.tone(190, 145, 0.14, 'triangle', 0.04);
    this.vibrate(10);
  }

  public playClockChime(hours12: number): void {
    const strikes = Math.max(1, Math.min(3, hours12 || 1));
    for (let i = 0; i < strikes; i++) {
      this.tone(440, 438, 0.48, 'sine', 0.05, i * 0.32);
      this.tone(880, 876, 0.38, 'triangle', 0.025, i * 0.32);
    }
    this.emitCaption(`Clock tower chimes (${hours12 || 12} o'clock)`);
  }

  public playJump(): void {
    this.tone(240, 480, 0.11, 'sine', 0.06);
    this.vibrate(10);
    this.emitCaption('Jump');
  }

  public playLand(surface: 'grass' | 'stone' | 'wood' = 'grass'): void {
    const f = surface === 'stone' ? 140 : surface === 'wood' ? 118 : 92;
    this.tone(f, 44, 0.09, 'triangle', 0.065);
    this.vibrate(12);
  }
}

export const soundEngine = new SoundEngine();
