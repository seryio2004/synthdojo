import {
  DT_CONDITIONS,
  DT_LEN_VALUES,
  DT_LFO_DESTS,
  DT_LFO_DEST_PARAM,
  DT_LFO_MULTS,
  DT_PARAMS,
  DT_SAMPLES,
  DT_SCALE_SPEEDS,
  DT_SEND_FX_PARAMS,
  DT_TRACKS,
  evaluateCondition,
  nextSongPattern,
  resolveStepParams,
  trackLength,
  type DigitaktState,
  type DtAudition,
  type DtPattern,
  type DtTrack,
} from '../core/digitaktState';

// ---------------------------------------------------------------------------
// Samples de fábrica sintetizados (no hay archivos de audio: se generan al vuelo)
// ---------------------------------------------------------------------------

type Gen = (sr: number) => Float32Array;

function buf(sr: number, seconds: number): Float32Array {
  return new Float32Array(new ArrayBuffer(Math.max(1, Math.floor(sr * seconds)) * 4));
}

function rng(seed: number) {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return ((x >>> 0) / 4294967295) * 2 - 1;
  };
}

function normalize(data: Float32Array, peak = 0.92): Float32Array {
  let max = 0;
  for (let i = 0; i < data.length; i++) max = Math.max(max, Math.abs(data[i]));
  if (max > 0) for (let i = 0; i < data.length; i++) data[i] = (data[i] / max) * peak;
  return data;
}

function kick(sr: number, f0: number, f1: number, decay: number, drive: number): Float32Array {
  const out = buf(sr, decay * 2.2);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    const f = f1 + (f0 - f1) * Math.exp(-t * 28);
    phase += (2 * Math.PI * f) / sr;
    const amp = Math.exp(-t / decay);
    const click = t < 0.004 ? (1 - t / 0.004) * 0.6 : 0;
    out[i] = Math.tanh((Math.sin(phase) * amp + click) * drive);
  }
  return normalize(out);
}

function noiseBurst(sr: number, seconds: number, decay: number, hp: number, seed: number): Float32Array {
  const out = buf(sr, seconds);
  const r = rng(seed);
  let prev = 0;
  let lp = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    const n = r();
    const high = n - prev * hp;
    prev = n;
    lp += (high - lp) * 0.6;
    out[i] = lp * Math.exp(-t / decay);
  }
  return out;
}

function snare(sr: number, toneMix: number, noiseDecay: number, seed: number): Float32Array {
  const out = buf(sr, noiseDecay * 3);
  const nz = noiseBurst(sr, noiseDecay * 3, noiseDecay, 0.85, seed);
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    const tone = (Math.sin(2 * Math.PI * 185 * t) + 0.6 * Math.sin(2 * Math.PI * 330 * t)) * Math.exp(-t / 0.08);
    out[i] = tone * toneMix + nz[i] * (1 - toneMix * 0.5);
  }
  return normalize(out);
}

function clap(sr: number): Float32Array {
  const out = buf(sr, 0.6);
  const r = rng(77);
  let bp = 0;
  let bpPrev = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    let env = 0;
    for (const off of [0, 0.011, 0.023]) if (t >= off) env = Math.max(env, Math.exp(-(t - off) / 0.007));
    if (t >= 0.03) env = Math.max(env, 0.55 * Math.exp(-(t - 0.03) / 0.16));
    const n = r();
    const d = n - bpPrev;
    bpPrev = n;
    bp += (d - bp) * 0.35;
    out[i] = bp * env;
  }
  return normalize(out);
}

function metallic(sr: number, seconds: number, decay: number, base: number, seed: number, noiseAmt = 0.4): Float32Array {
  const out = buf(sr, seconds);
  const ratios = [2, 3, 4.16, 5.43, 6.79, 8.21];
  const r = rng(seed);
  let prev = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    let s = 0;
    for (const k of ratios) s += Math.sign(Math.sin(2 * Math.PI * base * k * t));
    const n = r();
    const hp = n - prev;
    prev = n;
    const raw = s / ratios.length + hp * noiseAmt;
    out[i] = raw * Math.exp(-t / decay);
  }
  // Paso alto sencillo para quitar cuerpo
  let last = 0;
  let lastOut = 0;
  for (let i = 0; i < out.length; i++) {
    const x = out[i];
    lastOut = 0.92 * (lastOut + x - last);
    last = x;
    out[i] = lastOut;
  }
  return normalize(out, 0.8);
}

function tom(sr: number, f0: number, decay: number): Float32Array {
  const out = buf(sr, decay * 2.5);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    const f = f0 * (0.72 + 0.28 * Math.exp(-t * 14));
    phase += (2 * Math.PI * f) / sr;
    out[i] = Math.sin(phase) * Math.exp(-t / decay);
  }
  return normalize(out);
}

function cowbell(sr: number): Float32Array {
  const out = buf(sr, 0.7);
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    const s = Math.sign(Math.sin(2 * Math.PI * 540 * t)) + Math.sign(Math.sin(2 * Math.PI * 800 * t));
    out[i] = s * 0.5 * (0.7 * Math.exp(-t / 0.05) + 0.3 * Math.exp(-t / 0.25));
  }
  let lp = 0;
  for (let i = 0; i < out.length; i++) {
    lp += (out[i] - lp) * 0.3;
    out[i] = lp;
  }
  return normalize(out, 0.8);
}

function shaker(sr: number): Float32Array {
  const out = noiseBurst(sr, 0.2, 0.05, 1, 31);
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    out[i] *= Math.min(1, t / 0.012);
  }
  return normalize(out, 0.7);
}

const C2 = 65.406;

function bassSub(sr: number): Float32Array {
  const out = buf(sr, 1.6);
  let p = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    p += C2 / sr;
    const saw = 2 * (p % 1) - 1;
    out[i] = (Math.sin(2 * Math.PI * p) * 0.8 + saw * 0.35) * Math.exp(-t / 1.2) * Math.min(1, t / 0.003);
  }
  let lp = 0;
  for (let i = 0; i < out.length; i++) {
    lp += (out[i] - lp) * 0.18;
    out[i] = lp;
  }
  return normalize(out);
}

function chordStab(sr: number): Float32Array {
  const out = buf(sr, 1.4);
  const freqs = [261.63, 311.13, 392.0, 466.16];
  const phases = freqs.map(() => 0);
  let lp = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    let s = 0;
    freqs.forEach((f, k) => {
      phases[k] += (f * (1 + (k - 1.5) * 0.002)) / sr;
      s += 2 * (phases[k] % 1) - 1;
    });
    const cutoff = 0.05 + 0.35 * Math.exp(-t / 0.18);
    lp += (s / 4 - lp) * cutoff;
    out[i] = lp * Math.exp(-t / 0.55) * Math.min(1, t / 0.004);
  }
  return normalize(out);
}

