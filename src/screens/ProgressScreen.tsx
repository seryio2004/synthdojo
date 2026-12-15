import { useRef, useState } from 'react';
import { Award, CheckCircle2, Flame, Sparkles, Target } from 'lucide-react';
import { difficultyLabel, LEARN_MODULES, REPLICA_EXERCISES } from '../core/exercises';
import { useI18n } from '../core/i18n';
import { exportProgressBackup, importProgressBackup, type DojoState } from '../core/progressStore';

export function ProgressScreen({
  state,
  onOpenExercise,
  onImportState,
}: {
  state: DojoState;
  onOpenExercise: (id: string) => void;
  onImportState: (state: DojoState) => void;
}) {
  const { locale, t } = useI18n();
  const completedExercises = REPLICA_EXERCISES.filter((e) => state.exercises[e.id]?.completed);
  const attemptsTotal = Object.values(state.exercises).reduce((acc, r) => acc + r.attempts, 0);
  const scores = Object.values(state.exercises).map((r) => r.bestScore);
  const avgScore = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
  const fileInput = useRef<HTMLInputElement>(null);
  const [backupMessage, setBackupMessage] = useState('');

  const exportBackup = () => {
    try {
      const blob = new Blob([exportProgressBackup(state)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'synthdojo-progreso.json';
      link.click();
      URL.revokeObjectURL(url);
      setBackupMessage(t('Copia de progreso descargada.', 'Progress backup downloaded.'));
    } catch {
      setBackupMessage(t('No se pudo exportar el progreso.', 'Could not export progress.'));
    }
  };

  const importBackup = async (file?: File) => {
    if (!file) return;
    try {
      const imported = importProgressBackup(await file.text());
      onImportState(imported);
      setBackupMessage(t('Progreso importado correctamente.', 'Progress imported successfully.'));
    } catch (error) {
      setBackupMessage(error instanceof Error ? error.message : t('No se pudo importar el archivo.', 'Could not import file.'));
    } finally {
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const badges = [
    {
      id: 'first-replica',
      title: t('Primer tono clavado', 'First tone nailed'),
      desc: t('Completa al menos 1 ejercicio de réplica.', 'Complete at least 1 tone-matching challenge.'),
      unlocked: completedExercises.length >= 1,
    },
    {
      id: 'all-basics',
      title: t('Oído analógico', 'Analog ear'),
      desc: t('Completa todos los ejercicios básicos.', 'Complete all basic challenges.'),
      unlocked: REPLICA_EXERCISES.filter((e) => e.difficulty === 'Básico').every(
        (e) => state.exercises[e.id]?.completed,
      ),
    },
    {
      id: 'scholar',
      title: t('Teoría al día', 'Synthesis scholar'),
      desc: t('Marca las 4 lecciones de síntesis como vistas.', 'Mark all 4 synthesis lessons as completed.'),
      unlocked: state.completedLessons.length >= LEARN_MODULES.length,
    },
    {
      id: 'master',
      title: t('Maestro del Dojo', 'Dojo Master'),
      desc: t('Supera el 90% de media en 3 o más retos.', 'Average over 90% across 3 or more challenges.'),
      unlocked: scores.length >= 3 && avgScore >= 90,
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <header className="page-header" style={{ marginBottom: 4 }}>
        <div>
          <span className="legend">{t('Tu evolución', 'Your progress')}</span>
          <h1 className="title" style={{ marginTop: 4 }}>
            {t('Progreso en el Dojo', 'Dojo Progress')}
          </h1>
          <p className="subtitle">
            {t(
              'Resumen de tus sesiones, precisión en réplica de tonos y medallas desbloqueadas.',
              'Overview of your sessions, tone-matching accuracy, and unlocked badges.',
            )}
          </p>
        </div>
      </header>

      <section className="panel" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontWeight: 700 }}>{t('Racha actual', 'Current streak')}: {state.streakDays} {state.streakDays === 1 ? t('día', 'day') : t('días', 'days')}</div>
          <div className="legend">{t('Guarda o restaura tu progreso en un archivo JSON.', 'Save or restore your progress as a JSON file.')}</div>
          {backupMessage && <div role="status" style={{ marginTop: 6, fontSize: 13 }}>{backupMessage}</div>}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-sm" onClick={exportBackup}>{t('Exportar JSON', 'Export JSON')}</button>
          <button type="button" className="btn btn-sm" onClick={() => fileInput.current?.click()}>{t('Importar JSON', 'Import JSON')}</button>
          <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={(event) => void importBackup(event.currentTarget.files?.[0])} />
        </div>
      </section>

      <div className="grid-3">
        <div className="panel" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <Sparkles size={24} color="var(--fg)" />
          <div>
            <div className="mono" style={{ fontSize: 26, fontWeight: 700 }}>
              {state.xp} XP
            </div>
            <div className="legend">{t('Experiencia total', 'Total experience')}</div>
          </div>
        </div>

        <div className="panel" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <Target size={24} color="var(--success)" />
          <div>
            <div className="mono" style={{ fontSize: 26, fontWeight: 700 }}>
              {avgScore ? `${avgScore}%` : '—'}
            </div>
            <div className="legend">
              {t(`Precisión media (${attemptsTotal} intentos)`, `Avg accuracy (${attemptsTotal} attempts)`)}
            </div>
          </div>
        </div>

        <div className="panel" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <Flame size={24} color="var(--warning)" />
          <div>
            <div className="mono" style={{ fontSize: 26, fontWeight: 700 }}>
              {completedExercises.length} / {REPLICA_EXERCISES.length}
            </div>
            <div className="legend">{t('Retos dominados', 'Mastered challenges')}</div>
          </div>
        </div>
      </div>

      <section className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span className="legend">{t('Historial por ejercicio', 'Challenge history')}</span>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {REPLICA_EXERCISES.map((ex) => {
            const rec = state.exercises[ex.id];
            return (
              <div
                key={ex.id}
                className="sunken"
                style={{
                  padding: '12px 14px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14.5 }}>
                    {locale === 'en' ? ex.titleEn : ex.title}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--muted)' }}>
                    {difficultyLabel(ex.difficulty, locale)} ·{' '}
                    {rec
                      ? t(`${rec.attempts} intento(s)`, `${rec.attempts} attempt(s)`)
                      : t('Sin empezar', 'Not started')}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {rec?.completed && (
                    <span className="badge" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
                      <CheckCircle2 size={13} /> {t('Dominado', 'Mastered')}
                    </span>
                  )}
                  <span className="mono" style={{ fontSize: 14, minWidth: 44, textAlign: 'right', fontWeight: 700 }}>
                    {rec ? `${rec.bestScore}%` : '—'}
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onOpenExercise(ex.id)}
                  >
                    {t('Practicar', 'Practice')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span className="legend">{t('Insignias del Dojo', 'Dojo Badges')}</span>
        <div className="grid-2">
          {badges.map((b) => (
            <div
              key={b.id}
              className="sunken"
              style={{
                padding: 14,
                display: 'flex',
                gap: 12,
                alignItems: 'center',
                opacity: b.unlocked ? 1 : 0.55,
                background: b.unlocked ? 'var(--acid)' : undefined,
                color: b.unlocked ? '#111111' : undefined,
              }}
            >
              <Award size={22} />
              <div>
                <div style={{ fontWeight: 700, fontSize: 14.5 }}>{b.title}</div>
                <div style={{ fontSize: 13, opacity: 0.85 }}>{b.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
