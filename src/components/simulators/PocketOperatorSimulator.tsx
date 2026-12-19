import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Circle, Mic, Play, RotateCcw, Square, Target, Usb } from 'lucide-react';
import { PocketOperatorEngine, type PoEngineCallbacks } from '../../audio/pocketOperatorEngine';
import { useI18n } from '../../core/i18n';
import { useMpd218Midi, type MpdMidiEvent } from '../../audio/useMpd218Midi';
import { padSlot } from '../../core/mpd218';
import {
  PO_BPM_PRESETS,
  PO_FX_NAMES,
  PO_MISSIONS,
  PO_MODELS,
  PO_MPD_BANK_B,
  PO_MPD_KNOBS,
  PO_SCALES,
  PO_STYLE_NAMES,
  advanceChain,
  clearFlash,
  createPoState,
  cycleBpm,
  holdStep,
  poKeyLabel,
  poModel,
  poPattern,
  poSoundDef,
  pressKey,
  pressModeButton,
  selectPatternDirect,
  selectSoundDirect,
  setBpmDirect,
  setPunchFx,
  setVolumeDirect,
  toggleLiveRec,
  togglePlay,
  toggleWrite,
  turnKnob,
  turnKnobOnStep,
  type PoKnob,
  type PoMode,
  type PoModelId,
  type PoState,
} from '../../core/pocketOperatorState';
import '../replicas/RealMachineBench.css';
import './PocketOperatorSimulator.css';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

// ---------------------------------------------------------------------------
// Controlador
// ---------------------------------------------------------------------------

export type PocketOperatorController = {
  state: PoState;
  playhead: number | null;
  flashes: React.RefObject<number[]>;
  recording: boolean;
  recLevel: number;
  recError: string | null;
  actions: {
    key: (k: number) => void;
    holdKey: (k: number) => void;
    mode: (m: Exclude<PoMode, null>) => void;
    bpmClick: () => void;
    play: () => void;
    write: () => void;
    liveRec: () => void;
    knob: (which: PoKnob, value: number) => void;
    reset: () => void;
    selectSound: (i: number) => void;
    /** Aplica cualquier acción pura con el paso que suena (controladores externos). */
    run: (fn: (s: PoState, playStep: number | null) => PoState) => void;
  };
};

