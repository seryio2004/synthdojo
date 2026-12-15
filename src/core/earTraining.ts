import type { PhraseNote } from './exercises';
import { INIT_PATCH, type SynthPatch } from './patch';

export type EarCategory = 'wave' | 'filter' | 'resonance' | 'lfo';
export type EarOption = { id: string; es: string; en: string };
export type EarQuestion = {
  category: EarCategory;
  options: EarOption[];
  answer: string;
  patch: SynthPatch;
  phrase: PhraseNote[];
};

const OPTIONS: Record<EarCategory, EarOption[]> = {
  wave: [
    { id: 'sine', es: 'Seno', en: 'Sine' },
    { id: 'triangle', es: 'Triángulo', en: 'Triangle' },
    { id: 'sawtooth', es: 'Sierra', en: 'Saw' },
    { id: 'square', es: 'Cuadrada', en: 'Square' },
  ],
  filter: [
    { id: 'lowpass', es: 'Paso bajo (LP)', en: 'Lowpass (LP)' },
    { id: 'highpass', es: 'Paso alto (HP)', en: 'Highpass (HP)' },
    { id: 'bandpass', es: 'Paso banda (BP)', en: 'Bandpass (BP)' },
  ],
  resonance: [
    { id: 'low', es: 'Baja', en: 'Low' },
    { id: 'medium', es: 'Media', en: 'Medium' },
    { id: 'high', es: 'Alta', en: 'High' },
  ],
  lfo: [
    { id: 'low', es: 'Lento', en: 'Slow' },
    { id: 'medium', es: 'Medio', en: 'Medium' },
    { id: 'high', es: 'Rápido', en: 'Fast' },
  ],
};

/** Balanced categories, shuffled without changing the sound between replays. */
export function createEarTrainingRound(random: () => number = Math.random): EarQuestion[] {
  const categories: EarCategory[] = ['wave', 'filter', 'resonance', 'lfo'];
  const offset = Math.floor(random() * categories.length);
  const questions = Array.from({ length: 10 }, (_, index): EarQuestion => {
    const category = categories[(index + offset) % categories.length];
    const options = OPTIONS[category].map((option) => ({ ...option }));
    const choice = Math.floor(random() * options.length);
    const patch = { ...INIT_PATCH, filterCutoff: 12000, sustain: 0.85, release: 0.12 };
    if (category === 'wave') patch.osc1Wave = options[choice].id as SynthPatch['osc1Wave'];
    if (category === 'filter') {
      patch.filterType = options[choice].id as SynthPatch['filterType'];
      patch.filterCutoff = 1000;
      patch.filterResonance = 1;
    }
    if (category === 'resonance') {
      patch.filterCutoff = 950;
      patch.filterResonance = [0.7, 5, 12][choice];
    }
    if (category === 'lfo') {
      patch.osc1Wave = 'triangle';
      patch.lfoTarget = 'amp';
      patch.lfoDepth = 0.8;
      patch.lfoRate = [0.8, 3, 9][choice];
    }
    return {
      category, options, answer: options[choice].id, patch,
      phrase: [{ midi: 57, startSec: 0, durationSec: category === 'lfo' ? 3 : 1.5 }],
    };
  });
  for (let i = questions.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [questions[i], questions[j]] = [questions[j], questions[i]];
  }
  return questions;
}
