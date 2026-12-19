/* Groovebox for the Akai MPD218, played like a Pocket Operator.
   Pad Bank A = 16 steps of the selected page, B = sounds and synth notes, C = pages, patterns and transport.
   Ctrl Bank A = selected sound, B = groove, C = synth.
   Pads read like text: slot 0 is the top-left pad (PAD 13) and slot 15 the bottom-right one (PAD 4). */

export type MpdBank = 'A' | 'B' | 'C';
export const MPD_BANKS: readonly MpdBank[] = ['A', 'B', 'C'];

/** Pads on the MPD218 (and steps per page). */
export const MPD_PADS = 16;
export const MPD_PAGES = 4;
export const MPD_MAX_STEPS = MPD_PADS * MPD_PAGES;
export const MPD_PATTERNS = 8;

export type MpdTrackId = 'kick' | 'snare' | 'clap' | 'hat' | 'open' | 'tom' | 'rim' | 'perc' | 'synth';
export const MPD_TRACKS: readonly { id: MpdTrackId; es: string; en: string }[] = [
  { id: 'kick', es: 'Bombo', en: 'Kick' },
  { id: 'snare', es: 'Caja', en: 'Snare' },
  { id: 'clap', es: 'Palmas', en: 'Clap' },
  { id: 'hat', es: 'Hat cerrado', en: 'Closed hat' },
  { id: 'open', es: 'Hat abierto', en: 'Open hat' },
  { id: 'tom', es: 'Tom', en: 'Tom' },
  { id: 'rim', es: 'Rim', en: 'Rim' },
  { id: 'perc', es: 'Cencerro', en: 'Cowbell' },
  { id: 'synth', es: 'Sinte', en: 'Synth' },
];
export const SYNTH_TRACK = 8;

/** Bank B pads 9–16 play these degrees of C minor from the synth root. */
export const MPD_SCALE = [0, 2, 3, 5, 7, 8, 10, 12] as const;
export const SYNTH_ROOT = 48;

export type MpdStep = {
  on: boolean;
  note: number;
  velocity: number;
  /** Parameter Locks del paso (mantén el pad del paso y gira una perilla del Ctrl Bank A). */
  locks?: Partial<MpdTrackParams>;
};
export type MpdTrackParams = { tune: number; decay: number; tone: number; resonance: number; drive: number; level: number };
export type MpdWave = 'sawtooth' | 'square' | 'triangle';
export type MpdSynthParams = { wave: MpdWave; attack: number; release: number; envAmount: number; glide: number; octave: number };
export type MpdGlobal = { tempo: number; swing: number; length: number; delayMix: number; delayTime: number; volume: number };

export type MpdState = {
  /** [pattern][track][step], 64 steps per track */
  patterns: MpdStep[][][];
  pattern: number;
  /** Page of 16 steps that Pad Bank A edits (0–3). */
  page: number;
  track: number;
  synthNote: number;
  tracks: MpdTrackParams[];
  synth: MpdSynthParams;
  global: MpdGlobal;
  mutes: boolean[];
  recording: boolean;
  fullLevel: boolean;
  /** Cadena de patrones (mantén un pad de patrón y toca otros), vacía = patrón suelto. */
  chain: number[];
};

export type MpdEffect =
  | { type: 'play'; track: number; note: number; velocity: number }
  | { type: 'transport' };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function emptyStep(): MpdStep {
  return { on: false, note: SYNTH_ROOT, velocity: 100 };
}

function emptyPattern(): MpdStep[][] {
  return MPD_TRACKS.map(() => Array.from({ length: MPD_MAX_STEPS }, emptyStep));
}

const DEFAULT_TRACK: MpdTrackParams = { tune: 0, decay: 0.5, tone: 0.75, resonance: 0.15, drive: 0, level: 0.8 };

