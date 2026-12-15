import type { Locale } from './i18n';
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
  titleEn: string;
  subtitle: string;
  subtitleEn: string;
  difficulty: 'Básico' | 'Intermedio' | 'Avanzado';
  xp: number;
  sections: PatchSection[];
  startPatch: SynthPatch;
  targetPatch: SynthPatch;
  phrase: PhraseNote[];
  clues: string[];
  cluesEn: string[];
  takeaway: string;
  takeawayEn: string;
};

export function difficultyLabel(d: ReplicaExercise['difficulty'], locale: Locale): string {
  if (locale === 'es') return d;
  return d === 'Básico' ? 'Basic' : d === 'Intermedio' ? 'Intermediate' : 'Advanced';
}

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
    titleEn: '1. Round Dark Sub Bass',
    subtitle: 'Identifica la forma de onda y recorta los agudos con el filtro paso bajo.',
    subtitleEn: 'Identify the waveform and roll off highs with the lowpass filter.',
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
    cluesEn: [
      'The target tone is one octave lower than your starting point.',
      'It lacks the buzzy edge of a sawtooth: try a Triangle wave.',
      'Close the Cutoff below 500 Hz to leave only the deep fundamental body.',
    ],
    takeaway:
      'Los bajos profundos combinan ondas con pocos armónicos (seno o triángulo) y un filtro paso bajo cerrado.',
    takeawayEn:
      'Deep basses combine low-harmonic waves (sine or triangle) with a closed lowpass filter.',
  },
  {
    id: 'hollow-square',
    title: '2. Clarinete / Cuadrada Hueca',
    titleEn: '2. Clarinet / Hollow Square',
    subtitle: 'Reconoce el carácter hueco de la onda cuadrada y su punto de corte medio.',
    subtitleEn: 'Recognize the hollow character of a square wave and its mid-range cutoff.',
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
    cluesEn: [
      'A square wave only contains odd harmonics, making it sound hollow and retro.',
      'The filter tames the harsh top end around 1.3 kHz.',
    ],
    takeaway:
      'La onda cuadrada recuerda a instrumentos de viento-madera o consolas de 8 bits; un ligero filtrado la hace muy musical.',
    takeawayEn:
      'Square waves evoke woodwinds or 8-bit consoles; gentle filtering makes them warm and musical.',
  },
  {
    id: 'percussive-pluck',
    title: '3. Pluck Percusivo',
    titleEn: '3. Percussive Pluck',
    subtitle: 'Moldea un sonido corto usando ADSR y golpe de envolvente en el filtro.',
    subtitleEn: 'Sculpt a snappy sound using ADSR and filter envelope punch.',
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
    cluesEn: [
      'For a pluck, set Sustain to 0 and Attack nearly instant.',
      'Lower the base Cutoff (~400 Hz) and raise Env → Filter so each note snaps open at the start.',
    ],
    takeaway:
      'Un pluck clásico nace de Sustain = 0, Decay corto y una envolvente que abre el filtro solo en el ataque.',
    takeawayEn:
      'A classic pluck comes from Sustain = 0, short Decay, and an envelope that opens the filter only on attack.',
  },
  {
    id: 'velvet-pad',
    title: '4. Colchón Analógico (Pad)',
    titleEn: '4. Warm Analog Pad',
    subtitle: 'Combina dos osciladores desafinados con ataque lento y cola larga.',
    subtitleEn: 'Blend two detuned oscillators with slow attack and long release.',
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
    cluesEn: [
      'Bring up OSC 2 Mix and add Detune (~15 cents) for a lush ensemble feel.',
      'The chord fades in slowly (Attack ~0.7s) and lingers smoothly (Release > 1s).',
    ],
    takeaway:
      'Los pads envuelven la mezcla gracias a ataques lentos, colas largas y ligeras desafinaciones entre osciladores.',
    takeawayEn:
      'Pads wrap around a mix through slow attacks, long tails, and subtle detuning between oscillators.',
  },
  {
    id: 'wobble-lfo',
    title: '5. Bajo Wobble con LFO',
    titleEn: '5. LFO Wobble Bass',
    subtitle: 'Usa el LFO para abrir y cerrar el filtro rítmicamente sobre una sierra resonante.',
    subtitleEn: 'Use the LFO to rhythmically sweep a resonant filter on a saw bass.',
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
    cluesEn: [
      'The LFO target is not Pitch — switch it to Filter (Cutoff).',
      'Push Resonance around 7 and dial LFO Rate close to 4.5 Hz.',
    ],
    takeaway:
      'Modular el Cutoff con un LFO crea movimiento rítmico; con resonancia alta el barrido se vuelve protagonista.',
    takeawayEn:
      'Modulating Cutoff with an LFO creates rhythmic motion; high resonance makes the sweep stand out.',
  },
];

