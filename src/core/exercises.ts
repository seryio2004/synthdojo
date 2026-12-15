import { INIT_PATCH, type SynthPatch } from './patch';
import type { PatchSection } from './scoring';

export type PhraseNote = {
  midi: number;
  startSec: number;
  durationSec: number;
};

export type ReplicaExercise = {
  id: string;
  title: string;
  subtitle: string;
  difficulty: 'Básico' | 'Intermedio' | 'Avanzado';
  xp: number;
  sections: PatchSection[];
  startPatch: SynthPatch;
  targetPatch: SynthPatch;
  phrase: PhraseNote[];
  clues: string[];
  takeaway: string;
};

const BASS_GROOVE: PhraseNote[] = [
  { midi: 48, startSec: 0.0, durationSec: 0.36 },
  { midi: 48, startSec: 0.45, durationSec: 0.25 },
  { midi: 51, startSec: 0.8, durationSec: 0.35 },
  { midi: 55, startSec: 1.25, durationSec: 0.5 },
];

const LEAD_PHRASE: PhraseNote[] = [
  { midi: 60, startSec: 0.0, durationSec: 0.45 },
  { midi: 64, startSec: 0.5, durationSec: 0.35 },
  { midi: 67, startSec: 0.9, durationSec: 0.45 },
  { midi: 72, startSec: 1.4, durationSec: 0.7 },
];

const PAD_CHORD: PhraseNote[] = [
  { midi: 57, startSec: 0.0, durationSec: 1.7 },
  { midi: 60, startSec: 0.05, durationSec: 1.65 },
  { midi: 64, startSec: 0.1, durationSec: 1.6 },
];

const PLUCK_ARP: PhraseNote[] = [
  { midi: 60, startSec: 0.0, durationSec: 0.16 },
  { midi: 63, startSec: 0.22, durationSec: 0.16 },
  { midi: 67, startSec: 0.44, durationSec: 0.16 },
  { midi: 72, startSec: 0.66, durationSec: 0.16 },
  { midi: 67, startSec: 0.88, durationSec: 0.16 },
  { midi: 63, startSec: 1.1, durationSec: 0.25 },
];

