/**
 * Registro de versiones que ve el usuario (pop-up «Novedades» e historial de
 * versiones). La primera entrada es la versión actual y debe coincidir con
 * `version` de `package.json` (comprobado en `tests/releaseNotes.test.mjs`).
 *
 * Sigue SemVer (MAJOR.MINOR.PATCH):
 * - PATCH: correcciones sin cambios de funcionalidad.
 * - MINOR: nuevas funciones compatibles (ej. nuevo simulador o herramienta).
 * - MAJOR: hitos mayores o cambios incompatibles.
 */

export type ReleaseChangeType = 'feature' | 'improvement' | 'fix';

export type ReleaseChange = {
  type: ReleaseChangeType;
  es: string;
  en: string;
};

export type Release = {
  version: string;
  /** Fecha de publicación en formato AAAA-MM-DD. */
  date: string;
  changes: readonly ReleaseChange[];
};

export const RELEASES: readonly Release[] = [
  {
    version: '0.5.0',
    date: '2026-12-19',
    changes: [
      {
        type: 'feature',
        es: 'El Akai MPD218 controla el simulador de los Pocket Operator: Pad Bank A = teclas 1–16, Pad Bank B = botones del PO y patrones, Pad Bank C = Punch-in FX mientras mantienes el pad, y las perillas = A, B, sonido, patrón, BPM y volumen.',
        en: 'The Akai MPD218 now drives the Pocket Operator simulator: Pad Bank A = keys 1–16, Pad Bank B = PO buttons and patterns, Pad Bank C = Punch-in FX while the pad is held, and the knobs = A, B, sound, pattern, BPM and volume.',
      },
      {
        type: 'improvement',
        es: 'Groovebox MPD218 más rápido, al estilo Pocket Operator: la perilla 1 del Ctrl Bank A cambia de sonido sin salir del Pad Bank A, P-Locks manteniendo un paso y girando una perilla, y cadenas de patrones manteniendo un pad de patrón.',
        en: 'Faster MPD218 groovebox, Pocket Operator style: Ctrl Bank A knob 1 switches sounds without leaving Pad Bank A, P-Locks by holding a step and turning a knob, and pattern chains by holding a pattern pad.',
      },
      {
        type: 'fix',
        es: 'El secuenciador del MPD218 ya reproduce los 64 pasos en lugar de cortarse en 16.',
        en: 'The MPD218 sequencer now plays all 64 steps instead of stopping at 16.',
      },
    ],
  },
  {
    version: '0.4.0',
    date: '2026-12-19',
    changes: [
      {
        type: 'feature',
        es: 'Nuevo modo Usar / Testear para los 9 Pocket Operator (PO-12, 14, 16, 20, 24, 28, 32, 33 y 35) sobre su foto real: LCD viva, knobs A/B que giran, 16 sonidos propios de cada modelo, secuenciador de 16 pasos con P-Locks, 16 patrones encadenables, copia de patrones, volumen y presets de BPM.',
        en: 'New Play / Test mode for all 9 Pocket Operators (PO-12, 14, 16, 20, 24, 28, 32, 33 and 35) on their real photo: live LCD, turning A/B knobs, 16 model-specific sounds, 16-step sequencer with P-Locks, 16 chainable patterns, pattern copy, volume and BPM presets.',
      },
      {
        type: 'feature',
        es: 'Funciones propias de cada modelo: 16 Punch-in FX, acentos y swing (PO-12/32), MORPH (PO-32), KEY y STYLE (PO-14/16), progresión de acordes (PO-20), SOLO (PO-24), GLIDE (PO-28), samples troceados con TRIM y grabación por micrófono (PO-33) y voces sintetizadas (PO-35).',
        en: 'Model-specific features: 16 Punch-in FX, accents and swing (PO-12/32), MORPH (PO-32), KEY and STYLE (PO-14/16), chord progressions (PO-20), SOLO (PO-24), GLIDE (PO-28), sliced samples with TRIM and microphone recording (PO-33) and synthesized voices (PO-35).',
      },
    ],
  },
  {
    version: '0.3.0',
    date: '2026-12-19',
    changes: [
      {
        type: 'feature',
        es: 'Nuevo simulador interactivo del Elektron Digitakt II sobre la foto real: 16 pistas de samples con máquinas Oneshot/Werp/Repitch/Stretch/Grid, páginas TRIG · SRC · FLTR · AMP · FX · MOD con encoders A–H, OLED viva y 6 máquinas de filtro (Multi-Mode, LP4, Legacy, Comb−/+, EQ).',
        en: 'New interactive Elektron Digitakt II simulator on the real photo: 16 sample tracks with Oneshot/Werp/Repitch/Stretch/Grid machines, TRIG · SRC · FLTR · AMP · FX · MOD pages driven by encoders A–H, live OLED and 6 filter machines (Multi-Mode, LP4, Legacy, Comb−/+, EQ).',
      },
      {
        type: 'feature',
        es: 'Secuenciador Elektron completo: Grid y Live Recording, Parameter Locks y Sample Locks, trigless locks, Trig Conditions (A:B, FILL, PRE, NEI, 1ST) y probabilidad, microtiming, 128 pasos en 8 páginas, escala por pista, Euclidiano, Fill, Mute Mode, bancos A–H, Song Mode, Copy/Clear/Paste, Save/Reload, Control All y Perform Kit.',
        en: 'Full Elektron sequencer: Grid and Live Recording, Parameter and Sample Locks, trigless locks, Trig Conditions (A:B, FILL, PRE, NEI, 1ST) and probability, microtiming, 128 steps over 8 pages, per-track scale, Euclidean mode, Fill, Mute Mode, banks A–H, Song Mode, Copy/Clear/Paste, Save/Reload, Control All and Perform Kit.',
      },
      {
        type: 'feature',
        es: 'Motor de audio del Digitakt II con 20 samples sintetizados, 3 LFO por pista (con LFO→LFO), BR/SRR/Overdrive, Send FX (Delay ping-pong, Reverb, Chorus) y compresor master, más 5 misiones guiadas verificadas en vivo.',
        en: 'Digitakt II audio engine with 20 synthesized samples, 3 LFOs per track (with LFO→LFO), BR/SRR/Overdrive, Send FX (ping-pong Delay, Reverb, Chorus) and master compressor, plus 5 live-verified guided missions.',
      },
      {
        type: 'improvement',
        es: 'Visor del Akai MPK Mini MKII más fiel: perillas cuya línea blanca gira, pads y botones que solo encienden sus LED reales, pantalla con los valores de K1–K8 siempre visible y todos los botones operativos (arpegiador con edición por teclas, Tap Tempo, Note Repeat, Full Level, Prog Change y Prog Select).',
        en: 'More faithful Akai MPK Mini MKII viewer: knobs whose white line turns, pads and buttons that only light their real LEDs, an always-visible K1–K8 value display, and every button working (arpeggiator with key editing, Tap Tempo, Note Repeat, Full Level, Prog Change and Prog Select).',
      },
    ],
  },
  {
    version: '0.2.0',
    date: '2026-12-16',
    changes: [
      {
        type: 'feature',
        es: 'Nuevo simulador interactivo del Korg Volca Drum en Sintes reales: 6 partes con doble capa (SRC, MOD, EG), resonador físico Waveguide (Tubo/Cuerda), pantalla OLED viva, secuenciador de 16 pasos con Slice, Accent, Motion Sequence, combos con FUNC y misiones guiadas verificadas.',
        en: 'New interactive Korg Volca Drum web simulator in Real Synths: 6 dual-layer parts (SRC, MOD, EG), physical Waveguide resonator (Tube/String), live OLED display, 16-step sequencer with Slice, Accent, Motion Sequence, FUNC combos, and verified guided missions.',
      },
      {
        type: 'feature',
        es: 'Nuevo aviso de «Novedades» al entrar en SynthDojo y registro completo de versiones (SemVer) accesible en cualquier momento desde la barra lateral o el pie de página.',
        en: 'New “What’s new” dialog on launch and full SemVer version history accessible anytime from the sidebar or footer.',
      },
      {
        type: 'improvement',
        es: 'Reloj de secuenciador con planificación lookahead sobre Web Audio para mantener el tempo y el swing estables en el simulador.',
        en: 'Lookahead Web Audio sequencer clock for rock-solid tempo and swing timing in the simulator.',
      },
    ],
  },
  {
    version: '0.1.0',
    date: '2026-12-15',
    changes: [
      {
        type: 'feature',
        es: 'Lanzamiento inicial de SynthDojo: Laboratorio sustractivo con osciloscopio y Web MIDI, retos de Replicar tonos y Ear Training, lecciones interactivas y guías botón a botón de 12 sintetizadores reales.',
        en: 'Initial SynthDojo release: subtractive Synth Lab with oscilloscope and Web MIDI, Match Tone & Ear Training challenges, interactive lessons, and button-by-button guides for 12 real hardware synths.',
      },
    ],
  },
];
