import type { ReplicaExercise } from './exercises';
import { INIT_PATCH, type SynthPatch, type WaveType } from './patch';

let sequence = 0;
export const isGeneratedExercise = (exercise: ReplicaExercise) => exercise.id.startsWith('random-');

/** Constrained timbres and minor-pentatonic phrases keep every random target playable. */
export function generateReplicaExercise(
  difficulty: ReplicaExercise['difficulty'],
  random: () => number = Math.random,
): ReplicaExercise {
  const pick = <T,>(values: readonly T[]): T => values[Math.floor(random() * values.length)];
  const intermediate = difficulty !== 'Básico';
  const advanced = difficulty === 'Avanzado';
  const wave = pick<WaveType>(['triangle', 'sawtooth', 'square']);
  const target: SynthPatch = {
    ...INIT_PATCH,
    osc1Wave: wave,
    filterCutoff: pick([450, 700, 1100, 1800, 3000, 4800]),
  };
  if (intermediate) {
    target.filterResonance = pick([2.5, 5, 8]);
    const envelope = pick([
      { attack: 0.008, decay: 0.22, sustain: 0.2, release: 0.15 },
      { attack: 0.06, decay: 0.4, sustain: 0.7, release: 0.4 },
      { attack: 0.45, decay: 0.7, sustain: 0.85, release: 0.9 },
    ]);
    Object.assign(target, envelope);
  }
  if (advanced) {
    target.osc2Mix = pick([0.3, 0.5, 0.65]);
    target.osc2Detune = pick([7, 12, 18]);
    target.lfoTarget = pick(['cutoff', 'amp']);
    target.lfoRate = pick([0.8, 2, 4]);
    target.lfoDepth = pick([0.2, 0.35, 0.5]);
    target.drive = pick([0.1, 0.25, 0.4]);
    target.delayMix = pick([0.12, 0.22, 0.32]);
  }
  const root = pick([48, 50, 53, 55, 57, 60]);
  const slow = target.attack > 0.2;
  const step = slow ? 1.15 : 0.5;
  const intervals = pick([[0, 3, 7, 10], [0, 7, 5, 3], [0, 5, 7, 12]]);
  const sections: ReplicaExercise['sections'] = ['osc', 'filter'];
  if (intermediate) sections.push('envelope');
  if (advanced) sections.push('modulation', 'fx');
  return {
    id: `random-${Date.now()}-${++sequence}`,
    title: 'Reto aleatorio', titleEn: 'Random challenge',
    subtitle: 'Escucha, compara y encuentra el sonido. Práctica libre sin XP.',
    subtitleEn: 'Listen, compare, and find the sound. Free practice without XP.',
    difficulty, xp: 0, sections,
    startPatch: { ...INIT_PATCH, osc1Wave: wave === 'sawtooth' ? 'square' : 'sawtooth', filterCutoff: 9000 },
    targetPatch: target,
    phrase: intervals.map((interval, i) => ({ midi: root + interval, startSec: i * step, durationSec: slow ? 0.95 : 0.36 })),
    clues: [
      'Comienza por la forma de onda y el brillo del filtro paso bajo.',
      ...(intermediate ? ['Compara el inicio, el cuerpo y la cola de cada nota; escucha el pico de resonancia.'] : []),
      ...(advanced ? ['El segundo oscilador es una sierra al unísono con detune suave. Busca el movimiento del LFO, la saturación y el eco.'] : []),
    ],
    cluesEn: [
      'Start with the waveform and the brightness of the lowpass filter.',
      ...(intermediate ? ['Compare the onset, body, and tail of each note; listen for the resonance peak.'] : []),
      ...(advanced ? ['The second oscillator is a unison saw with gentle detune. Listen for LFO movement, drive, and echo.'] : []),
    ],
    takeaway: 'Ajustar un módulo cada vez ayuda a relacionar lo que escuchas con cada control.',
    takeawayEn: 'Adjusting one module at a time helps connect what you hear to each control.',
  };
}
