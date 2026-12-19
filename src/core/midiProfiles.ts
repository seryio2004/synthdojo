import type { SynthPatch } from './patch';
import type { PatchSection } from './scoring';

export type MidiProfileId = 'akai-mpk-mini-mk2' | 'akai-mpd218' | 'generic';
export const MIDI_PROFILES = [
  { id: 'akai-mpk-mini-mk2', name: 'Akai MPK Mini Mk2' },
  { id: 'akai-mpd218', name: 'Akai MPD218 · Sampler / secuenciador' },
  { id: 'generic', name: 'MIDI Genérico' },
] as const;

export type MidiPatchChange = {
  [K in keyof SynthPatch]: { param: K; value: SynthPatch[K] };
}[keyof SynthPatch];

type NumericParam = Extract<MidiPatchChange, { value: number }>['param'];
type ChoiceParam = Exclude<keyof SynthPatch, NumericParam>;

type NumericKnob = {
  param: NumericParam;
  label: string;
  section: PatchSection;
  min: number;
  max: number;
  curve?: 'log' | 'integer';
};

type ChoiceKnob = {
  label: string;
  section: PatchSection;
  choices: Extract<MidiPatchChange, { value: string }>[];
};

function numericKnob(param: NumericParam, label: string, section: PatchSection, min: number, max: number, curve?: NumericKnob['curve']): NumericKnob {
  return { param, label, section, min, max, curve };
}

const WAVES = ['sine', 'triangle', 'sawtooth', 'square'] as const;

function choiceKnob<K extends ChoiceParam>(param: K, label: string, section: PatchSection, values: readonly SynthPatch[K][]): ChoiceKnob {
  return { label, section, choices: values.map((value) => ({ param, value }) as ChoiceKnob['choices'][number]) };
}

const cutoff = numericKnob('filterCutoff', 'Cutoff', 'filter', 60, 14000, 'log');
const resonance = numericKnob('filterResonance', 'Resonance', 'filter', 0.5, 18);
const depth = numericKnob('lfoDepth', 'LFO Depth', 'modulation', 0, 1);
const drive = numericKnob('drive', 'Drive', 'fx', 0, 1);
const delay = numericKnob('delayMix', 'Delay', 'fx', 0, 0.6);

const choices = [
  choiceKnob('osc1Wave', 'OSC 1 Wave', 'osc', WAVES),
  choiceKnob('osc2Wave', 'OSC 2 Wave', 'osc', WAVES),
  choiceKnob('filterType', 'Filter Type', 'filter', ['lowpass', 'highpass', 'bandpass']),
  choiceKnob('lfoTarget', 'LFO Target', 'modulation', ['cutoff', 'pitch', 'amp']),
];

const filterType = choices[2];
const lfoTarget = choices[3];

/**
 * Knob pages: each page gives K1–K8 a set of parameters. The top row (K1–K4) and the bottom row (K5–K8)
 * each hold one synth module, so a page reads like the panel. Page n is also PROG n on the Akai.
 */
export const AKAI_BANKS = [
  { id: 'a', es: 'Filtro y envolvente', en: 'Filter and envelope', knobs: [
    cutoff, resonance,
    numericKnob('filterEnvAmount', 'Filter Env', 'filter', 0, 8000),
    filterType,
    numericKnob('attack', 'Attack', 'envelope', 0.005, 2, 'log'),
    numericKnob('decay', 'Decay', 'envelope', 0.02, 2.5, 'log'),
    numericKnob('sustain', 'Sustain', 'envelope', 0, 1),
    numericKnob('release', 'Release', 'envelope', 0.02, 3),
  ] },
  { id: 'b', es: 'Osciladores', en: 'Oscillators', knobs: [
    choices[0],
    numericKnob('osc1Octave', 'OSC 1 Octave', 'osc', -2, 2, 'integer'),
    choices[1],
    numericKnob('osc2Mix', 'OSC 2 Mix', 'osc', 0, 1),
    numericKnob('osc2Semi', 'Semitones', 'osc', -12, 12, 'integer'),
    numericKnob('osc2Detune', 'Detune', 'osc', -50, 50, 'integer'),
    numericKnob('subLevel', 'Sub −1 Oct', 'osc', 0, 1),
    cutoff,
  ] },
  { id: 'c', es: 'LFO y efectos', en: 'LFO and effects', knobs: [
    numericKnob('lfoRate', 'LFO Rate', 'modulation', 0.1, 14),
    depth,
    lfoTarget,
    numericKnob('filterEnvAmount', 'Filter Env', 'filter', 0, 8000),
    drive, delay, resonance, cutoff,
  ] },
] as const;

