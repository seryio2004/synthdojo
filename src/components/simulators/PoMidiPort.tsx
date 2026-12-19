import { useEffect, useRef, useState } from 'react';
import { Usb } from 'lucide-react';
import { useMpd218Midi, type MpdMidiEvent } from '../../audio/useMpd218Midi';
import { useI18n } from '../../core/i18n';
import { AKAI_SEQUENCE_NOTES, detectMidiProfile, parseMidiMessage, type MidiMessage, type MidiProfileId, type PadNote } from '../../core/midiProfiles';
import { padSlot } from '../../core/mpd218';
import {
  PO_GENERIC_DEFAULT, PO_LEARN_TARGETS, isPoGenericMap, learnPoBinding, mapGenericToPo, mapMk2ToPo, targetId,
  type PoGenericMap, type PoLearnTarget, type PoMidiAction,
} from '../../core/poMidi';
import {
  PO_FX_NAMES, PO_MPD_BANK_B, PO_MPD_KNOBS, PO_STYLE_NAMES, poModel, selectPatternDirect, selectSoundDirect, setBpmDirect,
  setPunchFx, setVolumeDirect, turnKnobOnStep,
} from '../../core/pocketOperatorState';
import type { PocketOperatorController } from './PocketOperatorSimulator';

const PROFILE_KEY = 'synthdojo.po.midiProfile';
const GENERIC_KEY = 'synthdojo.po.genericMap';
const AKAI_PAD_NOTES_KEY = 'synthdojo.akaiPadNotes';

type ProfileChoice = 'auto' | MidiProfileId;

function readStorage<T>(key: string, fallback: T, valid: (value: unknown) => value is T): T {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    return valid(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Settings stay for this visit.
  }
}

const isChoice = (value: unknown): value is ProfileChoice =>
  value === 'auto' || value === 'akai-mpd218' || value === 'akai-mpk-mini-mk2' || value === 'generic';
const isPadNotes = (value: unknown): value is PadNote[] => Array.isArray(value) && value.length === 16
  && value.every((pad) => Number.isInteger(pad?.note) && Number.isInteger(pad?.channel));

/** Plays a mapped MIDI action on the simulator. `held` tracks keys held on the controller (for P-Locks). */
function usePoActions(ctrl: PocketOperatorController) {
  const live = useRef(ctrl);
  live.current = ctrl;
  const held = useRef<number[]>([]);
  const { t } = useI18n();

  return (action: PoMidiAction): string | null => {
    const { actions, state: s } = live.current;
    const model = poModel(s);
    switch (action.kind) {
      case 'key':
        if (!action.on) {
          held.current = held.current.filter((key) => key !== action.key);
          return null;
        }
        held.current = [...held.current.filter((key) => key !== action.key), action.key];
        actions.key(action.key);
        return `${t('Tecla', 'Key')} ${action.key + 1} · ${t('nota', 'note')} ${action.note}`;
      case 'button':
        if (action.button === 'PLAY') actions.play();
        else if (action.button === 'WRITE') actions.write();
        else if (action.button === 'LIVE REC') actions.liveRec();
        else actions.mode(action.button);
        return action.button === 'SPECIAL' ? model.special.toUpperCase()
          : action.button === 'FX' && model.fxButton === 'style' ? 'STYLE' : action.button;
      case 'pattern':
        actions.run((st) => selectPatternDirect(st, action.pattern));
        return `PATTERN ${action.pattern + 1}`;
      case 'knob': {
        const v = action.value;
        if (action.target === 'A' || action.target === 'B') {
          const which = action.target === 'A' ? 'a' : 'b';
          const value = Math.round((v / 127) * 100);
          const step = held.current[0];
          if (step !== undefined && s.write) actions.run((st) => turnKnobOnStep(st, which, value, step));
          else actions.knob(which, value);
        } else if (action.target === 'SOUND') actions.run((st) => selectSoundDirect(st, Math.round((v / 127) * 15)));
        else if (action.target === 'PATTERN') actions.run((st) => selectPatternDirect(st, Math.round((v / 127) * 15)));
        else if (action.target === 'BPM') actions.run((st) => setBpmDirect(st, 60 + (v / 127) * 140));
        else actions.run((st) => setVolumeDirect(st, 1 + Math.round((v / 127) * 15)));
        return `${action.target} = ${v}`;
      }
    }
  };
}

/* ---------------- Akai MPD218 ---------------- */

