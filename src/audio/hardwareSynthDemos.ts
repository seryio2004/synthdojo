import type { HardwareControl } from '../core/hardwareGuides';

export type HardwareDemoFamily = 'fm' | 'wavetable' | 'poly' | 'sh101';

export function hardwareDemoFamily(controlId: string): HardwareDemoFamily | undefined {
  if (controlId.startsWith('fm1-')) return 'fm';
  if (controlId.startsWith('mf-')) return 'wavetable';
  if (controlId.startsWith('mxd-')) return 'poly';
  if (controlId.startsWith('s1-')) return 'sh101';
}

/** Educational timbres, not models or recordings of these instruments. All paths
 * (including echoes) pass through output, so Stop also silences effect tails. */
export function scheduleSynthDemo(ctx: AudioContext, output: GainNode, control: HardwareControl) {
  const family = hardwareDemoFamily(control.id);
  const nodes: AudioNode[] = [];
  const track = <T extends AudioNode>(node: T): T => { nodes.push(node); return node; };
  const start = ctx.currentTime + 0.02;
  let duration = 3.4;

  const voice = (frequency: number, time: number, length: number, wave: OscillatorType, peak: number, attack = 0.008) => {
    const osc = track(ctx.createOscillator());
    const amp = track(ctx.createGain());
    const filter = track(ctx.createBiquadFilter());
    osc.type = wave;
    osc.frequency.setValueAtTime(frequency, time);
    amp.gain.setValueAtTime(0, time);
    amp.gain.linearRampToValueAtTime(peak, time + attack);
    amp.gain.exponentialRampToValueAtTime(0.001, time + length);
    filter.type = 'lowpass';
    filter.frequency.value = 12000;
    osc.connect(filter).connect(amp).connect(output);
    osc.start(time);
    osc.stop(time + length + 0.02);
    return { osc, amp, filter };
  };

  if (family === 'fm') {
    const metallic = /algorithm|knob2|edit/.test(control.id);
    for (let i = 0; i < 4; i++) {
      const time = start + i * 0.48;
      const frequency = [440, 554.37, 659.25, 880][i];
      const length = control.id === 'fm1-env' ? 0.5 + i * 0.25 : 1.3;
      const { osc } = voice(frequency, time, length, 'sine', 0.3);
      const mod = track(ctx.createOscillator());
      const index = track(ctx.createGain());
      mod.type = 'sine';
      mod.frequency.value = frequency * (metallic ? 3.51 : 2);
      index.gain.setValueAtTime(frequency * (1.2 + i * 0.8), time);
      index.gain.exponentialRampToValueAtTime(1, time + length);
      mod.connect(index).connect(osc.frequency);
      mod.start(time);
      mod.stop(time + length + 0.02);
    }
  } else if (family === 'wavetable') {
    duration = 3.8;
    // Two tables with different harmonic spectra, scanned with a crossfade.
    const real = new Float32Array(17);
    const soft = new Float32Array(17);
    const bright = new Float32Array(17);
    soft[1] = 1; soft[2] = 0.15; soft[3] = 0.08;
    for (let n = 1; n < bright.length; n++) bright[n] = (n % 3 === 0 ? 0.2 : 1) / n;
    const tables = [ctx.createPeriodicWave(real, soft), ctx.createPeriodicWave(real, bright)];
    const filter = track(ctx.createBiquadFilter());
    filter.type = 'lowpass';
    filter.Q.value = /cutoff|resonance/.test(control.id) ? 5 : 1;
    filter.frequency.setValueAtTime(350, start);
    filter.frequency.exponentialRampToValueAtTime(5500, start + 1.5);
    filter.frequency.exponentialRampToValueAtTime(400, start + 3.2);
    filter.connect(output);
    tables.forEach((table, i) => {
      const { osc, amp, filter: prefilter } = voice(220, start, 3.4, 'sine', 0.3, control.id === 'mf-attack' ? 0.7 : 0.04);
      osc.setPeriodicWave(table);
      amp.disconnect();
      const scan = track(ctx.createGain());
      scan.gain.setValueAtTime(i === 0 ? 1 : 0, start);
      scan.gain.linearRampToValueAtTime(i === 0 ? 0 : 1, start + 1.5);
      scan.gain.linearRampToValueAtTime(i === 0 ? 1 : 0, start + 3.2);
      prefilter.frequency.value = 15000;
      amp.connect(scan).connect(filter);
      if (/matrix|lfo/.test(control.id)) {
        const lfo = track(ctx.createOscillator());
        const depth = track(ctx.createGain());
        lfo.frequency.value = 2;
        depth.gain.value = 12;
        lfo.connect(depth).connect(osc.detune);
        lfo.start(start); lfo.stop(start + 3.4);
      }
    });
  } else if (family === 'poly') {
    duration = 4;
    const pad = /attack|release|fx|voice/.test(control.id);
    const chords = [[130.81, 164.81, 196, 246.94], [146.83, 174.61, 220, 261.63]];
    chords.forEach((chord, i) => chord.forEach(frequency => {
      for (const detune of [-6, 6]) {
        const time = start + i * 1.5;
        const { osc, amp, filter } = voice(frequency, time, pad ? 2 : 0.9, 'sawtooth', 0.075, pad ? 0.45 : 0.025);
        osc.detune.value = detune;
        filter.Q.value = control.id === 'mxd-resonance' ? 4 : 0.7;
        filter.frequency.setValueAtTime(pad ? 600 : 3500, time);
        filter.frequency.exponentialRampToValueAtTime(pad ? 2600 : 600, time + (pad ? 1 : 0.6));
        if (/fx/.test(control.id)) addEcho(amp, 0.23, 0.2);
      }
    }));
  } else if (family === 'sh101') {
    duration = 3;
    for (let i = 0; i < 8; i++) {
      const time = start + i * 0.26;
      const frequency = [82.41, 82.41, 123.47, 110, 82.41, 164.81, 110, 123.47][i];
      const { osc, amp, filter } = voice(frequency, time, 0.24, 'sawtooth', 0.4);
      filter.Q.value = 10;
      filter.frequency.setValueAtTime(400 + i * 380, time);
      filter.frequency.exponentialRampToValueAtTime(120, time + (control.id === 's1-decay' ? 0.08 + i * 0.02 : 0.22));
      if (/draw|chop/.test(control.id)) {
        const real = new Float32Array(13);
        const imag = Float32Array.from([0, 1, 0.4, 0, 0.3, 0, 0.2, 0.1, 0, 0.15, 0, 0.1, 0]);
        osc.setPeriodicWave(ctx.createPeriodicWave(real, imag));
      }
      if (control.id === 's1-lfo-rate') {
        const lfo = track(ctx.createOscillator());
        const depth = track(ctx.createGain());
        lfo.frequency.value = 6; depth.gain.value = 15;
        lfo.connect(depth).connect(osc.detune);
        lfo.start(time); lfo.stop(time + 0.26);
      }
      if (control.id === 's1-delay') addEcho(amp, 0.21, 0.35);
    }
  }

  function addEcho(source: AudioNode, seconds: number, level: number) {
    for (let tap = 1; tap <= 2; tap++) {
      const delay = track(ctx.createDelay(1));
      const wet = track(ctx.createGain());
      delay.delayTime.value = seconds * tap;
      wet.gain.value = level / tap;
      source.connect(delay).connect(wet).connect(output);
    }
  }

  return {
    duration,
    cleanup: () => { nodes.forEach(node => node.disconnect()); },
  };
}
