import { renderFactorySample } from './digitaktEngine';
import {
  chordShift,
  poMelodicNote,
  poModel,
  type PoState,
  type PoStep,
  type PoTrack,
} from '../core/pocketOperatorState';

const midiFreq = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

/** Golpes de la micro batería (slot 16 de PO-14/16/28/35 y kits del PO-33). */
const KIT_ENGINES = ['kick', 'snare', 'hat', 'ohat', 'clap', 'tom', 'rim', 'cowbell', 'kick2', 'snare2', 'tom-hi', 'shaker', 'cymbal', 'blip', 'zap', 'click'];
const KIT2_ENGINES = ['chip-kick', 'chip-snare', 'chip-hat', 'laser', 'coin', 'jump', 'beep', 'glitch', 'fm-hit', 'metal', 'bell', 'bug', 'spark', 'switch', 'keyclick', 'chip-noise'];
const KIT3_ENGINES = ['noise', 'crunch', 'paper', 'explosion', 'motor', 'printer', 'floppy', 'fax', 'modem', 'mouse', 'stapler', 'spark', 'shaker', 'click', 'glitch', 'bug'];

/** Formantes F1/F2/F3 de cada vocal. */
const VOWELS: Record<string, [number, number, number]> = {
  a: [800, 1150, 2900],
  e: [400, 2000, 2550],
  i: [300, 2300, 3000],
  o: [450, 800, 2830],
  u: [325, 700, 2530],
};

type Voice = { stop: (t: number) => void; freq?: AudioParam };

export type PoEngineCallbacks = {
  onStep: (step: number) => void;
  onTrig: (track: number) => void;
  onPatternEnd: () => void;
};

/**
 * Motor Web Audio de los Pocket Operator: síntesis de batería y melódica por
 * modelo, samples (PO-33/35, con grabación por micrófono), secuenciador de 16 pasos
 * con P-Locks, acentos, swing, estilos, acordes (PO-20), glide (PO-28), solo (PO-24)
 * y los 16 Punch-in FX.
 */
