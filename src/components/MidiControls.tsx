import { useId, useState } from 'react';
import { AKAI_KNOBS, MIDI_PROFILES, type MidiProfileId } from '../core/midiProfiles';
import type { useWebMidi } from '../audio/useWebMidi';
import { useI18n } from '../core/i18n';

export function MidiControls({ status, devices, connect, profile, setProfile, lastMessage, simulate }: ReturnType<typeof useWebMidi>) {
  const { t } = useI18n();
  const id = useId();
  const [ccValue, setCcValue] = useState(64);
  const messageLabel = !lastMessage ? t('Sin mensajes todavía', 'No messages yet')
    : lastMessage.type === 'controlChange' ? `CC ${lastMessage.controller} · ${lastMessage.value}`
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

  return (
    <div style={{ marginBottom: 12, display: 'grid', gap: 10 }}>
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
      <small role="status" aria-live="polite">{t('Último MIDI', 'Last MIDI')}: {messageLabel}</small>
      {profile === 'akai-mpk-mini-mk2' && <details>
        <summary>Akai MPK Mini Mk2 · {t('Guía K1–K8', 'K1–K8 guide')}</summary>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))', gap: 8, marginTop: 10 }}>
          {AKAI_KNOBS.map((knob, index) => <div key={knob.param} className="sunken" style={{ padding: 8 }}>
            <strong>K{index + 1} · {knob.label}</strong><br />
            <small>CC {index + 1} / {index + 70} · {knob.min}–{knob.max} {knob.unit}</small>
          </div>)}
        </div>
        <p style={{ fontSize: 13 }}>{t('Programa 1: CC 1–8. Preset DAW: CC 70–77. Pitch Bend: ±2 semitonos. Mod (CC1) comparte Cutoff con K1; en Genérico controla LFO Depth. En los retos solo cambian los módulos activos.', 'Program 1: CC 1–8. DAW preset: CC 70–77. Pitch Bend: ±2 semitones. Mod (CC1) shares Cutoff with K1; Generic maps it to LFO Depth. Challenges only change active modules.')}</p>
      </details>}
      <details>
        <summary>{t('Simular Akai Mk2', 'Simulate Akai Mk2')}</summary>
        <p style={{ fontSize: 13 }}>{t('Sin USB ni permisos MIDI. Selecciona Akai para probar los mandos. Pulsa los pads y mueve K1 mientras suenan.', 'No USB or MIDI permissions needed. Select Akai to test the knobs. Hold a pad and move K1 while it plays.')}</p>
        <div className="lab-control-row">
          {[60, 67].map((note, index) => <button key={note} type="button" className="btn btn-sm"
            onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); simulate([0x99, note, 100]); }}
            onPointerUp={() => simulate([0x89, note, 0])}
            onPointerCancel={() => simulate([0x89, note, 0])}
            onLostPointerCapture={() => simulate([0x89, note, 0])}
            onKeyDown={(event) => { if (!event.repeat && (event.key === ' ' || event.key === 'Enter')) { event.preventDefault(); simulate([0x99, note, 100]); } }}
            onKeyUp={(event) => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); simulate([0x89, note, 0]); } }}
            onBlur={() => simulate([0x89, note, 0])}>
            Pad {index + 1} · {note === 60 ? 'C4' : 'G4'}
          </button>)}
          <label htmlFor={`${id}-cc`}>K1 · Cutoff · CC1 ({ccValue})</label>
          <input id={`${id}-cc`} type="range" min={0} max={127} value={ccValue}
            onChange={(event) => { const value = Number(event.target.value); setCcValue(value); simulate([0xb0, 1, value]); }} />
        </div>
      </details>
    </div>
  );
}
