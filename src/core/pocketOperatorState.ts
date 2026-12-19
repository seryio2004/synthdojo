/**
 * Máquina de estados pura de los Pocket Operator (Teenage Engineering).
 *
 * Los 9 modelos comparten la botonera: SOUND · PATTERN · BPM · knobs A/B,
 * 16 teclas, botón especial, FX (o STYLE), PLAY y WRITE. Cambian los sonidos,
 * lo que tocan las teclas y la función del botón especial:
 *   PO-12 funct (acento/swing) · PO-14/16 key + style · PO-20 chord · PO-24 solo
 *   PO-28 glide · PO-32 acc + morph · PO-33/35 record (micrófono).
 */

export type PoModelId = 'po-12' | 'po-14' | 'po-16' | 'po-20' | 'po-24' | 'po-28' | 'po-32' | 'po-33' | 'po-35';

/**
 * drum      → un golpe; en modelos de batería las teclas disparan los 16 sonidos.
 * melodic   → las teclas tocan 16 notas de la escala.
 * kit       → micro drum: cada tecla es un golpe distinto (paso = conjunto de golpes).
 * chromatic → sample tocado cromáticamente (PO-33 melodic, PO-35 voces).
 * slices    → sample troceado en 16 (PO-33 drum).
 */
export type PoSoundKind = 'drum' | 'melodic' | 'kit' | 'chromatic' | 'slices';
export type PoSpecial = 'funct' | 'key' | 'chord' | 'solo' | 'glide' | 'acc' | 'record';

export type PoSoundDef = { name: string; kind: PoSoundKind; engine: string };

export type PoModelDef = {
  id: PoModelId;
  code: string;
  name: string;
  color: string;
  special: PoSpecial;
  /** PO-14/16 tienen STYLE donde el resto tiene FX. */
  fxButton: 'fx' | 'style';
  /** Las teclas disparan los 16 sonidos (cajas de ritmos) en vez de notas del sonido actual. */
  keysPlayKit: boolean;
  /** Nota MIDI de la tecla 1 en los sonidos melódicos. */
  baseNote: number;
  knobA: string;
  knobB: string;
  sounds: readonly PoSoundDef[];
};

const d = (name: string, engine: string): PoSoundDef => ({ name, kind: 'drum', engine });
const m = (name: string, engine: string): PoSoundDef => ({ name, kind: 'melodic', engine });

