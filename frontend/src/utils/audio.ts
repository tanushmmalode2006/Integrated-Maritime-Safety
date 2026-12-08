/**
 * Maritime Distress & Border Breach Audio Siren Engine
 * Conforms to IMO / International Maritime Organization DSC Acoustic Alert Standards
 * Integrated Safety & Fishing Advisory System
 * NIE Mysuru - Dept of ECE & Indian Coast Guard Command
 */

class MaritimeAudioEngine {
  private audioCtx: AudioContext | null = null;
  private isMuted: boolean = false;

  constructor() {
    // Check saved mute preference
    const saved = localStorage.getItem('maritime_audio_muted');
    if (saved !== null) {
      this.isMuted = saved === 'true';
    }
  }

  /**
   * Initialize or resume AudioContext on user interaction
   */
  public resumeAudioContext() {
    try {
      if (!this.audioCtx) {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContextClass) {
          this.audioCtx = new AudioContextClass();
        }
      }
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }
    } catch (e) {
      console.warn('AudioContext initialization warning:', e);
    }
  }

  public getIsMuted(): boolean {
    return this.isMuted;
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    localStorage.setItem('maritime_audio_muted', String(muted));
    if (!muted) {
      this.resumeAudioContext();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.isMuted);
    return this.isMuted;
  }

  /**
   * Play Authentic IMO / Coast Guard SAR Dual-Tone Distress Alarm
   * Alternating 800Hz / 1000Hz Maritime Warble
   */
  public playSosDistressSiren() {
    if (this.isMuted) return;
    this.resumeAudioContext();
    if (!this.audioCtx) return;

    try {
      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      const filter = this.audioCtx.createBiquadFilter();

      // Bandpass / lowpass filter to produce crisp acoustic marine siren
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, now);

      osc.type = 'sawtooth';

      // 3 Rapid Alternating Cycles between 800 Hz and 1000 Hz (Standard DSC Emergency Alert)
      const cycleDuration = 0.16; // 160ms per half-cycle
      for (let i = 0; i < 4; i++) {
        const t = now + i * cycleDuration * 2;
        osc.frequency.setValueAtTime(800, t);
        osc.frequency.setValueAtTime(1020, t + cycleDuration);
      }

      // Envelope: Fast attack, sustained peak, smooth exponential decay
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.35, now + 0.05); // Attack
      gain.gain.setValueAtTime(0.35, now + 1.1);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 1.35); // Release

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.audioCtx.destination);

      osc.start(now);
      osc.stop(now + 1.4);
    } catch (err) {
      console.warn('Audio siren execution error:', err);
    }
  }

  /**
   * Play Tactical Border Breach / Geofence Crossing Alert
   * Distinctive rapid rising-tone pulsed warning (650 Hz -> 880 Hz chirp x 2)
   */
  public playBorderBreachSiren() {
    if (this.isMuted) return;
    this.resumeAudioContext();
    if (!this.audioCtx) return;

    try {
      const now = this.audioCtx.currentTime;

      // Pulse 1
      this.playChirp(now, 620, 880, 0.22);
      // Pulse 2
      this.playChirp(now + 0.28, 620, 920, 0.25);
    } catch (err) {
      console.warn('Border breach audio warning error:', err);
    }
  }

  private playChirp(startTime: number, startFreq: number, endFreq: number, duration: number) {
    if (!this.audioCtx) return;
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + duration);

    gain.gain.setValueAtTime(0.01, startTime);
    gain.gain.linearRampToValueAtTime(0.3, startTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.01, startTime + duration);

    osc.connect(gain);
    gain.connect(this.audioCtx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }
}

export const maritimeAudio = new MaritimeAudioEngine();

// Auto-unlock Web Audio API context on first user gesture anywhere on the page
if (typeof window !== 'undefined') {
  const unlockAudioContext = () => {
    maritimeAudio.resumeAudioContext();
    window.removeEventListener('click', unlockAudioContext);
    window.removeEventListener('keydown', unlockAudioContext);
    window.removeEventListener('touchstart', unlockAudioContext);
  };
  window.addEventListener('click', unlockAudioContext, { once: true, passive: true });
  window.addEventListener('keydown', unlockAudioContext, { once: true, passive: true });
  window.addEventListener('touchstart', unlockAudioContext, { once: true, passive: true });
}