export function usePocketOperatorSimulator(enabled: boolean, modelId: PoModelId): PocketOperatorController {
  const [state, setRaw] = useState<PoState>(() => createPoState(modelId));
  const ref = useRef(state);
  const [playhead, setPlayhead] = useState<number | null>(null);
  const playheadRef = useRef<number | null>(null);
  const flashes = useRef<number[]>(Array(16).fill(0));
  const engineRef = useRef<PocketOperatorEngine | null>(null);
  const [recording, setRecording] = useState(false);
  const [recLevel, setRecLevel] = useState(0);
  const [recError, setRecError] = useState<string | null>(null);
  const stopRec = useRef<(() => void) | null>(null);
  const chainTimer = useRef<number | null>(null);
  const [, force] = useState(0);

  const engine = useCallback(() => {
    if (!engineRef.current) engineRef.current = new PocketOperatorEngine();
    return engineRef.current;
  }, []);

  const commit = useCallback((next: PoState) => {
    ref.current = next;
    setRaw(next);
    engineRef.current?.sync(next);
  }, []);
  const dispatch = useCallback((fn: (s: PoState) => PoState) => commit(fn(ref.current)), [commit]);

  const callbacks = useMemo<PoEngineCallbacks>(
    () => ({
      onStep: (s) => {
        playheadRef.current = s;
        setPlayhead(s);
      },
      onTrig: (t) => {
        flashes.current[t] = performance.now();
      },
      onPatternEnd: () => commit(advanceChain(ref.current)),
    }),
    [commit],
  );

  const stopAll = useCallback(() => {
    engineRef.current?.stop();
    playheadRef.current = null;
    setPlayhead(null);
  }, []);

  // Cambio de modelo: estado nuevo.
  useEffect(() => {
    stopAll();
    commit(createPoState(modelId));
  }, [modelId, commit, stopAll]);

  useEffect(() => {
    if (enabled) return;
    stopAll();
    if (ref.current.playing) commit({ ...ref.current, playing: false });
  }, [enabled, commit, stopAll]);

  useEffect(() => () => engineRef.current?.dispose(), []);

  // La LCD muestra cada mensaje un momento.
  useEffect(() => {
    if (!state.lcd && !state.digits) return;
    const id = window.setTimeout(() => commit(clearFlash(ref.current)), 1600);
    return () => window.clearTimeout(id);
  }, [state.lcd, state.digits, commit]);

  const finishRecording = useCallback(() => {
    stopRec.current?.();
    stopRec.current = null;
    setRecording(false);
    setRecLevel(0);
    if (ref.current.recordTarget !== null) {
      const slot = ref.current.recordTarget;
      commit({ ...ref.current, recordTarget: null, lcd: `SLOT ${slot + 1} GRABADO` });
    }
  }, [commit]);

  // RECORD + slot (PO-33/35): graba con el micrófono hasta volver a pulsar.
  useEffect(() => {
    if (state.recordTarget === null || stopRec.current) return;
    const slot = state.recordTarget;
    setRecError(null);
    engine()
      .recordSlot(state.model, slot, (lvl) => setRecLevel(lvl))
      .then((stop) => {
        stopRec.current = stop;
        setRecording(true);
        window.setTimeout(() => {
          if (stopRec.current === stop) finishRecording();
        }, 6000);
      })
      .catch((err: unknown) => {
        setRecError(err instanceof Error ? err.message : String(err));
        commit({ ...ref.current, recordTarget: null, lcd: 'SIN MICRÓFONO' });
      });
  }, [state.recordTarget, state.model, engine, commit, finishRecording]);

  const audition = useCallback(
    (s: PoState, plays: { track: number; key: number }[]) => {
      for (const p of plays) {
        flashes.current[p.track] = performance.now();
        engine().audition(s, p.track, p.key);
      }
      window.setTimeout(() => force((n) => n + 1), 140);
    },
    [engine],
  );

  const actions = useMemo<PocketOperatorController['actions']>(
    () => ({
      key: (k) => {
        if (stopRec.current) {
          finishRecording();
          return;
        }
        const prevMode = ref.current.mode;
        const r = pressKey(ref.current, k, playheadRef.current);
        commit(r.state);
        audition(r.state, r.play);
        if (prevMode === 'PATTERN' && r.state.mode === 'PATTERN') {
          // PATTERN se «suelta» solo tras una pausa (deja encadenar varias teclas).
          if (chainTimer.current) window.clearTimeout(chainTimer.current);
          chainTimer.current = window.setTimeout(() => {
            if (ref.current.mode === 'PATTERN') commit({ ...ref.current, mode: null, chainFresh: true });
          }, 1400);
        }
      },
      holdKey: (k) => dispatch((s) => holdStep(s, k)),
      mode: (m) => {
        if (m === 'SPECIAL' && stopRec.current) {
          finishRecording();
          commit({ ...ref.current, mode: null });
          return;
        }
        dispatch((s) => pressModeButton(s, m));
      },
      bpmClick: () => dispatch(cycleBpm),
      play: () => {
        const next = togglePlay(ref.current);
        commit(next);
        if (next.playing) engine().start(next, callbacks);
        else stopAll();
      },
      write: () => dispatch(toggleWrite),
      liveRec: () => dispatch(toggleLiveRec),
      knob: (which, value) => dispatch((s) => turnKnob(s, which, value, playheadRef.current)),
      run: (fn) => dispatch((s) => fn(s, playheadRef.current)),
      selectSound: (i) => {
        const r = pressKey({ ...ref.current, mode: 'SOUND' }, i, playheadRef.current);
        commit(r.state);
        audition(r.state, r.play);
      },
      reset: () => {
        stopAll();
        commit(createPoState(ref.current.model));
      },
    }),
    [audition, callbacks, commit, dispatch, engine, finishRecording, stopAll],
  );

  // Teclado del ordenador: 1–4/Q–R/A–F/Z–V = teclas 1–16 (rejilla 4×4), Espacio = PLAY.
  useEffect(() => {
    if (!enabled) return;
    const map = '1234qwerasdfzxcv';
    const down = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (e.code === 'Space') {
        e.preventDefault();
        actions.play();
        return;
      }
      const idx = map.indexOf(e.key.toLowerCase());
      if (idx >= 0) {
        e.preventDefault();
        actions.key(idx);
      }
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [enabled, actions]);

  return { state, playhead, flashes, recording, recLevel, recError, actions };
}

// ---------------------------------------------------------------------------
// LCD
// ---------------------------------------------------------------------------

const LCD_W = 316;
const LCD_H = 128;
const INK = '#141612';
const GHOST = 'rgba(20, 22, 18, 0.1)';

export function PoLcd({ s, playhead, flashes, recording, className }: { s: PoState; playhead: number | null; flashes: number[]; recording: boolean; className?: string }) {
  const model = poModel(s);
  const pattern = poPattern(s);
  const track = pattern.tracks[s.sound];
  const now = performance.now();
  const preset = PO_BPM_PRESETS.find((p) => p.bpm === s.bpm)?.name;
  const digits = s.digits ?? String(Math.round(s.bpm));
  const held = s.heldStep;
  const a = held !== null ? track.steps[held].a ?? track.a : track.a;
  const b = held !== null ? track.steps[held].b ?? track.b : track.b;
  const fxName = s.activeFx !== null ? PO_FX_NAMES[s.activeFx] : null;
  const message = s.lcd ?? (fxName ? `FX ${fxName}` : `${s.sound + 1} ${poSoundDef(s).name}`);

  return (
    <svg className={className} viewBox={`0 0 ${LCD_W} ${LCD_H}`} preserveAspectRatio="none" role="img" aria-label={`LCD ${model.code}: ${message}`}>
      <defs>
        <linearGradient id="po-lcd-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#cfd2c6" />
          <stop offset="100%" stopColor="#b6b9ad" />
        </linearGradient>
      </defs>
      <rect width={LCD_W} height={LCD_H} fill="url(#po-lcd-bg)" />
      <g fontFamily="'IBM Plex Mono', ui-monospace, monospace" fill={INK}>
        {/* Presets de tempo */}
        {PO_BPM_PRESETS.map((p, i) => (
          <text key={p.name} x={8} y={14 + i * 10} fontSize={8.5} fontWeight={700} fill={preset === p.name ? INK : GHOST}>
            {p.name}
          </text>
        ))}
        {/* Iconos de estado */}
        <text x={8} y={50} fontSize={11} fill={s.playing ? INK : GHOST}>▶</text>
        <rect x={21} y={41} width={11} height={11} fill={s.write ? INK : 'none'} stroke={s.write ? INK : GHOST} />
        <text x={23.5} y={50} fontSize={8.5} fontWeight={700} fill={s.write ? '#cfd2c6' : GHOST}>W</text>
        <text x={36} y={50} fontSize={10} fill={s.liveRec || recording ? INK : GHOST}>●</text>
        <text x={47} y={50} fontSize={8} fontWeight={700} fill={fxName ? INK : GHOST}>FX</text>

        {/* Dígitos grandes (BPM o valor) */}
        <text x={258} y={32} fontSize={28} fontWeight={700} textAnchor="end" letterSpacing={1}>
          {digits.slice(0, 4)}
        </text>
        <text x={262} y={14} fontSize={7} fontWeight={700} fill={s.digits ? GHOST : INK}>BPM</text>
        <text x={262} y={24} fontSize={7} fontWeight={700}>SY{s.sync}</text>

        {/* 16 sonidos (rejilla 4×4): parpadean al sonar */}
        {Array.from({ length: 16 }, (_, i) => {
          const col = i % 4;
          const row = Math.floor(i / 4);
          const lit = now - (flashes[i] ?? 0) < 130;
          const has = pattern.tracks[i].steps.some((st) => st.notes.length);
          const x = 110 + col * 17;
          const y = 10 + row * 13;
          return (
            <g key={i}>
              <rect x={x} y={y} width={14} height={10} fill={lit ? INK : has ? 'rgba(20,22,18,0.28)' : GHOST} stroke={i === s.sound ? INK : 'none'} strokeWidth={1.4} />
              {s.solo === i && <text x={x + 3.5} y={y + 8} fontSize={7} fill="#cfd2c6">S</text>}
            </g>
          );
        })}
        <text x={180} y={26} fontSize={9} fontWeight={700}>{model.code}</text>
        <text x={180} y={37} fontSize={8}>PTN {s.current + 1}{s.chain.length > 1 ? ` ⇢${s.chain.length}` : ''}</text>
        <text x={180} y={48} fontSize={8}>VOL {s.volume}</text>
        {model.special === 'key' || model.fxButton === 'style' ? (
          <text x={180} y={59} fontSize={7.5}>{NOTE_NAMES[s.keyRoot]} {PO_SCALES[s.scale].name} · {PO_STYLE_NAMES[s.style]}</text>
        ) : model.special === 'chord' ? (
          <text x={180} y={59} fontSize={7.5}>CHORD {s.chords.map((c) => c + 1).join('·')}</text>
        ) : model.special === 'glide' ? (
          <text x={180} y={59} fontSize={7.5} fill={s.glide ? INK : GHOST}>GLIDE</text>
        ) : s.swing > 0 ? (
          <text x={180} y={59} fontSize={7.5}>SWING {s.swing}</text>
        ) : null}

        {/* Knobs A/B */}
        {(['A', 'B'] as const).map((k, i) => {
          const v = k === 'A' ? a : b;
          const x = 272 + i * 20;
          return (
            <g key={k}>
              <rect x={x} y={42} width={12} height={44} fill="none" stroke={INK} strokeWidth={0.8} />
              <rect x={x} y={42 + 44 * (1 - v / 100)} width={12} height={44 * (v / 100)} fill={INK} />
              <circle cx={x + 6} cy={96} r={6} fill="none" stroke={INK} />
              <text x={x + 6} y={99} fontSize={8} fontWeight={700} textAnchor="middle">{k}</text>
            </g>
          );
        })}

        {/* Mensaje */}
        <text x={8} y={78} fontSize={11} fontWeight={700}>
          {message.length > 30 ? `${message.slice(0, 29)}…` : message}
        </text>

        {/* 16 pasos del sonido actual */}
        {track.steps.map((st, i) => {
          const isHead = playhead === i;
          const on = st.notes.length > 0;
          const x = 8 + i * 15.8;
          return (
            <g key={i}>
              <rect
                x={x}
                y={104}
                width={12}
                height={isHead ? 16 : 10}
                fill={on ? INK : GHOST}
                stroke={held === i ? INK : 'none'}
                strokeWidth={1.6}
                opacity={isHead && !on ? 0.55 : 1}
              />
              {isHead && on && <rect x={x + 3} y={106} width={6} height={6} fill="#cfd2c6" />}
              {st.accent && <rect x={x} y={100} width={12} height={2} fill={INK} />}
              {pattern.fx[i] !== null && <circle cx={x + 6} cy={124} r={1.6} fill={INK} />}
            </g>
          );
        })}
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Banco sobre la foto
// ---------------------------------------------------------------------------

/** Coordenadas (%) de la foto cuadrada 1024×1024 de los Pocket Operator. */
const COL_X = [36.43, 43.16, 49.9, 56.64, 63.48];
const ROW_Y = [51.46, 59.18, 66.99, 74.8, 82.52];
const KNOB_POS = [
  { x: 56.84, y: 51.27 },
  { x: 63.57, y: 51.27 },
];

function useLongPress(onShort: () => void, onLong?: () => void, ms = 420) {
  const timer = useRef<number | null>(null);
  const fired = useRef(false);
  const clear = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  };
  return {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      fired.current = false;
      if (!onLong) return;
      timer.current = window.setTimeout(() => {
        fired.current = true;
        onLong();
      }, ms);
    },
    onPointerUp: clear,
    onPointerLeave: clear,
    onContextMenu: (e: React.MouseEvent) => {
      if (!onLong) return;
      e.preventDefault();
      onLong();
    },
    onClick: () => {
      if (fired.current) {
        fired.current = false;
        return;
      }
      onShort();
    },
  };
}

function PoButton({ x, y, label, tip, held, color, onShort, onLong }: { x: number; y: number; label: string; tip: string; held?: boolean; color: string; onShort: () => void; onLong?: () => void }) {
  const handlers = useLongPress(onShort, onLong);
  return (
    <button
      type="button"
      className={`po-btn ${held ? 'is-held' : ''}`}
      style={{ left: `${x}%`, top: `${y}%`, ['--po-color' as string]: color }}
      aria-label={label}
      aria-pressed={held}
      {...handlers}
    >
      <span className="po-tip">{tip}</span>
    </button>
  );
}

function PoKey({ x, y, idx, label, tip, held, flash, color, onDown, onHold, holdable }: { x: number; y: number; idx: number; label: string; tip: string; held: boolean; flash: boolean; color: string; onDown: () => void; onHold: () => void; holdable: boolean }) {
  const timer = useRef<number | null>(null);
  const fired = useRef(false);
  return (
    <button
      type="button"
      className={`po-btn po-key ${held ? 'is-held' : ''} ${flash ? 'is-flash' : ''}`}
      style={{ left: `${x}%`, top: `${y}%`, ['--po-color' as string]: color }}
      aria-label={`${idx + 1} · ${label}`}
      onContextMenu={(e) => {
        e.preventDefault();
        if (holdable) onHold();
      }}
      onPointerDown={(e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        fired.current = false;
        if (!holdable) {
          onDown();
          fired.current = true;
          return;
        }
        timer.current = window.setTimeout(() => {
          fired.current = true;
          onHold();
        }, 420);
      }}
      onPointerUp={() => {
        if (timer.current !== null) window.clearTimeout(timer.current);
        timer.current = null;
        if (!fired.current) onDown();
        fired.current = true;
      }}
      onPointerLeave={() => {
        if (timer.current !== null) window.clearTimeout(timer.current);
        timer.current = null;
      }}
    >
      <span className="po-tip">{tip}</span>
    </button>
  );
}

function PoKnobCtl({ x, y, value, label, color, onChange }: { x: number; y: number; value: number; label: string; color: string; onChange: (v: number) => void }) {
  const drag = useRef<{ y: number; x: number; v: number } | null>(null);
  const [active, setActive] = useState(false);
  const angle = -150 + (value / 100) * 300;
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      className={`po-knob ${active ? 'active' : ''}`}
      style={{ left: `${x}%`, top: `${y}%`, ['--po-color' as string]: color }}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { y: e.clientY, x: e.clientX, v: value };
        setActive(true);
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        const range = e.shiftKey ? 500 : 160;
        const next = Math.round(Math.min(100, Math.max(0, drag.current.v + ((drag.current.y - e.clientY) + (e.clientX - drag.current.x)) * (100 / range))));
        if (next !== value) onChange(next);
      }}
      onPointerUp={() => {
        drag.current = null;
        setActive(false);
      }}
      onPointerCancel={() => {
        drag.current = null;
        setActive(false);
      }}
      onWheel={(e) => {
        e.preventDefault();
        onChange(Math.min(100, Math.max(0, value + (e.deltaY < 0 ? 2 : -2))));
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
          e.preventDefault();
          onChange(Math.min(100, value + 2));
        } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
          e.preventDefault();
          onChange(Math.max(0, value - 2));
        }
      }}
    >
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <circle cx={20} cy={20} r={19} fill="var(--po-color)" stroke="rgba(0,0,0,0.45)" strokeWidth={1} />
        <circle cx={20} cy={20} r={15.5} fill="url(#po-knob-shine)" />
        <g transform={`rotate(${angle} 20 20)`}>
          <rect x={17.2} y={3} width={5.6} height={34} rx={2.8} fill="rgba(0,0,0,0.42)" />
          <rect x={18.2} y={4} width={3.6} height={32} rx={1.8} fill="rgba(255,255,255,0.35)" />
        </g>
        <defs>
          <radialGradient id="po-knob-shine" cx="35%" cy="30%" r="75%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.45)" />
            <stop offset="60%" stopColor="rgba(255,255,255,0)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0.25)" />
          </radialGradient>
        </defs>
      </svg>
      <span className="po-tip">{label}: {value}</span>
    </div>
  );
}