const KNOB_CAPTIONS: Record<string, [es: string, en: string]> = {
  filterCutoff: ['Corte', 'Cutoff'],
  filterResonance: ['Resonancia', 'Resonance'],
  filterEnvAmount: ['Env. filtro', 'Filter env'],
  lfoRate: ['Vel. LFO', 'LFO rate'],
  lfoDepth: ['Prof. LFO', 'LFO depth'],
  attack: ['Ataque', 'Attack'],
  release: ['Release', 'Release'],
  drive: ['Drive', 'Drive'],
  osc1Octave: ['Octava OSC 1', 'OSC 1 oct'],
  osc2Mix: ['Mezcla OSC 2', 'OSC 2 mix'],
  osc2Detune: ['Detune', 'Detune'],
  osc2Semi: ['Semitonos', 'Semitones'],
  subLevel: ['Sub', 'Sub'],
  decay: ['Decay', 'Decay'],
  sustain: ['Sustain', 'Sustain'],
  delayMix: ['Delay', 'Delay'],
  osc1Wave: ['Onda OSC 1', 'OSC 1 wave'],
  osc2Wave: ['Onda OSC 2', 'OSC 2 wave'],
  filterType: ['Tipo filtro', 'Filter type'],
  lfoTarget: ['Destino LFO', 'LFO target'],
};

/** Short on-screen name of what a knob controls. */
export function knobCaption(knob: NumericKnob | ChoiceKnob, locale: 'es' | 'en'): string {
  const param = 'choices' in knob ? knob.choices[0]?.param : knob.param;
  const entry = param ? KNOB_CAPTIONS[param] : undefined;
  if (!entry) return knob.label;
  return locale === 'en' ? entry[1] : entry[0];
}

export type AkaiBank = typeof AKAI_BANKS[number]['id'];

export const AKAI_KNOB_PROGRAMS = {
  '1': [1, 2, 3, 4, 5, 6, 7, 8],
  '2': [20, 21, 22, 23, 16, 17, 18, 19],
  '3': [20, 21, 22, 23, 24, 25, 26, 27],
  '4': [20, 21, 22, 23, 24, 25, 26, 27],
} as const;
export type AkaiKnobProgram = keyof typeof AKAI_KNOB_PROGRAMS;
export const AKAI_KNOB_ALIAS_CC = 70;

export function normalizeAkaiKnobController(program: AkaiKnobProgram, controller: number, channel: number): number {
  // Factory knobs use MIDI channel 1, while pads in Programs 2–4 use channel 10.
  const controllers: readonly number[] = AKAI_KNOB_PROGRAMS[program];
  const index = controllers.indexOf(controller);
  return channel === 0 && index >= 0 ? AKAI_KNOB_ALIAS_CC + index : controller;
}

export const AKAI_PAD_CC = 20;
export const AKAI_PAD_ACTIONS = [
  { type: 'bank', direction: -1 },
  { type: 'bank', direction: 1 },
  ...choices.flatMap(({ label, section, choices }) => choices.map((change) => ({
    type: 'patch' as const, label, section, change,
  }))),
] as const;

export const AKAI_SEQUENCE_NOTES = Array.from({ length: 16 }, (_, index) => ({ note: 36 + index, channel: 9 }));
export type PadNote = typeof AKAI_SEQUENCE_NOTES[number];

export function detectMidiProfile(name: string): MidiProfileId {
  if (/mpd\s*-?\s*218/i.test(name)) return 'akai-mpd218';
  return /mpk\s*mini|akai/i.test(name) ? 'akai-mpk-mini-mk2' : 'generic';
}

export function mapControlChange(
  profile: MidiProfileId, cc: number, value: number, sections?: readonly PatchSection[], bank: AkaiBank = 'a',
): MidiPatchChange | null {
  const aliasIndex = cc - AKAI_KNOB_ALIAS_CC;
  const index = aliasIndex >= 0 && aliasIndex < 8 ? aliasIndex : cc - 1;
  const knob = profile === 'generic' ? (cc === 1 ? depth : undefined)
    : cc === 16 ? depth : AKAI_BANKS.find((item) => item.id === bank)?.knobs[index];
  if (!knob || (sections && !sections.includes(knob.section))) return null;

  const t = Math.max(0, Math.min(127, value)) / 127;
  if ('choices' in knob) return knob.choices[Math.round(t * (knob.choices.length - 1))];
  const amount = t === 0 ? knob.min : t === 1 ? knob.max
    : knob.curve === 'log' ? knob.min * (knob.max / knob.min) ** t
    : knob.min + (knob.max - knob.min) * t;
  return { param: knob.param, value: knob.curve === 'integer' ? (Math.round(amount) || 0) : amount };
}

