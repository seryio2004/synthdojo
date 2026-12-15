import type { Locale } from './i18n';

export type WaveType = 'sine' | 'triangle' | 'sawtooth' | 'square';
export type FilterKind = 'lowpass' | 'highpass' | 'bandpass';
export type LfoTarget = 'cutoff' | 'pitch' | 'amp';

export type SynthPatch = {
  osc1Wave: WaveType;
  osc1Octave: number; // -2 a +2
  osc2Wave: WaveType;
  osc2Mix: number; // 0 a 1
  osc2Detune: number; // -50 a +50 cents
  osc2Semi: number; // -12 a +12 semitonos
  subLevel: number; // 0 a 1
  filterType: FilterKind;
  filterCutoff: number; // 60 a 14000 Hz
  filterResonance: number; // 0.5 a 18 Q
  filterEnvAmount: number; // 0 a 8000 Hz
  attack: number; // 0.005 a 2.0 s
  decay: number; // 0.02 a 2.5 s
  sustain: number; // 0 a 1
  release: number; // 0.02 a 3.0 s
  lfoRate: number; // 0.1 a 14 Hz
  lfoDepth: number; // 0 a 1
  lfoTarget: LfoTarget;
  drive: number; // 0 a 1
  delayMix: number; // 0 a 0.6
};

export const INIT_PATCH: SynthPatch = {
  osc1Wave: 'sawtooth',
  osc1Octave: 0,
  osc2Wave: 'sawtooth',
  osc2Mix: 0,
  osc2Detune: 0,
  osc2Semi: 0,
  subLevel: 0,
  filterType: 'lowpass',
  filterCutoff: 3200,
  filterResonance: 1.2,
  filterEnvAmount: 0,
  attack: 0.015,
  decay: 0.25,
  sustain: 0.75,
  release: 0.25,
  lfoRate: 2.5,
  lfoDepth: 0,
  lfoTarget: 'cutoff',
  drive: 0,
  delayMix: 0,
};

export type Preset = {
  id: string;
  name: string;
  category: 'Bajo' | 'Lead' | 'Pad' | 'Pluck' | 'Clásico';
  description: string;
  descriptionEn: string;
  patch: SynthPatch;
};

