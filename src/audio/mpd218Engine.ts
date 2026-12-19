import { MPD_MAX_STEPS, MPD_TRACKS, SYNTH_ROOT, SYNTH_TRACK, nextChainPattern, type MpdState, type MpdTrackParams } from '../core/mpd218';

const LOOKAHEAD = 0.12;
const TICK_MS = 25;
const DELAY_STEPS = [1, 2, 3, 4];

/** Web Audio groovebox voices and lookahead sequencer for the MPD218 section. */
export class Mpd218Engine {
  private ctx: BaseAudioContext | null = null;
  private master: GainNode | null = null;
  private delay: DelayNode | null = null;
  private delaySend: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private curves = new Map<number, Float32Array>();
  private openHat: GainNode | null = null;
  private lastSynthFreq = 0;
  private samples = new Map<number, AudioBuffer>();

  private timer: number | null = null;
  private nextTime = 0;
  private step = 0;
  private scheduled: { step: number; time: number }[] = [];
  private getState: (() => MpdState) | null = null;
  private onStep: ((step: number | null) => void) | null = null;
  private onPattern: ((pattern: number) => void) | null = null;
  private visualTimers: number[] = [];
  /** True for the engine's own realtime AudioContext; an injected OfflineAudioContext must not be resumed before rendering. */
  private realtime = false;

  constructor(ctx?: BaseAudioContext) {
    if (ctx) this.initContext(ctx);
  }

  private initContext(ctx: BaseAudioContext) {
    this.ctx = ctx;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -12;
    compressor.ratio.value = 4;
    this.master = ctx.createGain();
    this.master.connect(compressor);
    compressor.connect(ctx.destination);

    this.delaySend = ctx.createGain();
    this.delay = ctx.createDelay(2);
    const feedback = ctx.createGain();
    feedback.gain.value = 0.38;
    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 3500;
    this.master.connect(this.delaySend);
    this.delaySend.connect(this.delay);
    this.delay.connect(damp);
    damp.connect(feedback);
    feedback.connect(this.delay);
    damp.connect(compressor);

    const length = Math.floor(ctx.sampleRate * 1.2);
    this.noise = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  }