export function getKnobPosition(knob: NumericKnob | ChoiceKnob, patch: SynthPatch) {
  if ('choices' in knob) {
    return {
      max: knob.choices.length - 1,
      value: Math.max(0, knob.choices.findIndex(({ param, value }) => patch[param] === value)),
    };
  }
  const value = Math.max(knob.min, Math.min(knob.max, patch[knob.param]));
  if (knob.curve === 'integer') return { max: knob.max - knob.min, value: value - knob.min };
  const position = knob.curve === 'log' ? Math.log(value / knob.min) / Math.log(knob.max / knob.min)
    : (value - knob.min) / (knob.max - knob.min);
  return { max: 127, value: Math.round(position * 127) };
}

export type MidiMessage =
  | { type: 'noteOn' | 'noteOff'; channel: number; note: number; velocity: number }
  | { type: 'controlChange'; channel: number; controller: number; value: number }
  | { type: 'programChange'; channel: number; program: number }
  | { type: 'pitchBend'; channel: number; value: number };

export function parseMidiMessage(data: ArrayLike<number>): MidiMessage | null {
  const [status, a, b] = Array.from(data);
  if (!Number.isInteger(status) || status < 0x80 || status > 0xef || !Number.isInteger(a) || a < 0 || a > 127) return null;
  const command = status & 0xf0;
  const channel = status & 0x0f;
  if (command === 0xc0) return data.length === 2 ? { type: 'programChange', channel, program: a } : null;
  if (data.length !== 3 || !Number.isInteger(b) || b < 0 || b > 127) return null;
  if (command === 0x80 || command === 0x90) return { type: command === 0x90 && b > 0 ? 'noteOn' : 'noteOff', channel, note: a, velocity: b };
  if (command === 0xb0) return { type: 'controlChange', channel, controller: a, value: b };
  if (command === 0xe0) {
    const raw = a + (b << 7) - 8192;
    return { type: 'pitchBend', channel, value: raw / (raw < 0 ? 8192 : 8191) };
  }
  return null;
}

/** What a single Akai MIDI message means on the physical controller, used to mirror the hardware on screen. */
export type AkaiInput =
  | { kind: 'key'; note: number; velocity: number; on: boolean }
  | { kind: 'pad'; index: number; velocity: number; on: boolean; mode: 'notes' | 'cc' }
  | { kind: 'knob'; index: number; value: number; controller: number }
  | { kind: 'bend'; value: number }
  | { kind: 'mod'; value: number }
  | { kind: 'program'; program: number };

export function classifyAkaiInput(
  message: MidiMessage, program: AkaiKnobProgram, padNotes: readonly PadNote[] = AKAI_SEQUENCE_NOTES,
): AkaiInput | null {
  switch (message.type) {
    case 'noteOn':
    case 'noteOff': {
      const on = message.type === 'noteOn';
      const index = padNotes.findIndex((pad) => pad.note === message.note && pad.channel === message.channel);
      return index >= 0
        ? { kind: 'pad', index, velocity: message.velocity, on, mode: 'notes' }
        : { kind: 'key', note: message.note, velocity: message.velocity, on };
    }
    case 'pitchBend':
      return { kind: 'bend', value: message.value };
    case 'programChange':
      return { kind: 'program', program: message.program };
    case 'controlChange': {
      const controller = normalizeAkaiKnobController(program, message.controller, message.channel);
      if (controller === 16) return { kind: 'mod', value: message.value };
      const alias = controller - AKAI_KNOB_ALIAS_CC;
      if (alias >= 0 && alias < 8) return { kind: 'knob', index: alias, value: message.value, controller: message.controller };
      if (controller >= 1 && controller <= 8) return { kind: 'knob', index: controller - 1, value: message.value, controller: message.controller };
      const pad = controller - AKAI_PAD_CC;
      if (pad >= 0 && pad < 16) return { kind: 'pad', index: pad, velocity: message.value, on: message.value >= 64, mode: 'cc' };
      return null;
    }
  }
}