function resonate(input: Float32Array, sr: number, freq: number, bw: number): Float32Array {
  const out = new Float32Array(input.length);
  const r = Math.exp((-Math.PI * bw) / sr);
  const c = 2 * r * Math.cos((2 * Math.PI * freq) / sr);
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const y = input[i] + c * y1 - r * r * y2;
    y2 = y1;
    y1 = y;
    out[i] = y;
  }
  return out;
}

function voxAh(sr: number): Float32Array {
  const n = Math.floor(sr * 1.1);
  const src = new Float32Array(n);
  const f0 = 130.81;
  let p = 0;
  for (let i = 0; i < n; i++) {
    const vib = 1 + 0.006 * Math.sin(2 * Math.PI * 5.2 * (i / sr));
    p += (f0 * vib) / sr;
    src[i] = p % 1 < 0.08 ? 1 : 0;
  }
  const f1 = resonate(src, sr, 700, 90);
  const f2 = resonate(src, sr, 1220, 110);
  const f3 = resonate(src, sr, 2600, 160);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const env = Math.min(1, t / 0.06) * (t > 0.85 ? Math.max(0, 1 - (t - 0.85) / 0.25) : 1);
    out[i] = (f1[i] + f2[i] * 0.6 + f3[i] * 0.25) * env;
  }
  return normalize(out, 0.85);
}

function breakLoop(sr: number): Float32Array {
  const stepSec = 60 / 120 / 4;
  const out = buf(sr, stepSec * 16);
  const k = kick(sr, 170, 52, 0.22, 1.8);
  const sn = snare(sr, 0.55, 0.13, 11);
  const gh = snare(sr, 0.3, 0.07, 19);
  const hh = metallic(sr, 0.12, 0.035, 330, 5, 0.6);
  const add = (src: Float32Array, step: number, gain: number) => {
    const off = Math.floor(step * stepSec * sr);
    for (let i = 0; i < src.length && off + i < out.length; i++) out[off + i] += src[i] * gain;
  };
  [0, 7, 10].forEach((st) => add(k, st, 1));
  [4, 12].forEach((st) => add(sn, st, 0.9));
  [6, 9, 15].forEach((st) => add(gh, st, 0.35));
  for (let st = 0; st < 16; st += 1) add(hh, st, st % 2 === 0 ? 0.32 : 0.18);
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * 1.3);
  return normalize(out);
}

function zap(sr: number): Float32Array {
  const out = buf(sr, 0.25);
  let p = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    const f = 60 + 3200 * Math.exp(-t * 32);
    p += f / sr;
    out[i] = Math.sin(2 * Math.PI * p) * Math.exp(-t / 0.09);
  }
  return normalize(out);
}

function metalFm(sr: number): Float32Array {
  const out = buf(sr, 0.9);
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    const mod = Math.sin(2 * Math.PI * 420 * 1.41 * t) * 3.2 * Math.exp(-t / 0.2);
    out[i] = Math.sin(2 * Math.PI * 420 * t + mod) * Math.exp(-t / 0.28);
  }
  return normalize(out, 0.85);
}

function noiseSweep(sr: number): Float32Array {
  const out = buf(sr, 1.8);
  const r = rng(99);
  let low = 0;
  let band = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    const f = 200 * Math.pow(40, t / 1.8);
    const fc = 2 * Math.sin((Math.PI * Math.min(f, sr / 6)) / sr);
    const q = 0.25;
    const x = r();
    low += fc * band;
    const high = x - low - q * band;
    band += fc * high;
    out[i] = band * Math.min(1, t / 1.2) * (t > 1.6 ? Math.max(0, 1 - (t - 1.6) / 0.2) : 1);
  }
  return normalize(out, 0.8);
}

const SAMPLE_GENERATORS: Gen[] = [
  (sr) => kick(sr, 150, 44, 0.42, 1.2),
  (sr) => kick(sr, 190, 56, 0.24, 2.4),
  (sr) => snare(sr, 0.7, 0.12, 3),
  (sr) => snare(sr, 0.25, 0.24, 9),
  (sr) => clap(sr),
  (sr) => {
    const out = buf(sr, 0.12);
    for (let i = 0; i < out.length; i++) {
      const t = i / sr;
      out[i] = (Math.sin(2 * Math.PI * 1700 * t) * 0.6 + Math.sin(2 * Math.PI * 480 * t)) * Math.exp(-t / 0.018);
    }
    return normalize(out, 0.85);
  },
  (sr) => metallic(sr, 0.18, 0.045, 320, 1, 0.7),
  (sr) => metallic(sr, 0.9, 0.32, 320, 2, 0.7),
  (sr) => metallic(sr, 2.2, 0.9, 410, 3, 0.25),
  (sr) => tom(sr, 105, 0.4),
  (sr) => tom(sr, 190, 0.28),
  (sr) => cowbell(sr),
  (sr) => shaker(sr),
  (sr) => bassSub(sr),
  (sr) => chordStab(sr),
  (sr) => voxAh(sr),
  (sr) => breakLoop(sr),
  (sr) => zap(sr),
  (sr) => metalFm(sr),
  (sr) => noiseSweep(sr),
];

// ---------------------------------------------------------------------------
// Mapeos de parámetros (0..127 → unidades físicas)
// ---------------------------------------------------------------------------

const freqFrom = (v: number) => 20 * Math.pow(1000, Math.max(0, Math.min(127, v)) / 127);
const timeFrom = (v: number, max: number) => 0.0015 + Math.pow(Math.max(0, v) / 127, 3) * max;
const qFrom = (r: number) => 0.7 + Math.pow(Math.max(0, r) / 127, 2) * 18;

function shaperCurve(br: number, ovr: number): Float32Array<ArrayBuffer> {
  const n = 1024;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  const drive = 1 + (ovr / 127) * 14;
  const bits = br > 0 ? Math.max(1.5, 16 - (br / 127) * 14.5) : 0;
  const levels = bits ? Math.pow(2, bits - 1) : 0;
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / (n - 1) - 1;
    let y = ovr > 0 ? Math.tanh(x * drive) / Math.tanh(drive) : x;
    if (levels) y = Math.round(y * levels) / levels;
    curve[i] = y;
  }
  return curve;
}