export const REPLICA_EXERCISES: ReplicaExercise[] = [
  {
    id: 'warm-sub',
    title: '1. Bajo Redondo y Oscuro',
    subtitle: 'Identifica la forma de onda y recorta los agudos con el filtro paso bajo.',
    difficulty: 'Básico',
    xp: 40,
    sections: ['osc', 'filter'],
    startPatch: {
      ...INIT_PATCH,
      osc1Wave: 'sawtooth',
      osc1Octave: 0,
      filterCutoff: 6500,
      filterResonance: 1,
    },
    targetPatch: {
      ...INIT_PATCH,
      osc1Wave: 'triangle',
      osc1Octave: -1,
      filterCutoff: 360,
      filterResonance: 1.2,
    },
    phrase: BASS_GROOVE,
    clues: [
      'El tono objetivo suena una octava más grave que tu punto de partida.',
      'No tiene el zumbido áspero de una diente de sierra: prueba con Triángulo.',
      'Cierra el Cutoff por debajo de 500 Hz para dejar solo el cuerpo grave.',
    ],
    takeaway:
      'Los bajos profundos combinan ondas con pocos armónicos (seno o triángulo) y un filtro paso bajo cerrado.',
  },
  {
    id: 'hollow-square',
    title: '2. Clarinete / Cuadrada Hueca',
    subtitle: 'Reconoce el carácter hueco de la onda cuadrada y su punto de corte medio.',
    difficulty: 'Básico',
    xp: 45,
    sections: ['osc', 'filter'],
    startPatch: {
      ...INIT_PATCH,
      osc1Wave: 'sine',
      filterCutoff: 4000,
      filterResonance: 1,
    },
    targetPatch: {
      ...INIT_PATCH,
      osc1Wave: 'square',
      osc1Octave: 0,
      filterCutoff: 1350,
      filterResonance: 2.0,
    },
    phrase: LEAD_PHRASE,
    clues: [
      'La onda cuadrada solo tiene armónicos impares: suena más hueca y retro que la sierra.',
      'El filtro recorta los agudos más estridentes alrededor de 1.3 kHz.',
    ],
    takeaway:
      'La onda cuadrada recuerda a instrumentos de viento-madera o consolas de 8 bits; un ligero filtrado la hace muy musical.',
  },
  {
    id: 'percussive-pluck',
    title: '3. Pluck Percusivo',
    subtitle: 'Moldea un sonido corto usando ADSR y golpe de envolvente en el filtro.',
    difficulty: 'Intermedio',
    xp: 65,
    sections: ['osc', 'filter', 'envelope'],
    startPatch: {
      ...INIT_PATCH,
      osc1Wave: 'sawtooth',
      filterCutoff: 3200,
      filterResonance: 1,
      filterEnvAmount: 0,
      attack: 0.02,
      decay: 0.3,
      sustain: 0.85,
      release: 0.3,
    },
    targetPatch: {
      ...INIT_PATCH,
      osc1Wave: 'sawtooth',
      filterCutoff: 420,
      filterResonance: 3.4,
      filterEnvAmount: 3800,
      attack: 0.005,
      decay: 0.22,
      sustain: 0,
      release: 0.2,
    },
    phrase: PLUCK_ARP,
    clues: [
      'Para un pluck el Sustain debe estar en 0 y el Attack casi instantáneo.',
      'Cierra el Cutoff base (alrededor de 400 Hz) y sube Env → Filtro para que cada nota tenga chasquido inicial.',
    ],
    takeaway:
      'Un pluck clásico nace de Sustain = 0, Decay corto y una envolvente que abre el filtro solo en el ataque.',
  },
  {
    id: 'velvet-pad',
    title: '4. Colchón Analógico (Pad)',
    subtitle: 'Combina dos osciladores desafinados con ataque lento y cola larga.',
    difficulty: 'Intermedio',
    xp: 75,
    sections: ['osc', 'filter', 'envelope'],
    startPatch: {
      ...INIT_PATCH,
      osc1Wave: 'sawtooth',
      osc2Mix: 0,
      osc2Detune: 0,
      filterCutoff: 5000,
      attack: 0.01,
      decay: 0.2,
      sustain: 0.8,
      release: 0.15,
    },
    targetPatch: {
      ...INIT_PATCH,
      osc1Wave: 'sawtooth',
      osc2Wave: 'sawtooth',
      osc2Mix: 0.65,
      osc2Detune: 16,
      filterCutoff: 1300,
      filterResonance: 1.8,
      attack: 0.7,
      decay: 0.8,
      sustain: 0.8,
      release: 1.3,
    },
    phrase: PAD_CHORD,
    clues: [
      'Sube Mix OSC 2 y añade Detune (~15 cents) para lograr sensación de conjunto cálido.',
      'El acorde entra muy poco a poco (Attack ~0.7s) y se desvanece suavemente (Release > 1s).',
    ],
    takeaway:
      'Los pads envuelven la mezcla gracias a ataques lentos, colas largas y ligeras desafinaciones entre osciladores.',
  },
  {
    id: 'wobble-lfo',
    title: '5. Bajo Wobble con LFO',
    subtitle: 'Usa el LFO para abrir y cerrar el filtro rítmicamente sobre una sierra resonante.',
    difficulty: 'Avanzado',
    xp: 95,
    sections: ['osc', 'filter', 'modulation'],
    startPatch: {
      ...INIT_PATCH,
      osc1Wave: 'sawtooth',
      osc1Octave: -1,
      filterCutoff: 1800,
      filterResonance: 1.5,
      lfoRate: 1.0,
      lfoDepth: 0,
      lfoTarget: 'pitch',
    },
    targetPatch: {
      ...INIT_PATCH,
      osc1Wave: 'sawtooth',
      osc1Octave: -1,
      filterCutoff: 650,
      filterResonance: 7.5,
      lfoRate: 4.5,
      lfoDepth: 0.72,
      lfoTarget: 'cutoff',
    },
    phrase: BASS_GROOVE,
    clues: [
      'El destino del LFO no es la afinación: cámbialo a Filtro (Cutoff).',
      'Sube la resonancia (alrededor de 7) y ajusta LFO Rate cerca de 4.5 Hz.',
    ],
    takeaway:
      'Modular el Cutoff con un LFO crea movimiento rítmico; con resonancia alta el barrido se vuelve protagonista.',
  },
];

export type LessonModule = {
  id: string;
  tone: 'osc' | 'filter' | 'envelope' | 'modulation';
  tag: string;
  title: string;
  summary: string;
  concepts: { heading: string; body: string }[];
  tryPatch: SynthPatch;
  tryNote: string;
};

