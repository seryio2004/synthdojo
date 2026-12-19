import { useId, useState, type ReactNode } from 'react';
import { AKAI_BANKS, AKAI_KNOB_ALIAS_CC, AKAI_KNOB_PROGRAMS, AKAI_PAD_ACTIONS, AKAI_PAD_CC, AKAI_SEQUENCE_NOTES, getKnobPosition, MIDI_PROFILES, type AkaiKnobProgram, type MidiProfileId, type PadNote } from '../core/midiProfiles';
import type { useWebMidi } from '../audio/useWebMidi';
import { AkaiKnobPages } from './AkaiKnobPages';
import { useI18n } from '../core/i18n';
import { filterLabel, lfoTargetLabel, waveLabel } from '../core/patch';

type Props = ReturnType<typeof useWebMidi> & {
  padNotes?: readonly PadNote[];
  padSequencer?: boolean;
  akaiViewer?: ReactNode;
  /** MPD218 sampler/sequencer shown when that MIDI profile is active. */
  mpdViewer?: ReactNode;
};

const PAD_BANKS = ['A', 'B'] as const;
const isLinux = typeof navigator !== 'undefined' && /Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent);

export function MidiControls({
  status, error, devices, connect, profile, setProfile, akaiKnobProgram, setAkaiKnobProgram, bank, setBank, lastMessage, simulate, patch, activeSections,
  padNotes = AKAI_SEQUENCE_NOTES, padSequencer, akaiViewer, mpdViewer,
}: Props) {
  const { locale, t } = useI18n();
  const id = useId();
  const [padMode, setPadMode] = useState<'notes' | 'cc'>('notes');
  const messageLabel = !lastMessage ? t('Sin mensajes todavía', 'No messages yet')
    : lastMessage.type === 'controlChange' ? `CC ${lastMessage.controller} · ${lastMessage.value} · ${t('Canal', 'Channel')} ${lastMessage.channel + 1}`
    : lastMessage.type === 'programChange' ? `Program Change · ${lastMessage.program}`
    : lastMessage.type === 'pitchBend' ? `Pitch Bend · ${(lastMessage.value * 2).toFixed(2)}`
    : `${lastMessage.type === 'noteOn' ? 'Note On' : 'Note Off'} · ${lastMessage.note} · ${lastMessage.velocity}`;
  const messages = {
    idle: '',
    connecting: t('Solicitando acceso MIDI…', 'Requesting MIDI access…'),
    ready: devices.length > 0
      ? `MIDI · ${devices.join(', ')}`
      : t('MIDI activo. Conecta un controlador USB.', 'MIDI is active. Connect a USB controller.'),
    unavailable: t('Web MIDI no está disponible en este navegador.', 'Web MIDI is unavailable in this browser.'),
    denied: t('No se pudo acceder a MIDI.', 'MIDI access could not be obtained.'),
  };
  const selectedBank = AKAI_BANKS.find((item) => item.id === bank) ?? AKAI_BANKS[0];

  const padLabel = (index: number) => {
    if (padSequencer) return `${t('Paso', 'Step')} ${index + 1}`;
    if (padMode === 'notes') return `${t('Nota MIDI', 'MIDI note')} ${padNotes[index].note}`;
    const action = AKAI_PAD_ACTIONS[index];
    if (action.type === 'bank') return action.direction < 0
      ? t('Página de perillas anterior', 'Previous knob page') : t('Página de perillas siguiente', 'Next knob page');
    const { change } = action;
    const value = change.param === 'filterType' ? filterLabel(change.value, locale)
      : change.param === 'lfoTarget' ? lfoTargetLabel(change.value, locale) : waveLabel(change.value, locale);
    return `${action.label} · ${value}`;
  };

  return (
    <div className="lab-controls">
      <div className="lab-control-row">
        <label htmlFor={`${id}-profile`}>{t('Perfil MIDI', 'MIDI profile')}</label>
        <select id={`${id}-profile`} className="btn btn-sm" value={profile}
          onChange={(event) => setProfile(event.target.value as MidiProfileId)}>
          {MIDI_PROFILES.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <button type="button" className="btn btn-sm" onClick={() => setProfile(null)}>{t('Autodetectar', 'Auto detect')}</button>
        {(status === 'idle' || status === 'denied') && (
          <button type="button" className="btn btn-sm" onClick={connect}>
            {status === 'denied' ? t('Reintentar MIDI', 'Retry MIDI') : t('Activar MIDI', 'Enable MIDI')}
          </button>
        )}
        {messages[status] && <small role="status">{messages[status]}</small>}
      </div>
      {status === 'denied' && <small role="alert">
        {error && <code>{error}</code>} {t(
          'Pulsa el candado de la barra de direcciones, permite «Dispositivos MIDI» para este sitio y pulsa Reintentar MIDI.',
          'Click the padlock in the address bar, allow “MIDI devices” for this site, and click Retry MIDI.',
        )}
      </small>}
      {status === 'ready' && devices.length === 0 && isLinux && <small role="note">
        {t(
          'El navegador no ve ningún dispositivo MIDI. El Chromium snap de Ubuntu no puede acceder al MIDI del sistema: abre SynthDojo en Google Chrome (.deb) o en el Chromium de Flathub. Si el problema persiste, comprueba que el Akai aparece en',
          'The browser sees no MIDI devices. Ubuntu’s Chromium snap cannot reach system MIDI: open SynthDojo in Google Chrome (.deb) or Flathub’s Chromium. If it persists, check that the Akai is listed by',
        )} <code>aconnect -i</code>.
      </small>}
      <small>{t('Último MIDI', 'Last MIDI')}: {messageLabel}</small>
      {profile === 'akai-mpk-mini-mk2' && <>
        <AkaiKnobPages page={bank} onChange={setBank} activeSections={activeSections} />
        {akaiViewer ?? <div className="midi-knob-grid">
          {selectedBank.knobs.map((knob, index) => {
            const key = `${bank}-${index}`;
            const controlId = `${id}-${key}`;
            const slider = getKnobPosition(knob, patch);
            const disabled = activeSections && !activeSections.includes(knob.section);
            return (
              <div key={key} className="sunken midi-knob">
                <label htmlFor={controlId}>K{index + 1} · {knob.label}</label>
                <small>{disabled ? t('Módulo inactivo', 'Inactive module') : `CC ${AKAI_KNOB_PROGRAMS[akaiKnobProgram][index]} / ${AKAI_KNOB_ALIAS_CC + index}`}</small>
                <input id={controlId} type="range" min={0} max={slider.max} value={slider.value} disabled={disabled}
                  onChange={(event) => simulate([0xb0, AKAI_KNOB_ALIAS_CC + index, Math.round(Number(event.target.value) * 127 / slider.max)])} />
              </div>
            );
          })}
        </div>}
        <details>
          <summary>{t('¿Las perillas físicas no responden?', 'Physical knobs not responding?')}</summary>
          <div className="lab-control-row">
            <label htmlFor={`${id}-akai-program`}>{t('Programa activo en el Akai', 'Program active on the Akai')}</label>
            <select id={`${id}-akai-program`} className="btn btn-sm" value={akaiKnobProgram}
              onChange={(event) => setAkaiKnobProgram(event.target.value as AkaiKnobProgram)}>
              {Object.keys(AKAI_KNOB_PROGRAMS).map((program) => <option key={program} value={program}>Prog {program}</option>)}
            </select>
          </div>
          <small>{t(
            'Cada programa del Akai envía las perillas por CCs distintos. Elige aquí el mismo Prog 1–4 que tienes cargado (el de fábrica es Prog 1). La web también acepta CC 1–8 y CC 70–77 en cualquier programa.',
            'Each Akai program sends the knobs on different CCs. Pick the same Prog 1–4 you have loaded (factory default is Prog 1). The web also accepts CC 1–8 and CC 70–77 in any program.',
          )}</small>
        </details>
        <details>
          <summary>{t('Tutorial del Akai MPK Mini II', 'Akai MPK Mini II tutorial')}</summary>
          <ol className="midi-tutorial">
            {akaiViewer && <li>{t(
              'Toca las teclas o los pads del visor sin conectar un controlador. Los nombres de K1–K8 siguen la página de perillas elegida y los de los pads muestran sus notas, acciones o pasos del secuenciador.',
              'Play the viewer’s keys or pads without connecting a controller. K1–K8 follow the chosen knob page, and the pads show their notes, actions, or sequencer steps.',
            )}</li>}
            {akaiViewer && <li>{t(
              'Con el Akai conectado, el visor copia lo que haces en él: ilumina teclas y pads, sigue la octava y el banco A/B, mueve el joystick y muestra arriba el valor exacto de cada perilla. Un trazo rojo en una perilla indica que su posición física no coincide con el patch: gírala hasta ese punto para recoger el valor. Doble clic en una perilla la devuelve al valor Init.',
              'With the Akai connected, the viewer mirrors what you do on it: it lights keys and pads, follows the octave and A/B bank, moves the joystick, and shows the exact value of each knob at the top. A red mark on a knob means its physical position does not match the patch: turn it to that point to pick up the value. Double-click a knob to return it to its Init value.',
            )}</li>}
            <li>{t(
              'Conecta el Akai por USB, pulsa Activar MIDI y prueba una tecla. Usa el joystick horizontal para variar la afinación hasta dos semitonos.',
              'Connect the Akai via USB, click Enable MIDI, and play a key. Move the joystick horizontally to bend pitch by up to two semitones.',
            )}</li>
            <li>{t(
              'Elige una página de perillas (1, 2 o 3) y gira K1–K8: la fila de arriba y la de abajo controlan cada una un módulo del sinte. Desde el Akai cambias de página pulsando PROG CHANGE y luego PAD 1, 2 o 3 (Program Change 0–2). Si el joystick vertical comparte CC con una perilla, asígnale CC16 para controlar LFO Depth en Prog 1, 3 o 4.',
              'Pick a knob page (1, 2 or 3) and turn K1–K8: the top row and the bottom row each control one synth module. On the Akai, switch pages by pressing PROG CHANGE, then PAD 1, 2 or 3 (Program Change 0–2). If the vertical joystick shares a CC with a knob, assign it CC16 for LFO Depth in Prog 1, 3 or 4.',
            )}</li>
            <li>{t(
              'Con CC y Prog Change apagados los pads tocan notas. Usa Bank A/B para acceder a los otros ocho pads. En el visor funcionan todos los botones: ARP ON/OFF (mantenlo pulsado y toca una tecla para elegir división, modo, LATCH, octavas y swing), TAP TEMPO, OCTAVE, FULL LEVEL, NOTE REPEAT, PROG CHANGE (PAD 1–3 cambian la página de perillas) y PROG SELECT.',
              'With CC and Prog Change off, the pads play notes. Use Bank A/B to access the other eight pads. Every button works in the viewer: ARP ON/OFF (hold it and press a key to pick division, mode, LATCH, octaves and swing), TAP TEMPO, OCTAVE, FULL LEVEL, NOTE REPEAT, PROG CHANGE (PAD 1–3 switch the knob page) and PROG SELECT.',
            )}</li>
            {padSequencer !== undefined && <li>{t(
              'Para editar el patrón, activa Pads → secuenciador en el Laboratorio. Pulsa los pads A y B para activar o silenciar pasos. Usa Aprender pads MIDI si tu programa usa otras notas.',
              'To edit the pattern, enable Pads → sequencer in the Lab. Press pads in banks A and B to enable or mute steps. Use Learn MIDI pads if your program uses different notes.',
            )}</li>}
            <li>{t(
              'Para usar los pads como mandos, asigna CC 20–27 al banco A y CC 28–35 al B, en modo momentáneo. En Prog 2–4, usa el canal MIDI 10 para los pads. Activa CC en el Akai y consulta las acciones en el simulador. Los pads 1 y 2 pasan a la página de perillas anterior y siguiente.',
              'To use the pads as controls, assign CC 20–27 to bank A and CC 28–35 to B, in momentary mode. In Prog 2–4, use MIDI channel 10 for the pads. Enable CC on the Akai and see the actions in the simulator. Pads 1 and 2 go to the previous and next knob page.',
            )}</li>
          </ol>
          <a href="https://cdn.inmusicbrands.com/akai/mpk-mini-mk2/MPK_mini_MKII_Editor_-_User_Guide_-_v1.0.pdf" target="_blank" rel="noreferrer">
            {t('Manual del editor de Akai', 'Akai editor manual')}
          </a>
        </details>
        {!akaiViewer && <details>
          <summary>{t('Simular los pads A/B', 'Simulate A/B pads')}</summary>
          <div className="lab-control-row midi-pad-mode">
            <label htmlFor={`${id}-pad-mode`}>{t('Modo de pads', 'Pad mode')}</label>
            <select id={`${id}-pad-mode`} className="btn btn-sm" value={padMode}
              onChange={(event) => setPadMode(event.target.value === 'cc' ? 'cc' : 'notes')}>
              <option value="notes">{t('Notas', 'Notes')}</option>
              <option value="cc">CC</option>
            </select>
          </div>
          {PAD_BANKS.map((padBank, bankIndex) => (
            <fieldset key={padBank} className="midi-pad-bank">
              <legend>{t('Banco de pads', 'Pad bank')} {padBank}</legend>
              <div className="midi-knob-grid">
                {padNotes.slice(bankIndex * 8, bankIndex * 8 + 8).map(({ note, channel }, index) => {
                  const pad = bankIndex * 8 + index;
                  const send = (pressed: boolean) => simulate(padMode === 'cc'
                    ? [0xb0 | channel, AKAI_PAD_CC + pad, pressed ? 127 : 0]
                    : [(pressed ? 0x90 : 0x80) | channel, note, pressed ? 100 : 0]);
                  return (
                    <button key={pad} type="button" className="btn btn-sm midi-pad"
                      onPointerDown={(event) => {
                        if (event.button !== 0) return;
                        event.currentTarget.setPointerCapture(event.pointerId);
                        send(true);
                      }}
                      onLostPointerCapture={() => send(false)}
                      onKeyDown={(event) => {
                        if (event.key !== ' ' && event.key !== 'Enter') return;
                        event.preventDefault();
                        if (!event.repeat) send(true);
                      }}
                      onKeyUp={(event) => {
                        if (event.key !== ' ' && event.key !== 'Enter') return;
                        event.preventDefault();
                        send(false);
                      }}
                      onBlur={() => send(false)}>
                      <strong>Pad {index + 1}</strong>
                      <small>{padLabel(pad)}</small>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </details>}
      </>}
      {profile === 'akai-mpd218' && mpdViewer}
    </div>
  );
}