export function createMpdState(): MpdState {
  const patterns = Array.from({ length: MPD_PATTERNS }, emptyPattern);
  const first = patterns[0];
  const set = (track: number, steps: number[], note = SYNTH_ROOT, velocity = 100) => steps.forEach((step) => {
    first[track][step] = { on: true, note, velocity };
  });
  set(0, [0, 4, 8, 12], SYNTH_ROOT, 115);
  set(1, [4, 12]);
  set(3, [2, 6, 10, 14], SYNTH_ROOT, 80);
  set(4, [15], SYNTH_ROOT, 70);
  [[0, 48], [3, 48], [6, 51], [8, 48], [10, 55], [11, 53], [14, 51]].forEach(([step, note]) => {
    first[SYNTH_TRACK][step] = { on: true, note, velocity: 100 };
  });
  return {
    patterns,
    pattern: 0,
    page: 0,
    track: 0,
    synthNote: SYNTH_ROOT,
    tracks: MPD_TRACKS.map((track) => ({
      ...DEFAULT_TRACK,
      ...(track.id === 'synth' ? { tone: 0.45, resonance: 0.35, decay: 0.35 } : {}),
      ...(track.id === 'open' ? { level: 0.6 } : {}),
    })),
    synth: { wave: 'sawtooth', attack: 0, release: 0.2, envAmount: 0.5, glide: 0, octave: -1 },
    global: { tempo: 120, swing: 50, length: 16, delayMix: 0.15, delayTime: 2, volume: 0.8 },
    mutes: MPD_TRACKS.map(() => false),
    recording: false,
    fullLevel: false,
    chain: [],
  };
}

function updateSteps(state: MpdState, update: (steps: MpdStep[]) => MpdStep[], track = state.track): MpdState {
  const patterns = state.patterns.map((pattern, p) => p !== state.pattern ? pattern
    : pattern.map((steps, t) => t === track ? update(steps) : steps));
  return { ...state, patterns };
}

/** Reading-order slot of a hardware pad (0 = PAD 1, bottom left). It is its own inverse. */
export function padSlot(pad: number) {
  return (3 - Math.floor(pad / 4)) * 4 + (pad % 4);
}

/** Note of a synth slot (8–15) in Pad Bank B. */
export function synthPadNote(slot: number) {
  return SYNTH_ROOT + MPD_SCALE[slot - 8];
}

/** Writes a step for the selected track; synth steps take the current note. */
export function toggleStep(state: MpdState, step: number, velocity = 100): MpdState {
  return updateSteps(state, (steps) => steps.map((current, index) => {
    if (index !== step) return current;
    if (state.track === SYNTH_TRACK && current.on && current.note !== state.synthNote) {
      return { ...current, note: state.synthNote };
    }
    return current.on ? { ...current, on: false } : { on: true, note: state.synthNote, velocity };
  }));
}

function writeStep(state: MpdState, step: number, velocity: number): MpdState {
  return updateSteps(state, (steps) => steps.map((current, index) => index === step
    ? { on: true, note: state.synthNote, velocity } : current));
}

export type MpdPadContext = {
  playing: boolean;
  recordStep: number | null;
  /** Pads (0 = PAD 1) del mismo banco que siguen pulsados, para los combos tipo Pocket Operator. */
  held?: readonly number[];
};

/** Selecting a page past the pattern length extends the pattern to include it. */
export function selectPage(state: MpdState, page: number): MpdState {
  const length = Math.max(state.global.length, (page + 1) * MPD_PADS);
  return { ...state, page, global: { ...state.global, length } };
}

export function randomizeTrack(state: MpdState, random: () => number = Math.random): MpdState {
  const first = state.page * MPD_PADS;
  return updateSteps(state, (steps) => steps.map((step, index) => {
    if (index < first || index >= first + MPD_PADS) return step;
    const on = random() < 0.32;
    return { on, velocity: 70 + Math.round(random() * 57), note: state.track === SYNTH_TRACK
      ? SYNTH_ROOT + MPD_SCALE[Math.floor(random() * MPD_SCALE.length)] : state.synthNote };
  }));
}

