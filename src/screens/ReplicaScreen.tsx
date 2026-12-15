import { useEffect, useRef, useState } from 'react';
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
import { useWebMidi } from '../audio/useWebMidi';
import { MidiControls } from '../components/MidiControls';
import { Oscilloscope } from '../components/Oscilloscope';
import { PianoKeyboard } from '../components/PianoKeyboard';
import { EarTraining } from '../components/replicas/EarTraining';
import { SynthPanel } from '../components/SynthPanel';
import { difficultyLabel, REPLICA_EXERCISES, type ReplicaExercise } from '../core/exercises';
import { generateReplicaExercise, isGeneratedExercise } from '../core/exerciseGenerator';
import { useI18n } from '../core/i18n';
import type { SynthPatch } from '../core/patch';
import type { DojoState } from '../core/progressStore';
import { evaluatePatch, type PatchEvaluation, type PatchSection } from '../core/scoring';

function sectionLabel(s: PatchSection, locale: 'es' | 'en'): string {
  if (s === 'fx') return 'FX';
  if (locale === 'en') {
    return s === 'osc' ? 'Oscillators' : s === 'filter' ? 'Filter' : s === 'envelope' ? 'ADSR' : 'LFO';
  }
  return s === 'osc' ? 'Osciladores' : s === 'filter' ? 'Filtro' : s === 'envelope' ? 'ADSR' : 'LFO';
}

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
  const { locale, t } = useI18n();
  const [randomDifficulty, setRandomDifficulty] = useState<ReplicaExercise['difficulty']>('Básico');
  const [earTraining, setEarTraining] = useState(false);
  const [selected, setSelected] = useState<ReplicaExercise | null>(() =>
    initialExerciseId ? REPLICA_EXERCISES.find((e) => e.id === initialExerciseId) ?? null : null,
  );

  useEffect(() => {
    if (initialExerciseId) {
      const found = REPLICA_EXERCISES.find((e) => e.id === initialExerciseId);
      if (found) {
        setEarTraining(false);
        setSelected(found);
      }
      onClearInitial();
    }
  }, [initialExerciseId, onClearInitial]);

  if (earTraining) {
    return <EarTraining onBack={() => { synthEngine.stopPhrase(); setEarTraining(false); }} />;
  }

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
          if (isGeneratedExercise(selected)) {
            setSelected(generateReplicaExercise(selected.difficulty));
            return;
          }
          const idx = REPLICA_EXERCISES.findIndex((e) => e.id === selected.id);
          const next = REPLICA_EXERCISES[(idx + 1) % REPLICA_EXERCISES.length];
          setSelected(next);
        }}
        onRecordAttempt={(...args) => {
          if (!isGeneratedExercise(selected)) onRecordAttempt(...args);
        }}
      />
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <header className="page-header" style={{ marginBottom: 4 }}>
        <div>
          <span className="legend">
            {t('Entrenamiento auditivo de síntesis', 'Synthesis ear training')}
          </span>
          <h1 className="title" style={{ marginTop: 4 }}>
            {t('Replicar tonos', 'Match tones')}
          </h1>
          <p className="subtitle">
            {t(
              'Escucha el tono objetivo (A), ajusta tu sintetizador (B) y comprueba cuánto te acercas. Cada reto aísla los módulos clave para que entrenes el oído sin abrumarte.',
              'Listen to the target tone (A), dial your synth (B), and check how close you get. Each challenge isolates the key modules so you train your ear step by step.',
            )}
          </p>
        </div>
      </header>

      <section className="panel">
        <h2 className="h2">{t('Ear Training rápido', 'Quick ear training')}</h2>
        <p className="subtitle">{t('10 preguntas para reconocer ondas, filtros, resonancia y velocidad del LFO.', '10 questions to recognize waveforms, filters, resonance, and LFO speed.')}</p>
        <button type="button" className="btn btn-primary" onClick={() => setEarTraining(true)}>
          <Ear size={16} /> {t('Iniciar ronda', 'Start round')}
        </button>
      </section>

      <section className="panel">
        <h2 className="h2">{t('Retos infinitos', 'Infinite challenges')}</h2>
        <p className="subtitle">{t('Objetivos nuevos en cada intento. Práctica libre sin XP.', 'Fresh targets every time. Free practice without XP.')}</p>
        <div className="chip-row">
          <label htmlFor="random-difficulty">{t('Dificultad', 'Difficulty')}</label>
          <select id="random-difficulty" className="btn" value={randomDifficulty}
            onChange={(event) => setRandomDifficulty(event.target.value as ReplicaExercise['difficulty'])}>
            {(['Básico', 'Intermedio', 'Avanzado'] as const).map((difficulty) => (
              <option key={difficulty} value={difficulty}>{difficultyLabel(difficulty, locale)}</option>
            ))}
          </select>
          <button type="button" className="btn btn-primary" onClick={() => setSelected(generateReplicaExercise(randomDifficulty))}>
            <Sparkles size={16} /> {t('Iniciar reto aleatorio', 'Start random challenge')}
          </button>
        </div>
      </section>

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
                borderColor: done ? 'var(--success)' : undefined,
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
                    {difficultyLabel(ex.difficulty, locale)}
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
                    {t('Mejor', 'Best')}: {rec.bestScore}%
                  </span>
                ) : null}
              </div>

              <div>
                <h2 className="h2" style={{ fontSize: 19 }}>
                  {locale === 'en' ? ex.titleEn : ex.title}
                </h2>
                <p style={{ margin: '5px 0 0', fontSize: 14, color: 'var(--muted)' }}>
                  {locale === 'en' ? ex.subtitleEn : ex.subtitle}
                </p>
              </div>

              <div className="chip-row" style={{ marginTop: 'auto' }}>
                {ex.sections.map((s) => (
                  <span key={s} className="badge" style={{ background: 'var(--sunken)', color: 'var(--muted)' }}>
                    {sectionLabel(s, locale)}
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
  const { locale, t } = useI18n();
  const [userPatch, setUserPatch] = useState<SynthPatch>(() => ({ ...exercise.startPatch }));
  const [octave, setOctave] = useState(3);
  const midiPatch = useRef(userPatch);
  midiPatch.current = userPatch;
  const midi = useWebMidi(userPatch, exercise.id, {
    activeSections: exercise.sections,
    onPatchParamChange: (param, value) => {
      const next = { ...midiPatch.current, [param]: value };
      midiPatch.current = next;
      setUserPatch(next);
      synthEngine.updateLivePatch(next);
      setEvaluation(null);
    },
  });
  const [playing, setPlaying] = useState<'none' | 'target' | 'user'>('none');
  const [evaluation, setEvaluation] = useState<PatchEvaluation | null>(null);
  const [revealedClues, setRevealedClues] = useState(0);
  const [showSolution, setShowSolution] = useState(false);

  const clues = locale === 'en' ? exercise.cluesEn : exercise.clues;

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
    const res = evaluatePatch(userPatch, exercise.targetPatch, exercise.sections, 82, locale);
    setEvaluation(res);
    onRecordAttempt(exercise.id, res.totalScore, res.passed, exercise.xp);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <button type="button" className="btn btn-sm" onClick={onBack}>
          <ArrowLeft size={15} /> {t('Todos los retos', 'All challenges')}
        </button>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span className="badge" style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}>
            {difficultyLabel(exercise.difficulty, locale)}
          </span>
          {isGeneratedExercise(exercise) && (
            <button type="button" className="btn btn-sm" onClick={onSelectNext}>
              <Sparkles size={15} /> {t('Siguiente reto aleatorio', 'Next random challenge')}
            </button>
          )}
          {bestScore > 0 && (
            <span className="mono" style={{ fontSize: 12.5, color: 'var(--muted)' }}>
              {t('Récord', 'Best')}: {bestScore}%
            </span>
          )}
        </div>
      </div>

      <div>
        <h1 className="title" style={{ fontSize: 27 }}>
          {locale === 'en' ? exercise.titleEn : exercise.title}
        </h1>
        <p className="subtitle">{locale === 'en' ? exercise.subtitleEn : exercise.subtitle}</p>
      </div>

      <div className="panel" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.3fr) minmax(0, 1fr)', gap: 18, alignItems: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <span className="legend">{t('Comparador A / B', 'A / B Comparator')}</span>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={playTarget}>
              <Ear size={16} />{' '}
              {playing === 'target'
                ? t('Sonando Objetivo (A)…', 'Playing Target (A)…')
                : t('Escuchar Objetivo (A)', 'Listen Target (A)')}
            </button>
            <button type="button" className="btn btn-soft" onClick={playUser}>
              <Volume2 size={16} />{' '}
              {playing === 'user'
                ? t('Sonando Tu Patch (B)…', 'Playing Your Patch (B)…')
                : t('Escuchar Tu Patch (B)', 'Listen Your Patch (B)')}
            </button>
            <button type="button" className="btn" onClick={handleCheck}>
              <Sparkles size={16} /> {t('Comprobar tono', 'Check tone')}
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-sm"
              disabled={revealedClues >= clues.length}
              onClick={() => setRevealedClues((c) => Math.min(clues.length, c + 1))}
            >
              <HelpCircle size={14} /> {t('Pista', 'Hint')} ({revealedClues}/{clues.length})
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setUserPatch({ ...exercise.startPatch });
                setEvaluation(null);
              }}
            >
              <RotateCcw size={14} /> {t('Reiniciar mandos', 'Reset knobs')}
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
              <Eye size={14} />{' '}
              {showSolution ? t('Ocultar solución', 'Hide solution') : t('Cargar solución', 'Load solution')}
            </button>
          </div>
        </div>

        <Oscilloscope
          getAnalyser={() => synthEngine.getAnalyser()}
          height={94}
          label={
            playing === 'target'
              ? t('Osciloscopio · Objetivo (A)', 'Scope · Target (A)')
              : t('Osciloscopio · En vivo', 'Scope · Live')
          }
        />
      </div>

      {revealedClues > 0 && (
        <div className="panel-tight" style={{ background: 'var(--info-soft)' }}>
          <span className="legend" style={{ color: 'var(--info)' }}>
            {t('Pistas auditivas', 'Listening hints')}
          </span>
          <ul style={{ margin: '8px 0 0', paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 14 }}>
            {clues.slice(0, revealedClues).map((c, idx) => (
              <li key={idx}>{c}</li>
            ))}
          </ul>
        </div>
      )}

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
                {evaluation.passed
                  ? t('¡Tono replicado!', 'Tone matched!')
                  : t('Sigue afinando el oído', 'Keep dialing it in')}
              </span>
              <p style={{ margin: '4px 0 0', fontSize: 14.5 }}>{evaluation.topAdvice}</p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div
                className="mono"
                style={{
                  fontSize: 30,
                  fontWeight: 700,
                  color: evaluation.passed ? 'var(--success)' : 'var(--fg)',
                }}
              >
                {evaluation.totalScore}%
              </div>
              {evaluation.passed && (
                <button type="button" className="btn btn-primary" onClick={onSelectNext}>
                  <Play size={15} /> {t('Siguiente reto', 'Next challenge')}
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
                    fontWeight: 700,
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
            <div style={{ fontSize: 14, color: 'var(--muted)', borderTop: '2px solid var(--line)', paddingTop: 10 }}>
              <strong style={{ color: 'var(--fg)' }}>{t('Qué has aprendido: ', 'Key takeaway: ')}</strong>
              {locale === 'en' ? exercise.takeawayEn : exercise.takeaway}
            </div>
          )}
        </div>
      )}

      <SynthPanel
        patch={userPatch}
        onChange={(next) => {
          setUserPatch(next);
          synthEngine.updateLivePatch(next);
        }}
        activeSections={exercise.sections}
        showFx={exercise.sections.includes('fx')}
      />

      <div className="panel-tight">
        <MidiControls {...midi} />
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
