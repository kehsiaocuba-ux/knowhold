/**
 * Sound effects, made in the browser with the Web Audio API: no sound files to download or license.
 *
 *   dice      the dice rattling
 *   engine    a race car engine (for Go Forward and Go Back drives), with `seconds` for how long
 *   brake     tires squealing when the car stops
 *   applause  a crowd clapping (5 out of 5)
 *   ohh       a disappointed crowd going "ohhh" (0 out of 5)
 *   coins     coins (Add points)
 *   loss      a falling "wah-wah" (Subtract points)
 *
 * Sounds can be switched off (the speaker button, or Settings). Browsers only allow sound after the player has
 * clicked or pressed a key, so the audio engine starts on the first sound after that. Where Web Audio is missing
 * (old browsers, tests), every sound is simply skipped.
 */

export type SoundName = "dice" | "engine" | "brake" | "applause" | "ohh" | "coins" | "loss";

export interface Sounds {
  play(name: SoundName, options?: { seconds?: number }): void;
  enabled(): boolean;
  setEnabled(on: boolean): void;
  /** Get the sound system ready on the first click or key press, so the first sound does not make the game stutter. */
  warm?(): void;
}

type Ctx = AudioContext;

/** A buffer of white noise, made once and reused. */
function noiseBuffer(ctx: Ctx, seconds: number): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function envelope(ctx: Ctx, gain: GainNode, start: number, attack: number, hold: number, release: number, peak: number): void {
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + attack);
  gain.gain.setValueAtTime(peak, start + attack + hold);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + attack + hold + release);
}

function dice(ctx: Ctx, out: AudioNode): void {
  const noise = noiseBuffer(ctx, 0.05);
  for (let i = 0; i < 7; i++) {
    const t = ctx.currentTime + i * 0.085 + Math.random() * 0.03;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 1800 + Math.random() * 2200;
    band.Q.value = 4;
    const gain = ctx.createGain();
    envelope(ctx, gain, t, 0.002, 0.005, 0.04, 1.3 - i * 0.12);
    src.connect(band).connect(gain).connect(out);
    src.start(t);
    src.stop(t + 0.06);
  }
}

function engine(ctx: Ctx, out: AudioNode, seconds: number): void {
  const t = ctx.currentTime;
  const end = t + seconds;
  const low = ctx.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.setValueAtTime(500, t);
  low.frequency.linearRampToValueAtTime(1100, t + seconds * 0.6);
  const gain = ctx.createGain();
  envelope(ctx, gain, t, 0.15, Math.max(0.05, seconds - 0.45), 0.3, 0.18);
  for (const [type, detune] of [["sawtooth", 0], ["square", 7]] as const) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.detune.value = detune;
    osc.frequency.setValueAtTime(55, t);
    osc.frequency.exponentialRampToValueAtTime(120, t + Math.min(seconds * 0.5, 1));
    osc.frequency.setValueAtTime(120, end - 0.3);
    osc.frequency.exponentialRampToValueAtTime(70, end);
    // A fast wobble makes it sound like an engine instead of a plain tone.
    const wobble = ctx.createOscillator();
    wobble.frequency.value = 28;
    const depth = ctx.createGain();
    depth.gain.value = 6;
    wobble.connect(depth).connect(osc.frequency);
    osc.connect(low);
    osc.start(t);
    wobble.start(t);
    osc.stop(end + 0.05);
    wobble.stop(end + 0.05);
  }
  low.connect(gain).connect(out);
}

function brake(ctx: Ctx, out: AudioNode): void {
  const t = ctx.currentTime;
  const squeal = ctx.createOscillator();
  squeal.type = "triangle";
  squeal.frequency.setValueAtTime(2600, t);
  squeal.frequency.linearRampToValueAtTime(1900, t + 0.55);
  const sGain = ctx.createGain();
  envelope(ctx, sGain, t, 0.02, 0.3, 0.25, 0.09);
  squeal.connect(sGain).connect(out);
  squeal.start(t);
  squeal.stop(t + 0.6);
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, 0.6);
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 3000;
  band.Q.value = 2;
  const nGain = ctx.createGain();
  envelope(ctx, nGain, t, 0.01, 0.3, 0.25, 0.25);
  src.connect(band).connect(nGain).connect(out);
  src.start(t);
}

