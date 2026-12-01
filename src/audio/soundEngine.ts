import { PowerUpType } from '../types/game';
import { loadMuted, saveMuted } from '../game/storage';

class KineticSoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = loadMuted();

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    saveMuted(muted);
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    gainPeak: number = 0.08,
    delaySec: number = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.015);
  }

  public playPaddleHit(player: 1 | 2 = 1): void {
    const base = player === 1 ? 260 : 310;
    this.playTone(base, base * 1.35, 0.075, 'triangle', 0.08);
    this.playTone(base * 2, base * 2.2, 0.04, 'sine', 0.035);
  }

  public playWallHit(): void {
    this.playTone(170, 130, 0.05, 'sine', 0.06);
  }

  public playArmorHit(): void {
    this.playTone(880, 640, 0.09, 'triangle', 0.07);
    this.playTone(1320, 1180, 0.07, 'sine', 0.045, 0.01);
  }

  public playBrickBreak(combo: number = 1): void {
    const base = Math.min(920, 390 + (combo - 1) * 35);
    this.playTone(base, base * 1.4, 0.09, 'sine', 0.085);
    this.playTone(base * 1.5, base * 2.0, 0.06, 'triangle', 0.04, 0.015);
  }

  public playLaser(): void {
    this.playTone(1150, 320, 0.09, 'triangle', 0.055);
  }

  public playPowerUp(type: PowerUpType): void {
    if (type === 'LIFE') {
      this.playTone(523.25, 523.25, 0.09, 'sine', 0.08, 0);
      this.playTone(659.25, 659.25, 0.09, 'sine', 0.08, 0.07);
      this.playTone(783.99, 783.99, 0.09, 'sine', 0.08, 0.14);
      this.playTone(1046.5, 1046.5, 0.18, 'sine', 0.09, 0.21);
      return;
    }
    this.playTone(460, 690, 0.08, 'sine', 0.08, 0);
    this.playTone(690, 920, 0.12, 'triangle', 0.06, 0.06);
  }

  public playLoseLife(): void {
    this.playTone(300, 150, 0.18, 'triangle', 0.09, 0);
    this.playTone(150, 75, 0.24, 'sine', 0.08, 0.14);
  }

  public playLevelClear(): void {
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, idx) => {
      this.playTone(freq, freq * 1.01, 0.14, 'sine', 0.08, idx * 0.08);
    });
  }

  public playVictory(): void {
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.51];
    fanfare.forEach((freq, idx) => {
      const dur = idx === fanfare.length - 1 ? 0.34 : 0.11;
      this.playTone(freq, freq, dur, 'sine', 0.09, idx * 0.09);
    });
  }

  public playGameOver(): void {
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((freq, idx) => {
      const dur = idx === notes.length - 1 ? 0.34 : 0.15;
      this.playTone(freq, freq * 0.94, dur, 'triangle', 0.08, idx * 0.13);
    });
  }
}

export const soundEngine = new KineticSoundEngine();
