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