function MpdPort({ ctrl, access }: { ctrl: PocketOperatorController; access: MIDIAccess | null }) {
  const { t } = useI18n();
  const apply = usePoActions(ctrl);
  const live = useRef(ctrl);
  live.current = ctrl;
  const heldFx = useRef<number | null>(null);
  const [last, setLast] = useState<string | null>(null);
  const model = poModel(ctrl.state);

  const onEvent = (ev: MpdMidiEvent) => {
    const { actions } = live.current;
    if (ev.kind === 'unmapped') {
      setLast(`${ev.text} · ${t('sin asignar', 'unmapped')}`);
      return;
    }
    if (ev.kind === 'knob') {
      const text = apply({ kind: 'knob', target: PO_MPD_KNOBS[ev.knob], value: ev.value });
      setLast(`K${ev.knob + 1} · ${text}`);
      return;
    }
    const slot = padSlot(ev.pad);
    if (ev.bank === 'A') {
      const text = apply({ kind: 'key', key: slot, on: ev.on, note: ev.note });
      if (text) setLast(`PAD A · ${text}`);
    } else if (ev.bank === 'B') {
      if (!ev.on) return;
      const text = apply(slot < 8 ? { kind: 'button', button: PO_MPD_BANK_B[slot] } : { kind: 'pattern', pattern: slot - 8 });
      setLast(`PAD B · ${text}`);
    } else if (ev.on) {
      // Pad Bank C: Punch-in FX while the pad is held.
      heldFx.current = slot;
      actions.run((st, step) => setPunchFx(st, slot, step));
      setLast(`PAD C · ${model.fxButton === 'style' ? `STYLE ${PO_STYLE_NAMES[slot]}` : `FX ${PO_FX_NAMES[slot]}`}`);
    } else if (heldFx.current === slot) {
      heldFx.current = null;
      actions.run((st, step) => setPunchFx(st, null, step));
    }
  };

  const mpd = useMpd218Midi(onEvent, access);

  return (
    <>
      {access && <span className={`po-mpd-status ${mpd.device ? 'is-on' : ''}`}>{mpd.device ?? t('Conecta el MPD218', 'Plug in the MPD218')}</span>}
      {last && <small className="mono po-mpd-last">{last}</small>}
      <table className="po-mpd-map mono">
        <tbody>
          <tr><th>PAD A</th><td>{t('Teclas 1–16 (pasos, notas, sonidos…). Mantén un pad en WRITE y gira K1/K2 = P-Lock', 'Keys 1–16 (steps, notes, sounds…). Hold a pad in WRITE and turn K1/K2 = P-Lock')}</td></tr>
          <tr><th>PAD B</th><td>{PO_MPD_BANK_B.map((b) => (b === 'SPECIAL' ? model.special.toUpperCase() : b === 'FX' && model.fxButton === 'style' ? 'STYLE' : b)).join(' · ')} · {t('fila 3–4: patrones 1–8', 'rows 3–4: patterns 1–8')}</td></tr>
          <tr><th>PAD C</th><td>{model.fxButton === 'style' ? t('16 estilos (STYLE + tecla)', '16 styles (STYLE + key)') : t('16 Punch-in FX mientras mantienes el pad (16 = quitar)', '16 Punch-in FX while you hold the pad (16 = off)')}</td></tr>
          <tr><th>K1–K6</th><td>A · B · SOUND · PATTERN · BPM · VOLUME</td></tr>
        </tbody>
      </table>
      <small>{t(
        'Usa el mapa de pads y perillas del groovebox MPD218 del Laboratorio (Aprender pads/perillas allí si tu MPD218 no usa el programa de fábrica).',
        'Uses the pad and knob map from the Lab’s MPD218 groovebox (run Learn pads/knobs there if your MPD218 is not on the factory program).',
      )}</small>
    </>
  );
}

/* ---------------- MPK Mini MK2 and generic MIDI ---------------- */

