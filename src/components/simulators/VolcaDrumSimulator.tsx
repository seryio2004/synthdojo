import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Circle, Play, RotateCcw, Sparkles, Square, Target, Volume2 } from 'lucide-react';
import { VolcaDrumAudioEngine } from '../../audio/volcaDrumEngine';
import { useI18n } from '../../core/i18n';
import {
  VOLCA_DRUM_MISSIONS,
  VOLCA_SELECT_PARAMS,
  createVolcaPreset,
  cycleLayerTarget,
  getActiveLayer,
  getSelectParamDisplay,
  handleStepPress,
  pressActStepButton,
  setLayerKnob,
  setPartSend,
  setSelectParamValue,
  setWaveguideParam,
  type VolcaDrumState,
  type VolcaMission,
  type VolcaPresetId,
  type VolcaSelectParam,
} from '../../core/volcaDrumState';
import { Knob } from '../Knob';
import './VolcaDrumSimulator.css';

const FUNC_STEP_LABELS: Record<number, string> = {
  7: 'CHOKE',
  8: 'RND LAY',
  9: 'RND PAT',
  10: 'MODEL',
  11: 'MOTION',
  12: 'CLR MOT',
  14: 'CLR P',
  15: 'CLR ALL',
};

const PARAM_SHORT_LABEL: Record<VolcaSelectParam, string> = {
  LEVEL: 'LVL',
  SRC: 'SRC',
  MOD_TYPE: 'MOD',
  EG_TYPE: 'EG',
  BIT: 'BIT',
  FOLD: 'FOLD',
  DRIVE: 'DRV',
  GAIN: 'GAIN',
  PAN: 'PAN',
};

