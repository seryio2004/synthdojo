import type { HardwareControl } from '../core/hardwareGuides';

export type HardwareDemoFamily = 'fm' | 'wavetable' | 'poly' | 'sh101' | 'op1' | 'crave' | 'ct' | 'electribe';

export function hardwareDemoFamily(controlId: string): HardwareDemoFamily | undefined {
  if (controlId.startsWith('fm1-')) return 'fm';
  if (controlId.startsWith('mf-')) return 'wavetable';
  if (controlId.startsWith('mxd-')) return 'poly';
  if (controlId.startsWith('s1-')) return 'sh101';
  if (controlId.startsWith('op1-')) return 'op1';
  if (controlId.startsWith('crv-')) return 'crave';
  if (controlId.startsWith('ct-')) return 'ct';
  if (controlId.startsWith('elc-')) return 'electribe';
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
  } else if (family === 'op1') {
    duration = 3.8;
    const tape = /modes|t1-t4|transport|shift/.test(control.id);
    const notes = [220, 246.94, 293.66, 329.63, 293.66, 246.94, 329.63, 440];
    notes.forEach((frequency, i) => {
      const time = start + i * 0.4;
      const wave: OscillatorType = /screen|blue/.test(control.id) ? 'triangle'
        : /ochre|gray|orange|keyboard/.test(control.id) ? 'sawtooth' : 'square';
      const { osc, amp, filter } = voice(frequency / 2, time, tape ? 0.5 : 0.36, wave, 0.24, 0.015);
      filter.Q.value = /orange|gray|mixer/.test(control.id) ? 5 : 1.4;
      filter.frequency.setValueAtTime(/blue|ochre|synth|drum/.test(control.id) ? 420 : 900, time);
      filter.frequency.exponentialRampToValueAtTime(/screen|shift|sequencer|keys/.test(control.id) ? 2600 : 1200, time + 0.3);
      if (/orange|t1-t4|tape|lift|drop|split|mixer/.test(control.id)) addEcho(amp, 0.19, 0.28);
      if (control.id === 'op1-orange' || control.id === 'op1-gray') {
        const lfo = track(ctx.createOscillator());
        const depth = track(ctx.createGain());
        lfo.frequency.value = 5.5; depth.gain.value = 14;
        lfo.connect(depth).connect(osc.detune);
        lfo.start(time); lfo.stop(time + 0.38);
      }
    });
  } else if (family === 'crave') {
    duration = 3.5;
    const acid = [55, 55, 65.41, 73.42, 55, 82.41, 65.41, 73.42];
    const pulse = /shape|pw|mix/.test(control.id);
    acid.forEach((frequency, i) => {
      const time = start + i * 0.38;
      const { osc, amp, filter } = voice(frequency, time, 0.34, pulse ? 'square' : 'sawtooth', 0.36, /attack/.test(control.id) ? 0.06 : 0.005);
      osc.detune.value = control.id === 'crv-vco' ? -7 : 0;
      filter.type = control.id === 'crv-vcf-mode' ? 'highpass' : 'lowpass';
      filter.Q.value = /resonance|cutoff|vcf/.test(control.id) ? 12 : 6;
      const base = /attack|decay|sustain/.test(control.id) ? 180 : control.id === 'crv-cutoff' ? 320 : 420;
      const peak = /cutoff|vcf/.test(control.id) ? 2200 : control.id === 'crv-resonance' ? 1400 : 900;
      filter.frequency.setValueAtTime(base, time);
      filter.frequency.exponentialRampToValueAtTime(peak, time + 0.04);
      filter.frequency.exponentialRampToValueAtTime(120, time + 0.3);
      if (/lfo|mod|transport|glide/.test(control.id)) {
        const lfo = track(ctx.createOscillator());
        const depth = track(ctx.createGain());
        lfo.type = /lfo-shape/.test(control.id) ? 'square' : /lfo/.test(control.id) ? 'triangle' : 'sine';
        lfo.frequency.value = /lfo/.test(control.id) ? 3 : 6;
        depth.gain.value = 180;
        lfo.connect(depth).connect(filter.frequency);
        lfo.start(time); lfo.stop(time + 0.34);
      }
      if (/transport|sequencer|tempo|arp|seq-edit/.test(control.id)) addEcho(amp, 0.24, 0.18);
    });
  } else if (family === 'ct') {
    duration = 3.4;
    for (let i = 0; i < 8; i++) {
      const time = start + i * 0.38;
      if (/tracks|pads|play|rec|drum|patterns|gate|velocity/.test(control.id) && i % 2 === 0) {
        const { osc, amp, filter } = voice(48 + (i % 4 === 0 ? 0 : 10), time, 0.18, 'sine', 0.5, 0.002);
        osc.frequency.exponentialRampToValueAtTime(34, time + 0.12);
        filter.frequency.value = 300;
        amp.gain.setValueAtTime(0.5, time);
      } else if (/tracks|pads|play|rec|drum|patterns|gate|velocity/.test(control.id) && i % 2 === 1) {
        const { osc } = voice(1900, time, 0.06, 'square', 0.14, 0.001);
        osc.frequency.exponentialRampToValueAtTime(700, time + 0.05);
      }
      const frequency = [220, 261.63, 329.63, 293.66][i % 4];
      const { osc, amp, filter } = voice(frequency, time, 0.3, /osc|macro-2/.test(control.id) ? 'square' : 'sawtooth', 0.14, /macro-3/.test(control.id) ? 0.06 : 0.01);
      filter.Q.value = /resonance|filter|macro-4/.test(control.id) ? 9 : 3;
      filter.frequency.setValueAtTime(/filter|master-filter|volume|macro-4/.test(control.id) ? 500 : 1100, time);
      filter.frequency.exponentialRampToValueAtTime(/filter|fx|master-filter|macro-4/.test(control.id) ? 2400 : 900, time + 0.2);
      if (/fx|master-filter|volume|mixer/.test(control.id)) addEcho(amp, 0.22, 0.22);
      if (/filter|resonance|macro-7/.test(control.id)) {
        const lfo = track(ctx.createOscillator());
        const depth = track(ctx.createGain());
        lfo.frequency.value = 2.5; depth.gain.value = 120;
        lfo.connect(depth).connect(osc.detune);
        lfo.start(time); lfo.stop(time + 0.3);
      }
    }
  } else if (family === 'electribe') {
    duration = 3.5;
    const bass = [55, 55, 110, 65.41, 55, 82.41, 73.42, 65.41];
    for (let i = 0; i < 8; i++) {
      const time = start + i * 0.38;
      if (i % 2 === 0) {
        const { osc, filter } = voice(52, time, 0.2, 'sine', 0.52, 0.002);
        osc.frequency.exponentialRampToValueAtTime(34, time + 0.14);
        filter.frequency.value = 260;
      } else {
        const { osc } = voice(2400, time, 0.055, 'square', 0.12, 0.001);
        osc.frequency.exponentialRampToValueAtTime(900, time + 0.05);
      }
      const { amp, filter } = voice(bass[i], time, 0.3, /osc|pitch/.test(control.id) ? 'square' : 'sawtooth', 0.22, /attack/.test(control.id) ? 0.06 : 0.008);
      filter.type = /filter-mode/.test(control.id) ? 'bandpass' : 'lowpass';
      filter.Q.value = /cutoff|resonance|eg-int|touch/.test(control.id) ? 10 : 4;
      filter.frequency.setValueAtTime(/cutoff|eg-int/.test(control.id) ? 320 : 800, time);
      filter.frequency.exponentialRampToValueAtTime(/cutoff|resonance|touch|ifx|mfx/.test(control.id) ? 2600 : 1200, time + 0.18);
      if (/touch|mfx|ifx|jump|transport/.test(control.id)) addEcho(amp, 0.19, 0.28);
      if (/mod|touch/.test(control.id)) {
        const lfo = track(ctx.createOscillator());
        const depth = track(ctx.createGain());
        lfo.frequency.value = 4; depth.gain.value = 160;
        lfo.connect(depth).connect(filter.frequency);
        lfo.start(time); lfo.stop(time + 0.3);
      }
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