function KeysPort({ ctrl, access, profile }: { ctrl: PocketOperatorController; access: MIDIAccess | null; profile: 'akai-mpk-mini-mk2' | 'generic' }) {
  const { t } = useI18n();
  const apply = usePoActions(ctrl);
  const [last, setLast] = useState<string | null>(null);
  const [map, setMap] = useState<PoGenericMap>(() => readStorage(GENERIC_KEY, PO_GENERIC_DEFAULT, isPoGenericMap));
  const [learning, setLearning] = useState<PoLearnTarget | null>(null);
  const live = useRef({ ctrl, map, learning, profile, apply });
  live.current = { ctrl, map, learning, profile, apply };
  const model = poModel(ctrl.state);

  useEffect(() => {
    if (!access) return undefined;
    const padNotes = readStorage(AKAI_PAD_NOTES_KEY, AKAI_SEQUENCE_NOTES as PadNote[], isPadNotes);
    const handle = (event: MIDIMessageEvent) => {
      const data = event.data;
      if (!data?.length) return;
      const current = live.current;
      // MIDI Start / Continue / Stop drive PLAY.
      if (data[0] === 0xfa || data[0] === 0xfb || data[0] === 0xfc) {
        if ((data[0] === 0xfc) === current.ctrl.state.playing) {
          current.ctrl.actions.play();
          setLast(data[0] === 0xfc ? 'MIDI Stop' : 'MIDI Start');
        }
        return;
      }
      const message: MidiMessage | null = parseMidiMessage(data);
      if (!message) return;
      if (current.profile === 'generic' && current.learning) {
        const next = learnPoBinding(current.map, current.learning, message);
        if (!next) return;
        writeStorage(GENERIC_KEY, next);
        live.current.map = next;
        live.current.learning = null;
        setMap(next);
        setLearning(null);
        return;
      }
      const action = current.profile === 'generic' ? mapGenericToPo(message, current.map) : mapMk2ToPo(message, padNotes);
      if (!action) {
        if (message.type === 'controlChange') setLast(`CC ${message.controller} = ${message.value} · ${t('sin asignar', 'unmapped')}`);
        return;
      }
      const text = current.apply(action);
      if (text) setLast(text);
    };
    const inputs = new Set<MIDIInput>();
    const sync = () => access.inputs.forEach((input) => {
      if (input.state !== 'connected' || inputs.has(input)) return;
      inputs.add(input);
      input.addEventListener('midimessage', handle);
    });
    access.addEventListener('statechange', sync);
    sync();
    return () => {
      access.removeEventListener('statechange', sync);
      inputs.forEach((input) => input.removeEventListener('midimessage', handle as EventListener));
    };
  }, [access]);

  const targetLabel = (target: PoLearnTarget) => target.kind === 'knob' ? `${t('Perilla', 'Knob')} ${target.target}`
    : target.button === 'SPECIAL' ? model.special.toUpperCase() : target.button === 'FX' && model.fxButton === 'style' ? 'STYLE' : target.button;
  const bindingOf = (target: PoLearnTarget) => {
    const key = Object.keys(map).find((item) => targetId(map[item]) === targetId(target));
    return key ? (key[0] === 'n' ? `${t('Nota', 'Note')} ${key.slice(1)}` : `CC ${key.slice(1)}`) : '—';
  };

  return (
    <>
      {last && <small className="mono po-mpd-last">{last}</small>}
      {profile === 'akai-mpk-mini-mk2' ? (
        <table className="po-mpd-map mono">
          <tbody>
            <tr><th>{t('TECLAS', 'KEYS')}</th><td>{t('Teclas 1–16 desde C3 (C3–D#4); a partir de E4 vuelven a empezar. Mantén una en WRITE y gira K1/K2 = P-Lock', 'Keys 1–16 from C3 (C3–D#4); from E4 they start again. Hold one in WRITE and turn K1/K2 = P-Lock')}</td></tr>
            <tr><th>PAD 1–8</th><td>{PO_MPD_BANK_B.map((b) => (b === 'SPECIAL' ? model.special.toUpperCase() : b === 'FX' && model.fxButton === 'style' ? 'STYLE' : b)).join(' · ')} ({t('banco A', 'bank A')})</td></tr>
            <tr><th>PAD 9–16</th><td>{t('Patrones 1–8 (banco B)', 'Patterns 1–8 (bank B)')}</td></tr>
            <tr><th>K1–K6</th><td>A · B · SOUND · PATTERN · BPM · VOLUME</td></tr>
          </tbody>
        </table>
      ) : (
        <>
          <table className="po-mpd-map mono">
            <tbody>
              <tr><th>{t('NOTAS', 'NOTES')}</th><td>{t('Teclas 1–16 desde C3, en bloques de 16 semitonos', 'Keys 1–16 from C3, in blocks of 16 semitones')}</td></tr>
              <tr><th>PROGRAM</th><td>{t('Program Change 0–15 = patrones 1–16', 'Program Change 0–15 = patterns 1–16')}</td></tr>
              <tr><th>START/STOP</th><td>{t('MIDI Start y Stop = PLAY', 'MIDI Start and Stop = PLAY')}</td></tr>
            </tbody>
          </table>
          <div className="po-learn" role="group" aria-label={t('Aprender controles', 'Learn controls')}>
            {PO_LEARN_TARGETS.map((target) => {
              const active = learning && targetId(learning) === targetId(target);
              return (
                <button key={targetId(target)} type="button" className={`chip ${active ? 'active' : ''}`} aria-pressed={Boolean(active)}
                  onClick={() => setLearning(active ? null : target)}>
                  {targetLabel(target)} · {active ? t('mueve un control…', 'move a control…') : bindingOf(target)}
                </button>
              );
            })}
          </div>
          <small>{t(
            'Pulsa un botón o perilla del PO y luego toca la tecla, pad o perilla de tu controlador que quieras usar. Las notas que asignes dejan de tocar teclas.',
            'Click a PO button or knob above, then press the key, pad or knob on your controller you want to use. Notes you assign stop playing keys.',
          )}</small>
          <button type="button" className="btn btn-sm" onClick={() => {
            writeStorage(GENERIC_KEY, PO_GENERIC_DEFAULT);
            setMap(PO_GENERIC_DEFAULT);
          }}>{t('Restablecer asignaciones', 'Reset assignments')}</button>
        </>
      )}
    </>
  );
}