export function VolcaDrumSimulator() {
  const { locale, t } = useI18n();
  const [state, setState] = useState<VolcaDrumState>(() => createVolcaPreset('techno'));
  const [playhead, setPlayhead] = useState<number | null>(null);
  const [activeMissionId, setActiveMissionId] = useState<string | null>(null);
  const engineRef = useRef<VolcaDrumAudioEngine | null>(null);
  const playheadRef = useRef<number | null>(null);
  playheadRef.current = playhead;

  const getEngine = useCallback(() => {
    if (!engineRef.current) {
      engineRef.current = new VolcaDrumAudioEngine();
    }
    return engineRef.current;
  }, []);

  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.syncState(state);
    }
  }, [state]);

  useEffect(() => {
    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const togglePlay = useCallback(() => {
    setState((prev) => {
      const nextPlaying = !prev.playing;
      const next: VolcaDrumState = {
        ...prev,
        playing: nextPlaying,
        recording: nextPlaying ? prev.recording : false,
        oledFlash: nextPlaying ? 'SEQ: PLAY' : 'SEQ: STOP',
      };
      const engine = getEngine();
      if (nextPlaying) {
        engine.start(next, (step) => setPlayhead(step));
      } else {
        engine.stop();
        setPlayhead(null);
      }
      return next;
    });
  }, [getEngine]);

  const selectAndTriggerPart = useCallback(
    (partIdx: number) => {
      setState((prev) => {
        if (prev.mode === 'MUTE') {
          const muted = !prev.parts[partIdx].muted;
          const parts = prev.parts.map((p, i) => (i === partIdx ? { ...p, muted } : p));
          return { ...prev, parts, oledFlash: `P${partIdx + 1} ${muted ? 'MUTED' : 'ACTIVE'}` };
        }
        const next: VolcaDrumState = {
          ...prev,
          selectedPart: partIdx,
          oledFlash: `PART ${partIdx + 1} · ${prev.parts[partIdx].name}`,
        };
        if (!prev.parts[partIdx].muted) {
          getEngine().triggerPartNow(prev.parts[partIdx], next, false);
        }
        return next;
      });
    },
    [getEngine],
  );

  // Keyboard shortcuts: Space (Play/Stop), Shift (FUNC), 1-6 (Trigger/Select Parts)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'Shift') {
        setState((prev) => (prev.funcLatched ? prev : { ...prev, funcLatched: true }));
      } else if (e.key >= '1' && e.key <= '6' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        selectAndTriggerPart(Number(e.key) - 1);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        setState((prev) => (prev.funcLatched ? { ...prev, funcLatched: false } : prev));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [togglePlay, selectAndTriggerPart]);

  const loadPreset = (presetId: VolcaPresetId) => {
    engineRef.current?.stop();
    setPlayhead(null);
    setState(createVolcaPreset(presetId));
  };

  const startMission = (mission: VolcaMission) => {
    loadPreset(mission.presetId);
    setActiveMissionId(mission.id);
  };

  const activeMission = useMemo(
    () => VOLCA_DRUM_MISSIONS.find((m) => m.id === activeMissionId) ?? null,
    [activeMissionId],
  );

  const missionProgress = useMemo(() => {
    if (!activeMission) return null;
    const checks = activeMission.steps.map((s) => s.check(state));
    const completed = checks.filter(Boolean).length;
    const firstPending = checks.findIndex((done) => !done);
    return { checks, completed, total: activeMission.steps.length, firstPending, allDone: completed === activeMission.steps.length };
  }, [activeMission, state]);

  const currentPart = state.parts[state.selectedPart];
  const activeLayer = getActiveLayer(state);
  const selectDisplay = getSelectParamDisplay(state);

  const onStepClick = (stepIdx: number) => {
    setState((prev) => {
      const result = handleStepPress(prev, stepIdx);
      if (result.triggerPart !== undefined) {
        getEngine().triggerPartNow(result.state.parts[result.triggerPart], result.state, false);
      }
      if (result.jumpToStep !== undefined && prev.playing) {
        getEngine().jumpToStep(result.jumpToStep);
      }
      return result.state;
    });
  };

  return (
    <div className="vd-sim-wrap">
      {/* Top Bar: Presets + Interactive Missions */}
      <div className="panel-tight vd-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className="legend">{t('Kit:', 'Kit:')}</span>
          {(
            [
              { id: 'techno', es: 'Techno 01', en: 'Techno 01' },
              { id: 'industrial', es: 'Industrial WG', en: 'Industrial WG' },
              { id: 'blank', es: 'Init vacío', en: 'Init Blank' },
            ] as const
          ).map((kit) => (
            <button
              key={kit.id}
              type="button"
              className={`chip ${state.presetId === kit.id ? 'active' : ''}`}
              onClick={() => {
                setActiveMissionId(null);
                loadPreset(kit.id);
              }}
            >
              {t(kit.es, kit.en)}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className="legend">
            <Target size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            {t('Misiones guiadas:', 'Guided missions:')}
          </span>
          {VOLCA_DRUM_MISSIONS.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`chip ${activeMissionId === m.id ? 'active' : ''}`}
              onClick={() => startMission(m)}
            >
              <Sparkles size={12} /> {locale === 'en' ? m.titleEn : m.titleEs}
            </button>
          ))}
          {activeMission && (
            <button type="button" className="btn btn-sm" onClick={() => setActiveMissionId(null)}>
              {t('Cerrar misión', 'Close mission')}
            </button>
          )}
        </div>
      </div>

      {/* Active Verified Mission Panel */}
      {activeMission && missionProgress && (
        <section className="panel-tight vd-mission-card" aria-live="polite">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div>
              <span className="legend" style={{ color: missionProgress.allDone ? 'var(--success)' : undefined }}>
                {missionProgress.allDone
                  ? t('¡Misión completada!', 'Mission complete!')
                  : t(
                      `Misión interactiva · ${missionProgress.completed}/${missionProgress.total} pasos verificados`,
                      `Interactive mission · ${missionProgress.completed}/${missionProgress.total} verified steps`,
                    )}
              </span>
              <p style={{ margin: '3px 0 0', fontSize: 13.5, color: 'var(--muted)' }}>
                {locale === 'en' ? activeMission.goalEn : activeMission.goalEs}
              </p>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => startMission(activeMission)}
            >
              <RotateCcw size={13} /> {t('Reiniciar misión', 'Reset mission')}
            </button>
          </div>
          <div className="vd-mission-steps">
            {activeMission.steps.map((step, idx) => {
              const done = missionProgress.checks[idx];
              const isCurrent = idx === missionProgress.firstPending;
              return (
                <div key={step.id} className={`vd-mission-step ${done ? 'done' : isCurrent ? 'current' : ''}`}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                    {done ? <CheckCircle2 size={15} color="var(--success)" /> : <Circle size={15} />}
                    <span className="mono" style={{ fontSize: 11 }}>
                      {t(`PASO ${idx + 1}`, `STEP ${idx + 1}`)} · {step.hintControl}
                    </span>
                  </div>
                  <span>{locale === 'en' ? step.en : step.es}</span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Korg Volca Drum Hardware Chassis */}
      <div className="vd-chassis" aria-label="Korg Volca Drum Simulator">
        <div className="vd-faceplate">
          {/* LEFT HALF: Synthesis (Black Panel) */}
          <div className="vd-left-half">
            <div className="vd-brand-bar">
              <div>
                <div className="vd-model-title">KORG volca drum</div>
                <div className="vd-model-sub">DIGITAL PERCUSSION SYNTHESIZER</div>
              </div>
              <button
                type="button"
                className="vd-hw-btn"
                onClick={() => getEngine().triggerPartNow(currentPart, state, false)}
                title={t('Disparar parte seleccionada', 'Trigger selected part')}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Volume2 size={12} /> TRIG P{state.selectedPart + 1}
                </span>
              </button>
            </div>

            {/* Simulated OLED Screen */}
            <div className="vd-oled" role="status" aria-label="Volca Drum OLED Display">
              <div className="vd-oled-top">
                <span>
                  P{state.selectedPart + 1}:{currentPart.name}
                </span>
                <span>LAY {state.layerTarget}</span>
                <span>WG:{state.waveguide.model}</span>
                <span>{state.motionEnabled ? 'MOT:ON' : 'MOT:OFF'}</span>
              </div>
              <div className="vd-oled-mid">
                <div className={`vd-oled-cell ${state.selectParam === 'SRC' ? 'active' : ''}`}>
                  <span className="vd-oled-cell-k">SRC</span>
                  <span className="vd-oled-cell-v">{activeLayer.src}</span>
                </div>
                <div className={`vd-oled-cell ${state.selectParam === 'MOD_TYPE' ? 'active' : ''}`}>
                  <span className="vd-oled-cell-k">MOD</span>
                  <span className="vd-oled-cell-v">{activeLayer.modType}</span>
                </div>
                <div className={`vd-oled-cell ${state.selectParam === 'EG_TYPE' ? 'active' : ''}`}>
                  <span className="vd-oled-cell-k">EG</span>
                  <span className="vd-oled-cell-v">{activeLayer.egType}</span>
                </div>
                <div className="vd-oled-cell">
                  <span className="vd-oled-cell-k">{selectDisplay.label}</span>
                  <span className="vd-oled-cell-v">{selectDisplay.valueText}</span>
                </div>
              </div>
              <div className="vd-oled-foot">
                <span>{state.oledFlash ?? `MODE: ${state.mode}`}</span>
                <span>
                  {state.tempo} BPM · SW {state.swing}%
                </span>
              </div>
            </div>

            {/* Synthesis Knobs (2 rows × 4) */}
            <div className="vd-knob-grid">
              <Knob
                label={state.selectParam === 'LEVEL' ? 'LEVEL / VAL' : `VAL (${PARAM_SHORT_LABEL[state.selectParam]})`}
                value={selectDisplay.numericValue}
                min={selectDisplay.min}
                max={selectDisplay.max}
                step={1}
                size={58}
                accentColor="#D4844A"
                format={() => selectDisplay.valueText}
                onChange={(v) => setState((prev) => setSelectParamValue(prev, v))}
              />
              <Knob
                label="MOD AMT"
                value={activeLayer.modAmount}
                min={0}
                max={100}
                step={1}
                defaultValue={0}
                size={58}
                accentColor="#D4844A"
                format={(v) => String(Math.round(v))}
                onChange={(v) => setState((prev) => setLayerKnob(prev, 'modAmount', v, playheadRef.current))}
              />
              <Knob
                label="MOD RATE"
                value={activeLayer.modRate}
                min={0}
                max={100}
                step={1}
                defaultValue={50}
                size={58}
                accentColor="#D4844A"
                format={(v) => String(Math.round(v))}
                onChange={(v) => setState((prev) => setLayerKnob(prev, 'modRate', v, playheadRef.current))}
              />
              <div className="vd-select-box">
                <span className="legend" style={{ fontSize: 10, color: '#a8a399' }}>
                  SELECT / PARAM
                </span>
                <div className="vd-param-pills">
                  {VOLCA_SELECT_PARAMS.map((param) => (
                    <button
                      key={param}
                      type="button"
                      className={`vd-param-pill ${state.selectParam === param ? 'active' : ''}`}
                      onClick={() => setState((prev) => ({ ...prev, selectParam: param, oledFlash: `PARAM: ${param}` }))}
                    >
                      {PARAM_SHORT_LABEL[param]}
                    </button>
                  ))}
                </div>
              </div>

              <Knob
                label="PITCH"
                value={activeLayer.pitch}
                min={0}
                max={100}
                step={1}
                defaultValue={45}
                size={58}
                accentColor="#D4844A"
                format={(v) => String(Math.round(v))}
                onChange={(v) => setState((prev) => setLayerKnob(prev, 'pitch', v, playheadRef.current))}
              />
              <Knob
                label="EG ATTACK"
                value={activeLayer.egAttack}
                min={0}
                max={100}
                step={1}
                defaultValue={0}
                size={58}
                accentColor="#D4844A"
                format={(v) => String(Math.round(v))}
                onChange={(v) => setState((prev) => setLayerKnob(prev, 'egAttack', v, playheadRef.current))}
              />
              <Knob
                label="EG RELEASE"
                value={activeLayer.egRelease}
                min={0}
                max={100}
                step={1}
                defaultValue={35}
                size={58}
                accentColor="#D4844A"
                format={(v) => String(Math.round(v))}
                onChange={(v) => setState((prev) => setLayerKnob(prev, 'egRelease', v, playheadRef.current))}
              />
              <Knob
                label="SEND → WG"
                value={currentPart.send}
                min={0}
                max={100}
                step={1}
                defaultValue={0}
                size={58}
                accentColor="#D8FF3E"
                format={(v) => `${Math.round(v)}%`}
                onChange={(v) => setState((prev) => setPartSend(prev, v, playheadRef.current))}
              />
            </div>

            {/* Layer & Mode Buttons */}
            <div className="vd-btn-row">
              <button
                type="button"
                className={`vd-hw-btn ${state.mode === 'EDIT_STEP' ? 'on' : ''}`}
                onClick={() =>
                  setState((prev) => ({
                    ...prev,
                    mode: prev.mode === 'EDIT_STEP' ? 'PLAY' : 'EDIT_STEP',
                    oledFlash: prev.mode === 'EDIT_STEP' ? 'MODE: PLAY' : 'MODE: EDIT STEP',
                  }))
                }
              >
                <span className={`vd-led-dot ${state.mode === 'EDIT_STEP' ? 'lit' : ''}`} />
                <span>EDIT / STEP</span>
                <span className="vd-hw-btn-sub">SEQ</span>
              </button>
              <button
                type="button"
                className={`vd-hw-btn ${state.mode === 'ACT_STEP' || state.mode === 'SLICE' ? 'on' : ''}`}
                onClick={() => setState((prev) => pressActStepButton(prev))}
              >
                <span className={`vd-led-dot ${state.mode === 'ACT_STEP' || state.mode === 'SLICE' ? 'lit' : ''}`} />
                <span>ACT. STEP</span>
                <span className="vd-hw-btn-sub">FUNC: SLICE</span>
              </button>
              <button
                type="button"
                className={`vd-hw-btn ${state.mode === 'ACCENT' ? 'on' : ''}`}
                onClick={() => setState((prev) => cycleLayerTarget(prev))}
              >
                <span className={`vd-led-dot ${state.mode === 'ACCENT' ? 'lit' : 'lit-acid'}`} />
                <span>LAYER {state.layerTarget}</span>
                <span className="vd-hw-btn-sub">FUNC: ACCENT</span>
              </button>
            </div>
          </div>

          {/* RIGHT HALF: Waveguide & Global (Gold Panel) */}
          <div className="vd-right-half">
            {/* Global Knobs */}
            <div className="vd-global-knobs">
              <Knob
                label="SWING"
                value={state.swing}
                min={50}
                max={75}
                step={1}
                defaultValue={50}
                size={56}
                accentColor="#111111"
                format={(v) => `${Math.round(v)}%`}
                onChange={(v) => setState((prev) => ({ ...prev, swing: Math.round(v), oledFlash: `SWING: ${Math.round(v)}%` }))}
              />
              <Knob
                label="TEMPO"
                value={state.tempo}
                min={40}
                max={240}
                step={1}
                defaultValue={128}
                size={56}
                accentColor="#111111"
                format={(v) => `${Math.round(v)}`}
                onChange={(v) => setState((prev) => ({ ...prev, tempo: Math.round(v), oledFlash: `TEMPO: ${Math.round(v)} BPM` }))}
              />
              <Knob
                label="VOLUME"
                value={state.volume}
                min={0}
                max={100}
                step={1}
                defaultValue={82}
                size={56}
                accentColor="#111111"
                format={(v) => `${Math.round(v)}%`}
                onChange={(v) => setState((prev) => ({ ...prev, volume: Math.round(v), oledFlash: `VOL: ${Math.round(v)}%` }))}
              />
            </div>

            {/* Waveguide Resonator */}
            <div className="vd-wg-section">
              <div className="vd-wg-header">
                <span>WAVE GUIDE RESONATOR</span>
                <span>{state.waveguide.model}</span>
              </div>
              <div className="vd-wg-triangle">
                <Knob
                  label="DECAY"
                  value={state.waveguide.decay}
                  min={0}
                  max={100}
                  step={1}
                  defaultValue={50}
                  size={58}
                  accentColor="#D8FF3E"
                  format={(v) => String(Math.round(v))}
                  onChange={(v) => setState((prev) => setWaveguideParam(prev, 'decay', v, playheadRef.current))}
                />
                <Knob
                  label="BODY"
                  value={state.waveguide.body}
                  min={0}
                  max={100}
                  step={1}
                  defaultValue={55}
                  size={58}
                  accentColor="#D8FF3E"
                  format={(v) => String(Math.round(v))}
                  onChange={(v) => setState((prev) => setWaveguideParam(prev, 'body', v, playheadRef.current))}
                />
                <Knob
                  label="TUNE"
                  value={state.waveguide.tune}
                  min={0}
                  max={100}
                  step={1}
                  defaultValue={50}
                  size={58}
                  accentColor="#D8FF3E"
                  format={(v) => String(Math.round(v))}
                  onChange={(v) => setState((prev) => setWaveguideParam(prev, 'tune', v, playheadRef.current))}
                />
              </div>
            </div>

            {/* Transport & FUNC Controls */}
            <div className="vd-btn-row">
              <button
                type="button"
                className={`vd-hw-btn ${state.mode === 'STEP_JUMP' ? 'on' : ''}`}
                onClick={() =>
                  setState((prev) => ({
                    ...prev,
                    mode: prev.mode === 'STEP_JUMP' ? 'PLAY' : 'STEP_JUMP',
                    oledFlash: prev.mode === 'STEP_JUMP' ? 'MODE: PLAY' : 'MODE: STEP JUMP',
                  }))
                }
              >
                <span className={`vd-led-dot ${state.mode === 'STEP_JUMP' ? 'lit' : ''}`} />
                <span>STEP JMP</span>
              </button>
              <button
                type="button"
                className={`vd-hw-btn ${state.mode === 'MUTE' ? 'on' : ''}`}
                onClick={() =>
                  setState((prev) => ({
                    ...prev,
                    mode: prev.mode === 'MUTE' ? 'PLAY' : 'MUTE',
                    oledFlash: prev.mode === 'MUTE' ? 'MODE: PLAY' : 'MODE: MUTE',
                  }))
                }
              >
                <span className={`vd-led-dot ${state.mode === 'MUTE' ? 'lit' : ''}`} />
                <span>MUTE</span>
              </button>
              <button
                type="button"
                className={`vd-hw-btn ${state.playing ? 'func-on' : ''}`}
                onClick={togglePlay}
              >
                {state.playing ? <Square size={12} /> : <Play size={12} />}
                <span>{state.playing ? 'STOP' : 'PLAY'}</span>
              </button>
              <button
                type="button"
                className={`vd-hw-btn ${state.recording ? 'rec-on' : ''}`}
                onClick={() =>
                  setState((prev) => ({
                    ...prev,
                    recording: !prev.recording,
                    oledFlash: !prev.recording ? 'MOTION REC ON' : 'MOTION REC OFF',
                  }))
                }
              >
                <span className={`vd-led-dot ${state.recording ? 'lit' : ''}`} />
                <span>REC</span>
              </button>
              <button
                type="button"
                className={`vd-hw-btn ${state.funcLatched ? 'func-on' : ''}`}
                aria-pressed={state.funcLatched}
                onClick={() =>
                  setState((prev) => ({
                    ...prev,
                    funcLatched: !prev.funcLatched,
                    oledFlash: !prev.funcLatched ? 'FUNC: SELECT COMBO' : 'FUNC OFF',
                  }))
                }
              >
                <span className={`vd-led-dot ${state.funcLatched ? 'lit-acid' : ''}`} />
                <span>FUNC</span>
                <span className="vd-hw-btn-sub">SHIFT</span>
              </button>
            </div>
          </div>
        </div>

        {/* BOTTOM CAPACITIVE RIBBON: 6 Parts + 16 Steps */}
        <div className="vd-ribbon">
          <div className="vd-parts-strip" role="group" aria-label={t('Partes 1 a 6', 'Parts 1 to 6')}>
            {state.parts.map((part, idx) => (
              <button
                key={part.id}
                type="button"
                className={`vd-part-pad ${state.selectedPart === idx ? 'selected' : ''} ${part.muted ? 'muted' : ''}`}
                onClick={() => selectAndTriggerPart(idx)}
              >
                <span className="vd-part-num">PART {idx + 1}</span>
                <span className="vd-part-name">{part.name}</span>
                <span className="vd-part-flags">
                  <span>{part.layers[0].src}</span>
                  {part.choke && <span>· CHK</span>}
                  {part.muted && <span>· MUTE</span>}
                </span>
              </button>
            ))}
          </div>

          <div className="vd-steps-grid" role="group" aria-label={t('Secuenciador de 16 pasos', '16-step sequencer')}>
            {currentPart.steps.map((step, idx) => {
              const isPlaying = playhead === idx;
              const isSkipped = !state.activeSteps[idx];
              const funcLabel = FUNC_STEP_LABELS[idx];
              const isFuncTarget = state.funcLatched && Boolean(funcLabel);
              const meta =
                state.mode === 'ACT_STEP'
                  ? isSkipped
                    ? 'SKIP'
                    : 'ACT'
                  : step.slice > 1
                    ? `×${step.slice}`
                    : step.accent
                      ? 'ACC'
                      : step.motion
                        ? 'MOT'
                        : '';

              return (
                <button
                  key={idx}
                  type="button"
                  className={[
                    'vd-step-key',
                    idx % 4 === 0 ? 'beat-start' : '',
                    step.active ? 'active' : '',
                    isPlaying ? 'playing' : '',
                    isSkipped ? 'skipped' : '',
                    isFuncTarget ? 'func-target' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  aria-pressed={step.active}
                  onClick={() => onStepClick(idx)}
                >
                  <span className={`vd-led-dot ${isPlaying ? 'lit-acid' : step.active ? 'lit' : ''}`} />
                  <span className="vd-step-num">{idx + 1}</span>
                  <span className="vd-step-meta">{meta}</span>
                  <span className="vd-step-func">{funcLabel ?? ''}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <p className="mono" style={{ margin: 0, fontSize: 11.5, color: 'var(--muted)' }}>
        {t(
          'Atajos: Espacio = Play/Stop · Teclas 1–6 = Disparar/seleccionar parte · Mantén Shift o pulsa FUNC para combos (FUNC + 9 RND LAY, FUNC + 11 MODEL, FUNC + ACT. STEP = SLICE).',
          'Shortcuts: Space = Play/Stop · Keys 1–6 = Trigger/select part · Hold Shift or click FUNC for combos (FUNC + 9 RND LAY, FUNC + 11 MODEL, FUNC + ACT. STEP = SLICE).',
        )}
      </p>
    </div>
  );
}