/** Many short hand claps at random moments, getting louder and then fading: a clapping crowd. */
function applause(ctx: Ctx, out: AudioNode): void {
  const seconds = 2.6;
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, Math.floor(rate * seconds), rate);
  const data = buffer.getChannelData(0);
  const claps = 420;
  for (let c = 0; c < claps; c++) {
    const at = Math.random() * (seconds - 0.05);
    const swell = Math.min(1, at / 0.4) * Math.min(1, (seconds - at) / 1.2);
    const amp = (0.25 + Math.random() * 0.5) * swell;
    const start = Math.floor(at * rate);
    const length = Math.floor(rate * (0.008 + Math.random() * 0.012));
    for (let i = 0; i < length && start + i < data.length; i++) {
      data[start + i] = (data[start + i] as number) + (Math.random() * 2 - 1) * amp * Math.exp(-i / (length / 3));
    }
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 1500;
  band.Q.value = 0.7;
  const gain = ctx.createGain();
  gain.gain.value = 0.8;
  src.connect(band).connect(gain).connect(out);
  src.start();
}

/** Several voices singing "oh" and sliding down together: a disappointed crowd. */
function ohh(ctx: Ctx, out: AudioNode): void {
  const t = ctx.currentTime;
  const seconds = 1.5;
  // The vowel "o" comes from two resonances, near 450 and 800 hertz.
  const formants = [450, 800].map((f, i) => {
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = f;
    band.Q.value = i === 0 ? 6 : 8;
    return band;
  });
  const gain = ctx.createGain();
  envelope(ctx, gain, t, 0.25, 0.6, 0.6, 0.3);
  for (const band of formants) band.connect(gain);
  gain.connect(out);
  for (let v = 0; v < 6; v++) {
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    const start = 170 + Math.random() * 110;
    osc.frequency.setValueAtTime(start * 1.08, t);
    osc.frequency.linearRampToValueAtTime(start, t + 0.3);
    osc.frequency.exponentialRampToValueAtTime(start * 0.72, t + seconds);
    for (const band of formants) osc.connect(band);
    osc.start(t + Math.random() * 0.08);
    osc.stop(t + seconds + 0.1);
  }
}

function coins(ctx: Ctx, out: AudioNode): void {
  [1320, 1760, 2093].forEach((f, i) => {
    const t = ctx.currentTime + i * 0.09;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = f;
    const gain = ctx.createGain();
    envelope(ctx, gain, t, 0.005, 0.03, 0.25, 0.25);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.35);
  });
}

function loss(ctx: Ctx, out: AudioNode): void {
  [330, 294, 262].forEach((f, i) => {
    const t = ctx.currentTime + i * 0.28;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(f, t);
    osc.frequency.linearRampToValueAtTime(f * 0.94, t + 0.25);
    const gain = ctx.createGain();
    envelope(ctx, gain, t, 0.02, 0.15, 0.12, 0.22);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.3);
  });
}

/** Make the sound player. `win` is the page's window (null when there is none). */
export function createSounds(win: Window | null, startEnabled: boolean): Sounds {
  let on = startEnabled;
  let ctx: Ctx | null = null;
  let master: GainNode | null = null;
  const AudioCtor = (win as unknown as { AudioContext?: typeof AudioContext } | null)?.AudioContext;

  function context(): { ctx: Ctx; out: AudioNode } | null {
    if (!AudioCtor) return null;
    if (!ctx) {
      try {
        ctx = new AudioCtor();
        master = ctx.createGain();
        master.gain.value = 0.8;
        master.connect(ctx.destination);
      } catch {
        return null;
      }
    }
    if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
    return { ctx, out: master as GainNode };
  }

  return {
    enabled: () => on,
    warm() {
      if (on) context();
    },
    setEnabled(value) {
      on = value;
      if (!value && ctx) void ctx.suspend().catch(() => undefined);
    },
    play(name, options = {}) {
      if (!on) return;
      const audio = context();
      if (!audio) return;
      try {
        if (name === "dice") dice(audio.ctx, audio.out);
        else if (name === "engine") engine(audio.ctx, audio.out, options.seconds ?? 1.5);
        else if (name === "brake") brake(audio.ctx, audio.out);
        else if (name === "applause") applause(audio.ctx, audio.out);
        else if (name === "ohh") ohh(audio.ctx, audio.out);
        else if (name === "coins") coins(audio.ctx, audio.out);
        else loss(audio.ctx, audio.out);
      } catch {
        // A sound that cannot play must never stop the game.
      }
    },
  };
}
