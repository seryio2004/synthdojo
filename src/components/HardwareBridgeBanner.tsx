import { Cable, Sparkles } from 'lucide-react';
import { useI18n } from '../core/i18n';

export function HardwareBridgeBanner() {
  const { t } = useI18n();

  return (
    <aside
      className="panel-tight"
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 14,
        borderColor: 'color-mix(in srgb, var(--acid) 45%, var(--border))',
        background: 'linear-gradient(115deg, color-mix(in srgb, var(--acid) 9%, var(--panel)), var(--panel))',
      }}
    >
      <div className="sunken" style={{ padding: 9, color: 'var(--acid)', flexShrink: 0 }}>
        <Cable size={19} />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className="legend">{t('Puente hardware ↔ web', 'Hardware ↔ web bridge')}</span>
          <span className="badge" style={{ background: 'var(--acid)', color: '#111', borderColor: '#111' }}>
            <Sparkles size={12} /> {t('Próximamente', 'Coming soon')}
          </span>
        </div>
        <p style={{ margin: 0, color: 'var(--muted)', fontSize: 13.5, lineHeight: 1.5 }}>
          {t(
            'Estamos preparando un software propio para conectar sintes hardware reales con SynthDojo: aprende síntesis con un sinte real en las manos, con una guía interactiva en vivo y feedback desde tu máquina.',
            'We are building our own software to connect real hardware synths with SynthDojo: learn synthesis with a real synth in your hands, guided interactively in real time with feedback from your machine.',
          )}
        </p>
      </div>
    </aside>
  );
}
