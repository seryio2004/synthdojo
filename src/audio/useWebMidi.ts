import { useEffect, useRef, useState } from 'react';
import type { SynthPatch } from '../core/patch';
import { detectMidiProfile, mapControlChange, parseMidiMessage, type MidiMessage, type MidiPatchParam, type MidiProfileId } from '../core/midiProfiles';
import type { PatchSection } from '../core/scoring';
import { synthEngine } from './synthEngine';

type Connection = 'idle' | 'connecting' | 'ready' | 'unavailable' | 'denied';

let sharedAccess: MIDIAccess | null = null;

export function listenToMidiInputs(
  access: MIDIAccess,
  onDevices: (devices: string[]) => void,
  noteOn: (note: number) => void,
  noteOff: (note: number) => void,
  onMessage?: (message: MidiMessage, device: string) => void,
) {
  const inputs = new Map<MIDIInput, Set<number>>();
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
    input.onmidimessage = null;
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
      input.onmidimessage = ({ data }) => {
        const message = data && parseMidiMessage(data);
        if (!message) return;
        onMessage?.(message, input.name || input.manufacturer || input.id);
        if (message.type !== 'noteOn' && message.type !== 'noteOff') return;
        const { note, channel } = message;
        const key = channel * 128 + note;
        if (message.type === 'noteOn') {
          if (!held.has(key)) {
            held.add(key);
            counts.set(note, (counts.get(note) ?? 0) + 1);
          }
          noteOn(note);
        } else {
          release(held, key);
        }
      };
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
  onPatchParamChange?: (param: MidiPatchParam, value: number) => void;
  onControlChange?: (controller: number, value: number) => void;
  activeSections?: readonly PatchSection[];
} = {}) {
  const supported = typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
  const [access, setAccess] = useState(() => sharedAccess);
  const [request, setRequest] = useState<'idle' | 'connecting' | 'denied'>('idle');
  const [devices, setDevices] = useState<string[]>([]);
  const [profileOverride, setProfile] = useState<MidiProfileId | null>(null);
  const profile: MidiProfileId = profileOverride ?? (devices.length ? (devices.some((name) => detectMidiProfile(name) === 'akai-mpk-mini-mk2') ? 'akai-mpk-mini-mk2' : 'generic') : 'akai-mpk-mini-mk2');
  const [lastMessage, setLastMessage] = useState<MidiMessage | null>(null);
  const liveOptions = useRef(options);
  const liveProfile = useRef(profileOverride);
  liveOptions.current = options;
  liveProfile.current = profileOverride;
  const livePatch = useRef(patch);
  const handleMessage = (message: MidiMessage, device: string) => {
    setLastMessage(message);
    if (message.type === 'controlChange') {
      liveOptions.current.onControlChange?.(message.controller, message.value);
      const mapped = mapControlChange(liveProfile.current ?? detectMidiProfile(device), message.controller, message.value, liveOptions.current.activeSections);
      if (mapped) liveOptions.current.onPatchParamChange?.(mapped.param, mapped.value);
    } else if (message.type === 'pitchBend' && (!liveOptions.current.activeSections || liveOptions.current.activeSections.includes('osc'))) {
      synthEngine.setMidiPitchBend(message.value * 2);
    }
  };
  const requestId = useRef(0);

  useEffect(() => {
    livePatch.current = patch;
  }, [patch]);

  useEffect(() => () => {
    synthEngine.allNotesOff('midi-simulator');
    requestId.current += 1;
  }, []);

  useEffect(() => {
    const unlisten = access ? listenToMidiInputs(
      access,
      (names) => {
        setDevices(names);
        synthEngine.setMidiPitchBend(0);
      },
      (note) => synthEngine.noteOn(note, livePatch.current, 'midi'),
      (note) => synthEngine.noteOff(note, livePatch.current.release, 'midi'),
      handleMessage,
    ) : undefined;
    return () => {
      synthEngine.allNotesOff('midi');
      synthEngine.allNotesOff('midi-simulator');
      synthEngine.setMidiPitchBend(0);
      unlisten?.();
    };
  }, [access, scope]);

  const connect = async () => {
    if (!supported || access || request === 'connecting') return;
    const id = ++requestId.current;
    setRequest('connecting');
    try {
      synthEngine.startAudio();
      sharedAccess = sharedAccess ?? await navigator.requestMIDIAccess({ sysex: false });
      if (requestId.current === id) setAccess(sharedAccess);
    } catch {
      if (requestId.current === id) setRequest('denied');
    }
  };

  const status: Connection = !supported ? 'unavailable' : access ? 'ready' : request;
  const simulate = (data: number[]) => {
    const message = parseMidiMessage(data);
    if (!message) return;
    handleMessage(message, 'Akai MPK Mini Mk2 (simulado)');
    if (message.type === 'noteOn') synthEngine.noteOn(message.note, livePatch.current, 'midi-simulator');
    if (message.type === 'noteOff') synthEngine.noteOff(message.note, livePatch.current.release, 'midi-simulator');
  };
  return { status, devices, connect, profile, setProfile, lastMessage, simulate };
}
