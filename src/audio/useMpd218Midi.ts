import { useEffect, useRef, useState } from 'react';
import { parseMidiMessage } from '../core/midiProfiles';
import {
  MPD_BANKS, MPD_DEFAULT_MAP, MPD_PAD_LEARN_STEPS, detectMpd218, learnMpdPad, migrateMpdMap, mpdKnobFromCc, mpdPadFromNote,
  type MpdBank, type MpdMidiMap,
} from '../core/mpd218';

const MAP_KEY = 'synthdojo.mpd218.map';

function loadMap(): MpdMidiMap {
  try {
    const saved = migrateMpdMap(JSON.parse(localStorage.getItem(MAP_KEY) ?? 'null'));
    if (saved) return saved;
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

export type MpdLearn = { mode: 'pads'; index: number; error?: string } | { mode: 'knobs'; index: number } | null;
export type MpdMidiEvent =
  | { kind: 'pad'; bank: MpdBank; pad: number; velocity: number; on: boolean; note: number; channel: number }
  | { kind: 'knob'; bank: MpdBank; knob: number; value: number; controller: number; channel: number }
  | { kind: 'unmapped'; text: string };

/** `sharedAccess` lets a parent that already asked for MIDI hand its access over instead of asking again. */
export function useMpd218Midi(onEvent: (event: MpdMidiEvent) => void, sharedAccess: MIDIAccess | null = null) {
  const supported = typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
  const [ownAccess, setAccess] = useState<MIDIAccess | null>(null);
  const access = sharedAccess ?? ownAccess;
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
  /** LED messages recently sent to the MPD218, by channel and note, so their echo is not taken for a pad hit. */
  const sentNotes = useRef(new Map<number, { on: boolean; at: number }>());
  /** CCs already assigned during the current knob Learn, so one knob's stream of CCs fills only its own slot. */
  const learnedCcs = useRef(new Set<number>());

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
      // Only an exact copy of what was sent (same channel, note and on/off) counts as an echo: a real release is never dropped.
      const echo = sentNotes.current.get(message.channel * 128 + message.note);
      if (echo && echo.on === on && performance.now() - echo.at < 60) return;
      if (learning?.mode === 'pads') {
        if (!on) return;
        const result = learnMpdPad(current, learning.index, message.note);
        let next: MpdLearn;
        if (result.ok) {
          padChannel.current = message.channel;
          setMap(result.map);
          next = result.done || learning.index + 1 >= MPD_PAD_LEARN_STEPS ? null : { mode: 'pads', index: learning.index + 1 };
        } else {
          next = { ...learning, error: result.reason === 'range'
            ? `range:${message.note}` : `duplicate:${message.note}:${result.bank}:${result.pad + 1}` };
        }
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
        if (learnedCcs.current.has(message.controller)) return;
        learnedCcs.current.add(message.controller);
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
    const listener = (event: MIDIMessageEvent) => {
      if (event.data) handle(event.data);
    };
    const sync = () => {
      const names: string[] = [];
      access.inputs.forEach((input) => {
        if (input.state !== 'connected') return;
        names.push(input.name || input.manufacturer || input.id);
        if (!attached.has(input)) {
          attached.add(input);
          // addEventListener, not onmidimessage, so the Lab's own MIDI listener keeps working on the same port.
          input.addEventListener('midimessage', listener);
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
      attached.forEach((input) => input.removeEventListener('midimessage', listener as EventListener));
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
      if ((data[0] & 0xe0) === 0x80) {
        const on = (data[0] & 0xf0) === 0x90 && data[2] > 0;
        sentNotes.current.set((data[0] & 0x0f) * 128 + data[1], { on, at: performance.now() });
      }
      output.current?.send(data);
    } catch {
      // A disconnected output throws; the next statechange clears it.
    }
  };

  const status = !supported ? 'unavailable' as const : access ? 'ready' as const : request;
  const device = devices.find(detectMpd218) ?? null;
  const startLearn = (mode: 'pads' | 'knobs') => {
    const next: MpdLearn = { mode, index: 0 };
    learnedCcs.current.clear();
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