export function clearTrack(state: MpdState): MpdState {
  return updateSteps(state, (steps) => steps.map(emptyStep));
}

export function clearPattern(state: MpdState): MpdState {
  return { ...state, patterns: state.patterns.map((pattern, p) => p === state.pattern ? emptyPattern() : pattern) };
}

export function duplicatePattern(state: MpdState): MpdState {
  const target = (state.pattern + 1) % MPD_PATTERNS;
  const copy = state.patterns[state.pattern].map((steps) => steps.map((step) => ({ ...step })));
  return { ...state, pattern: target, patterns: state.patterns.map((pattern, p) => p === target ? copy : pattern) };
}

/** Copies the current page of every sound onto the next page and moves there. */
export function copyPage(state: MpdState): MpdState {
  const target = (state.page + 1) % MPD_PAGES;
  const from = state.page * MPD_PADS;
  const to = target * MPD_PADS;
  const patterns = state.patterns.map((pattern, p) => p !== state.pattern ? pattern
    : pattern.map((steps) => steps.map((step, index) => index >= to && index < to + MPD_PADS
      ? { ...steps[from + index - to] } : step)));
  return selectPage({ ...state, patterns }, target);
}

/** What a hardware pad (0 = PAD 1) does in each Pad Bank. */
export function pressMpdPad(state: MpdState, bank: MpdBank, pad: number, rawVelocity: number, context: MpdPadContext) {
  const velocity = state.fullLevel ? 127 : clamp(Math.round(rawVelocity), 1, 127);
  const slot = padSlot(pad);
  const effects: MpdEffect[] = [];
  let next = state;

  if (bank === 'A') {
    const index = state.page * MPD_PADS + slot;
    const wasOn = state.patterns[state.pattern][state.track][index].on;
    next = toggleStep(state, index, velocity);
    const step = next.patterns[next.pattern][next.track][index];
    if (!context.playing && step.on && (!wasOn || state.track === SYNTH_TRACK)) {
      effects.push({ type: 'play', track: next.track, note: step.note, velocity });
    }
  } else if (bank === 'B') {
    next = slot < 8 ? { ...state, track: slot } : { ...state, track: SYNTH_TRACK, synthNote: synthPadNote(slot) };
    effects.push({ type: 'play', track: next.track, note: next.synthNote, velocity });
    if (next.recording && context.playing && context.recordStep !== null) next = writeStep(next, context.recordStep, velocity);
  } else if (slot < 4) next = selectPage(state, slot);
  else if (slot < 12) {
    // Como PATTERN en un Pocket Operator: con un pad de patrón mantenido, los demás se encadenan.
    const heldPatterns = (context.held ?? []).map(padSlot).filter((s) => s >= 4 && s < 12 && s !== slot).map((s) => s - 4);
    if (heldPatterns.length) {
      const chain = state.chain.length && state.chain[0] === heldPatterns[0] ? [...state.chain, slot - 4] : [heldPatterns[0], slot - 4];
      next = { ...state, chain: chain.slice(0, 32) };
    } else next = { ...state, pattern: slot - 4, chain: [] };
  }
  else if (slot === 12) effects.push({ type: 'transport' });
  else if (slot === 13) next = { ...state, recording: !state.recording };
  else if (slot === 14) next = { ...state, mutes: state.mutes.map((muted, t) => t === state.track ? !muted : muted) };
  else next = copyPage(state);
  return { state: next, effects };
}

/** Which hardware pads (0 = PAD 1) should be lit in a bank. */
export function mpdLeds(state: MpdState, bank: MpdBank, playhead: number | null, playing: boolean): boolean[] {
  return Array.from({ length: MPD_PADS }, (_, pad) => {
    const slot = padSlot(pad);
    if (bank === 'A') {
      const index = state.page * MPD_PADS + slot;
      return state.patterns[state.pattern][state.track][index].on !== (playhead === index);
    }
    if (bank === 'B') return slot < 8 ? state.track === slot : state.track === SYNTH_TRACK && state.synthNote === synthPadNote(slot);
    if (slot < 4) return state.page === slot;
    if (slot < 12) return state.pattern === slot - 4;
    if (slot === 12) return playing;
    if (slot === 13) return state.recording;
    if (slot === 14) return state.mutes[state.track];
    return false;
  });
}