export class PocketOperatorEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private scratchOsc: OscillatorNode | null = null;
  private scratchGain: GainNode | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private recorded = new Map<string, AudioBuffer>();
  private monoVoices = new Map<number, Voice>();
  private lastFreq = new Map<number, number>();

  private state: PoState | null = null;
  private cb: PoEngineCallbacks | null = null;
  private timer: number | null = null;
  private uiTimers: number[] = [];
  private nextTime = 0;
  private step = 0;
  private bar = 0;
  private loopAnchor: number | null = null;
  private loopCount = 0;

  private ensure(): AudioContext {
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      this.ctx = ctx;
      const len = ctx.sampleRate;
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.master = ctx.createGain();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -8;
      comp.ratio.value = 6;
      this.master.connect(comp);
      comp.connect(ctx.destination);
      this.scratchOsc = ctx.createOscillator();
      this.scratchGain = ctx.createGain();
      this.scratchGain.gain.value = 0;
      this.scratchOsc.connect(this.scratchGain);
      this.scratchOsc.start();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  public sync(state: PoState) {
    this.state = state;
    if (!this.ctx || !this.master) return;
    this.master.gain.setTargetAtTime(Math.pow(state.volume / 16, 1.5) * 0.9, this.ctx.currentTime, 0.02);
    const fx = this.liveFx(state, null);
    this.applyScratch(fx);
  }

  private applyScratch(fx: number | null) {
    if (!this.ctx || !this.scratchGain || !this.scratchOsc) return;
    const now = this.ctx.currentTime;
    const on = fx === 10 || fx === 11;
    this.scratchOsc.frequency.setTargetAtTime(fx === 11 ? 7 : 2.5, now, 0.01);
    this.scratchGain.gain.setTargetAtTime(on ? 900 : 0, now, 0.02);
  }

  private liveFx(state: PoState, stepPos: number | null): number | null {
    if (poModel(state).fxButton !== 'fx') return null;
    if (state.activeFx !== null) return state.activeFx;
    if (stepPos === null) return null;
    return state.patterns[state.current]?.fx[stepPos] ?? null;
  }

  // -------------------------------------------------------------------------
  // Buffers (samples, kits, voces, grabaciones)
  // -------------------------------------------------------------------------

  private bufferFor(engine: string, model: string, slot: number): AudioBuffer | null {
    const ctx = this.ensure();
    const rec = this.recorded.get(`${model}:${slot}`);
    if (rec) return rec;
    const cached = this.buffers.get(engine);
    if (cached) return cached;
    let data: Float32Array | null = null;
    if (engine.startsWith('s:')) data = renderFactorySample(Number(engine.slice(2)), ctx.sampleRate);
    else if (engine.startsWith('v:')) data = this.renderVoice(engine.slice(2), ctx.sampleRate);
    else if (engine === 'kit' || engine === 'kit2' || engine === 'kit3') data = this.renderKit(engine, ctx);
    else data = this.renderTone(engine, ctx);
    if (!data) return null;
    const b = ctx.createBuffer(1, data.length, ctx.sampleRate);
    b.getChannelData(0).set(data);
    this.buffers.set(engine, b);
    return b;
  }

  private renderVoice(spec: string, sr: number): Float32Array {
    const parts = spec.split('-').map((p) => p[0]);
    const n = Math.floor(sr * 0.9);
    const out = new Float32Array(n);
    const f0 = 130.81; // C3
    const states = [0, 0, 0].map(() => ({ y1: 0, y2: 0 }));
    let phase = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const pos = parts.length > 1 ? Math.min(1, t / 0.6) : 0;
      const a = VOWELS[parts[0]] ?? VOWELS.a;
      const b = VOWELS[parts[parts.length - 1]] ?? a;
      phase += (f0 * (1 + 0.005 * Math.sin(2 * Math.PI * 5 * t))) / sr;
      const src = phase % 1 < 0.1 ? 1 : 0;
      let y = 0;
      for (let k = 0; k < 3; k++) {
        const f = a[k] + (b[k] - a[k]) * pos;
        const r = Math.exp((-Math.PI * (80 + k * 40)) / sr);
        const c = 2 * r * Math.cos((2 * Math.PI * f) / sr);
        const st = states[k];
        const v = src + c * st.y1 - r * r * st.y2;
        st.y2 = st.y1;
        st.y1 = v;
        y += v * [1, 0.6, 0.25][k];
      }
      const env = Math.min(1, t / 0.04) * (t > 0.75 ? Math.max(0, 1 - (t - 0.75) / 0.15) : 1);
      out[i] = y * env;
    }
    let max = 0;
    for (const v of out) max = Math.max(max, Math.abs(v));
    if (max > 0) for (let i = 0; i < n; i++) out[i] = (out[i] / max) * 0.85;
    return out;
  }

  /** Renderiza un tono sintetizado a buffer (para samples melódicos del PO-33). */
  private renderTone(engine: string, ctx: AudioContext): Float32Array {
    const sr = ctx.sampleRate;
    const n = Math.floor(sr * 1.2);
    const out = new Float32Array(n);
    const f = 261.63;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      let v: number;
      if (engine === 'bell') v = Math.sin(2 * Math.PI * f * t + 2.5 * Math.exp(-t * 3) * Math.sin(2 * Math.PI * f * 3.5 * t)) * Math.exp(-t * 2.5);
      else if (engine === 'pluck') v = (2 * ((f * t) % 1) - 1) * Math.exp(-t * 6) * 0.7;
      else v = ((2 * ((f * t) % 1) - 1) + (2 * ((f * 1.005 * t) % 1) - 1)) * 0.3 * Math.min(1, t / 0.2) * (t > 1 ? (1.2 - t) / 0.2 : 1);
      out[i] = v;
    }
    return out;
  }

  /** Kit de 16 golpes concatenados (cada slice = un golpe) renderizado offline. */
  private renderKit(engine: string, ctx: AudioContext): Float32Array {
    const sr = ctx.sampleRate;
    const sliceLen = Math.floor(sr * 0.35);
    const out = new Float32Array(sliceLen * 16);
    const list = engine === 'kit' ? KIT_ENGINES : engine === 'kit2' ? KIT2_ENGINES : KIT3_ENGINES;
    const slices = [0, 1, 2, 4, 5, 6, 7, 9, 10, 11, 12, 17, 18, 13, 3, 8].map((i) => renderFactorySample(i, sr));
    list.forEach((_, k) => {
      const src = engine === 'kit' ? slices[k] : slices[(k * 5 + (engine === 'kit2' ? 3 : 7)) % 16];
      for (let i = 0; i < sliceLen && i < src.length; i++) {
        const fade = i > sliceLen - 200 ? (sliceLen - i) / 200 : 1;
        let v = src[i] * fade;
        if (engine === 'kit2') v = Math.round(v * 8) / 8; // timbre digital (bit crush)
        if (engine === 'kit3') v = Math.tanh(v * 3) * 0.7;
        out[k * sliceLen + i] = v;
      }
    });
    return out;
  }

  /** Graba el micrófono en un slot (PO-33/35). Devuelve una función para detener. */
  public async recordSlot(model: string, slot: number, onLevel?: (level: number) => void): Promise<() => void> {
    const ctx = this.ensure();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const source = ctx.createMediaStreamSource(stream);
    const proc = ctx.createScriptProcessor(4096, 1, 1);
    const chunks: Float32Array[] = [];
    let total = 0;
    const max = ctx.sampleRate * 6;
    proc.onaudioprocess = (e) => {
      const data = new Float32Array(e.inputBuffer.getChannelData(0));
      if (total < max) {
        chunks.push(data);
        total += data.length;
      }
      let peak = 0;
      for (const v of data) peak = Math.max(peak, Math.abs(v));
      onLevel?.(peak);
    };
    const mute = ctx.createGain();
    mute.gain.value = 0;
    source.connect(proc);
    proc.connect(mute);
    mute.connect(ctx.destination);
    return () => {
      proc.disconnect();
      source.disconnect();
      mute.disconnect();
      stream.getTracks().forEach((tr) => tr.stop());
      if (!total) return;
      const buf = ctx.createBuffer(1, total, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      let off = 0;
      for (const c of chunks) {
        ch.set(c.subarray(0, Math.min(c.length, total - off)), off);
        off += c.length;
      }
      // Normaliza y quita silencio inicial.
      let start = 0;
      while (start < total && Math.abs(ch[start]) < 0.02) start++;
      const trimmed = ctx.createBuffer(1, Math.max(1, total - start), ctx.sampleRate);
      const dst = trimmed.getChannelData(0);
      let peak = 0;
      for (let i = start; i < total; i++) peak = Math.max(peak, Math.abs(ch[i]));
      for (let i = start; i < total; i++) dst[i - start] = peak > 0 ? (ch[i] / peak) * 0.9 : 0;
      this.recorded.set(`${model}:${slot}`, trimmed);
    };
  }

  public hasRecording(model: string, slot: number) {
    return this.recorded.has(`${model}:${slot}`);
  }

  // -------------------------------------------------------------------------
  // Disparo de sonidos
  // -------------------------------------------------------------------------

  /** Audición inmediata desde las teclas. */
  public audition(state: PoState, track: number, key: number) {
    const ctx = this.ensure();
    this.sync(state);
    const t = state.patterns[state.current].tracks[track];
    this.trigger(state, track, t, key, null, ctx.currentTime + 0.005, 60 / state.bpm / 4, { fx: this.liveFx(state, null), accent: false, bar: this.bar, styleShift: 0 });
  }

  private trigger(
    state: PoState,
    trackIdx: number,
    track: PoTrack,
    key: number,
    step: PoStep | null,
    time: number,
    stepDur: number,
    opts: { fx: number | null; accent: boolean; bar: number; styleShift: number; short?: boolean; gain?: number },
  ) {
    const ctx = this.ctx as AudioContext;
    const model = poModel(state);
    const def = model.sounds[trackIdx];
    const a = step?.a ?? track.a;
    const b = step?.b ?? track.b;
    const vel = (opts.accent ? 1.35 : 1) * (opts.gain ?? 1);
    const fx = opts.fx;
    const octave = fx === 6 ? 12 : fx === 7 ? -12 : 0;
    const voices: { detune: number; extraOct: number }[] = [{ detune: 0, extraOct: 0 }];
    if (fx === 4) voices.push({ detune: 18, extraOct: 0 });
    if (fx === 5) voices.push({ detune: 0, extraOct: -12 });

    const out = ctx.createGain();
    out.gain.value = vel * (voices.length > 1 ? 0.7 : 1);
    out.connect(this.master as GainNode);
    window.setTimeout(() => out.disconnect(), Math.max(200, (time - ctx.currentTime + 4) * 1000));

    for (const v of voices) {
      const shift = octave + v.extraOct;
      if (def.kind === 'drum') {
        this.drum(def.engine, a, b, time, out, shift, v.detune, model.id === 'po-32');
      } else if (def.kind === 'kit') {
        this.drum(KIT_ENGINES[key % 16], a, b, time, out, shift, v.detune, false);
      } else if (def.kind === 'slices' || def.kind === 'chromatic') {
        const buf = this.bufferFor(def.engine, model.id, trackIdx);
        if (buf) this.playBuffer(buf, def.kind, key, a, b, track, time, out, shift, v.detune, opts.short ? stepDur * 0.5 : def.kind === 'chromatic' ? stepDur * 3 : 0);
      } else {
        const midi = poMelodicNote(state, key + opts.styleShift, chordShift(state, opts.bar)) + shift;
        const glide = state.glide || state.style === 7;
        const dur = opts.short ? stepDur * 0.35 : def.engine === 'chip-drone' ? stepDur * 8 : stepDur * 0.92;
        this.melodic(trackIdx, def.engine, midiFreq(midi), a, b, time, dur, out, v.detune, glide);
      }
    }
  }

  private connectScratch(param: AudioParam) {
    if (this.scratchGain) this.scratchGain.connect(param);
  }

  private playBuffer(buf: AudioBuffer, kind: 'slices' | 'chromatic', key: number, a: number, b: number, track: PoTrack, time: number, dest: AudioNode, shift: number, detune: number, maxDur: number) {
    const ctx = this.ctx as AudioContext;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const pitch = (a - 50) / 50 * 12 + shift + (kind === 'chromatic' ? key : 0);
    src.playbackRate.value = Math.pow(2, pitch / 12);
    src.detune.value = detune;
    this.connectScratch(src.detune);
    // Filtro del knob B: < 50 paso bajo, > 50 paso alto.
    const filter = ctx.createBiquadFilter();
    if (b <= 50) {
      filter.type = 'lowpass';
      filter.frequency.value = 200 * Math.pow(100, b / 50);
    } else {
      filter.type = 'highpass';
      filter.frequency.value = 20 * Math.pow(100, (b - 50) / 50);
    }
    let offset = 0;
    let length = buf.duration;
    if (kind === 'slices') {
      length = buf.duration / 16;
      offset = key * length;
    }
    offset += (track.start / 100) * length;
    length = Math.max(0.01, (track.len / 100) * (length - (track.start / 100) * length));
    if (maxDur > 0) length = Math.min(length, maxDur * src.playbackRate.value);
    const env = ctx.createGain();
    const realDur = length / src.playbackRate.value;
    env.gain.setValueAtTime(1, time);
    env.gain.setValueAtTime(1, time + Math.max(0, realDur - 0.01));
    env.gain.linearRampToValueAtTime(0, time + realDur);
    src.connect(filter);
    filter.connect(env);
    env.connect(dest);
    src.start(time, offset, length);
  }

  private noiseSrc(time: number, dur: number): AudioBufferSourceNode {
    const ctx = this.ctx as AudioContext;
    const n = ctx.createBufferSource();
    n.buffer = this.noise;
    n.loop = true;
    n.start(time, Math.random() * 0.5);
    n.stop(time + dur + 0.05);
    return n;
  }

  private envGain(time: number, peak: number, decay: number, dest: AudioNode, attack = 0.001): GainNode {
    const ctx = this.ctx as AudioContext;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(peak, time + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, time + attack + decay);
    g.connect(dest);
    return g;
  }

  private osc(type: OscillatorType, freq: number, time: number, dur: number, dest: AudioNode, detune = 0): OscillatorNode {
    const ctx = this.ctx as AudioContext;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, time);
    o.detune.value = detune;
    this.connectScratch(o.detune);
    o.connect(dest);
    o.start(time);
    o.stop(time + dur + 0.05);
    return o;
  }

  /** Síntesis de percusión. a = tono, b = decay (en PO-32: MORPH tono↔ruido). */
  private drum(engine: string, a: number, b: number, time: number, dest: AudioNode, shift: number, detune: number, morph: boolean) {
    const ctx = this.ctx as AudioContext;
    const p = Math.pow(2, ((a - 50) / 50) * 1 + shift / 12);
    const dk = morph ? 1 : 0.35 + (b / 100) * 1.6;
    const tone = morph ? 1 - b / 100 : 1;
    const nz = morph ? b / 100 : 1;
    const filt = (type: BiquadFilterType, f: number, q = 1) => {
      const x = ctx.createBiquadFilter();
      x.type = type;
      x.frequency.value = Math.min(18000, f);
      x.Q.value = q;
      return x;
    };
    const noiseHit = (type: BiquadFilterType, f: number, q: number, peak: number, decay: number, at = time) => {
      const g = this.envGain(at, peak, decay, dest);
      const fl = filt(type, f * p, q);
      fl.connect(g);
      this.noiseSrc(at, decay + 0.02).connect(fl);
    };
    const pitched = (type: OscillatorType, f0: number, f1: number, sweep: number, peak: number, decay: number, at = time) => {
      const g = this.envGain(at, peak, decay, dest);
      const o = this.osc(type, f0 * p, at, decay, g, detune);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * p), at + sweep);
    };
    switch (engine) {
      case 'kick':
      case 'chip-kick':
        pitched(engine === 'chip-kick' ? 'square' : 'sine', 160, 45, 0.08, 0.95 * tone + 0.2, 0.45 * dk);
        if (nz > 0.3) noiseHit('lowpass', 3000, 0.7, 0.25 * nz, 0.03);
        break;
      case 'kick2':
        pitched('sine', 220, 55, 0.04, 0.95, 0.25 * dk);
        noiseHit('bandpass', 2400, 1, 0.3, 0.01);
        break;
      case 'snare':
      case 'snare2':
      case 'chip-snare':
        pitched(engine === 'chip-snare' ? 'square' : 'triangle', engine === 'snare2' ? 240 : 190, 150, 0.05, 0.5 * tone, 0.12 * dk);
        noiseHit('highpass', engine === 'snare2' ? 2500 : 1500, 0.8, 0.6 * nz, 0.18 * dk);
        break;
      case 'hat':
      case 'chip-hat':
      case 'shaker':
        noiseHit('highpass', engine === 'shaker' ? 5000 : 7000, 0.8, 0.45, (engine === 'shaker' ? 0.08 : 0.05) * dk);
        break;
      case 'ohat':
        noiseHit('highpass', 6500, 0.8, 0.4, 0.35 * dk);
        break;
      case 'cymbal':
        noiseHit('highpass', 5000, 0.6, 0.4, 1.1 * dk);
        [3, 4.16, 5.43].forEach((r) => {
          const g = this.envGain(time, 0.05, 0.8 * dk, dest);
          this.osc('square', 330 * r * p, time, 0.9 * dk, g, detune);
        });
        break;
      case 'clap':
        [0, 0.012, 0.024].forEach((o) => noiseHit('bandpass', 1200, 2, 0.5, 0.02, time + o));
        noiseHit('bandpass', 1200, 1.5, 0.4, 0.18 * dk, time + 0.03);
        break;
      case 'tom':
      case 'tom-hi':
        pitched('sine', engine === 'tom' ? 140 : 220, engine === 'tom' ? 90 : 160, 0.15, 0.8 * tone + 0.1, 0.35 * dk);
        if (morph) noiseHit('bandpass', 800, 1, 0.4 * nz, 0.2);
        break;
      case 'rim':
      case 'click':
      case 'keyclick':
      case 'switch':
      case 'mouse':
        noiseHit('bandpass', engine === 'rim' ? 1800 : engine === 'mouse' ? 3500 : 4200, 6, 0.9, 0.015 * dk);
        if (engine === 'rim') pitched('square', 500, 480, 0.01, 0.25, 0.03 * dk);
        if (engine === 'switch') noiseHit('bandpass', 2000, 8, 0.6, 0.01, time + 0.04);
        break;
      case 'stapler':
        noiseHit('bandpass', 2500, 4, 0.9, 0.02 * dk);
        noiseHit('bandpass', 900, 3, 0.7, 0.04 * dk, time + 0.06);
        break;
      case 'noise':
      case 'chip-noise':
      case 'crunch':
      case 'paper':
        noiseHit(engine === 'paper' ? 'highpass' : 'lowpass', engine === 'crunch' ? 900 : engine === 'paper' ? 3000 : 6000, 0.7, 0.55, 0.25 * dk);
        break;
      case 'explosion':
        noiseHit('lowpass', 1200, 0.7, 0.9, 1.0 * dk);
        pitched('sine', 80, 30, 0.5, 0.6, 0.6 * dk);
        break;
      case 'blip':
      case 'beep':
        pitched('square', engine === 'blip' ? 1500 : 1000, engine === 'blip' ? 1500 : 1000, 0.01, 0.25, 0.08 * dk);
        break;
      case 'zap':
      case 'laser':
        pitched(engine === 'laser' ? 'square' : 'sine', 3200, 120, 0.15 * dk, 0.45, 0.18 * dk);
        break;
      case 'coin': {
        const g = this.envGain(time, 0.3, 0.35 * dk, dest);
        const o = this.osc('square', 988 * p, time, 0.4 * dk, g, detune);
        o.frequency.setValueAtTime(1319 * p, time + 0.07);
        break;
      }
      case 'jump':
        pitched('square', 220, 880, 0.18, 0.3, 0.22 * dk);
        break;
      case 'cowbell':
      case 'bell':
      case 'metal':
      case 'fm-hit': {
        const g = this.envGain(time, 0.4, (engine === 'bell' ? 0.9 : 0.3) * dk, dest);
        const base = engine === 'cowbell' ? 560 : engine === 'bell' ? 880 : 420;
        const car = this.osc(engine === 'cowbell' ? 'square' : 'sine', base * p, time, 1.5 * dk, g, detune);
        const mod = ctx.createOscillator();
        const mg = ctx.createGain();
        mod.frequency.value = base * p * (engine === 'cowbell' ? 1.48 : engine === 'metal' ? 1.41 : 3.5);
        mg.gain.value = base * p * (engine === 'cowbell' ? 0.3 : 2.4);
        mod.connect(mg);
        mg.connect(car.frequency);
        mod.start(time);
        mod.stop(time + 1.5 * dk);
        break;
      }
      case 'floppy': {
        noiseHit('bandpass', 1500, 5, 0.6, 0.02);
        const g = this.envGain(time + 0.02, 0.25, 0.25 * dk, dest);
        this.osc('sawtooth', 110 * p, time + 0.02, 0.3 * dk, g, detune);
        break;
      }
      case 'printer':
        for (let i = 0; i < 6; i++) noiseHit('bandpass', 2200, 4, 0.5, 0.012, time + i * 0.035 * dk);
        break;
      case 'fax':
      case 'modem': {
        const g = this.envGain(time, 0.25, 0.3 * dk, dest);
        const o = this.osc('square', (engine === 'fax' ? 1100 : 1650) * p, time, 0.35 * dk, g, detune);
        for (let i = 1; i < 6; i++) o.frequency.setValueAtTime((engine === 'fax' ? [1100, 2100] : [1650, 1850, 2400])[i % (engine === 'fax' ? 2 : 3)] * p, time + i * 0.05 * dk);
        break;
      }
      case 'motor': {
        const g = this.envGain(time, 0.35, 0.4 * dk, dest, 0.05);
        const o = this.osc('sawtooth', 70 * p, time, 0.5 * dk, g, detune);
        o.frequency.linearRampToValueAtTime(140 * p, time + 0.4 * dk);
        break;
      }
      case 'glitch':
        for (let i = 0; i < 4; i++) pitched('square', 200 + Math.random() * 3000, 200 + Math.random() * 3000, 0.01, 0.25, 0.02, time + i * 0.025);
        break;
      case 'bug':
        pitched('sawtooth', 2000, 4000, 0.05, 0.2, 0.08 * dk);
        pitched('sawtooth', 3000, 1800, 0.05, 0.2, 0.08 * dk, time + 0.07);
        break;
      case 'spark':
        for (let i = 0; i < 5; i++) noiseHit('highpass', 4000, 3, 0.4, 0.008, time + Math.random() * 0.12 * dk);
        break;
      default:
        noiseHit('bandpass', 1000, 2, 0.5, 0.1 * dk);
    }
  }

  /** Síntesis melódica. a = filtro/timbre, b = modulación/decay. */
  private melodic(trackIdx: number, engine: string, freq: number, a: number, b: number, time: number, dur: number, dest: AudioNode, detune: number, glide: boolean) {
    const ctx = this.ctx as AudioContext;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const cutoff = 120 * Math.pow(120, a / 100);
    filter.frequency.setValueAtTime(cutoff, time);
    filter.Q.value = 0.7 + (b / 100) * (engine === 'acid' ? 18 : 4);
    const amp = ctx.createGain();
    const percussive = ['pluck', 'pluck-bass', 'marimba', 'stab', 'fm-bell', 'zap-bass', 'chip-arp', 'arp'].includes(engine);
    const attack = ['strings', 'flute', 'chip-drone', 'brass'].includes(engine) ? 0.06 : 0.004;
    const level = 0.32;
    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(level, time + attack);
    const end = percussive ? time + 0.08 + (b / 100) * 0.9 : time + dur;
    if (percussive) amp.gain.exponentialRampToValueAtTime(0.0001, end);
    else {
      amp.gain.setValueAtTime(level, Math.max(time + attack, end - 0.03));
      amp.gain.linearRampToValueAtTime(0.0001, end);
    }
    filter.connect(amp);
    amp.connect(dest);

    // Envolvente de filtro para bajos y ácidos.
    if (['acid', 'pluck', 'pluck-bass', 'saw-bass', 'growl', 'zap-bass', 'stab'].includes(engine)) {
      filter.frequency.setValueAtTime(Math.min(16000, cutoff * (2 + (b / 100) * 10)), time);
      filter.frequency.exponentialRampToValueAtTime(cutoff, time + 0.05 + (b / 100) * 0.3);
    }

    const stopAt = end + 0.05;
    const prev = this.lastFreq.get(trackIdx);
    this.lastFreq.set(trackIdx, freq);
    const startFreq = glide && prev ? prev : freq;
    if (glide) {
      const old = this.monoVoices.get(trackIdx);
      old?.stop(time);
    }
    const mk = (type: OscillatorType | 'pulse', f: number, det = 0, gain = 1) => {
      const o = ctx.createOscillator();
      if (type === 'pulse') {
        const real = new Float32Array(32);
        const imag = new Float32Array(32);
        for (let n = 1; n < 32; n++) imag[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * 0.25);
        o.setPeriodicWave(ctx.createPeriodicWave(real, imag));
      } else o.type = type;
      o.frequency.setValueAtTime(startFreq * (f / freq), time);
      if (glide && startFreq !== freq) o.frequency.exponentialRampToValueAtTime(f, time + 0.09);
      o.detune.value = det + detune;
      this.connectScratch(o.detune);
      const g = ctx.createGain();
      g.gain.value = gain;
      o.connect(g);
      g.connect(filter);
      o.start(time);
      o.stop(stopAt);
      return o;
    };
    const lfo = (target: AudioParam, rate: number, depth: number) => {
      const l = ctx.createOscillator();
      const lg = ctx.createGain();
      l.frequency.value = rate;
      lg.gain.value = depth;
      l.connect(lg);
      lg.connect(target);
      l.start(time);
      l.stop(stopAt);
    };
    const fm = (carrierType: OscillatorType, ratio: number, index: number) => {
      const car = mk(carrierType, freq);
      const mod = ctx.createOscillator();
      const mg = ctx.createGain();
      mod.frequency.value = freq * ratio;
      mg.gain.setValueAtTime(freq * index, time);
      mg.gain.exponentialRampToValueAtTime(Math.max(1, freq * index * 0.1), time + 0.4);
      mod.connect(mg);
      mg.connect(car.frequency);
      mod.start(time);
      mod.stop(stopAt);
      return car;
    };
    const bmod = b / 100;
    let main: OscillatorNode;
    switch (engine) {
      case 'sub':
      case 'deep':
        main = mk('sine', freq);
        if (engine === 'deep') mk('triangle', freq / 2, 0, 0.6);
        break;
      case 'sub-oct':
        main = mk('sine', freq);
        mk('sine', freq * 2, 0, 0.4 * bmod + 0.1);
        break;
      case 'saw-bass':
      case 'lead-saw':
      case 'acid':
      case 'growl':
        main = mk('sawtooth', freq);
        if (engine === 'growl') lfo(filter.frequency, 2 + bmod * 8, cutoff * 0.8);
        break;
      case 'square-bass':
      case 'lead-square':
        main = mk('square', freq);
        break;
      case 'chip-bass':
      case 'chip-lead':
      case 'chip-pulse':
      case 'pwm-bass':
      case 'pwm':
        main = mk(engine === 'chip-pulse' || engine.startsWith('pwm') ? 'pulse' : 'square', freq);
        if (engine.startsWith('pwm')) mk('pulse', freq, 8 + bmod * 20, 0.6);
        break;
      case 'chip-tri':
        main = mk('triangle', freq);
        break;
      case 'chip-vib':
        main = mk('square', freq);
        lfo(main.detune, 6, 15 + bmod * 60);
        break;
      case 'chip-drone':
        main = mk('square', freq);
        mk('square', freq * 1.5, 0, 0.5);
        break;
      case 'chip-arp':
      case 'arp': {
        main = mk(engine === 'arp' ? 'sawtooth' : 'square', freq);
        const steps = [1, 1.26, 1.5, 2];
        for (let i = 1; i < 12; i++) main.frequency.setValueAtTime(freq * steps[i % 4], time + i * 0.035);
        break;
      }
      case 'powerup':
        main = mk('square', freq);
        main.frequency.exponentialRampToValueAtTime(freq * 4, time + dur);
        break;
      case 'unison-bass':
      case 'reese':
      case 'supersaw':
        main = mk('sawtooth', freq, -8 - bmod * 20);
        mk('sawtooth', freq, 8 + bmod * 20);
        if (engine === 'supersaw') {
          mk('sawtooth', freq, -25, 0.7);
          mk('sawtooth', freq, 25, 0.7);
        }
        break;
      case 'pluck-bass':
      case 'pluck':
      case 'marimba':
        main = mk(engine === 'marimba' ? 'sine' : engine === 'pluck' ? 'triangle' : 'sawtooth', freq);
        if (engine === 'marimba') mk('sine', freq * 4, 0, 0.2);
        break;
      case 'fm-bass':
        main = fm('sine', 1, 1 + bmod * 4);
        break;
      case 'fm-bell':
        main = fm('sine', 3.5, 2 + bmod * 4);
        break;
      case 'zap-bass':
        main = mk('sine', freq);
        main.frequency.setValueAtTime(freq * 6, time);
        main.frequency.exponentialRampToValueAtTime(freq, time + 0.06);
        break;
      case 'wobble':
        main = mk('sawtooth', freq);
        lfo(filter.frequency, 1 + bmod * 7, cutoff * 0.9);
        break;
      case 'organ':
        main = mk('sine', freq);
        mk('sine', freq * 2, 0, 0.5);
        mk('sine', freq * 3, 0, 0.3 * bmod + 0.05);
        break;
      case 'strings':
      case 'brass':
        main = mk('sawtooth', freq, -6);
        mk('sawtooth', freq, 6);
        lfo(main.detune, 5, 6 * bmod);
        break;
      case 'flute':
        main = mk('sine', freq);
        lfo(main.detune, 5, 10 * bmod);
        break;
      case 'stab':
        main = mk('sawtooth', freq);
        mk('sawtooth', freq * 1.189, 0, 0.7);
        mk('sawtooth', freq * 1.498, 0, 0.7);
        break;
      case 'sync':
        main = mk('sawtooth', freq);
        mk('sawtooth', freq * (1.5 + bmod * 2), 0, 0.5);
        break;
      case 'ring': {
        main = mk('sine', freq);
        const ring = ctx.createOscillator();
        const rg = ctx.createGain();
        ring.frequency.value = freq * (1.3 + bmod * 3);
        rg.gain.value = 0;
        ring.connect(rg.gain);
        filter.disconnect();
        filter.connect(rg);
        rg.connect(amp);
        ring.start(time);
        ring.stop(stopAt);
        break;
      }
      case 'fifth-voice':
        main = mk('sawtooth', freq);
        mk('sawtooth', freq * 1.5, 0, 0.7);
        break;
      case 'noise-lead': {
        const n = this.noiseSrc(time, stopAt - time);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = freq * 2;
        bp.Q.value = 25;
        n.connect(bp);
        bp.connect(filter);
        main = mk('sine', freq, 0, 0.15);
        break;
      }
      case 'formant':
      case 'robot-voice':
      case 'vocoder': {
        main = mk(engine === 'robot-voice' ? 'square' : 'sawtooth', freq);
        filter.disconnect();
        const vowel = [VOWELS.a, VOWELS.o, VOWELS.e, VOWELS.i, VOWELS.u][Math.floor(bmod * 4.99)];
        vowel.forEach((f, i) => {
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = f * (0.7 + (a / 100) * 0.6);
          bp.Q.value = engine === 'vocoder' ? 18 : 8;
          const g = ctx.createGain();
          g.gain.value = [1.4, 0.9, 0.5][i];
          filter.connect(bp);
          bp.connect(g);
          g.connect(amp);
        });
        filter.frequency.value = 12000;
        break;
      }
      default:
        main = mk('sawtooth', freq);
    }
    this.monoVoices.set(trackIdx, {
      freq: main.frequency,
      stop: (t: number) => {
        try {
          amp.gain.cancelScheduledValues(t);
          amp.gain.setTargetAtTime(0, t, 0.01);
        } catch {
          // ignorado
        }
      },
    });
  }

  // -------------------------------------------------------------------------
  // Secuenciador
  // -------------------------------------------------------------------------

  public start(state: PoState, cb: PoEngineCallbacks) {
    const ctx = this.ensure();
    this.stop();
    this.state = state;
    this.cb = cb;
    this.sync(state);
    this.step = 0;
    this.bar = 0;
    this.loopAnchor = null;
    this.nextTime = ctx.currentTime + 0.05;
    this.timer = window.setInterval(() => this.tick(), 25);
  }

  public stop() {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    this.uiTimers.forEach((id) => window.clearTimeout(id));
    this.uiTimers = [];
    this.monoVoices.forEach((v) => v.stop(this.ctx?.currentTime ?? 0));
    this.monoVoices.clear();
  }

  public dispose() {
    this.stop();
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
  }

  private ui(fn: () => void, at: number) {
    const ctx = this.ctx as AudioContext;
    const id = window.setTimeout(fn, Math.max(0, (at - ctx.currentTime) * 1000));
    this.uiTimers.push(id);
    if (this.uiTimers.length > 200) this.uiTimers.splice(0, 100);
  }

  private tick() {
    const ctx = this.ctx;
    const state = this.state;
    if (!ctx || !state) return;
    // A throttled background tab leaves the clock behind: pick up from now instead of firing every missed step at once.
    if (this.nextTime < ctx.currentTime - 0.05) this.nextTime = ctx.currentTime + 0.02;
    while (this.nextTime < ctx.currentTime + 0.12) {
      const stepDur = 60 / state.bpm / 4;
      this.scheduleStep(state, this.nextTime, stepDur);
      this.nextTime += stepDur;
      this.step = (this.step + 1) % 16;
      if (this.step === 0) {
        this.bar += 1;
        const at = this.nextTime;
        this.ui(() => this.cb?.onPatternEnd(), at - 0.01);
      }
    }
  }

  private scheduleStep(state: PoState, time: number, stepDur: number) {
    const model = poModel(state);
    const pattern = state.patterns[state.current];
    let pos = this.step;
    const fx = this.liveFx(state, pos);
    this.applyScratch(fx);

    // Punch-in FX que alteran el orden de los pasos.
    const loopLen = fx === 0 ? 4 : fx === 1 ? 3 : fx === 2 ? 2 : fx === 3 ? 1 : fx === 13 ? 4 : 0;
    if (loopLen) {
      if (this.loopAnchor === null) {
        this.loopAnchor = fx === 13 ? 0 : pos;
        this.loopCount = 0;
      }
      pos = (this.loopAnchor + (this.loopCount % loopLen)) % 16;
      this.loopCount += 1;
    } else {
      this.loopAnchor = null;
    }
    if (fx === 14) pos = 15 - pos;

    let at = time;
    if (this.step % 2 === 1) at += (state.swing / 100) * stepDur * 0.33;
    if (fx === 12 && this.step % 2 === 1) at += stepDur / 3;
    const visual = this.step;
    this.ui(() => this.cb?.onStep(visual), at);

    const repeats = fx === 8 ? 4 : fx === 9 ? 3 : 1;
    pattern.tracks.forEach((track, ti) => {
      if (state.solo !== null && ti !== state.solo) return;
      const st = track.steps[pos];
      if (!st.notes.length) return;
      const def = model.sounds[ti];
      let styleShift = 0;
      let extraRepeats = 1;
      let gain = 1;
      if (model.fxButton === 'style' && def.kind === 'melodic') {
        const s = state.style;
        const n = this.step;
        if (s === 1 && n % 2) styleShift = 7;
        if (s === 2) extraRepeats = 2;
        if (s === 3) styleShift = [0, 2, 4][n % 3];
        if (s === 4) styleShift = [4, 2, 0][n % 3];
        if (s === 6) styleShift = Math.random() < 0.3 ? 7 : 0;
        if (s === 9) extraRepeats = 3;
        if (s === 10 && n % 2) styleShift = -7;
        if (s === 13 && n % 2) return;
        if (s === 14 && n % 3 === 2) return;
        if (s === 15) styleShift = Math.floor(Math.random() * 5) - 2;
      }
      const total = repeats * extraRepeats;
      for (let r = 0; r < total; r++) {
        const t = at + (r * stepDur) / total;
        for (const key of st.notes) {
          this.trigger(state, ti, track, key, st, t, stepDur / total, {
            fx,
            accent: Boolean(st.accent),
            bar: this.bar,
            styleShift,
            short: total > 1 || (model.fxButton === 'style' && state.style === 8),
            gain,
          });
          if (model.fxButton === 'style' && def.kind === 'melodic' && (state.style === 5 || state.style === 11)) {
            this.trigger(state, ti, track, key + 4, st, t, stepDur, { fx, accent: false, bar: this.bar, styleShift, gain: 0.6 });
            if (state.style === 11) this.trigger(state, ti, track, key + 2, st, t, stepDur, { fx, accent: false, bar: this.bar, styleShift, gain: 0.6 });
          }
        }
        gain = 1;
      }
      if (model.fxButton === 'style' && def.kind === 'melodic' && state.style === 12) {
        for (const key of st.notes) this.trigger(state, ti, track, key, st, at + stepDur * 0.5, stepDur, { fx, accent: false, bar: this.bar, styleShift, gain: 0.4, short: true });
      }
      this.ui(() => this.cb?.onTrig(ti), at);
    });
  }
}
