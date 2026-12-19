/* Maps MIDI controllers onto the Pocket Operator simulator, for every MIDI profile in the Lab.
   The MPD218 has its own pad/knob map (see mpd218.ts); this file covers the MPK Mini MK2 and generic MIDI. */
import { AKAI_KNOB_ALIAS_CC, AKAI_PAD_CC, AKAI_SEQUENCE_NOTES, type MidiMessage, type PadNote } from './midiProfiles';
import { PO_MPD_BANK_B, PO_MPD_KNOBS } from './pocketOperatorState';

export type PoButton = typeof PO_MPD_BANK_B[number];
export type PoKnobTarget = typeof PO_MPD_KNOBS[number];

export type PoMidiAction =
  | { kind: 'key'; key: number; on: boolean; note: number }
  | { kind: 'button'; button: PoButton }
  | { kind: 'pattern'; pattern: number }
  | { kind: 'knob'; target: PoKnobTarget; value: number };

/** Notes become PO keys 1–16 in blocks of 16 semitones from C3, so C3–D#4 = keys 1–16 and E4 starts again at key 1. */
export function noteToPoKey(note: number, base = 48) {
  return (((note - base) % 16) + 16) % 16;
}

/* ---------------- Akai MPK Mini MK2 ---------------- */

/** Pads 1–8 (Bank A) are the PO buttons; pads 9–16 (Bank B) are patterns 1–8. */
function mk2Pad(index: number): PoMidiAction | null {
  if (index < 0 || index > 15) return null;
  return index < 8 ? { kind: 'button', button: PO_MPD_BANK_B[index] } : { kind: 'pattern', pattern: index - 8 };
}

/** Knob index (0–7) of an MPK Mini MK2 CC: factory Prog 1 (CC 1–8), Prog 2–4 (CC 16–27 on channel 1) or the CC 70–77 aliases. */
export function mk2KnobIndex(controller: number, channel: number): number | null {
  if (controller >= 1 && controller <= 8) return controller - 1;
  if (controller >= AKAI_KNOB_ALIAS_CC && controller < AKAI_KNOB_ALIAS_CC + 8) return controller - AKAI_KNOB_ALIAS_CC;
  if (channel !== 0) return null;
  if (controller >= 20 && controller <= 27) return controller - 20;
  if (controller >= 16 && controller <= 19) return controller - 12;
  return null;
}

export function mapMk2ToPo(message: MidiMessage, padNotes: readonly PadNote[] = AKAI_SEQUENCE_NOTES): PoMidiAction | null {
  switch (message.type) {
    case 'noteOn':
    case 'noteOff': {
      const pad = padNotes.findIndex((item) => item.note === message.note && item.channel === message.channel);
      if (pad >= 0) return message.type === 'noteOn' ? mk2Pad(pad) : null;
      return { kind: 'key', key: noteToPoKey(message.note), on: message.type === 'noteOn', note: message.note };
    }
    case 'controlChange': {
      // Pads in CC mode use CC 20–35 on channel 10; knobs use channel 1.
      if (message.channel !== 0 && message.controller >= AKAI_PAD_CC && message.controller < AKAI_PAD_CC + 16) {
        return message.value >= 64 ? mk2Pad(message.controller - AKAI_PAD_CC) : null;
      }
      const knob = mk2KnobIndex(message.controller, message.channel);
      return knob !== null && knob < PO_MPD_KNOBS.length ? { kind: 'knob', target: PO_MPD_KNOBS[knob], value: message.value } : null;
    }
    case 'programChange':
      return { kind: 'pattern', pattern: message.program % 16 };
    default:
      return null;
  }
}

/* ---------------- Generic MIDI with learning ---------------- */

export type PoLearnTarget = { kind: 'button'; button: PoButton } | { kind: 'knob'; target: PoKnobTarget };
/** Learned bindings: "n<note>" or "c<cc>" → target. */
export type PoGenericMap = Record<string, PoLearnTarget>;

export const PO_LEARN_TARGETS: readonly PoLearnTarget[] = [
  ...PO_MPD_BANK_B.map((button) => ({ kind: 'button' as const, button })),
  ...PO_MPD_KNOBS.map((target) => ({ kind: 'knob' as const, target })),
];

/** Mod wheel and the usual "cutoff" CC drive knobs A and B out of the box. */
export const PO_GENERIC_DEFAULT: PoGenericMap = {
  c1: { kind: 'knob', target: 'A' },
  c74: { kind: 'knob', target: 'B' },
};

export function targetId(target: PoLearnTarget) {
  return target.kind === 'button' ? target.button : `K:${target.target}`;
}

export function bindingKey(message: MidiMessage): string | null {
  if (message.type === 'noteOn' || message.type === 'noteOff') return `n${message.note}`;
  if (message.type === 'controlChange') return `c${message.controller}`;
  return null;
}

/** Assigns the control that sent `message` to `target`, replacing any earlier binding of either. */
export function learnPoBinding(map: PoGenericMap, target: PoLearnTarget, message: MidiMessage): PoGenericMap | null {
  const key = bindingKey(message);
  if (!key || (message.type === 'noteOff')) return null;
  const next: PoGenericMap = {};
  for (const [existing, bound] of Object.entries(map)) {
    if (existing !== key && targetId(bound) !== targetId(target)) next[existing] = bound;
  }
  next[key] = target;
  return next;
}

export function mapGenericToPo(message: MidiMessage, map: PoGenericMap): PoMidiAction | null {
  const key = bindingKey(message);
  const bound = key ? map[key] : undefined;
  if (bound) {
    if (bound.kind === 'knob') {
      if (message.type === 'controlChange') return { kind: 'knob', target: bound.target, value: message.value };
      return message.type === 'noteOn' ? { kind: 'knob', target: bound.target, value: message.velocity } : null;
    }
    // Buttons fire on note-on or on a CC press (value ≥ 64).
    const pressed = message.type === 'noteOn' || (message.type === 'controlChange' && message.value >= 64);
    return pressed ? { kind: 'button', button: bound.button } : null;
  }
  if (message.type === 'noteOn' || message.type === 'noteOff') {
    return { kind: 'key', key: noteToPoKey(message.note), on: message.type === 'noteOn', note: message.note };
  }
  if (message.type === 'programChange') return { kind: 'pattern', pattern: message.program % 16 };
  return null;
}

export function isPoGenericMap(value: unknown): value is PoGenericMap {
  if (!value || typeof value !== 'object') return false;
  return Object.entries(value as Record<string, unknown>).every(([key, target]) => {
    const t = target as PoLearnTarget;
    return /^[nc]\d{1,3}$/.test(key) && Boolean(t) && (
      (t.kind === 'button' && (PO_MPD_BANK_B as readonly string[]).includes(t.button))
      || (t.kind === 'knob' && (PO_MPD_KNOBS as readonly string[]).includes(t.target)));
  });
}
