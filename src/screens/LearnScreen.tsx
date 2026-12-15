import { CheckCircle2, Play, Sliders } from 'lucide-react';
import { synthEngine } from '../audio/synthEngine';
import { LEARN_MODULES } from '../core/exercises';
import { useI18n } from '../core/i18n';
import type { SynthPatch } from '../core/patch';
import type { DojoState } from '../core/progressStore';

const PREVIEW_PHRASE = [
  { midi: 55, startSec: 0, durationSec: 0.4 },
  { midi: 60, startSec: 0.45, durationSec: 0.5 },
  { midi: 64, startSec: 1.0, durationSec: 0.7 },
];

const TONE_COLOR = {
  osc: { ink: '#111111', bg: '#D8FF3E' },
  filter: { ink: '#F4F1EA', bg: '#111111' },
  envelope: { ink: '#111111', bg: '#D8FF3E' },
  modulation: { ink: '#F4F1EA', bg: '#111111' },
};

export function LearnScreen({
  state,
  onTryInLab,
  onToggleDone,
}: {
  state: DojoState;
  onTryInLab: (patch: SynthPatch) => void;
  onToggleDone: (lessonId: string) => void;
}) {
  const { locale, t } = useI18n();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <header className="page-header" style={{ marginBottom: 4 }}>
        <div>
          <span className="legend">
            {t('Ruta de aprendizaje · Síntesis sustractiva', 'Learning path · Subtractive synthesis')}
          </span>
          <h1 className="title" style={{ marginTop: 4 }}>
            {t('Aprender síntesis', 'Learn synthesis')}
          </h1>
          <p className="subtitle">
            {t(
              'Entiende qué hace cada bloque de un sintetizador en menos de dos minutos y cárgatelo directamente en el Laboratorio para escucharlo y tocarlo.',
              'Understand what each synth block does in under two minutes and load it straight into the Lab to hear and play it.',
            )}
          </p>
        </div>
      </header>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {LEARN_MODULES.map((mod) => {
          const done = state.completedLessons.includes(mod.id);
          const tone = TONE_COLOR[mod.tone];
          return (
            <article key={mod.id} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <span className="badge" style={{ background: tone.bg, color: tone.ink, borderColor: '#111111' }}>
                  {locale === 'en' ? mod.tagEn : mod.tag}
                </span>
                <button
                  type="button"
                  className={`btn btn-sm ${done ? 'btn-soft' : ''}`}
                  onClick={() => onToggleDone(mod.id)}
                >
                  <CheckCircle2 size={14} />{' '}
                  {done ? t('Completada', 'Completed') : t('Marcar como vista', 'Mark as done')}
                </button>
              </div>

              <div>
                <h2 className="h2">{locale === 'en' ? mod.titleEn : mod.title}</h2>
                <p style={{ margin: '6px 0 0', color: 'var(--muted)', fontSize: 14.5 }}>
                  {locale === 'en' ? mod.summaryEn : mod.summary}
                </p>
              </div>

              <div className="grid-2" style={{ gap: 12 }}>
                {mod.concepts.map((c) => (
                  <div key={c.heading} className="sunken" style={{ padding: 14 }}>
                    <h3 className="h3" style={{ fontSize: 14.5, marginBottom: 5 }}>
                      {locale === 'en' ? c.headingEn : c.heading}
                    </h3>
                    <p style={{ margin: 0, fontSize: 14, color: 'var(--muted)' }}>
                      {locale === 'en' ? c.bodyEn : c.body}
                    </p>
                  </div>
                ))}
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 12,
                  paddingTop: 10,
                  borderTop: '2px solid var(--line)',
                }}
              >
                <span style={{ fontSize: 13.5, color: 'var(--muted)' }}>
                  {locale === 'en' ? mod.tryNoteEn : mod.tryNote}
                </span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => synthEngine.playPhrase(PREVIEW_PHRASE, mod.tryPatch)}
                  >
                    <Play size={14} /> {t('Escuchar ejemplo', 'Play example')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => onTryInLab(mod.tryPatch)}
                  >
                    <Sliders size={14} /> {t('Abrir en Laboratorio', 'Open in Lab')}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
