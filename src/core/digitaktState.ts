/**
 * Máquina de estados pura del simulador Elektron Digitakt II.
 *
 * Modela el flujo de trabajo real de la máquina:
 * - 16 pistas de audio estéreo con 5 máquinas SRC (Oneshot, Werp, Repitch, Stretch, Grid)
 *   y 6 máquinas de filtro (Multi-Mode, Lowpass 4, Legacy LP/HP, Comb−, Comb+, EQ).
 * - Páginas de parámetros TRIG · SRC · FLTR · AMP · FX · MOD (3 LFO) controladas por los
 *   encoders A–H, con subpáginas al pulsar de nuevo el botón de página.
 * - Secuenciador de hasta 128 pasos (8 páginas), Grid Recording, Live Recording,
 *   Parameter Locks, trigs sin nota (trigless locks), Trig Conditions, probabilidad,
 *   microtiming, secuenciador euclidiano, longitud por pista (polirritmias), Fill.
 * - Mute Mode global/de patrón, modo teclado cromático, Trig Modes, bancos A–H × 16 patrones,
 *   cambio de patrón cuantizado, Song Mode, Perform Kit, Save/Reload, Copy/Clear/Paste,
 *   Control All, Send FX (Delay, Reverb, Chorus, Compresor) y Mixer.
 *
 * Todo es inmutable: cada acción devuelve un estado nuevo para que React y el motor de
 * audio lean siempre la misma fuente de verdad.
 */

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export type DtPage = 'TRIG' | 'SRC' | 'FLTR' | 'AMP' | 'FX' | 'MOD';
export type DtMachine = 'ONESHOT' | 'WERP' | 'REPITCH' | 'STRETCH' | 'GRID';
export type DtFilterMachine = 'MULTI' | 'LP4' | 'LEGACY' | 'COMB-' | 'COMB+' | 'EQ';
export type DtRecMode = 'OFF' | 'GRID' | 'LIVE';
export type DtMuteMode = null | 'GLOBAL' | 'PATTERN';
export type DtTrigMode = 'TRACKS' | 'CHROMATIC' | 'VELOCITY' | 'SLICES' | 'SAMPLES';
export type DtModifier = null | 'TRK' | 'PTN' | 'BANK';
export type DtMenu =
  | null
  | 'MACHINE'
  | 'FILTER_MACHINE'
  | 'SEND_FX'
  | 'MIXER'
  | 'SCALE'
  | 'SEQUENCER'
  | 'TEMPO'
  | 'SAMPLES'
  | 'QUANTIZE'
  | 'SETTINGS'
  | 'KB_SETUP'
  | 'SONG';
export type DtPresetId = 'techno' | 'breaks' | 'blank';

export type DtStep = {
  /** Trig de nota (rojo en el hardware). */
  trig: boolean;
  /** Trigless lock (amarillo): bloquea parámetros sin disparar la nota. */
  lock: boolean;
  /** Parameter Locks del paso: id de parámetro → valor. */
  locks: Record<string, number> | null;
};

export type DtTrack = {
  id: number;
  name: string;
  machine: DtMachine;
  filterMachine: DtFilterMachine;
  /** Longitud propia de la pista (solo se usa con escala PER TRACK). */
  length: number;
  params: Record<string, number>;
  steps: DtStep[];
};

export type DtPattern = {
  tracks: DtTrack[];
  /** Longitud maestra del patrón: 1..128 pasos. */
  length: number;
  /** Índice en DT_SCALE_SPEEDS. */
  scale: number;
  scaleMode: 'PATTERN' | 'TRACK';
  /** Mutes guardados en el patrón (Pattern Mute, morado). */
  mutes: boolean[];
  /** Parámetros de Send FX (Delay, Reverb, Chorus, Compresor). */
  fx: Record<string, number>;
};

export type DtClipboard =
  | { kind: 'PATTERN'; data: DtPattern }
  | { kind: 'PAGE'; data: DtStep[] }
  | { kind: 'STEP'; data: DtStep }
  | { kind: 'TRACK'; data: DtTrack };

export type DtAudition = {
  track: number;
  /** Semitonos relativos a la nota de la pista. */
  note?: number;
  velocity?: number;
  slice?: number;
  sample?: number;
};

export type DigitaktState = {
  presetId: DtPresetId;
  patterns: Record<string, DtPattern>;
  /** Patrón activo, p. ej. «A01». */
  current: string;
  /** Patrón en cola (cambia al final del patrón actual). */
  queued: string | null;
  /** Copia guardada con FUNC + YES para recuperarla con FUNC + NO. */
  saved: Record<string, DtPattern>;
  activeTrack: number;
  page: DtPage;
  subpage: number;
  menu: DtMenu;
  menuSub: number;
  menuCursor: number;
  recMode: DtRecMode;
  playing: boolean;
  paused: boolean;
  funcHeld: boolean;
  modifier: DtModifier;
  pendingBank: number | null;
  heldStep: number | null;
  viewPage: number;
  muteMode: DtMuteMode;
  globalMutes: boolean[];
  trigMode: DtTrigMode;
  kbOctave: number;
  kbScale: number;
  tempo: number;
  swing: number;
  mainVolume: number;
  liveQuantize: number;
  ptnChange: 'SEQ' | 'DIRECT';
  perform: boolean;
  performSnapshot: DtTrack[] | null;
  songMode: boolean;
  fillActive: boolean;
  clipboard: DtClipboard | null;
  lastRecPress: number;
  tapTimes: number[];
  flash: string | null;
  stats: { saves: number; reloads: number; fills: number; controlAll: number; liveTrigs: number };
};

export type DtParamDef = {
  id: string;
  label: string;
  min: number;
  max: number;
  def: number;
  options?: readonly string[];
  /** false = parámetro global de pista (no admite P-Lock). */
  lockable?: boolean;
  fmt?: (v: number) => string;
};

export type DtSlot = {
  /** Id del parámetro (o clave del menú); null = encoder sin función en esta página. */
  id: string | null;
  label: string;
  valueText: string;
  norm: number;
  locked: boolean;
  bipolar: boolean;
};

export type DtScreen = {
  title: string;
  subtitle: string;
  slots: DtSlot[];
};

// ---------------------------------------------------------------------------
// Constantes
// ---------------------------------------------------------------------------

export const DT_TRACKS = 16;
export const DT_MAX_STEPS = 128;
export const DT_BANKS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const;
export const DT_PAGES: readonly DtPage[] = ['TRIG', 'SRC', 'FLTR', 'AMP', 'FX', 'MOD'];
export const DT_MACHINES: readonly DtMachine[] = ['ONESHOT', 'WERP', 'REPITCH', 'STRETCH', 'GRID'];
export const DT_FILTER_MACHINES: readonly DtFilterMachine[] = ['MULTI', 'LP4', 'LEGACY', 'COMB-', 'COMB+', 'EQ'];
export const DT_FILTER_MACHINE_NAMES: Record<DtFilterMachine, string> = {
  MULTI: 'MULTI-MODE',
  LP4: 'LOWPASS 4',
  LEGACY: 'LEGACY LP/HP',
  'COMB-': 'COMB −',
  'COMB+': 'COMB +',
  EQ: 'EQUALIZER',
};
export const DT_TRIG_MODES: readonly DtTrigMode[] = ['TRACKS', 'CHROMATIC', 'VELOCITY', 'SLICES', 'SAMPLES'];
export const DT_SCALE_SPEEDS: readonly { label: string; mult: number }[] = [
  { label: '1/8X', mult: 0.125 },
  { label: '1/4X', mult: 0.25 },
  { label: '1/2X', mult: 0.5 },
  { label: '3/4X', mult: 0.75 },
  { label: '1X', mult: 1 },
  { label: '3/2X', mult: 1.5 },
  { label: '2X', mult: 2 },
];
export const DT_SCALE_DEFAULT = 4;

/** Samples de fábrica del simulador (se sintetizan en el motor de audio). */
export const DT_SAMPLES: readonly { id: number; name: string; kind: string }[] = [
  { id: 0, name: 'BD DEEP', kind: 'kick' },
  { id: 1, name: 'BD PUNCH', kind: 'kick' },
  { id: 2, name: 'SD TIGHT', kind: 'snare' },
  { id: 3, name: 'SD NOISE', kind: 'snare' },
  { id: 4, name: 'CLAP', kind: 'clap' },
  { id: 5, name: 'RIM', kind: 'perc' },
  { id: 6, name: 'CH HAT', kind: 'hat' },
  { id: 7, name: 'OH HAT', kind: 'hat' },
  { id: 8, name: 'RIDE', kind: 'cymbal' },
  { id: 9, name: 'TOM LOW', kind: 'tom' },
  { id: 10, name: 'TOM HI', kind: 'tom' },
  { id: 11, name: 'COWBELL', kind: 'perc' },
  { id: 12, name: 'SHAKER', kind: 'perc' },
  { id: 13, name: 'BASS SUB', kind: 'tonal' },
  { id: 14, name: 'CHORD STAB', kind: 'tonal' },
  { id: 15, name: 'VOX AH', kind: 'tonal' },
  { id: 16, name: 'BREAK 120', kind: 'loop' },
  { id: 17, name: 'ZAP', kind: 'fx' },
  { id: 18, name: 'METAL', kind: 'perc' },
  { id: 19, name: 'NOISE SWEEP', kind: 'fx' },
];

export const DT_LEN_VALUES: readonly (number | 'INF')[] = [
  0.125, 0.188, 0.25, 0.375, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64, 96, 128, 'INF',
];
const LEN_DEFAULT = 6;

function fmtLen(i: number): string {
  const v = DT_LEN_VALUES[i];
  if (v === 'INF') return 'INF';
  const names: Record<number, string> = { 0.125: '1/128', 0.25: '1/64', 0.5: '1/32', 1: '1/16', 2: '1/8', 4: '1/4', 8: '1/2', 16: '1/1' };
  return names[v] ?? String(v);
}

function buildConditions(): string[] {
  const out = ['---', 'FILL', '!FILL', 'PRE', '!PRE', 'NEI', '!NEI', '1ST', '!1ST'];
  for (let b = 2; b <= 8; b++) for (let a = 1; a <= b; a++) out.push(`${a}:${b}`);
  return out;
}
export const DT_CONDITIONS: readonly string[] = buildConditions();

export const DT_LFO_WAVES = ['TRI', 'SIN', 'SQR', 'SAW', 'EXP', 'RMP', 'RND'] as const;
export const DT_LFO_MODES = ['FREE', 'TRIG', 'HOLD', 'ONE', 'HALF'] as const;
export const DT_LFO_MULTS: readonly number[] = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048];
export const DT_LFO_DESTS = [
  'NONE',
  'TUNE',
  'STRT',
  'LEN',
  'SLIC',
  'LEV',
  'FREQ',
  'RESO',
  'ENV',
  'PAN',
  'VOL',
  'OVR',
  'BR',
  'SRR',
  'CHR',
  'DEL',
  'REV',
  'L2.SPD',
  'L2.DEP',
  'L3.SPD',
  'L3.DEP',
] as const;
export type DtLfoDest = (typeof DT_LFO_DESTS)[number];

/** Parámetro de pista que modula cada destino de LFO. */
export const DT_LFO_DEST_PARAM: Partial<Record<DtLfoDest, string>> = {
  TUNE: 'src.tune',
  STRT: 'src.strt',
  LEN: 'src.len',
  SLIC: 'src.slic',
  LEV: 'src.lev',
  FREQ: 'flt.freq',
  RESO: 'flt.reso',
  ENV: 'flt.env',
  PAN: 'amp.pan',
  VOL: 'amp.vol',
  OVR: 'fx.ovr',
  BR: 'fx.br',
  SRR: 'fx.srr',
  CHR: 'fx.chr',
  DEL: 'fx.del',
  REV: 'fx.rev',
  'L2.SPD': 'lfo2.spd',
  'L2.DEP': 'lfo2.dep',
  'L3.SPD': 'lfo3.spd',
  'L3.DEP': 'lfo3.dep',
};

