class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean;
  private sfxVolume: number;
  private ambienceVolume: number;
  private ambienceNodes: { osc1: OscillatorNode; osc2: OscillatorNode; gain: GainNode; dripTimer: number } | null = null;

  constructor() {
    this.muted = localStorage.getItem('dnd_muted') === '1';
    this.sfxVolume = Number(localStorage.getItem('dnd_sfx_vol') ?? '0.85');
    this.ambienceVolume = Number(localStorage.getItem('dnd_amb_vol') ?? '0.45');
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    localStorage.setItem('dnd_muted', muted ? '1' : '0');
    if (muted) {
      this.stopCellarAmbience();
    }
  }

  getSfxVolume(): number {
    return this.sfxVolume;
  }

  setSfxVolume(vol: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    localStorage.setItem('dnd_sfx_vol', String(this.sfxVolume));
  }

  getAmbienceVolume(): number {
    return this.ambienceVolume;
  }

  setAmbienceVolume(vol: number): void {
    this.ambienceVolume = Math.max(0, Math.min(1, vol));
    localStorage.setItem('dnd_amb_vol', String(this.ambienceVolume));
    if (this.ambienceNodes && this.ctx) {
      this.ambienceNodes.gain.gain.setTargetAtTime(
        this.muted ? 0 : this.ambienceVolume * 0.045,
        this.ctx.currentTime,
        0.1
      );
    }
  }

  startCellarAmbience(): void {
    if (this.muted || this.ambienceNodes) return;
    const ctx = this.getCtx();
    if (!ctx) return;

    const master = ctx.createGain();
    master.gain.setValueAtTime(this.ambienceVolume * 0.045, ctx.currentTime);
    master.connect(ctx.destination);

    // Subterranean cellar low drone (52 Hz) + overhead lamp electrical buzz (118 Hz)
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(52, ctx.currentTime);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(118, ctx.currentTime);
    const buzzFilter = ctx.createBiquadFilter();
    buzzFilter.type = 'lowpass';
    buzzFilter.frequency.setValueAtTime(240, ctx.currentTime);
    const buzzGain = ctx.createGain();
    buzzGain.gain.setValueAtTime(0.18, ctx.currentTime);

    osc1.connect(master);
    osc2.connect(buzzFilter);
    buzzFilter.connect(buzzGain);
    buzzGain.connect(master);

    osc1.start();
    osc2.start();

    // Occasional distant cellar water drip
    const dripTimer = window.setInterval(() => {
      if (this.muted || document.hidden || this.ambienceVolume <= 0.02) return;
      if (Math.random() < 0.45) {
        this.glide(980 + Math.random() * 260, 1520, 0.065, 'sine', 0.022 * this.ambienceVolume, 0);
      }
    }, 4200);

    this.ambienceNodes = { osc1, osc2, gain: master, dripTimer };
  }

  stopCellarAmbience(): void {
    if (!this.ambienceNodes) return;
    try {
      this.ambienceNodes.osc1.stop();
      this.ambienceNodes.osc2.stop();
      this.ambienceNodes.gain.disconnect();
    } catch {
      // ignore already stopped
    }
    window.clearInterval(this.ambienceNodes.dripTimer);
    this.ambienceNodes = null;
  }

  private getCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx?.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gain = 0.08,
    delay = 0
  ): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  private glide(
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gain = 0.08,
    delay = 0
  ): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playDraw(): void {
    this.tone(440, 0.08, 'sine', 0.05);
    this.tone(587, 0.09, 'sine', 0.05, 0.05);
  }

  playAttack(): void {
    this.tone(220, 0.12, 'sawtooth', 0.07);
    this.tone(140, 0.16, 'triangle', 0.08, 0.06);
  }

  playDamage(): void {
    this.tone(180, 0.14, 'square', 0.06);
    this.tone(110, 0.2, 'sawtooth', 0.06, 0.07);
  }

  playDefeat(): void {
    this.tone(392, 0.1, 'triangle', 0.07);
    this.tone(523, 0.12, 'triangle', 0.07, 0.09);
    this.tone(659, 0.22, 'triangle', 0.08, 0.18);
  }

  /**
   * Plays a characteristic synthesized death sound tailored to each monster/boss family.
   */
  playMonsterDeath(cardId: string, isBoss = false): void {
    const id = cardId.toLowerCase();

    if (isBoss || id.startsWith('boss_')) {
      // Deep boss defeat gong + descending dramatic chord
      this.glide(160, 48, 0.65, 'sawtooth', 0.11, 0);
      this.tone(110, 0.6, 'triangle', 0.1, 0.04);
      this.tone(311, 0.22, 'triangle', 0.08, 0.12);
      this.tone(261, 0.28, 'triangle', 0.08, 0.28);
      this.tone(196, 0.45, 'triangle', 0.09, 0.44);
      return;
    }

    if (id.includes('jelly') || id.includes('slime')) {
      // Bubbly wet squelch pops
      this.glide(520, 180, 0.14, 'sine', 0.09, 0);
      this.glide(420, 140, 0.14, 'sine', 0.08, 0.11);
      this.glide(310, 95, 0.22, 'sine', 0.09, 0.22);
      return;
    }

    if (id.includes('daiquir') || id.includes('skeleton') || id.includes('lich')) {
      // Bone clatter rattle + hollow fall
      [880, 640, 760, 510, 420].forEach((f, idx) => {
        this.tone(f, 0.045, 'square', 0.055, idx * 0.055);
      });
      this.glide(210, 85, 0.28, 'triangle', 0.08, 0.26);
      return;
    }

    if (
      id.includes('banshee') ||
      id.includes('witch') ||
      id.includes('harpy') ||
      id.includes('specter')
    ) {
      // Eerie descending ghostly wail
      this.glide(980, 290, 0.48, 'sine', 0.09, 0);
      this.glide(890, 250, 0.45, 'triangle', 0.05, 0.05);
      return;
    }

    if (
      id.includes('sirentini') ||
      id.includes('prosecco') ||
      id.includes('cider') ||
      id.includes('mojito') ||
      id.includes('aperol')
    ) {
      // Sparkling cocktail glass clink + fizz chime
      this.tone(1318, 0.12, 'sine', 0.07, 0);
      this.tone(1760, 0.16, 'sine', 0.06, 0.07);
      this.tone(1046, 0.22, 'triangle', 0.06, 0.16);
      return;
    }

    if (
      id.includes('barrel') ||
      id.includes('golem') ||
      id.includes('orc') ||
      id.includes('troll') ||
      id.includes('birra') ||
      id.includes('minotaur') ||
      id.includes('cyclops')
    ) {
      // Heavy low crumble / barrel smash thud
      this.glide(140, 42, 0.32, 'sawtooth', 0.11, 0);
      this.glide(95, 36, 0.36, 'triangle', 0.1, 0.1);
      return;
    }

    if (id.includes('vampire') || id.includes('ghoula') || id.includes('imp') || id.includes('manticore')) {
      // Sinister hiss / dark descending triad
      this.glide(440, 220, 0.18, 'sawtooth', 0.07, 0);
      this.tone(330, 0.16, 'sawtooth', 0.06, 0.12);
      this.tone(247, 0.28, 'sawtooth', 0.07, 0.24);
      return;
    }

    // Goblin / Gremlin / Kobold / Serpent: comical squeaky chirp down
    this.glide(760, 260, 0.16, 'triangle', 0.08, 0);
    this.glide(620, 170, 0.22, 'triangle', 0.08, 0.14);
  }

  playSpell(): void {
    this.tone(523, 0.1, 'sine', 0.06);
    this.tone(659, 0.1, 'sine', 0.06, 0.06);
    this.tone(784, 0.15, 'sine', 0.06, 0.12);
  }

  playBellDing(): void {
    const v = this.sfxVolume;
    this.tone(1320, 0.36, 'sine', 0.09 * v, 0);
    this.tone(2640, 0.22, 'triangle', 0.045 * v, 0);
  }

  playTableSlam(): void {
    const v = this.sfxVolume;
    this.glide(130, 38, 0.16, 'triangle', 0.14 * v, 0);
    this.tone(72, 0.1, 'sawtooth', 0.07 * v, 0.01);
  }

  playBossBlackout(): void {
    const v = this.sfxVolume;
    this.glide(92, 28, 0.85, 'sawtooth', 0.14 * v, 0);
    this.tone(55, 0.9, 'triangle', 0.12 * v, 0.05);
  }

  playVictory(): void {
    [523, 659, 784, 1046].forEach((f, idx) => {
      this.tone(f, 0.25, 'triangle', 0.08 * this.sfxVolume, idx * 0.11);
    });
  }
}

export const soundEngine = new SoundEngine();
