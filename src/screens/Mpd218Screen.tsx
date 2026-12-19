import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type WheelEvent } from 'react';
import { Circle, Lightbulb, Play, Square } from 'lucide-react';
import { mpd218Engine } from '../audio/mpd218Engine';
import { useMpd218Midi, type MpdMidiEvent } from '../audio/useMpd218Midi';
import { useI18n } from '../core/i18n';
import {
  MPD_BANKS, MPD_KNOB_BANKS, MPD_PATTERNS, MPD_STEPS, MPD_TRACKS, SYNTH_TRACK, createMpdState, mpdLeds, parseMpdState,
  patternHasNotes, pressMpdPad, setMpdKnob, synthPadNote, toggleStep, type MpdBank, type MpdState,
} from '../core/mpd218';
import './Mpd218Screen.css';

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

export function Mpd218Screen() {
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
      if (pad < 8) return { main: trackName(pad), sub: current.mutes[pad] ? 'MUTE' : '', tip: t(`Sonido: ${trackName(pad)}`, `Sound: ${trackName(pad)}`) };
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
  const isLinux = typeof navigator !== 'undefined' && /Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent);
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
    <div className="mpd-screen">
      <header className="page-header">
        <div>
          <span className="legend">Akai MPD218 · Web MIDI</span>
          <h1 className="title" style={{ marginTop: 4 }}>{t('Groovebox de pads', 'Pad groovebox')}</h1>
          <p className="subtitle">{t(
            'Convierte el MPD218 en una caja de ritmos con sinte, como un Pocket Operator: Pad Bank A escribe pasos, B elige sonidos y notas, C cambia patrones y funciones.',
            'Turn the MPD218 into a drum machine with a synth, like a Pocket Operator: Pad Bank A writes steps, B picks sounds and notes, C switches patterns and functions.',
          )}</p>
        </div>
      </header>

      <section className="panel-tight mpd-setup" aria-label={t('Conexión MIDI', 'MIDI connection')}>
        <div className="lab-control-row">
          {(midi.status === 'idle' || midi.status === 'denied') && (
            <button type="button" className="btn btn-sm btn-primary" onClick={midi.connect}>
              {midi.status === 'denied' ? t('Reintentar MIDI', 'Retry MIDI') : t('Activar MIDI', 'Enable MIDI')}
            </button>
          )}
          <small role="status">
            {midi.status === 'unavailable' ? t('Web MIDI no está disponible en este navegador.', 'Web MIDI is unavailable in this browser.')
              : midi.status === 'connecting' ? t('Solicitando acceso MIDI…', 'Requesting MIDI access…')
              : midi.status === 'ready' ? (midi.device ? `MIDI · ${midi.device}` : midi.devices.length
                ? `MIDI · ${midi.devices.join(', ')} · ${t('no se ha detectado el MPD218', 'MPD218 not detected')}`
                : t('MIDI activo. Conecta el MPD218 por USB.', 'MIDI is active. Connect the MPD218 via USB.'))
              : midi.status === 'denied' ? `${midi.error ?? ''} ${t('Permite «Dispositivos MIDI» en el candado de la barra de direcciones.', 'Allow “MIDI devices” from the address bar padlock.')}`
              : t('Sin MPD218 también puedes tocar el panel con el ratón o el dedo.', 'Without an MPD218 you can play the panel with a mouse or finger.')}
          </small>
        </div>
        {midi.status === 'ready' && midi.devices.length === 0 && isLinux && <small role="note">{t(
          'El navegador no ve dispositivos MIDI. El Chromium snap de Ubuntu no puede acceder al MIDI del sistema: usa Google Chrome (.deb) o el Chromium de Flathub.',
          'The browser sees no MIDI devices. Ubuntu’s Chromium snap cannot reach system MIDI: use Google Chrome (.deb) or Flathub’s Chromium.',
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
