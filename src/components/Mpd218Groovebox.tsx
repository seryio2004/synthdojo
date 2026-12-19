import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type WheelEvent } from 'react';
import { Circle, Lightbulb, Mic, Play, Square, Trash2, Upload } from 'lucide-react';
import { mpd218Engine } from '../audio/mpd218Engine';
import { loadSamples, saveSample } from '../audio/mpdSamples';
import { useMpd218Midi, type MpdMidiEvent } from '../audio/useMpd218Midi';
import { useI18n } from '../core/i18n';
import {
  MPD_BANKS, MPD_KNOB_BANKS, MPD_PATTERNS, MPD_STEPS, MPD_TRACKS, SYNTH_TRACK, createMpdState, mpdLeds, parseMpdState,
  patternHasNotes, pressMpdPad, setMpdKnob, synthPadNote, toggleStep, type MpdBank, type MpdState,
} from '../core/mpd218';
import './Mpd218Groovebox.css';

const STATE_KEY = 'synthdojo.mpd218.state';
const LEDS_KEY = 'synthdojo.mpd218.leds';

/* Panel geometry in units of Akai's top-panel diagram (body 740 × 625). */
const W = 740;
const H = 625;
const KNOBS = [[60, 132], [172, 132], [60, 248], [172, 248], [60, 365], [172, 365]] as const;
const KNOB_SIZE = 62;
const PAD_COLS = [246, 366, 485, 604];
const PAD_ROWS = [442, 323, 204, 85]; // PAD 1–4 bottom row … PAD 13–16 top row
const PAD_W = 98;
const PAD_H = 95;
const PRINTED = ['1/4', '1/8', '1/16', '1/32', '1/4 T', '1/8 T', '1/16 T', '1/32 T',
  'SWING OFF', 'SWING 54%', 'SWING 56%', 'SWING 58%', 'SWING 60%', 'SWING 62%', 'EXT CLOCK', 'TAP TEMPO'];
const BUTTONS = {
  ctrlBank: [18, 455], progSelect: [93, 455], padBank: [163, 455],
  fullLevel: [18, 527], nrConfig: [93, 527], noteRepeat: [163, 527],
} as const;
const BTN_W = 47;
const BTN_H = 33;
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