type LfoParams = { spd: number; mult: number; fade: number; dest: number; wave: number; sph: number; mode: number; dep: number };

function lfoRead(p: Record<string, number>, n: 1 | 2 | 3): LfoParams {
  return {
    spd: p[`lfo${n}.spd`],
    mult: p[`lfo${n}.mult`],
    fade: p[`lfo${n}.fade`],
    dest: p[`lfo${n}.dest`],
    wave: p[`lfo${n}.wave`],
    sph: p[`lfo${n}.sph`],
    mode: p[`lfo${n}.mode`],
    dep: p[`lfo${n}.dep`],
  };
}

function hashNoise(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

/** Valor de un LFO estilo Elektron en el instante `t`, entre −1 y 1 (EXP/RMP unipolares). */
function lfoWaveValue(lfo: LfoParams, barSec: number, t: number, freeStart: number, trigTime: number, holdValue: number | null): number {
  const cyclesPerBar = (Math.abs(lfo.spd) * DT_LFO_MULTS[lfo.mult]) / 128;
  const hz = cyclesPerBar / barSec;
  const dir = lfo.spd < 0 ? -1 : 1;
  const mode = lfo.mode; // FREE, TRIG, HOLD, ONE, HALF
  const elapsed = mode === 0 ? t - freeStart : t - trigTime;
  let phase = elapsed * hz;
  if (mode === 3) phase = Math.min(phase, 0.9999);
  if (mode === 4) phase = Math.min(phase, 0.4999);
  const ph = (((dir * phase + lfo.sph / 128) % 1) + 1) % 1;
  let v: number;
  switch (lfo.wave) {
    case 0:
      v = ph < 0.25 ? ph * 4 : ph < 0.75 ? 2 - ph * 4 : ph * 4 - 4;
      break;
    case 1:
      v = Math.sin(2 * Math.PI * ph);
      break;
    case 2:
      v = ph < 0.5 ? 1 : -1;
      break;
    case 3:
      v = 1 - ph * 2;
      break;
    case 4:
      v = Math.exp(-ph * 5);
      break;
    case 5:
      v = 1 - ph;
      break;
    default:
      v = hashNoise(Math.floor(dir * phase + lfo.sph / 128) + 1);
      break;
  }
  if (mode === 2 && holdValue !== null) v = holdValue;
  // FADE: negativo = fade in, positivo = fade out (en compases relativos al trig)
  if (lfo.fade !== 0) {
    const fadeSec = (Math.abs(lfo.fade) / 64) * barSec * 2;
    const k = Math.min(1, Math.max(0, (t - trigTime) / Math.max(0.001, fadeSec)));
    v *= lfo.fade < 0 ? k : 1 - k;
  }
  return v;
}

// ---------------------------------------------------------------------------
// Motor
// ---------------------------------------------------------------------------

type Voice = { stop: (t: number) => void; end: number };

type TrackRuntime = {
  lastTrigTime: number;
  holdValues: [number | null, number | null, number | null];
  pre: boolean;
  lastCond: boolean;
  voice: Voice | null;
};

export type DigitaktEngineCallbacks = {
  onStep: (patternStep: number) => void;
  onTrig: (track: number) => void;
  onPatternChange: (key: string) => void;
};

/**
 * Motor Web Audio del Digitakt II: reproduce samples por pista con la cadena
 * SRC → FLTR (+Base-Width) → AMP → FX (BR/SRR/OVR) → Pan, envíos a Chorus,
 * Delay y Reverb, compresor master y 3 LFO por pista, con reloj lookahead.
 */
export class DigitaktAudioEngine {
  private ctx: AudioContext | null = null;
  private samples: AudioBuffer[] = [];
  private reversed = new Map<number, AudioBuffer>();
  private decimated = new Map<string, AudioBuffer>();

  private dryBus: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private compWet: GainNode | null = null;
  private compDry: GainNode | null = null;
  private makeup: GainNode | null = null;
  private master: GainNode | null = null;

  private delayIn: GainNode | null = null;
  private delayL: DelayNode | null = null;
  private delayR: DelayNode | null = null;
  private delayFbL: GainNode | null = null;
  private delayFbR: GainNode | null = null;
  private delayCrossL: GainNode | null = null;
  private delayCrossR: GainNode | null = null;
  private delayHp: BiquadFilterNode | null = null;
  private delayLp: BiquadFilterNode | null = null;
  private delayOut: GainNode | null = null;
  private delayToRev: GainNode | null = null;
  private delayPanL: StereoPannerNode | null = null;
  private delayPanR: StereoPannerNode | null = null;

  private revIn: GainNode | null = null;
  private revPre: DelayNode | null = null;
  private convolver: ConvolverNode | null = null;
  private revShelf: BiquadFilterNode | null = null;
  private revHp: BiquadFilterNode | null = null;
  private revLp: BiquadFilterNode | null = null;
  private revOut: GainNode | null = null;
  private revDecayBucket = -1;

  private chrIn: GainNode | null = null;
  private chrHp: BiquadFilterNode | null = null;
  private chrDelays: DelayNode[] = [];
  private chrLfoGains: GainNode[] = [];
  private chrLfos: OscillatorNode[] = [];
  private chrPans: StereoPannerNode[] = [];
  private chrOut: GainNode | null = null;
  private chrToDel: GainNode | null = null;
  private chrToRev: GainNode | null = null;

  private stateRef: DigitaktState | null = null;
  private callbacks: DigitaktEngineCallbacks | null = null;
  private timerId: number | null = null;
  private nextStepTime = 0;
  private patternStep = 0;
  private firstLoop = true;
  private playKey = '';
  private freeStart = 0;
  private runtime: TrackRuntime[] = [];
  private uiTimers: number[] = [];

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      this.ctx = ctx;
      this.samples = SAMPLE_GENERATORS.map((gen) => {
        const data = gen(ctx.sampleRate);
        const b = ctx.createBuffer(1, data.length, ctx.sampleRate);
        b.getChannelData(0).set(data);
        return b;
      });
      this.buildGraph(ctx);
      this.resetRuntime();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  private resetRuntime() {
    this.runtime = Array.from({ length: DT_TRACKS }, () => ({
      lastTrigTime: 0,
      holdValues: [null, null, null],
      pre: true,
      lastCond: true,
      voice: null,
    }));
  }

  private buildGraph(ctx: AudioContext) {
    this.dryBus = ctx.createGain();
    this.compressor = ctx.createDynamicsCompressor();
    this.compWet = ctx.createGain();
    this.compDry = ctx.createGain();
    this.makeup = ctx.createGain();
    this.master = ctx.createGain();
    this.master.gain.value = 0.7;
    this.dryBus.connect(this.compressor);
    this.compressor.connect(this.makeup);
    this.makeup.connect(this.compWet);
    this.dryBus.connect(this.compDry);
    this.compWet.connect(this.master);
    this.compDry.connect(this.master);
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -1;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.001;
    limiter.release.value = 0.08;
    this.master.connect(limiter);
    limiter.connect(ctx.destination);

    // Delay estéreo con ping-pong (X) y filtros en la realimentación
    this.delayIn = ctx.createGain();
    this.delayHp = ctx.createBiquadFilter();
    this.delayHp.type = 'highpass';
    this.delayLp = ctx.createBiquadFilter();
    this.delayLp.type = 'lowpass';
    this.delayL = ctx.createDelay(6);
    this.delayR = ctx.createDelay(6);
    this.delayFbL = ctx.createGain();
    this.delayFbR = ctx.createGain();
    this.delayCrossL = ctx.createGain();
    this.delayCrossR = ctx.createGain();
    this.delayOut = ctx.createGain();
    this.delayToRev = ctx.createGain();
    this.delayPanL = ctx.createStereoPanner();
    this.delayPanR = ctx.createStereoPanner();
    this.delayIn.connect(this.delayHp);
    this.delayHp.connect(this.delayLp);
    this.delayLp.connect(this.delayL);
    this.delayL.connect(this.delayFbL);
    this.delayFbL.connect(this.delayL);
    this.delayL.connect(this.delayCrossL);
    this.delayCrossL.connect(this.delayR);
    this.delayR.connect(this.delayFbR);
    this.delayFbR.connect(this.delayR);
    this.delayR.connect(this.delayCrossR);
    this.delayCrossR.connect(this.delayL);
    this.delayL.connect(this.delayPanL);
    this.delayR.connect(this.delayPanR);
    this.delayPanL.connect(this.delayOut);
    this.delayPanR.connect(this.delayOut);
    this.delayOut.connect(this.dryBus);
    this.delayOut.connect(this.delayToRev);

    // Reverb por convolución con IR generada
    this.revIn = ctx.createGain();
    this.revPre = ctx.createDelay(1);
    this.convolver = ctx.createConvolver();
    this.revShelf = ctx.createBiquadFilter();
    this.revShelf.type = 'highshelf';
    this.revHp = ctx.createBiquadFilter();
    this.revHp.type = 'highpass';
    this.revLp = ctx.createBiquadFilter();
    this.revLp.type = 'lowpass';
    this.revOut = ctx.createGain();
    this.revIn.connect(this.revPre);
    this.revPre.connect(this.convolver);
    this.convolver.connect(this.revShelf);
    this.revShelf.connect(this.revHp);
    this.revHp.connect(this.revLp);
    this.revLp.connect(this.revOut);
    this.revOut.connect(this.dryBus);
    this.delayToRev.connect(this.revIn);

    // Chorus: dos líneas moduladas abiertas en estéreo
    this.chrIn = ctx.createGain();
    this.chrHp = ctx.createBiquadFilter();
    this.chrHp.type = 'highpass';
    this.chrOut = ctx.createGain();
    this.chrToDel = ctx.createGain();
    this.chrToRev = ctx.createGain();
    this.chrIn.connect(this.chrHp);
    [0.012, 0.019].forEach((base, i) => {
      const d = ctx.createDelay(0.1);
      d.delayTime.value = base;
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.4 + i * 0.13;
      const g = ctx.createGain();
      g.gain.value = 0.003;
      lfo.connect(g);
      g.connect(d.delayTime);
      lfo.start();
      const pan = ctx.createStereoPanner();
      pan.pan.value = i === 0 ? -1 : 1;
      this.chrHp?.connect(d);
      d.connect(pan);
      pan.connect(this.chrOut as GainNode);
      this.chrDelays.push(d);
      this.chrLfos.push(lfo);
      this.chrLfoGains.push(g);
      this.chrPans.push(pan);
    });
    this.chrOut.connect(this.dryBus);
    this.chrOut.connect(this.chrToDel);
    this.chrOut.connect(this.chrToRev);
    this.chrToDel.connect(this.delayIn);
    this.chrToRev.connect(this.revIn);
  }

  private buildImpulse(ctx: AudioContext, decaySec: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * Math.min(10, Math.max(0.2, decaySec)));
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      const r = rng(ch + 7);
      for (let i = 0; i < len; i++) d[i] = r() * Math.pow(1 - i / len, 2.4);
    }
    return ir;
  }

  private barSeconds(state: DigitaktState, pattern: DtPattern): number {
    return (60 / state.tempo) * 4 / DT_SCALE_SPEEDS[pattern.scale].mult;
  }

  /** Sincroniza master, Send FX y compresor con el estado. */
  public syncState(state: DigitaktState) {
    this.stateRef = state;
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const pattern = state.patterns[state.current];
    if (!pattern) return;
    const fx = pattern.fx;
    const v = (id: string) => fx[id] ?? DT_SEND_FX_PARAMS[id].def;
    const set = (param: AudioParam, value: number) => param.setTargetAtTime(value, now, 0.02);

    set(this.master.gain, Math.pow(state.mainVolume / 100, 1.6) * 0.9);

    // Delay
    const wholeNote = (60 / state.tempo) * 4;
    const delayTime = Math.min(5.9, Math.max(0.005, (v('dly.time') / 128) * wholeNote));
    set((this.delayL as DelayNode).delayTime, delayTime);
    set((this.delayR as DelayNode).delayTime, delayTime);
    const fb = Math.min(0.97, (v('dly.fb') / 127) * 1.05);
    const pingPong = v('dly.x') === 1;
    set((this.delayFbL as GainNode).gain, pingPong ? 0 : fb);
    set((this.delayFbR as GainNode).gain, pingPong ? 0 : fb);
    set((this.delayCrossL as GainNode).gain, pingPong ? fb : 0);
    set((this.delayCrossR as GainNode).gain, pingPong ? fb : 0);
    const width = v('dly.wid') / 127;
    set((this.delayPanL as StereoPannerNode).pan, -width);
    set((this.delayPanR as StereoPannerNode).pan, width);
    set((this.delayHp as BiquadFilterNode).frequency, freqFrom(v('dly.hpf')));
    set((this.delayLp as BiquadFilterNode).frequency, freqFrom(v('dly.lpf')));
    set((this.delayOut as GainNode).gain, (v('dly.vol') / 127) * 0.9);
    set((this.delayToRev as GainNode).gain, v('dly.rev') / 127);

    // Reverb
    const decaySec = 0.3 + Math.pow(v('rev.dec') / 127, 2) * 9.5;
    const bucket = Math.round(decaySec * 4);
    if (bucket !== this.revDecayBucket && this.convolver) {
      this.revDecayBucket = bucket;
      this.convolver.buffer = this.buildImpulse(ctx, decaySec);
    }
    set((this.revPre as DelayNode).delayTime, (v('rev.pre') / 127) * 0.25);
    set((this.revShelf as BiquadFilterNode).frequency, freqFrom(v('rev.freq')));
    set((this.revShelf as BiquadFilterNode).gain, -(1 - v('rev.gain') / 127) * 24);
    set((this.revHp as BiquadFilterNode).frequency, freqFrom(v('rev.hpf')));
    set((this.revLp as BiquadFilterNode).frequency, freqFrom(v('rev.lpf')));
    set((this.revOut as GainNode).gain, (v('rev.vol') / 127) * 0.8);

    // Chorus
    this.chrLfoGains.forEach((g) => set(g.gain, (v('chr.dep') / 127) * 0.006));
    this.chrLfos.forEach((o, i) => set(o.frequency, 0.05 + (v('chr.spd') / 127) * 6 * (1 + i * 0.3)));
    this.chrPans.forEach((p, i) => set(p.pan, (i === 0 ? -1 : 1) * (v('chr.wid') / 127)));
    set((this.chrHp as BiquadFilterNode).frequency, freqFrom(v('chr.hpf')));
    set((this.chrOut as GainNode).gain, (v('chr.vol') / 127) * 0.8);
    set((this.chrToDel as GainNode).gain, v('chr.del') / 127);
    set((this.chrToRev as GainNode).gain, v('chr.rev') / 127);

    // Compresor master
    const comp = this.compressor as DynamicsCompressorNode;
    set(comp.threshold, -(1 - v('cmp.thr') / 127) * 40);
    set(comp.attack, 0.0005 + Math.pow(v('cmp.atk') / 127, 2) * 0.1);
    set(comp.release, 0.01 + Math.pow(v('cmp.rel') / 127, 2) * 1.2);
    set(comp.ratio, [2, 4, 8, 20][v('cmp.rat')] ?? 4);
    set((this.makeup as GainNode).gain, Math.pow(10, ((v('cmp.mup') / 127) * 24) / 20));
    const mix = v('cmp.mix') / 127;
    set((this.compWet as GainNode).gain, mix);
    set((this.compDry as GainNode).gain, 1 - mix);
  }

  private bufferFor(sample: number, reverse: boolean, srr: number): AudioBuffer {
    const ctx = this.ctx as AudioContext;
    const base = this.samples[sample] ?? this.samples[0];
    let source = base;
    if (reverse) {
      let r = this.reversed.get(sample);
      if (!r) {
        r = ctx.createBuffer(1, base.length, base.sampleRate);
        const src = base.getChannelData(0);
        const dst = r.getChannelData(0);
        for (let i = 0; i < src.length; i++) dst[i] = src[src.length - 1 - i];
        this.reversed.set(sample, r);
      }
      source = r;
    }
    if (srr <= 0) return source;
    // SRR: reducción de frecuencia de muestreo por retención (sample & hold) real.
    const factor = 1 + Math.floor((srr / 127) * 40);
    const key = `${sample}:${reverse ? 1 : 0}:${factor}`;
    let d = this.decimated.get(key);
    if (!d) {
      d = ctx.createBuffer(1, source.length, source.sampleRate);
      const src = source.getChannelData(0);
      const dst = d.getChannelData(0);
      for (let i = 0; i < src.length; i++) dst[i] = src[i - (i % factor)];
      this.decimated.set(key, d);
    }
    return d;
  }

  /** Calcula los desplazamientos de los 3 LFO (con LFO→LFO) en el instante t. */
  private lfoOffsets(trackIdx: number, params: Record<string, number>, barSec: number, t: number): Record<string, number> {
    const rt = this.runtime[trackIdx];
    const offsets: Record<string, number> = {};
    const local = { ...params };
    for (const n of [1, 2, 3] as const) {
      const lfo = lfoRead(local, n);
      if (lfo.dest === 0 || lfo.dep === 0) continue;
      const v = lfoWaveValue(lfo, barSec, t, this.freeStart, rt.lastTrigTime, rt.holdValues[n - 1]);
      const dest = DT_LFO_DESTS[lfo.dest];
      const paramId = DT_LFO_DEST_PARAM[dest];
      if (!paramId) continue;
      const def = DT_PARAMS[paramId];
      const amount = v * (lfo.dep / 64) * (def.max - def.min) * 0.5;
      offsets[paramId] = (offsets[paramId] ?? 0) + amount;
      if (paramId.startsWith('lfo')) local[paramId] = Math.max(def.min, Math.min(def.max, local[paramId] + amount));
    }
    return offsets;
  }

  private captureHold(trackIdx: number, params: Record<string, number>, barSec: number, t: number) {
    const rt = this.runtime[trackIdx];
    for (const n of [1, 2, 3] as const) {
      const lfo = lfoRead(params, n);
      if (lfo.mode === 2) rt.holdValues[n - 1] = lfoWaveValue({ ...lfo, mode: 0 }, barSec, t, this.freeStart, t, null);
    }
  }

  private playVoice(trackIdx: number, track: DtTrack, rawParams: Record<string, number>, time: number, stepSec: number, override: DtAudition | null) {
    const ctx = this.ctx as AudioContext;
    const state = this.stateRef;
    if (!state || !this.dryBus || !this.delayIn || !this.revIn || !this.chrIn) return;
    const pattern = state.patterns[state.current];
    const barSec = pattern ? this.barSeconds(state, pattern) : 2;
    const rt = this.runtime[trackIdx];

    const params = { ...rawParams };
    if (override?.sample !== undefined) params['src.samp'] = override.sample;
    if (override?.slice !== undefined) params['src.slic'] = override.slice;
    if (override?.velocity !== undefined) params['trig.vel'] = override.velocity;
    if (override?.note !== undefined) params['trig.note'] = override.note;

    // LFO.T: el trig reinicia los LFO en modo TRIG/HOLD/ONE/HALF
    if (params['trig.lfot'] !== 0) {
      rt.lastTrigTime = time;
      this.captureHold(trackIdx, params, barSec, time);
    }
    const lfoAt = (t: number) => this.lfoOffsets(trackIdx, params, barSec, t);
    const startOffsets = lfoAt(time);
    const p = (id: string) => {
      const def = DT_PARAMS[id];
      const v = (params[id] ?? def.def) + (startOffsets[id] ?? 0);
      return Math.max(def.min, Math.min(def.max, v));
    };

    // Monofonía por pista: el trig nuevo corta la voz anterior
    if (rt.voice && rt.voice.end > time) rt.voice.stop(time);

    const play = Math.round(p('src.play'));
    const reverse = play === 1 || play === 3;
    const loop = play >= 2;
    const sampleIdx = Math.round(p('src.samp'));
    const buffer = this.bufferFor(sampleIdx, reverse, p('fx.srr'));
    const dur = buffer.duration;

    // Región: GRID trocea en 16 slices; STRT/LEN/LOOP son relativos a la región
    let regionStart = 0;
    let regionLen = dur;
    if (track.machine === 'GRID') {
      const slice = Math.round(p('src.slic'));
      regionLen = dur / 16;
      regionStart = (reverse ? 15 - slice : slice) * regionLen;
    }
    const startSec = regionStart + (p('src.strt') / 128) * regionLen;
    const playLen = Math.max(0.005, (p('src.len') / 127) * (regionStart + regionLen - startSec));

    const lenIdx = Math.round(p('trig.len'));
    const lenVal = DT_LEN_VALUES[lenIdx];
    const noteLen = lenVal === 'INF' ? 16 : lenVal * stepSec;

    const tune = p('src.tune') + p('trig.note');
    const rate = Math.pow(2, tune / 12);

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.setValueAtTime(rate, time);
    if (loop) {
      src.loop = true;
      src.loopStart = startSec + (p('src.loop') / 128) * playLen;
      src.loopEnd = startSec + playLen;
    }

    // ---- Filtro (máquina seleccionada) ----
    const input = ctx.createGain();
    const filterOut = ctx.createGain();
    src.connect(input);
    const freqNodes: { param: AudioParam; scale: number }[] = [];
    const baseFreq = freqFrom(p('flt.freq'));
    const q = qFrom(p('flt.reso'));
    const type = p('flt.type');
    const fm = track.filterMachine;
    const extraNodes: AudioNode[] = [];
    if (fm === 'MULTI') {
      // Morph continuo LP → BP → HP
      const pos = type / 127;
      const weights = [Math.max(0, 1 - pos * 2), 1 - Math.abs(pos - 0.5) * 2, Math.max(0, pos * 2 - 1)];
      (['lowpass', 'bandpass', 'highpass'] as BiquadFilterType[]).forEach((t, i) => {
        if (weights[i] <= 0.001) return;
        const f = ctx.createBiquadFilter();
        f.type = t;
        f.Q.value = q;
        f.frequency.setValueAtTime(baseFreq, time);
        const g = ctx.createGain();
        g.gain.value = weights[i] * (t === 'bandpass' ? 1.4 : 1);
        input.connect(f);
        f.connect(g);
        g.connect(filterOut);
        freqNodes.push({ param: f.frequency, scale: 1 });
        extraNodes.push(f, g);
      });
    } else if (fm === 'LP4') {
      const a = ctx.createBiquadFilter();
      const b = ctx.createBiquadFilter();
      a.type = 'lowpass';
      b.type = 'lowpass';
      a.Q.value = Math.sqrt(q);
      b.Q.value = Math.sqrt(q);
      a.frequency.setValueAtTime(baseFreq, time);
      b.frequency.setValueAtTime(baseFreq, time);
      input.connect(a);
      a.connect(b);
      b.connect(filterOut);
      freqNodes.push({ param: a.frequency, scale: 1 }, { param: b.frequency, scale: 1 });
      extraNodes.push(a, b);
    } else if (fm === 'LEGACY') {
      const f = ctx.createBiquadFilter();
      f.type = type < 64 ? 'lowpass' : 'highpass';
      f.Q.value = q;
      f.frequency.setValueAtTime(baseFreq, time);
      input.connect(f);
      f.connect(filterOut);
      freqNodes.push({ param: f.frequency, scale: 1 });
      extraNodes.push(f);
    } else if (fm === 'COMB-' || fm === 'COMB+') {
      // Filtro peine con realimentación: resonancias metálicas afinadas
      const d = ctx.createDelay(0.06);
      const fbGain = ctx.createGain();
      const damp = ctx.createBiquadFilter();
      damp.type = 'lowpass';
      damp.frequency.value = 2000 + (type / 127) * 16000;
      // El bucle de realimentación de Web Audio tiene un mínimo de 128 muestras (~2,9 ms).
      const combFreq = Math.min(ctx.sampleRate / 130, Math.max(30, baseFreq / 4));
      d.delayTime.setValueAtTime(1 / combFreq, time);
      fbGain.gain.value = (fm === 'COMB+' ? 1 : -1) * (0.3 + (p('flt.reso') / 127) * 0.65);
      input.connect(filterOut);
      input.connect(d);
      d.connect(damp);
      damp.connect(fbGain);
      fbGain.connect(d);
      damp.connect(filterOut);
      extraNodes.push(d, fbGain, damp);
    } else {
      const f = ctx.createBiquadFilter();
      f.type = 'peaking';
      f.Q.value = 0.5 + (p('flt.reso') / 127) * 8;
      f.gain.value = ((type - 64) / 64) * 18;
      f.frequency.setValueAtTime(baseFreq, time);
      input.connect(f);
      f.connect(filterOut);
      freqNodes.push({ param: f.frequency, scale: 1 });
      extraNodes.push(f);
    }

    // Envolvente de filtro (ADSR) si FLT.T está activo
    const envDepth = p('flt.env') / 64;
    const fAtk = timeFrom(p('flt.atk'), 4);
    const fDec = timeFrom(p('flt.dec'), 6);
    const fSus = p('flt.sus') / 127;
    const fRel = timeFrom(p('flt.rel'), 6);
    if (params['trig.fltt'] !== 0 && Math.abs(envDepth) > 0.01) {
      for (const node of freqNodes) {
        const peak = Math.min(20000, Math.max(20, baseFreq * Math.pow(2, envDepth * 7)));
        const sus = Math.min(20000, Math.max(20, baseFreq * Math.pow(2, envDepth * 7 * fSus)));
        node.param.setValueAtTime(baseFreq, time);
        node.param.exponentialRampToValueAtTime(peak, time + fAtk);
        node.param.exponentialRampToValueAtTime(sus, time + fAtk + fDec);
        node.param.setValueAtTime(sus, time + Math.max(fAtk + fDec, noteLen));
        node.param.exponentialRampToValueAtTime(Math.max(20, baseFreq), time + Math.max(fAtk + fDec, noteLen) + fRel);
      }
    }

    // Base-Width: pasa altos en BASE y pasa bajos en BASE+WIDTH
    const bwHp = ctx.createBiquadFilter();
    bwHp.type = 'highpass';
    bwHp.frequency.value = freqFrom(p('flt.base'));
    const bwLp = ctx.createBiquadFilter();
    bwLp.type = 'lowpass';
    bwLp.frequency.value = freqFrom(Math.min(127, p('flt.base') + p('flt.wdth')));
    filterOut.connect(bwHp);
    bwHp.connect(bwLp);

    // ---- FX de pista: BR + OVR (SRR ya se aplicó en el buffer) ----
    const shaper = ctx.createWaveShaper();
    shaper.curve = shaperCurve(p('fx.br'), p('fx.ovr'));
    shaper.oversample = p('fx.ovr') > 0 ? '2x' : 'none';
    bwLp.connect(shaper);

    // ---- AMP ----
    const amp = ctx.createGain();
    const vel = p('trig.vel') / 127;
    const level = (p('src.lev') / 127) * Math.pow(vel, 1.4) * 0.9;
    const aAtk = timeFrom(p('amp.atk'), 4);
    const aHold = Math.pow(p('amp.hold') / 127, 2) * 4;
    const aDec = timeFrom(p('amp.dec'), 8);
    const aSus = p('amp.sus') / 127;
    const aRel = timeFrom(p('amp.rel'), 8);
    const adsr = Math.round(p('amp.mode')) === 1;
    const g = amp.gain;
    g.setValueAtTime(0, time);
    g.linearRampToValueAtTime(level, time + aAtk);
    let end: number;
    if (adsr) {
      g.setTargetAtTime(level * aSus, time + aAtk, aDec / 4);
      const relStart = Math.max(time + aAtk, time + noteLen);
      g.setTargetAtTime(0, relStart, aRel / 4);
      end = relStart + aRel;
    } else {
      g.setValueAtTime(level, time + aAtk + aHold);
      g.setTargetAtTime(0, time + aAtk + aHold, aDec / 4);
      end = time + aAtk + aHold + aDec;
    }
    if (!loop) end = Math.min(end, time + playLen / rate + 0.02);
    end = Math.min(end, time + 20);
    shaper.connect(amp);

    const vol = ctx.createGain();
    vol.gain.setValueAtTime(Math.pow(p('amp.vol') / 127, 1.5), time);
    const pan = ctx.createStereoPanner();
    pan.pan.setValueAtTime(p('amp.pan') / 64, time);
    amp.connect(vol);
    vol.connect(pan);
    pan.connect(this.dryBus);

    const sends: GainNode[] = [];
    ([
      ['fx.chr', this.chrIn],
      ['fx.del', this.delayIn],
      ['fx.rev', this.revIn],
    ] as const).forEach(([id, dest]) => {
      const lvl = p(id) / 127;
      if (lvl <= 0) return;
      const s = ctx.createGain();
      s.gain.value = lvl;
      pan.connect(s);
      s.connect(dest);
      sends.push(s);
    });

    // ---- LFO continuos sobre FREQ / PAN / VOL / TUNE ----
    const lfoContinuous = (['flt.freq', 'amp.pan', 'amp.vol', 'src.tune'] as const).filter((id) => startOffsets[id] !== undefined);
    if (lfoContinuous.length) {
      const span = Math.max(0.03, end - time);
      const n = Math.max(4, Math.min(400, Math.ceil(span * 80)));
      const curves: Record<string, Float32Array<ArrayBuffer>> = {};
      for (const id of lfoContinuous) curves[id] = new Float32Array(new ArrayBuffer(n * 4));
      for (let i = 0; i < n; i++) {
        const t = time + (span * i) / (n - 1);
        const off = lfoAt(t);
        for (const id of lfoContinuous) {
          const def = DT_PARAMS[id];
          const val = Math.max(def.min, Math.min(def.max, (params[id] ?? def.def) + (off[id] ?? 0)));
          curves[id][i] =
            id === 'flt.freq' ? freqFrom(val) : id === 'amp.pan' ? val / 64 : id === 'amp.vol' ? Math.pow(val / 127, 1.5) : Math.pow(2, (val + p('trig.note')) / 12);
        }
      }
      try {
        if (curves['amp.pan']) pan.pan.setValueCurveAtTime(curves['amp.pan'], time + 0.001, span);
        if (curves['amp.vol']) vol.gain.setValueCurveAtTime(curves['amp.vol'], time + 0.001, span);
        if (curves['src.tune']) src.playbackRate.setValueCurveAtTime(curves['src.tune'], time + 0.001, span);
        if (curves['flt.freq'] && !(params['trig.fltt'] !== 0 && Math.abs(envDepth) > 0.01)) {
          for (const node of freqNodes) node.param.setValueCurveAtTime(curves['flt.freq'], time + 0.001, span);
        }
      } catch {
        // Curvas solapadas: se ignora la modulación continua de este golpe.
      }
    }

    src.start(time, Math.max(0, Math.min(dur - 0.001, startSec)), loop ? undefined : playLen);
    src.stop(end + 0.05);

    const voice: Voice = {
      end,
      stop: (t: number) => {
        try {
          g.cancelScheduledValues(t);
          g.setTargetAtTime(0, t, 0.004);
          src.stop(t + 0.03);
        } catch {
          // ignorado
        }
      },
    };
    rt.voice = voice;
    const cleanup = Math.max(100, (end - ctx.currentTime) * 1000 + 250);
    window.setTimeout(() => {
      try {
        for (const n of [src, input, filterOut, bwHp, bwLp, shaper, amp, vol, pan, ...extraNodes, ...sends]) n.disconnect();
      } catch {
        // ignorado
      }
    }, cleanup);
  }

  /** Dispara una pista ahora mismo (teclas de trig, KB, Samples…). */
  public audition(state: DigitaktState, audition: DtAudition, heldStep: number | null = null) {
    const ctx = this.ensureContext();
    this.syncState(state);
    const pattern = state.patterns[state.current];
    if (!pattern) return;
    const track = pattern.tracks[audition.track];
    const params = heldStep !== null ? resolveStepParams(track, heldStep) : track.params;
    const stepSec = this.barSeconds(state, pattern) / 16;
    this.playVoice(audition.track, track, params, ctx.currentTime + 0.005, stepSec, audition);
  }

  public start(state: DigitaktState, callbacks: DigitaktEngineCallbacks, resume = false) {
    const ctx = this.ensureContext();
    this.callbacks = callbacks;
    this.syncState(state);
    this.clearTimer();
    if (!resume) {
      this.patternStep = 0;
      this.firstLoop = true;
      this.resetRuntime();
      this.freeStart = ctx.currentTime;
    }
    this.playKey = state.current;
    this.nextStepTime = ctx.currentTime + 0.05;
    this.timerId = window.setInterval(() => this.tick(), 25);
  }

  public pause() {
    this.clearTimer();
  }

  public stop() {
    this.clearTimer();
    this.patternStep = 0;
    this.firstLoop = true;
    const now = this.ctx?.currentTime ?? 0;
    for (const rt of this.runtime) rt.voice?.stop(now);
  }

  /** Cambio directo de patrón (PTN CHG = DIRECT). */
  public jumpToPattern(key: string) {
    this.playKey = key;
    this.patternStep = 0;
    this.firstLoop = true;
  }

  private clearTimer() {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    for (const id of this.uiTimers) window.clearTimeout(id);
    this.uiTimers = [];
  }

  public dispose() {
    this.stop();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }

  private ui(fn: () => void, at: number) {
    const ctx = this.ctx as AudioContext;
    const id = window.setTimeout(fn, Math.max(0, (at - ctx.currentTime) * 1000));
    this.uiTimers.push(id);
    if (this.uiTimers.length > 256) this.uiTimers.splice(0, 128);
  }

  private tick() {
    const ctx = this.ctx;
    const state = this.stateRef;
    if (!ctx || !state) return;
    // A throttled background tab leaves the clock behind: pick up from now instead of firing every missed step at once.
    if (this.nextStepTime < ctx.currentTime - 0.05) this.nextStepTime = ctx.currentTime + 0.02;
    while (this.nextStepTime < ctx.currentTime + 0.12) {
      const pattern = state.patterns[this.playKey] ?? state.patterns[state.current];
      if (!pattern) return;
      const stepSec = this.barSeconds(state, pattern) / 16;
      this.scheduleStep(state, pattern, this.nextStepTime, stepSec);
      this.nextStepTime += stepSec;
      this.patternStep += 1;

      // Fin del patrón: cambio en cola o Song Mode
      if (this.patternStep % pattern.length === 0) {
        this.firstLoop = false;
        const next = state.queued ?? (state.songMode ? nextSongPattern({ ...state, current: this.playKey }) : null);
        if (next && next !== this.playKey) {
          this.playKey = next;
          this.patternStep = 0;
          this.firstLoop = true;
          const at = this.nextStepTime;
          this.ui(() => this.callbacks?.onPatternChange(next), at);
        }
      }
    }
  }

  private scheduleStep(state: DigitaktState, pattern: DtPattern, time: number, stepSec: number) {
    const stepIdx = this.patternStep;
    const swingOffset = stepIdx % 2 === 1 ? ((2 * state.swing) / 100 - 1) * stepSec : 0;
    const visualAt = time + swingOffset;
    this.ui(() => this.callbacks?.onStep(stepIdx), visualAt);

    const fill = state.fillActive;
    let prevTrackCond = true;
    for (let t = 0; t < DT_TRACKS; t++) {
      const track = pattern.tracks[t];
      const len = trackLength(pattern, t);
      const pos = stepIdx % len;
      const iteration = Math.floor(stepIdx / len) + 1;
      const step = track.steps[pos];
      const rt = this.runtime[t];
      const muted = state.globalMutes[t] || pattern.mutes[t];
      if (!step?.trig) {
        prevTrackCond = rt.lastCond;
        continue;
      }
      const params = resolveStepParams(track, pos);
      const cond = params['trig.cond'] ?? 0;
      let ok = evaluateCondition(cond, { iteration, fill, pre: rt.pre, nei: prevTrackCond, first: this.firstLoop && iteration === 1 });
      const prob = params['trig.prob'] ?? 100;
      if (ok && prob < 100) ok = Math.random() * 100 < prob;
      if (cond !== 0 || prob < 100) {
        rt.pre = ok;
        rt.lastCond = ok;
      }
      prevTrackCond = rt.lastCond;
      if (!ok || muted) continue;
      const utime = ((params['trig.utim'] ?? 0) / 24) * stepSec;
      const at = Math.max(this.ctx?.currentTime ?? 0, time + swingOffset + utime);
      this.playVoice(t, track, params, at, stepSec, null);
      this.ui(() => this.callbacks?.onTrig(t), at);
    }
  }
}