/** MIDI control for the Pocket Operator simulator with any of the Lab's MIDI profiles. */
export function PoMidiPort({ ctrl }: { ctrl: PocketOperatorController }) {
  const { t } = useI18n();
  const supported = typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
  const [access, setAccess] = useState<MIDIAccess | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [devices, setDevices] = useState<string[]>([]);
  const [choice, setChoice] = useState<ProfileChoice>(() => readStorage(PROFILE_KEY, 'auto' as ProfileChoice, isChoice));

  useEffect(() => {
    if (!access) return undefined;
    const sync = () => {
      const names: string[] = [];
      access.inputs.forEach((input) => {
        if (input.state === 'connected') names.push(input.name || input.manufacturer || input.id);
      });
      setDevices(names);
    };
    access.addEventListener('statechange', sync);
    sync();
    return () => access.removeEventListener('statechange', sync);
  }, [access]);

  const detected = devices.map(detectMidiProfile);
  const profile: MidiProfileId = choice !== 'auto' ? choice
    : detected.includes('akai-mpd218') ? 'akai-mpd218' : detected.includes('akai-mpk-mini-mk2') ? 'akai-mpk-mini-mk2' : 'generic';
  const connect = async () => {
    if (!supported || access || connecting) return;
    setConnecting(true);
    setError(null);
    try {
      setAccess(await navigator.requestMIDIAccess({ sysex: false }));
    } catch (reason) {
      setError(reason instanceof Error ? `${reason.name}: ${reason.message}` : String(reason));
    } finally {
      setConnecting(false);
    }
  };
  const isLinux = typeof navigator !== 'undefined' && /Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent);

  return (
    <section className="po-mpd" aria-label={t('Control MIDI', 'MIDI control')}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <span className="legend"><Usb size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />{t('Control MIDI', 'MIDI control')}</span>
        {access ? (
          <span className={`po-mpd-status ${devices.length ? 'is-on' : ''}`}>{devices.length ? devices.join(', ') : t('MIDI listo · conecta un controlador', 'MIDI ready · plug in a controller')}</span>
        ) : (
          <button type="button" className="btn btn-sm" onClick={() => void connect()} disabled={!supported || connecting}>
            {!supported ? t('Web MIDI no disponible', 'Web MIDI unavailable') : t('Activar MIDI', 'Enable MIDI')}
          </button>
        )}
      </div>
      <label className="po-midi-profile">
        <span>{t('Perfil', 'Profile')}</span>
        <select className="btn btn-sm" value={choice} onChange={(event) => {
          const next = event.target.value as ProfileChoice;
          setChoice(next);
          writeStorage(PROFILE_KEY, next);
        }}>
          <option value="auto">{t(`Autodetectar (${profile === 'akai-mpd218' ? 'MPD218' : profile === 'akai-mpk-mini-mk2' ? 'MPK Mini' : 'genérico'})`, `Auto detect (${profile === 'akai-mpd218' ? 'MPD218' : profile === 'akai-mpk-mini-mk2' ? 'MPK Mini' : 'generic'})`)}</option>
          <option value="akai-mpd218">Akai MPD218</option>
          <option value="akai-mpk-mini-mk2">Akai MPK Mini Mk2</option>
          <option value="generic">{t('MIDI genérico', 'Generic MIDI')}</option>
        </select>
      </label>
      {error && <small role="alert">{error} {t('Permite «Dispositivos MIDI» en el candado de la barra de direcciones.', 'Allow “MIDI devices” from the address bar padlock.')}</small>}
      {access && devices.length === 0 && isLinux && <small role="note">{t(
        'El navegador no ve dispositivos MIDI. El Chromium snap de Ubuntu no puede acceder al MIDI del sistema: usa Google Chrome (.deb) o el Chromium de Flathub.',
        'The browser sees no MIDI devices. Ubuntu’s Chromium snap cannot reach system MIDI: use Google Chrome (.deb) or Flathub’s Chromium.',
      )}</small>}
      {profile === 'akai-mpd218'
        ? <MpdPort ctrl={ctrl} access={access} />
        : <KeysPort key={profile} ctrl={ctrl} access={access} profile={profile} />}
    </section>
  );
}
