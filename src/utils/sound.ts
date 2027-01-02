class SoundManager {
  private ctx: AudioContext | null = null;
  private isMuted: boolean = false;
  private lastResumeAt: number = 0;

  constructor() {
    const saved = localStorage.getItem('2048_sound_muted');
    this.isMuted = saved ? JSON.parse(saved) : false;
  }

  private initCtx() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      const now = performance.now();
      if (now - this.lastResumeAt > 1500) {
        this.lastResumeAt = now;
        void this.ctx.resume().catch(() => {
          // Ignore resume errors on locked browsers
        });
      }
    }
  }

  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    localStorage.setItem('2048_sound_muted', JSON.stringify(this.isMuted));
    return this.isMuted;
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public unlock() {
    if (this.isMuted) return;
    if (this.ctx && this.ctx.state === 'running') return;
    try {
      this.initCtx();
    } catch {
      // Ignore audio unlock errors safely
    }
  }

  private ensureReadyForMove(allowCreate = false): boolean {
    if (this.isMuted) return false;
    if (!this.ctx && allowCreate) {
      this.initCtx();
    }
    if (!this.ctx) return false;
    if (this.ctx.state === 'suspended') {
      if (allowCreate) {
        this.ctx.resume();
      }
      return false;
    }
    return this.ctx.state === 'running';
  }

  public playMove(allowCreate = true) {
    try {
      if (!this.ensureReadyForMove(allowCreate) || !this.ctx) return;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(140, this.ctx.currentTime + 0.05);

      gain.gain.setValueAtTime(0.04, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.05);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + 0.05);
    } catch {
      // AudioContext error suppressed safely
    }
  }

  public playMerge(value: number, allowCreate = true) {
    try {
      if (!this.ensureReadyForMove(allowCreate) || !this.ctx) return;

      // Pitch scales with the value of the tile
      const baseFreq = 260 + Math.min(Math.log2(value) * 65, 800);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(baseFreq, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.5, this.ctx.currentTime + 0.08);

      gain.gain.setValueAtTime(0.08, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.12);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + 0.12);
    } catch {
      // AudioContext error suppressed safely
    }
  }

  public playWin() {
    if (this.isMuted) return;
    try {
      this.initCtx();
      if (!this.ctx) return;

      const notes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99]; // C major arpeggio
      notes.forEach((freq, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime + idx * 0.09);

        gain.gain.setValueAtTime(0.1, this.ctx.currentTime + idx * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + idx * 0.09 + 0.3);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(this.ctx.currentTime + idx * 0.09);
        osc.stop(this.ctx.currentTime + idx * 0.09 + 0.3);
      });
    } catch {
      // AudioContext error suppressed safely
    }
  }

  public playGameOver() {
    if (this.isMuted) return;
    try {
      this.initCtx();
      if (!this.ctx) return;

      const notes = [330, 293, 261, 196]; // descending
      notes.forEach((freq, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime + idx * 0.12);

        gain.gain.setValueAtTime(0.07, this.ctx.currentTime + idx * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + idx * 0.12 + 0.25);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(this.ctx.currentTime + idx * 0.12);
        osc.stop(this.ctx.currentTime + idx * 0.12 + 0.25);
      });
    } catch {
      // AudioContext error suppressed safely
    }
  }
}

export const sound = new SoundManager();
