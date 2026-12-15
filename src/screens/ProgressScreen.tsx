import { Award, CheckCircle2, Flame, Sparkles, Target } from 'lucide-react';
import { LEARN_MODULES, REPLICA_EXERCISES } from '../core/exercises';
import type { DojoState } from '../core/progressStore';

export function ProgressScreen({
  state,
  onOpenExercise,
}: {
  state: DojoState;
  onOpenExercise: (id: string) => void;
}) {
  const completedExercises = REPLICA_EXERCISES.filter((e) => state.exercises[e.id]?.completed);
  const attemptsTotal = Object.values(state.exercises).reduce((acc, r) => acc + r.attempts, 0);
  const scores = Object.values(state.exercises).map((r) => r.bestScore);
  const avgScore = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;

  const badges = [
    {
      id: 'first-replica',
      title: 'Primer tono clavado',
      desc: 'Completa al menos 1 ejercicio de réplica.',
      unlocked: completedExercises.length >= 1,
    },
    {
      id: 'all-basics',
      title: 'Oído analógico',
      desc: 'Completa todos los ejercicios básicos.',
      unlocked: REPLICA_EXERCISES.filter((e) => e.difficulty === 'Básico').every(
        (e) => state.exercises[e.id]?.completed,
      ),
    },
    {
      id: 'scholar',
      title: 'Teoría al día',
      desc: 'Marca las 4 lecciones de síntesis como vistas.',
      unlocked: state.completedLessons.length >= LEARN_MODULES.length,
    },
    {
      id: 'master',
      title: 'Maestro del Dojo',
      desc: 'Supera el 90% de media en 3 o más retos.',
      unlocked: scores.length >= 3 && avgScore >= 90,
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <header className="page-header" style={{ marginBottom: 4 }}>
        <div>
          <span className="legend">Tu evolución</span>
          <h1 className="title" style={{ marginTop: 4 }}>
            Progreso en el Dojo
          </h1>
          <p className="subtitle">
            Resumen de tus sesiones, precisión en réplica de tonos y medallas desbloqueadas.
          </p>
        </div>
      </header>

      <div className="grid-3">
        <div className="panel" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <Sparkles size={24} color="var(--accent)" />
          <div>
            <div className="mono" style={{ fontSize: 26, fontWeight: 600 }}>
              {state.xp} XP
            </div>
            <div className="legend">Experiencia total</div>
          </div>
        </div>

        <div className="panel" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <Target size={24} color="var(--success)" />
          <div>
            <div className="mono" style={{ fontSize: 26, fontWeight: 600 }}>
              {avgScore ? `${avgScore}%` : '—'}
            </div>
            <div className="legend">Precisión media ({attemptsTotal} intentos)</div>
          </div>
        </div>

        <div className="panel" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <Flame size={24} color="var(--warning)" />
          <div>
            <div className="mono" style={{ fontSize: 26, fontWeight: 600 }}>
              {completedExercises.length} / {REPLICA_EXERCISES.length}
            </div>
            <div className="legend">Retos dominados</div>
          </div>
        </div>
      </div>

      {/* Tabla de retos */}
      <section className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span className="legend">Historial por ejercicio</span>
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
                  <div style={{ fontWeight: 600, fontSize: 14.5 }}>{ex.title}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                    {ex.difficulty} · {rec ? `${rec.attempts} intento(s)` : 'Sin empezar'}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {rec?.completed && (
                    <span className="badge" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
                      <CheckCircle2 size={13} /> Dominado
                    </span>
                  )}
                  <span className="mono" style={{ fontSize: 14, minWidth: 44, textAlign: 'right' }}>
                    {rec ? `${rec.bestScore}%` : '—'}
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onOpenExercise(ex.id)}
                  >
                    Practicar
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Insignias */}
      <section className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span className="legend">Insignias del Dojo</span>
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
                opacity: b.unlocked ? 1 : 0.5,
                borderColor: b.unlocked ? 'var(--accent)' : undefined,
              }}
            >
              <Award size={22} color={b.unlocked ? 'var(--accent)' : 'var(--muted)'} />
              <div>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{b.title}</div>
                <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>{b.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
