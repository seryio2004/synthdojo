import type { SynthPatch } from './patch';
import type { PatchSection } from './scoring';

export type MidiProfileId = 'akai-mpk-mini-mk2' | 'generic';
export const MIDI_PROFILES = [
  { id: 'akai-mpk-mini-mk2', name: 'Akai MPK Mini Mk2' },
  { id: 'generic', name: 'MIDI Genérico' },
] as const;
export const AKAI_KNOBS = [
  { param: 'filterCutoff', label: 'Cutoff', min: 60, max: 14000, section: 'filter', unit: 'Hz', log: true },
  { param: 'filterResonance', label: 'Resonancia / Resonance', min: 0.5, max: 18, section: 'filter', unit: 'Q' },
  { param: 'filterEnvAmount', label: 'Env. filtro / Filter env.', min: 0, max: 8000, section: 'filter', unit: 'Hz' },
  { param: 'lfoRate', label: 'LFO Rate', min: 0.1, max: 14, section: 'modulation', unit: 'Hz' },
  { param: 'lfoDepth', label: 'LFO Depth', min: 0, max: 1, section: 'modulation', unit: '' },
  { param: 'attack', label: 'Attack', min: 0.005, max: 2, section: 'envelope', unit: 's' },
  { param: 'release', label: 'Release', min: 0.02, max: 3, section: 'envelope', unit: 's' },
  { param: 'drive', label: 'Drive', min: 0, max: 1, section: 'fx', unit: '' },
] as const;
export type MidiPatchParam = typeof AKAI_KNOBS[number]['param'];
export function detectMidiProfile(name: string): MidiProfileId {
  return /mpk\s*mini|akai/i.test(name) ? 'akai-mpk-mini-mk2' : 'generic';
}
export function mapControlChange(profile: MidiProfileId, cc: number, value: number, sections?: readonly PatchSection[]) {
  const index = cc >= 70 && cc <= 77 ? cc - 70 : cc - 1;
  const knob = profile === 'generic' ? (cc === 1 ? AKAI_KNOBS[4] : undefined) : AKAI_KNOBS[index];
  if (!knob || (sections && !sections.includes(knob.section))) return null;
  const t = Math.max(0, Math.min(127, value)) / 127;
  const amount = t === 0 ? knob.min : t === 1 ? knob.max
    : 'log' in knob && knob.log ? knob.min * (knob.max / knob.min) ** t : knob.min + (knob.max - knob.min) * t;
  return { param: knob.param, value: amount } satisfies { param: keyof SynthPatch; value: number };
}
export type MidiMessage =
  | { type: 'noteOn' | 'noteOff'; channel: number; note: number; velocity: number }
  | { type: 'controlChange'; channel: number; controller: number; value: number }
  | { type: 'pitchBend'; channel: number; value: number };
export function parseMidiMessage(data: ArrayLike<number>): MidiMessage | null {
  if (data.length !== 3) return null;
  const [status, a, b] = Array.from(data);
  if (![status, a, b].every(Number.isInteger) || status < 0x80 || status > 0xef || a < 0 || a > 127 || b < 0 || b > 127) return null;
  const command = status & 0xf0;
  const channel = status & 0x0f;
  if (command === 0x80 || command === 0x90) return { type: command === 0x90 && b > 0 ? 'noteOn' : 'noteOff', channel, note: a, velocity: b };
  if (command === 0xb0) return { type: 'controlChange', channel, controller: a, value: b };
  if (command === 0xe0) {
    const raw = a + (b << 7) - 8192;
    return { type: 'pitchBend', channel, value: raw / (raw < 0 ? 8192 : 8191) };
  }
  return null;
}
