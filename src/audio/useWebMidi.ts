import { useEffect, useRef, useState } from 'react';
import type { SynthPatch } from '../core/patch';
import {
  AKAI_BANKS, AKAI_PAD_ACTIONS, AKAI_PAD_CC, classifyAkaiInput, detectMidiProfile, mapControlChange, normalizeAkaiKnobController, parseMidiMessage,
  type AkaiBank, type AkaiInput, type AkaiKnobProgram, type MidiMessage, type MidiPatchChange, type MidiProfileId, type PadNote,
} from '../core/midiProfiles';
import type { PatchSection } from '../core/scoring';
import { synthEngine } from './synthEngine';

type Connection = 'idle' | 'connecting' | 'ready' | 'unavailable' | 'denied';

/** Live state of the physical Akai, mirrored by the on-screen viewer. */
export type AkaiHardwareState = {
  /** MIDI notes currently held on the physical keyboard. */
  keys: readonly number[];
  /** Logical pad indices (0–15: bank A then B) currently held on the physical pads. */
  pads: readonly number[];
  /** Last raw 0–127 value each physical knob K1–K8 sent, or null until it moves. */
  knobs: readonly (number | null)[];
  /** Physical joystick X, −1…1. */
  bend: number;
  /** Physical joystick Y (CC16), 0–127, or null until it moves. */
  mod: number | null;
  /** The latest control touched, on the hardware or on screen. */
  touch: (AkaiInput & { id: number; source: 'hardware' | 'screen' }) | null;
};

const EMPTY_HARDWARE: AkaiHardwareState = {
  keys: [], pads: [], knobs: Array(8).fill(null), bend: 0, mod: null, touch: null,
};
let touchId = 0;

function reduceHardware(state: AkaiHardwareState, input: AkaiInput, source: 'hardware' | 'screen'): AkaiHardwareState {
  const released = 'on' in input && !input.on;
  const next = released ? { ...state } : { ...state, touch: { ...input, id: ++touchId, source } };
  if (source === 'screen') return next;
  switch (input.kind) {
    case 'key':
      next.keys = input.on ? [...state.keys.filter((note) => note !== input.note), input.note]
        : state.keys.filter((note) => note !== input.note);
      break;
    case 'pad':
      next.pads = input.on ? [...state.pads.filter((pad) => pad !== input.index), input.index]
        : state.pads.filter((pad) => pad !== input.index);
      break;
    case 'knob':
      next.knobs = state.knobs.map((value, index) => index === input.index ? input.value : value);
      break;
    case 'bend':
      next.bend = input.value;
      break;
    case 'mod':
      next.mod = input.value;
      break;
  }
  return next;
}

let sharedAccess: MIDIAccess | null = null;
let sharedAkaiKnobProgram: AkaiKnobProgram = '1';

export function listenToMidiInputs(
  access: MIDIAccess,
  onDevices: (devices: string[]) => void,
  noteOn: (note: number, velocity: number) => void,
  noteOff: (note: number) => void,
  onMessage?: (message: MidiMessage, device: string) => boolean | void,
) {
  const inputs = new Map<MIDIInput, Set<number>>();
  /** addEventListener (not onmidimessage) so several listeners can share a port without replacing or clearing each other. */
  const listeners = new Map<MIDIInput, (event: MIDIMessageEvent) => void>();
  const counts = new Map<number, number>();

  const release = (held: Set<number>, key: number) => {
    if (!held.delete(key)) return;
    const note = key % 128;
    const remaining = (counts.get(note) ?? 1) - 1;
    if (remaining > 0) {
      counts.set(note, remaining);
    } else {
      counts.delete(note);
      noteOff(note);
    }
  };

  const detach = (input: MIDIInput, held: Set<number>) => {
    const listener = listeners.get(input);
    if (listener) input.removeEventListener('midimessage', listener as EventListener);
    listeners.delete(input);
    held.forEach((key) => release(held, key));
    inputs.delete(input);
  };

  const syncInputs = () => {
    const connected = new Set<MIDIInput>();
    access.inputs.forEach((input) => {
      if (input.state === 'connected') connected.add(input);
    });
    inputs.forEach((held, input) => {
      if (!connected.has(input)) detach(input, held);
    });

    connected.forEach((input) => {
      if (inputs.has(input)) return;
      const held = new Set<number>();
      inputs.set(input, held);
      const listener = ({ data }: MIDIMessageEvent) => {
        const message = data && parseMidiMessage(data);
        if (!message) return;
        const handled = onMessage?.(message, input.name || input.manufacturer || input.id);
        if (message.type !== 'noteOn' && message.type !== 'noteOff') return;
        const { note, channel } = message;
        const key = channel * 128 + note;
        if (message.type === 'noteOn') {
          if (handled === true) return;
          if (!held.has(key)) {
            held.add(key);
            counts.set(note, (counts.get(note) ?? 0) + 1);
          }
          noteOn(note, message.velocity);
        } else {
          release(held, key);
        }
      };
      listeners.set(input, listener);
      input.addEventListener('midimessage', listener as EventListener);
    });
    onDevices(Array.from(connected, (input) => input.name || input.manufacturer || input.id));
  };

  access.addEventListener('statechange', syncInputs);
  syncInputs();

  return () => {
    access.removeEventListener('statechange', syncInputs);
    inputs.forEach((held, input) => detach(input, held));
  };
}