export function patternHasNotes(pattern: MpdStep[][]) {
  return pattern.some((steps) => steps.some((step) => step.on));
}

/* ---------------- Knobs: 6 per Ctrl Bank ---------------- */

type Locale = 'es' | 'en';
export type MpdKnob = {
  es: string;
  en: string;
  /** Parámetro del sonido que admite P-Lock por paso. */
  param?: keyof MpdTrackParams;
  /** Number of discrete positions, for stepped controls. */
  steps?: number;
  get: (state: MpdState) => number;
  set: (state: MpdState, norm: number) => MpdState;
  format: (state: MpdState, locale: Locale) => string;
};

const pct = (value: number) => `${Math.round(value * 100)}%`;
const WAVES: readonly MpdWave[] = ['sawtooth', 'square', 'triangle'];
const DELAY_TIMES = ['1/16', '1/8', '3/16', '1/4'] as const;

function trackKnob(param: keyof MpdTrackParams, es: string, en: string, format?: (value: number) => string): MpdKnob {
  const tune = param === 'tune';
  return {
    es, en, param, steps: tune ? 25 : undefined,
    get: (state) => tune ? (state.tracks[state.track].tune + 12) / 24 : state.tracks[state.track][param],
    set: (state, norm) => ({
      ...state,
      tracks: state.tracks.map((params, t) => t !== state.track ? params
        : { ...params, [param]: tune ? Math.round(norm * 24) - 12 : norm }),
    }),
    format: (state) => (format ?? pct)(state.tracks[state.track][param]),
  };
}

function globalKnob(param: keyof MpdGlobal, es: string, en: string, min: number, max: number,
  format: (value: number) => string, steps?: number): MpdKnob {
  return {
    es, en, steps,
    get: (state) => (state.global[param] - min) / (max - min),
    set: (state, norm) => {
      const raw = min + norm * (max - min);
      return { ...state, global: { ...state.global, [param]: steps ? Math.round(raw) : raw } };
    },
    format: (state) => format(state.global[param]),
  };
}

function synthKnob(param: Exclude<keyof MpdSynthParams, 'wave' | 'octave'>, es: string, en: string): MpdKnob {
  return {
    es, en,
    get: (state) => state.synth[param],
    set: (state, norm) => ({ ...state, synth: { ...state.synth, [param]: norm } }),
    format: (state) => pct(state.synth[param]),
  };
}

const signed = (value: number, unit: string) => `${value > 0 ? '+' : ''}${value} ${unit}`;

