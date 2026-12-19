import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import '../replicas/RealMachineBench.css';
import './VolcaDrumSimulator.css';
import { useWheel } from '../useWheel';

const SWEEP = 270;

function polar(r: number, deg: number, c: number) {
  const a = ((deg - 90) * Math.PI) / 180;
  return { x: c + r * Math.cos(a), y: c + r * Math.sin(a) };
}

type PhotoKnobProps = {
  cx: number;
  cy: number;
  label: string;
  value: number;
  min: number;
  max: number;
  defaultValue?: number;
  format?: (v: number) => string;
  accent?: string;
  onChange: (v: number) => void;
};

/**
 * Interactive rotary knob overlaid directly on top of a physical knob on the Volca Drum photo.
 * Drag vertically (or use mouse wheel / arrow keys) to turn it live.
 */
function PhotoKnob({
  cx,
  cy,
  label,
  value,
  min,
  max,
  defaultValue,
  format = (v) => String(Math.round(v)),
  accent = '#D8FF3E',
  onChange,
}: PhotoKnobProps) {
  const dragRef = useRef<{ startY: number; startNorm: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const norm = max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0;
  const angle = -SWEEP / 2 + norm * SWEEP;
  const c = 24;
  const arcR = 21;
  const start = polar(arcR, -SWEEP / 2, c);
  const end = polar(arcR, angle, c);
  const largeArc = norm * SWEEP > 180 ? 1 : 0;
  const p1 = polar(5, angle, c);
  const p2 = polar(17, angle, c);

  const commitNorm = (nextNorm: number) => {
    const clamped = Math.min(1, Math.max(0, nextNorm));
    const nextVal = Math.round(min + clamped * (max - min));
    if (nextVal !== value) onChange(nextVal);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startY: e.clientY, startNorm: norm };
    setDragging(true);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dy = dragRef.current.startY - e.clientY;
    const sensitivity = e.shiftKey ? 320 : 130;
    commitNorm(dragRef.current.startNorm + dy / sensitivity);
  };

  const onPointerUp = () => {
    dragRef.current = null;
    setDragging(false);
  };

  const wheelRef = useWheel<HTMLDivElement>((e) => {
    e.preventDefault();
    commitNorm(norm + (e.deltaY < 0 ? 0.05 : -0.05));
  });

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      commitNorm(norm + 0.05);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      commitNorm(norm - 0.05);
    }
  };

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={format(value)}
      className={`vd-photo-knob ${dragging ? 'dragging' : ''}`}
      style={{ left: `${cx}%`, top: `${cy}%` }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      ref={wheelRef}
      onKeyDown={onKeyDown}
      onDoubleClick={() => {
        if (defaultValue !== undefined) onChange(defaultValue);
      }}
    >
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <circle cx={c} cy={c} r={arcR} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="2.5" />
        {norm > 0.005 && (
          <path
            d={`M ${start.x} ${start.y} A ${arcR} ${arcR} 0 ${largeArc} 1 ${end.x} ${end.y}`}
            fill="none"
            stroke={accent}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        )}
        <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={accent} strokeWidth="3" strokeLinecap="round" />
      </svg>
      <span className="vd-photo-tooltip">
        {label}: {format(value)}
      </span>
    </div>
  );
}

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

export type VolcaDrumController = {
  state: VolcaDrumState;
  playhead: number | null;
  activeMission: VolcaMission | null;
  missionProgress: {
    checks: boolean[];
    completed: number;
    total: number;
    firstPending: number;
    allDone: boolean;
  } | null;
  setState: React.Dispatch<React.SetStateAction<VolcaDrumState>>;
  togglePlay: () => void;
  triggerSelectedPart: () => void;
  selectAndTriggerPart: (partIdx: number) => void;
  pressKey: (stepIdx: number) => void;
  toggleStepDirect: (stepIdx: number) => void;
  loadPreset: (presetId: VolcaPresetId) => void;
  startMission: (mission: VolcaMission) => void;
  closeMission: () => void;
  playheadRef: React.RefObject<number | null>;
};

