import { HornTone } from '../types/game';

export class BusAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private rainNoise: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private hornActive = false;
  private hornOsc1: OscillatorNode | null = null;
  private hornOsc2: OscillatorNode | null = null;
  private hornGain: GainNode | null = null;
  private radioOn = false;
  private radioStep = 0;
  private radioTimer: number | null = null;
  private muted = false;
  private initialized = false;

  public unlock() {
    if (this.initialized) {
      if (this.ctx?.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.35;
      this.masterGain.connect(this.ctx.destination);

      // Diesel / Electric continuous engine hum
      const engineFilter = this.ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 180;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.08;

      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 46;

      this.engineSubOsc = this.ctx.createOscillator();
      this.engineSubOsc.type = 'triangle';
      this.engineSubOsc.frequency.value = 23;

      this.engineOsc.connect(engineFilter);
      this.engineSubOsc.connect(engineFilter);
      engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      this.engineOsc.start();
      this.engineSubOsc.start();

      // Procedural rain noise buffer
      const bufferSize = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1100;
      rainFilter.Q.value = 0.6;

      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0;

      this.rainNoise = this.ctx.createBufferSource();
      this.rainNoise.buffer = buffer;
      this.rainNoise.loop = true;
      this.rainNoise.connect(rainFilter);
      rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.masterGain);
      this.rainNoise.start();

      this.initialized = true;
    } catch {
      // Audio unavailable
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : 0.35,
        this.ctx.currentTime,
        0.05,
      );
    }
  }

  public updateEngine(
    speedRatio: number,
    throttle: number,
    isElectric: boolean,
    isRaining: boolean,
  ) {
    if (!this.initialized || !this.ctx || !this.engineOsc || !this.engineSubOsc || !this.engineGain) {
      return;
    }
    const now = this.ctx.currentTime;
    if (isElectric) {
      this.engineOsc.type = 'sine';
      this.engineSubOsc.type = 'triangle';
      const freq = 90 + speedRatio * 260;
      this.engineOsc.frequency.setTargetAtTime(freq, now, 0.08);
      this.engineSubOsc.frequency.setTargetAtTime(freq * 0.5, now, 0.08);
      this.engineGain.gain.setTargetAtTime(
        0.03 + speedRatio * 0.08 + throttle * 0.03,
        now,
        0.08,
      );
    } else {
      this.engineOsc.type = 'sawtooth';
      this.engineSubOsc.type = 'triangle';
      const gearPitch = (speedRatio * 3.4) % 1;
      const baseFreq = 38 + gearPitch * 34 + speedRatio * 28 + throttle * 10;
      this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.08);
      this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.08);
      this.engineGain.gain.setTargetAtTime(
        0.06 + throttle * 0.07 + speedRatio * 0.04,
        now,
        0.08,
      );
    }

    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(isRaining ? 0.14 : 0, now, 0.3);
    }
  }

  public setHorn(active: boolean, tone: HornTone = 'air') {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    if (active && !this.hornActive) {
      this.hornActive = true;
      const now = this.ctx.currentTime;
      this.hornGain = this.ctx.createGain();
      this.hornGain.gain.setValueAtTime(0.001, now);
      this.hornGain.gain.exponentialRampToValueAtTime(tone === 'chime' ? 0.18 : 0.24, now + 0.04);

      this.hornOsc1 = this.ctx.createOscillator();
      this.hornOsc2 = this.ctx.createOscillator();
      if (tone === 'chime') {
        this.hornOsc1.type = 'triangle';
        this.hornOsc2.type = 'sine';
        this.hornOsc1.frequency.value = 523.25;
        this.hornOsc2.frequency.value = 659.25;
      } else {
        this.hornOsc1.type = 'sawtooth';
        this.hornOsc2.type = 'sawtooth';
        this.hornOsc1.frequency.value = 185;
        this.hornOsc2.frequency.value = 233;
      }

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = tone === 'chime' ? 1800 : 950;

      this.hornOsc1.connect(filter);
      this.hornOsc2.connect(filter);
      filter.connect(this.hornGain);
      this.hornGain.connect(this.masterGain);

      this.hornOsc1.start();
      this.hornOsc2.start();
    } else if (!active && this.hornActive) {
      this.hornActive = false;
      const now = this.ctx.currentTime;
      if (this.hornGain) {
        this.hornGain.gain.setTargetAtTime(0.0001, now, 0.03);
      }
      const o1 = this.hornOsc1;
      const o2 = this.hornOsc2;
      setTimeout(() => {
        try {
          o1?.stop();
          o2?.stop();
        } catch {
          // ignore
        }
      }, 120);
      this.hornOsc1 = null;
      this.hornOsc2 = null;
    }
  }

  private playRadioChord() {
    if (!this.radioOn || !this.ctx || !this.masterGain || this.muted) return;
    const chords = [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [146.83, 220.0, 261.63, 329.63], // Dm9
      [233.08, 293.66, 349.23, 440.0], // Bbmaj7
      [130.81, 196.0, 261.63, 329.63], // C6
    ];
    const chord = chords[this.radioStep % chords.length];
    this.radioStep++;
    const now = this.ctx.currentTime;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    filter.connect(this.masterGain);

    for (const freq of chord) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.022, now + 0.35);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 1.85);
      osc.connect(g);
      g.connect(filter);
      osc.start(now);
      osc.stop(now + 1.9);
    }
  }

  public setRadio(on: boolean) {
    this.radioOn = on;
    if (on) {
      this.unlock();
      if (this.radioTimer === null && typeof window !== 'undefined') {
        this.playRadioChord();
        this.radioTimer = window.setInterval(() => {
          this.playRadioChord();
        }, 1900);
      }
    } else if (this.radioTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
  }

  public playAirBrakeHiss() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const bufSize = Math.floor(this.ctx.sampleRate * 0.28);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) ch[i] = Math.random() * 2 - 1;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 2600;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  public playFareChime() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.setValueAtTime(1318.5, now + 0.09);

    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  public playCollisionThud() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.18);

    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playSpeedCameraClick() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1600, now);
    osc.frequency.setValueAtTime(920, now + 0.05);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playRefuelChime() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = [523.25, 659.25, 783.99];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.07);
      gain.gain.setValueAtTime(0.14, now + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.25);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.26);
    });
  }

  public announceStop(stopName: string) {
    if (this.muted) return;
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(`Next stop: ${stopName}`);
        utter.rate = 1.02;
        utter.pitch = 1.0;
        utter.volume = 0.45;
        window.speechSynthesis.speak(utter);
      }
    } catch {
      // Speech synthesis unavailable
    }
  }

  public dispose() {
    this.setHorn(false);
    this.setRadio(false);
    try {
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      this.rainNoise?.stop();
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.initialized = false;
  }
}
