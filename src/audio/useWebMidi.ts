import { useEffect, useRef, useState } from 'react';
import type { SynthPatch } from '../core/patch';
import { synthEngine } from './synthEngine';

type Connection = 'idle' | 'connecting' | 'ready' | 'unavailable' | 'denied';

let sharedAccess: MIDIAccess | null = null;

export function listenToMidiInputs(
  access: MIDIAccess,
  onDevices: (devices: string[]) => void,
  noteOn: (note: number) => void,
  noteOff: (note: number) => void,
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
        if (!data || data.length !== 3) return;
        const [status, note, velocity] = data;
        const command = status & 0xf0;
        const key = (status & 0x0f) * 128 + note;
        if (command === 0x90 && velocity > 0) {
          if (!held.has(key)) {
            held.add(key);
            counts.set(note, (counts.get(note) ?? 0) + 1);
          }
          noteOn(note);
        } else if (command === 0x80 || command === 0x90) {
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

export function useWebMidi(patch: SynthPatch, scope?: string) {
  const supported = typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
  const [access, setAccess] = useState(() => sharedAccess);
  const [request, setRequest] = useState<'idle' | 'connecting' | 'denied'>('idle');
  const [devices, setDevices] = useState<string[]>([]);
  const livePatch = useRef(patch);
  const requestId = useRef(0);

  useEffect(() => {
    livePatch.current = patch;
  }, [patch]);

  useEffect(() => () => {
    requestId.current += 1;
  }, []);

  useEffect(() => {
    if (!access) return;
    const unlisten = listenToMidiInputs(
      access,
      setDevices,
      (note) => synthEngine.noteOn(note, livePatch.current, 'midi'),
      (note) => synthEngine.noteOff(note, livePatch.current.release, 'midi'),
    );
    return () => {
      synthEngine.allNotesOff('midi');
      unlisten();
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
  return { status, devices, connect };
}