const signed = (v: number) => (v > 0 ? `+${v}` : `${v}`);
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export function noteName(midi: number): string {
  return `${NOTE_NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
}

function lfoDefs(n: 1 | 2 | 3): DtParamDef[] {
  return [
    { id: `lfo${n}.spd`, label: 'SPD', min: -64, max: 63, def: 32, fmt: signed },
    { id: `lfo${n}.mult`, label: 'MULT', min: 0, max: DT_LFO_MULTS.length - 1, def: 2, options: DT_LFO_MULTS.map((m) => (m >= 1024 ? `${m / 1024}K` : String(m))) },
    { id: `lfo${n}.fade`, label: 'FADE', min: -64, max: 63, def: 0, fmt: signed },
    { id: `lfo${n}.dest`, label: 'DEST', min: 0, max: DT_LFO_DESTS.length - 1, def: 0, options: DT_LFO_DESTS },
    { id: `lfo${n}.wave`, label: 'WAVE', min: 0, max: DT_LFO_WAVES.length - 1, def: 0, options: DT_LFO_WAVES },
    { id: `lfo${n}.sph`, label: 'SPH', min: 0, max: 127, def: 0 },
    { id: `lfo${n}.mode`, label: 'MODE', min: 0, max: DT_LFO_MODES.length - 1, def: 0, options: DT_LFO_MODES },
    { id: `lfo${n}.dep`, label: 'DEP', min: -64, max: 63, def: 0, fmt: signed },
  ];
}

const PARAM_LIST: DtParamDef[] = [
  // TRIG · página 1
  { id: 'trig.note', label: 'NOTE', min: -24, max: 24, def: 0, fmt: (v) => noteName(60 + v) },
  { id: 'trig.vel', label: 'VEL', min: 1, max: 127, def: 100 },
  { id: 'trig.len', label: 'LEN', min: 0, max: DT_LEN_VALUES.length - 1, def: LEN_DEFAULT, fmt: fmtLen },
  { id: 'trig.prob', label: 'PROB', min: 0, max: 100, def: 100, fmt: (v) => `${v}%` },
  { id: 'trig.lfot', label: 'LFO.T', min: 0, max: 1, def: 1, options: ['OFF', 'ON'] },
  { id: 'trig.fltt', label: 'FLT.T', min: 0, max: 1, def: 1, options: ['OFF', 'ON'] },
  { id: 'trig.cond', label: 'COND', min: 0, max: DT_CONDITIONS.length - 1, def: 0, options: DT_CONDITIONS },
  { id: 'trig.utim', label: 'μTIM', min: -23, max: 23, def: 0, fmt: (v) => (v === 0 ? '0' : `${signed(v)}/384`) },
  // TRIG · página 2 (Euclidiano)
  { id: 'euc.on', label: 'EUCL', min: 0, max: 1, def: 0, options: ['OFF', 'ON'], lockable: false },
  { id: 'euc.pl1', label: 'PL1', min: 0, max: 16, def: 4, lockable: false },
  { id: 'euc.ro1', label: 'RO1', min: 0, max: 15, def: 0, lockable: false },
  { id: 'euc.pl2', label: 'PL2', min: 0, max: 16, def: 0, lockable: false },
  { id: 'euc.ro2', label: 'RO2', min: 0, max: 15, def: 0, lockable: false },
  { id: 'euc.tro', label: 'TRO', min: 0, max: 15, def: 0, lockable: false },
  { id: 'euc.op', label: 'BOOL', min: 0, max: 3, def: 0, options: ['OR', 'AND', 'XOR', 'SUB'], lockable: false },
  // SRC
  { id: 'src.tune', label: 'TUNE', min: -24, max: 24, def: 0, fmt: signed },
  { id: 'src.play', label: 'PLAY', min: 0, max: 3, def: 0, options: ['FWD', 'REV', 'FWD LP', 'REV LP'] },
  { id: 'src.samp', label: 'SAMP', min: 0, max: DT_SAMPLES.length - 1, def: 0, fmt: (v) => String(v + 1).padStart(3, '0') },
  { id: 'src.slic', label: 'SLIC', min: 0, max: 15, def: 0, fmt: (v) => String(v + 1) },
  { id: 'src.strt', label: 'STRT', min: 0, max: 127, def: 0 },
  { id: 'src.len', label: 'LEN', min: 0, max: 127, def: 127 },
  { id: 'src.loop', label: 'LOOP', min: 0, max: 127, def: 0 },
  { id: 'src.lev', label: 'LEV', min: 0, max: 127, def: 100 },
  // FLTR · página 1
  { id: 'flt.atk', label: 'ATK', min: 0, max: 127, def: 0 },
  { id: 'flt.dec', label: 'DEC', min: 0, max: 127, def: 64 },
  { id: 'flt.sus', label: 'SUS', min: 0, max: 127, def: 0 },
  { id: 'flt.rel', label: 'REL', min: 0, max: 127, def: 64 },
  { id: 'flt.freq', label: 'FREQ', min: 0, max: 127, def: 127 },
  { id: 'flt.reso', label: 'RESO', min: 0, max: 127, def: 0 },
  { id: 'flt.type', label: 'TYPE', min: 0, max: 127, def: 0, fmt: (v) => (v < 22 ? 'LP' : v < 64 ? `LP>BP` : v < 106 ? 'BP>HP' : 'HP') },
  { id: 'flt.env', label: 'ENV', min: -64, max: 63, def: 0, fmt: signed },
  // FLTR · página 2 (Base-Width)
  { id: 'flt.base', label: 'BASE', min: 0, max: 127, def: 0 },
  { id: 'flt.wdth', label: 'WDTH', min: 0, max: 127, def: 127 },
  // AMP
  { id: 'amp.atk', label: 'ATK', min: 0, max: 127, def: 0 },
  { id: 'amp.hold', label: 'HOLD', min: 0, max: 127, def: 0 },
  { id: 'amp.dec', label: 'DEC', min: 0, max: 127, def: 64 },
  { id: 'amp.sus', label: 'SUS', min: 0, max: 127, def: 0 },
  { id: 'amp.rel', label: 'REL', min: 0, max: 127, def: 24 },
  { id: 'amp.mode', label: 'MODE', min: 0, max: 1, def: 0, options: ['AHD', 'ADSR'] },
  { id: 'amp.pan', label: 'PAN', min: -64, max: 63, def: 0, fmt: (v) => (v === 0 ? 'C' : v < 0 ? `L${-v}` : `R${v}`) },
  { id: 'amp.vol', label: 'VOL', min: 0, max: 127, def: 100 },
  // FX de pista
  { id: 'fx.br', label: 'BR', min: 0, max: 127, def: 0 },
  { id: 'fx.srr', label: 'SRR', min: 0, max: 127, def: 0 },
  { id: 'fx.ovr', label: 'OVR', min: 0, max: 127, def: 0 },
  { id: 'fx.chr', label: 'CHR', min: 0, max: 127, def: 0 },
  { id: 'fx.del', label: 'DEL', min: 0, max: 127, def: 0 },
  { id: 'fx.rev', label: 'REV', min: 0, max: 127, def: 0 },
  // MOD · LFO 1–3
  ...lfoDefs(1),
  ...lfoDefs(2),
  ...lfoDefs(3),
];

export const DT_PARAMS: Readonly<Record<string, DtParamDef>> = Object.fromEntries(PARAM_LIST.map((p) => [p.id, p]));

/** Distribución de encoders A–H por página y subpágina (null = sin función). */
export const DT_PAGE_LAYOUT: Record<DtPage, readonly (readonly (string | null)[])[]> = {
  TRIG: [
    ['trig.note', 'trig.vel', 'trig.len', 'trig.prob', 'trig.lfot', 'trig.fltt', 'trig.cond', 'trig.utim'],
    ['euc.on', 'euc.pl1', 'euc.ro1', 'euc.pl2', 'euc.ro2', 'euc.tro', 'euc.op', null],
  ],
  SRC: [['src.tune', 'src.play', 'src.samp', 'src.slic', 'src.strt', 'src.len', 'src.loop', 'src.lev']],
  FLTR: [
    ['flt.atk', 'flt.dec', 'flt.sus', 'flt.rel', 'flt.freq', 'flt.reso', 'flt.type', 'flt.env'],
    ['flt.base', 'flt.wdth', null, null, null, null, null, null],
  ],
  AMP: [['amp.atk', 'amp.hold', 'amp.dec', 'amp.sus', 'amp.rel', 'amp.mode', 'amp.pan', 'amp.vol']],
  FX: [['fx.br', 'fx.srr', 'fx.ovr', null, 'fx.chr', 'fx.del', 'fx.rev', null]],
  MOD: [
    lfoDefs(1).map((d) => d.id),
    lfoDefs(2).map((d) => d.id),
    lfoDefs(3).map((d) => d.id),
  ],
};

export const DT_SUBPAGE_NAMES: Record<DtPage, readonly string[]> = {
  TRIG: ['TRIG', 'EUCLIDEAN'],
  SRC: ['SRC'],
  FLTR: ['FILTER', 'BASE-WIDTH'],
  AMP: ['AMP'],
  FX: ['FX'],
  MOD: ['LFO 1', 'LFO 2', 'LFO 3'],
};

// Send FX (menú FUNC + FX), 4 subpáginas.
const SEND_FX_LIST: DtParamDef[] = [
  { id: 'dly.time', label: 'TIME', min: 1, max: 128, def: 24 },
  { id: 'dly.x', label: 'X', min: 0, max: 1, def: 0, options: ['OFF', 'ON'] },
  { id: 'dly.wid', label: 'WID', min: 0, max: 127, def: 127 },
  { id: 'dly.fb', label: 'FDBK', min: 0, max: 127, def: 50 },
  { id: 'dly.hpf', label: 'HPF', min: 0, max: 127, def: 0 },
  { id: 'dly.lpf', label: 'LPF', min: 0, max: 127, def: 127 },
  { id: 'dly.rev', label: 'REV', min: 0, max: 127, def: 0 },
  { id: 'dly.vol', label: 'VOL', min: 0, max: 127, def: 110 },
  { id: 'rev.pre', label: 'PRE', min: 0, max: 127, def: 8 },
  { id: 'rev.dec', label: 'DEC', min: 0, max: 127, def: 64 },
  { id: 'rev.freq', label: 'FREQ', min: 0, max: 127, def: 64 },
  { id: 'rev.gain', label: 'GAIN', min: 0, max: 127, def: 32 },
  { id: 'rev.hpf', label: 'HPF', min: 0, max: 127, def: 16 },
  { id: 'rev.lpf', label: 'LPF', min: 0, max: 127, def: 100 },
  { id: 'rev.vol', label: 'VOL', min: 0, max: 127, def: 100 },
  { id: 'chr.dep', label: 'DEP', min: 0, max: 127, def: 64 },
  { id: 'chr.spd', label: 'SPD', min: 0, max: 127, def: 24 },
  { id: 'chr.hpf', label: 'HPF', min: 0, max: 127, def: 0 },
  { id: 'chr.wid', label: 'WID', min: 0, max: 127, def: 127 },
  { id: 'chr.del', label: 'DEL', min: 0, max: 127, def: 0 },
  { id: 'chr.rev', label: 'REV', min: 0, max: 127, def: 0 },
  { id: 'chr.vol', label: 'VOL', min: 0, max: 127, def: 100 },
  { id: 'cmp.thr', label: 'THR', min: 0, max: 127, def: 96 },
  { id: 'cmp.atk', label: 'ATK', min: 0, max: 127, def: 16 },
  { id: 'cmp.rel', label: 'REL', min: 0, max: 127, def: 48 },
  { id: 'cmp.mup', label: 'MUP', min: 0, max: 127, def: 0 },
  { id: 'cmp.rat', label: 'RAT', min: 0, max: 3, def: 1, options: ['2:1', '4:1', '8:1', '20:1'] },
  { id: 'cmp.mix', label: 'MIX', min: 0, max: 127, def: 127 },
];
export const DT_SEND_FX_PARAMS: Readonly<Record<string, DtParamDef>> = Object.fromEntries(SEND_FX_LIST.map((p) => [p.id, p]));
export const DT_SEND_FX_LAYOUT: readonly { name: string; ids: readonly (string | null)[] }[] = [
  { name: 'DELAY', ids: ['dly.time', 'dly.x', 'dly.wid', 'dly.fb', 'dly.hpf', 'dly.lpf', 'dly.rev', 'dly.vol'] },
  { name: 'REVERB', ids: ['rev.pre', 'rev.dec', 'rev.freq', 'rev.gain', 'rev.hpf', 'rev.lpf', null, 'rev.vol'] },
  { name: 'CHORUS', ids: ['chr.dep', 'chr.spd', 'chr.hpf', 'chr.wid', 'chr.del', 'chr.rev', null, 'chr.vol'] },
  { name: 'COMPRESSOR', ids: ['cmp.thr', 'cmp.atk', 'cmp.rel', 'cmp.mup', 'cmp.rat', null, null, 'cmp.mix'] },
];

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(v)));
}

export function patternKey(bank: number, index: number): string {
  return `${DT_BANKS[bank]}${String(index + 1).padStart(2, '0')}`;
}

export function parsePatternKey(key: string): { bank: number; index: number } {
  return { bank: Math.max(0, DT_BANKS.indexOf(key[0] as (typeof DT_BANKS)[number])), index: Number(key.slice(1)) - 1 };
}

function emptyStep(): DtStep {
  return { trig: false, lock: false, locks: null };
}

export function defaultParams(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const def of PARAM_LIST) out[def.id] = def.def;
  return out;
}

function defaultFx(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const def of SEND_FX_LIST) out[def.id] = def.def;
  return out;
}

type TrackSeed = {
  name: string;
  samp: number;
  steps?: number[];
  params?: Record<string, number>;
  machine?: DtMachine;
  filterMachine?: DtFilterMachine;
  locks?: Record<number, Record<string, number>>;
  length?: number;
};

function makeTrack(id: number, seed: TrackSeed): DtTrack {
  const steps = Array.from({ length: DT_MAX_STEPS }, emptyStep);
  for (const s of seed.steps ?? []) steps[s] = { trig: true, lock: false, locks: null };
  for (const [idx, locks] of Object.entries(seed.locks ?? {})) {
    const i = Number(idx);
    steps[i] = { ...steps[i], locks: { ...locks } };
  }
  return {
    id,
    name: seed.name,
    machine: seed.machine ?? 'ONESHOT',
    filterMachine: seed.filterMachine ?? 'MULTI',
    length: seed.length ?? 16,
    params: { ...defaultParams(), 'src.samp': seed.samp, ...(seed.params ?? {}) },
    steps,
  };
}

const DEFAULT_TRACK_SAMPLES = [0, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];

export function createEmptyPattern(): DtPattern {
  return {
    tracks: DEFAULT_TRACK_SAMPLES.map((samp, i) => makeTrack(i, { name: DT_SAMPLES[samp].name, samp })),
    length: 16,
    scale: DT_SCALE_DEFAULT,
    scaleMode: 'PATTERN',
    mutes: Array(DT_TRACKS).fill(false),
    fx: defaultFx(),
  };
}

function seedsToPattern(seeds: TrackSeed[], extra: Partial<DtPattern> = {}): DtPattern {
  const base = createEmptyPattern();
  const tracks = base.tracks.map((t, i) => (seeds[i] ? makeTrack(i, seeds[i]) : t));
  return { ...base, tracks, ...extra };
}

function technoPatterns(): Record<string, DtPattern> {
  const common = (extraHat: number[]): TrackSeed[] => [
    { name: 'BD DEEP', samp: 0, steps: [0, 4, 8, 12], params: { 'amp.dec': 70, 'fx.ovr': 18 } },
    { name: 'SD TIGHT', samp: 2, steps: [4, 12], params: { 'fx.rev': 28, 'amp.dec': 50 } },
    { name: 'CLAP', samp: 4, steps: [12], params: { 'fx.rev': 54, 'amp.pan': -10 }, locks: { 12: { 'trig.cond': DT_CONDITIONS.indexOf('2:2') } } },
    { name: 'RIM', samp: 5, steps: [3, 10], params: { 'fx.del': 64, 'amp.pan': 22 } },
    { name: 'CH HAT', samp: 6, steps: [2, 6, 10, 14, ...extraHat], params: { 'amp.dec': 30, 'amp.pan': 12, 'lfo1.dest': DT_LFO_DESTS.indexOf('FREQ'), 'lfo1.dep': 28, 'lfo1.spd': 24 } },
    { name: 'OH HAT', samp: 7, steps: [], params: { 'amp.dec': 58, 'amp.pan': -14 } },
    { name: 'RIDE', samp: 8, steps: [], params: { 'fx.rev': 40 } },
    { name: 'TOM LOW', samp: 9, steps: [] },
    { name: 'TOM HI', samp: 10, steps: [] },
    { name: 'COWBELL', samp: 11, steps: [] },
    { name: 'SHAKER', samp: 12, steps: [] },
    {
      name: 'BASS SUB',
      samp: 13,
      steps: [2, 7, 10, 15],
      params: { 'trig.note': -12, 'trig.len': 8, 'amp.mode': 1, 'amp.sus': 100, 'amp.rel': 18, 'flt.freq': 58, 'flt.reso': 46, 'flt.env': 30, 'flt.dec': 38 },
      locks: { 7: { 'trig.note': -9 }, 15: { 'trig.note': -5, 'flt.freq': 80 } },
    },
    { name: 'CHORD STAB', samp: 14, steps: [6], params: { 'fx.del': 76, 'fx.rev': 44, 'amp.dec': 40, 'flt.freq': 82 } },
    { name: 'VOX AH', samp: 15, steps: [] },
    { name: 'BREAK 120', samp: 16, steps: [], machine: 'GRID' },
    { name: 'ZAP', samp: 17, steps: [] },
  ];
  const a01 = seedsToPattern(common([]));
  const a02 = seedsToPattern(common([1, 9]));
  // A02: variación con open hat y fill condicional
  a02.tracks[5] = makeTrack(5, { name: 'OH HAT', samp: 7, steps: [2, 10, 14], params: { 'amp.dec': 58, 'amp.pan': -14 }, locks: { 14: { 'trig.cond': DT_CONDITIONS.indexOf('FILL') } } });
  a02.tracks[8] = makeTrack(8, { name: 'TOM HI', samp: 10, steps: [13, 14, 15], locks: { 13: { 'trig.cond': DT_CONDITIONS.indexOf('FILL') }, 14: { 'trig.cond': DT_CONDITIONS.indexOf('FILL'), 'trig.note': -3 }, 15: { 'trig.cond': DT_CONDITIONS.indexOf('FILL'), 'trig.note': -7 } } });
  return { A01: a01, A02: a02 };
}

function breaksPatterns(): Record<string, DtPattern> {
  const sliceLocks: Record<number, Record<string, number>> = {};
  const order = [0, 1, 2, 3, 4, 5, 6, 7, 0, 1, 10, 11, 4, 13, 6, 15];
  order.forEach((slice, i) => {
    sliceLocks[i] = { 'src.slic': slice };
  });
  sliceLocks[10] = { 'src.slic': 4, 'trig.cond': DT_CONDITIONS.indexOf('1:2') };
  sliceLocks[11] = { 'src.slic': 12, 'trig.prob': 60 };
  const seeds: TrackSeed[] = [
    { name: 'BREAK 120', samp: 16, machine: 'GRID', steps: Array.from({ length: 16 }, (_, i) => i), locks: sliceLocks, params: { 'fx.ovr': 24, 'flt.freq': 112 } },
    { name: 'BD PUNCH', samp: 1, steps: [0, 10], params: { 'amp.vol': 90 } },
    { name: 'SD NOISE', samp: 3, steps: [], params: {} },
    { name: 'CLAP', samp: 4, steps: [] },
    { name: 'CH HAT', samp: 6, steps: [] },
    { name: 'OH HAT', samp: 7, steps: [] },
    { name: 'RIDE', samp: 8, steps: [] },
    { name: 'TOM LOW', samp: 9, steps: [] },
    { name: 'TOM HI', samp: 10, steps: [] },
    { name: 'COWBELL', samp: 11, steps: [] },
    { name: 'SHAKER', samp: 12, steps: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22], length: 12, params: { 'amp.pan': 28, 'trig.vel': 70 } },
    {
      name: 'BASS SUB',
      samp: 13,
      steps: [0, 3, 6, 11, 14],
      params: { 'trig.note': -12, 'trig.len': 10, 'amp.mode': 1, 'amp.sus': 96, 'flt.freq': 64, 'flt.reso': 60, 'flt.env': 24 },
      locks: { 6: { 'trig.note': -10 }, 14: { 'trig.note': -7 } },
    },
    { name: 'CHORD STAB', samp: 14, steps: [], params: { 'fx.del': 70 } },
    { name: 'VOX AH', samp: 15, steps: [8], params: { 'fx.rev': 70, 'fx.del': 40, 'trig.cond': 0 }, locks: { 8: { 'trig.cond': DT_CONDITIONS.indexOf('1:4') } } },
    { name: 'METAL', samp: 18, steps: [] },
    { name: 'NOISE SWEEP', samp: 19, steps: [] },
  ];
  return { A01: seedsToPattern(seeds, { scaleMode: 'TRACK' }) };
}

export function createDigitaktPreset(presetId: DtPresetId = 'techno'): DigitaktState {
  const patterns = presetId === 'techno' ? technoPatterns() : presetId === 'breaks' ? breaksPatterns() : { A01: createEmptyPattern() };
  return {
    presetId,
    patterns,
    current: 'A01',
    queued: null,
    saved: {},
    activeTrack: 0,
    page: 'SRC',
    subpage: 0,
    menu: null,
    menuSub: 0,
    menuCursor: 0,
    recMode: 'OFF',
    playing: false,
    paused: false,
    funcHeld: false,
    modifier: null,
    pendingBank: null,
    heldStep: null,
    viewPage: 0,
    muteMode: null,
    globalMutes: Array(DT_TRACKS).fill(false),
    trigMode: 'TRACKS',
    kbOctave: 0,
    kbScale: 0,
    tempo: presetId === 'breaks' ? 96 : 124,
    swing: presetId === 'breaks' ? 58 : 50,
    mainVolume: 80,
    liveQuantize: 0,
    ptnChange: 'SEQ',
    perform: false,
    performSnapshot: null,
    songMode: false,
    fillActive: false,
    clipboard: null,
    lastRecPress: -Infinity,
    tapTimes: [],
    flash: presetId === 'breaks' ? 'PROJECT: BREAKS' : presetId === 'blank' ? 'PROJECT: INIT' : 'PROJECT: TECHNO',
    stats: { saves: 0, reloads: 0, fills: 0, controlAll: 0, liveTrigs: 0 },
  };
}

// ---------------------------------------------------------------------------
// Lectura de estado
// ---------------------------------------------------------------------------

export function currentPattern(s: DigitaktState): DtPattern {
  return s.patterns[s.current] ?? createEmptyPattern();
}

export function activeTrackOf(s: DigitaktState): DtTrack {
  return currentPattern(s).tracks[s.activeTrack];
}

export function trackLength(pattern: DtPattern, track: number): number {
  return pattern.scaleMode === 'TRACK' ? pattern.tracks[track].length : pattern.length;
}

export function pageCount(s: DigitaktState): number {
  return Math.max(1, Math.ceil(trackLength(currentPattern(s), s.activeTrack) / 16));
}

export function isTrackMuted(s: DigitaktState, track: number): boolean {
  return s.globalMutes[track] || currentPattern(s).mutes[track];
}

export function formatParam(def: DtParamDef, v: number): string {
  if (def.options) return def.options[clamp(v, def.min, def.max) - def.min] ?? String(v);
  if (def.fmt) return def.fmt(v);
  return String(v);
}

/** Valor efectivo de un parámetro en un paso (P-Lock si existe, si no el de la pista). */
export function effectiveParam(track: DtTrack, stepIdx: number | null, id: string): number {
  if (stepIdx !== null) {
    const lock = track.steps[stepIdx]?.locks?.[id];
    if (lock !== undefined) return lock;
  }
  return track.params[id] ?? DT_PARAMS[id]?.def ?? 0;
}

/** Todos los parámetros de la pista con los P-Locks del paso aplicados. */
export function resolveStepParams(track: DtTrack, stepIdx: number): Record<string, number> {
  const locks = track.steps[stepIdx]?.locks;
  return locks ? { ...track.params, ...locks } : track.params;
}

function slot(def: DtParamDef | undefined, value: number, locked: boolean): DtSlot {
  if (!def) return { id: null, label: '', valueText: '', norm: 0, locked: false, bipolar: false };
  return {
    id: def.id,
    label: def.label,
    valueText: formatParam(def, value),
    norm: def.max > def.min ? (value - def.min) / (def.max - def.min) : 0,
    locked,
    bipolar: def.min < 0,
  };
}

function menuSlot(id: string, label: string, valueText: string, norm: number): DtSlot {
  return { id, label, valueText, norm, locked: false, bipolar: false };
}

const EMPTY_SLOT: DtSlot = { id: null, label: '', valueText: '', norm: 0, locked: false, bipolar: false };

/** Contenido de pantalla + función de los 8 encoders A–H en el contexto actual. */
export function getScreen(s: DigitaktState): DtScreen {
  const pattern = currentPattern(s);
  const track = pattern.tracks[s.activeTrack];
  switch (s.menu) {
    case 'SEND_FX': {
      const layout = DT_SEND_FX_LAYOUT[s.menuSub % DT_SEND_FX_LAYOUT.length];
      return {
        title: `SEND FX · ${layout.name}`,
        subtitle: `${s.menuSub + 1}/4 · FX ⟳`,
        slots: layout.ids.map((id) => (id ? slot(DT_SEND_FX_PARAMS[id], pattern.fx[id] ?? DT_SEND_FX_PARAMS[id].def, false) : EMPTY_SLOT)),
      };
    }
    case 'MIXER': {
      const offset = s.menuSub % 2 === 0 ? 0 : 8;
      return {
        title: `MIXER · T${offset + 1}–T${offset + 8}`,
        subtitle: 'MOD ⟳',
        slots: Array.from({ length: 8 }, (_, i) => {
          const t = pattern.tracks[offset + i];
          const v = t.params['amp.vol'];
          return menuSlot(`mix.${offset + i}`, `T${offset + i + 1}`, String(v), v / 127);
        }),
      };
    }
    case 'SCALE': {
      const slots = [
        menuSlot('scale.mode', 'MODE', pattern.scaleMode === 'PATTERN' ? 'PTN' : 'TRK', pattern.scaleMode === 'PATTERN' ? 0 : 1),
        menuSlot('scale.len', 'LEN', String(pattern.length), (pattern.length - 1) / 127),
        menuSlot('scale.speed', 'SCALE', DT_SCALE_SPEEDS[pattern.scale].label, pattern.scale / (DT_SCALE_SPEEDS.length - 1)),
        pattern.scaleMode === 'TRACK'
          ? menuSlot('scale.trk', `T${s.activeTrack + 1}LEN`, String(track.length), (track.length - 1) / 127)
          : EMPTY_SLOT,
        EMPTY_SLOT,
        EMPTY_SLOT,
        EMPTY_SLOT,
        EMPTY_SLOT,
      ];
      return { title: 'SCALE SETUP', subtitle: pattern.scaleMode === 'TRACK' ? 'PER TRACK' : 'PER PATTERN', slots };
    }
    case 'SEQUENCER':
      return {
        title: 'SEQUENCER',
        subtitle: 'SWING · PTN CHG',
        slots: [
          menuSlot('seq.swing', 'SWNG', `${s.swing}%`, (s.swing - 50) / 30),
          menuSlot('seq.chg', 'CHG', s.ptnChange, s.ptnChange === 'SEQ' ? 0 : 1),
          EMPTY_SLOT,
          EMPTY_SLOT,
          EMPTY_SLOT,
          EMPTY_SLOT,
          EMPTY_SLOT,
          EMPTY_SLOT,
        ],
      };
    case 'TEMPO':
      return {
        title: 'TEMPO',
        subtitle: 'LEVEL/DATA · FUNC+TAP',
        slots: [
          menuSlot('tempo.bpm', 'BPM', s.tempo.toFixed(1), (s.tempo - 30) / 270),
          menuSlot('seq.swing', 'SWNG', `${s.swing}%`, (s.swing - 50) / 30),
          EMPTY_SLOT,
          EMPTY_SLOT,
          EMPTY_SLOT,
          EMPTY_SLOT,
          EMPTY_SLOT,
          EMPTY_SLOT,
        ],
      };
    case 'QUANTIZE':
      return {
        title: 'QUANTIZE',
        subtitle: 'LIVE REC',
        slots: [menuSlot('quant.live', 'LIVE', `${Math.round((s.liveQuantize / 127) * 100)}%`, s.liveQuantize / 127), ...Array(7).fill(EMPTY_SLOT)],
      };
    case 'KB_SETUP':
      return {
        title: 'KEYBOARD SETUP',
        subtitle: 'TRIG MODE',
        slots: [
          menuSlot('kb.oct', 'OCT', signed(s.kbOctave), (s.kbOctave + 3) / 6),
          menuSlot('kb.mode', 'MODE', s.trigMode, DT_TRIG_MODES.indexOf(s.trigMode) / (DT_TRIG_MODES.length - 1)),
          ...Array(6).fill(EMPTY_SLOT),
        ],
      };
    case 'MACHINE':
    case 'FILTER_MACHINE':
    case 'SAMPLES':
    case 'SETTINGS':
    case 'SONG':
      return { title: menuTitle(s.menu), subtitle: 'YES ✓ · NO ✕', slots: Array(8).fill(EMPTY_SLOT) };
    default:
      break;
  }

  const layout = DT_PAGE_LAYOUT[s.page][s.subpage % DT_PAGE_LAYOUT[s.page].length];
  const held = s.heldStep;
  const slots = layout.map((id) => {
    if (!id) return EMPTY_SLOT;
    const def = DT_PARAMS[id];
    if (id === 'src.slic' && track.machine !== 'GRID') {
      return { ...EMPTY_SLOT, id: null, label: 'SLIC', valueText: '—' };
    }
    const locked = held !== null && track.steps[held]?.locks?.[id] !== undefined;
    return slot(def, effectiveParam(track, held, id), locked);
  });
  const subNames = DT_SUBPAGE_NAMES[s.page];
  const pageName = subNames[s.subpage % subNames.length];
  const machineLabel =
    s.page === 'SRC' ? track.machine : s.page === 'FLTR' && s.subpage === 0 ? DT_FILTER_MACHINE_NAMES[track.filterMachine] : '';
  return {
    title: pageName,
    subtitle: held !== null ? `LOCK STEP ${held + 1}` : machineLabel,
    slots,
  };
}

export function menuTitle(menu: DtMenu): string {
  switch (menu) {
    case 'MACHINE':
      return 'MACHINE';
    case 'FILTER_MACHINE':
      return 'FILTER MACHINE';
    case 'SAMPLES':
      return 'SAMPLES';
    case 'SETTINGS':
      return 'SETTINGS';
    case 'SONG':
      return 'SONG MODE';
    case 'SEND_FX':
      return 'SEND FX';
    case 'MIXER':
      return 'MIXER';
    case 'SCALE':
      return 'SCALE SETUP';
    case 'SEQUENCER':
      return 'SEQUENCER';
    case 'TEMPO':
      return 'TEMPO';
    case 'QUANTIZE':
      return 'QUANTIZE';
    case 'KB_SETUP':
      return 'KEYBOARD SETUP';
    default:
      return '';
  }
}

/** Elementos de los menús de lista (Machine, Filter, Samples, Settings, Song). */
export function getMenuItems(s: DigitaktState): string[] {
  switch (s.menu) {
    case 'MACHINE':
      return DT_MACHINES.map((m) => m);
    case 'FILTER_MACHINE':
      return DT_FILTER_MACHINES.map((m) => DT_FILTER_MACHINE_NAMES[m]);
    case 'SAMPLES':
      return DT_SAMPLES.map((smp) => `${String(smp.id + 1).padStart(3, '0')} ${smp.name}`);
    case 'SETTINGS':
      return ['PROJECT', 'SAMPLES', 'MIDI CONFIG', 'AUDIO ROUTING', 'SEQUENCER CONFIG', 'SYSTEM'];
    case 'SONG':
      return [s.songMode ? 'SONG MODE: ON' : 'SONG MODE: OFF', 'CHAIN: BANK ' + s.current[0] + ' (PATRONES CON TRIGS)'];
    default:
      return [];
  }
}

// ---------------------------------------------------------------------------
// Mutadores internos
// ---------------------------------------------------------------------------

function withPattern(s: DigitaktState, updater: (p: DtPattern) => DtPattern): DigitaktState {
  return { ...s, patterns: { ...s.patterns, [s.current]: updater(currentPattern(s)) } };
}

function withTrack(s: DigitaktState, trackIdx: number, updater: (t: DtTrack) => DtTrack): DigitaktState {
  return withPattern(s, (p) => ({ ...p, tracks: p.tracks.map((t, i) => (i === trackIdx ? updater(t) : t)) }));
}

function withStep(s: DigitaktState, trackIdx: number, stepIdx: number, updater: (st: DtStep) => DtStep): DigitaktState {
  return withTrack(s, trackIdx, (t) => ({ ...t, steps: t.steps.map((st, i) => (i === stepIdx ? updater(st) : st)) }));
}

function setLock(step: DtStep, id: string, value: number): DtStep {
  return { ...step, locks: { ...(step.locks ?? {}), [id]: value } };
}

function flash(s: DigitaktState, text: string): DigitaktState {
  return { ...s, flash: text };
}

function absStep(s: DigitaktState, key: number): number {
  return s.viewPage * 16 + key;
}

function regenerateEuclid(track: DtTrack, len: number): DtTrack {
  const p = track.params;
  if (!p['euc.on']) return track;
  const n = Math.min(16, Math.max(1, len));
  const gen = (pulses: number, rot: number) => {
    const pattern = Array.from({ length: n }, (_, i) => pulses > 0 && ((i * pulses) % n) < pulses);
    return Array.from({ length: n }, (_, i) => pattern[(i - rot + n * 16) % n]);
  };
  const a = gen(p['euc.pl1'], p['euc.ro1']);
  const b = gen(p['euc.pl2'], p['euc.ro2']);
  const op = p['euc.op'];
  const combined = a.map((x, i) => (op === 0 ? x || b[i] : op === 1 ? x && b[i] : op === 2 ? x !== b[i] : x && !b[i]));
  const tro = p['euc.tro'];
  const rotated = combined.map((_, i) => combined[(i - tro + n * 16) % n]);
  return {
    ...track,
    steps: track.steps.map((st, i) => (i < len ? { ...st, trig: rotated[i % n] } : st)),
  };
}

export function euclidPreview(pulses: number, len: number, rot = 0): boolean[] {
  const n = Math.max(1, len);
  const pattern = Array.from({ length: n }, (_, i) => pulses > 0 && ((i * pulses) % n) < pulses);
  return Array.from({ length: n }, (_, i) => pattern[(i - rot + n * 16) % n]);
}

function changeParam(s: DigitaktState, trackIdx: number, id: string, delta: number, stepIdx: number | null): DigitaktState {
  const def = DT_PARAMS[id];
  if (!def) return s;
  const pattern = currentPattern(s);
  const track = pattern.tracks[trackIdx];
  if (stepIdx !== null && def.lockable !== false) {
    const current = effectiveParam(track, stepIdx, id);
    const next = clamp(current + delta, def.min, def.max);
    const updated = withStep(s, trackIdx, stepIdx, (st) => {
      const locked = setLock(st, id, next);
      // Girar un encoder sobre un paso vacío crea un trig con P-Lock (como el hardware).
      return st.trig || st.lock ? locked : { ...locked, trig: true };
    });
    return flash(updated, `P-LOCK S${stepIdx + 1} ${def.label}:${formatParam(def, next)}`);
  }
  const next = clamp((track.params[id] ?? def.def) + delta, def.min, def.max);
  let updated = withTrack(s, trackIdx, (t) => {
    const nt = { ...t, params: { ...t.params, [id]: next } };
    return id.startsWith('euc.') ? regenerateEuclid(nt, trackLength(pattern, trackIdx)) : nt;
  });
  updated = flash(updated, `${def.label}: ${formatParam(def, next)}`);
  return updated;
}

// ---------------------------------------------------------------------------
// Acciones de encoders
// ---------------------------------------------------------------------------

/**
 * Gira el encoder `slotIdx` (0 = A … 7 = H) `delta` unidades.
 * `playStep` es el paso que suena en ese momento (para grabar P-Locks en Live Rec).
 */
export function turnEncoder(s: DigitaktState, slotIdx: number, delta: number, playStep: number | null = null): DigitaktState {
  if (delta === 0) return s;
  const screen = getScreen(s);
  const id = screen.slots[slotIdx]?.id;
  if (!id) return s;
  const pattern = currentPattern(s);

  if (s.menu === 'SEND_FX') {
    const def = DT_SEND_FX_PARAMS[id];
    const next = clamp((pattern.fx[id] ?? def.def) + delta, def.min, def.max);
    return flash(withPattern(s, (p) => ({ ...p, fx: { ...p.fx, [id]: next } })), `${def.label}: ${formatParam(def, next)}`);
  }
  if (s.menu === 'MIXER') {
    const t = Number(id.split('.')[1]);
    return changeParam(s, t, 'amp.vol', delta, null);
  }
  if (s.menu) {
    return turnMenuValue(s, id, delta);
  }

  // Control All: TRK mantenido + girar encoder → todas las pistas.
  if (s.modifier === 'TRK') {
    let next = s;
    for (let t = 0; t < DT_TRACKS; t++) next = changeParam(next, t, id, delta, null);
    const def = DT_PARAMS[id];
    return {
      ...flash(next, `CONTROL ALL ${def.label} ${delta > 0 ? '+' : ''}${delta}`),
      stats: { ...s.stats, controlAll: s.stats.controlAll + 1 },
    };
  }

  if (s.heldStep !== null) {
    return changeParam(s, s.activeTrack, id, delta, s.heldStep);
  }

  if (s.recMode === 'LIVE' && s.playing && playStep !== null && DT_PARAMS[id]?.lockable !== false) {
    // Live Recording graba el movimiento del encoder como P-Locks en el paso en curso.
    const len = trackLength(pattern, s.activeTrack);
    return changeParam(s, s.activeTrack, id, delta, playStep % len);
  }

  if (s.perform) {
    // Perform Kit: cambia el sonido sin marcarlo como guardado (se restaura al salir).
    return changeParam(s, s.activeTrack, id, delta, null);
  }

  return changeParam(s, s.activeTrack, id, delta, null);
}

function turnMenuValue(s: DigitaktState, id: string, delta: number): DigitaktState {
  const pattern = currentPattern(s);
  switch (id) {
    case 'scale.mode': {
      const scaleMode = delta > 0 ? 'TRACK' : 'PATTERN';
      return flash(withPattern(s, (p) => ({ ...p, scaleMode })), `SCALE MODE: ${scaleMode === 'TRACK' ? 'PER TRACK' : 'PER PATTERN'}`);
    }
    case 'scale.len': {
      const length = clamp(pattern.length + delta, 1, DT_MAX_STEPS);
      const next = withPattern(s, (p) => ({ ...p, length }));
      return flash({ ...next, viewPage: Math.min(next.viewPage, Math.ceil(length / 16) - 1) }, `PTN LEN: ${length}`);
    }
    case 'scale.speed': {
      const scale = clamp(pattern.scale + Math.sign(delta), 0, DT_SCALE_SPEEDS.length - 1);
      return flash(withPattern(s, (p) => ({ ...p, scale })), `SCALE: ${DT_SCALE_SPEEDS[scale].label}`);
    }
    case 'scale.trk': {
      const t = pattern.tracks[s.activeTrack];
      const length = clamp(t.length + delta, 1, DT_MAX_STEPS);
      const next = withTrack(s, s.activeTrack, (tr) => regenerateEuclid({ ...tr, length }, length));
      return flash({ ...next, viewPage: Math.min(next.viewPage, Math.ceil(length / 16) - 1) }, `T${s.activeTrack + 1} LEN: ${length}`);
    }
    case 'seq.swing': {
      const swing = clamp(s.swing + delta, 50, 80);
      return flash({ ...s, swing }, `SWING: ${swing}%`);
    }
    case 'seq.chg': {
      const ptnChange = delta > 0 ? 'DIRECT' : 'SEQ';
      return flash({ ...s, ptnChange }, `PTN CHANGE: ${ptnChange === 'SEQ' ? 'AL FINAL' : 'DIRECTO'}`);
    }
    case 'tempo.bpm': {
      const tempo = Math.min(300, Math.max(30, s.tempo + delta));
      return flash({ ...s, tempo }, `TEMPO: ${tempo.toFixed(1)}`);
    }
    case 'quant.live': {
      const liveQuantize = clamp(s.liveQuantize + delta, 0, 127);
      return flash({ ...s, liveQuantize }, `QUANTIZE: ${Math.round((liveQuantize / 127) * 100)}%`);
    }
    case 'kb.oct': {
      const kbOctave = clamp(s.kbOctave + Math.sign(delta), -3, 3);
      return flash({ ...s, kbOctave }, `OCTAVE: ${signed(kbOctave)}`);
    }
    case 'kb.mode': {
      const idx = clamp(DT_TRIG_MODES.indexOf(s.trigMode) + Math.sign(delta), 0, DT_TRIG_MODES.length - 1);
      return flash({ ...s, trigMode: DT_TRIG_MODES[idx] }, `TRIG MODE: ${DT_TRIG_MODES[idx]}`);
    }
    default:
      return s;
  }
}

/** LEVEL/DATA: nivel de pista (LEV) en las páginas; desplaza/edita en los menús. */
export function turnLevelData(s: DigitaktState, delta: number, playStep: number | null = null): DigitaktState {
  if (delta === 0) return s;
  if (s.menu === 'MACHINE' || s.menu === 'FILTER_MACHINE' || s.menu === 'SAMPLES' || s.menu === 'SETTINGS' || s.menu === 'SONG') {
    const items = getMenuItems(s);
    const menuCursor = clamp(s.menuCursor + delta, 0, items.length - 1);
    return { ...s, menuCursor };
  }
  if (s.menu === 'TEMPO') return turnMenuValue(s, 'tempo.bpm', delta);
  if (s.menu === 'SCALE') return turnMenuValue(s, 'scale.len', delta);
  if (s.menu) return s;
  if (s.modifier === 'TRK') {
    let next = s;
    for (let t = 0; t < DT_TRACKS; t++) next = changeParam(next, t, 'src.lev', delta, null);
    return flash(next, 'CONTROL ALL LEV');
  }
  if (s.heldStep !== null) return changeParam(s, s.activeTrack, 'src.lev', delta, s.heldStep);
  if (s.recMode === 'LIVE' && s.playing && playStep !== null) {
    const len = trackLength(currentPattern(s), s.activeTrack);
    return changeParam(s, s.activeTrack, 'src.lev', delta, playStep % len);
  }
  return changeParam(s, s.activeTrack, 'src.lev', delta, null);
}

/** FUNC + presionar encoder: resetea el parámetro a su valor por defecto. */
export function resetEncoder(s: DigitaktState, slotIdx: number): DigitaktState {
  const id = getScreen(s).slots[slotIdx]?.id;
  if (!id || s.menu) return s;
  const def = DT_PARAMS[id];
  if (!def) return s;
  if (s.heldStep !== null) {
    // En un paso mantenido, el reset elimina el P-Lock.
    const next = withStep(s, s.activeTrack, s.heldStep, (st) => {
      if (!st.locks) return st;
      const { [id]: _removed, ...rest } = st.locks;
      void _removed;
      return { ...st, locks: Object.keys(rest).length ? rest : null };
    });
    return flash(next, `LOCK ${def.label} BORRADO`);
  }
  const track = activeTrackOf(s);
  return changeParam(s, s.activeTrack, id, def.def - (track.params[id] ?? def.def), null);
}

// ---------------------------------------------------------------------------
// Botones de página y FUNC
// ---------------------------------------------------------------------------

export function setFuncHeld(s: DigitaktState, held: boolean): DigitaktState {
  return s.funcHeld === held ? s : { ...s, funcHeld: held };
}

export function pressPageButton(s: DigitaktState, page: DtPage): DigitaktState {
  if (s.funcHeld) {
    const base = { ...s, funcHeld: false };
    switch (page) {
      case 'TRIG':
        return { ...base, menu: 'QUANTIZE', menuSub: 0 };
      case 'SRC': {
        const idx = DT_MACHINES.indexOf(activeTrackOf(s).machine);
        return { ...base, menu: 'MACHINE', menuCursor: idx, menuSub: 0 };
      }
      case 'FLTR': {
        const idx = DT_FILTER_MACHINES.indexOf(activeTrackOf(s).filterMachine);
        return { ...base, menu: 'FILTER_MACHINE', menuCursor: idx, menuSub: 0 };
      }
      case 'AMP':
        return { ...base, menu: 'SEQUENCER', menuSub: 0 };
      case 'FX':
        return { ...base, menu: 'SEND_FX', menuSub: 0 };
      case 'MOD':
        return { ...base, menu: 'MIXER', menuSub: 0 };
    }
  }
  // Pulsar FX/MOD dentro de sus menús recorre las subpáginas (Delay → Reverb → …).
  if (s.menu === 'SEND_FX' && page === 'FX') return { ...s, menuSub: (s.menuSub + 1) % DT_SEND_FX_LAYOUT.length };
  if (s.menu === 'MIXER' && page === 'MOD') return { ...s, menuSub: (s.menuSub + 1) % 2 };
  if (s.page === page && !s.menu) {
    const count = DT_PAGE_LAYOUT[page].length;
    return { ...s, subpage: (s.subpage + 1) % count };
  }
  return { ...s, page, subpage: 0, menu: null };
}

// ---------------------------------------------------------------------------
// Botones de la columna izquierda
// ---------------------------------------------------------------------------

export function pressTrk(s: DigitaktState): DigitaktState {
  if (s.funcHeld) {
    // FUNC + TRK: Global Mute (verde) → Pattern Mute (morado) → salir.
    const muteMode: DtMuteMode = s.muteMode === null ? 'GLOBAL' : s.muteMode === 'GLOBAL' ? 'PATTERN' : null;
    return flash({ ...s, funcHeld: false, muteMode, modifier: null }, muteMode ? `${muteMode} MUTE` : 'MUTE MODE OFF');
  }
  if (s.muteMode) return flash({ ...s, muteMode: null }, 'MUTE MODE OFF');
  const modifier = s.modifier === 'TRK' ? null : 'TRK';
  return { ...s, modifier, pendingBank: null };
}

export function pressPtn(s: DigitaktState): DigitaktState {
  if (s.funcHeld) return { ...s, funcHeld: false, modifier: 'BANK', pendingBank: null };
  const modifier = s.modifier === 'PTN' || s.modifier === 'BANK' ? null : 'PTN';
  return { ...s, modifier, pendingBank: null };
}

export function pressKb(s: DigitaktState): DigitaktState {
  if (s.funcHeld) return { ...s, funcHeld: false, menu: 'KB_SETUP' };
  const trigMode: DtTrigMode = s.trigMode === 'CHROMATIC' ? 'TRACKS' : 'CHROMATIC';
  return flash({ ...s, trigMode }, trigMode === 'CHROMATIC' ? `KEYBOARD · OCT ${signed(s.kbOctave)}` : 'TRIG MODE: TRACKS');
}

export function pressSong(s: DigitaktState): DigitaktState {
  if (s.funcHeld) return { ...s, funcHeld: false, menu: 'SONG', menuCursor: 0 };
  const songMode = !s.songMode;
  return flash({ ...s, songMode }, songMode ? 'SONG MODE ON' : 'SONG MODE OFF');
}

// ---------------------------------------------------------------------------
// Fila de utilidades: Perform · Settings · Samples · Tempo
// ---------------------------------------------------------------------------

export function pressPerform(s: DigitaktState): DigitaktState {
  if (s.perform) {
    // Al salir de Perform Kit el kit vuelve a su estado previo.
    const snapshot = s.performSnapshot;
    const restored = snapshot ? withPattern(s, (p) => ({ ...p, tracks: p.tracks.map((t, i) => ({ ...t, params: snapshot[i].params })) })) : s;
    return flash({ ...restored, perform: false, performSnapshot: null, funcHeld: false }, 'PERFORM KIT OFF · KIT RESTAURADO');
  }
  return flash({ ...s, perform: true, performSnapshot: currentPattern(s).tracks, funcHeld: false }, 'PERFORM KIT ON');
}

export function pressSettings(s: DigitaktState): DigitaktState {
  if (s.funcHeld) return flash({ ...s, funcHeld: false }, 'PROJECT SAVED');
  return s.menu === 'SETTINGS' ? { ...s, menu: null } : { ...s, menu: 'SETTINGS', menuCursor: 0 };
}

export function pressSamples(s: DigitaktState): DigitaktState {
  if (s.menu === 'SAMPLES') return { ...s, menu: null, funcHeld: false };
  return { ...s, menu: 'SAMPLES', menuCursor: effectiveParam(activeTrackOf(s), s.heldStep, 'src.samp'), funcHeld: false };
}

/** Botón de metrónomo: abre TEMPO; con FUNC funciona como Tap Tempo. */
export function pressTempo(s: DigitaktState, nowMs: number): DigitaktState {
  if (!s.funcHeld) return s.menu === 'TEMPO' ? { ...s, menu: null } : { ...s, menu: 'TEMPO' };
  const taps = [...s.tapTimes.filter((t) => nowMs - t < 2000), nowMs].slice(-5);
  if (taps.length < 2) return flash({ ...s, tapTimes: taps }, 'TAP…');
  const intervals = taps.slice(1).map((t, i) => t - taps[i]);
  const avg = intervals.reduce((a, b) => a + b, 0) / intervals.length;
  const tempo = Math.min(300, Math.max(30, Math.round((60000 / avg) * 10) / 10));
  return flash({ ...s, tapTimes: taps, tempo }, `TAP TEMPO: ${tempo.toFixed(1)}`);
}

// ---------------------------------------------------------------------------
// Transporte + Copy / Clear / Paste
// ---------------------------------------------------------------------------

function copyContext(s: DigitaktState): 'STEP' | 'PAGE' | 'PATTERN' {
  if (s.heldStep !== null) return 'STEP';
  if (s.recMode === 'GRID') return 'PAGE';
  return 'PATTERN';
}

export function pressRec(s: DigitaktState, nowMs = 0): DigitaktState {
  if (s.funcHeld) {
    // FUNC + REC = COPY
    const ctx = copyContext(s);
    const track = activeTrackOf(s);
    const clipboard: DtClipboard =
      ctx === 'STEP'
        ? { kind: 'STEP', data: track.steps[s.heldStep as number] }
        : ctx === 'PAGE'
          ? { kind: 'PAGE', data: track.steps.slice(s.viewPage * 16, s.viewPage * 16 + 16) }
          : { kind: 'PATTERN', data: currentPattern(s) };
    const label = ctx === 'STEP' ? `TRIG ${(s.heldStep as number) + 1}` : ctx === 'PAGE' ? `T${s.activeTrack + 1} PAGE ${s.viewPage + 1}` : `PATTERN ${s.current}`;
    return flash({ ...s, funcHeld: false, clipboard }, `${label} COPIED`);
  }
  // Doble pulsación rápida de REC con la secuencia en marcha → Live Recording.
  if (nowMs - s.lastRecPress < 400 && s.playing) {
    return flash({ ...s, recMode: 'LIVE', lastRecPress: -Infinity }, 'LIVE RECORDING');
  }
  if (s.recMode === 'OFF') return flash({ ...s, recMode: 'GRID', lastRecPress: nowMs }, 'GRID RECORDING');
  return { ...s, recMode: 'OFF', heldStep: null, lastRecPress: nowMs };
}

/** PLAY: arranca o pausa; con REC en Grid y la secuencia parada, REC+PLAY = Live Rec. */
export function pressPlay(s: DigitaktState, nowMs = 0): { state: DigitaktState; transport: 'start' | 'pause' | 'resume' | null } {
  if (s.funcHeld) {
    // FUNC + PLAY = CLEAR
    const ctx = copyContext(s);
    let next: DigitaktState;
    if (ctx === 'STEP') {
      next = withStep(s, s.activeTrack, s.heldStep as number, () => emptyStep());
      next = flash(next, `TRIG ${(s.heldStep as number) + 1} CLEARED`);
    } else if (ctx === 'PAGE') {
      const start = s.viewPage * 16;
      next = withTrack(s, s.activeTrack, (t) => ({ ...t, steps: t.steps.map((st, i) => (i >= start && i < start + 16 ? emptyStep() : st)) }));
      next = flash(next, `T${s.activeTrack + 1} PAGE ${s.viewPage + 1} CLEARED`);
    } else {
      next = withPattern(s, (p) => ({ ...p, tracks: p.tracks.map((t) => ({ ...t, steps: t.steps.map(() => emptyStep()) })) }));
      next = flash(next, `PATTERN ${s.current} CLEARED`);
    }
    return { state: { ...next, funcHeld: false }, transport: null };
  }
  if (!s.playing) {
    const resumed = s.paused;
    // REC + PLAY (PLAY justo después de REC) arranca en Live Recording.
    const live = s.recMode === 'GRID' && nowMs - s.lastRecPress < 700;
    return {
      state: {
        ...s,
        playing: true,
        paused: false,
        recMode: live ? 'LIVE' : s.recMode,
        heldStep: live ? null : s.heldStep,
        flash: live ? 'LIVE RECORDING' : resumed ? 'CONTINUE' : 'PLAY',
      },
      transport: resumed ? 'resume' : 'start',
    };
  }
  return { state: { ...s, playing: false, paused: true, flash: 'PAUSE' }, transport: 'pause' };
}

export function pressStop(s: DigitaktState): DigitaktState {
  if (s.funcHeld) {
    // FUNC + STOP = PASTE
    const clip = s.clipboard;
    if (!clip) return flash({ ...s, funcHeld: false }, 'CLIPBOARD EMPTY');
    let next = s;
    if (clip.kind === 'STEP' && s.heldStep !== null) {
      next = withStep(s, s.activeTrack, s.heldStep, () => ({ ...clip.data }));
      next = flash(next, `TRIG ${s.heldStep + 1} PASTED`);
    } else if (clip.kind === 'PAGE') {
      const start = s.viewPage * 16;
      next = withTrack(s, s.activeTrack, (t) => ({ ...t, steps: t.steps.map((st, i) => (i >= start && i < start + 16 ? { ...clip.data[i - start] } : st)) }));
      next = flash(next, `PASTED → T${s.activeTrack + 1} PAGE ${s.viewPage + 1}`);
    } else if (clip.kind === 'PATTERN') {
      next = { ...s, patterns: { ...s.patterns, [s.current]: clip.data } };
      next = flash(next, `PASTED → ${s.current}`);
    } else {
      next = flash(s, 'PASTE: CONTEXTO DISTINTO');
    }
    return { ...next, funcHeld: false };
  }
  return {
    ...s,
    playing: false,
    paused: false,
    recMode: s.recMode === 'LIVE' ? 'OFF' : s.recMode,
    fillActive: false,
    flash: 'STOP',
  };
}

// ---------------------------------------------------------------------------
// YES / NO / flechas / PAGE
// ---------------------------------------------------------------------------

export function pressYes(s: DigitaktState): { state: DigitaktState; audition?: DtAudition } {
  if (s.funcHeld) {
    // FUNC + YES = SAVE (guarda el patrón para poder hacer RELOAD)
    return {
      state: flash(
        { ...s, funcHeld: false, saved: { ...s.saved, [s.current]: currentPattern(s) }, stats: { ...s.stats, saves: s.stats.saves + 1 } },
        `PATTERN ${s.current} SAVED`,
      ),
    };
  }
  switch (s.menu) {
    case 'MACHINE': {
      const machine = DT_MACHINES[s.menuCursor];
      return { state: flash({ ...withTrack(s, s.activeTrack, (t) => ({ ...t, machine })), menu: null }, `T${s.activeTrack + 1} MACHINE: ${machine}`) };
    }
    case 'FILTER_MACHINE': {
      const filterMachine = DT_FILTER_MACHINES[s.menuCursor];
      return {
        state: flash({ ...withTrack(s, s.activeTrack, (t) => ({ ...t, filterMachine })), menu: null, page: 'FLTR', subpage: 0 }, `FILTER: ${DT_FILTER_MACHINE_NAMES[filterMachine]}`),
      };
    }
    case 'SAMPLES': {
      const samp = s.menuCursor;
      let next: DigitaktState;
      if (s.heldStep !== null) {
        // Sample Lock: asigna otra muestra solo a ese paso.
        next = withStep(s, s.activeTrack, s.heldStep, (st) => ({ ...setLock(st, 'src.samp', samp), trig: true }));
        next = flash(next, `SAMPLE LOCK S${s.heldStep + 1}: ${DT_SAMPLES[samp].name}`);
      } else {
        next = withTrack(s, s.activeTrack, (t) => ({ ...t, name: DT_SAMPLES[samp].name, params: { ...t.params, 'src.samp': samp } }));
        next = flash(next, `T${s.activeTrack + 1} ← ${DT_SAMPLES[samp].name}`);
      }
      return { state: next, audition: { track: s.activeTrack, sample: samp } };
    }
    case 'SONG': {
      if (s.menuCursor === 0) return { state: flash({ ...s, songMode: !s.songMode }, s.songMode ? 'SONG MODE OFF' : 'SONG MODE ON') };
      return { state: s };
    }
    case 'SETTINGS':
      return { state: flash(s, `${getMenuItems(s)[s.menuCursor]}`) };
    default:
      return { state: s };
  }
}

export function pressNo(s: DigitaktState): DigitaktState {
  if (s.funcHeld) {
    // FUNC + NO = RELOAD
    const saved = s.saved[s.current];
    if (!saved) return flash({ ...s, funcHeld: false }, 'NOTHING SAVED · FUNC+YES');
    return flash(
      { ...s, funcHeld: false, patterns: { ...s.patterns, [s.current]: saved }, stats: { ...s.stats, reloads: s.stats.reloads + 1 } },
      `PATTERN ${s.current} RELOADED`,
    );
  }
  if (s.menu) return { ...s, menu: null };
  if (s.heldStep !== null) return { ...s, heldStep: null };
  if (s.modifier) return { ...s, modifier: null, pendingBank: null };
  if (s.muteMode) return { ...s, muteMode: null };
  return s;
}

export type DtArrow = 'up' | 'down' | 'left' | 'right';

export function pressArrow(s: DigitaktState, dir: DtArrow): DigitaktState {
  const vertical = dir === 'up' || dir === 'down';
  const sign = dir === 'up' || dir === 'right' ? 1 : -1;

  if (s.menu === 'MACHINE' || s.menu === 'FILTER_MACHINE' || s.menu === 'SAMPLES' || s.menu === 'SETTINGS' || s.menu === 'SONG') {
    if (!vertical) return s;
    const items = getMenuItems(s);
    return { ...s, menuCursor: clamp(s.menuCursor - sign, 0, items.length - 1) };
  }

  if (vertical && s.funcHeld) {
    // FUNC + ▲/▼: Trig Mode (Tracks → Chromatic → Velocity → Slices → Samples)
    const idx = (DT_TRIG_MODES.indexOf(s.trigMode) + sign + DT_TRIG_MODES.length) % DT_TRIG_MODES.length;
    return flash({ ...s, funcHeld: false, trigMode: DT_TRIG_MODES[idx] }, `TRIG MODE: ${DT_TRIG_MODES[idx]}`);
  }
  if (vertical) {
    if (s.heldStep !== null) return changeParam(s, s.activeTrack, 'trig.note', sign, s.heldStep);
    if (s.trigMode === 'CHROMATIC') {
      const kbOctave = clamp(s.kbOctave + sign, -3, 3);
      return flash({ ...s, kbOctave }, `OCTAVE: ${signed(kbOctave)}`);
    }
    return flash(s, 'KB OCTAVE: ACTIVA KB');
  }

  // ◄ / ► : μTime con un paso mantenido
  if (s.heldStep !== null) {
    return changeParam(s, s.activeTrack, 'trig.utim', sign, s.heldStep);
  }
  if (s.funcHeld && s.recMode === 'GRID') {
    // FUNC + ◄/► en Grid Rec: desplaza los trigs de la pista un paso.
    const len = trackLength(currentPattern(s), s.activeTrack);
    const next = withTrack(s, s.activeTrack, (t) => ({
      ...t,
      steps: t.steps.map((st, i) => (i < len ? t.steps[(i - sign + len) % len] : st)),
    }));
    return flash({ ...next, funcHeld: false }, `SHIFT T${s.activeTrack + 1} ${sign > 0 ? '→' : '←'}`);
  }
  return flash(s, 'μTIME: MANTÉN UN TRIG');
}

/** Pulsación corta de PAGE: cambia la página de 16 pasos que se edita. */
export function pressPageKey(s: DigitaktState): DigitaktState {
  if (s.funcHeld) return { ...s, funcHeld: false, menu: 'SCALE', menuSub: 0 };
  const count = pageCount(s);
  const viewPage = (s.viewPage + 1) % count;
  return flash({ ...s, viewPage }, `PAGE ${viewPage + 1}/${count}`);
}

export function setFill(s: DigitaktState, active: boolean): DigitaktState {
  if (s.fillActive === active) return s;
  return {
    ...s,
    fillActive: active,
    flash: active ? 'FILL' : s.flash,
    stats: active ? { ...s.stats, fills: s.stats.fills + 1 } : s.stats,
  };
}

// ---------------------------------------------------------------------------
// Teclas de trig 1–16
// ---------------------------------------------------------------------------

const CHROMATIC_MAP: Record<number, number> = {
  // Fila inferior (9–16) = teclas blancas C D E F G A B C; superior = negras.
  8: 0, 9: 2, 10: 4, 11: 5, 12: 7, 13: 9, 14: 11, 15: 12,
  1: 1, 2: 3, 4: 6, 5: 8, 6: 10,
};

export function chromaticNote(key: number): number | null {
  return CHROMATIC_MAP[key] ?? null;
}

export function pressTrigKey(
  s: DigitaktState,
  key: number,
  playStep: number | null = null,
): { state: DigitaktState; auditions: DtAudition[]; jumpPattern?: string } {
  if (key < 0 || key > 15) return { state: s, auditions: [] };

  // Selección de banco/patrón
  if (s.modifier === 'BANK') {
    if (key > 7) return { state: s, auditions: [] };
    return { state: flash({ ...s, modifier: 'PTN', pendingBank: key }, `BANK ${DT_BANKS[key]}`), auditions: [] };
  }
  if (s.modifier === 'PTN') {
    const bank = s.pendingBank ?? parsePatternKey(s.current).bank;
    const key2 = patternKey(bank, key);
    const patterns = s.patterns[key2] ? s.patterns : { ...s.patterns, [key2]: createEmptyPattern() };
    const base = { ...s, patterns, modifier: null as DtModifier, pendingBank: null, heldStep: null, viewPage: 0 };
    if (s.playing && s.ptnChange === 'SEQ' && key2 !== s.current) {
      return { state: flash({ ...base, queued: key2 }, `NEXT: ${key2}`), auditions: [] };
    }
    return { state: flash({ ...base, current: key2, queued: null }, `PATTERN ${key2}`), auditions: [], jumpPattern: s.playing ? key2 : undefined };
  }

  // Selección de pista (TRK + tecla)
  if (s.modifier === 'TRK') {
    return {
      state: flash({ ...s, activeTrack: key, modifier: null, heldStep: null, viewPage: 0 }, `TRACK ${key + 1} · ${currentPattern(s).tracks[key].name}`),
      auditions: [{ track: key }],
    };
  }

  // Mute Mode
  if (s.muteMode === 'GLOBAL') {
    const globalMutes = s.globalMutes.map((m, i) => (i === key ? !m : m));
    return { state: flash({ ...s, globalMutes }, `T${key + 1} ${globalMutes[key] ? 'MUTED' : 'UNMUTED'}`), auditions: [] };
  }
  if (s.muteMode === 'PATTERN') {
    const next = withPattern(s, (p) => ({ ...p, mutes: p.mutes.map((m, i) => (i === key ? !m : m)) }));
    const muted = currentPattern(next).mutes[key];
    return { state: flash(next, `PTN MUTE T${key + 1} ${muted ? 'ON' : 'OFF'}`), auditions: [] };
  }

  // Grid Recording
  if (s.recMode === 'GRID') {
    const step = absStep(s, key);
    const len = trackLength(currentPattern(s), s.activeTrack);
    if (step >= len) return { state: flash(s, `STEP ${step + 1} > LEN ${len}`), auditions: [] };
    if (s.heldStep !== null) {
      // Con un paso mantenido, otra tecla cambia el paso a editar.
      return { state: { ...s, heldStep: step === s.heldStep ? null : step }, auditions: [] };
    }
    if (s.funcHeld) {
      // FUNC + tecla = trigless lock (trig de bloqueo sin nota).
      const next = withStep(s, s.activeTrack, step, (st) => ({ ...st, trig: false, lock: !st.lock }));
      const lock = activeTrackOf(next).steps[step].lock;
      return { state: flash({ ...next, funcHeld: false }, `S${step + 1} LOCK TRIG ${lock ? 'ON' : 'OFF'}`), auditions: [] };
    }
    const current = activeTrackOf(s).steps[step];
    const on = !(current.trig || current.lock);
    const next = withStep(s, s.activeTrack, step, () => (on ? { trig: true, lock: false, locks: null } : emptyStep()));
    return { state: flash(next, `T${s.activeTrack + 1} S${step + 1} ${on ? 'ON' : 'OFF'}`), auditions: [] };
  }

  // Modos de teclado / disparo en vivo
  const auditions: DtAudition[] = [];
  let recordTrack = s.activeTrack;
  let recordLocks: Record<string, number> | null = null;
  switch (s.trigMode) {
    case 'TRACKS':
      auditions.push({ track: key });
      recordTrack = key;
      break;
    case 'CHROMATIC': {
      const n = chromaticNote(key);
      if (n === null) return { state: s, auditions: [] };
      const note = n + s.kbOctave * 12;
      auditions.push({ track: s.activeTrack, note });
      recordLocks = { 'trig.note': clamp(note, -24, 24) };
      break;
    }
    case 'VELOCITY': {
      const velocity = Math.round(((key + 1) / 16) * 127);
      auditions.push({ track: s.activeTrack, velocity });
      recordLocks = { 'trig.vel': velocity };
      break;
    }
    case 'SLICES':
      auditions.push({ track: s.activeTrack, slice: key });
      recordLocks = { 'src.slic': key };
      break;
    case 'SAMPLES': {
      const sample = key % DT_SAMPLES.length;
      auditions.push({ track: s.activeTrack, sample });
      recordLocks = { 'src.samp': sample };
      break;
    }
  }

  let next = s;
  if (s.recMode === 'LIVE' && s.playing && playStep !== null) {
    const len = trackLength(currentPattern(s), recordTrack);
    const stepIdx = playStep % len;
    next = withStep(next, recordTrack, stepIdx, (st) => ({
      trig: true,
      lock: false,
      locks: recordLocks ? { ...(st.locks ?? {}), ...recordLocks } : st.locks,
    }));
    next = { ...flash(next, `REC T${recordTrack + 1} S${stepIdx + 1}`), stats: { ...s.stats, liveTrigs: s.stats.liveTrigs + 1 } };
  }
  return { state: next, auditions };
}

/** Mantener una tecla (pulsación larga o clic derecho) para editar P-Locks del paso. */
export function holdTrigKey(s: DigitaktState, key: number): DigitaktState {
  if (s.recMode !== 'GRID') {
    // Fuera de Grid Rec, mantener una tecla en modo TRACKS selecciona la pista (atajo web).
    return s;
  }
  const step = absStep(s, key);
  if (step >= trackLength(currentPattern(s), s.activeTrack)) return s;
  if (s.heldStep === step) return { ...s, heldStep: null };
  return flash({ ...s, heldStep: step }, `HOLD STEP ${step + 1} · GIRA A–H`);
}

export function releaseHeldStep(s: DigitaktState): DigitaktState {
  return s.heldStep === null ? s : { ...s, heldStep: null };
}

/** Selección directa de pista (atajo de teclado/inspector). */
export function selectTrack(s: DigitaktState, track: number): DigitaktState {
  return flash({ ...s, activeTrack: clamp(track, 0, 15), heldStep: null, viewPage: 0 }, `TRACK ${track + 1} · ${currentPattern(s).tracks[track].name}`);
}

/** Cambio de patrón al final de ciclo (lo llama el motor). */
export function advanceToPattern(s: DigitaktState, key: string): DigitaktState {
  if (key === s.current) return { ...s, queued: null };
  const patterns = s.patterns[key] ? s.patterns : { ...s.patterns, [key]: createEmptyPattern() };
  return { ...s, patterns, current: key, queued: null, heldStep: null, viewPage: 0, flash: `PATTERN ${key}` };
}

/** Siguiente patrón en Song Mode: el siguiente patrón con trigs del mismo banco. */
export function nextSongPattern(s: DigitaktState): string | null {
  const { bank, index } = parsePatternKey(s.current);
  for (let off = 1; off <= 16; off++) {
    const k = patternKey(bank, (index + off) % 16);
    const p = s.patterns[k];
    if (p && p.tracks.some((t) => t.steps.some((st) => st.trig))) return k;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Condiciones de trig
// ---------------------------------------------------------------------------

export type DtCondContext = {
  /** Iteración del bucle de esa pista, empezando en 1. */
  iteration: number;
  fill: boolean;
  /** Resultado de la última condición evaluada en la pista (para PRE). */
  pre: boolean;
  /** Resultado de la última condición de la pista anterior (para NEI). */
  nei: boolean;
  /** ¿Es la primera pasada desde PLAY? */
  first: boolean;
};

export function evaluateCondition(condIdx: number, ctx: DtCondContext): boolean {
  const cond = DT_CONDITIONS[condIdx] ?? '---';
  switch (cond) {
    case '---':
      return true;
    case 'FILL':
      return ctx.fill;
    case '!FILL':
      return !ctx.fill;
    case 'PRE':
      return ctx.pre;
    case '!PRE':
      return !ctx.pre;
    case 'NEI':
      return ctx.nei;
    case '!NEI':
      return !ctx.nei;
    case '1ST':
      return ctx.first;
    case '!1ST':
      return !ctx.first;
    default: {
      const [a, b] = cond.split(':').map(Number);
      return ((ctx.iteration - 1) % b) + 1 === a;
    }
  }
}

// ---------------------------------------------------------------------------
// Misiones guiadas (verificadas en vivo)
// ---------------------------------------------------------------------------

export type DtMissionStep = {
  id: string;
  es: string;
  en: string;
  hintControl: string;
  check: (s: DigitaktState) => boolean;
};

export type DtMission = {
  id: string;
  titleEs: string;
  titleEn: string;
  goalEs: string;
  goalEn: string;
  presetId: DtPresetId;
  steps: readonly DtMissionStep[];
};

const hasLock = (s: DigitaktState, track: number, id: string, pred: (v: number) => boolean = () => true) =>
  currentPattern(s).tracks[track].steps.some((st) => st.locks?.[id] !== undefined && pred(st.locks[id]));

export const DIGITAKT_MISSIONS: readonly DtMission[] = [
  {
    id: 'first-beat',
    titleEs: 'Primer beat en Grid Recording',
    titleEn: 'First beat in Grid Recording',
    goalEs: 'Programa bombo y hi-hats desde cero con REC, TRK y las teclas de trig.',
    goalEn: 'Program kick and hi-hats from scratch with REC, TRK and the trig keys.',
    presetId: 'blank',
    steps: [
      {
        id: 'grid-on',
        es: 'Pulsa ● REC para entrar en Grid Recording (el botón queda en rojo).',
        en: 'Press ● REC to enter Grid Recording (the button lights red).',
        hintControl: '● REC',
        check: (s) => s.recMode === 'GRID',
      },
      {
        id: 'kick-4',
        es: 'Con la pista 1 (BD DEEP) activa, enciende los trigs 1, 5, 9 y 13.',
        en: 'With track 1 (BD DEEP) active, switch on trigs 1, 5, 9 and 13.',
        hintControl: 'TECLAS 1 · 5 · 9 · 13',
        check: (s) => [0, 4, 8, 12].every((i) => currentPattern(s).tracks[0].steps[i].trig),
      },
      {
        id: 'select-hat',
        es: 'Pulsa TRK y después la tecla 5 para seleccionar la pista 5 (CH HAT).',
        en: 'Press TRK and then key 5 to select track 5 (CH HAT).',
        hintControl: 'TRK + 5',
        check: (s) => s.activeTrack === 4,
      },
      {
        id: 'hats',
        es: 'Pon al menos 4 trigs de hi-hat en contratiempo (3, 7, 11, 15).',
        en: 'Place at least 4 off-beat hi-hat trigs (3, 7, 11, 15).',
        hintControl: 'TECLAS 3 · 7 · 11 · 15',
        check: (s) => [2, 6, 10, 14].every((i) => currentPattern(s).tracks[4].steps[i].trig),
      },
      {
        id: 'play',
        es: 'Pulsa ▶ PLAY para escuchar el patrón.',
        en: 'Press ▶ PLAY to hear the pattern.',
        hintControl: '▶ PLAY',
        check: (s) => s.playing,
      },
    ],
  },
  {
    id: 'plocks',
    titleEs: 'Parameter Locks y Trig Conditions',
    titleEn: 'Parameter Locks & Trig Conditions',
    goalEs: 'El corazón de Elektron: cada paso con su propio sonido y su propia lógica.',
    goalEn: 'The heart of Elektron: every step with its own sound and logic.',
    presetId: 'techno',
    steps: [
      {
        id: 'rec',
        es: 'Activa ● REC (Grid Recording) con la pista 1 seleccionada.',
        en: 'Enable ● REC (Grid Recording) with track 1 selected.',
        hintControl: '● REC',
        check: (s) => s.recMode === 'GRID' && s.activeTrack === 0,
      },
      {
        id: 'hold-step',
        es: 'Mantén pulsado el trig 13 (pulsación larga o clic derecho) para editar sus P-Locks.',
        en: 'Hold trig 13 (long press or right-click) to edit its P-Locks.',
        hintControl: 'MANTENER TECLA 13',
        check: (s) => s.heldStep !== null || hasLock(s, 0, 'src.tune'),
      },
      {
        id: 'tune-lock',
        es: 'En la página SRC gira el encoder A (TUNE) para bloquear una afinación distinta en ese paso.',
        en: 'On the SRC page turn encoder A (TUNE) to lock a different pitch on that step.',
        hintControl: 'SRC → ENCODER A',
        check: (s) => hasLock(s, 0, 'src.tune', (v) => v !== 0),
      },
      {
        id: 'cond',
        es: 'Pulsa TRIG y, con un paso mantenido, gira G (COND) hasta 1:2 para que suene cada dos vueltas.',
        en: 'Press TRIG and, holding a step, turn G (COND) to 1:2 so it plays every other loop.',
        hintControl: 'TRIG → ENCODER G',
        check: (s) => hasLock(s, 0, 'trig.cond', (v) => v === DT_CONDITIONS.indexOf('1:2')),
      },
      {
        id: 'sample-lock',
        es: 'Con un paso mantenido abre SAMPLES, elige otra muestra y confirma con YES (Sample Lock).',
        en: 'Holding a step, open SAMPLES, pick another sample and confirm with YES (Sample Lock).',
        hintControl: 'SAMPLES → YES',
        check: (s) => hasLock(s, 0, 'src.samp', (v) => v !== 0),
      },
    ],
  },
  {
    id: 'filter-lfo',
    titleEs: 'Filtro Comb y LFO que respira',
    titleEn: 'Comb filter & breathing LFO',
    goalEs: 'Cambia la máquina de filtro y modula el corte con un LFO.',
    goalEn: 'Swap the filter machine and modulate the cutoff with an LFO.',
    presetId: 'techno',
    steps: [
      {
        id: 'select-stab',
        es: 'Selecciona la pista 13 (CHORD STAB) con TRK + 13.',
        en: 'Select track 13 (CHORD STAB) with TRK + 13.',
        hintControl: 'TRK + 13',
        check: (s) => s.activeTrack === 12,
      },
      {
        id: 'comb',
        es: 'Pulsa FUNC + FLTR (Setup), elige COMB + con LEVEL/DATA o flechas y confirma con YES.',
        en: 'Press FUNC + FLTR (Setup), choose COMB + with LEVEL/DATA or arrows and confirm with YES.',
        hintControl: 'FUNC + FLTR → YES',
        check: (s) => currentPattern(s).tracks[12].filterMachine === 'COMB+',
      },
      {
        id: 'reso',
        es: 'En FLTR sube RESO (encoder F) por encima de 70.',
        en: 'On FLTR raise RESO (encoder F) above 70.',
        hintControl: 'FLTR → ENCODER F',
        check: (s) => currentPattern(s).tracks[12].params['flt.reso'] >= 70,
      },
      {
        id: 'lfo-dest',
        es: 'Pulsa MOD (LFO 1), pon DEST (D) = FREQ y una profundidad DEP (H) distinta de 0.',
        en: 'Press MOD (LFO 1), set DEST (D) = FREQ and a non-zero DEP (H).',
        hintControl: 'MOD → D · H',
        check: (s) => {
          const p = currentPattern(s).tracks[12].params;
          return p['lfo1.dest'] === DT_LFO_DESTS.indexOf('FREQ') && p['lfo1.dep'] !== 0;
        },
      },
    ],
  },
  {
    id: 'live-save-reload',
    titleEs: 'Directo: Save, Control All y Reload',
    titleEn: 'Live: Save, Control All & Reload',
    goalEs: 'Destroza el patrón en un breakdown y vuelve limpio al drop.',
    goalEn: 'Wreck the pattern in a breakdown and snap back clean for the drop.',
    presetId: 'techno',
    steps: [
      {
        id: 'save',
        es: 'Pulsa FUNC + YES para guardar el patrón (SAVE).',
        en: 'Press FUNC + YES to save the pattern (SAVE).',
        hintControl: 'FUNC + YES',
        check: (s) => s.stats.saves > 0,
      },
      {
        id: 'play',
        es: 'Arranca la secuencia con ▶ PLAY.',
        en: 'Start the sequencer with ▶ PLAY.',
        hintControl: '▶ PLAY',
        check: (s) => s.playing || s.stats.reloads > 0,
      },
      {
        id: 'control-all',
        es: 'Pulsa TRK (queda mantenido) y gira un encoder en FLTR o FX: Control All cambia las 16 pistas.',
        en: 'Press TRK (it stays held) and turn an encoder on FLTR or FX: Control All edits all 16 tracks.',
        hintControl: 'TRK + ENCODER',
        check: (s) => s.stats.controlAll > 0,
      },
      {
        id: 'fill',
        es: 'Mantén PAGE pulsado con la secuencia en marcha para lanzar un FILL.',
        en: 'Hold PAGE while the sequencer runs to trigger a FILL.',
        hintControl: 'MANTENER PAGE',
        check: (s) => s.stats.fills > 0,
      },
      {
        id: 'reload',
        es: 'Pulsa FUNC + NO (RELOAD) y todo vuelve al estado guardado.',
        en: 'Press FUNC + NO (RELOAD) and everything returns to the saved state.',
        hintControl: 'FUNC + NO',
        check: (s) => s.stats.reloads > 0,
      },
    ],
  },
  {
    id: 'polyrhythm',
    titleEs: 'Polirritmia con escala por pista y Euclidiano',
    titleEn: 'Polyrhythm with per-track scale & Euclidean',
    goalEs: 'Pon una pista de 12 pasos sobre un bombo de 16 y genera ritmos euclidianos.',
    goalEn: 'Lay a 12-step track over a 16-step kick and generate Euclidean rhythms.',
    presetId: 'techno',
    steps: [
      {
        id: 'scale-menu',
        es: 'Pulsa FUNC + PAGE (Setup) y gira A (MODE) a TRK para activar la escala por pista.',
        en: 'Press FUNC + PAGE (Setup) and turn A (MODE) to TRK for per-track scale.',
        hintControl: 'FUNC + PAGE → A',
        check: (s) => currentPattern(s).scaleMode === 'TRACK',
      },
      {
        id: 'select-shaker',
        es: 'Pulsa NO, selecciona la pista 11 (SHAKER) con TRK + 11 y vuelve a FUNC + PAGE.',
        en: 'Press NO, select track 11 (SHAKER) with TRK + 11 and reopen FUNC + PAGE.',
        hintControl: 'TRK + 11',
        check: (s) => s.activeTrack === 10,
      },
      {
        id: 'len-12',
        es: 'Gira D (T11LEN) hasta 12 pasos.',
        en: 'Turn D (T11LEN) to 12 steps.',
        hintControl: 'ENCODER D',
        check: (s) => currentPattern(s).tracks[10].length === 12,
      },
      {
        id: 'euclid',
        es: 'Pulsa TRIG dos veces (página EUCLIDEAN), pon EUCL = ON y PL1 en 5 pulsos.',
        en: 'Press TRIG twice (EUCLIDEAN page), set EUCL = ON and PL1 to 5 pulses.',
        hintControl: 'TRIG ×2 → A · B',
        check: (s) => {
          const p = currentPattern(s).tracks[10].params;
          return p['euc.on'] === 1 && p['euc.pl1'] === 5;
        },
      },
    ],
  },
];
