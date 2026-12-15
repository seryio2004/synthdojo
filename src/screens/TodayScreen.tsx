import { Cpu, Flame, Headphones, Play, Sliders, Sparkles, Target } from 'lucide-react';
import { LEARN_MODULES, REPLICA_EXERCISES } from '../core/exercises';
import type { DojoState } from '../core/progressStore';

export type NavTab = 'today' | 'lab' | 'replica' | 'hardware' | 'learn' | 'progress';

export function TodayScreen({
  state,
  onNavigate,
  onOpenExercise,
}: {
  state: DojoState;
  onNavigate: (tab: NavTab) => void;
  onOpenExercise: (exerciseId: string) => void;
}) {
  const completedCount = Object.values(state.exercises).filter((e) => e.completed).length;
  const nextExercise =
    REPLICA_EXERCISES.find((ex) => !state.exercises[ex.id]?.completed) ?? REPLICA_EXERCISES[0];

  const scores = Object.values(state.exercises).map((e) => e.bestScore);
  const avgScore = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <header className="page-header" style={{ marginBottom: 4 }}>
        <div>
          <span className="legend">Sesión diaria · SynthDojo</span>
          <h1 className="title" style={{ marginTop: 4 }}>
            Entrena el oído, domina el sinte
          </h1>
          <p className="subtitle">
            Escucha un tono, analiza qué lo forma y muévelo con los mandos hasta clavarlo.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <div className="panel-tight" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px' }}>
            <Flame size={20} color="var(--accent)" />
            <div>
              <div className="mono" style={{ fontSize: 18, fontWeight: 600, lineHeight: 1.1 }}>
                {state.streakDays} {state.streakDays === 1 ? 'día' : 'días'}
              </div>
              <div className="legend" style={{ fontSize: 10 }}>
                Racha activa
              </div>
            </div>
          </div>

          <div className="panel-tight" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px' }}>
            <Sparkles size={19} color="var(--accent)" />
            <div>
              <div className="mono" style={{ fontSize: 18, fontWeight: 600, lineHeight: 1.1 }}>
                {state.xp} XP
              </div>
              <div className="legend" style={{ fontSize: 10 }}>
                Experiencia
              </div>
            </div>
          </div>
        </div>
      </header>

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
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              className="badge"
              style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              <Target size={13} /> Reto recomendado
            </span>
            <span className="badge" style={{ background: 'var(--raised)', color: 'var(--muted)' }}>
              {nextExercise.difficulty}
            </span>
            <span className="mono" style={{ fontSize: 12, color: 'var(--accent-text)' }}>
              +{nextExercise.xp} XP
            </span>
          </div>

          <h2 className="h2">{nextExercise.title}</h2>
          <p style={{ margin: 0, color: 'var(--muted)', fontSize: 14.5 }}>
            {nextExercise.subtitle}
          </p>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 6 }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onOpenExercise(nextExercise.id)}
            >
              <Play size={16} /> Empezar réplica
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => onNavigate('replica')}
            >
              Ver todos los retos
            </button>
          </div>
        </div>

        <div className="sunken" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <span className="legend">Tu rutina de hoy</span>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5 }}>
            <span>Tonos replicados</span>
            <span className="mono" style={{ color: 'var(--accent-text)', fontWeight: 600 }}>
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
            <span>Lecciones de síntesis</span>
            <span className="mono" style={{ color: 'var(--accent-text)', fontWeight: 600 }}>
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
            <span>Precisión media</span>
            <span className="mono">{avgScore ? `${avgScore}%` : '—'}</span>
          </div>
        </div>
      </section>

      {/* Accesos rápidos estilo placas BassDojo */}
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
            <Sliders size={14} /> Laboratorio
          </div>
          <h3 className="h3">Sintetizador libre</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--muted)' }}>
            Experimenta con 2 osciladores, filtro, ADSR, LFO y osciloscopio en tiempo real.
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
            style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)', width: 'fit-content' }}
          >
            <Headphones size={14} /> Oído y Tono
          </div>
          <h3 className="h3">Replicar tonos</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--muted)' }}>
            Compara A/B contra un sonido objetivo y recibe pistas concretas sobre cada mando.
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
            <Cpu size={14} /> Sintes reales
          </div>
          <h3 className="h3">Guía de botones (Hardware)</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--muted)' }}>
            Guía interactiva botón a botón: Volca Drum, Digitakt II (v2), Behringer TD-3-AM y los 9 Pocket Operators.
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
            <Sparkles size={14} /> Fundamentos
          </div>
          <h3 className="h3">Guía interactiva</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--muted)' }}>
            Entiende ondas, filtros, envolventes y modulación probando cada concepto al instante.
          </p>
        </button>
      </div>
    </div>
  );
}