export const MPD_KNOB_BANKS: readonly { id: MpdBank; es: string; en: string; knobs: readonly MpdKnob[] }[] = [
  { id: 'A', es: 'Sonido elegido', en: 'Selected sound', knobs: [
    {
      // Como SOUND en un Pocket Operator: cambia de sonido sin salir del Pad Bank A.
      es: 'Sonido', en: 'Sound', steps: MPD_TRACKS.length,
      get: (state) => state.track / (MPD_TRACKS.length - 1),
      set: (state, norm) => ({ ...state, track: Math.round(norm * (MPD_TRACKS.length - 1)) }),
      format: (state, locale) => (locale === 'en' ? MPD_TRACKS[state.track].en : MPD_TRACKS[state.track].es),
    },
    trackKnob('tune', 'Afinación', 'Tune', (value) => signed(value, 'st')),
    trackKnob('decay', 'Caída', 'Decay'),
    trackKnob('tone', 'Tono', 'Tone'),
    trackKnob('resonance', 'Resonancia', 'Resonance'),
    trackKnob('level', 'Volumen', 'Level'),
  ] },
  { id: 'B', es: 'Groove', en: 'Groove', knobs: [
    globalKnob('tempo', 'Tempo', 'Tempo', 60, 200, (value) => `${value} BPM`, 141),
    globalKnob('swing', 'Swing', 'Swing', 50, 62, (value) => value <= 50 ? 'Off' : `${value}%`, 13),
    globalKnob('length', 'Pasos', 'Steps', 1, MPD_MAX_STEPS, (value) => String(value), MPD_MAX_STEPS),
    globalKnob('delayMix', 'Delay', 'Delay', 0, 0.6, (value) => pct(value / 0.6)),
    globalKnob('delayTime', 'Tiempo delay', 'Delay time', 0, 3, (value) => DELAY_TIMES[value] ?? '1/8', 4),
    trackKnob('drive', 'Drive (sonido)', 'Drive (sound)'),
  ] },
  { id: 'C', es: 'Sinte', en: 'Synth', knobs: [
    {
      es: 'Onda', en: 'Wave', steps: 3,
      get: (state) => WAVES.indexOf(state.synth.wave) / 2,
      set: (state, norm) => ({ ...state, synth: { ...state.synth, wave: WAVES[Math.round(norm * 2)] } }),
      format: (state, locale) => ({
        sawtooth: locale === 'en' ? 'Saw' : 'Sierra',
        square: locale === 'en' ? 'Square' : 'Cuadrada',
        triangle: locale === 'en' ? 'Triangle' : 'Triángulo',
      })[state.synth.wave],
    },
    synthKnob('attack', 'Ataque', 'Attack'),
    synthKnob('release', 'Release', 'Release'),
    synthKnob('envAmount', 'Env. filtro', 'Filter env'),
    synthKnob('glide', 'Glide', 'Glide'),
    {
      es: 'Octava', en: 'Octave', steps: 5,
      get: (state) => (state.synth.octave + 2) / 4,
      set: (state, norm) => ({ ...state, synth: { ...state.synth, octave: Math.round(norm * 4) - 2 } }),
      format: (state) => signed(state.synth.octave, 'oct'),
    },
  ] },
];

/**
 * Gira una perilla. Con `lockStep` (un paso del Pad Bank A mantenido) y una perilla de sonido,
 * el valor se guarda solo en ese paso (Parameter Lock), como en un Pocket Operator.
 */
export function setMpdKnob(state: MpdState, bank: MpdBank, knob: number, norm: number, lockStep: number | null = null) {
  const def = MPD_KNOB_BANKS.find((item) => item.id === bank)?.knobs[knob];
  if (!def) return state;
  const value = clamp(norm, 0, 1);
  if (lockStep !== null && def.param) {
    const param = def.param;
    const locked = def.set(state, value).tracks[state.track][param];
    return updateSteps(state, (steps) => steps.map((step, index) => index !== lockStep ? step
      : { ...step, on: true, locks: { ...step.locks, [param]: locked } }));
  }
  return def.set(state, value);
}

/** Valor de la perilla teniendo en cuenta el P-Lock del paso mantenido. */
export function mpdKnobNorm(state: MpdState, bank: MpdBank, knob: number, lockStep: number | null = null) {
  const def = MPD_KNOB_BANKS.find((item) => item.id === bank)?.knobs[knob];
  if (!def) return 0;
  const lock = lockStep !== null && def.param ? state.patterns[state.pattern][state.track][lockStep]?.locks?.[def.param] : undefined;
  if (lock === undefined || !def.param) return def.get(state);
  const tracks = state.tracks.map((params, t) => t === state.track ? { ...params, [def.param as string]: lock } : params);
  return def.get({ ...state, tracks });
}

/** Siguiente patrón de la cadena al terminar el actual (null = sin cadena). */
export function nextChainPattern(state: MpdState): number | null {
  if (state.chain.length < 2) return null;
  const index = state.chain.indexOf(state.pattern);
  return state.chain[(index + 1) % state.chain.length];
}

/* ---------------- MIDI mapping ---------------- */