export function useVolcaDrumSimulator(enabled: boolean): VolcaDrumController {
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

  // Stop audio when switching away from play mode or unmounting
  useEffect(() => {
    if (!enabled) {
      engineRef.current?.stop();
      setPlayhead(null);
      setState((prev) => (prev.playing ? { ...prev, playing: false, recording: false } : prev));
    }
  }, [enabled]);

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
          oledFlash: `P${partIdx + 1} ${prev.parts[partIdx].name}`,
        };
        if (!prev.parts[partIdx].muted) {
          getEngine().triggerPartNow(prev.parts[partIdx], next, false);
        }
        return next;
      });
    },
    [getEngine],
  );

  const triggerSelectedPart = useCallback(() => {
    setState((prev) => {
      const part = prev.parts[prev.selectedPart];
      if (!part.muted) {
        getEngine().triggerPartNow(part, prev, false);
      }
      return prev;
    });
  }, [getEngine]);

  const pressKey = useCallback(
    (stepIdx: number) => {
      setState((prev) => {
        // On real Volca Drum: in PLAY mode (and not FUNC), keys 1-6 select & trigger PARTS 1-6
        if (prev.mode === 'PLAY' && !prev.funcLatched && stepIdx < 6) {
          const next: VolcaDrumState = {
            ...prev,
            selectedPart: stepIdx,
            oledFlash: `P${stepIdx + 1} ${prev.parts[stepIdx].name}`,
          };
          if (!prev.parts[stepIdx].muted) {
            getEngine().triggerPartNow(prev.parts[stepIdx], next, false);
          }
          return next;
        }
        const result = handleStepPress(prev, stepIdx);
        if (result.triggerPart !== undefined) {
          getEngine().triggerPartNow(result.state.parts[result.triggerPart], result.state, false);
        }
        if (result.jumpToStep !== undefined && prev.playing) {
          getEngine().jumpToStep(result.jumpToStep);
        }
        return result.state;
      });
    },
    [getEngine],
  );

  const toggleStepDirect = useCallback((stepIdx: number) => {
    setState((prev) => {
      const next = handleStepPress({ ...prev, mode: 'EDIT_STEP', funcLatched: false }, stepIdx).state;
      return { ...next, mode: prev.mode, funcLatched: prev.funcLatched };
    });
  }, []);

  const loadPreset = useCallback((presetId: VolcaPresetId) => {
    engineRef.current?.stop();
    setPlayhead(null);
    setState(createVolcaPreset(presetId));
  }, []);

  const startMission = useCallback(
    (mission: VolcaMission) => {
      loadPreset(mission.presetId);
      setActiveMissionId(mission.id);
    },
    [loadPreset],
  );

  // Keyboard shortcuts when play mode is active
  useEffect(() => {
    if (!enabled) return;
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
  }, [enabled, togglePlay, selectAndTriggerPart]);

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

  return {
    state,
    playhead,
    activeMission,
    missionProgress,
    setState,
    togglePlay,
    triggerSelectedPart,
    selectAndTriggerPart,
    pressKey,
    toggleStepDirect,
    loadPreset,
    startMission,
    closeMission: () => setActiveMissionId(null),
    playheadRef,
  };
}

/**
 * Renders the EXACT real Korg Volca Drum photo inside `.machine-bench` with interactive
 * knobs, backlit buttons, live OLED display, and 16 capacitive touch keys + LED rail.
 */
