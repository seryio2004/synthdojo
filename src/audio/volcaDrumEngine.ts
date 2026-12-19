import {
  nextActiveStep,
  type VolcaDrumState,
  type VolcaLayerParams,
  type VolcaPart,
} from '../core/volcaDrumState';

function pitchToFreq(pitch: number): number {
  // 0..100 -> ~28 Hz .. ~3200 Hz (logarítmico musical)
  return 28 * Math.pow(3200 / 28, Math.max(0, Math.min(100, pitch)) / 100);
}

function makePartShaperCurve(bit: number, fold: number, drive: number): Float32Array<ArrayBuffer> {
  const samples = 512;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  const driveGain = 1 + (drive / 100) * 10;
  const foldGain = 1 + (fold / 100) * 6;
  const steps = bit > 2 ? Math.max(3, Math.round(48 - (bit / 100) * 44)) : 0;

  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    let y = x;
    if (fold > 1) {
      y = Math.sin(y * foldGain * Math.PI * 0.5);
    }
    if (drive > 1) {
      y = Math.tanh(y * driveGain);
    }
    if (steps > 0) {
      y = Math.round(y * steps) / steps;
    }
    curve[i] = Math.max(-1, Math.min(1, y));
  }
  return curve;
}

type VoiceHandle = {
  partId: number;
  choke: boolean;
  gain: GainNode;
  stopAt: (time: number) => void;
};

/**
 * Motor Web Audio para el simulador Korg Volca Drum.
 * Incluye síntesis dual-layer (SRC/MOD/EG), FX por parte (BIT/FOLD/DRIVE/PAN),
 * resonador físico Waveguide (TUBE/STRING) y reloj lookahead de precisión.
 */