export const PRESETS: Preset[] = [
  {
    id: 'init',
    name: 'Init Saw',
    category: 'Clásico',
    description: 'Diente de sierra limpio, punto de partida para diseñar cualquier tono.',
    descriptionEn: 'Clean sawtooth wave — a blank starting point to design any tone.',
    patch: { ...INIT_PATCH },
  },
  {
    id: 'sub-bass',
    name: 'Sub Dub Bass',
    category: 'Bajo',
    description: 'Grave redondo y profundo con filtro muy cerrado y sub-oscilador.',
    descriptionEn: 'Deep, round low end with a tightly closed filter and sub-oscillator.',
    patch: {
      ...INIT_PATCH,
      osc1Wave: 'triangle',
      osc1Octave: -1,
      subLevel: 0.75,
      filterCutoff: 320,
      filterResonance: 1.4,
      filterEnvAmount: 180,
      attack: 0.01,
      decay: 0.35,
      sustain: 0.85,
      release: 0.18,
    },
  },
  {
    id: 'acid-bass',
    name: 'Acid 303 Squelch',
    category: 'Bajo',
    description: 'Onda sierra con resonancia alta y envolvente mordiendo el filtro.',
    descriptionEn: 'Sawtooth wave with high resonance and filter envelope bite.',
    patch: {
      ...INIT_PATCH,
      osc1Wave: 'sawtooth',
      osc1Octave: -1,
      filterCutoff: 280,
      filterResonance: 11.5,
      filterEnvAmount: 3600,
      attack: 0.008,
      decay: 0.22,
      sustain: 0.2,
      release: 0.12,
      drive: 0.38,
    },
  },
  {
    id: 'warm-pad',
    name: 'Juno Warm Pad',
    category: 'Pad',
    description: 'Dos osciladores desafinados, ataque lento y LFO suave sobre el filtro.',
    descriptionEn: 'Two detuned oscillators, slow attack, and gentle LFO on the filter.',
    patch: {
      ...INIT_PATCH,
      osc1Wave: 'sawtooth',
      osc2Wave: 'square',
      osc2Mix: 0.55,
      osc2Detune: 14,
      filterCutoff: 1450,
      filterResonance: 2.2,
      attack: 0.75,
      decay: 0.9,
      sustain: 0.8,
      release: 1.45,
      lfoRate: 0.7,
      lfoDepth: 0.28,
      lfoTarget: 'cutoff',
      delayMix: 0.28,
    },
  },
  {
    id: 'synth-pluck',
    name: 'Analog Pluck',
    category: 'Pluck',
    description: 'Ataque instantáneo, sustain cero y caída rápida con eco sutil.',
    descriptionEn: 'Instant attack, zero sustain, and fast decay with subtle delay.',
    patch: {
      ...INIT_PATCH,
      osc1Wave: 'square',
      osc2Wave: 'triangle',
      osc2Mix: 0.35,
      osc2Detune: 7,
      filterCutoff: 420,
      filterResonance: 3.2,
      filterEnvAmount: 4200,
      attack: 0.005,
      decay: 0.24,
      sustain: 0,
      release: 0.22,
      delayMix: 0.24,
    },
  },
  {
    id: 'retro-lead',
    name: '80s Detuned Lead',
    category: 'Lead',
    description: 'Dos sierras ligeramente desafinadas con vibrato y algo de saturación.',
    descriptionEn: 'Two slightly detuned saw waves with vibrato and mild drive.',
    patch: {
      ...INIT_PATCH,
      osc1Wave: 'sawtooth',
      osc2Wave: 'sawtooth',
      osc2Mix: 0.7,
      osc2Detune: 18,
      filterCutoff: 3900,
      filterResonance: 2.6,
      attack: 0.02,
      decay: 0.3,
      sustain: 0.82,
      release: 0.35,
      lfoRate: 5.4,
      lfoDepth: 0.22,
      lfoTarget: 'pitch',
      drive: 0.25,
      delayMix: 0.22,
    },
  },
];

export const WAVE_LABELS: Record<WaveType, string> = {
  sine: 'Seno',
  triangle: 'Triángulo',
  sawtooth: 'Sierra',
  square: 'Cuadrada',
};

export const WAVE_LABELS_EN: Record<WaveType, string> = {
  sine: 'Sine',
  triangle: 'Triangle',
  sawtooth: 'Saw',
  square: 'Square',
};

export const FILTER_LABELS: Record<FilterKind, string> = {
  lowpass: 'Paso Bajo (LP)',
  highpass: 'Paso Alto (HP)',
  bandpass: 'Paso Banda (BP)',
};

export const FILTER_LABELS_EN: Record<FilterKind, string> = {
  lowpass: 'Lowpass (LP)',
  highpass: 'Highpass (HP)',
  bandpass: 'Bandpass (BP)',
};

export const LFO_TARGET_LABELS: Record<LfoTarget, string> = {
  cutoff: 'Filtro',
  pitch: 'Afinación',
  amp: 'Volumen',
};

export const LFO_TARGET_LABELS_EN: Record<LfoTarget, string> = {
  cutoff: 'Filter',
  pitch: 'Pitch',
  amp: 'Amp',
};

export function waveLabel(wave: WaveType, locale: Locale): string {
  return locale === 'en' ? WAVE_LABELS_EN[wave] : WAVE_LABELS[wave];
}

export function filterLabel(kind: FilterKind, locale: Locale): string {
  return locale === 'en' ? FILTER_LABELS_EN[kind] : FILTER_LABELS[kind];
}

export function lfoTargetLabel(target: LfoTarget, locale: Locale): string {
  return locale === 'en' ? LFO_TARGET_LABELS_EN[target] : LFO_TARGET_LABELS[target];
}
