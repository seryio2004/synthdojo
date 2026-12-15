import type { HardwareControl } from '../core/hardwareGuides';
import { hardwareDemoFamily, scheduleSynthDemo } from './hardwareSynthDemos';

let context: AudioContext | undefined;
let active: GainNode | undefined;

export function stopHardwareDemo() {
  if (!context || !active) return;
  active.gain.cancelScheduledValues(context.currentTime);
  active.gain.setTargetAtTime(0, context.currentTime, 0.015);
  active = undefined;
}

/** Illustrative synthesized examples, rather than recordings of the hardware. */
export async function playHardwareDemo(control: HardwareControl): Promise<void> {
  context ??= new AudioContext();
  await context.resume();
  stopHardwareDemo();
  const ctx = context;
  const output = ctx.createGain();
  output.gain.value = 0.22;
  output.connect(ctx.destination);
  active = output;
  if (hardwareDemoFamily(control.id)) {
    const demo = scheduleSynthDemo(ctx, output, control);
    try {
      await new Promise<void>(resolve => window.setTimeout(resolve, demo.duration * 1000));
    } finally {
      demo.cleanup();
      output.disconnect();
      if (active === output) active = undefined;
    }
    return;
  }
  const key = `${control.id} ${control.label}`.toLowerCase();
  const resonator = /waveguide|send|comb|reso|fx/.test(key);
  const acid = /td3|slide|accent/.test(key);
  const distortion = /dist|drive|param|encoders/.test(key);
  const filterDemo = /cutoff|fltr|envmod|knobs/.test(key);
  const delay = ctx.createDelay(1);
  const feedback = ctx.createGain();
  delay.delayTime.value = /waveguide|comb|reso/.test(key) ? 1 / 147 : 0.18;
  feedback.gain.value = 0.68;
  if (resonator) {
    output.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(ctx.destination);
  }
  const start = ctx.currentTime + 0.02;
  for (let i = 0; i < 8; i++) {
    const time = start + i * 0.23;
    const osc = ctx.createOscillator();
    const envelope = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const drive = ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let n = 0; n < curve.length; n++) {
      const x = n * 2 / (curve.length - 1) - 1;
      curve[n] = Math.tanh(x * (distortion && i >= 4 ? 8 : 1));
    }
    drive.curve = curve;
    osc.type = acid || filterDemo ? 'sawtooth' : /mod/.test(key) ? 'triangle' : 'sine';
    const pitch = [110, 110, 165, 146.83, 110, 220, 165, 146.83][i];
    osc.frequency.setValueAtTime(acid ? pitch : pitch * 2, time);
    if (acid && i % 2) osc.frequency.exponentialRampToValueAtTime(pitch * 2, time + 0.17);
    if (/pitch|parts|eg/.test(key)) osc.frequency.exponentialRampToValueAtTime(55, time + 0.15);
    filter.type = 'lowpass';
    filter.Q.value = acid || filterDemo ? 9 : 0.7;
    filter.frequency.setValueAtTime(i < 4 ? 500 : 3500, time);
    filter.frequency.exponentialRampToValueAtTime(180, time + 0.2);
    envelope.gain.setValueAtTime(0, time);
    envelope.gain.linearRampToValueAtTime(acid && i % 3 === 0 ? 0.7 : 0.4, time + 0.008);
    envelope.gain.exponentialRampToValueAtTime(0.001, time + 0.21);
    osc.connect(filter).connect(drive).connect(envelope).connect(output);
    osc.start(time);
    osc.stop(time + 0.22);
    osc.onended = () => { osc.disconnect(); filter.disconnect(); drive.disconnect(); envelope.disconnect(); };
  }
  await new Promise<void>((resolve) => window.setTimeout(resolve, 2700));
  output.disconnect();
  delay.disconnect();
  feedback.disconnect();
  if (active === output) active = undefined;
}