export function PocketOperatorBench({ imageUrl, ctrl }: { imageUrl: string; ctrl: PocketOperatorController }) {
  const { t } = useI18n();
  const { state: s, playhead, flashes, recording, actions } = ctrl;
  const model = poModel(s);
  const track = poPattern(s).tracks[s.sound];
  const now = performance.now();
  const knobVal = (k: PoKnob) => (s.heldStep !== null ? track.steps[s.heldStep][k] ?? track[k] : track[k]);
  const color = model.color;
  const specialLabel = model.special === 'acc' ? 'ACC' : model.special.toUpperCase();
  const fxLabel = model.fxButton === 'style' ? 'STYLE' : 'FX';
  const writeHoldable = s.write && !s.liveRec && s.mode === null;

  const specialTip: Record<string, string> = {
    funct: t('FUNCT + tecla (en WRITE) = acento · FUNCT + knob B = swing', 'FUNCT + key (in WRITE) = accent · FUNCT + knob B = swing'),
    key: t('KEY + 1–12 = tonalidad · 13–16 = escala', 'KEY + 1–12 = key · 13–16 = scale'),
    chord: t('CHORD + teclas = progresión de acordes (una por compás)', 'CHORD + keys = chord progression (one per bar)'),
    solo: t('SOLO + tecla = deja sonar solo ese sonido', 'SOLO + key = play only that sound'),
    glide: t('GLIDE: portamento entre notas', 'GLIDE: portamento between notes'),
    acc: t('ACC + tecla (en WRITE) = acento · knob B = MORPH', 'ACC + key (in WRITE) = accent · knob B = MORPH'),
    record: t('RECORD + tecla = grabar el micrófono en ese slot (vuelve a pulsar para parar)', 'RECORD + key = record the mic into that slot (press again to stop)'),
  };

  const keyTip = (i: number) => {
    switch (s.mode) {
      case 'SOUND':
        return `SOUND ${i + 1}: ${model.sounds[i].name}`;
      case 'PATTERN':
        return s.write ? `COPY → ${i + 1}` : `PATTERN ${i + 1}`;
      case 'BPM':
        return `VOLUME ${i + 1}`;
      case 'FX':
        return model.fxButton === 'style' ? `STYLE ${PO_STYLE_NAMES[i]}` : `FX ${PO_FX_NAMES[i]}`;
      case 'SPECIAL':
        return model.special === 'key' ? (i < 12 ? `KEY ${NOTE_NAMES[i]}` : `SCALE ${PO_SCALES[i - 12].name}`) : model.special === 'record' ? `REC SLOT ${i + 1}` : model.special === 'solo' ? `SOLO ${model.sounds[i].name}` : `${specialLabel} ${i + 1}`;
      default:
        return s.write && !s.liveRec ? t(`Paso ${i + 1} (mantén = P-Lock)`, `Step ${i + 1} (hold = P-Lock)`) : poKeyLabel(s, i);
    }
  };

  return (
    <div className="machine-replica">
      <div className="machine-bench po-bench" data-synth="pocket-operator">
        <img src={imageUrl} alt={`Teenage Engineering ${model.code} ${model.name}`} draggable={false} />
        <div className="po-overlay">
          <span className="machine-camera">LIVE SIM</span>
          <PoLcd s={s} playhead={playhead} flashes={flashes.current} recording={recording} className="po-lcd" />

          {/* Fila superior */}
          <PoButton x={COL_X[0]} y={ROW_Y[0]} color={color} label="SOUND" tip={t('SOUND + tecla = elegir sonido', 'SOUND + key = choose sound')} held={s.mode === 'SOUND'} onShort={() => actions.mode('SOUND')} />
          <PoButton x={COL_X[1]} y={ROW_Y[0]} color={color} label="PATTERN" tip={s.write ? t('WRITE + PATTERN + tecla = copiar', 'WRITE + PATTERN + key = copy') : t('PATTERN + teclas = elegir/encadenar', 'PATTERN + keys = select/chain')} held={s.mode === 'PATTERN'} onShort={() => actions.mode('PATTERN')} />
          <PoButton
            x={COL_X[2]}
            y={ROW_Y[0]}
            color={color}
            label="BPM"
            tip={t('Clic = 80/120/140 · mantener = BPM + tecla (volumen) / knob A (tempo) / B (swing)', 'Click = 80/120/140 · hold = BPM + key (volume) / knob A (tempo) / B (swing)')}
            held={s.mode === 'BPM'}
            onShort={() => (s.mode === 'BPM' ? actions.mode('BPM') : actions.bpmClick())}
            onLong={() => actions.mode('BPM')}
          />
          <PoKnobCtl x={KNOB_POS[0].x} y={KNOB_POS[0].y} color={color} value={knobVal('a')} label={`A · ${model.knobA}`} onChange={(v) => actions.knob('a', v)} />
          <PoKnobCtl x={KNOB_POS[1].x} y={KNOB_POS[1].y} color={color} value={knobVal('b')} label={`B · ${model.knobB}`} onChange={(v) => actions.knob('b', v)} />

          {/* Teclas 1–16 */}
          {Array.from({ length: 16 }, (_, i) => {
            const lit = !model.keysPlayKit ? false : now - (flashes.current[i] ?? 0) < 120;
            return (
              <PoKey
                key={i}
                idx={i}
                x={COL_X[i % 4]}
                y={ROW_Y[1 + Math.floor(i / 4)]}
                color={color}
                label={keyTip(i)}
                tip={keyTip(i)}
                held={s.heldStep === i}
                flash={lit}
                holdable={writeHoldable}
                onDown={() => actions.key(i)}
                onHold={() => actions.holdKey(i)}
              />
            );
          })}

          {/* Columna derecha */}
          <PoButton x={COL_X[4]} y={ROW_Y[1]} color={color} label={specialLabel} tip={specialTip[model.special]} held={s.mode === 'SPECIAL' || (model.special === 'glide' && s.glide) || recording} onShort={() => actions.mode('SPECIAL')} />
          <PoButton
            x={COL_X[4]}
            y={ROW_Y[2]}
            color={color}
            label={fxLabel}
            tip={model.fxButton === 'style' ? t('STYLE + tecla = estilo de interpretación', 'STYLE + key = play style') : t('FX + tecla = Punch-in FX (16 = quitar). Con WRITE y PLAY se graba.', 'FX + key = Punch-in FX (16 = off). Recorded with WRITE + PLAY.')}
            held={s.mode === 'FX'}
            onShort={() => actions.mode('FX')}
          />
          <PoButton x={COL_X[4]} y={ROW_Y[3]} color={color} label="PLAY" tip={s.playing ? 'STOP' : 'PLAY'} held={s.playing} onShort={actions.play} />
          <PoButton
            x={COL_X[4]}
            y={ROW_Y[4]}
            color={color}
            label="WRITE"
            tip={t('Clic = WRITE (pasos) · mantener = grabación en vivo', 'Click = WRITE (steps) · hold = live recording')}
            held={s.write}
            onShort={actions.write}
            onLong={actions.liveRec}
          />
        </div>
      </div>
      <p className="po-hint mono">
        {t(
          'Los botones modificadores (SOUND, PATTERN, BPM, FX, especial) se quedan pulsados con un clic. Mantén BPM/WRITE (o clic derecho) para su segunda función. Teclado: 1–4 / Q–R / A–F / Z–V = teclas 1–16, Espacio = PLAY.',
          'Modifier buttons (SOUND, PATTERN, BPM, FX, special) latch with one click. Hold BPM/WRITE (or right-click) for their second function. Keyboard: 1–4 / Q–R / A–F / Z–V = keys 1–16, Space = PLAY.',
        )}
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Panel lateral
// ---------------------------------------------------------------------------

/** Akai MPD218 como controlador del Pocket Operator (pads, bancos y perillas). */
function MpdPort({ ctrl }: { ctrl: PocketOperatorController }) {
  const { t } = useI18n();
  const { actions, state: s } = ctrl;
  const heldA = useRef<number[]>([]);
  const heldFx = useRef<number | null>(null);
  const [last, setLast] = useState<string | null>(null);
  const model = poModel(s);

  const onEvent = (ev: MpdMidiEvent) => {
    if (ev.kind === 'unmapped') {
      setLast(`${ev.text} · ${t('sin asignar', 'unmapped')}`);
      return;
    }
    if (ev.kind === 'pad') {
      const slot = padSlot(ev.pad);
      if (ev.bank === 'A') {
        if (ev.on) {
          heldA.current = [...heldA.current.filter((x) => x !== slot), slot];
          actions.key(slot);
          setLast(`PAD A · ${t('tecla', 'key')} ${slot + 1}`);
        } else heldA.current = heldA.current.filter((x) => x !== slot);
        return;
      }
      if (ev.bank === 'B') {
        if (!ev.on) return;
        if (slot < 8) {
          const fn = PO_MPD_BANK_B[slot];
          if (fn === 'PLAY') actions.play();
          else if (fn === 'WRITE') actions.write();
          else if (fn === 'LIVE REC') actions.liveRec();
          else actions.mode(fn);
          setLast(`PAD B · ${fn === 'SPECIAL' ? model.special.toUpperCase() : fn === 'FX' && model.fxButton === 'style' ? 'STYLE' : fn}`);
        } else {
          actions.run((st) => selectPatternDirect(st, slot - 8));
          setLast(`PAD B · PATTERN ${slot - 7}`);
        }
        return;
      }
      // Pad Bank C: Punch-in FX mientras el pad está pulsado.
      if (ev.on) {
        heldFx.current = slot;
        actions.run((st, step) => setPunchFx(st, slot, step));
        setLast(`PAD C · ${model.fxButton === 'style' ? `STYLE ${PO_STYLE_NAMES[slot]}` : `FX ${PO_FX_NAMES[slot]}`}`);
      } else if (heldFx.current === slot) {
        heldFx.current = null;
        actions.run((st, step) => setPunchFx(st, null, step));
      }
      return;
    }
    const v = ev.value;
    const knob = PO_MPD_KNOBS[ev.knob];
    if (knob === 'A' || knob === 'B') {
      const which = knob === 'A' ? 'a' : 'b';
      const value = Math.round((v / 127) * 100);
      const step = heldA.current[0];
      if (step !== undefined && s.write) actions.run((st) => turnKnobOnStep(st, which, value, step));
      else actions.knob(which, value);
    } else if (knob === 'SOUND') actions.run((st) => selectSoundDirect(st, Math.round((v / 127) * 15)));
    else if (knob === 'PATTERN') actions.run((st) => selectPatternDirect(st, Math.round((v / 127) * 15)));
    else if (knob === 'BPM') actions.run((st) => setBpmDirect(st, 60 + (v / 127) * 140));
    else actions.run((st) => setVolumeDirect(st, 1 + Math.round((v / 127) * 15)));
    setLast(`K${ev.knob + 1} · ${knob} = ${v}`);
  };

  const mpd = useMpd218Midi(onEvent);

  return (
    <section className="po-mpd">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <span className="legend"><Usb size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />{t('Port Akai MPD218', 'Akai MPD218 port')}</span>
        {mpd.status === 'ready' ? (
          <span className={`po-mpd-status ${mpd.device ? 'is-on' : ''}`}>{mpd.device ?? t('MIDI listo · conecta el MPD218', 'MIDI ready · plug in the MPD218')}</span>
        ) : (
          <button type="button" className="btn btn-sm" onClick={() => void mpd.connect()} disabled={mpd.status === 'unavailable' || mpd.status === 'connecting'}>
            {mpd.status === 'unavailable' ? t('Web MIDI no disponible', 'Web MIDI unavailable') : t('Conectar MPD218', 'Connect MPD218')}
          </button>
        )}
      </div>
      {mpd.error && <small role="alert">{mpd.error}</small>}
      {last && <small className="mono po-mpd-last">{last}</small>}
      <table className="po-mpd-map mono">
        <tbody>
          <tr><th>PAD A</th><td>{t('Teclas 1–16 (pasos, notas, sonidos…). Mantén un pad en WRITE y gira K1/K2 = P-Lock', 'Keys 1–16 (steps, notes, sounds…). Hold a pad in WRITE and turn K1/K2 = P-Lock')}</td></tr>
          <tr><th>PAD B</th><td>{PO_MPD_BANK_B.map((b) => (b === 'SPECIAL' ? model.special.toUpperCase() : b === 'FX' && model.fxButton === 'style' ? 'STYLE' : b)).join(' · ')} · {t('fila 3–4: patrones 1–8', 'rows 3–4: patterns 1–8')}</td></tr>
          <tr><th>PAD C</th><td>{model.fxButton === 'style' ? t('16 estilos (STYLE + tecla)', '16 styles (STYLE + key)') : t('16 Punch-in FX mientras mantienes el pad (16 = quitar)', '16 Punch-in FX while you hold the pad (16 = off)')}</td></tr>
          <tr><th>K1–K6</th><td>A · B · SOUND · PATTERN · BPM · VOLUME</td></tr>
        </tbody>
      </table>
      <small>{t(
        'Usa el mapa de pads y perillas del groovebox MPD218 del Laboratorio (Aprender pads/perillas allí si tu MPD218 no usa el programa de fábrica).',
        'Uses the pad and knob map from the Lab’s MPD218 groovebox (run Learn pads/knobs there if your MPD218 is not on the factory program).',
      )}</small>
    </section>
  );
}

export function PocketOperatorPanel({ ctrl }: { ctrl: PocketOperatorController }) {
  const { locale, t } = useI18n();
  const { state: s, playhead, flashes, recording, recLevel, recError, actions } = ctrl;
  const model = poModel(s);
  const pattern = poPattern(s);
  const progress = PO_MISSIONS.map((m) => m.check(s));
  const firstPending = progress.findIndex((p) => !p);

  return (
    <aside className="panel po-panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span className="badge" style={{ background: 'var(--acid)', color: '#111', borderColor: '#111' }}>
          {t('MODO USAR / TESTEAR', 'PLAY & TEST MODE')} · {model.code}
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className="btn btn-sm btn-primary" onClick={actions.play}>
            {s.playing ? <Square size={13} /> : <Play size={13} />} {s.playing ? 'STOP' : 'PLAY'}
          </button>
          <button type="button" className="btn btn-sm" onClick={actions.reset}>
            <RotateCcw size={13} /> {t('Reiniciar', 'Reset')}
          </button>
        </div>
      </div>

      <PoLcd s={s} playhead={playhead} flashes={flashes.current} recording={recording} className="po-panel-lcd" />

      {recording && (
        <div className="po-rec mono">
          <Mic size={14} /> {t('Grabando slot', 'Recording slot')} {(s.recordTarget ?? 0) + 1}
          <span className="po-rec-meter"><span style={{ width: `${Math.min(100, recLevel * 140)}%` }} /></span>
          <span>{t('pulsa RECORD o una tecla para parar', 'press RECORD or a key to stop')}</span>
        </div>
      )}
      {recError && <small role="alert">{t('No se pudo abrir el micrófono:', 'Could not open the microphone:')} {recError}</small>}

      <MpdPort ctrl={ctrl} />

      <div>
        <span className="legend">{t('Sonidos (SOUND + tecla)', 'Sounds (SOUND + key)')}</span>
        <div className="po-sound-grid">
          {model.sounds.map((snd, i) => {
            const steps = pattern.tracks[i].steps.filter((st) => st.notes.length).length;
            return (
              <button
                key={i}
                type="button"
                className={`po-sound ${i === s.sound ? 'active' : ''} ${s.solo !== null && s.solo !== i ? 'muted' : ''}`}
                onClick={() => actions.selectSound(i)}
              >
                <strong>{i + 1}</strong>
                <span>{snd.name}</span>
                <em>{steps || ''}</em>
              </button>
            );
          })}
        </div>
      </div>

      <div className="po-facts mono">
        <span>{t('Patrón', 'Pattern')} {s.current + 1}{s.chain.length > 1 ? ` · ${t('cadena', 'chain')} ${s.chain.map((c) => c + 1).join('→')}` : ''}</span>
        <span>{s.bpm} BPM · {t('vol', 'vol')} {s.volume}/16{s.swing ? ` · swing ${s.swing}` : ''}</span>
        <span>A {model.knobA} · B {model.knobB}</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span className="legend">
          <Target size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
          {t('Misión: tu primer patrón', 'Mission: your first pattern')}
        </span>
        {PO_MISSIONS.map((m, i) => (
          <div key={m.id} className={`po-mission ${progress[i] ? 'done' : i === firstPending ? 'current' : ''}`}>
            {progress[i] ? <CheckCircle2 size={14} color="var(--success)" /> : <Circle size={14} />}
            <span>{locale === 'en' ? m.en : m.es}</span>
          </div>
        ))}
      </div>

      <details className="po-cheats">
        <summary className="legend">{t('Combos del Pocket Operator', 'Pocket Operator combos')}</summary>
        <ul className="mono">
          <li>SOUND + 1–16 → {t('sonido', 'sound')} · PATTERN + 1–16 (+…) → {t('patrón / cadena', 'pattern / chain')}</li>
          <li>WRITE → {t('pasos', 'steps')} · WRITE {t('mantenido', 'held')} + PLAY → {t('grabación en vivo y P-Locks con A/B', 'live rec and P-Locks with A/B')}</li>
          <li>WRITE + PATTERN + {t('tecla', 'key')} → {t('copiar patrón', 'copy pattern')}</li>
          <li>BPM → 80/120/140 · BPM + 1–16 → {t('volumen', 'volume')} · BPM + A/B → {t('tempo / swing', 'tempo / swing')}</li>
          {model.fxButton === 'fx' ? <li>FX + 1–15 → Punch-in FX · FX + 16 → {t('quitar', 'off')}</li> : <li>STYLE + 1–16 → {t('estilos', 'styles')} · KEY + 1–16 → {t('tonalidad/escala', 'key/scale')}</li>}
          {model.id === 'po-33' && <li>SOUND + A/B → TRIM ({t('inicio / duración', 'start / length')}) · RECORD + {t('tecla', 'key')} → {t('micrófono', 'mic')}</li>}
        </ul>
      </details>
    </aside>
  );
}

export { PO_MODELS };