export function VolcaDrumInteractiveBench({
  imageUrl,
  ctrl,
}: {
  imageUrl: string;
  ctrl: VolcaDrumController;
}) {
  const { t } = useI18n();
  const { state, playhead, setState, togglePlay, pressKey, toggleStepDirect, playheadRef } = ctrl;
  const currentPart = state.parts[state.selectedPart];
  const activeLayer = getActiveLayer(state);
  const selectDisplay = getSelectParamDisplay(state);
  const selectParamIdx = VOLCA_SELECT_PARAMS.indexOf(state.selectParam);

  return (
    <div className="machine-replica">
      <div className="machine-bench" data-synth="volca-drum">
        <img src={imageUrl} alt="Korg Volca Drum, vista cenital interactiva" />
        <div className="vd-overlay-hud">
          <span className="machine-camera">LIVE SIM</span>
          <span className="machine-angle">
            {state.funcLatched ? 'FUNC LATCHED' : `MODE: ${state.mode}`}
          </span>

          {/* LIVE OLED DISPLAY aligned right over the hardware screen */}
          <div className="vd-oled-overlay" aria-live="polite">
            <div className="vd-oled-line-top">
              <span>
                P{state.selectedPart + 1} LAY {state.layerTarget}
              </span>
              <span>{state.waveguide.model}</span>
            </div>
            <div className="vd-oled-line-mid">
              <span>SRC:{activeLayer.src}</span>
              <span>MOD:{activeLayer.modType}</span>
              <span>EG:{activeLayer.egType}</span>
            </div>
            <div className="vd-oled-line-bot">
              <span>{state.oledFlash ?? `${selectDisplay.label}:${selectDisplay.valueText}`}</span>
              <span>{state.tempo}</span>
            </div>
          </div>

          {/* 14 PHYSICAL ROTARY KNOBS overlaid in their exact positions on volca-drum.png */}
          <PhotoKnob
            cx={12.7}
            cy={34.8}
            label={state.selectParam === 'LEVEL' ? 'LEVEL/VALUE' : selectDisplay.label}
            value={selectDisplay.numericValue}
            min={selectDisplay.min}
            max={selectDisplay.max}
            format={() => selectDisplay.valueText}
            onChange={(v) => setState((prev) => setSelectParamValue(prev, v))}
          />
          <PhotoKnob
            cx={21.8}
            cy={34.8}
            label="MOD AMOUNT"
            value={activeLayer.modAmount}
            min={0}
            max={100}
            defaultValue={0}
            onChange={(v) => setState((prev) => setLayerKnob(prev, 'modAmount', v, playheadRef.current))}
          />
          <PhotoKnob
            cx={30.9}
            cy={34.8}
            label="MOD RATE"
            value={activeLayer.modRate}
            min={0}
            max={100}
            defaultValue={50}
            onChange={(v) => setState((prev) => setLayerKnob(prev, 'modRate', v, playheadRef.current))}
          />
          <PhotoKnob
            cx={40.0}
            cy={34.8}
            label="SELECT/PARAM"
            value={selectParamIdx}
            min={0}
            max={VOLCA_SELECT_PARAMS.length - 1}
            format={(v) => VOLCA_SELECT_PARAMS[Math.round(v)] ?? 'LEVEL'}
            onChange={(v) => {
              const nextParam = VOLCA_SELECT_PARAMS[Math.round(v)] ?? 'LEVEL';
              setState((prev) => ({ ...prev, selectParam: nextParam, oledFlash: `PARAM:${nextParam}` }));
            }}
          />

          <PhotoKnob
            cx={12.7}
            cy={45.2}
            label="PITCH"
            value={activeLayer.pitch}
            min={0}
            max={100}
            defaultValue={45}
            onChange={(v) => setState((prev) => setLayerKnob(prev, 'pitch', v, playheadRef.current))}
          />
          <PhotoKnob
            cx={21.8}
            cy={45.2}
            label="EG ATTACK"
            value={activeLayer.egAttack}
            min={0}
            max={100}
            defaultValue={0}
            onChange={(v) => setState((prev) => setLayerKnob(prev, 'egAttack', v, playheadRef.current))}
          />
          <PhotoKnob
            cx={30.9}
            cy={45.2}
            label="EG RELEASE"
            value={activeLayer.egRelease}
            min={0}
            max={100}
            defaultValue={35}
            onChange={(v) => setState((prev) => setLayerKnob(prev, 'egRelease', v, playheadRef.current))}
          />
          <PhotoKnob
            cx={40.0}
            cy={45.2}
            label="SEND → WG"
            value={currentPart.send}
            min={0}
            max={100}
            defaultValue={0}
            format={(v) => `${Math.round(v)}%`}
            onChange={(v) => setState((prev) => setPartSend(prev, v, playheadRef.current))}
          />

          {/* WAVEGUIDE TRIANGLE */}
          <PhotoKnob
            cx={55.8}
            cy={34.8}
            label="WG DECAY"
            value={state.waveguide.decay}
            min={0}
            max={100}
            defaultValue={50}
            onChange={(v) => setState((prev) => setWaveguideParam(prev, 'decay', v, playheadRef.current))}
          />
          <PhotoKnob
            cx={64.9}
            cy={34.8}
            label="WG BODY"
            value={state.waveguide.body}
            min={0}
            max={100}
            defaultValue={55}
            onChange={(v) => setState((prev) => setWaveguideParam(prev, 'body', v, playheadRef.current))}
          />
          <PhotoKnob
            cx={60.4}
            cy={45.2}
            label="WG TUNE"
            value={state.waveguide.tune}
            min={0}
            max={100}
            defaultValue={50}
            onChange={(v) => setState((prev) => setWaveguideParam(prev, 'tune', v, playheadRef.current))}
          />

          {/* GLOBAL KNOBS */}
          <PhotoKnob
            cx={76.2}
            cy={30.0}
            label="SWING"
            value={state.swing}
            min={50}
            max={75}
            defaultValue={50}
            format={(v) => `${Math.round(v)}%`}
            onChange={(v) => setState((prev) => ({ ...prev, swing: Math.round(v), oledFlash: `SWING:${Math.round(v)}%` }))}
          />
          <PhotoKnob
            cx={84.3}
            cy={30.0}
            label="TEMPO"
            value={state.tempo}
            min={40}
            max={240}
            defaultValue={128}
            format={(v) => `${Math.round(v)} BPM`}
            onChange={(v) => setState((prev) => ({ ...prev, tempo: Math.round(v), oledFlash: `BPM:${Math.round(v)}` }))}
          />
          <PhotoKnob
            cx={92.4}
            cy={30.0}
            label="VOLUME"
            value={state.volume}
            min={0}
            max={100}
            defaultValue={82}
            format={(v) => `${Math.round(v)}%`}
            onChange={(v) => setState((prev) => ({ ...prev, volume: Math.round(v), oledFlash: `VOL:${Math.round(v)}%` }))}
          />

          {/* 8 PHYSICAL TACTILE BUTTONS aligned directly on the photo */}
          <button
            type="button"
            className={`vd-photo-btn ${state.mode === 'EDIT_STEP' ? 'lit' : ''}`}
            style={{ left: '18.6%' }}
            aria-label="EDIT / STEP"
            aria-pressed={state.mode === 'EDIT_STEP'}
            onClick={() =>
              setState((prev) => ({
                ...prev,
                mode: prev.mode === 'EDIT_STEP' ? 'PLAY' : 'EDIT_STEP',
                oledFlash: prev.mode === 'EDIT_STEP' ? 'MODE:PLAY' : 'EDIT STEP',
              }))
            }
          >
            <span className="vd-photo-tooltip">EDIT / STEP</span>
          </button>

          <button
            type="button"
            className={`vd-photo-btn ${state.mode === 'ACT_STEP' || state.mode === 'SLICE' ? 'lit' : ''}`}
            style={{ left: '27.6%' }}
            aria-label="ACT. STEP / SLICE"
            aria-pressed={state.mode === 'ACT_STEP' || state.mode === 'SLICE'}
            onClick={() => setState((prev) => pressActStepButton(prev))}
          >
            <span className="vd-photo-tooltip">{state.funcLatched ? 'SLICE (FUNC)' : 'ACT. STEP'}</span>
          </button>

          <button
            type="button"
            className={`vd-photo-btn ${state.mode === 'ACCENT' ? 'lit' : ''}`}
            style={{ left: '36.7%' }}
            aria-label="LAYER 1/2 / ACCENT"
            onClick={() => setState((prev) => cycleLayerTarget(prev))}
          >
            <span className="vd-photo-tooltip">
              {state.funcLatched ? 'ACCENT (FUNC)' : `LAYER ${state.layerTarget}`}
            </span>
          </button>

          <button
            type="button"
            className={`vd-photo-btn ${state.mode === 'STEP_JUMP' ? 'lit' : ''}`}
            style={{ left: '52.5%' }}
            aria-label="STEP JUMP"
            aria-pressed={state.mode === 'STEP_JUMP'}
            onClick={() =>
              setState((prev) => ({
                ...prev,
                mode: prev.mode === 'STEP_JUMP' ? 'PLAY' : 'STEP_JUMP',
                oledFlash: prev.mode === 'STEP_JUMP' ? 'MODE:PLAY' : 'STEP JUMP',
              }))
            }
          >
            <span className="vd-photo-tooltip">STEP JUMP</span>
          </button>

          <button
            type="button"
            className={`vd-photo-btn ${state.mode === 'MUTE' ? 'lit' : ''}`}
            style={{ left: '61.6%' }}
            aria-label="MUTE"
            aria-pressed={state.mode === 'MUTE'}
            onClick={() =>
              setState((prev) => ({
                ...prev,
                mode: prev.mode === 'MUTE' ? 'PLAY' : 'MUTE',
                oledFlash: prev.mode === 'MUTE' ? 'MODE:PLAY' : 'MODE:MUTE',
              }))
            }
          >
            <span className="vd-photo-tooltip">MUTE</span>
          </button>

          <button
            type="button"
            className={`vd-photo-btn ${state.playing ? 'lit-acid' : ''}`}
            style={{ left: '70.7%' }}
            aria-label={state.playing ? 'STOP' : 'PLAY'}
            aria-pressed={state.playing}
            onClick={togglePlay}
          >
            <span className="vd-photo-tooltip">{state.playing ? 'STOP' : 'PLAY'}</span>
          </button>

          <button
            type="button"
            className={`vd-photo-btn ${state.recording ? 'lit' : ''}`}
            style={{ left: '79.8%' }}
            aria-label="REC (Motion Sequence)"
            aria-pressed={state.recording}
            onClick={() =>
              setState((prev) => ({
                ...prev,
                recording: !prev.recording,
                oledFlash: !prev.recording ? 'MOTION REC' : 'REC OFF',
              }))
            }
          >
            <span className="vd-photo-tooltip">REC (MOTION)</span>
          </button>

          <button
            type="button"
            className={`vd-photo-btn ${state.funcLatched ? 'lit-acid' : ''}`}
            style={{ left: '88.9%' }}
            aria-label="FUNC"
            aria-pressed={state.funcLatched}
            onClick={() =>
              setState((prev) => ({
                ...prev,
                funcLatched: !prev.funcLatched,
                oledFlash: !prev.funcLatched ? 'FUNC ON' : 'FUNC OFF',
              }))
            }
          >
            <span className="vd-photo-tooltip">FUNC (SHIFT)</span>
          </button>

          {/* 16 CAPACITIVE TOUCH KEYS (1-6 = Parts in PLAY mode, 1-16 = Steps/Combos) */}
          {Array.from({ length: 16 }, (_, idx) => {
            const x = 7.4 + ((92.5 - 7.4) * idx) / 15;
            const step = currentPart.steps[idx];
            const isPlayhead = playhead === idx;
            const isSelectedPart = state.mode === 'PLAY' && !state.funcLatched && idx === state.selectedPart;
            const isMutedPart = idx < 6 && state.parts[idx].muted && (state.mode === 'PLAY' || state.mode === 'MUTE');
            const isSkipped = !state.activeSteps[idx];
            const funcLabel = FUNC_STEP_LABELS[idx];
            const isFuncTarget = state.funcLatched && Boolean(funcLabel);

            const keyLedOn =
              state.mode === 'PLAY' && !state.funcLatched
                ? idx < 6
                  ? idx === state.selectedPart
                  : step.active
                : state.mode === 'ACT_STEP'
                  ? !isSkipped
                  : state.mode === 'MUTE'
                    ? idx < 6 && !state.parts[idx].muted
                    : step.active;

            const badge =
              isFuncTarget && funcLabel
                ? funcLabel
                : step.slice > 1
                  ? `×${step.slice}`
                  : step.accent
                    ? 'ACC'
                    : '';

            return (
              <button
                key={idx}
                type="button"
                className={[
                  'vd-photo-key',
                  isSelectedPart ? 'selected-part' : '',
                  isFuncTarget ? 'func-target' : '',
                  isSkipped && state.mode === 'ACT_STEP' ? 'skipped' : '',
                  isMutedPart ? 'muted' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                style={{ left: `${x}%` }}
                aria-label={
                  state.mode === 'PLAY' && !state.funcLatched && idx < 6
                    ? `PART ${idx + 1} (${state.parts[idx].name})`
                    : t(`Paso ${idx + 1}`, `Step ${idx + 1}`)
                }
                onClick={() => pressKey(idx)}
              >
                <span className={`vd-key-led ${isPlayhead ? 'playhead' : keyLedOn ? 'on' : ''}`} />
                {badge && <span className="vd-key-badge">{badge}</span>}
              </button>
            );
          })}

          {/* BOTTOM 16-LED SEQUENCER RAIL (direct step toggle even while in PLAY mode) */}
          {Array.from({ length: 16 }, (_, idx) => {
            const x = 7.4 + ((92.5 - 7.4) * idx) / 15;
            const step = currentPart.steps[idx];
            const isPlayhead = playhead === idx;
            const isSkipped = !state.activeSteps[idx];
            return (
              <button
                key={`rail-${idx}`}
                type="button"
                className="vd-rail-step"
                style={{ left: `${x}%` }}
                title={t(`Paso ${idx + 1} (clic para activar/desactivar)`, `Step ${idx + 1} (click to toggle)`)}
                aria-label={t(`Activar paso ${idx + 1}`, `Toggle step ${idx + 1}`)}
                aria-pressed={step.active}
                onClick={() => toggleStepDirect(idx)}
              >
                <span
                  className={[
                    'vd-rail-led',
                    isPlayhead ? 'playhead' : step.active ? 'active' : '',
                    isSkipped ? 'skipped' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/**
 * Right-hand panel for Play / Test mode (sits in the exact same column as the Manual card in Learn mode).
 */
export function VolcaDrumInspectorPanel({ ctrl }: { ctrl: VolcaDrumController }) {
  const { locale, t } = useI18n();
  const {
    state,
    activeMission,
    missionProgress,
    setState,
    togglePlay,
    triggerSelectedPart,
    loadPreset,
    startMission,
    closeMission,
  } = ctrl;
  const currentPart = state.parts[state.selectedPart];
  const activeLayer = getActiveLayer(state);
  const selectDisplay = getSelectParamDisplay(state);

  return (
    <aside className="panel vd-inspector">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span className="badge" style={{ background: 'var(--acid)', color: '#111111', borderColor: '#111111' }}>
          {t('MODO USAR / TESTEAR', 'PLAY & TEST MODE')}
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className="btn btn-sm btn-primary" onClick={togglePlay}>
            {state.playing ? <Square size={13} /> : <Play size={13} />}
            {state.playing ? 'STOP' : 'PLAY'}
          </button>
          <button type="button" className="btn btn-sm" onClick={triggerSelectedPart}>
            <Volume2 size={13} /> P{state.selectedPart + 1}
          </button>
        </div>
      </div>

      {/* Enlarged OLED Telemetry */}
      <div className="vd-inspector-oled">
        <div className="vd-inspector-oled-row" style={{ fontWeight: 700 }}>
          <span>
            PART {state.selectedPart + 1} · {currentPart.name}
          </span>
          <span>LAYER {state.layerTarget}</span>
        </div>
        <div className="vd-inspector-oled-row" style={{ color: '#ffd1a8' }}>
          <span>SRC: {activeLayer.src}</span>
          <span>MOD: {activeLayer.modType}</span>
          <span>EG: {activeLayer.egType}</span>
          <span>WG: {state.waveguide.model}</span>
        </div>
        <div className="vd-inspector-oled-row" style={{ borderTop: '1px solid rgba(255,141,82,0.28)', paddingTop: 5 }}>
          <span>{state.oledFlash ?? `${selectDisplay.label}: ${selectDisplay.valueText}`}</span>
          <span>
            {state.tempo} BPM · SW {state.swing}%
          </span>
        </div>
      </div>

      {/* Quick SELECT / PARAM picker (mirrors turning SELECT/PARAM knob) */}
      <div>
        <span className="legend">{t('SELECT / PARAM (edita con LEVEL/VALUE)', 'SELECT / PARAM (edit with LEVEL/VALUE)')}</span>
        <div className="vd-param-grid" style={{ marginTop: 6 }}>
          {VOLCA_SELECT_PARAMS.map((param) => (
            <button
              key={param}
              type="button"
              className={`chip ${state.selectParam === param ? 'active' : ''}`}
              style={{ justifyContent: 'center', fontSize: 11, padding: '4px 6px' }}
              onClick={() => setState((prev) => ({ ...prev, selectParam: param, oledFlash: `PARAM:${param}` }))}
            >
              {PARAM_SHORT_LABEL[param]}
            </button>
          ))}
        </div>
      </div>

      {/* Kit Presets */}
      <div>
        <span className="legend">{t('Kits de prueba', 'Test kits')}</span>
        <div className="chip-row" style={{ marginTop: 6 }}>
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
                closeMission();
                loadPreset(kit.id);
              }}
            >
              {t(kit.es, kit.en)}
            </button>
          ))}
        </div>
      </div>

      {/* Verified Guided Missions */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
          <span className="legend">
            <Target size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            {t('Misiones guiadas', 'Guided missions')}
          </span>
          {activeMission && (
            <button type="button" className="btn btn-sm" onClick={() => startMission(activeMission)}>
              <RotateCcw size={12} /> {t('Reiniciar', 'Reset')}
            </button>
          )}
        </div>
        <div className="chip-row">
          {VOLCA_DRUM_MISSIONS.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`chip ${activeMission?.id === m.id ? 'active' : ''}`}
              onClick={() => startMission(m)}
            >
              <Sparkles size={12} /> {locale === 'en' ? m.titleEn : m.titleEs}
            </button>
          ))}
        </div>

        {activeMission && missionProgress && (
          <div className="vd-mission-list" aria-live="polite">
            {activeMission.steps.map((step, idx) => {
              const done = missionProgress.checks[idx];
              const isCurrent = idx === missionProgress.firstPending;
              return (
                <div key={step.id} className={`vd-mission-item ${done ? 'done' : isCurrent ? 'current' : ''}`}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 700 }}>
                    {done ? <CheckCircle2 size={14} color="var(--success)" /> : <Circle size={14} />}
                    <span className="mono" style={{ fontSize: 11 }}>
                      {t(`PASO ${idx + 1}`, `STEP ${idx + 1}`)} · {step.hintControl}
                    </span>
                  </div>
                  <span>{locale === 'en' ? step.en : step.es}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <p className="mono" style={{ margin: 0, fontSize: 11, color: 'var(--muted)', lineHeight: 1.45 }}>
        {t(
          'Arrastra cualquier perilla sobre la foto (o rueda del ratón). Pulsa teclas 1–6 para partes, la fila LED inferior o EDIT/STEP para pasos, y FUNC (o Shift) para combos.',
          'Drag any knob directly on the photo (or mouse wheel). Click keys 1–6 for parts, the bottom LED rail or EDIT/STEP for steps, and FUNC (or Shift) for combos.',
        )}
      </p>
    </aside>
  );
}
