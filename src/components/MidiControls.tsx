import type { useWebMidi } from '../audio/useWebMidi';
import { useI18n } from '../core/i18n';

export function MidiControls({ status, devices, connect }: ReturnType<typeof useWebMidi>) {
  const { t } = useI18n();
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
    <div className="lab-control-row" style={{ marginBottom: 8 }}>
      {(status === 'idle' || status === 'denied') && (
        <button type="button" className="btn btn-sm" onClick={connect}>
          {status === 'denied' ? t('Reintentar MIDI', 'Retry MIDI') : t('Activar MIDI', 'Enable MIDI')}
        </button>
      )}
      {messages[status] && <small role="status">{messages[status]}</small>}
    </div>
  );
}