  private context() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.initContext(new Ctx());
      this.realtime = true;
    }
    const ctx = this.ctx!;
    if (this.realtime && ctx.state === 'suspended') void (ctx as AudioContext).resume().catch(() => {});
    return ctx;
  }

  private stepSeconds(state: MpdState) {
    return 60 / state.global.tempo / 4;
  }

  private applyGlobal(state: MpdState, time: number) {
    this.master!.gain.setTargetAtTime(state.global.volume * 0.9, time, 0.01);
    this.delaySend!.gain.setTargetAtTime(state.global.delayMix, time, 0.01);
    const delayTime = this.stepSeconds(state) * (DELAY_STEPS[state.global.delayTime] ?? 2);
    this.delay!.delayTime.setTargetAtTime(Math.min(1.9, delayTime), time, 0.02);
  }

  private driveCurve(drive: number) {
    const key = Math.round(drive * 20);
    let curve = this.curves.get(key);
    if (!curve) {
      const k = 1 + key * 1.5;
      curve = new Float32Array(1024);
      for (let i = 0; i < curve.length; i += 1) {
        const x = (i / (curve.length - 1)) * 2 - 1;
        curve[i] = Math.tanh(k * x) / Math.tanh(k);
      }
      this.curves.set(key, curve);
    }
    return curve;
  }

  /** source -> filter -> drive -> amp -> master. Returns the amp to shape. */
  private chain(params: MpdTrackParams, time: number, velocity: number, cutoff: number, type: BiquadFilterType = 'lowpass') {
    const ctx = this.ctx!;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(cutoff, time);
    filter.Q.value = 0.7 + params.resonance * 14;
    const amp = ctx.createGain();
    amp.gain.value = 0;
    let last: AudioNode = filter;
    if (params.drive > 0.02) {
      const shaper = ctx.createWaveShaper();
      shaper.curve = this.driveCurve(params.drive) as Float32Array<ArrayBuffer>;
      filter.connect(shaper);
      last = shaper;
    }
    last.connect(amp);
    amp.connect(this.master!);
    return { filter, amp, peak: params.level * (0.25 + 0.75 * (velocity / 127)) };
  }

  private noiseSource(time: number, duration: number) {
    const source = this.ctx!.createBufferSource();
    source.buffer = this.noise;
    source.start(time);
    source.stop(time + duration + 0.05);
    return source;
  }

  private osc(type: OscillatorType, frequency: number, time: number, duration: number) {
    const osc = this.ctx!.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, time);
    osc.start(time);
    osc.stop(time + duration + 0.05);
    return osc;
  }

  private envelope(gain: AudioParam, time: number, peak: number, decay: number, attack = 0.001) {
    gain.setValueAtTime(0, time);
    gain.linearRampToValueAtTime(peak, time + attack);
    gain.exponentialRampToValueAtTime(0.0001, time + attack + decay);
  }

  /** Decodes audio bytes (any format the browser reads) and trims the silence before the first hit. */
  async decodeSample(bytes: ArrayBuffer) {
    // Decoding needs no running context: an offline one avoids starting audio (and the autoplay warning) on page load.
    const ctx: BaseAudioContext = this.ctx ?? new OfflineAudioContext(1, 1, 48000);
    const decoded = await ctx.decodeAudioData(bytes.slice(0));
    const data = decoded.getChannelData(0);
    let peak = 0;
    for (let i = 0; i < data.length; i += 1) peak = Math.max(peak, Math.abs(data[i]));
    let start = 0;
    while (start < data.length && Math.abs(data[start]) < peak * 0.08) start += 1;
    start = Math.max(0, start - Math.floor(ctx.sampleRate * 0.002));
    const length = Math.max(1, Math.min(data.length - start, Math.floor(ctx.sampleRate * 8)));
    const trimmed = ctx.createBuffer(decoded.numberOfChannels, length, decoded.sampleRate);
    for (let channel = 0; channel < decoded.numberOfChannels; channel += 1) {
      trimmed.copyToChannel(decoded.getChannelData(channel).subarray(start, start + length), channel);
    }
    return trimmed;
  }

  setSample(track: number, buffer: AudioBuffer | null) {
    if (buffer) this.samples.set(track, buffer);
    else this.samples.delete(track);
  }

  getSample(track: number) {
    return this.samples.get(track) ?? null;
  }

  /** Plays one sound now or at an AudioContext time. */
  trigger(state: MpdState, track: number, note: number, velocity: number, at?: number, gate?: number, locks?: Partial<MpdTrackParams>) {
    const ctx = this.context();
    const time = Math.max(at ?? ctx.currentTime, ctx.currentTime);
    if (at === undefined) this.applyGlobal(state, time);
    const params = locks ? { ...state.tracks[track], ...locks } : state.tracks[track];
    const ratio = 2 ** (params.tune / 12);
    const cutoff = 120 * 150 ** params.tone;
    const id = MPD_TRACKS[track]?.id;
    const { filter, amp, peak } = this.chain(params, time, velocity, cutoff);
    const d = params.decay;

    const sample = this.samples.get(track);
    if (sample) {
      const source = ctx.createBufferSource();
      source.buffer = sample;
      const semitones = params.tune + (track === SYNTH_TRACK ? note - SYNTH_ROOT + state.synth.octave * 12 : 0);
      source.playbackRate.setValueAtTime(2 ** (semitones / 12), time);
      source.connect(filter);
      filter.frequency.setValueAtTime(Math.min(20000, cutoff * 1.6), time);
      const full = sample.duration / source.playbackRate.value;
      const length = Math.min(full, track === SYNTH_TRACK && gate ? gate + 0.05 + d : 0.04 + d * d * 4);
      amp.gain.setValueAtTime(0, time);
      amp.gain.linearRampToValueAtTime(peak, time + 0.002);
      amp.gain.setValueAtTime(peak, time + Math.max(0.003, length - 0.03));
      amp.gain.linearRampToValueAtTime(0, time + length);
      source.start(time);
      source.stop(time + length + 0.02);
      return;
    }

    switch (id) {
      case 'kick': {
        const length = 0.12 + d * 0.9;
        const osc = this.osc('sine', 165 * ratio, time, length);
        osc.frequency.exponentialRampToValueAtTime(46 * ratio, time + 0.09);
        osc.connect(filter);
        const click = this.noiseSource(time, 0.01);
        const clickGain = ctx.createGain();
        this.envelope(clickGain.gain, time, 0.35, 0.008);
        click.connect(clickGain).connect(filter);
        this.envelope(amp.gain, time, peak * 1.1, length);
        break;
      }
      case 'snare': {
        const length = 0.08 + d * 0.4;
        const noise = this.noiseSource(time, length);
        const band = ctx.createBiquadFilter();
        band.type = 'highpass';
        band.frequency.value = 900 * ratio;
        noise.connect(band).connect(filter);
        const body = this.osc('triangle', 185 * ratio, time, 0.12);
        const bodyGain = ctx.createGain();
        this.envelope(bodyGain.gain, time, 0.7, 0.09);
        body.connect(bodyGain).connect(filter);
        this.envelope(amp.gain, time, peak, length);
        break;
      }
      case 'clap': {
        const length = 0.1 + d * 0.45;
        const noise = this.noiseSource(time, length + 0.04);
        const band = ctx.createBiquadFilter();
        band.type = 'bandpass';
        band.frequency.value = 1150 * ratio;
        band.Q.value = 1.4;
        noise.connect(band).connect(filter);
        amp.gain.setValueAtTime(0, time);
        [0, 0.011, 0.022].forEach((offset) => {
          amp.gain.setValueAtTime(peak, time + offset);
          amp.gain.exponentialRampToValueAtTime(peak * 0.2, time + offset + 0.009);
        });
        amp.gain.setValueAtTime(peak, time + 0.033);
        amp.gain.exponentialRampToValueAtTime(0.0001, time + 0.033 + length);
        break;
      }
      case 'hat':
      case 'open': {
        const open = id === 'open';
        const length = open ? 0.12 + d * 0.7 : 0.025 + d * 0.12;
        const noise = this.noiseSource(time, length);
        const high = ctx.createBiquadFilter();
        high.type = 'highpass';
        high.frequency.value = 6800 * ratio;
        noise.connect(high).connect(filter);
        filter.frequency.setValueAtTime(Math.max(cutoff, 9000), time);
        this.envelope(amp.gain, time, peak * 0.7, length);
        if (this.openHat) {
          // Any hat chokes the open hat, like on a drum machine.
          this.openHat.gain.cancelScheduledValues(time);
          this.openHat.gain.setTargetAtTime(0, time, 0.008);
        }
        this.openHat = open ? amp : null;
        break;
      }
      case 'tom': {
        const length = 0.15 + d * 0.7;
        const osc = this.osc('sine', 150 * ratio, time, length);
        osc.frequency.exponentialRampToValueAtTime(92 * ratio, time + length);
        osc.connect(filter);
        this.envelope(amp.gain, time, peak, length);
        break;
      }
      case 'rim': {
        const length = 0.02 + d * 0.1;
        const osc = this.osc('triangle', 1650 * ratio, time, length);
        const band = ctx.createBiquadFilter();
        band.type = 'bandpass';
        band.frequency.value = 1900 * ratio;
        band.Q.value = 3;
        osc.connect(band).connect(filter);
        filter.frequency.setValueAtTime(Math.max(cutoff, 4000), time);
        this.envelope(amp.gain, time, peak * 0.8, length);
        break;
      }
      case 'perc': {
        const length = 0.06 + d * 0.5;
        const band = ctx.createBiquadFilter();
        band.type = 'bandpass';
        band.frequency.value = 2600 * ratio;
        band.Q.value = 1.2;
        [540, 800].forEach((freq) => this.osc('square', freq * ratio, time, length).connect(band));
        band.connect(filter);
        this.envelope(amp.gain, time, peak * 0.6, length);
        break;
      }
      default: {
        const { synth } = state;
        const freq = 440 * 2 ** ((note + synth.octave * 12 + params.tune - 69) / 12);
        const hold = gate ?? 0.25;
        const attack = 0.002 + synth.attack ** 2 * 1.2;
        const release = 0.03 + synth.release ** 2 * 1.5;
        const osc = this.osc(synth.wave, freq, time, hold + release + attack);
        if (synth.glide > 0.02 && this.lastSynthFreq) {
          osc.frequency.setValueAtTime(this.lastSynthFreq, time);
          osc.frequency.exponentialRampToValueAtTime(freq, time + synth.glide * 0.35);
        }
        this.lastSynthFreq = freq;
        osc.connect(filter);
        const decay = 0.06 + d * 1.1;
        const envTop = Math.min(18000, cutoff + synth.envAmount * 7000);
        filter.frequency.setValueAtTime(cutoff, time);
        filter.frequency.linearRampToValueAtTime(envTop, time + attack);
        filter.frequency.setTargetAtTime(cutoff, time + attack, decay / 3);
        const level = peak * 0.55;
        amp.gain.setValueAtTime(0, time);
        amp.gain.linearRampToValueAtTime(level, time + attack);
        amp.gain.setTargetAtTime(level * 0.6, time + attack, decay / 3);
        amp.gain.setValueAtTime(level * 0.6, time + Math.max(hold, attack));
        amp.gain.setTargetAtTime(0.0001, time + Math.max(hold, attack), release / 4);
        break;
      }
    }
  }

  get playing() {
    return this.timer !== null;
  }

  start(getState: () => MpdState, onStep: (step: number | null) => void, onPattern?: (pattern: number) => void) {
    if (this.timer !== null) return;
    const ctx = this.context();
    this.getState = getState;
    this.onStep = onStep;
    this.onPattern = onPattern ?? null;
    this.step = 0;
    this.scheduled = [];
    this.nextTime = ctx.currentTime + 0.06;
    this.tick();
    this.timer = window.setInterval(() => this.tick(), TICK_MS);
  }

  stop() {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    this.visualTimers.forEach((id) => window.clearTimeout(id));
    this.visualTimers = [];
    this.scheduled = [];
    this.onStep?.(null);
  }

  private tick() {
    const ctx = this.ctx;
    const getState = this.getState;
    if (!ctx || !getState) return;
    // A throttled background tab leaves the clock behind: pick up from now instead of firing every missed step at once.
    if (this.nextTime < ctx.currentTime - 0.05) {
      this.nextTime = ctx.currentTime + 0.02;
      this.scheduled = [];
    }
    while (this.nextTime < ctx.currentTime + LOOKAHEAD) {
      const state = getState();
      const time = this.nextTime;
      const step = this.step;
      this.applyGlobal(state, time);
      const stepLength = this.stepSeconds(state);
      const pattern = state.patterns[state.pattern];
      pattern.forEach((steps, track) => {
        const current = steps[step];
        if (current?.on && !state.mutes[track]) {
          this.trigger(state, track, current.note, current.velocity, time, track === SYNTH_TRACK ? stepLength * 0.85 : undefined, current.locks);
        }
      });
      this.scheduled.push({ step, time });
      if (this.scheduled.length > 8) this.scheduled.shift();
      const delay = Math.max(0, (time - ctx.currentTime) * 1000);
      this.visualTimers.push(window.setTimeout(() => {
        this.visualTimers.shift();
        if (this.timer !== null) this.onStep?.(step);
      }, delay));
      const swing = state.global.swing / 100;
      this.nextTime += 2 * stepLength * (step % 2 === 0 ? swing : 1 - swing);
      this.step = (step + 1) % Math.max(1, Math.min(MPD_MAX_STEPS, state.global.length));
      if (this.step === 0) {
        // Fin del patrón: sigue la cadena (PATTERN + varios patrones, como en un Pocket Operator).
        const next = nextChainPattern(state);
        if (next !== null) this.onPattern?.(next);
      }
    }
  }

  /** Step that a live pad hit should be written to: the current one, or the next when the hit is late. */
  recordStep() {
    const ctx = this.ctx;
    if (!ctx || this.timer === null || !this.getState) return null;
    const now = ctx.currentTime;
    const past = this.scheduled.filter((item) => item.time <= now);
    const current = past[past.length - 1];
    if (!current) return this.scheduled[0]?.step ?? null;
    const next = this.scheduled.find((item) => item.time > now);
    if (next && next.time - now < (now - current.time)) return next.step;
    return current.step;
  }

  /** Starts audio on a user gesture. */
  resume() {
    this.context();
  }

  /** Renders a single trigger into an OfflineAudioContext without touching the live context. */
  async renderOffline(
    state: MpdState,
    track: number,
    note: number,
    velocity: number,
    options: { duration?: number; sampleRate?: number; channels?: number; gate?: number; locks?: Partial<MpdTrackParams>; at?: number } = {},
  ) {
    const sampleRate = options.sampleRate ?? 48000;
    const channels = options.channels ?? 1;
    const duration = options.duration ?? 2;
    const offline = new OfflineAudioContext(channels, Math.ceil(duration * sampleRate), sampleRate);
    const engine = new Mpd218Engine(offline);
    // Loaded samples are plain AudioBuffers, so the offline render plays them too.
    engine.samples = new Map(this.samples);
    engine.master!.gain.setValueAtTime(state.global.volume * 0.9, 0);
    engine.delaySend!.gain.setValueAtTime(state.global.delayMix, 0);
    const delayTime = engine.stepSeconds(state) * (DELAY_STEPS[state.global.delayTime] ?? 2);
    engine.delay!.delayTime.setValueAtTime(Math.min(1.9, delayTime), 0);
    engine.trigger(state, track, note, velocity, options.at ?? 0, options.gate, options.locks);
    return offline.startRendering();
  }
}

export const mpd218Engine = new Mpd218Engine();
