import { CheckCircle2, Play, Sliders } from 'lucide-react';
import { synthEngine } from '../audio/synthEngine';
import { LEARN_MODULES } from '../core/exercises';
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
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <header className="page-header" style={{ marginBottom: 4 }}>
        <div>
          <span className="legend">Ruta de aprendizaje · Síntesis sustractiva</span>
          <h1 className="title" style={{ marginTop: 4 }}>
            Aprender síntesis
          </h1>
          <p className="subtitle">
            Entiende qué hace cada bloque de un sintetizador en menos de dos minutos y cárgatelo
            directamente en el Laboratorio para escucharlo y tocarlo.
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
                <span className="badge" style={{ background: tone.bg, color: tone.ink }}>
                  {mod.tag}
                </span>
                <button
                  type="button"
                  className={`btn btn-sm ${done ? 'btn-soft' : ''}`}
                  onClick={() => onToggleDone(mod.id)}
                >
                  <CheckCircle2 size={14} /> {done ? 'Completada' : 'Marcar como vista'}
                </button>
              </div>

              <div>
                <h2 className="h2">{mod.title}</h2>
                <p style={{ margin: '6px 0 0', color: 'var(--muted)', fontSize: 14.5 }}>{mod.summary}</p>
              </div>

              <div className="grid-2" style={{ gap: 12 }}>
                {mod.concepts.map((c) => (
                  <div key={c.heading} className="sunken" style={{ padding: 14 }}>
                    <h3 className="h3" style={{ fontSize: 14, marginBottom: 5 }}>
                      {c.heading}
                    </h3>
                    <p style={{ margin: 0, fontSize: 13.5, color: 'var(--muted)' }}>{c.body}</p>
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
                  borderTop: '1px solid var(--line)',
                }}
              >
                <span style={{ fontSize: 13, color: 'var(--muted)' }}>{mod.tryNote}</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => synthEngine.playPhrase(PREVIEW_PHRASE, mod.tryPatch)}
                  >
                    <Play size={14} /> Escuchar ejemplo
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => onTryInLab(mod.tryPatch)}
                  >
                    <Sliders size={14} /> Abrir en Laboratorio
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
