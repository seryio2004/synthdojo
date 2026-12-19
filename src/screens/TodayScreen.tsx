import { Cpu, Flame, Headphones, Play, Sliders, Sparkles, Target } from 'lucide-react';
import { difficultyLabel, LEARN_MODULES, REPLICA_EXERCISES } from '../core/exercises';
import { useI18n } from '../core/i18n';
import type { DojoState } from '../core/progressStore';
import { HardwareBridgeBanner } from '../components/HardwareBridgeBanner';

export type NavTab = 'today' | 'lab' | 'replica' | 'hardware' | 'pads' | 'learn' | 'progress';

export function TodayScreen({
  state,
  onNavigate,
  onOpenExercise,
}: {
  state: DojoState;
  onNavigate: (tab: NavTab) => void;
  onOpenExercise: (exerciseId: string) => void;
}) {
  const { locale, t } = useI18n();
  const completedCount = Object.values(state.exercises).filter((e) => e.completed).length;
  const nextExercise =
    REPLICA_EXERCISES.find((ex) => !state.exercises[ex.id]?.completed) ?? REPLICA_EXERCISES[0];

  const scores = Object.values(state.exercises).map((e) => e.bestScore);
  const avgScore = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <header className="page-header" style={{ marginBottom: 4 }}>
        <div>
          <span className="legend">{t('Sesión diaria · SynthDojo', 'Daily session · SynthDojo')}</span>
          <h1 className="title" style={{ marginTop: 4 }}>
            {t('Entrena el oído, domina el sinte', 'Train your ear, master the synth')}
          </h1>
          <p className="subtitle">
            {t(
              'Escucha un tono, analiza qué lo forma y muévelo con los mandos hasta clavarlo.',
              'Listen to a tone, break down how it is built, and dial the knobs until you nail it.',
            )}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <div className="panel-tight" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px' }}>
            <Flame size={20} color="var(--warning)" />
            <div>
              <div className="mono" style={{ fontSize: 18, fontWeight: 600, lineHeight: 1.1 }}>
                {state.streakDays}{' '}
                {state.streakDays === 1 ? t('día', 'day') : t('días', 'days')}
              </div>
              <div className="legend" style={{ fontSize: 10 }}>
                {t('Racha activa', 'Active streak')}
              </div>
            </div>
          </div>

          <div className="panel-tight" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px' }}>
            <Sparkles size={19} color="var(--fg)" />
            <div>
              <div className="mono" style={{ fontSize: 18, fontWeight: 600, lineHeight: 1.1 }}>
                {state.xp} XP
              </div>
              <div className="legend" style={{ fontSize: 10 }}>
                {t('Experiencia', 'Experience')}
              </div>
            </div>
          </div>
        </div>
      </header>

      <HardwareBridgeBanner />

      {/* Reto principal del día */}
      <section
        className="panel"
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr)',
          gap: 24,
          alignItems: 'center',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span
              className="badge"
              style={{ background: 'var(--acid)', color: '#111111', borderColor: '#111111' }}
            >
              <Target size={13} /> {t('Reto recomendado', 'Recommended challenge')}
            </span>
            <span className="badge" style={{ background: 'var(--raised)', color: 'var(--muted)' }}>
              {difficultyLabel(nextExercise.difficulty, locale)}
            </span>
            <span className="mono" style={{ fontSize: 12, fontWeight: 700 }}>
              +{nextExercise.xp} XP
            </span>
          </div>

          <h2 className="h2">{locale === 'en' ? nextExercise.titleEn : nextExercise.title}</h2>
          <p style={{ margin: 0, color: 'var(--muted)', fontSize: 14.5 }}>
            {locale === 'en' ? nextExercise.subtitleEn : nextExercise.subtitle}
          </p>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 6 }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onOpenExercise(nextExercise.id)}
            >
              <Play size={16} /> {t('Empezar réplica', 'Start tone match')}
            </button>
            <button type="button" className="btn" onClick={() => onNavigate('replica')}>
              {t('Ver todos los retos', 'View all challenges')}
            </button>
          </div>
        </div>

        <div className="sunken" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <span className="legend">{t('Tu rutina de hoy', 'Today’s routine')}</span>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5 }}>
            <span>{t('Tonos replicados', 'Matched tones')}</span>
            <span className="mono" style={{ fontWeight: 700 }}>
              {completedCount} / {REPLICA_EXERCISES.length}
            </span>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${(completedCount / REPLICA_EXERCISES.length) * 100}%` }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginTop: 4 }}>
            <span>{t('Lecciones de síntesis', 'Synthesis lessons')}</span>
            <span className="mono" style={{ fontWeight: 700 }}>
              {state.completedLessons.length} / {LEARN_MODULES.length}
            </span>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${(state.completedLessons.length / LEARN_MODULES.length) * 100}%` }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>
            <span>{t('Precisión media', 'Average accuracy')}</span>
            <span className="mono">{avgScore ? `${avgScore}%` : '—'}</span>
          </div>
        </div>
      </section>

      {/* Accesos rápidos */}
      <div className="grid-2">
        <button
          type="button"
          className="panel"
          onClick={() => onNavigate('lab')}
          style={{ textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          <div
            className="badge"
            style={{ background: '#111111', color: '#D8FF3E', borderColor: '#111111', width: 'fit-content' }}
          >
            <Sliders size={14} /> {t('Laboratorio', 'Synth Lab')}
          </div>
          <h3 className="h3">{t('Sintetizador libre', 'Freeplay synthesizer')}</h3>
          <p style={{ margin: 0, fontSize: 14, color: 'var(--muted)' }}>
            {t(
              'Experimenta con 2 osciladores, filtro, ADSR, LFO y osciloscopio en tiempo real.',
              'Experiment with 2 oscillators, filter, ADSR, LFO, and real-time oscilloscope.',
            )}
          </p>
        </button>

        <button
          type="button"
          className="panel"
          onClick={() => onNavigate('replica')}
          style={{ textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          <div
            className="badge"
            style={{ background: 'var(--acid)', color: '#111111', borderColor: '#111111', width: 'fit-content' }}
          >
            <Headphones size={14} /> {t('Oído y Tono', 'Ear & Tone')}
          </div>
          <h3 className="h3">{t('Replicar tonos', 'Match tones')}</h3>
          <p style={{ margin: 0, fontSize: 14, color: 'var(--muted)' }}>
            {t(
              'Compara A/B contra un sonido objetivo y recibe pistas concretas sobre cada mando.',
              'Compare A/B against a target sound and get specific feedback on every knob.',
            )}
          </p>
        </button>

        <button
          type="button"
          className="panel"
          onClick={() => onNavigate('hardware')}
          style={{ textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          <div
            className="badge"
            style={{ background: '#111111', color: '#F4F1EA', borderColor: '#111111', width: 'fit-content' }}
          >
            <Cpu size={14} /> {t('Sintes reales', 'Real Synths')}
          </div>
          <h3 className="h3">{t('Guía de botones (Hardware)', 'Hardware button guide')}</h3>
          <p style={{ margin: 0, fontSize: 14, color: 'var(--muted)' }}>
            {t(
              'Guía interactiva botón a botón: Volca Drum, Digitakt II (v2), Behringer TD-3-AM y los 9 Pocket Operators.',
              'Interactive button-by-button guide: Volca Drum, Digitakt II (v2), Behringer TD-3-AM, and all 9 Pocket Operators.',
            )}
          </p>
        </button>

        <button
          type="button"
          className="panel"
          onClick={() => onNavigate('learn')}
          style={{ textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          <div
            className="badge"
            style={{ background: 'var(--acid)', color: '#111111', borderColor: '#111111', width: 'fit-content' }}
          >
            <Sparkles size={14} /> {t('Fundamentos', 'Fundamentals')}
          </div>
          <h3 className="h3">{t('Guía interactiva', 'Interactive guide')}</h3>
          <p style={{ margin: 0, fontSize: 14, color: 'var(--muted)' }}>
            {t(
              'Entiende ondas, filtros, envolventes y modulación probando cada concepto al instante.',
              'Understand waves, filters, envelopes, and modulation by trying every concept live.',
            )}
          </p>
        </button>
      </div>
    </div>
  );
}
