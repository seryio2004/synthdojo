import { useEffect, useRef, useState } from 'react';
import { parseMidiMessage } from '../core/midiProfiles';
import {
  MPD_BANKS, MPD_DEFAULT_MAP, detectMpd218, isValidMpdMap, mpdKnobFromCc, mpdPadFromNote,
  type MpdBank, type MpdMidiMap,
} from '../core/mpd218';

const MAP_KEY = 'synthdojo.mpd218.map';

function loadMap(): MpdMidiMap {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(MAP_KEY) ?? 'null');
    if (isValidMpdMap(saved)) return saved;
  } catch {
    // The default map also works when storage is disabled.
  }
  return MPD_DEFAULT_MAP;
}

function saveMap(map: MpdMidiMap) {
  try {
    localStorage.setItem(MAP_KEY, JSON.stringify(map));
  } catch {
    // The map stays available for this session.
  }
}

export type MpdLearn = { mode: 'pads'; index: number } | { mode: 'knobs'; index: number } | null;
export type MpdMidiEvent =
  | { kind: 'pad'; bank: MpdBank; pad: number; velocity: number; on: boolean; note: number; channel: number }
  | { kind: 'knob'; bank: MpdBank; knob: number; value: number; controller: number; channel: number }
  | { kind: 'unmapped'; text: string };

export function useMpd218Midi(onEvent: (event: MpdMidiEvent) => void) {
  const supported = typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
  const [access, setAccess] = useState<MIDIAccess | null>(null);
  const [request, setRequest] = useState<'idle' | 'connecting' | 'denied'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [devices, setDevices] = useState<string[]>([]);
  const [outputName, setOutputName] = useState<string | null>(null);
  const [map, setMapState] = useState(loadMap);
  const [learn, setLearn] = useState<MpdLearn>(null);
  const live = useRef({ onEvent, map, learn });
  live.current = { onEvent, map, learn };
  const output = useRef<MIDIOutput | null>(null);
  const padChannel = useRef(9);

  const setMap = (next: MpdMidiMap) => {
    live.current.map = next;
    saveMap(next);
    setMapState(next);
  };

  const handle = (data: Uint8Array) => {
    const message = parseMidiMessage(data);
    const command = data[0] & 0xf0;
    if (!message || message.type === 'programChange' || message.type === 'pitchBend') {
      // Pad pressure (aftertouch) and clock are ignored; anything else is shown so unknown buttons can be identified.
      if (command !== 0xa0 && command !== 0xd0 && data[0] < 0xf8) {
        live.current.onEvent({ kind: 'unmapped', text: `MIDI ${Array.from(data, (byte) => byte.toString(16).padStart(2, '0').toUpperCase()).join(' ')}` });
      }
      return;
    }
    const { map: current, learn: learning, onEvent: emit } = live.current;
    if (message.type === 'noteOn' || message.type === 'noteOff') {
      const on = message.type === 'noteOn';
      if (learning?.mode === 'pads') {
        if (!on) return;
        const padBase = [...current.padBase] as MpdMidiMap['padBase'];
        padBase[learning.index] = message.note;
        padChannel.current = message.channel;
        setMap({ ...current, padBase });
        const next: MpdLearn = learning.index < 2 ? { mode: 'pads', index: learning.index + 1 } : null;
        live.current.learn = next;
        setLearn(next);
        return;
      }
      const pad = mpdPadFromNote(current, message.note);
      if (!pad) {
        if (on) emit({ kind: 'unmapped', text: `Note ${message.note} · ${message.channel + 1}` });
        return;
      }
      padChannel.current = message.channel;
      emit({ kind: 'pad', ...pad, velocity: message.velocity, on, note: message.note, channel: message.channel });
    } else if (message.type === 'controlChange') {
      if (learning?.mode === 'knobs') {
        const bank = Math.floor(learning.index / 6);
        const knob = learning.index % 6;
        if (current.knobs[bank][knob] === message.controller) return;
        const knobs = current.knobs.map((ccs, b) => b === bank
          ? ccs.map((cc, k) => k === knob ? message.controller : cc) : ccs) as MpdMidiMap['knobs'];
        setMap({ ...current, knobs });
        const next: MpdLearn = learning.index < 17 ? { mode: 'knobs', index: learning.index + 1 } : null;
        live.current.learn = next;
        setLearn(next);
        return;
      }
      const knob = mpdKnobFromCc(current, message.controller);
      if (knob) emit({ kind: 'knob', ...knob, value: message.value, controller: message.controller, channel: message.channel });
      else emit({ kind: 'unmapped', text: `CC ${message.controller} = ${message.value} · ${message.channel + 1}` });
    }
  };

  useEffect(() => {
    if (!access) return undefined;
    const attached = new Set<MIDIInput>();
    const sync = () => {
      const names: string[] = [];
      access.inputs.forEach((input) => {
        if (input.state !== 'connected') return;
        names.push(input.name || input.manufacturer || input.id);
        if (!attached.has(input)) {
          attached.add(input);
          input.onmidimessage = (event) => {
            if (event.data) handle(event.data);
          };
        }
      });
      let chosen: MIDIOutput | null = null;
      access.outputs.forEach((candidate) => {
        if (candidate.state === 'connected' && !chosen && detectMpd218(candidate.name ?? '')) chosen = candidate;
      });
      output.current = chosen;
      setOutputName((chosen as MIDIOutput | null)?.name ?? null);
      setDevices(names);
    };
    access.addEventListener('statechange', sync);
    sync();
    return () => {
      access.removeEventListener('statechange', sync);
      attached.forEach((input) => {
        input.onmidimessage = null;
      });
    };
  }, [access]);

  const connect = async () => {
    if (!supported || access || request === 'connecting') return;
    setRequest('connecting');
    setError(null);
    try {
      setAccess(await navigator.requestMIDIAccess({ sysex: false }));
    } catch (reason) {
      setError(reason instanceof Error ? `${reason.name}: ${reason.message}` : String(reason));
      setRequest('denied');
    }
  };

  /** Sends raw MIDI to the MPD218 (used for the experimental pad LEDs). */
  const send = (data: number[]) => {
    try {
      output.current?.send(data);
    } catch {
      // A disconnected output throws; the next statechange clears it.
    }
  };

  const status = !supported ? 'unavailable' as const : access ? 'ready' as const : request;
  const device = devices.find(detectMpd218) ?? null;
  const startLearn = (mode: 'pads' | 'knobs') => {
    const next: MpdLearn = { mode, index: 0 };
    live.current.learn = next;
    setLearn(next);
  };
  const cancelLearn = () => {
    live.current.learn = null;
    setLearn(null);
  };
  const resetMap = () => setMap(MPD_DEFAULT_MAP);

  return {
    status, error, devices, device, outputName, connect, map, resetMap, learn, startLearn, cancelLearn, send,
    padChannel, banks: MPD_BANKS,
  };
}