export function useWebMidi(patch: SynthPatch, scope?: string, options: {
  onPatchChange?: (patch: SynthPatch) => void;
  onPadNote?: (note: PadNote, simulated: boolean) => boolean;
  onPadControl?: (pad: number) => void;
  activeSections?: readonly PatchSection[];
  padNotes?: readonly PadNote[];
} = {}) {
  const supported = typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
  const [access, setAccess] = useState(() => sharedAccess);
  const [request, setRequest] = useState<'idle' | 'connecting' | 'denied'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [devices, setDevices] = useState<string[]>([]);
  const [profileOverride, setProfile] = useState<MidiProfileId | null>(null);
  const detected = devices.map(detectMidiProfile);
  const profile: MidiProfileId = profileOverride ?? (!devices.length || detected.includes('akai-mpk-mini-mk2') ? 'akai-mpk-mini-mk2'
    : detected.includes('akai-mpd218') ? 'akai-mpd218' : 'generic');
  const [akaiKnobProgram, setAkaiKnobProgramState] = useState(sharedAkaiKnobProgram);
  const setAkaiKnobProgram = (program: AkaiKnobProgram) => {
    sharedAkaiKnobProgram = program;
    setAkaiKnobProgramState(program);
  };
  const [lastMessage, setLastMessage] = useState<MidiMessage | null>(null);
  const [hardware, setHardware] = useState<AkaiHardwareState>(EMPTY_HARDWARE);
  const track = (message: MidiMessage, source: 'hardware' | 'screen') => {
    const input = classifyAkaiInput(message, sharedAkaiKnobProgram, live.current.options.padNotes);
    if (input) setHardware((state) => reduceHardware(state, input, source));
  };
  const [bank, setBankState] = useState<AkaiBank>('a');
  const liveBank = useRef(bank);
  const setBank = (next: AkaiBank) => {
    liveBank.current = next;
    setBankState(next);
  };
  const live = useRef({ options, profileOverride });
  live.current = { options, profileOverride };
  const livePatch = useRef(patch);
  livePatch.current = patch;

  const handleMessage = (message: MidiMessage, device: string, simulated = false) => {
    setLastMessage(message);
    const { options: current, profileOverride: override } = live.current;
    const sourceProfile = simulated ? 'akai-mpk-mini-mk2' : override ?? detectMidiProfile(device);
    // The MPD218 groovebox reads that controller itself, so the Lab synth leaves its notes alone.
    if (sourceProfile === 'akai-mpd218') return true;
    const isAkai = sourceProfile === 'akai-mpk-mini-mk2';
    if (isAkai) track(message, simulated ? 'screen' : 'hardware');
    const apply = ({ param, value }: MidiPatchChange) => {
      livePatch.current = { ...livePatch.current, [param]: value };
      current.onPatchChange?.(livePatch.current);
    };

    if (message.type === 'noteOn' && isAkai) {
      return current.onPadNote?.(message, simulated);
    }
    if (message.type === 'programChange' && isAkai) {
      const selected = AKAI_BANKS[message.program];
      if (selected) setBank(selected.id);
    }
    if (message.type === 'controlChange') {
      const controller = isAkai && !simulated
        ? normalizeAkaiKnobController(sharedAkaiKnobProgram, message.controller, message.channel)
        : message.controller;
      const pad = controller - AKAI_PAD_CC;
      const action = isAkai ? AKAI_PAD_ACTIONS[pad] : undefined;
      if (action) {
        if (message.value < 64) return;
        if (current.onPadControl) {
          current.onPadControl(pad);
        } else if (action.type === 'bank') {
          const index = AKAI_BANKS.findIndex((item) => item.id === liveBank.current);
          setBank(AKAI_BANKS[(index + action.direction + AKAI_BANKS.length) % AKAI_BANKS.length].id);
        } else if (!current.activeSections || current.activeSections.includes(action.section)) {
          apply(action.change);
        }
        return;
      }
      const mapped = mapControlChange(sourceProfile, controller, message.value, current.activeSections, liveBank.current);
      if (mapped) apply(mapped);
    } else if (message.type === 'pitchBend' && (!current.activeSections || current.activeSections.includes('osc'))) {
      synthEngine.setMidiPitchBend(message.value * 2);
    }
  };
  const requestId = useRef(0);

  useEffect(() => () => {
    synthEngine.allNotesOff('midi-simulator');
    synthEngine.allNotesOff('midi-simulator-keys');
    requestId.current += 1;
  }, []);

  useEffect(() => {
    const unlisten = access ? listenToMidiInputs(
      access,
      (names) => {
        setDevices(names);
        setHardware((state) => ({ ...EMPTY_HARDWARE, knobs: state.knobs, mod: state.mod, touch: state.touch }));
        synthEngine.setMidiPitchBend(0);
      },
      (note, velocity) => synthEngine.noteOn(note, livePatch.current, 'midi', velocity / 127),
      (note) => synthEngine.noteOff(note, livePatch.current.release, 'midi'),
      handleMessage,
    ) : undefined;
    return () => {
      synthEngine.allNotesOff('midi');
      synthEngine.allNotesOff('midi-simulator');
      synthEngine.allNotesOff('midi-simulator-keys');
      synthEngine.setMidiPitchBend(0);
      unlisten?.();
    };
  }, [access, scope]);

  const connect = async () => {
    if (!supported || access || request === 'connecting') return;
    const id = ++requestId.current;
    setRequest('connecting');
    setError(null);
    try {
      synthEngine.startAudio();
      sharedAccess = sharedAccess ?? await navigator.requestMIDIAccess({ sysex: false });
      if (requestId.current === id) setAccess(sharedAccess);
    } catch (reason) {
      if (requestId.current === id) {
        setError(reason instanceof Error ? `${reason.name}: ${reason.message}` : String(reason));
        setRequest('denied');
      }
    }
  };

  const status: Connection = !supported ? 'unavailable' : access ? 'ready' : request;
  const simulate = (data: number[]) => {
    const message = parseMidiMessage(data);
    if (!message) return;
    const handled = handleMessage(message, 'Akai MPK Mini Mk2', true);
    if (message.type === 'noteOn' && !handled) synthEngine.noteOn(message.note, livePatch.current, 'midi-simulator', message.velocity / 127);
    if (message.type === 'noteOff') synthEngine.noteOff(message.note, livePatch.current.release, 'midi-simulator');
  };
  const simulateKeys = (data: number[]) => {
    const message = parseMidiMessage(data);
    if (message?.type === 'noteOn') {
      setLastMessage(message);
      track(message, 'screen');
      synthEngine.noteOn(message.note, livePatch.current, 'midi-simulator-keys', message.velocity / 127);
    } else if (message?.type === 'noteOff') {
      setLastMessage(message);
      synthEngine.noteOff(message.note, livePatch.current.release, 'midi-simulator-keys');
    }
  };
  return { status, error, devices, connect, profile, setProfile, akaiKnobProgram, setAkaiKnobProgram, bank, setBank, lastMessage, hardware, simulate, simulateKeys, patch, activeSections: options.activeSections };
}
