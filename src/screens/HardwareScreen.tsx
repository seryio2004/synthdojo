import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Cpu,
  Lightbulb,
  Pause,
  Play,
  Search,
  Sliders,
  Sparkles,
  Zap,
} from 'lucide-react';
import { playHardwareDemo, stopHardwareDemo } from '../audio/hardwareDemos';
import { RealMachineBench } from '../components/replicas/RealMachineBench';
import {
  VolcaDrumInspectorPanel,
  VolcaDrumInteractiveBench,
  useVolcaDrumSimulator,
} from '../components/simulators/VolcaDrumSimulator';
import {
  DigitaktInspectorPanel,
  DigitaktInteractiveBench,
  useDigitaktSimulator,
} from '../components/simulators/DigitaktSimulator';
import {
  PocketOperatorBench,
  PocketOperatorPanel,
  usePocketOperatorSimulator,
} from '../components/simulators/PocketOperatorSimulator';
import { PO_MODEL_IDS, type PoModelId } from '../core/pocketOperatorState';
import { HardwareBridgeBanner } from '../components/HardwareBridgeBanner';
import {
  HARDWARE_SYNTHS,
  type HardwareControl,
  type HardwareSynth,
} from '../core/hardwareGuides';
import { HARDWARE_RECIPES } from '../core/hardwareRecipes';
import { localizeHardwareSynth } from '../core/hardwareGuidesEn';
import { useI18n } from '../core/i18n';
import type { SynthPatch } from '../core/patch';

const DIMENSIONS: Record<HardwareSynth['id'], { es: string; en: string }> = {
  'mvave-fm1': { es: '161,5 × 96,5 × 28,6 MM · ESCALA REAL', en: '161.5 × 96.5 × 28.6 MM · TRUE SCALE' },
  'arturia-microfreak': { es: '311 × 233 × 55 MM · ESCALA REAL', en: '311 × 233 × 55 MM · TRUE SCALE' },
  'korg-minilogue-xd': { es: '500 × 300 × 85 MM · ESCALA REAL', en: '500 × 300 × 85 MM · TRUE SCALE' },
  'roland-s1': { es: '188 × 106 × 36,2 MM · ESCALA REAL', en: '188 × 106 × 36.2 MM · TRUE SCALE' },
  'teenage-op1-field': { es: '300 × 120 × 20 MM · ESCALA REAL', en: '300 × 120 × 20 MM · TRUE SCALE' },
  'behringer-crave': { es: '320 × 164 × 47 MM · ESCALA REAL', en: '320 × 164 × 47 MM · TRUE SCALE' },
  'novation-circuit-tracks': { es: '240 × 210 × 45 MM · ESCALA REAL', en: '240 × 210 × 45 MM · TRUE SCALE' },
  'korg-electribe': { es: '339 × 189 × 45 MM · ESCALA REAL', en: '339 × 189 × 45 MM · TRUE SCALE' },
  'volca-drum': { es: '193 × 115 × 39 MM · ESCALA REAL', en: '193 × 115 × 39 MM · TRUE SCALE' },
  'digitakt-v2': { es: '215 × 176 × 63 MM · ESCALA REAL', en: '215 × 176 × 63 MM · TRUE SCALE' },
  'td3-acid': { es: '305 × 165 × 56 MM · ESCALA REAL', en: '305 × 165 × 56 MM · TRUE SCALE' },
  'pocket-operator': { es: '60 × 125 × 18 MM · SERIE COMPLETA PO', en: '60 × 125 × 18 MM · FULL PO SERIES' },
};