export type MpdMidiMap = {
  /** Note of every pad: Pad Bank A PAD 1–16, then B, then C (48 notes, all different). */
  pads: number[];
  /** CC numbers of knobs 1–6 in Ctrl Banks A, B, C. */
  knobs: [number[], number[], number[]];
};

/** Akai's factory Program 1 (Preset1-chroma10): pads 36–83 on channel 10, absolute knobs. */
export const MPD_DEFAULT_MAP: MpdMidiMap = {
  pads: Array.from({ length: MPD_PADS * 3 }, (_, index) => 36 + index),
  knobs: [[3, 9, 12, 13, 14, 15], [16, 17, 18, 19, 20, 21], [22, 23, 24, 25, 26, 27]],
};

export function detectMpd218(name: string) {
  return /mpd\s*-?\s*218/i.test(name);
}

export function mpdPadFromNote(map: MpdMidiMap, note: number): { bank: MpdBank; pad: number } | null {
  const index = map.pads.indexOf(note);
  return index < 0 ? null : { bank: MPD_BANKS[Math.floor(index / MPD_PADS)], pad: index % MPD_PADS };
}

export function mpdPadNote(map: MpdMidiMap, bank: MpdBank, pad: number) {
  return map.pads[MPD_BANKS.indexOf(bank) * MPD_PADS + pad];
}

export function mpdKnobFromCc(map: MpdMidiMap, controller: number): { bank: MpdBank; knob: number } | null {
  for (let bank = 0; bank < 3; bank += 1) {
    const knob = map.knobs[bank].indexOf(controller);
    if (knob >= 0) return { bank: MPD_BANKS[bank], knob };
  }
  return null;
}

const isMidi = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 127;

export function isValidMpdMap(value: unknown): value is MpdMidiMap {
  const map = value as MpdMidiMap;
  return Boolean(map) && Array.isArray(map.pads) && map.pads.length === MPD_PADS * 3 && map.pads.every(isMidi)
    && new Set(map.pads).size === map.pads.length
    && Array.isArray(map.knobs) && map.knobs.length === 3
    && map.knobs.every((bank) => Array.isArray(bank) && bank.length === 6 && bank.every(isMidi));
}

/** Reads a saved map, upgrading the older one that only stored the first note of each bank. */
export function migrateMpdMap(value: unknown): MpdMidiMap | null {
  if (isValidMpdMap(value)) return value;
  const old = value as { padBase?: unknown; knobs?: MpdMidiMap['knobs'] };
  if (!Array.isArray(old?.padBase) || old.padBase.length !== 3) return null;
  const upgraded = {
    pads: (old.padBase as number[]).flatMap((base) => Array.from({ length: MPD_PADS }, (_, pad) => base + pad)),
    knobs: old.knobs ?? MPD_DEFAULT_MAP.knobs,
  };
  // Overlapping banks were the bug that made two pads act as one: fall back to the factory map.
  return isValidMpdMap(upgraded) ? upgraded : null;
}

/** Pad-learning steps: PAD 1–16 of Pad Bank A, then PAD 1 of Bank B and of Bank C. */
export const MPD_PAD_LEARN_STEPS = MPD_PADS + 2;

export type MpdPadLearnResult =
  | { ok: true; map: MpdMidiMap; done: boolean }
  | { ok: false; reason: 'duplicate'; pad: number; bank: MpdBank }
  | { ok: false; reason: 'range' };

/**
 * Applies one pad hit while learning. Bank A is learned pad by pad, so any note layout works;
 * banks B and C reuse Bank A's layout shifted to the note their PAD 1 sends.
 */