const noteName = (midi: number) => `${NOTE_NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
const box = (x: number, y: number, w: number, h: number): CSSProperties => ({
  left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, width: `${(w / W) * 100}%`, height: `${(h / H) * 100}%`,
});

function loadState() {
  try {
    return parseMpdState(localStorage.getItem(STATE_KEY)) ?? createMpdState();
  } catch {
    return createMpdState();
  }
}

function loadLeds() {
  try {
    return localStorage.getItem(LEDS_KEY) === '1';
  } catch {
    return false;
  }
}

type Readout = { source: 'hardware' | 'screen'; text: string; id: number } | null;

function PanelKnob({ index, label, valueText, norm, steps, touched, onChange }: {
  index: number; label: string; valueText: string; norm: number; steps?: number; touched: boolean;
  onChange: (norm: number) => void;
}) {
  const drag = useRef<{ y: number; start: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const step = steps ? 1 / (steps - 1) : 0.02;
  const commit = (next: number) => onChange(Math.min(1, Math.max(0, next)));
  const angle = -135 + norm * 270;
  const [x, y] = KNOBS[index];
  return (
    <div
      role="slider" tabIndex={0} aria-label={`${index + 1} · ${label}`} aria-valuemin={0} aria-valuemax={127}
      aria-valuenow={Math.round(norm * 127)} aria-valuetext={valueText}
      className={`mpd-knob ${dragging ? 'dragging' : ''} ${touched ? 'is-touched' : ''}`}
      style={{ ...box(x - KNOB_SIZE / 2, y - KNOB_SIZE / 2, KNOB_SIZE, KNOB_SIZE), '--mpd-angle': `${angle}deg`, '--mpd-norm': norm } as CSSProperties}
      onPointerDown={(event: PointerEvent<HTMLDivElement>) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture?.(event.pointerId);
        drag.current = { y: event.clientY, start: norm };
        setDragging(true);
      }}
      onPointerMove={(event) => {
        if (!drag.current) return;
        commit(drag.current.start + (drag.current.y - event.clientY) / (event.shiftKey ? 400 : 150));
      }}
      onPointerUp={() => { drag.current = null; setDragging(false); }}
      onPointerCancel={() => { drag.current = null; setDragging(false); }}
      onWheel={(event: WheelEvent<HTMLDivElement>) => { event.preventDefault(); commit(norm + (event.deltaY < 0 ? step : -step)); }}
      onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
        const keys: Record<string, number> = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step };
        if (event.key === 'Home') commit(0);
        else if (event.key === 'End') commit(1);
        else if (keys[event.key]) commit(norm + keys[event.key]);
        else return;
        event.preventDefault();
      }}
    >
      <span className="mpd-knob-cap" aria-hidden="true" />
      <span className="mpd-knob-num" aria-hidden="true">{index + 1}</span>
      <span className="mpd-knob-label" aria-hidden="true">{label}<b>{valueText}</b></span>
    </div>
  );
}

/** Waveform overview of a sample as an SVG path of 64 peak bars. */
function waveformPath(buffer: AudioBuffer) {
  const data = buffer.getChannelData(0);
  const bars = 64;
  const size = Math.max(1, Math.floor(data.length / bars));
  let path = '';
  for (let bar = 0; bar < bars; bar += 1) {
    let peak = 0;
    for (let i = bar * size; i < Math.min(data.length, (bar + 1) * size); i += 1) peak = Math.max(peak, Math.abs(data[i]));
    const h = Math.max(0.5, Math.min(1, peak) * 14);
    path += `M${bar * 2 + 1} ${16 - h}V${16 + h}`;
  }
  return path;
}

/** MPD218 as a Pocket Operator-style sampler and sequencer, shown in the Lab when its MIDI profile is active. */
export function Mpd218Groovebox({ midiReady }: { midiReady: boolean }) {
  const { locale, t } = useI18n();
  const [state, setStateRaw] = useState(loadState);
  const live = useRef(state);
  const setState = (next: MpdState) => {
    live.current = next;
    setStateRaw(next);
  };
  const [playing, setPlaying] = useState(false);
  const [playhead, setPlayhead] = useState<number | null>(null);
  const [padBank, setPadBank] = useState<MpdBank>('A');
  const [ctrlBank, setCtrlBank] = useState<MpdBank>('A');
  const [held, setHeld] = useState<ReadonlySet<number>>(() => new Set());
  const [readout, setReadout] = useState<Readout>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [ledsOn, setLedsOn] = useState(loadLeds);
  const [explain, setExplain] = useState<'progSelect' | 'nrConfig' | 'noteRepeat' | null>(null);
  const taps = useRef<number[]>([]);
  const readoutId = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(STATE_KEY, JSON.stringify({ ...state, recording: false }));
      } catch {
        // The groovebox still works without storage.
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [state]);

  useEffect(() => () => mpd218Engine.stop(), []);

  const report = (source: 'hardware' | 'screen', text: string, target: string | null) => {
    readoutId.current += 1;
    setReadout({ source, text, id: readoutId.current });
    setFlash(target);
  };
  useEffect(() => {
    if (!flash) return undefined;
    const timer = window.setTimeout(() => setFlash(null), 700);
    return () => window.clearTimeout(timer);
  }, [readout?.id]);

  const trackName = (track: number) => t(MPD_TRACKS[track].es, MPD_TRACKS[track].en);

  /* ---------------- Sampler ---------------- */
  const [samples, setSamples] = useState<ReadonlyMap<number, { buffer: AudioBuffer; name: string }>>(() => new Map());
  const [sampleError, setSampleError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const recorder = useRef<{ media: MediaRecorder; stream: MediaStream; timer: number } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const holding = useRef(false);

  const installSample = async (track: number, bytes: ArrayBuffer, name: string, persist: boolean) => {
    const buffer = await mpd218Engine.decodeSample(bytes);
    mpd218Engine.setSample(track, buffer);
    setSamples((previous) => new Map(previous).set(track, { buffer, name }));
    if (persist) await saveSample(track, { bytes, name });
    return buffer;
  };

  useEffect(() => {
    let cancelled = false;
    void loadSamples().then(async (stored) => {
      for (const [track, sample] of stored) {
        if (cancelled) return;
        try {
          await installSample(track, sample.bytes, sample.name, false);
        } catch {
          // A sample the browser can no longer decode falls back to the synthesized sound.
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const applySample = async (bytes: ArrayBuffer, name: string) => {
    const track = live.current.track;
    try {
      setSampleError(null);
      await installSample(track, bytes, name, true);
      mpd218Engine.trigger(live.current, track, live.current.synthNote, 110);
      report('screen', t(`Sample «${name}» en ${trackName(track)}`, `Sample “${name}” on ${trackName(track)}`), null);
    } catch {
      setSampleError(t('El navegador no pudo leer ese audio.', 'The browser could not read that audio.'));
    }
  };

  const startRecording = async () => {
    holding.current = true;
    if (recorder.current || typeof MediaRecorder === 'undefined' || !navigator.mediaDevices) {
      if (!recorder.current) setSampleError(t('Este navegador no permite grabar audio.', 'This browser cannot record audio.'));
      return;
    }
    try {
      setSampleError(null);
      mpd218Engine.resume();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      if (!holding.current) {
        // Released while the browser asked for permission: nothing to record yet.
        stream.getTracks().forEach((track) => track.stop());
        setSampleError(t('Micrófono listo: mantén pulsado el botón mientras suena lo que quieras grabar.', 'Microphone ready: hold the button while the sound you want plays.'));
        return;
      }
      const media = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      media.ondataavailable = (event) => chunks.push(event.data);
      media.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        void new Blob(chunks, { type: media.mimeType }).arrayBuffer().then((bytes) => applySample(bytes, t('Micrófono', 'Microphone')));
      };
      media.start();
      recorder.current = { media, stream, timer: window.setTimeout(stopRecording, 5000) };
      setRecording(true);
    } catch {
      setSampleError(t('No hay permiso para usar el micrófono.', 'Microphone permission was not granted.'));
    }
  };

  function stopRecording() {
    holding.current = false;
    const current = recorder.current;
    if (!current) return;
    recorder.current = null;
    window.clearTimeout(current.timer);
    if (current.media.state !== 'inactive') current.media.stop();
    setRecording(false);
  }

  useEffect(() => () => stopRecording(), []);

  const removeSample = (track: number) => {
    mpd218Engine.setSample(track, null);
    setSamples((previous) => {
      const next = new Map(previous);
      next.delete(track);
      return next;
    });
    void saveSample(track, null);
  };

  const transport = () => {
    if (mpd218Engine.playing) {
      mpd218Engine.stop();
      setPlaying(false);
    } else {
      mpd218Engine.start(() => live.current, setPlayhead);
      setPlaying(true);
    }
  };

  const padText = (bank: MpdBank, pad: number, current: MpdState) => {
    if (bank === 'A') {
      const step = current.patterns[current.pattern][current.track][pad];
      return {
        main: String(pad + 1),
        sub: step.on ? (current.track === SYNTH_TRACK ? noteName(step.note) : 'ON') : '',
        tip: t(`Paso ${pad + 1} de ${trackName(current.track)}`, `Step ${pad + 1} of ${trackName(current.track)}`),
      };
    }
    if (bank === 'B') {
      if (pad < 8) return { main: trackName(pad), sub: current.mutes[pad] ? 'MUTE' : samples.has(pad) ? 'SAMPLE' : '', tip: t(`Sonido: ${trackName(pad)}`, `Sound: ${trackName(pad)}`) };
      const note = noteName(synthPadNote(pad));
      return { main: note, sub: t('Sinte', 'Synth'), tip: t(`Sinte · nota ${note}`, `Synth · note ${note}`) };
    }
    if (pad < 8) {
      const filled = patternHasNotes(current.patterns[pad]);
      return { main: `PAT ${pad + 1}`, sub: filled ? '●' : '', tip: t(`Patrón ${pad + 1}`, `Pattern ${pad + 1}`) };
    }
    const functions: [string, string, string][] = [
      [playing ? '■ STOP' : '▶ PLAY', t('Reproducir o parar', 'Play or stop'), ''],
      ['● REC', t('Grabar en vivo con los pads del banco B', 'Record live with Bank B pads'), ''],
      ['MUTE', t(`Silenciar ${trackName(current.track)}`, `Mute ${trackName(current.track)}`), ''],
      [t('ALEATORIO', 'RANDOM'), t(`Patrón aleatorio para ${trackName(current.track)}`, `Random pattern for ${trackName(current.track)}`), ''],
      [t('BORRAR', 'CLEAR'), t(`Borrar ${trackName(current.track)}`, `Clear ${trackName(current.track)}`), t('sonido', 'sound')],
      [t('BORRAR', 'CLEAR'), t('Borrar el patrón entero', 'Clear the whole pattern'), t('patrón', 'pattern')],
      [t('DUPLICAR', 'COPY'), t('Copiar el patrón al siguiente', 'Copy the pattern to the next one'), '→'],
      ['TAP', t('Marca el tempo con 3 toques', 'Tap 3 times to set the tempo'), `${current.global.tempo}`],
    ];
    const [main, tip, sub] = functions[pad - 8];
    return { main, sub, tip };
  };

  const tap = () => {
    const now = performance.now();
    taps.current = [...taps.current.filter((time) => now - time < 2500), now].slice(-4);
    if (taps.current.length < 3) return;
    const gaps = taps.current.slice(1).map((time, i) => time - taps.current[i]);
    const tempo = Math.round(60000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length));
    setState({ ...live.current, global: { ...live.current.global, tempo: Math.min(200, Math.max(60, tempo)) } });
  };

  const hitPad = (bank: MpdBank, pad: number, velocity: number, source: 'hardware' | 'screen') => {
    const before = live.current;
    const description = padText(bank, pad, before);
    const result = pressMpdPad(before, bank, pad, velocity, { playing: mpd218Engine.playing, recordStep: mpd218Engine.recordStep() });
    setState(result.state);
    result.effects.forEach((effect) => {
      if (effect.type === 'play') mpd218Engine.trigger(result.state, effect.track, effect.note, effect.velocity);
      else if (effect.type === 'transport') transport();
      else tap();
    });
    const vel = result.state.fullLevel ? 127 : velocity;
    report(source, `PAD ${pad + 1} · ${t('Banco', 'Bank')} ${bank} · ${description.tip}${bank === 'C' ? '' : ` · vel ${vel}`}`, `pad-${pad}`);
  };

  const turnKnob = (bank: MpdBank, knob: number, norm: number, source: 'hardware' | 'screen', raw?: string) => {
    const next = setMpdKnob(live.current, bank, knob, norm);
    setState(next);
    const def = MPD_KNOB_BANKS.find((item) => item.id === bank)!.knobs[knob];
    const target = bank === 'A' ? ` (${trackName(next.track)})` : '';
    report(source, `K${knob + 1} · ${t('Banco', 'Bank')} ${bank} · ${t(def.es, def.en)}${target} → ${def.format(next, locale)}${raw ?? ''}`, `knob-${knob}`);
  };

  const midi = useMpd218Midi((event: MpdMidiEvent) => {
    if (event.kind === 'pad') {
      setPadBank(event.bank);
      setHeld((previous) => {
        const next = new Set(previous);
        if (event.on) next.add(event.pad); else next.delete(event.pad);
        return next;
      });
      if (event.on) hitPad(event.bank, event.pad, event.velocity, 'hardware');
    } else if (event.kind === 'knob') {
      setCtrlBank(event.bank);
      turnKnob(event.bank, event.knob, event.value / 127, 'hardware', ` · CC ${event.controller} = ${event.value}`);
    } else {
      report('hardware', `${event.text} · ${t('sin asignar: usa Aprender', 'unmapped: use Learn')}`, null);
    }
  });

  useEffect(() => {
    // The Lab's Enable MIDI button already granted access; reuse it for the MPD218.
    if (midiReady && midi.status === 'idle') void midi.connect();
  }, [midiReady, midi.status]);

  /* ---------------- Experimental pad LEDs ---------------- */
  const leds = mpdLeds(state, padBank, playhead, playing);
  const sent = useRef<{ bank: MpdBank | null; leds: boolean[] }>({ bank: null, leds: [] });
  const ledNote = (bank: MpdBank, pad: number) => midi.map.padBase[MPD_BANKS.indexOf(bank)] + pad;
  const sendLed = (bank: MpdBank, pad: number, on: boolean) => {
    const channel = midi.padChannel.current;
    midi.send(on ? [0x90 | channel, ledNote(bank, pad), 127] : [0x80 | channel, ledNote(bank, pad), 0]);
  };
  const ledKey = leds.map(Number).join('');
  useEffect(() => {
    if (!ledsOn || !midi.outputName) return;
    const previous = sent.current;
    leds.forEach((on, pad) => {
      if (previous.bank !== padBank || previous.leds[pad] !== on) sendLed(padBank, pad, on);
    });
    sent.current = { bank: padBank, leds };
  }, [ledsOn, ledKey, padBank, midi.outputName]);

  const setLeds = (on: boolean) => {
    if (!on) Array.from({ length: MPD_STEPS }, (_, pad) => sendLed(padBank, pad, false));
    sent.current = { bank: null, leds: [] };
    setLedsOn(on);
    try {
      localStorage.setItem(LEDS_KEY, on ? '1' : '0');
    } catch {
      // Preference stays for this session.
    }
  };
  const testLeds = () => {
    for (let pad = 0; pad <= MPD_STEPS; pad += 1) {
      window.setTimeout(() => {
        if (pad > 0) sendLed(padBank, pad - 1, false);
        if (pad < MPD_STEPS) sendLed(padBank, pad, true);
        else sent.current = { bank: null, leds: [] };
      }, pad * 90);
    }
  };

  /* ---------------- Screen pads ---------------- */
  const pressScreenPad = (event: PointerEvent<HTMLButtonElement>, pad: number) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const rect = event.currentTarget.getBoundingClientRect();
    const height = rect.height || 1;
    const velocity = Math.round(50 + 77 * (1 - Math.min(1, Math.max(0, (event.clientY - rect.top) / height))));
    setHeld((previous) => new Set(previous).add(pad));
    hitPad(padBank, pad, velocity, 'screen');
  };
  const releaseScreenPad = (pad: number) => setHeld((previous) => {
    if (!previous.has(pad)) return previous;
    const next = new Set(previous);
    next.delete(pad);
    return next;
  });

  const cycle = (bank: MpdBank) => MPD_BANKS[(MPD_BANKS.indexOf(bank) + 1) % 3];
  const knobBank = MPD_KNOB_BANKS.find((item) => item.id === ctrlBank)!;
  const learnText = midi.learn?.mode === 'pads'
    ? t(`Pon Pad Bank ${MPD_BANKS[midi.learn.index]} en el MPD218 y pulsa PAD 1.`, `Set Pad Bank ${MPD_BANKS[midi.learn.index]} on the MPD218 and hit PAD 1.`)
    : midi.learn?.mode === 'knobs'
      ? t(`Pon Ctrl Bank ${MPD_BANKS[Math.floor(midi.learn.index / 6)]} y gira la perilla ${midi.learn.index % 6 + 1}.`,
        `Set Ctrl Bank ${MPD_BANKS[Math.floor(midi.learn.index / 6)]} and turn knob ${midi.learn.index % 6 + 1}.`)
      : null;
  const explanations = {
    progSelect: ['PROG SELECT', t(
      'En el MPD218, mantén PROG SELECT y pulsa un pad para elegir el programa 1–16. La web espera el programa 1; si usas otro, pulsa Aprender pads y Aprender perillas.',
      'On the MPD218, hold PROG SELECT and hit a pad to choose program 1–16. The web expects program 1; if you use another, run Learn pads and Learn knobs.',
    )],
    nrConfig: ['NR CONFIG', t(
      'Configura Note Repeat en el propio MPD218: los pads 1–8 eligen la división (1/4 a 1/32 T), 9–14 el swing y 16 el tap tempo. No envía MIDI.',
      'Sets up Note Repeat on the MPD218 itself: pads 1–8 pick the division (1/4 to 1/32 T), 9–14 the swing and 16 tap tempo. It sends no MIDI.',
    )],
    noteRepeat: ['NOTE REPEAT', t(
      'Mantén NOTE REPEAT y un pad del banco B con ● REC activo: el MPD218 repite la nota y la web la graba en cada paso.',
      'Hold NOTE REPEAT and a Bank B pad with ● REC on: the MPD218 repeats the note and the web records it on each step.',
    )],
  } as const;

  return (
    <div className="mpd-screen" data-midi-ready={midiReady || undefined}>
      <div className="mpd-intro">
        <span className="legend">Akai MPD218 · {t('Sampler y secuenciador', 'Sampler and sequencer')}</span>
        <p>{t(
          'Funciona como un Pocket Operator: Pad Bank A escribe pasos, B elige y toca sonidos y notas, C cambia patrones y funciones. Cada sonido puede usar un sample grabado con el micrófono o cargado desde un archivo.',
          'Works like a Pocket Operator: Pad Bank A writes steps, B picks and plays sounds and notes, C switches patterns and functions. Each sound can use a sample recorded with the microphone or loaded from a file.',
        )}</p>
      </div>

      <section className="mpd-setup" aria-label={t('Conexión del MPD218', 'MPD218 connection')}>
        {midi.status !== 'ready' && <small>{t(
          'Pulsa Activar MIDI arriba y conecta el MPD218. Sin él también puedes tocar el panel con el ratón o el dedo.',
          'Click Enable MIDI above and connect the MPD218. Without it you can play the panel with a mouse or finger.',
        )}</small>}
        {midi.status === 'ready' && !midi.device && <small>{t(
          'No se ha detectado el MPD218 por nombre. Si lo usas con otro nombre, prueba igualmente o usa Aprender pads.',
          'The MPD218 was not detected by name. If it shows up under another name, try it anyway or use Learn pads.',
        )}</small>}
        {midi.status === 'ready' && (
          <div className="lab-control-row">
            {midi.learn ? (
              <>
                <strong role="status" className="mpd-learn">{learnText}</strong>
                <button type="button" className="btn btn-sm" onClick={midi.cancelLearn}>{t('Terminar', 'Done')}</button>
              </>
            ) : (
              <>
                <button type="button" className="btn btn-sm" onClick={() => midi.startLearn('pads')}>{t('Aprender pads', 'Learn pads')}</button>
                <button type="button" className="btn btn-sm" onClick={() => midi.startLearn('knobs')}>{t('Aprender perillas', 'Learn knobs')}</button>
                <button type="button" className="btn btn-sm" onClick={midi.resetMap}>{t('Mapa de fábrica', 'Factory map')}</button>
              </>
            )}
            <button type="button" className={`chip ${ledsOn ? 'active' : ''}`} aria-pressed={ledsOn}
              disabled={!midi.outputName} onClick={() => setLeds(!ledsOn)}>
              <Lightbulb size={13} /> {t('LEDs de los pads (experimental)', 'Pad LEDs (experimental)')}
            </button>
            <button type="button" className="btn btn-sm" disabled={!midi.outputName} onClick={testLeds}>{t('Probar LEDs', 'Test LEDs')}</button>
          </div>
        )}
        {midi.status === 'ready' && <small className="mono mpd-map">
          {t('Notas', 'Notes')} A {midi.map.padBase[0]}–{midi.map.padBase[0] + 15} · B {midi.map.padBase[1]}–{midi.map.padBase[1] + 15} · C {midi.map.padBase[2]}–{midi.map.padBase[2] + 15}
          {' · '}CC {midi.map.knobs.map((ccs, b) => `${MPD_BANKS[b]} ${ccs.join('/')}`).join(' · ')}
        </small>}
      </section>

      <div className="mpd-readout" role="status" aria-live="polite">
        <span className={`mpd-led-dot ${midi.device ? 'is-on' : ''}`} key={readout?.source === 'hardware' ? readout.id : 'idle'} aria-hidden="true" />
        <span className="mpd-readout-value">
          {readout ? <><small>{readout.source === 'hardware' ? 'MPD218' : t('Pantalla', 'Screen')}</small> {readout.text}</>
            : t('Toca un pad o gira una perilla para ver qué hace', 'Hit a pad or turn a knob to see what it does')}
        </span>
      </div>

      <div className="mpd-stage">
        <div className="mpd-device" data-bank={padBank}>
          <span className="mpd-brand" style={box(58, 25, 115, 40)} aria-hidden="true"><b>AKAI</b><i>PROFESSIONAL</i></span>
          <span className="mpd-model" style={box(520, 22, 190, 38)} aria-hidden="true">MPD218</span>

          <div role="group" aria-label={t(`Perillas · Ctrl Bank ${ctrlBank} (${knobBank.es})`, `Knobs · Ctrl Bank ${ctrlBank} (${knobBank.en})`)}>
            {knobBank.knobs.map((knob, index) => (
              <PanelKnob key={`${ctrlBank}-${index}`} index={index} label={t(knob.es, knob.en)} valueText={knob.format(state, locale)}
                norm={knob.get(state)} steps={knob.steps} touched={flash === `knob-${index}`}
                onChange={(norm) => turnKnob(ctrlBank, index, norm, 'screen')} />
            ))}
          </div>

          {(['ctrl', 'pad'] as const).map((group) => {
            const active = group === 'ctrl' ? ctrlBank : padBank;
            const x = group === 'ctrl' ? 31 : 172;
            return (
              <span key={group} className="mpd-bank-leds" style={box(x - 8, 424, 46, 28)} aria-hidden="true">
                {MPD_BANKS.map((bank) => (
                  <span key={bank} className={`mpd-bank-led led-${bank} ${bank === active ? 'is-on' : ''}`}><i>{bank}</i></span>
                ))}
              </span>
            );
          })}

          <div role="group" aria-label={t('Botones', 'Buttons')}>
            {([
              ['ctrlBank', 'CTRL BANK', `CTRL BANK · ${t('banco de perillas', 'knob bank')} ${ctrlBank} → ${cycle(ctrlBank)}`, () => setCtrlBank(cycle(ctrlBank)), false],
              ['padBank', 'PAD BANK', `PAD BANK · ${t('banco de pads', 'pad bank')} ${padBank} → ${cycle(padBank)}`, () => setPadBank(cycle(padBank)), false],
              ['fullLevel', 'FULL LEVEL', `FULL LEVEL · ${t('velocidad fija 127', 'fixed velocity 127')}`, () => setState({ ...live.current, fullLevel: !live.current.fullLevel }), state.fullLevel],
              ['progSelect', 'PROG SELECT', 'PROG SELECT', () => setExplain(explain === 'progSelect' ? null : 'progSelect'), explain === 'progSelect'],
              ['nrConfig', 'NR CONFIG', 'NR CONFIG', () => setExplain(explain === 'nrConfig' ? null : 'nrConfig'), explain === 'nrConfig'],
              ['noteRepeat', 'NOTE REPEAT', 'NOTE REPEAT', () => setExplain(explain === 'noteRepeat' ? null : 'noteRepeat'), explain === 'noteRepeat'],
            ] as const).map(([key, printed, label, action, on]) => {
              const [x, y] = BUTTONS[key];
              return (
                <button key={key} type="button" className={`mpd-button ${on ? 'is-on' : ''}`} style={box(x, y, BTN_W, BTN_H)}
                  aria-label={label} aria-pressed={key === 'fullLevel' ? on : undefined} onClick={action}>
                  <span className="mpd-button-label">{printed}</span>
                </button>
              );
            })}
          </div>
          {explain && (
            <div className="mpd-explain" role="note" style={box(12, 300, 236, 100)}>
              <strong>{explanations[explain][0]}</strong> {explanations[explain][1]}
            </div>
          )}

          <span className="mpd-pad-well" style={box(228, 67, 493, 498)} aria-hidden="true" />
          <div role="group" aria-label={t(`Pads · Pad Bank ${padBank}`, `Pads · Pad Bank ${padBank}`)}>
            {Array.from({ length: MPD_STEPS }, (_, pad) => {
              const { main, sub, tip } = padText(padBank, pad, state);
              const x = PAD_COLS[pad % 4];
              const y = PAD_ROWS[Math.floor(pad / 4)];
              const classes = ['mpd-pad', leds[pad] ? 'is-lit' : '', held.has(pad) ? 'is-held' : '',
                padBank === 'A' && playhead === pad ? 'is-playhead' : '', flash === `pad-${pad}` ? 'is-touched' : ''].join(' ');
              return (
                <button key={pad} type="button" className={classes} style={box(x, y, PAD_W, PAD_H)}
                  aria-label={`PAD ${pad + 1}, ${tip}`} aria-pressed={leds[pad]}
                  onPointerDown={(event) => pressScreenPad(event, pad)}
                  onPointerUp={() => releaseScreenPad(pad)} onPointerCancel={() => releaseScreenPad(pad)}
                  onLostPointerCapture={() => releaseScreenPad(pad)}
                  onKeyDown={(event) => {
                    if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) {
                      event.preventDefault();
                      hitPad(padBank, pad, 100, 'screen');
                    }
                  }}>
                  <span className="mpd-pad-main">{main}</span>
                  {sub && <span className="mpd-pad-sub">{sub}</span>}
                </button>
              );
            })}
            {Array.from({ length: MPD_STEPS }, (_, pad) => (
              <span key={pad} className="mpd-printed" style={box(PAD_COLS[pad % 4], PAD_ROWS[Math.floor(pad / 4)] + PAD_H + 2, PAD_W, 14)} aria-hidden="true">
                <span>PAD {pad + 1}</span><b>{PRINTED[pad]}</b>
              </span>
            ))}
          </div>
        </div>
      </div>

      <section className="panel-tight mpd-sampler" aria-label={t('Sampler', 'Sampler')}>
        <div className="mpd-sampler-head">
          <span className="legend">{t('Sampler', 'Sampler')} · {trackName(state.track)}</span>
          <small>{samples.get(state.track)
            ? `${samples.get(state.track)!.name} · ${samples.get(state.track)!.buffer.duration.toFixed(2)} s`
            : t('Sonido sintetizado', 'Synthesized sound')}</small>
        </div>
        {samples.get(state.track) && (
          <svg className="mpd-wave" viewBox="0 0 128 32" preserveAspectRatio="none" aria-hidden="true">
            <path d={waveformPath(samples.get(state.track)!.buffer)} />
          </svg>
        )}
        <div className="lab-control-row">
          <button type="button" className={`btn btn-sm ${recording ? 'mpd-rec-on' : ''}`} aria-pressed={recording}
            onPointerDown={(event) => {
              if (event.pointerType === 'mouse' && event.button !== 0) return;
              event.currentTarget.setPointerCapture?.(event.pointerId);
              void startRecording();
            }}
            onPointerUp={stopRecording} onLostPointerCapture={stopRecording}
            onKeyDown={(event) => {
              if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) {
                event.preventDefault();
                void startRecording();
              }
            }}
            onKeyUp={(event) => {
              if (event.key === ' ' || event.key === 'Enter') stopRecording();
            }}>
            <Mic size={14} /> {recording ? t('Grabando… suelta para terminar', 'Recording… release to finish') : t('Mantén para grabar', 'Hold to record')}
          </button>
          <button type="button" className="btn btn-sm" onClick={() => fileInput.current?.click()}>
            <Upload size={14} /> {t('Cargar archivo', 'Load file')}
          </button>
          <input ref={fileInput} type="file" accept="audio/*" hidden aria-label={t('Archivo de audio', 'Audio file')}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void file.arrayBuffer().then((bytes) => applySample(bytes, file.name));
            }} />
          {samples.get(state.track) && (
            <button type="button" className="btn btn-sm" onClick={() => removeSample(state.track)}>
              <Trash2 size={14} /> {t('Quitar sample', 'Remove sample')}
            </button>
          )}
        </div>
        {sampleError && <small role="alert">{sampleError}</small>}
        <small>{t(
          'Elige un sonido en el Pad Bank B y graba o carga su sample. Afinación y Caída (Ctrl Bank A) cambian su tono y su duración; en el sinte, el sample sigue las notas de los pads 9–16.',
          'Pick a sound in Pad Bank B and record or load its sample. Tune and Decay (Ctrl Bank A) change its pitch and length; on the synth, the sample follows the notes of pads 9–16.',
        )}</small>
      </section>

      <section className="panel-tight mpd-transport" aria-label={t('Transporte y patrones', 'Transport and patterns')}>
        <div className="lab-control-row">
          <button type="button" className="btn btn-primary" onClick={transport}>
            {playing ? <><Square size={15} /> {t('Parar', 'Stop')}</> : <><Play size={15} /> {t('Reproducir', 'Play')}</>}
          </button>
          <button type="button" className={`btn ${state.recording ? 'mpd-rec-on' : ''}`} aria-pressed={state.recording}
            onClick={() => setState({ ...live.current, recording: !live.current.recording })}>
            <Circle size={13} /> REC
          </button>
          <span className="mono">{state.global.tempo} BPM · swing {state.global.swing <= 50 ? 'off' : `${state.global.swing}%`} · {state.global.length} {t('pasos', 'steps')}</span>
        </div>
        <div className="chip-row" role="group" aria-label={t('Patrones', 'Patterns')}>
          {Array.from({ length: MPD_PATTERNS }, (_, pattern) => (
            <button key={pattern} type="button" className={`chip ${state.pattern === pattern ? 'active' : ''}`}
              aria-pressed={state.pattern === pattern} onClick={() => setState({ ...live.current, pattern })}>
              {t('Patrón', 'Pattern')} {pattern + 1}{patternHasNotes(state.patterns[pattern]) ? ' ●' : ''}
            </button>
          ))}
        </div>
        <div className="mpd-grid" role="grid" aria-label={t(`Patrón ${state.pattern + 1}`, `Pattern ${state.pattern + 1}`)}>
          {MPD_TRACKS.map((track, index) => (
            <div key={track.id} role="row" className={`mpd-row ${state.track === index ? 'is-selected' : ''} ${state.mutes[index] ? 'is-muted' : ''}`}>
              <button type="button" role="rowheader" className="mpd-row-name" aria-pressed={state.track === index}
                onClick={() => {
                  setState({ ...live.current, track: index });
                  mpd218Engine.trigger(live.current, index, live.current.synthNote, 100);
                }}>
                {t(track.es, track.en)}
              </button>
              {state.patterns[state.pattern][index].map((step, column) => (
                <button key={column} type="button" role="gridcell"
                  className={`mpd-cell ${step.on ? 'is-on' : ''} ${playhead === column ? 'is-playhead' : ''} ${column >= state.global.length ? 'is-out' : ''}`}
                  aria-label={`${t(track.es, track.en)} · ${t('paso', 'step')} ${column + 1}${step.on && index === SYNTH_TRACK ? ` · ${noteName(step.note)}` : ''}`}
                  aria-pressed={step.on}
                  onClick={() => setState(toggleStep({ ...live.current, track: index }, column))}>
                  {step.on && index === SYNTH_TRACK ? noteName(step.note).replace(/\d/, '') : ''}
                </button>
              ))}
            </div>
          ))}
        </div>
      </section>

      <details className="panel-tight mpd-guide">
        <summary>{t('Cómo tocarlo como un Pocket Operator', 'How to play it like a Pocket Operator')}</summary>
        <ol>
          <li>{t('Pad Bank B: pulsa un pad para elegir y oír un sonido. Los pads 1–8 son la batería y los 9–16 las notas del sinte (Do menor).',
            'Pad Bank B: hit a pad to pick and hear a sound. Pads 1–8 are drums and 9–16 are synth notes (C minor).')}</li>
          <li>{t('Pad Bank A: los 16 pads son los 16 pasos del sonido elegido. Se encienden los pasos activos y el cursor recorre el patrón. En el sinte, cada paso guarda la nota elegida en el banco B.',
            'Pad Bank A: the 16 pads are the 16 steps of the selected sound. Active steps light up and the cursor runs through the pattern. On the synth, each step stores the note picked in Bank B.')}</li>
          <li>{t('Pad Bank C: pads 1–8 cambian de patrón; 9 reproduce, 10 graba en vivo, 11 silencia, 12 genera un patrón aleatorio, 13–14 borran, 15 duplica y 16 marca el tempo.',
            'Pad Bank C: pads 1–8 switch patterns; 9 plays, 10 records live, 11 mutes, 12 makes a random pattern, 13–14 clear, 15 copies and 16 taps the tempo.')}</li>
          <li>{t('Ctrl Bank A ajusta el sonido elegido, B el groove (tempo, swing, pasos y delay) y C el sinte.',
            'Ctrl Bank A shapes the selected sound, B the groove (tempo, swing, steps and delay) and C the synth.')}</li>
          <li>{t('El MPD218 no avisa de qué banco tiene activo: la web lo deduce de las notas y los CC que llegan. Si tus pads o perillas no responden, usa Aprender pads y Aprender perillas.',
            'The MPD218 does not report its active bank: the web infers it from the notes and CCs it receives. If your pads or knobs do not respond, use Learn pads and Learn knobs.')}</li>
          <li>{t('LEDs (experimental): la web envía notas al MPD218 para encender sus pads. Akai no documenta esta función; pulsa Probar LEDs y comprueba si se encienden en orden.',
            'LEDs (experimental): the web sends notes to the MPD218 to light its pads. Akai does not document this; click Test LEDs and check whether they light in order.')}</li>
        </ol>
      </details>
    </div>
  );
}