export function HardwareScreen({
  onTryInLab,
}: {
  onTryInLab: (patch: SynthPatch) => void;
}) {
  const { locale, t } = useI18n();
  const [synthId, setSynthId] = useState<HardwareSynth['id']>('volca-drum');
  const [simMode, setSimMode] = useState<'learn' | 'play'>('learn');
  const isVolcaPlay = synthId === 'volca-drum' && simMode === 'play';
  const isDigitaktPlay = synthId === 'digitakt-v2' && simMode === 'play';
  const isPoPlay = synthId === 'pocket-operator' && simMode === 'play';
  const isSimPlay = isVolcaPlay || isDigitaktPlay || isPoPlay;
  const volcaCtrl = useVolcaDrumSimulator(isVolcaPlay);
  const digitaktCtrl = useDigitaktSimulator(isDigitaktPlay);
  const [variantId, setVariantId] = useState<string>('po-33');
  const poModelId: PoModelId = (PO_MODEL_IDS as string[]).includes(variantId) ? (variantId as PoModelId) : 'po-33';
  const poCtrl = usePocketOperatorSimulator(isPoPlay, poModelId);
  const [selectedControlId, setSelectedControlId] = useState<string>(HARDWARE_SYNTHS[0].controls[0].id);
  const [activeSection, setActiveSection] = useState<string>('__ALL__');
  const [query, setQuery] = useState('');
  const [benchRunning, setBenchRunning] = useState(true);
  const [liveStep, setLiveStep] = useState(0);
  const [guide, setGuide] = useState<{ recipe: number; step: number } | null>(null);
  useEffect(() => { setGuide(null); }, [synthId, variantId]);
  const [quiz, setQuiz] = useState<{ ids: string[]; index: number; score: number; answer: string | null } | null>(null);
  useEffect(() => { setQuiz(null); }, [synthId, variantId, locale]);
  const [demoPlaying, setDemoPlaying] = useState(false);
  const [audioError, setAudioError] = useState('');
  useEffect(() => {
    stopHardwareDemo();
    setDemoPlaying(false);
    setAudioError('');
    return stopHardwareDemo;
  }, [selectedControlId, synthId, variantId]);

  const localizedSynths = useMemo(
    () => HARDWARE_SYNTHS.map((s) => localizeHardwareSynth(s, locale)),
    [locale],
  );

  const baseSynth = localizedSynths.find((s) => s.id === synthId) ?? localizedSynths[0];

  const activeVariant = baseSynth.variants
    ? baseSynth.variants.find((v) => v.id === variantId) ?? baseSynth.variants[0]
    : null;

  const synth: HardwareSynth = useMemo(() => {
    if (!activeVariant) return baseSynth;
    return {
      ...baseSynth,
      name: `${activeVariant.code} ${activeVariant.name}`,
      aka: activeVariant.tagline,
      imageUrl: activeVariant.imageUrl,
      controls: baseSynth.controls.map((c) => {
        if (c.id === 'po-right-top') return { ...c, ...activeVariant.rightTopButton };
        if (c.id === 'po-knobs') return { ...c, ...activeVariant.knobsInfo };
        if (c.id === 'po-matrix') return { ...c, ...activeVariant.matrixInfo };
        return c;
      }),
      shortcuts: [activeVariant.extraShortcut, ...baseSynth.shortcuts],
    };
  }, [baseSynth, activeVariant]);

  useEffect(() => {
    setActiveSection('__ALL__');
  }, [locale, synthId]);

  useEffect(() => {
    if (!benchRunning) return;
    const id = window.setInterval(() => {
      setLiveStep((s) => (s + 1) % 16);
    }, 145);
    return () => window.clearInterval(id);
  }, [benchRunning]);

  const handleSelectSynth = (next: HardwareSynth) => {
    setSynthId(next.id);
    setSelectedControlId(next.controls[0].id);
    setActiveSection('__ALL__');
    setQuery('');
  };

  const selectedControl: HardwareControl =
    synth.controls.find((c) => c.id === selectedControlId) ?? synth.controls[0];

  const selectedIdx = synth.controls.findIndex((c) => c.id === selectedControl.id);

  const filteredControls = useMemo(() => {
    const q = query.trim().toLowerCase();
    return synth.controls.filter((c) => {
      if (activeSection !== '__ALL__' && c.section !== activeSection) return false;
      if (!q) return true;
      return (
        c.label.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q) ||
        c.whatItDoes.toLowerCase().includes(q) ||
        c.howToUse.toLowerCase().includes(q)
      );
    });
  }, [synth, activeSection, query]);

  const recipes = HARDWARE_RECIPES[synthId];
  const recipe = guide ? recipes[guide.recipe] : undefined;
  const guidedStep = guide ? recipe?.steps[guide.step] : undefined;
  const quizTarget = quiz ? synth.controls.find(c => c.id === quiz.ids[quiz.index]) : undefined;
  const answerQuiz = (id: string) => {
    if (!quiz || !quizTarget || quiz.answer) return;
    setQuiz({ ...quiz, answer: id, score: quiz.score + Number(id === quizTarget.id) });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <header className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <span className="legend">
            {t('RÉPLICAS FÍSICAS A ESCALA · MANUAL INTERACTIVO', 'REAL HARDWARE PHOTOS · INTERACTIVE MANUAL')}
          </span>
          <h1 className="title" style={{ marginTop: 4 }}>
            {t('Sintes reales · Botón a botón', 'Real Synths · Button by Button')}
          </h1>
          <p className="subtitle">
            {t(
              'Haz clic directamente sobre cualquier perilla, tecla o bloque de la máquina real para ver para qué sirve y cómo usarlo.',
              'Click directly on any knob, key, or section of the real hardware to learn what it does and how to use it.',
            )}
          </p>
        </div>
      </header>

      <HardwareBridgeBanner />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
        {localizedSynths.map((item) => {
          const active = item.id === baseSynth.id;
          return (
            <button
              key={item.id}
              type="button"
              className="panel-tight"
              onClick={() => handleSelectSynth(item)}
              style={{
                textAlign: 'left',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                background: active ? 'var(--acid)' : undefined,
                color: active ? '#111111' : undefined,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <span className="legend" style={{ color: active ? '#111111' : undefined }}>
                  {item.brand}
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {(item.id === 'volca-drum' || item.id === 'digitakt-v2' || item.id === 'pocket-operator') && (
                    <span
                      className="badge"
                      style={{
                        background: active ? '#111111' : 'var(--acid)',
                        color: active ? '#D8FF3E' : '#111111',
                        borderColor: '#111111',
                        fontSize: 10,
                        padding: '1px 6px',
                      }}
                    >
                      SIM
                    </span>
                  )}
                  <span className="mono" style={{ fontSize: 11, fontWeight: 700 }}>
                    {item.variants
                      ? `${item.variants.length} ${t('MODELOS', 'MODELS')}`
                      : `${item.controls.length} CTRL`}
                  </span>
                </div>
              </div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 700, textTransform: 'uppercase' }}>
                {item.name}
              </div>
              <div style={{ fontSize: 13, opacity: active ? 0.88 : 0.8 }}>{item.aka}</div>
            </button>
          );
        })}
      </div>

      {baseSynth.variants && activeVariant && (
        <div className="panel-tight" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <span className="legend">
              {t(
                `Elige el modelo de Pocket Operator (${baseSynth.variants.length} reales)`,
                `Select Pocket Operator model (${baseSynth.variants.length} real units)`,
              )}
            </span>
            <span className="mono" style={{ fontSize: 12, fontWeight: 700 }}>
              {activeVariant.code} {activeVariant.name.toUpperCase()} — {activeVariant.tagline}
            </span>
          </div>
          <div className="chip-row">
            {baseSynth.variants.map((v) => (
              <button
                key={v.id}
                type="button"
                className={`chip ${v.id === activeVariant.id ? 'active' : ''}`}
                onClick={() => setVariantId(v.id)}
              >
                {v.code} {v.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {(synthId === 'volca-drum' || synthId === 'digitakt-v2' || synthId === 'pocket-operator') && (
        <section className="panel-tight" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <span className="legend">
              {synthId === 'volca-drum'
                ? t('KORG VOLCA DRUM · MODO DEL RENDER', 'KORG VOLCA DRUM · RENDER MODE')
                : synthId === 'pocket-operator'
                  ? t(`POCKET OPERATOR ${synth.name.toUpperCase()} · MODO DEL RENDER`, `POCKET OPERATOR ${synth.name.toUpperCase()} · RENDER MODE`)
                  : t('ELEKTRON DIGITAKT II · MODO DEL RENDER', 'ELEKTRON DIGITAKT II · RENDER MODE')}
            </span>
            <p style={{ margin: '2px 0 0', fontSize: 13.5, color: 'var(--muted)' }}>
              {simMode === 'learn'
                ? t('Modo Aprender: haz clic sobre cada control de la foto para ver qué hace y probar el Quiz.', 'Learn mode: click any control on the photo to see what it does and try the Quiz.')
                : t('Modo Usar / Testear: gira las perillas, pulsa botones y secuencia en vivo directamente sobre la foto real.', 'Play & Test mode: turn knobs, press buttons, and sequence live directly on the real photo.')}
            </p>
          </div>
          <div className="chip-row" role="tablist" aria-label={t('Modo del simulador', 'Simulator mode')}>
            <button
              type="button"
              role="tab"
              aria-selected={simMode === 'learn'}
              className={`chip ${simMode === 'learn' ? 'active' : ''}`}
              onClick={() => setSimMode('learn')}
            >
              <Cpu size={13} /> {t('Aprender (botones)', 'Learn (buttons)')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={simMode === 'play'}
              className={`chip ${simMode === 'play' ? 'active' : ''}`}
              onClick={() => {
                stopHardwareDemo();
                setQuiz(null);
                setGuide(null);
                setSimMode('play');
              }}
            >
              <Zap size={13} /> {t('Usar / Testear', 'Play / Test')}
            </button>
          </div>
        </section>
      )}

      {!isSimPlay && (
      <section className="panel-tight" aria-label="Recetas guiadas">
        <span className="legend">Recetas guiadas · {synth.name}</span>
        <div className="chip-row">{recipes.map((item, index) => <button key={item.title} type="button"
          className={`chip ${guide?.recipe === index ? 'active' : ''}`}
          onClick={() => { setQuiz(null); setGuide({ recipe: index, step: 0 }); setSelectedControlId(item.steps[0].controlId); }}>
          {item.title}
        </button>)}</div>
        {guide && recipe && guidedStep && <div aria-live="polite">
          <p className="legend">{recipe.title} · Paso {guide.step + 1} / {recipe.steps.length}</p>
          <p>{guidedStep.instruction}</p>
          <p>Control resaltado: <strong>{synth.controls.find(c => c.id === guidedStep.controlId)?.label}</strong></p>
          <div className="chip-row">
            <button type="button" className="btn" disabled={guide.step === 0} onClick={() => {
              const step = guide.step - 1; setGuide({ ...guide, step }); setSelectedControlId(recipe.steps[step].controlId);
            }}>Anterior paso</button>
            <button type="button" className="btn btn-primary" onClick={() => {
              if (guide.step === recipe.steps.length - 1) { setGuide(null); return; }
              const step = guide.step + 1; setGuide({ ...guide, step }); setSelectedControlId(recipe.steps[step].controlId);
            }}>{guide.step === recipe.steps.length - 1 ? 'Terminar receta' : 'Siguiente paso'}</button>
            <button type="button" className="btn" onClick={() => setGuide(null)}>Cerrar guía</button>
          </div>
        </div>}
      </section>
      )}

      {!isSimPlay && (
      <section className="panel-tight" aria-label="Quiz de la máquina">
        <div className="chip-row">
          <button type="button" className="btn btn-primary" onClick={() => {
            stopHardwareDemo();
            setGuide(null);
            setQuiz({ ids: [...synth.controls].sort(() => Math.random() - 0.5).slice(0, 5).map(c => c.id), index: 0, score: 0, answer: null });
          }}>{quiz ? 'Reiniciar Quiz' : 'Modo Quiz'}</button>
          {quiz && <button type="button" className="btn" onClick={() => setQuiz(null)}>Salir del Quiz</button>}
        </div>
        {quiz && <div aria-live="polite">
          {quizTarget ? <>
            <p className="legend">Pregunta {quiz.index + 1} / {quiz.ids.length} · {quiz.score} aciertos</p>
            <p>Encuentra el control que cumple esta función: <strong>{quizTarget.summary}</strong></p>
            <p>Responde directamente sobre la réplica.</p>
            {quiz.answer && <>
              <p>{quiz.answer === quizTarget.id ? '¡Correcto!' : `Incorrecto. La respuesta es ${quizTarget.label}.`} Verde: respuesta correcta. Rojo: selección incorrecta.</p>
              <button type="button" className="btn" onClick={() => setQuiz({ ...quiz, index: quiz.index + 1, answer: null })}>Continuar</button>
            </>}
          </> : <p>Puntuación final: {quiz.score} / {quiz.ids.length}. Puedes reiniciar para practicar otra ronda.</p>}
        </div>}
      </section>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.55fr) minmax(0, 1fr)',
          gap: 20,
          alignItems: 'start',
        }}
        className="hardware-split"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div
            className="panel-tight"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
              background: '#111111',
              color: '#F4F1EA',
              padding: '10px 14px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span className="live-pill">
                <span className="live-dot" />
                LIVE BENCH
              </span>
              <span className="mono" style={{ fontSize: 11, color: '#D8FF3E', fontWeight: 700 }}>
                {locale === 'en' ? DIMENSIONS[synth.id].en : DIMENSIONS[synth.id].es}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="mono" style={{ fontSize: 11, color: '#C8C3B8' }}>
                {isPoPlay
                  ? `${poCtrl.state.current + 1} · STEP ${String((poCtrl.playhead ?? 0) + 1).padStart(2, '0')}/16`
                  : isDigitaktPlay
                  ? `${digitaktCtrl.state.current} · STEP ${String(((digitaktCtrl.playhead ?? 0) % digitaktCtrl.state.patterns[digitaktCtrl.state.current].length) + 1).padStart(3, '0')}/${digitaktCtrl.state.patterns[digitaktCtrl.state.current].length}`
                  : `STEP ${String((isVolcaPlay ? (volcaCtrl.playhead ?? 0) : liveStep) + 1).padStart(2, '0')}/16`}
              </span>
              <button
                type="button"
                onClick={isPoPlay ? poCtrl.actions.play : isDigitaktPlay ? digitaktCtrl.actions.play : isVolcaPlay ? volcaCtrl.togglePlay : () => setBenchRunning((r) => !r)}
                className="live-pill"
                style={{ cursor: 'pointer' }}
              >
                {(isPoPlay ? poCtrl.state.playing : isDigitaktPlay ? digitaktCtrl.state.playing : isVolcaPlay ? volcaCtrl.state.playing : benchRunning) ? <Pause size={11} /> : <Play size={11} />}
                {isPoPlay ? `${poCtrl.state.bpm} BPM` : isDigitaktPlay ? `${digitaktCtrl.state.tempo.toFixed(1)} BPM` : isVolcaPlay ? `${volcaCtrl.state.tempo} BPM` : '128 BPM'}
              </button>
            </div>
          </div>

          {isPoPlay ? (
            <PocketOperatorBench imageUrl={synth.imageUrl} ctrl={poCtrl} />
          ) : isDigitaktPlay ? (
            <DigitaktInteractiveBench imageUrl={synth.imageUrl} ctrl={digitaktCtrl} />
          ) : isVolcaPlay ? (
            <VolcaDrumInteractiveBench imageUrl={synth.imageUrl} ctrl={volcaCtrl} />
          ) : (
            <RealMachineBench
              synth={synth}
              showControlLabels={!quiz}
              selectedId={quiz ? '' : guidedStep?.controlId ?? selectedControl.id}
              feedback={quiz?.answer && quizTarget ? { correctId: quizTarget.id, answerId: quiz.answer } : undefined}
              onSelect={quiz ? answerQuiz : setSelectedControlId}
              liveStep={liveStep}
              running={benchRunning}
            />
          )}

          <div
            className="sunken"
            style={{
              padding: '10px 14px',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <span className="legend">{t('Señal:', 'Signal:')}</span>
            {synth.signalFlow.map((step, i) => (
              <div key={step} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="mono" style={{ fontSize: 11.5, fontWeight: 600 }}>
                  {step}
                </span>
                {i < synth.signalFlow.length - 1 && <span style={{ fontWeight: 700 }}>→</span>}
              </div>
            ))}
          </div>
        </div>

        {isPoPlay ? (
          <PocketOperatorPanel ctrl={poCtrl} />
        ) : isDigitaktPlay ? (
          <DigitaktInspectorPanel ctrl={digitaktCtrl} />
        ) : isVolcaPlay ? (
          <VolcaDrumInspectorPanel ctrl={volcaCtrl} />
        ) : (
        <aside hidden={!!quiz} className="panel" style={{ display: quiz ? 'none' : 'flex', flexDirection: 'column', gap: 14, justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="badge" style={{ background: 'var(--acid)', color: '#111111', borderColor: '#111111' }}>
                {selectedControl.section}
              </span>
              <span className="mono" style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 700 }}>
                {String(selectedIdx + 1).padStart(2, '0')} / {String(synth.controls.length).padStart(2, '0')}
              </span>
            </div>

            <h2 className="h2" style={{ fontSize: 22 }}>
              {selectedControl.label}
            </h2>

            <button type="button" className="btn btn-primary" disabled={demoPlaying}
              onClick={async () => {
                setAudioError('');
                setDemoPlaying(true);
                try { await playHardwareDemo(selectedControl); }
                catch { setAudioError('No se pudo iniciar el audio. Inténtalo de nuevo.'); }
                finally { setDemoPlaying(false); }
              }}>
              <Play size={15} /> {demoPlaying ? 'Reproduciendo…' : 'Escuchar ejemplo'}
            </button>
            <small>Ejemplo sintetizado orientativo · primera mitad base, segunda con variación.</small>
            {audioError && <p role="alert">{audioError}</p>}
            <p style={{ margin: 0, fontSize: 14.5, fontWeight: 600 }}>{selectedControl.summary}</p>

            <div style={{ borderTop: '2px solid var(--line)', paddingTop: 12 }}>
              <div className="legend" style={{ marginBottom: 4 }}>
                {t('01 · Para qué sirve', '01 · What it does')}
              </div>
              <p style={{ margin: 0, fontSize: 14, color: 'var(--muted)' }}>
                {selectedControl.whatItDoes}
              </p>
            </div>

            <div style={{ borderTop: '1px dashed var(--line)', paddingTop: 12 }}>
              <div className="legend" style={{ marginBottom: 4 }}>
                {t('02 · Cómo usarlo', '02 · How to use it')}
              </div>
              <p style={{ margin: 0, fontSize: 14, color: 'var(--muted)' }}>
                {selectedControl.howToUse}
              </p>
            </div>

            {selectedControl.proTip && (
              <div
                style={{
                  padding: '10px 12px',
                  border: '2px solid #111111',
                  background: 'var(--acid)',
                  color: '#111111',
                  fontSize: 13.5,
                  fontWeight: 600,
                  display: 'flex',
                  gap: 8,
                  alignItems: 'flex-start',
                }}
              >
                <Lightbulb size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{selectedControl.proTip}</span>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', paddingTop: 10, borderTop: '2px solid var(--line)' }}>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  const prev = (selectedIdx - 1 + synth.controls.length) % synth.controls.length;
                  setSelectedControlId(synth.controls[prev].id);
                }}
              >
                <ChevronLeft size={15} /> {t('Anterior', 'Prev')}
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  const next = (selectedIdx + 1) % synth.controls.length;
                  setSelectedControlId(synth.controls[next].id);
                }}
              >
                {t('Siguiente', 'Next')} <ChevronRight size={15} />
              </button>
            </div>

            {synth.labPatch && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => onTryInLab(synth.labPatch!)}
              >
                <Sliders size={14} /> {t('Probar en Lab', 'Try in Lab')}
              </button>
            )}
          </div>
        </aside>
        )}
      </div>

      <section className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Cpu size={16} />
            <span className="legend">
              {t(`Índice completo de botones (${filteredControls.length})`, `Full button index (${filteredControls.length})`)}
            </span>
          </div>
          <div
            className="sunken"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '6px 12px',
              minWidth: 240,
            }}
          >
            <Search size={14} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('Buscar botón, cutoff, LFO, grid, slide...', 'Search button, cutoff, LFO, grid, slide...')}
              style={{
                border: 'none',
                background: 'transparent',
                outline: 'none',
                width: '100%',
                fontSize: 13.5,
              }}
            />
          </div>
        </div>

        <div className="chip-row">
          <button
            type="button"
            className={`chip ${activeSection === '__ALL__' ? 'active' : ''}`}
            onClick={() => setActiveSection('__ALL__')}
          >
            {t('Todas', 'All')}
          </button>
          {synth.sections.map((sec) => (
            <button
              key={sec}
              type="button"
              className={`chip ${activeSection === sec ? 'active' : ''}`}
              onClick={() => setActiveSection(sec)}
            >
              {sec}
            </button>
          ))}
        </div>

        <div className="grid-2" style={{ gap: 10 }}>
          {filteredControls.map((ctrl) => {
            const active = ctrl.id === selectedControl.id;
            return (
              <button
                key={ctrl.id}
                type="button"
                className="sunken"
                onClick={() => setSelectedControlId(ctrl.id)}
                style={{
                  textAlign: 'left',
                  padding: '12px 14px',
                  cursor: 'pointer',
                  background: active ? 'var(--acid)' : undefined,
                  color: active ? '#111111' : undefined,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="mono" style={{ fontSize: 13, fontWeight: 700 }}>
                    {ctrl.label}
                  </span>
                  <span className="mono" style={{ fontSize: 10.5, opacity: 0.78 }}>
                    {ctrl.section}
                  </span>
                </div>
                <span style={{ fontSize: 13.5, opacity: active ? 0.92 : 0.82 }}>{ctrl.summary}</span>
              </button>
            );
          })}
        </div>
      </section>

      {!!synth.softwareLinks?.length && <section className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 className="h3">{t('Software y descargas', 'Software and downloads')}</h2>
        {synth.softwareLinks.map(link => <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer"
          className="sunken" style={{ display: 'block', padding: 12, color: 'inherit' }}>
          <strong>{link.name}</strong>{link.badge && <span className="chip" style={{ marginLeft: 8 }}>{link.badge}</span>}
          <p style={{ margin: '6px 0 0', fontSize: 13 }}>{link.description}</p>
        </a>)}
      </section>}

      <div className="grid-2">
        <section className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Zap size={16} />
            <span className="legend">
              {t(`Atajos esenciales · ${synth.name}`, `Essential shortcuts · ${synth.name}`)}
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {synth.shortcuts.map((s) => (
              <div
                key={s.combo}
                className="sunken"
                style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}
              >
                <span
                  className="mono"
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    background: '#111111',
                    color: '#D8FF3E',
                    padding: '2px 7px',
                    width: 'fit-content',
                  }}
                >
                  {s.combo}
                </span>
                <span style={{ fontSize: 13.5, color: 'var(--muted)' }}>{s.action}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={16} />
            <span className="legend">{t('Recetas paso a paso', 'Step-by-step recipes')}</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {synth.recipes.map((r) => (
              <div key={r.title} className="sunken" style={{ padding: 14 }}>
                <h3 className="h3" style={{ fontSize: 15 }}>
                  {r.title}
                </h3>
                <p style={{ margin: '4px 0 8px', fontSize: 13, color: 'var(--muted)' }}>{r.goal}</p>
                <ol
                  style={{
                    margin: 0,
                    paddingLeft: 18,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                    fontSize: 13.5,
                  }}
                >
                  {r.steps.map((st, idx) => (
                    <li key={idx}>{st}</li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </section>
      </div>

      {synth.softwareLinks?.length ? (
        <section className="panel" aria-labelledby="hardware-software-heading" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Cpu size={16} />
            <span className="legend" id="hardware-software-heading">{t('Software y utilidades', 'Software & utilities')}</span>
          </div>
          <div className="grid-2" style={{ gap: 10 }}>
            {synth.softwareLinks.map((link) => (
              <a
                key={link.url}
                className="sunken"
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 6, color: 'inherit', textDecoration: 'none' }}
              >
                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <strong>{link.name}</strong>
                  {link.badge && <span className="badge">{link.badge}</span>}
                </span>
                <span style={{ fontSize: 13, color: 'var(--muted)' }}>{link.description}</span>
              </a>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