export const PO_MODELS: Record<PoModelId, PoModelDef> = {
  'po-12': {
    id: 'po-12', code: 'PO-12', name: 'rhythm', color: '#2fd35a', special: 'funct', fxButton: 'fx', keysPlayKit: true, baseNote: 48,
    knobA: 'TONE', knobB: 'DECAY',
    sounds: [
      d('KICK', 'kick'), d('SNARE', 'snare'), d('CLOSED HAT', 'hat'), d('OPEN HAT', 'ohat'),
      d('CLAP', 'clap'), d('TOM', 'tom'), d('NOISE', 'noise'), d('BLIP', 'blip'),
      d('COWBELL', 'cowbell'), d('RIM', 'rim'), d('BASS DRUM 2', 'kick2'), d('SNARE 2', 'snare2'),
      d('CRASH', 'cymbal'), d('ZAP', 'zap'), d('BELL', 'bell'), d('CLICK', 'click'),
    ],
  },
  'po-14': {
    id: 'po-14', code: 'PO-14', name: 'sub', color: '#2bb7e6', special: 'key', fxButton: 'style', keysPlayKit: false, baseNote: 36,
    knobA: 'FILTER', knobB: 'RESO/MOD',
    sounds: [
      m('SUB SINE', 'sub'), m('SUB + OCT', 'sub-oct'), m('SAW BASS', 'saw-bass'), m('SQUARE BASS', 'square-bass'),
      m('CHIP BASS', 'chip-bass'), m('UNISON', 'unison-bass'), m('PLUCK', 'pluck-bass'), m('ACID', 'acid'),
      m('FM BASS', 'fm-bass'), m('ZAP BASS', 'zap-bass'), m('GROWL', 'growl'), m('WOBBLE', 'wobble'),
      m('PULSE', 'pwm-bass'), m('DEEP', 'deep'), m('REESE', 'reese'), { name: 'MICRO DRUM', kind: 'kit', engine: 'kit' },
    ],
  },
  'po-16': {
    id: 'po-16', code: 'PO-16', name: 'factory', color: '#ff6a1f', special: 'key', fxButton: 'style', keysPlayKit: false, baseNote: 60,
    knobA: 'TIMBRE', knobB: 'MOD',
    sounds: [
      m('LEAD SAW', 'lead-saw'), m('SQUARE', 'lead-square'), m('PWM', 'pwm'), m('FM BELL', 'fm-bell'),
      m('PLUCK', 'pluck'), m('ORGAN', 'organ'), m('STRINGS', 'strings'), m('CHORD STAB', 'stab'),
      m('FORMANT', 'formant'), m('SYNC', 'sync'), m('BRASS', 'brass'), m('ARP', 'arp'),
      m('FLUTE', 'flute'), m('MARIMBA', 'marimba'), m('SUPERSAW', 'supersaw'), { name: 'MICRO DRUM', kind: 'kit', engine: 'kit' },
    ],
  },
  'po-20': {
    id: 'po-20', code: 'PO-20', name: 'arcade', color: '#8b4dff', special: 'chord', fxButton: 'fx', keysPlayKit: false, baseNote: 60,
    knobA: 'PITCH/TONE', knobB: 'PARAM',
    sounds: [
      m('CHIP LEAD', 'chip-lead'), m('ARPEGGIO', 'chip-arp'), m('CHIP BASS', 'chip-bass'), m('TRIANGLE', 'chip-tri'),
      m('DRONE', 'chip-drone'), m('PULSE 25%', 'chip-pulse'), m('VIBRATO', 'chip-vib'), m('POWER UP', 'powerup'),
      d('LASER', 'laser'), d('EXPLOSION', 'explosion'), d('COIN', 'coin'), d('JUMP', 'jump'),
      d('8BIT KICK', 'chip-kick'), d('8BIT SNARE', 'chip-snare'), d('8BIT HAT', 'chip-hat'), d('NOISE HIT', 'chip-noise'),
    ],
  },
  'po-24': {
    id: 'po-24', code: 'PO-24', name: 'office', color: '#ffb11a', special: 'solo', fxButton: 'fx', keysPlayKit: true, baseNote: 48,
    knobA: 'PITCH', knobB: 'DECAY',
    sounds: [
      d('FLOPPY', 'floppy'), d('KEYBOARD', 'keyclick'), d('PRINTER', 'printer'), d('FAX', 'fax'),
      d('MOUSE', 'mouse'), d('STAPLER', 'stapler'), d('MODEM', 'modem'), d('PAPER', 'paper'),
      d('SUB KICK', 'kick'), d('GLITCH', 'glitch'), d('BUG', 'bug'), d('BEEP', 'beep'),
      d('MOTOR', 'motor'), d('SWITCH', 'switch'), d('SPARK', 'spark'), d('CRUNCH', 'crunch'),
    ],
  },
  'po-28': {
    id: 'po-28', code: 'PO-28', name: 'robot', color: '#ff2a3b', special: 'glide', fxButton: 'fx', keysPlayKit: false, baseNote: 60,
    knobA: 'FILTER', knobB: 'MOD',
    sounds: [
      m('8BIT LEAD', 'chip-lead'), m('8BIT SQUARE', 'lead-square'), m('ROBO SAW', 'lead-saw'), m('BLEEP', 'chip-pulse'),
      m('VIBRATO', 'chip-vib'), m('FM ROBOT', 'fm-bell'), m('RING MOD', 'ring'), m('NOISE LEAD', 'noise-lead'),
      m('LOW SAW', 'saw-bass'), m('LOW SQUARE', 'square-bass'), m('LOW FM', 'fm-bass'), m('LOW SUB', 'sub'),
      m('ARP', 'chip-arp'), m('SYNC', 'sync'), m('PWM', 'pwm'), { name: 'MICRO DRUM', kind: 'kit', engine: 'kit' },
    ],
  },
  'po-32': {
    id: 'po-32', code: 'PO-32', name: 'tonic', color: '#e8e4d8', special: 'acc', fxButton: 'fx', keysPlayKit: true, baseNote: 48,
    knobA: 'PITCH', knobB: 'MORPH',
    sounds: [
      d('KICK', 'kick'), d('SNARE', 'snare'), d('HAT', 'hat'), d('OPEN HAT', 'ohat'),
      d('CLAP', 'clap'), d('TOM LO', 'tom'), d('TOM HI', 'tom-hi'), d('RIM', 'rim'),
      d('COWBELL', 'cowbell'), d('FM HIT', 'fm-hit'), d('BASS', 'kick2'), d('CRASH', 'cymbal'),
      d('ZAP', 'zap'), d('SHAKER', 'shaker'), d('METAL', 'metal'), d('NOISE', 'noise'),
    ],
  },
  'po-33': {
    id: 'po-33', code: 'PO-33', name: 'K.O!', color: '#ff6a1f', special: 'record', fxButton: 'fx', keysPlayKit: false, baseNote: 60,
    knobA: 'PITCH', knobB: 'FILTER',
    sounds: [
      { name: 'CHORD', kind: 'chromatic', engine: 's:14' },
      { name: 'VOX', kind: 'chromatic', engine: 's:15' },
      { name: 'BASS', kind: 'chromatic', engine: 's:13' },
      { name: 'METAL', kind: 'chromatic', engine: 's:18' },
      { name: 'ZAP', kind: 'chromatic', engine: 's:17' },
      { name: 'BELL', kind: 'chromatic', engine: 'bell' },
      { name: 'PLUCK', kind: 'chromatic', engine: 'pluck' },
      { name: 'PAD', kind: 'chromatic', engine: 'strings' },
      { name: 'BREAK', kind: 'slices', engine: 's:16' },
      { name: 'KIT 808', kind: 'slices', engine: 'kit' },
      { name: 'KIT DIGI', kind: 'slices', engine: 'kit2' },
      { name: 'KIT NOISE', kind: 'slices', engine: 'kit3' },
      { name: 'BREAK HALF', kind: 'slices', engine: 's:16' },
      { name: 'KIT 808 B', kind: 'slices', engine: 'kit' },
      { name: 'KIT DIGI B', kind: 'slices', engine: 'kit2' },
      { name: 'KIT NOISE B', kind: 'slices', engine: 'kit3' },
    ],
  },
  'po-35': {
    id: 'po-35', code: 'PO-35', name: 'speak', color: '#18c0c4', special: 'record', fxButton: 'fx', keysPlayKit: false, baseNote: 48,
    knobA: 'TONE', knobB: 'SPEED',
    sounds: [
      { name: 'VOICE 1', kind: 'chromatic', engine: 'v:a' },
      { name: 'VOICE 2', kind: 'chromatic', engine: 'v:o' },
      { name: 'VOICE 3', kind: 'chromatic', engine: 'v:e' },
      { name: 'VOICE 4', kind: 'chromatic', engine: 'v:u' },
      { name: 'VOICE 5', kind: 'chromatic', engine: 'v:i' },
      { name: 'VOICE 6', kind: 'chromatic', engine: 'v:ah-oh' },
      { name: 'VOICE 7', kind: 'chromatic', engine: 'v:ee-ah' },
      { name: 'VOICE 8', kind: 'chromatic', engine: 'v:oo-ee' },
      m('ROBOT', 'robot-voice'), m('VOCODER', 'vocoder'), m('AUTOTUNE', 'v:a'), m('FIFTH', 'fifth-voice'),
      m('NOISE', 'noise-lead'), m('RETRO', 'chip-vib'), m('SYNTH', 'formant'), { name: 'μ DRUM', kind: 'kit', engine: 'kit' },
    ],
  },
};

