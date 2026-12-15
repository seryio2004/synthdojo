import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Ear,
  Eye,
  HelpCircle,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { synthEngine } from '../audio/synthEngine';
import { Oscilloscope } from '../components/Oscilloscope';
import { PianoKeyboard } from '../components/PianoKeyboard';
import { SynthPanel } from '../components/SynthPanel';
import { REPLICA_EXERCISES, type ReplicaExercise } from '../core/exercises';
import type { SynthPatch } from '../core/patch';
import type { DojoState } from '../core/progressStore';
import { evaluatePatch, type PatchEvaluation } from '../core/scoring';

export function ReplicaScreen({
  state,
  initialExerciseId,
  onClearInitial,
  onRecordAttempt,
}: {
  state: DojoState;
  initialExerciseId: string | null;
  onClearInitial: () => void;
  onRecordAttempt: (exerciseId: string, score: number, passed: boolean, xp: number) => void;
}) {
  const [selected, setSelected] = useState<ReplicaExercise | null>(() =>
    initialExerciseId ? REPLICA_EXERCISES.find((e) => e.id === initialExerciseId) ?? null : null,
  );

  useEffect(() => {
    if (initialExerciseId) {
      const found = REPLICA_EXERCISES.find((e) => e.id === initialExerciseId);
      if (found) setSelected(found);
      onClearInitial();
    }
  }, [initialExerciseId, onClearInitial]);

  if (selected) {
    return (
      <ActiveReplicaExercise
        exercise={selected}
        bestScore={state.exercises[selected.id]?.bestScore ?? 0}
        onBack={() => {
          synthEngine.stopPhrase();
          setSelected(null);
        }}
        onSelectNext={() => {
          synthEngine.stopPhrase();
          const idx = REPLICA_EXERCISES.findIndex((e) => e.id === selected.id);
          const next = REPLICA_EXERCISES[(idx + 1) % REPLICA_EXERCISES.length];
          setSelected(next);
        }}
        onRecordAttempt={onRecordAttempt}
      />
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <header className="page-header" style={{ marginBottom: 4 }}>
        <div>
          <span className="legend">Entrenamiento auditivo de síntesis</span>
          <h1 className="title" style={{ marginTop: 4 }}>
            Replicar tonos
          </h1>
          <p className="subtitle">
            Escucha el tono objetivo (A), ajusta tu sintetizador (B) y comprueba cuánto te acercas.
            Cada reto aísla los módulos clave para que entrenes el oído sin abrumarte.
          </p>
        </div>
      </header>

      <div className="grid-2">
        {REPLICA_EXERCISES.map((ex) => {
          const rec = state.exercises[ex.id];
          const done = rec?.completed ?? false;
          return (
            <button
              key={ex.id}
              type="button"
              className="panel"
              onClick={() => setSelected(ex)}
              style={{
                textAlign: 'left',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                borderColor: done ? 'color-mix(in srgb, var(--success) 45%, var(--line))' : undefined,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <span
                    className="badge"
                    style={{
                      background:
                        ex.difficulty === 'Básico'
                          ? 'var(--success-soft)'
                          : ex.difficulty === 'Intermedio'
                            ? 'var(--accent-soft)'
                            : 'var(--warning-soft)',
                      color:
                        ex.difficulty === 'Básico'
                          ? 'var(--success)'
                          : ex.difficulty === 'Intermedio'
                            ? 'var(--accent-text)'
                            : 'var(--warning)',
                    }}
                  >
                    {ex.difficulty}
                  </span>
                  <span className="mono" style={{ fontSize: 12, color: 'var(--muted)' }}>
                    +{ex.xp} XP
                  </span>
                </div>

                {done ? (
                  <span className="badge" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
                    <CheckCircle2 size={13} /> {rec.bestScore}%
                  </span>
                ) : rec ? (
                  <span className="mono" style={{ fontSize: 12, color: 'var(--muted)' }}>
                    Mejor: {rec.bestScore}%
                  </span>
                ) : null}
              </div>

              <div>
                <h2 className="h2" style={{ fontSize: 19 }}>
                  {ex.title}
                </h2>
                <p style={{ margin: '5px 0 0', fontSize: 13.5, color: 'var(--muted)' }}>
                  {ex.subtitle}
                </p>
              </div>

              <div className="chip-row" style={{ marginTop: 'auto' }}>
                {ex.sections.map((s) => (
                  <span key={s} className="badge" style={{ background: 'var(--sunken)', color: 'var(--muted)' }}>
                    {s === 'osc'
                      ? 'Osciladores'
                      : s === 'filter'
                        ? 'Filtro'
                        : s === 'envelope'
                          ? 'ADSR'
                          : 'LFO'}
                  </span>
                ))}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ActiveReplicaExercise({
  exercise,
  bestScore,
  onBack,
  onSelectNext,
  onRecordAttempt,
}: {
  exercise: ReplicaExercise;
  bestScore: number;
  onBack: () => void;
  onSelectNext: () => void;
  onRecordAttempt: (exerciseId: string, score: number, passed: boolean, xp: number) => void;
}) {
  const [userPatch, setUserPatch] = useState<SynthPatch>(() => ({ ...exercise.startPatch }));
  const [octave, setOctave] = useState(3);
  const [playing, setPlaying] = useState<'none' | 'target' | 'user'>('none');
  const [evaluation, setEvaluation] = useState<PatchEvaluation | null>(null);
  const [revealedClues, setRevealedClues] = useState(0);
  const [showSolution, setShowSolution] = useState(false);

  // Resetear al cambiar de ejercicio
  useEffect(() => {
    setUserPatch({ ...exercise.startPatch });
    setEvaluation(null);
    setRevealedClues(0);
    setShowSolution(false);
    setPlaying('none');
    return () => synthEngine.stopPhrase();
  }, [exercise]);

  const playTarget = () => {
    setPlaying('target');
    synthEngine.playPhrase(exercise.phrase, exercise.targetPatch, () => setPlaying('none'));
  };

  const playUser = () => {
    setPlaying('user');
    synthEngine.playPhrase(exercise.phrase, userPatch, () => setPlaying('none'));
  };

  const handleCheck = () => {
    const res = evaluatePatch(userPatch, exercise.targetPatch, exercise.sections);
    setEvaluation(res);
    onRecordAttempt(exercise.id, res.totalScore, res.passed, exercise.xp);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Cabecera */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <button type="button" className="btn btn-sm" onClick={onBack}>
          <ArrowLeft size={15} /> Todos los retos
        </button>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span className="badge" style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}>
            {exercise.difficulty}
          </span>
          {bestScore > 0 && (
            <span className="mono" style={{ fontSize: 12.5, color: 'var(--muted)' }}>
              Récord: {bestScore}%
            </span>
          )}
        </div>
      </div>

      <div>
        <h1 className="title" style={{ fontSize: 27 }}>
          {exercise.title}
        </h1>
        <p className="subtitle">{exercise.subtitle}</p>
      </div>

      {/* Barra de comparación A/B + Osciloscopio */}
      <div className="panel" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.3fr) minmax(0, 1fr)', gap: 18, alignItems: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <span className="legend">Comparador A / B</span>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={playTarget}
            >
              <Ear size={16} /> {playing === 'target' ? 'Sonando Objetivo (A)…' : 'Escuchar Objetivo (A)'}
            </button>
            <button
              type="button"
              className="btn btn-soft"
              onClick={playUser}
            >
              <Volume2 size={16} /> {playing === 'user' ? 'Sonando Tu Patch (B)…' : 'Escuchar Tu Patch (B)'}
            </button>
            <button
              type="button"
              className="btn"
              onClick={handleCheck}
            >
              <Sparkles size={16} /> Comprobar tono
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-sm"
              disabled={revealedClues >= exercise.clues.length}
              onClick={() => setRevealedClues((c) => Math.min(exercise.clues.length, c + 1))}
            >
              <HelpCircle size={14} /> Pista ({revealedClues}/{exercise.clues.length})
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setUserPatch({ ...exercise.startPatch });
                setEvaluation(null);
              }}
            >
              <RotateCcw size={14} /> Reiniciar mandos
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setShowSolution((v) => !v);
                if (!showSolution) {
                  setUserPatch({ ...exercise.targetPatch });
                }
              }}
            >
              <Eye size={14} /> {showSolution ? 'Ocultar solución' : 'Cargar solución'}
            </button>
          </div>
        </div>

        <Oscilloscope
          getAnalyser={() => synthEngine.getAnalyser()}
          height={94}
          label={playing === 'target' ? 'Osciloscopio · Objetivo (A)' : 'Osciloscopio · En vivo'}
        />
      </div>

      {/* Pistas reveladas */}
      {revealedClues > 0 && (
        <div className="panel-tight" style={{ background: 'var(--info-soft)', borderColor: 'color-mix(in srgb, var(--info) 35%, transparent)' }}>
          <span className="legend" style={{ color: 'var(--info)' }}>
            Pistas auditivas
          </span>
          <ul style={{ margin: '8px 0 0', paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13.5 }}>
            {exercise.clues.slice(0, revealedClues).map((c, idx) => (
              <li key={idx}>{c}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Resultado de evaluación */}
      {evaluation && (
        <div
          className="panel"
          style={{
            borderColor: evaluation.passed ? 'var(--success)' : 'var(--warning)',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <span
                className="legend"
                style={{ color: evaluation.passed ? 'var(--success)' : 'var(--warning)' }}
              >
                {evaluation.passed ? '¡Tono replicado!' : 'Sigue afinando el oído'}
              </span>
              <p style={{ margin: '4px 0 0', fontSize: 14.5 }}>{evaluation.topAdvice}</p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div
                className="mono"
                style={{
                  fontSize: 30,
                  fontWeight: 600,
                  color: evaluation.passed ? 'var(--success)' : 'var(--accent-text)',
                }}
              >
                {evaluation.totalScore}%
              </div>
              {evaluation.passed && (
                <button type="button" className="btn btn-primary" onClick={onSelectNext}>
                  <Play size={15} /> Siguiente reto
                </button>
              )}
            </div>
          </div>

          <div className="grid-3" style={{ gap: 10 }}>
            {evaluation.items.map((item) => (
              <div
                key={item.param}
                className="sunken"
                style={{
                  padding: '10px 12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <span style={{ fontSize: 13 }}>{item.label}</span>
                <span
                  className="mono"
                  style={{
                    fontSize: 12.5,
                    fontWeight: 600,
                    color:
                      item.status === 'perfect'
                        ? 'var(--success)'
                        : item.status === 'close'
                          ? 'var(--warning)'
                          : 'var(--error)',
                  }}
                >
                  {Math.round(item.score * 100)}%
                </span>
              </div>
            ))}
          </div>

          {evaluation.passed && (
            <div style={{ fontSize: 13.5, color: 'var(--muted)', borderTop: '1px solid var(--line)', paddingTop: 10 }}>
              <strong style={{ color: 'var(--ink)' }}>Qué has aprendido: </strong>
              {exercise.takeaway}
            </div>
          )}
        </div>
      )}

      {/* Rack del sintetizador enfocado en las secciones del reto */}
      <SynthPanel
        patch={userPatch}
        onChange={(next) => {
          setUserPatch(next);
          synthEngine.updateLivePatch(next);
        }}
        activeSections={exercise.sections}
        showFx={false}
      />

      {/* Teclado para probar notas sueltas */}
      <div className="panel-tight">
        <PianoKeyboard
          octave={octave}
          onOctaveChange={setOctave}
          onNoteOn={(midi) => synthEngine.noteOn(midi, userPatch)}
          onNoteOff={(midi) => synthEngine.noteOff(midi, userPatch.release)}
        />
      </div>
    </div>
  );
}
