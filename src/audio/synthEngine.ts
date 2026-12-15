import type { PhraseNote } from '../core/exercises';
import type { SynthPatch } from '../core/patch';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function makeDriveCurve(amount: number): Float32Array<ArrayBuffer> {
  const k = amount * 60;
  const samples = 256;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  if (k <= 0.01) {
    for (let i = 0; i < samples; i++) {
      curve[i] = (i * 2) / samples - 1;
    }
    return curve;
  }
  const deg = Math.PI / 180;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

type ActiveVoice = {
  osc1: OscillatorNode;
  osc2: OscillatorNode;
  subOsc: OscillatorNode;
  osc2Gain: GainNode;
  subGain: GainNode;
  filter: BiquadFilterNode;
  ampGain: GainNode;
  lfo: OscillatorNode;
  lfoGain: GainNode;
  midi: number;
  releaseTimer?: number;
};

/**
 * Motor sustractivo polifónico en Web Audio API.
 * Soporta ejecución en vivo, actualización de parámetros en tiempo real
 * y reproducción de frases de referencia para comparar A/B.
 */
class SynthEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private driveNode: WaveShaperNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private delayWet: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private voices = new Map<number, ActiveVoice>();
  private phraseTimers: number[] = [];

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.driveNode = this.ctx.createWaveShaper();
      this.driveNode.oversample = '2x';
      this.driveNode.curve = makeDriveCurve(0);

      this.delayNode = this.ctx.createDelay(1.0);
      this.delayNode.delayTime.value = 0.28;
      this.delayFeedback = this.ctx.createGain();
      this.delayFeedback.gain.value = 0.34;
      this.delayWet = this.ctx.createGain();
      this.delayWet.gain.value = 0;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.32;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.8;

      // Cadena: voces -> drive -> master + delay paralelo -> analyser -> destination
      this.driveNode.connect(this.masterGain);

      this.driveNode.connect(this.delayNode);
      this.delayNode.connect(this.delayFeedback);
      this.delayFeedback.connect(this.delayNode);
      this.delayNode.connect(this.delayWet);
      this.delayWet.connect(this.masterGain);

      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  private applyGlobalFx(patch: SynthPatch) {
    if (!this.ctx || !this.driveNode || !this.delayWet) return;
    const now = this.ctx.currentTime;
    this.driveNode.curve = makeDriveCurve(patch.drive);
    this.delayWet.gain.setTargetAtTime(patch.delayMix, now, 0.02);
  }

  public noteOn(midi: number, patch: SynthPatch) {
    const ctx = this.ensureContext();
    this.applyGlobalFx(patch);
    this.noteOff(midi, 0.02);

    const now = ctx.currentTime;
    const baseMidi = midi + patch.osc1Octave * 12;
    const freq1 = midiToFreq(baseMidi);
    const freq2 = midiToFreq(baseMidi + patch.osc2Semi);
    const subFreq = midiToFreq(baseMidi - 12);

    const osc1 = ctx.createOscillator();
    osc1.type = patch.osc1Wave;
    osc1.frequency.setValueAtTime(freq1, now);

    const osc2 = ctx.createOscillator();
    osc2.type = patch.osc2Wave;
    osc2.frequency.setValueAtTime(freq2, now);
    osc2.detune.setValueAtTime(patch.osc2Detune, now);

    const subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(subFreq, now);

    const osc1Gain = ctx.createGain();
    osc1Gain.gain.value = 0.65;

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.value = patch.osc2Mix * 0.65;

    const subGain = ctx.createGain();
    subGain.gain.value = patch.subLevel * 0.55;

    const filter = ctx.createBiquadFilter();
    filter.type = patch.filterType;
    filter.Q.setValueAtTime(patch.filterResonance, now);

    const baseCutoff = Math.max(40, Math.min(18000, patch.filterCutoff));
    const peakCutoff = Math.max(40, Math.min(18000, baseCutoff + patch.filterEnvAmount));
    const sustainCutoff = Math.max(
      40,
      Math.min(18000, baseCutoff + patch.filterEnvAmount * patch.sustain),
    );

    filter.frequency.setValueAtTime(baseCutoff, now);
    if (patch.filterEnvAmount > 1) {
      filter.frequency.linearRampToValueAtTime(peakCutoff, now + Math.max(0.004, patch.attack));
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(40, sustainCutoff),
        now + Math.max(0.004, patch.attack) + Math.max(0.02, patch.decay),
      );
    }

    const ampGain = ctx.createGain();
    ampGain.gain.setValueAtTime(0.0001, now);
    ampGain.gain.linearRampToValueAtTime(1.0, now + Math.max(0.004, patch.attack));
    ampGain.gain.linearRampToValueAtTime(
      Math.max(0.0001, patch.sustain),
      now + Math.max(0.004, patch.attack) + Math.max(0.02, patch.decay),
    );

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(patch.lfoRate, now);
    const lfoGain = ctx.createGain();

    if (patch.lfoDepth > 0.001) {
      if (patch.lfoTarget === 'cutoff') {
        lfoGain.gain.setValueAtTime(patch.lfoDepth * Math.max(250, baseCutoff * 0.9), now);
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);
      } else if (patch.lfoTarget === 'pitch') {
        lfoGain.gain.setValueAtTime(patch.lfoDepth * 90, now); // hasta ±90 cents
        lfo.connect(lfoGain);
        lfoGain.connect(osc1.detune);
        lfoGain.connect(osc2.detune);
      } else if (patch.lfoTarget === 'amp') {
        lfoGain.gain.setValueAtTime(patch.lfoDepth * 0.4, now);
        lfo.connect(lfoGain);
        lfoGain.connect(ampGain.gain);
      }
    }

    osc1.connect(osc1Gain);
    osc2.connect(osc2Gain);
    subOsc.connect(subGain);

    osc1Gain.connect(filter);
    osc2Gain.connect(filter);
    subGain.connect(filter);

    filter.connect(ampGain);
    ampGain.connect(this.driveNode!);

    osc1.start(now);
    osc2.start(now);
    subOsc.start(now);
    lfo.start(now);

    this.voices.set(midi, {
      osc1,
      osc2,
      subOsc,
      osc2Gain,
      subGain,
      filter,
      ampGain,
      lfo,
      lfoGain,
      midi,
    });
  }

  public noteOff(midi: number, releaseOverride?: number) {
    const voice = this.voices.get(midi);
    if (!voice || !this.ctx) return;
    this.voices.delete(midi);

    const now = this.ctx.currentTime;
    const rel = Math.max(0.015, releaseOverride ?? 0.25);

    voice.ampGain.gain.cancelScheduledValues(now);
    voice.ampGain.gain.setValueAtTime(Math.max(0.0001, voice.ampGain.gain.value), now);
    voice.ampGain.gain.exponentialRampToValueAtTime(0.0001, now + rel);

    const stopAt = now + rel + 0.03;
    try {
      voice.osc1.stop(stopAt);
      voice.osc2.stop(stopAt);
      voice.subOsc.stop(stopAt);
      voice.lfo.stop(stopAt);
    } catch {
      // Ya detenido
    }
  }

  public updateLivePatch(patch: SynthPatch) {
    if (!this.ctx) return;
    this.applyGlobalFx(patch);
    const now = this.ctx.currentTime;
    this.voices.forEach((v) => {
      v.osc1.type = patch.osc1Wave;
      v.osc2.type = patch.osc2Wave;
      v.osc2Gain.gain.setTargetAtTime(patch.osc2Mix * 0.65, now, 0.02);
      v.subGain.gain.setTargetAtTime(patch.subLevel * 0.55, now, 0.02);
      v.osc2.detune.setTargetAtTime(patch.osc2Detune, now, 0.02);
      v.filter.type = patch.filterType;
      v.filter.frequency.setTargetAtTime(Math.max(40, patch.filterCutoff), now, 0.02);
      v.filter.Q.setTargetAtTime(patch.filterResonance, now, 0.02);
      v.lfo.frequency.setTargetAtTime(patch.lfoRate, now, 0.02);
    });
  }

  public stopPhrase() {
    this.phraseTimers.forEach((id) => window.clearTimeout(id));
    this.phraseTimers = [];
    this.allNotesOff();
  }

  public allNotesOff() {
    Array.from(this.voices.keys()).forEach((midi) => this.noteOff(midi, 0.04));
  }

  public playPhrase(notes: PhraseNote[], patch: SynthPatch, onComplete?: () => void) {
    this.stopPhrase();
    this.ensureContext();

    let maxEndMs = 0;
    notes.forEach((n) => {
      const startMs = Math.round(n.startSec * 1000);
      const endMs = Math.round((n.startSec + n.durationSec) * 1000);
      maxEndMs = Math.max(maxEndMs, endMs + Math.round(patch.release * 1000));

      const tOn = window.setTimeout(() => {
        this.noteOn(n.midi, patch);
      }, startMs);
      const tOff = window.setTimeout(() => {
        this.noteOff(n.midi, patch.release);
      }, endMs);

      this.phraseTimers.push(tOn, tOff);
    });

    if (onComplete) {
      const tDone = window.setTimeout(onComplete, Math.min(maxEndMs + 120, 4500));
      this.phraseTimers.push(tDone);
    }
  }
}

export const synthEngine = new SynthEngine();