/** Nombre de la condición (re-export útil para la UI). */
export const conditionName = (idx: number) => DT_CONDITIONS[idx] ?? '---';
export const sampleName = (idx: number) => DT_SAMPLES[idx]?.name ?? '---';

const overviewCache = new Map<number, number[]>();

/** Envolvente de picos de un sample (para dibujar la forma de onda en la OLED). */
export function sampleOverview(idx: number, points = 96): number[] {
  const key = idx * 1000 + points;
  const cached = overviewCache.get(key);
  if (cached) return cached;
  const gen = SAMPLE_GENERATORS[idx] ?? SAMPLE_GENERATORS[0];
  const data = gen(8000);
  const out: number[] = [];
  const per = data.length / points;
  for (let i = 0; i < points; i++) {
    let peak = 0;
    const a = Math.floor(i * per);
    const b = Math.max(a + 1, Math.floor((i + 1) * per));
    for (let j = a; j < b && j < data.length; j++) peak = Math.max(peak, Math.abs(data[j]));
    out.push(peak);
  }
  overviewCache.set(key, out);
  return out;
}

/** Duración en segundos de cada sample de fábrica. */
export function sampleDuration(idx: number): number {
  const gen = SAMPLE_GENERATORS[idx] ?? SAMPLE_GENERATORS[0];
  return gen(2000).length / 2000;
}

/** Renderiza un sample de fábrica (lo reutilizan otros simuladores, p. ej. el PO-33). */
export function renderFactorySample(idx: number, sampleRate: number): Float32Array {
  const gen = SAMPLE_GENERATORS[idx] ?? SAMPLE_GENERATORS[0];
  return gen(sampleRate);
}
