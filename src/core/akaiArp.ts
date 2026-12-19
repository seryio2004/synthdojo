/**
 * Lógica pura del arpegiador, Tap Tempo y Note Repeat del Akai MPK Mini MKII.
 *
 * En el hardware, manteniendo ARP ON/OFF y pulsando una tecla se cambia un ajuste:
 * cada una de las 25 teclas lleva serigrafiada su función encima (1/4 … 1/32T,
 * UP, DOWN, EXCL, INCL, ORDER, RAND, LATCH, OCT 1–4 y SWING 50–64 %).
 */

export type ArpMode = 'UP' | 'DOWN' | 'EXCL' | 'INCL' | 'ORDER' | 'RAND';
export type ArpDivision = '1/4' | '1/4T' | '1/8' | '1/8T' | '1/16' | '1/16T' | '1/32' | '1/32T';
export type ArpSwing = 50 | 55 | 57 | 59 | 61 | 64;

export type ArpSettings = {
  mode: ArpMode;
  division: ArpDivision;
  octaves: 1 | 2 | 3 | 4;
  latch: boolean;
  swing: ArpSwing;
};

export const DEFAULT_ARP: ArpSettings = { mode: 'UP', division: '1/8', octaves: 1, latch: false, swing: 50 };

export type ArpKeyFunction =
  | { kind: 'division'; value: ArpDivision; label: string }
  | { kind: 'mode'; value: ArpMode; label: string }
  | { kind: 'latch'; label: string }
  | { kind: 'octave'; value: 1 | 2 | 3 | 4; label: string }
  | { kind: 'swing'; value: ArpSwing; label: string };

/** Función de cada tecla (índice 0 = tecla más grave) tal y como está serigrafiada. */
export const ARP_KEY_FUNCTIONS: readonly ArpKeyFunction[] = [
  { kind: 'division', value: '1/4', label: '1/4' },
  { kind: 'division', value: '1/4T', label: '1/4T' },
  { kind: 'division', value: '1/8', label: '1/8' },
  { kind: 'division', value: '1/8T', label: '1/8T' },
  { kind: 'division', value: '1/16', label: '1/16' },
  { kind: 'division', value: '1/16T', label: '1/16T' },
  { kind: 'division', value: '1/32', label: '1/32' },
  { kind: 'division', value: '1/32T', label: '1/32T' },
  { kind: 'mode', value: 'UP', label: 'UP' },
  { kind: 'mode', value: 'DOWN', label: 'DOWN' },
  { kind: 'mode', value: 'EXCL', label: 'EXCL' },
  { kind: 'mode', value: 'INCL', label: 'INCL' },
  { kind: 'mode', value: 'ORDER', label: 'ORDER' },
  { kind: 'mode', value: 'RAND', label: 'RAND' },
  { kind: 'latch', label: 'LATCH' },
  { kind: 'octave', value: 1, label: 'ARP OCT 1' },
  { kind: 'octave', value: 2, label: 'ARP OCT 2' },
  { kind: 'octave', value: 3, label: 'ARP OCT 3' },
  { kind: 'octave', value: 4, label: 'ARP OCT 4' },
  { kind: 'swing', value: 50, label: 'SWING 50%' },
  { kind: 'swing', value: 55, label: 'SWING 55%' },
  { kind: 'swing', value: 57, label: 'SWING 57%' },
  { kind: 'swing', value: 59, label: 'SWING 59%' },
  { kind: 'swing', value: 61, label: 'SWING 61%' },
  { kind: 'swing', value: 64, label: 'SWING 64%' },
];

/** Duración de cada división en negras. */
export const DIVISION_BEATS: Record<ArpDivision, number> = {
  '1/4': 1,
  '1/4T': 2 / 3,
  '1/8': 1 / 2,
  '1/8T': 1 / 3,
  '1/16': 1 / 4,
  '1/16T': 1 / 6,
  '1/32': 1 / 8,
  '1/32T': 1 / 12,
};

export function applyArpKey(settings: ArpSettings, keyIndex: number): ArpSettings {
  const fn = ARP_KEY_FUNCTIONS[keyIndex];
  if (!fn) return settings;
  switch (fn.kind) {
    case 'division':
      return { ...settings, division: fn.value };
    case 'mode':
      return { ...settings, mode: fn.value };
    case 'latch':
      return { ...settings, latch: !settings.latch };
    case 'octave':
      return { ...settings, octaves: fn.value };
    case 'swing':
      return { ...settings, swing: fn.value };
  }
}

/** ¿Está activo el ajuste de esta tecla? (para iluminar su serigrafía). */
export function isArpKeyActive(settings: ArpSettings, keyIndex: number): boolean {
  const fn = ARP_KEY_FUNCTIONS[keyIndex];
  if (!fn) return false;
  switch (fn.kind) {
    case 'division':
      return settings.division === fn.value;
    case 'mode':
      return settings.mode === fn.value;
    case 'latch':
      return settings.latch;
    case 'octave':
      return settings.octaves === fn.value;
    case 'swing':
      return settings.swing === fn.value;
  }
}

/**
 * Secuencia de notas que recorre el arpegiador.
 * `played` va en orden de pulsación (se usa para ORDER).
 */
export function arpSequence(played: readonly number[], mode: ArpMode, octaves: number): number[] {
  const unique = played.filter((n, i) => played.indexOf(n) === i);
  if (!unique.length) return [];
  const spread = (notes: number[]) => {
    const out: number[] = [];
    for (let o = 0; o < octaves; o++) for (const n of notes) if (n + o * 12 <= 127) out.push(n + o * 12);
    return out;
  };
  const sorted = [...unique].sort((a, b) => a - b);
  const up = spread(sorted);
  switch (mode) {
    case 'UP':
    case 'RAND':
      return up;
    case 'DOWN':
      return [...up].reverse();
    case 'INCL':
      return [...up, ...[...up].reverse()];
    case 'EXCL':
      return up.length < 3 ? up : [...up, ...up.slice(1, -1).reverse()];
    case 'ORDER':
      return spread(unique);
  }
}

/** Milisegundos hasta el siguiente paso del arpegio/Note Repeat, con swing en pares. */
export function arpStepMs(tempo: number, division: ArpDivision, stepIndex: number, swing: ArpSwing): number {
  const base = (60000 / tempo) * DIVISION_BEATS[division];
  const s = swing / 100;
  return stepIndex % 2 === 0 ? base * 2 * s : base * 2 * (1 - s);
}

/** Tap Tempo: media de los últimos toques (se reinicia si pasan más de 2 s). */
export function tapTempo(taps: readonly number[], now: number): { taps: number[]; tempo: number | null } {
  const recent = [...taps.filter((t) => now - t < 2000), now].slice(-4);
  if (recent.length < 2) return { taps: recent, tempo: null };
  const gaps = recent.slice(1).map((t, i) => t - recent[i]);
  const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  return { taps: recent, tempo: Math.max(30, Math.min(240, Math.round(60000 / avg))) };
}

/** Velocidad de un pad según la altura del golpe (arriba = más fuerte), o 127 con FULL LEVEL. */
export function padVelocity(yNorm: number, fullLevel: boolean): number {
  if (fullLevel) return 127;
  const y = Math.min(1, Math.max(0, yNorm));
  return Math.round(127 - y * 87);
}
