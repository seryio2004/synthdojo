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