export const LEARN_MODULES: LessonModule[] = [
  {
    id: 'oscillators',
    tone: 'osc',
    tag: 'Módulo 01 · Fuente',
    title: 'Osciladores y formas de onda',
    summary:
      'Todo sintetizador sustractivo empieza generando una onda cruda llena de armónicos. La forma de onda decide el timbre base.',
    concepts: [
      {
        heading: 'Seno y Triángulo',
        body: 'Seno es una frecuencia pura sin armónicos; triángulo añade armónicos impares muy suaves. Ideales para sub-bajos y flautas.',
      },
      {
        heading: 'Sierra (Sawtooth) y Cuadrada (Square)',
        body: 'La sierra contiene todos los armónicos (brillante, ideal para bajos, cuerdas y leads). La cuadrada solo tiene armónicos impares (sonido hueco y retro).',
      },
      {
        heading: 'Detune (Desafinación)',
        body: 'Sumar un segundo oscilador unos pocos cents más alto o bajo genera batimiento y grosor estéreo instantáneo.',
      },
    ],
    tryPatch: {
      ...INIT_PATCH,
      osc1Wave: 'sawtooth',
      osc2Wave: 'sawtooth',
      osc2Mix: 0.65,
      osc2Detune: 14,
      filterCutoff: 6000,
    },
    tryNote: 'Carga este patch en el Laboratorio y alterna entre Seno, Triángulo, Cuadrada y Sierra mirando el osciloscopio.',
  },
  {
    id: 'filters',
    tone: 'filter',
    tag: 'Módulo 02 · Escultura',
    title: 'El filtro: esculpir frecuencias',
    summary:
      'La síntesis sustractiva se llama así porque esculpe el sonido quitando frecuencias con un filtro.',
    concepts: [
      {
        heading: 'Cutoff (Frecuencia de corte)',
        body: 'En un filtro Paso Bajo (LP), todo lo que está por encima del Cutoff se atenúa. Bajarlo vuelve el sonido más cálido y oscuro.',
      },
      {
        heading: 'Resonancia (Q)',
        body: 'Enfatiza un pico justo en la frecuencia de corte. Con valores altos crea el clásico carácter ácido y vocal.',
      },
      {
        heading: 'Envolvente al filtro',
        body: 'Permite que cada nota abra el filtro brevemente al principio y lo cierre después, dando pegada sin ensuciar el sustain.',
      },
    ],
    tryPatch: {
      ...INIT_PATCH,
      osc1Wave: 'sawtooth',
      osc1Octave: -1,
      filterCutoff: 340,
      filterResonance: 9.5,
      filterEnvAmount: 3400,
      decay: 0.25,
      sustain: 0.2,
    },
    tryNote: 'Mueve Cutoff y Resonancia mientras sostienes una nota para sentir el barrido.',
  },
  {
    id: 'envelopes',
    tone: 'envelope',
    tag: 'Módulo 03 · Dinámica',
    title: 'Envolvente ADSR: cómo evoluciona la nota',
    summary:
      'Attack, Decay, Sustain y Release controlan la forma en el tiempo de cada pulsación, diferenciando un pluck de un pad.',
    concepts: [
      {
        heading: 'Attack y Decay',
        body: 'Attack es cuánto tarda el sonido en llegar al máximo tras pulsar la tecla. Decay es el tiempo que tarda en caer hasta el nivel de Sustain.',
      },
      {
        heading: 'Sustain y Release',
        body: 'Sustain es un nivel (no un tiempo): el volumen mientras mantienes la tecla. Release es la cola que queda al soltarla.',
      },
    ],
    tryPatch: {
      ...INIT_PATCH,
      osc1Wave: 'square',
      filterCutoff: 1600,
      attack: 0.65,
      decay: 0.7,
      sustain: 0.75,
      release: 1.4,
    },
    tryNote: 'Prueba bajar Sustain a 0 y Attack a 0.005s para transformar este pad en un pluck en dos gestos.',
  },
  {
    id: 'modulation',
    tone: 'modulation',
    tag: 'Módulo 04 · Movimiento',
    title: 'LFO: dar vida automática al tono',
    summary:
      'Un oscilador de baja frecuencia (LFO) mueve un parámetro por ti de forma cíclica: vibrato, trémolo o wobble.',
    concepts: [
      {
        heading: 'LFO → Afinación = Vibrato',
        body: 'Entre 4 y 6 Hz con profundidad baja emula la expresividad de un instrumento acústico o un lead clásico.',
      },
      {
        heading: 'LFO → Filtro = Wah / Wobble',
        body: 'Abre y cierra el Cutoff de manera continua. Lento en pads crea respiración; rápido en bajos crea groove.',
      },
    ],
    tryPatch: {
      ...INIT_PATCH,
      osc1Wave: 'sawtooth',
      filterCutoff: 900,
      filterResonance: 5.5,
      lfoRate: 3.6,
      lfoDepth: 0.55,
      lfoTarget: 'cutoff',
    },
    tryNote: 'Cambia el destino del LFO entre Filtro, Afinación y Volumen para oír la diferencia al instante.',
  },
];
