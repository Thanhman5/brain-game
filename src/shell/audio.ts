/**
 * Shared Web Audio engine. One AudioContext for the whole shell;
 * games must start audio from a user gesture (button) to satisfy
 * browser autoplay policies.
 */
export class AudioEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;

  async ensure(): Promise<AudioContext> {
    if (!this.context) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.context = new Ctor();
      this.master = this.context.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.context.destination);
    }
    if (this.context.state === "suspended") await this.context.resume();
    return this.context;
  }

  get ready(): boolean {
    return this.context !== null && this.context.state === "running";
  }

  async tone(
    frequency: number,
    durationSec = 0.35,
    options: { type?: OscillatorType; gain?: number; pan?: number; delaySec?: number } = {},
  ): Promise<void> {
    const ctx = await this.ensure();
    const start = ctx.currentTime + (options.delaySec ?? 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = options.type ?? "sine";
    osc.frequency.setValueAtTime(frequency, start);
    const peak = options.gain ?? 0.5;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

    let tail: AudioNode = gain;
    if (options.pan !== undefined && typeof ctx.createStereoPanner === "function") {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, options.pan));
      gain.connect(panner);
      tail = panner;
    }
    osc.connect(gain);
    tail.connect(this.master ?? ctx.destination);
    osc.start(start);
    osc.stop(start + durationSec + 0.05);
  }

  async sequence(
    notes: Array<{ frequency: number; durationSec?: number; gapSec?: number; pan?: number; type?: OscillatorType }>,
  ): Promise<void> {
    let delay = 0;
    for (const note of notes) {
      const duration = note.durationSec ?? 0.35;
      void this.tone(note.frequency, duration, { pan: note.pan, type: note.type, delaySec: delay });
      delay += duration + (note.gapSec ?? 0.08);
    }
    await new Promise((resolve) => window.setTimeout(resolve, delay * 1000));
  }

  async noise(durationSec = 0.3, gainValue = 0.25): Promise<void> {
    const ctx = await this.ensure();
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * durationSec), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = gainValue;
    source.connect(gain);
    gain.connect(this.master ?? ctx.destination);
    source.start();
  }

  /** Short UI feedback; safe to call before ensure() (it will init). */
  feedback(kind: "good" | "bad" | "tick"): void {
    const freq = kind === "good" ? 880 : kind === "bad" ? 196 : 660;
    void this.tone(freq, kind === "tick" ? 0.07 : 0.18, { gain: 0.22 }).catch(() => undefined);
  }
}

export const NOTE_FREQUENCIES: Record<string, number> = {
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880,
};