export type LessonModule = {
  id: string;
  tone: 'osc' | 'filter' | 'envelope' | 'modulation';
  tag: string;
  tagEn: string;
  title: string;
  titleEn: string;
  summary: string;
  summaryEn: string;
  concepts: { heading: string; headingEn: string; body: string; bodyEn: string }[];
  tryPatch: SynthPatch;
  tryNote: string;
  tryNoteEn: string;
};

export const LEARN_MODULES: LessonModule[] = [
  {
    id: 'oscillators',
    tone: 'osc',
    tag: 'Módulo 01 · Fuente',
    tagEn: 'Module 01 · Source',
    title: 'Osciladores y formas de onda',
    titleEn: 'Oscillators & Waveforms',
    summary:
      'Todo sintetizador sustractivo empieza generando una onda cruda llena de armónicos. La forma de onda decide el timbre base.',
    summaryEn:
      'Every subtractive synth starts with a raw waveform rich in harmonics. The wave shape defines your starting timbre.',
    concepts: [
      {
        heading: 'Seno y Triángulo',
        headingEn: 'Sine & Triangle',
        body: 'Seno es una frecuencia pura sin armónicos; triángulo añade armónicos impares muy suaves. Ideales para sub-bajos y flautas.',
        bodyEn: 'Sine is a pure fundamental with no harmonics; triangle adds soft odd harmonics. Ideal for sub-basses and flutes.',
      },
      {
        heading: 'Sierra (Sawtooth) y Cuadrada (Square)',
        headingEn: 'Sawtooth & Square',
        body: 'La sierra contiene todos los armónicos (brillante, ideal para bajos, cuerdas y leads). La cuadrada solo tiene armónicos impares (sonido hueco y retro).',
        bodyEn: 'Sawtooth contains every harmonic (bright, great for basses, strings, and leads). Square only has odd harmonics (hollow, retro tone).',
      },
      {
        heading: 'Detune (Desafinación)',
        headingEn: 'Detune',
        body: 'Sumar un segundo oscilador unos pocos cents más alto o bajo genera batimiento y grosor estéreo instantáneo.',
        bodyEn: 'Blending a second oscillator a few cents sharp or flat creates instant thickness and chorus-like movement.',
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
    tryNoteEn: 'Load this patch in the Lab and switch between Sine, Triangle, Square, and Saw while watching the scope.',
  },
  {
    id: 'filters',
    tone: 'filter',
    tag: 'Módulo 02 · Escultura',
    tagEn: 'Module 02 · Sculpting',
    title: 'El filtro: esculpir frecuencias',
    titleEn: 'The Filter: Sculpting Frequencies',
    summary:
      'La síntesis sustractiva se llama así porque esculpe el sonido quitando frecuencias con un filtro.',
    summaryEn:
      'Subtractive synthesis gets its name from carving away unwanted frequencies using a filter.',
    concepts: [
      {
        heading: 'Cutoff (Frecuencia de corte)',
        headingEn: 'Cutoff Frequency',
        body: 'En un filtro Paso Bajo (LP), todo lo que está por encima del Cutoff se atenúa. Bajarlo vuelve el sonido más cálido y oscuro.',
        bodyEn: 'In a Lowpass (LP) filter, frequencies above Cutoff are attenuated. Lowering it makes the sound warmer and darker.',
      },
      {
        heading: 'Resonancia (Q)',
        headingEn: 'Resonance (Q)',
        body: 'Enfatiza un pico justo en la frecuencia de corte. Con valores altos crea el clásico carácter ácido y vocal.',
        bodyEn: 'Boosts a narrow peak right at the cutoff frequency. High values produce the classic acid squelch.',
      },
      {
        heading: 'Envolvente al filtro',
        headingEn: 'Filter Envelope',
        body: 'Permite que cada nota abra el filtro brevemente al principio y lo cierre después, dando pegada sin ensuciar el sustain.',
        bodyEn: 'Opens the filter briefly at the start of each note and closes it back down, adding punch without muddying the sustain.',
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
    tryNoteEn: 'Sweep Cutoff and Resonance while holding a note to feel the filter come alive.',
  },
  {
    id: 'envelopes',
    tone: 'envelope',
    tag: 'Módulo 03 · Dinámica',
    tagEn: 'Module 03 · Dynamics',
    title: 'Envolvente ADSR: cómo evoluciona la nota',
    titleEn: 'ADSR Envelope: Shaping Note Evolution',
    summary:
      'Attack, Decay, Sustain y Release controlan la forma en el tiempo de cada pulsación, diferenciando un pluck de un pad.',
    summaryEn:
      'Attack, Decay, Sustain, and Release shape how every note behaves over time — turning a pluck into a lush pad.',
    concepts: [
      {
        heading: 'Attack y Decay',
        headingEn: 'Attack & Decay',
        body: 'Attack es cuánto tarda el sonido en llegar al máximo tras pulsar la tecla. Decay es el tiempo que tarda en caer hasta el nivel de Sustain.',
        bodyEn: 'Attack is how fast the sound reaches peak level after pressing a key. Decay is the time it takes to drop down to Sustain.',
      },
      {
        heading: 'Sustain y Release',
        headingEn: 'Sustain & Release',
        body: 'Sustain es un nivel (no un tiempo): el volumen mientras mantienes la tecla. Release es la cola que queda al soltarla.',
        bodyEn: 'Sustain is a level (not a time): the volume while holding the key. Release is the tail that fades out after letting go.',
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
    tryNoteEn: 'Try lowering Sustain to 0 and Attack to 5ms to turn this pad into a snappy pluck in two moves.',
  },
  {
    id: 'modulation',
    tone: 'modulation',
    tag: 'Módulo 04 · Movimiento',
    tagEn: 'Module 04 · Movement',
    title: 'LFO: dar vida automática al tono',
    titleEn: 'LFO: Bringing Patches to Life',
    summary:
      'Un oscilador de baja frecuencia (LFO) mueve un parámetro por ti de forma cíclica: vibrato, trémolo o wobble.',
    summaryEn:
      'A Low Frequency Oscillator (LFO) moves a parameter cyclically for you — creating vibrato, tremolo, or filter wobble.',
    concepts: [
      {
        heading: 'LFO → Afinación = Vibrato',
        headingEn: 'LFO → Pitch = Vibrato',
        body: 'Entre 4 y 6 Hz con profundidad baja emula la expresividad de un instrumento acústico o un lead clásico.',
        bodyEn: 'Between 4 and 6 Hz at subtle depth emulates the expressiveness of acoustic instruments or classic synth leads.',
      },
      {
        heading: 'LFO → Filtro = Wah / Wobble',
        headingEn: 'LFO → Filter = Wah / Wobble',
        body: 'Abre y cierra el Cutoff de manera continua. Lento en pads crea respiración; rápido en bajos crea groove.',
        bodyEn: 'Continuously opens and closes Cutoff. Slow on pads creates breathing; fast on basses creates rhythmic wobble.',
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
    tryNoteEn: 'Switch LFO Target between Filter, Pitch, and Amp to hear the difference immediately.',
  },
];