export const PO_MODEL_IDS = Object.keys(PO_MODELS) as PoModelId[];

export const PO_FX_NAMES: readonly string[] = [
  'LOOP 16', 'LOOP 12', 'LOOP SHORT', 'LOOP SHORTER', 'UNISON', 'UNISON LOW', 'OCTAVE UP', 'OCTAVE DOWN',
  'STUTTER 4', 'STUTTER 3', 'SCRATCH', 'SCRATCH FAST', '6/8 QUANTIZE', 'RETRIGGER', 'REVERSE', 'NO EFFECT',
];

export const PO_STYLE_NAMES: readonly string[] = [
  'NORMAL', 'OCT JUMP', 'DOUBLE', 'ARP UP', 'ARP DOWN', 'FIFTH', 'RANDOM OCT', 'SLIDE',
  'STACCATO', 'TRIPLET', 'OCT DOWN', 'CHORD', 'ECHO', 'HALF', 'SKIP', 'RANDOM',
];

export const PO_SCALES: readonly { name: string; steps: readonly number[] }[] = [
  { name: 'MINOR', steps: [0, 2, 3, 5, 7, 8, 10] },
  { name: 'MAJOR', steps: [0, 2, 4, 5, 7, 9, 11] },
  { name: 'PENTA', steps: [0, 3, 5, 7, 10] },
  { name: 'CHROM', steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
];
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const poNoteName = (midi: number) => `${NOTE_NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;

/** Presets de BPM del botón: HIP-HOP, DISCO, TECHNO. */
export const PO_BPM_PRESETS = [
  { bpm: 80, name: 'HIP-HOP' },
  { bpm: 120, name: 'DISCO' },
  { bpm: 140, name: 'TECHNO' },
] as const;

// ---------------------------------------------------------------------------
// Estado
// ---------------------------------------------------------------------------

export type PoStep = { notes: number[]; a?: number; b?: number; accent?: boolean };
export type PoTrack = { a: number; b: number; start: number; len: number; steps: PoStep[] };
export type PoPattern = { tracks: PoTrack[]; fx: (number | null)[] };
export type PoMode = null | 'SOUND' | 'PATTERN' | 'BPM' | 'FX' | 'SPECIAL';

export type PoState = {
  model: PoModelId;
  patterns: PoPattern[];
  current: number;
  /** Cadena de patrones (PATTERN + varias teclas). */
  chain: number[];
  chainPos: number;
  sound: number;
  write: boolean;
  /** Grabación en vivo (mantener WRITE durante PLAY). */
  liveRec: boolean;
  playing: boolean;
  mode: PoMode;
  /** El siguiente PATTERN + tecla empieza cadena nueva. */
  chainFresh: boolean;
  bpm: number;
  swing: number;
  volume: number; // 1..16
  sync: number; // SY0..SY5
  activeFx: number | null;
  heldStep: number | null;
  lastNote: number;
  keyRoot: number;
  scale: number;
  style: number;
  chords: number[];
  chordFresh: boolean;
  glide: boolean;
  solo: number | null;
  recordTarget: number | null;
  /** Mensaje temporal de la LCD. */
  lcd: string | null;
  /** Último valor mostrado en los dígitos (knob, volumen…). */
  digits: string | null;
};

const emptyStep = (): PoStep => ({ notes: [] });
const emptyTrack = (): PoTrack => ({ a: 50, b: 50, start: 0, len: 100, steps: Array.from({ length: 16 }, emptyStep) });
export const emptyPattern = (): PoPattern => ({ tracks: Array.from({ length: 16 }, emptyTrack), fx: Array(16).fill(null) });

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, Math.round(v)));
}

function withSteps(track: PoTrack, on: number[], notes: (i: number) => number[] = () => [0]): PoTrack {
  return { ...track, steps: track.steps.map((s, i) => (on.includes(i) ? { ...s, notes: notes(i) } : s)) };
}

/** Patrón de demostración para que cada modelo suene al pulsar PLAY. */
function demoPattern(model: PoModelDef): PoPattern {
  const p = emptyPattern();
  const t = p.tracks;
  if (model.keysPlayKit) {
    t[0] = withSteps(t[0], [0, 4, 8, 12]);
    t[1] = withSteps(t[1], [4, 12]);
    t[2] = withSteps(t[2], [2, 6, 10, 14]);
    t[3] = withSteps(t[3], [14]);
    t[4] = withSteps(t[4], [12]);
    t[8] = withSteps(t[8], [7]);
    return p;
  }
  const kit = model.sounds.findIndex((s) => s.kind === 'kit');
  if (kit >= 0) t[kit] = withSteps(t[kit], [0, 2, 4, 6, 8, 10, 12, 14], (i) => (i % 8 === 0 ? [0, 2] : i % 8 === 4 ? [1, 2] : [2]));
  if (model.id === 'po-33') {
    t[8] = withSteps(t[8], [0, 2, 4, 6, 8, 10, 12, 14], (i) => [[0, 1, 4, 5, 8, 9, 12, 13][i / 2]]);
    t[0] = withSteps(t[0], [0, 6, 10], (i) => [i === 0 ? 0 : i === 6 ? 3 : 5]);
    return p;
  }
  if (model.id === 'po-20') {
    t[12] = withSteps(t[12], [0, 4, 8, 12]);
    t[13] = withSteps(t[13], [4, 12]);
    t[14] = withSteps(t[14], [2, 6, 10, 14]);
    t[1] = withSteps(t[1], [0, 2, 4, 6, 8, 10, 12, 14], (i) => [[0, 2, 4, 7][(i / 2) % 4]]);
    t[2] = withSteps(t[2], [0, 3, 8, 11], (i) => [i < 8 ? 0 : 3]);
    return p;
  }
  t[0] = withSteps(t[0], [0, 3, 6, 10, 12], (i) => [[0, 0, 2, 4, 3][[0, 3, 6, 10, 12].indexOf(i)]]);
  return p;
}

export function createPoState(model: PoModelId): PoState {
  const def = PO_MODELS[model];
  const patterns = Array.from({ length: 16 }, (_, i) => (i === 0 ? demoPattern(def) : emptyPattern()));
  return {
    model,
    patterns,
    current: 0,
    chain: [0],
    chainPos: 0,
    sound: 0,
    write: false,
    liveRec: false,
    playing: false,
    mode: null,
    chainFresh: true,
    bpm: 120,
    swing: 0,
    volume: 12,
    sync: 0,
    activeFx: null,
    heldStep: null,
    lastNote: 0,
    keyRoot: 0,
    scale: 0,
    style: 0,
    chords: [0],
    chordFresh: true,
    glide: false,
    solo: null,
    recordTarget: null,
    lcd: `${def.code} ${def.name.toUpperCase()}`,
    digits: null,
  };
}

// ---------------------------------------------------------------------------
// Lectura
// ---------------------------------------------------------------------------

export const poModel = (s: PoState) => PO_MODELS[s.model];
export const poPattern = (s: PoState) => s.patterns[s.current];
export const poSoundDef = (s: PoState, track = s.sound) => poModel(s).sounds[track];

/** Nota MIDI de la tecla `key` en un sonido melódico (escala + tonalidad + acorde PO-20). */
export function poMelodicNote(s: PoState, key: number, chordShift = 0): number {
  const model = poModel(s);
  const scale = PO_SCALES[s.scale].steps;
  const degree = key + chordShift;
  const oct = Math.floor(degree / scale.length);
  const idx = ((degree % scale.length) + scale.length) % scale.length;
  return model.baseNote + s.keyRoot + oct * 12 + scale[idx];
}

/** Texto de la tecla para la LCD y los tooltips. */
export function poKeyLabel(s: PoState, key: number): string {
  const model = poModel(s);
  if (model.keysPlayKit) return model.sounds[key].name;
  const def = poSoundDef(s);
  if (def.kind === 'kit') return `DRUM ${key + 1}`;
  if (def.kind === 'slices') return `SLICE ${key + 1}`;
  if (def.kind === 'chromatic') return poNoteName(60 + key);
  return poNoteName(poMelodicNote(s, key));
}

// ---------------------------------------------------------------------------
// Mutadores
// ---------------------------------------------------------------------------

function withTrack(s: PoState, track: number, fn: (t: PoTrack) => PoTrack, pattern = s.current): PoState {
  return {
    ...s,
    patterns: s.patterns.map((p, pi) => (pi === pattern ? { ...p, tracks: p.tracks.map((t, i) => (i === track ? fn(t) : t)) } : p)),
  };
}

function withStep(s: PoState, track: number, step: number, fn: (st: PoStep) => PoStep): PoState {
  return withTrack(s, track, (t) => ({ ...t, steps: t.steps.map((st, i) => (i === step ? fn(st) : st)) }));
}

const lcd = (s: PoState, text: string, digits: string | null = null): PoState => ({ ...s, lcd: text, digits });

export type PoPlay = { track: number; key: number };

/** Botones de modo (SOUND, PATTERN, BPM, FX/STYLE, especial): un clic los «mantiene». */
export function pressModeButton(s: PoState, mode: Exclude<PoMode, null>): PoState {
  if (s.mode === mode) {
    // Volver a pulsar suelta el botón; salir de FX quita el efecto (es momentáneo).
    return { ...s, mode: null, activeFx: mode === 'FX' ? null : s.activeFx, chainFresh: true, chordFresh: true, recordTarget: mode === 'SPECIAL' ? null : s.recordTarget };
  }
  const model = poModel(s);
  const base = { ...s, mode, chainFresh: true, chordFresh: true };
  switch (mode) {
    case 'SOUND':
      return lcd(base, `SOUND ${s.sound + 1}`, String(s.sound + 1));
    case 'PATTERN':
      return lcd(base, s.write ? 'COPY → ?' : `PATTERN ${s.current + 1}`, String(s.current + 1));
    case 'BPM':
      return lcd(base, `VOL ${s.volume} · ${s.bpm} BPM`, String(s.bpm));
    case 'FX':
      return lcd(base, model.fxButton === 'style' ? `STYLE ${PO_STYLE_NAMES[s.style]}` : 'FX', null);
    case 'SPECIAL':
      if (model.special === 'glide') return lcd({ ...s, glide: !s.glide, mode: null }, s.glide ? 'GLIDE OFF' : 'GLIDE ON');
      return lcd(base, specialHint(s), null);
  }
}

function specialHint(s: PoState): string {
  switch (poModel(s).special) {
    case 'funct':
      return s.write ? 'FUNCT: TECLA = ACENTO' : 'FUNCT: KNOB B = SWING';
    case 'acc':
      return s.write ? 'ACC: TECLA = ACENTO' : 'ACC: ACTIVA WRITE';
    case 'key':
      return `KEY ${NOTE_NAMES[s.keyRoot]} ${PO_SCALES[s.scale].name}`;
    case 'chord':
      return 'CHORD: TECLAS = PROGRESIÓN';
    case 'solo':
      return s.solo === null ? 'SOLO: ELIGE SONIDO' : `SOLO ${s.solo + 1}`;
    case 'record':
      return 'RECORD: ELIGE SLOT';
    default:
      return '';
  }
}

/** BPM: clic corto alterna HIP-HOP 80 / DISCO 120 / TECHNO 140. */
export function cycleBpm(s: PoState): PoState {
  const idx = PO_BPM_PRESETS.findIndex((p) => p.bpm === s.bpm);
  const next = PO_BPM_PRESETS[(idx + 1) % PO_BPM_PRESETS.length];
  return lcd({ ...s, bpm: next.bpm }, `${next.name} ${next.bpm}`, String(next.bpm));
}

export function toggleWrite(s: PoState): PoState {
  const write = !s.write;
  return lcd({ ...s, write, liveRec: false, heldStep: null }, write ? 'WRITE' : 'WRITE OFF');
}

export function toggleLiveRec(s: PoState): PoState {
  const liveRec = !s.liveRec;
  return lcd({ ...s, liveRec, write: liveRec ? true : s.write, heldStep: null }, liveRec ? 'LIVE REC' : 'LIVE REC OFF');
}

export function togglePlay(s: PoState): PoState {
  const playing = !s.playing;
  return lcd({ ...s, playing, chainPos: 0, current: playing ? s.chain[0] ?? s.current : s.current }, playing ? '▶ PLAY' : '■ STOP');
}

/** Avance al final de los 16 pasos: siguiente patrón de la cadena. */
export function advanceChain(s: PoState): PoState {
  if (s.chain.length <= 1) return s;
  const chainPos = (s.chainPos + 1) % s.chain.length;
  return { ...s, chainPos, current: s.chain[chainPos] };
}

/** Mantener una tecla en WRITE: los knobs bloquean el valor de ese paso. */
export function holdStep(s: PoState, key: number): PoState {
  if (!s.write) return s;
  if (s.heldStep === key) return { ...s, heldStep: null };
  return lcd({ ...s, heldStep: key }, `STEP ${key + 1}: GIRA A/B`);
}

export function pressKey(s: PoState, key: number, playStep: number | null = null): { state: PoState; play: PoPlay[] } {
  const model = poModel(s);
  const k = clamp(key, 0, 15);

  switch (s.mode) {
    case 'SOUND':
      return {
        state: lcd({ ...s, sound: k, mode: null, lastNote: 0, heldStep: null }, `SOUND ${k + 1} ${model.sounds[k].name}`, String(k + 1)),
        play: [{ track: k, key: 0 }],
      };
    case 'PATTERN': {
      if (s.write) {
        // WRITE + PATTERN + tecla = copiar el patrón actual.
        const patterns = s.patterns.map((p, i) => (i === k ? structuredCloneSafe(s.patterns[s.current]) : p));
        return { state: lcd({ ...s, patterns, mode: null }, `COPY ${s.current + 1} → ${k + 1}`, String(k + 1)), play: [] };
      }
      const chain = s.chainFresh ? [k] : [...s.chain, k].slice(-64);
      const current = s.playing ? s.current : chain[0];
      return { state: lcd({ ...s, chain, chainFresh: false, current, chainPos: s.playing ? s.chainPos : 0 }, `PTN ${chain.map((c) => c + 1).join(' ')}`, String(k + 1)), play: [] };
    }
    case 'BPM': {
      const volume = k + 1;
      return { state: lcd({ ...s, volume }, `VOLUME ${volume}`, String(volume)), play: [{ track: s.sound, key: 0 }] };
    }
    case 'FX': {
      if (model.fxButton === 'style') {
        return { state: lcd({ ...s, style: k }, `STYLE ${PO_STYLE_NAMES[k]}`, String(k + 1)), play: [] };
      }
      const activeFx = k === 15 ? null : k;
      let next: PoState = { ...s, activeFx };
      if (s.write && s.playing && playStep !== null) {
        next = { ...next, patterns: next.patterns.map((p, i) => (i === s.current ? { ...p, fx: p.fx.map((f, j) => (j === playStep ? activeFx : f)) } : p)) };
      }
      return { state: lcd(next, `FX ${PO_FX_NAMES[k]}`, String(k + 1)), play: [] };
    }
    case 'SPECIAL':
      return { state: pressSpecialKey(s, k), play: [] };
    default:
      break;
  }

  const def = poSoundDef(s);
  // WRITE: las teclas encienden/apagan los 16 pasos del sonido actual.
  if (s.write && !s.liveRec) {
    if (s.heldStep !== null) return { state: { ...s, heldStep: k === s.heldStep ? null : k }, play: [] };
    const step = poPattern(s).tracks[s.sound].steps[k];
    let next: PoState;
    if (def.kind === 'kit' || def.kind === 'slices') {
      const has = step.notes.includes(s.lastNote);
      next = withStep(s, s.sound, k, (st) => ({ ...st, notes: has ? st.notes.filter((n) => n !== s.lastNote) : [...st.notes, s.lastNote] }));
    } else {
      const on = step.notes.length === 0;
      next = withStep(s, s.sound, k, (st) => ({ ...st, notes: on ? [def.kind === 'drum' ? 0 : s.lastNote] : [] }));
    }
    const on = poPattern(next).tracks[s.sound].steps[k].notes.length > 0;
    return { state: lcd(next, `STEP ${k + 1} ${on ? 'ON' : 'OFF'}`, String(k + 1)), play: [] };
  }

  // Tocar (y grabar en vivo con WRITE mantenido durante PLAY).
  const track = model.keysPlayKit ? k : s.sound;
  const note = model.keysPlayKit ? 0 : k;
  let next: PoState = model.keysPlayKit ? s : { ...s, lastNote: k };
  if (s.liveRec && s.playing && playStep !== null) {
    const kind = model.sounds[track].kind;
    next = withStep(next, track, playStep, (st) =>
      kind === 'kit' || kind === 'slices'
        ? { ...st, notes: st.notes.includes(note) ? st.notes : [...st.notes, note] }
        : { ...st, notes: [note] },
    );
    next = lcd(next, `REC ${track + 1} · STEP ${playStep + 1}`);
  } else {
    next = lcd(next, poKeyLabel(s, k));
  }
  return { state: next, play: [{ track, key: note }] };
}

function pressSpecialKey(s: PoState, k: number): PoState {
  const model = poModel(s);
  switch (model.special) {
    case 'funct':
    case 'acc': {
      if (!s.write) return lcd(s, 'ACTIVA WRITE PARA ACENTOS');
      const next = withStep(s, s.sound, k, (st) => ({ ...st, accent: !st.accent }));
      const on = poPattern(next).tracks[s.sound].steps[k].accent;
      return lcd(next, `ACCENT STEP ${k + 1} ${on ? 'ON' : 'OFF'}`, String(k + 1));
    }
    case 'key':
      if (k < 12) return lcd({ ...s, keyRoot: k }, `KEY ${NOTE_NAMES[k]} ${PO_SCALES[s.scale].name}`);
      return lcd({ ...s, scale: k - 12 }, `SCALE ${PO_SCALES[k - 12].name}`);
    case 'chord': {
      const chords = s.chordFresh ? [k] : [...s.chords, k].slice(-16);
      return lcd({ ...s, chords, chordFresh: false }, `CHORD ${chords.map((c) => c + 1).join(' ')}`);
    }
    case 'solo': {
      const solo = s.solo === k ? null : k;
      return lcd({ ...s, solo, mode: null }, solo === null ? 'SOLO OFF' : `SOLO ${model.sounds[k].name}`);
    }
    case 'record':
      return lcd({ ...s, recordTarget: k, sound: k, mode: null }, `● REC SLOT ${k + 1}`);
    default:
      return s;
  }
}

function structuredCloneSafe<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

export type PoKnob = 'a' | 'b';

/** Gira un knob (0–100). Graba P-Locks con WRITE durante PLAY o con un paso mantenido. */
export function turnKnob(s: PoState, knob: PoKnob, value: number, playStep: number | null = null): PoState {
  const model = poModel(s);
  const v = clamp(value, 0, 100);
  if (s.mode === 'BPM') {
    if (knob === 'a') {
      const bpm = clamp(60 + (v / 100) * 140, 60, 200);
      return lcd({ ...s, bpm }, `BPM ${bpm}`, String(bpm));
    }
    return lcd({ ...s, swing: v }, `SWING ${v}`, String(v));
  }
  if (s.mode === 'SPECIAL' && model.special === 'funct' && knob === 'b') {
    return lcd({ ...s, swing: v }, `SWING ${v}`, String(v));
  }
  if (s.mode === 'SOUND' && model.id === 'po-33') {
    // PO-33: SOUND mantenido + knobs = recortar inicio/duración del sample.
    const key = knob === 'a' ? 'start' : 'len';
    return lcd(withTrack(s, s.sound, (t) => ({ ...t, [key]: knob === 'b' ? Math.max(1, v) : v })), `TRIM ${knob === 'a' ? 'START' : 'LENGTH'} ${v}`, String(v));
  }
  const label = knob === 'a' ? model.knobA : model.knobB;
  const lockStep = s.heldStep ?? (s.write && s.playing && playStep !== null ? playStep : null);
  if (lockStep !== null) {
    const next = withStep(s, s.sound, lockStep, (st) => ({ ...st, [knob]: v }));
    return lcd(next, `LOCK S${lockStep + 1} ${label} ${v}`, String(v));
  }
  return lcd(withTrack(s, s.sound, (t) => ({ ...t, [knob]: v })), `${label} ${v}`, String(v));
}

export function clearFlash(s: PoState): PoState {
  return s.lcd === null && s.digits === null ? s : { ...s, lcd: null, digits: null };
}

/** Desplazamiento de acorde (grados de escala) del PO-20 para el compás `bar`. */
export function chordShift(s: PoState, bar: number): number {
  if (poModel(s).special !== 'chord' || !s.chords.length) return 0;
  const c = s.chords[bar % s.chords.length];
  return c % 8;
}

// ---------------------------------------------------------------------------
// Misiones guiadas
// ---------------------------------------------------------------------------

export type PoMission = { id: string; es: string; en: string; check: (s: PoState) => boolean };

export const PO_MISSIONS: readonly PoMission[] = [
  {
    id: 'sound',
    es: 'Pulsa SOUND y luego una tecla 1–16 para elegir el sonido 3.',
    en: 'Press SOUND, then key 3 to choose sound 3.',
    check: (s) => s.sound === 2,
  },
  {
    id: 'write',
    es: 'Activa WRITE y enciende al menos 4 pasos de ese sonido.',
    en: 'Enable WRITE and switch on at least 4 steps of that sound.',
    check: (s) => poPattern(s).tracks[2].steps.filter((st) => st.notes.length).length >= 4,
  },
  {
    id: 'play',
    es: 'Pulsa PLAY para escuchar el patrón.',
    en: 'Press PLAY to hear the pattern.',
    check: (s) => s.playing,
  },
  {
    id: 'lock',
    es: 'Con WRITE y PLAY activos, gira el knob A o B: queda grabado en los pasos (P-Lock).',
    en: 'With WRITE and PLAY on, turn knob A or B: it is recorded into the steps (P-Lock).',
    check: (s) => s.patterns.some((p) => p.tracks.some((t) => t.steps.some((st) => st.a !== undefined || st.b !== undefined))),
  },
  {
    id: 'chain',
    es: 'Copia el patrón (WRITE + PATTERN + 2) y encadena 1 → 2 (PATTERN + 1 + 2).',
    en: 'Copy the pattern (WRITE + PATTERN + 2) and chain 1 → 2 (PATTERN + 1 + 2).',
    check: (s) => s.chain.length >= 2 && s.chain.includes(1),
  },
];

// ---------------------------------------------------------------------------
// Acciones directas (controlador externo: Akai MPD218)
// ---------------------------------------------------------------------------

/** Punch-in FX momentáneo (pad mantenido). Con WRITE + PLAY queda grabado en el paso. */
export function setPunchFx(s: PoState, fx: number | null, playStep: number | null = null): PoState {
  const model = poModel(s);
  if (model.fxButton === 'style') return fx === null ? s : lcd({ ...s, style: fx }, `STYLE ${PO_STYLE_NAMES[fx]}`, String(fx + 1));
  const activeFx = fx === null || fx === 15 ? null : fx;
  let next: PoState = { ...s, activeFx };
  if (s.write && s.playing && playStep !== null && fx !== null) {
    next = { ...next, patterns: next.patterns.map((p, i) => (i === s.current ? { ...p, fx: p.fx.map((f, j) => (j === playStep ? activeFx : f)) } : p)) };
  }
  return activeFx === null ? lcd(next, 'FX OFF') : lcd(next, `FX ${PO_FX_NAMES[activeFx]}`, String(activeFx + 1));
}

export function selectSoundDirect(s: PoState, sound: number): PoState {
  const k = clamp(sound, 0, 15);
  if (k === s.sound) return s;
  return lcd({ ...s, sound: k, heldStep: null }, `SOUND ${k + 1} ${poModel(s).sounds[k].name}`, String(k + 1));
}

export function selectPatternDirect(s: PoState, pattern: number): PoState {
  const k = clamp(pattern, 0, 15);
  if (k === s.current && s.chain.length <= 1) return s;
  return lcd({ ...s, current: k, chain: [k], chainPos: 0, heldStep: null }, `PATTERN ${k + 1}`, String(k + 1));
}

export function setBpmDirect(s: PoState, bpm: number): PoState {
  const v = clamp(bpm, 60, 200);
  return v === s.bpm ? s : lcd({ ...s, bpm: v }, `BPM ${v}`, String(v));
}

export function setVolumeDirect(s: PoState, volume: number): PoState {
  const v = clamp(volume, 1, 16);
  return v === s.volume ? s : lcd({ ...s, volume: v }, `VOLUME ${v}`, String(v));
}

/** Gira un knob con un paso concreto mantenido (pad físico pulsado en WRITE). */
export function turnKnobOnStep(s: PoState, knob: PoKnob, value: number, step: number): PoState {
  return turnKnob({ ...s, heldStep: step }, knob, value);
}

/**
 * Mapa del MPD218 en modo Pocket Operator (slot = orden de lectura, 0 = pad de arriba a la izquierda):
 * Pad Bank A = teclas 1–16 · Pad Bank B = botones del PO + patrones 1–8 · Pad Bank C = 16 Punch-in FX
 * mantenidos · perillas 1–6 = A, B, SOUND, PATTERN, BPM, VOLUME.
 */
export const PO_MPD_BANK_B = ['SOUND', 'PATTERN', 'BPM', 'SPECIAL', 'FX', 'PLAY', 'WRITE', 'LIVE REC'] as const;
export const PO_MPD_KNOBS = ['A', 'B', 'SOUND', 'PATTERN', 'BPM', 'VOLUME'] as const;
