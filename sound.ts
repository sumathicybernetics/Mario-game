// Lightweight synthesized Web Audio API sound effects engine

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    try {
      const saved = localStorage.getItem('donut_dash_muted');
      if (saved === 'true') this.muted = true;
    } catch {
      // ignore storage errors
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(val: boolean): void {
    this.muted = val;
    try {
      localStorage.setItem('donut_dash_muted', String(val));
    } catch {
      // ignore
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  private tone(
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    volume: number,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.015, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playJump(isDouble = false): void {
    if (isDouble) {
      this.tone('sine', 420, 760, 0.14, 0.11);
      this.tone('triangle', 620, 980, 0.1, 0.07, 0.03);
    } else {
      this.tone('triangle', 260, 560, 0.16, 0.14);
    }
  }

  public playSpring(): void {
    this.tone('triangle', 210, 720, 0.22, 0.16);
    this.tone('sine', 340, 1020, 0.25, 0.09, 0.04);
  }

  public playDonut(combo = 1, isGolden = false): void {
    const pitchBoost = Math.min(combo - 1, 8) * 42;
    if (isGolden) {
      this.tone('sine', 784, 784, 0.09, 0.13, 0);
      this.tone('sine', 988, 988, 0.09, 0.13, 0.06);
      this.tone('sine', 1318, 1318, 0.22, 0.15, 0.12);
    } else {
      this.tone('sine', 660 + pitchBoost, 660 + pitchBoost, 0.07, 0.11, 0);
      this.tone('sine', 990 + pitchBoost, 1060 + pitchBoost, 0.14, 0.11, 0.055);
    }
  }

  public playHeart(): void {
    this.tone('sine', 523, 523, 0.09, 0.12, 0);
    this.tone('sine', 659, 659, 0.09, 0.12, 0.07);
    this.tone('sine', 784, 1046, 0.24, 0.13, 0.14);
  }

  public playStarPower(): void {
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((f, i) => {
      this.tone('triangle', f, f * 1.04, 0.14, 0.11, i * 0.055);
    });
  }

  public playBlockBump(): void {
    this.tone('square', 190, 110, 0.09, 0.09);
  }

  public playStomp(combo = 1): void {
    const boost = Math.min(combo - 1, 6) * 35;
    this.tone('square', 220 + boost, 90, 0.11, 0.11);
    this.tone('triangle', 320 + boost, 640 + boost, 0.12, 0.1, 0.03);
  }

  public playHurt(): void {
    this.tone('sawtooth', 290, 120, 0.18, 0.11);
    this.tone('square', 180, 95, 0.22, 0.08, 0.07);
  }

  public playCheckpoint(): void {
    this.tone('triangle', 587, 587, 0.1, 0.11, 0);
    this.tone('triangle', 880, 880, 0.22, 0.12, 0.08);
  }

  public playBossWarning(): void {
    this.tone('sawtooth', 140, 105, 0.24, 0.09, 0);
    this.tone('sawtooth', 130, 95, 0.28, 0.1, 0.28);
  }

  public playBossSlam(): void {
    this.tone('sawtooth', 120, 42, 0.26, 0.16);
    this.tone('triangle', 85, 38, 0.3, 0.12, 0.02);
  }

  public playBossHit(): void {
    this.tone('square', 280, 90, 0.14, 0.14, 0);
    this.tone('triangle', 420, 880, 0.18, 0.12, 0.05);
  }

  public playBossDefeat(): void {
    const seq = [523, 659, 784, 1046, 784, 1046, 1318];
    seq.forEach((n, idx) => {
      this.tone('triangle', n, n * 1.02, idx === seq.length - 1 ? 0.45 : 0.12, 0.14, idx * 0.09);
    });
  }

  public playLevelClear(): void {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, i) => {
      this.tone('triangle', n, n, i === 3 ? 0.38 : 0.12, 0.13, i * 0.09);
    });
  }

  public playGameOver(): void {
    const notes = [392, 349, 311, 261];
    notes.forEach((n, i) => {
      this.tone('triangle', n, n * 0.94, i === 3 ? 0.42 : 0.16, 0.12, i * 0.15);
    });
  }
}

export const sound = new SoundEngine();