export class VolcaDrumAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private wgInput: GainNode | null = null;
  private wgDelay: DelayNode | null = null;
  private wgFeedback: GainNode | null = null;
  private wgDamp: BiquadFilterNode | null = null;
  private wgWet: GainNode | null = null;
  private activeVoices: VoiceHandle[] = [];

  // Lookahead scheduler state
  private timerId: number | null = null;
  private nextStepTime = 0;
  private currentStep = 0;
  private pendingJump: number | null = null;
  private stateRef: VolcaDrumState | null = null;
  private onStepVisual: ((step: number) => void) | null = null;
  private visualTimers: number[] = [];

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      // White noise buffer (1.5s)
      const len = Math.floor(this.ctx.sampleRate * 1.5);
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -10;
      this.compressor.knee.value = 12;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.003;
      this.compressor.release.value = 0.12;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.55;

      // Global Waveguide Resonator (comb filter with damping)
      this.wgInput = this.ctx.createGain();
      this.wgDelay = this.ctx.createDelay(0.1);
      this.wgDelay.delayTime.value = 1 / 160;
      this.wgDamp = this.ctx.createBiquadFilter();
      this.wgDamp.type = 'lowpass';
      this.wgDamp.frequency.value = 3200;
      this.wgFeedback = this.ctx.createGain();
      this.wgFeedback.gain.value = -0.62;
      this.wgWet = this.ctx.createGain();
      this.wgWet.gain.value = 0.55;

      this.wgInput.connect(this.wgDelay);
      this.wgDelay.connect(this.wgDamp);
      this.wgDamp.connect(this.wgFeedback);
      this.wgFeedback.connect(this.wgDelay);
      this.wgDamp.connect(this.wgWet);
      this.wgWet.connect(this.compressor);

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public syncState(state: VolcaDrumState) {
    this.stateRef = state;
    if (!this.ctx || !this.masterGain || !this.wgDelay || !this.wgDamp || !this.wgFeedback) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime((state.volume / 100) * 0.65, now, 0.015);
    this.applyWaveguideParams(state.waveguide.model, state.waveguide.decay, state.waveguide.body, state.waveguide.tune, now);
  }

  private applyWaveguideParams(
    model: 'TUBE' | 'STRING',
    decay: number,
    body: number,
    tune: number,
    time: number,
  ) {
    if (!this.wgDelay || !this.wgDamp || !this.wgFeedback) return;
    // Tune 0..100 -> ~55 Hz .. ~740 Hz
    const freq = 55 * Math.pow(740 / 55, Math.max(0, Math.min(100, tune)) / 100);
    const delayTime = Math.max(0.0012, Math.min(0.04, 1 / freq));
    this.wgDelay.delayTime.setTargetAtTime(delayTime, time, 0.012);

    const baseFb = 0.15 + (Math.max(0, Math.min(100, decay)) / 100) * 0.78;
    // Tube uses inverted feedback polarity (odd-harmonic hollow pipe); String uses positive polarity
    const signedFb = model === 'TUBE' ? -baseFb : baseFb;
    this.wgFeedback.gain.setTargetAtTime(signedFb, time, 0.015);

    const minCut = model === 'TUBE' ? 500 : 1200;
    const maxCut = model === 'TUBE' ? 5200 : 12000;
    const cutoff = minCut * Math.pow(maxCut / minCut, Math.max(0, Math.min(100, body)) / 100);
    this.wgDamp.frequency.setTargetAtTime(cutoff, time, 0.015);
  }

  public triggerPartNow(part: VolcaPart, state: VolcaDrumState, accent = false) {
    const ctx = this.ensureContext();
    this.syncState(state);
    this.schedulePartHit(ctx, part, state, ctx.currentTime + 0.004, accent);
  }

  public jumpToStep(step: number) {
    this.pendingJump = step;
  }

  public start(state: VolcaDrumState, onStepVisual: (step: number) => void) {
    const ctx = this.ensureContext();
    this.stateRef = state;
    this.onStepVisual = onStepVisual;
    this.syncState(state);
    this.stop();
    this.currentStep = state.activeSteps.findIndex(Boolean);
    if (this.currentStep < 0) this.currentStep = 0;
    this.nextStepTime = ctx.currentTime + 0.03;

    const lookaheadSec = 0.1;
    this.timerId = window.setInterval(() => {
      if (!this.ctx || !this.stateRef) return;
      // A throttled background tab leaves the clock behind: pick up from now instead of firing every missed step at once.
      if (this.nextStepTime < this.ctx.currentTime - 0.05) this.nextStepTime = this.ctx.currentTime + 0.02;
      while (this.nextStepTime < this.ctx.currentTime + lookaheadSec) {
        this.scheduleCurrentStep(this.ctx, this.stateRef, this.nextStepTime);
        this.advanceStep(this.stateRef);
      }
    }, 25);
  }

  public stop() {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    for (const id of this.visualTimers) window.clearTimeout(id);
    this.visualTimers = [];
    this.pendingJump = null;
  }

  public dispose() {
    this.stop();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }

  private advanceStep(state: VolcaDrumState) {
    const baseStepDur = 60 / state.tempo / 4;
    const swingRatio = (state.swing - 50) / 50; // 0 .. 0.5
    const isEven = this.currentStep % 2 === 0;
    const stepDur = isEven ? baseStepDur * (1 + swingRatio * 0.45) : baseStepDur * (1 - swingRatio * 0.45);
    this.nextStepTime += Math.max(0.035, stepDur);

    if (this.pendingJump !== null) {
      this.currentStep = this.pendingJump;
      this.pendingJump = null;
    } else {
      this.currentStep = nextActiveStep(state.activeSteps, this.currentStep);
    }
  }

  private scheduleCurrentStep(ctx: AudioContext, state: VolcaDrumState, time: number) {
    const stepIdx = this.currentStep;
    const delayMs = Math.max(0, (time - ctx.currentTime) * 1000);
    const vt = window.setTimeout(() => {
      this.onStepVisual?.(stepIdx);
    }, delayMs);
    this.visualTimers.push(vt);
    if (this.visualTimers.length > 32) {
      this.visualTimers.shift();
    }

    const baseStepDur = 60 / state.tempo / 4;

    for (const part of state.parts) {
      if (part.muted) continue;
      const step = part.steps[stepIdx];
      if (!step) continue;

      // Apply recorded waveguide tune motion if enabled
      if (state.motionEnabled && step.motion?.wgTune !== undefined) {
        this.applyWaveguideParams(
          state.waveguide.model,
          state.waveguide.decay,
          state.waveguide.body,
          step.motion.wgTune,
          time,
        );
      }

      if (!step.active) continue;

      const slices = step.slice;
      const subDur = baseStepDur / slices;
      for (let s = 0; s < slices; s++) {
        const hitTime = time + s * subDur;
        const motion = state.motionEnabled ? step.motion : undefined;
        this.schedulePartHit(ctx, part, state, hitTime, step.accent && s === 0, motion);
      }
    }
  }

  private schedulePartHit(
    ctx: AudioContext,
    part: VolcaPart,
    state: VolcaDrumState,
    time: number,
    accent: boolean,
    motion?: Partial<Record<'pitch' | 'modAmount' | 'egRelease' | 'send' | 'wgTune', number>>,
  ) {
    if (!this.compressor || !this.wgInput) return;

    // Choke: silence active choked voices when a choked part triggers
    if (part.choke) {
      for (const v of this.activeVoices) {
        if (v.choke) v.stopAt(time);
      }
      this.activeVoices = this.activeVoices.filter((v) => !v.choke);
    }

    const partBus = ctx.createGain();
    const gainScale = (0.35 + (part.gain / 100) * 0.95) * (accent ? 1.32 : 1.0);
    partBus.gain.setValueAtTime(gainScale, time);

    const shaper = ctx.createWaveShaper();
    shaper.curve = makePartShaperCurve(part.bit, part.fold, part.drive);
    shaper.oversample = '2x';

    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(part.pan / 50, time);

    partBus.connect(shaper);
    shaper.connect(panner);
    panner.connect(this.compressor);

    const sendLevel = motion?.send ?? part.send;
    if (sendLevel > 0) {
      const sendGain = ctx.createGain();
      sendGain.gain.setValueAtTime((sendLevel / 100) * 0.85, time);
      shaper.connect(sendGain);
      sendGain.connect(this.wgInput);
    }

    let maxStop = time + 0.05;
    for (const rawLayer of part.layers) {
      if (rawLayer.level <= 0) continue;
      const layer: VolcaLayerParams = motion
        ? {
            ...rawLayer,
            pitch: motion.pitch ?? rawLayer.pitch,
            modAmount: motion.modAmount ?? rawLayer.modAmount,
            egRelease: motion.egRelease ?? rawLayer.egRelease,
          }
        : rawLayer;
      const stopTime = this.scheduleLayer(ctx, layer, partBus, time, accent);
      if (stopTime > maxStop) maxStop = stopTime;
    }

    const handle: VoiceHandle = {
      partId: part.id,
      choke: part.choke,
      gain: partBus,
      stopAt: (t: number) => {
        try {
          partBus.gain.cancelScheduledValues(t);
          partBus.gain.setTargetAtTime(0.0001, t, 0.008);
        } catch {
          // ignore
        }
      },
    };
    this.activeVoices.push(handle);

    const cleanupDelay = Math.max(80, (maxStop - ctx.currentTime) * 1000 + 80);
    window.setTimeout(() => {
      this.activeVoices = this.activeVoices.filter((v) => v !== handle);
      try {
        partBus.disconnect();
        shaper.disconnect();
        panner.disconnect();
      } catch {
        // ignore
      }
    }, cleanupDelay);

    void state;
  }

  private scheduleLayer(
    ctx: AudioContext,
    layer: VolcaLayerParams,
    destination: AudioNode,
    time: number,
    accent: boolean,
  ): number {
    const baseFreq = pitchToFreq(layer.pitch);
    const attack = 0.002 + (layer.egAttack / 100) * 0.18;
    const release = 0.025 + Math.pow(layer.egRelease / 100, 1.65) * 0.88;
    const end = time + attack + release;
    const peak = (layer.level / 100) * (accent ? 0.58 : 0.45);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    if (layer.egType === 'ATK') {
      env.gain.linearRampToValueAtTime(peak * 1.15, time + attack * 0.6);
      env.gain.exponentialRampToValueAtTime(0.0008, end);
    } else if (layer.egType === 'LIN') {
      env.gain.linearRampToValueAtTime(peak, time + attack);
      env.gain.linearRampToValueAtTime(0.0001, end);
    } else {
      env.gain.linearRampToValueAtTime(peak, time + attack);
      env.gain.exponentialRampToValueAtTime(0.0008, end);
    }
    env.connect(destination);

    if (layer.src === 'SIN' || layer.src === 'SAW') {
      const osc = ctx.createOscillator();
      osc.type = layer.src === 'SIN' ? 'sine' : 'sawtooth';
      osc.frequency.setValueAtTime(baseFreq, time);

      if (layer.modAmount > 1) {
        if (layer.modType === 'RISE') {
          const mult = 1 + (layer.modAmount / 100) * 7.5;
          const sweepDur = Math.max(0.012, 0.24 - (layer.modRate / 100) * 0.22);
          osc.frequency.setValueAtTime(Math.min(12000, baseFreq * mult), time);
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, baseFreq), time + sweepDur);
        } else if (layer.modType === 'SIN') {
          const modOsc = ctx.createOscillator();
          const modGain = ctx.createGain();
          modOsc.type = 'sine';
          modOsc.frequency.setValueAtTime(12 + (layer.modRate / 100) * 950, time);
          modGain.gain.setValueAtTime(baseFreq * (layer.modAmount / 100) * 2.8, time);
          modGain.gain.exponentialRampToValueAtTime(1, end);
          modOsc.connect(modGain);
          modGain.connect(osc.frequency);
          modOsc.start(time);
          modOsc.stop(end + 0.02);
        } else {
          // RND: metallic inharmonic FM burst
          const modOsc = ctx.createOscillator();
          const modGain = ctx.createGain();
          modOsc.type = 'square';
          modOsc.frequency.setValueAtTime(baseFreq * (1.41 + (layer.modRate / 100) * 4.7), time);
          modGain.gain.setValueAtTime(baseFreq * (layer.modAmount / 100) * 3.5, time);
          modGain.gain.exponentialRampToValueAtTime(1, end);
          modOsc.connect(modGain);
          modGain.connect(osc.frequency);
          modOsc.start(time);
          modOsc.stop(end + 0.02);
        }
      }

      osc.connect(env);
      osc.start(time);
      osc.stop(end + 0.02);
    } else if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      noise.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = layer.src === 'HPF' ? 'highpass' : layer.src === 'LPF' ? 'lowpass' : 'bandpass';
      const fBase = Math.max(120, Math.min(14000, baseFreq * 3.2));
      filter.frequency.setValueAtTime(fBase, time);
      filter.Q.value = layer.src === 'BPF' ? 3.8 : 1.4;

      if (layer.modAmount > 1) {
        const sweepDur = Math.max(0.018, 0.25 - (layer.modRate / 100) * 0.22);
        const startCut = Math.min(15000, fBase * (1 + (layer.modAmount / 100) * 3.2));
        filter.frequency.setValueAtTime(startCut, time);
        filter.frequency.exponentialRampToValueAtTime(Math.max(100, fBase), time + sweepDur);
      }

      noise.connect(filter);
      filter.connect(env);
      noise.start(time, Math.random() * 0.5);
      noise.stop(end + 0.02);
    }

    return end;
  }
}