export function learnMpdPad(map: MpdMidiMap, step: number, note: number): MpdPadLearnResult {
  const pads = [...map.pads];
  if (step < MPD_PADS) {
    const earlier = pads.slice(0, step).indexOf(note);
    if (earlier >= 0) return { ok: false, reason: 'duplicate', pad: earlier, bank: 'A' };
    pads[step] = note;
    return { ok: true, map: { ...map, pads }, done: false };
  }
  const bank = step - MPD_PADS + 1;
  const offset = note - pads[0];
  const shifted = pads.slice(0, MPD_PADS).map((value) => value + offset);
  if (!shifted.every(isMidi)) return { ok: false, reason: 'range' };
  for (const value of shifted) {
    const used = pads.slice(0, bank * MPD_PADS).indexOf(value);
    if (used >= 0) return { ok: false, reason: 'duplicate', pad: used % MPD_PADS, bank: MPD_BANKS[Math.floor(used / MPD_PADS)] };
  }
  shifted.forEach((value, pad) => {
    pads[bank * MPD_PADS + pad] = value;
  });
  return { ok: true, map: { ...map, pads }, done: bank === 2 };
}

/* ---------------- Persistence ---------------- */

/** Takes each field of `saved` only when it has the same type as the default (finite for numbers), so corrupt storage cannot leave NaN in the sequencer. */
function mergeKnown<T extends object>(base: T, saved: unknown): T {
  if (!saved || typeof saved !== 'object') return { ...base };
  const result = { ...base } as Record<string, unknown>;
  for (const [key, fallback] of Object.entries(base)) {
    const value = (saved as Record<string, unknown>)[key];
    if (typeof value === typeof fallback && (typeof value !== 'number' || Number.isFinite(value))) result[key] = value;
  }
  return result as T;
}

export function parseMpdState(json: string | null): MpdState | null {
  if (!json) return null;
  try {
    const saved = JSON.parse(json) as MpdState;
    const base = createMpdState();
    const validPatterns = Array.isArray(saved.patterns) && saved.patterns.length === MPD_PATTERNS
      && saved.patterns.every((pattern) => Array.isArray(pattern) && pattern.length === MPD_TRACKS.length
        && pattern.every((steps) => Array.isArray(steps) && (steps.length === MPD_PADS || steps.length === MPD_MAX_STEPS)
          && steps.every((step) => typeof step?.on === 'boolean' && Number.isFinite(step.note) && Number.isFinite(step.velocity))));
    if (!validPatterns) return null;
    const tracks = Array.isArray(saved.tracks) && saved.tracks.length === MPD_TRACKS.length ? saved.tracks : base.tracks;
    return {
      ...base,
      // Patterns saved before 64-step support had 16 steps: pad them with empty steps.
      patterns: saved.patterns.map((pattern) => pattern.map((steps) => [
        ...steps, ...Array.from({ length: MPD_MAX_STEPS - steps.length }, emptyStep)])),
      pattern: clamp(Math.round(saved.pattern) || 0, 0, MPD_PATTERNS - 1),
      page: clamp(Math.round(saved.page) || 0, 0, MPD_PAGES - 1),
      track: clamp(Math.round(saved.track) || 0, 0, MPD_TRACKS.length - 1),
      synthNote: Number.isFinite(saved.synthNote) ? saved.synthNote : base.synthNote,
      tracks: tracks.map((params, index) => mergeKnown(base.tracks[index], params)),
      synth: (() => {
        const synth = mergeKnown(base.synth, saved.synth);
        return WAVES.includes(synth.wave) ? synth : { ...synth, wave: base.synth.wave };
      })(),
      global: (() => {
        const global = mergeKnown(base.global, saved.global);
        return { ...global, tempo: clamp(global.tempo, 60, 200), length: clamp(Math.round(global.length), 1, MPD_MAX_STEPS) };
      })(),
      mutes: Array.isArray(saved.mutes) && saved.mutes.length === MPD_TRACKS.length ? saved.mutes.map(Boolean) : base.mutes,
      fullLevel: Boolean(saved.fullLevel),
      chain: Array.isArray(saved.chain) ? saved.chain.filter((p) => Number.isInteger(p) && p >= 0 && p < MPD_PATTERNS) : [],
    };
  } catch {
    return null;
  }
}
