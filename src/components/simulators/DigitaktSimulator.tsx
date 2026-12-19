import { useWheel } from '../useWheel';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Circle, Play, RotateCcw, Sparkles, Square, Target } from 'lucide-react';
import { DigitaktAudioEngine, sampleOverview, type DigitaktEngineCallbacks } from '../../audio/digitaktEngine';
import { useI18n } from '../../core/i18n';
import {
  DIGITAKT_MISSIONS,
  DT_BANKS,
  DT_CONDITIONS,
  DT_LEN_VALUES,
  DT_LFO_DESTS,
  DT_PAGE_LAYOUT,
  DT_SAMPLES,
  DT_SEND_FX_LAYOUT,
  DT_TRACKS,
  activeTrackOf,
  advanceToPattern,
  chromaticNote,
  createDigitaktPreset,
  currentPattern,
  effectiveParam,
  getMenuItems,
  getScreen,
  holdTrigKey,
  isTrackMuted,
  noteName,
  pageCount,
  parsePatternKey,
  patternKey,
  pressArrow,
  pressKb,
  pressNo,
  pressPageButton,
  pressPageKey,
  pressPerform,
  pressPlay,
  pressPtn,
  pressRec,
  pressSamples,
  pressSettings,
  pressSong,
  pressStop,
  pressTempo,
  pressTrigKey,
  pressTrk,
  pressYes,
  resetEncoder,
  selectTrack,
  setFill,
  setFuncHeld,
  trackLength,
  turnEncoder,
  turnLevelData,
  type DigitaktState,
  type DtArrow,
  type DtMission,
  type DtPage,
  type DtPresetId,
} from '../../core/digitaktState';
import '../replicas/RealMachineBench.css';
import './DigitaktSimulator.css';

// ---------------------------------------------------------------------------
// Controlador (estado + motor de audio)
// ---------------------------------------------------------------------------

export type DigitaktController = {
  state: DigitaktState;
  playhead: number | null;
  lastTrig: React.RefObject<number[]>;
  activeMission: DtMission | null;
  missionProgress: { checks: boolean[]; completed: number; total: number; firstPending: number; allDone: boolean } | null;
  actions: {
    trigKey: (key: number) => void;
    holdKey: (key: number) => void;
    encoder: (slot: number, delta: number) => void;
    resetEncoder: (slot: number) => void;
    levelData: (delta: number) => void;
    mainVolume: (v: number) => void;
    page: (p: DtPage) => void;
    func: () => void;
    trk: () => void;
    ptn: () => void;
    kb: () => void;
    song: () => void;
    perform: () => void;
    settings: () => void;
    samples: () => void;
    tempo: () => void;
    rec: () => void;
    play: () => void;
    stop: () => void;
    yes: () => void;
    no: () => void;
    arrow: (dir: DtArrow) => void;
    pageKey: () => void;
    fill: (on: boolean) => void;
    selectTrack: (t: number) => void;
    loadPreset: (id: DtPresetId) => void;
    startMission: (m: DtMission) => void;
    closeMission: () => void;
  };
};

export function useDigitaktSimulator(enabled: boolean): DigitaktController {
  const [state, setStateRaw] = useState<DigitaktState>(() => createDigitaktPreset('techno'));
  const stateRef = useRef(state);
  const [playhead, setPlayhead] = useState<number | null>(null);
  const playheadRef = useRef<number | null>(null);
  const lastTrig = useRef<number[]>(Array(DT_TRACKS).fill(0));
  const engineRef = useRef<DigitaktAudioEngine | null>(null);
  const [missionId, setMissionId] = useState<string | null>(null);
  const [, forceRender] = useState(0);

  const engine = useCallback(() => {
    if (!engineRef.current) engineRef.current = new DigitaktAudioEngine();
    return engineRef.current;
  }, []);

  const commit = useCallback((next: DigitaktState) => {
    stateRef.current = next;
    setStateRaw(next);
    engineRef.current?.syncState(next);
  }, []);

  const dispatch = useCallback((fn: (s: DigitaktState) => DigitaktState) => commit(fn(stateRef.current)), [commit]);

  const callbacks = useMemo<DigitaktEngineCallbacks>(
    () => ({
      onStep: (step) => {
        playheadRef.current = step;
        setPlayhead(step);
      },
      onTrig: (t) => {
        lastTrig.current[t] = performance.now();
      },
      onPatternChange: (key) => {
        playheadRef.current = 0;
        commit(advanceToPattern(stateRef.current, key));
      },
    }),
    [commit],
  );

  // El mensaje emergente de la OLED desaparece solo, como en el hardware.
  useEffect(() => {
    if (!state.flash) return;
    const f = state.flash;
    const id = window.setTimeout(() => {
      if (stateRef.current.flash === f) commit({ ...stateRef.current, flash: null });
    }, 1500);
    return () => window.clearTimeout(id);
  }, [state.flash, commit]);

  useEffect(() => {
    if (enabled) return;
    engineRef.current?.stop();
    playheadRef.current = null;
    setPlayhead(null);
    if (stateRef.current.playing) commit({ ...stateRef.current, playing: false, paused: false, recMode: 'OFF' });
  }, [enabled, commit]);

  useEffect(
    () => () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    },
    [],
  );

  const audition = useCallback(
    (s: DigitaktState, a: { track: number; note?: number; velocity?: number; slice?: number; sample?: number }) => {
      lastTrig.current[a.track] = performance.now();
      engine().audition(s, a, s.heldStep);
      // Apaga el destello de la tecla aunque la secuencia esté parada.
      window.setTimeout(() => forceRender((n) => n + 1), 140);
    },
    [engine],
  );

  const actions = useMemo<DigitaktController['actions']>(() => {
    const play = () => {
      const r = pressPlay(stateRef.current, performance.now());
      commit(r.state);
      if (r.transport === 'start') engine().start(r.state, callbacks);
      else if (r.transport === 'resume') engine().start(r.state, callbacks, true);
      else if (r.transport === 'pause') engine().pause();
    };
    const stop = () => {
      const wasFunc = stateRef.current.funcHeld;
      commit(pressStop(stateRef.current));
      if (!wasFunc) {
        engineRef.current?.stop();
        playheadRef.current = null;
        setPlayhead(null);
      }
    };
    const loadPreset = (id: DtPresetId) => {
      engineRef.current?.stop();
      playheadRef.current = null;
      setPlayhead(null);
      commit(createDigitaktPreset(id));
    };
    return {
      trigKey: (key) => {
        const r = pressTrigKey(stateRef.current, key, playheadRef.current);
        commit(r.state);
        for (const a of r.auditions) audition(r.state, a);
        if (r.jumpPattern) {
          engine().jumpToPattern(r.jumpPattern);
          playheadRef.current = 0;
        }
      },
      holdKey: (key) => dispatch((s) => holdTrigKey(s, key)),
      encoder: (slot, delta) => dispatch((s) => turnEncoder(s, slot, delta, playheadRef.current)),
      resetEncoder: (slot) => dispatch((s) => resetEncoder(s, slot)),
      levelData: (delta) => dispatch((s) => turnLevelData(s, delta, playheadRef.current)),
      mainVolume: (v) => dispatch((s) => ({ ...s, mainVolume: Math.max(0, Math.min(100, Math.round(v))) })),
      page: (p) => dispatch((s) => pressPageButton(s, p)),
      func: () => dispatch((s) => setFuncHeld(s, !s.funcHeld)),
      trk: () => dispatch(pressTrk),
      ptn: () => dispatch(pressPtn),
      kb: () => dispatch(pressKb),
      song: () => dispatch(pressSong),
      perform: () => dispatch(pressPerform),
      settings: () => dispatch(pressSettings),
      samples: () => dispatch(pressSamples),
      tempo: () => dispatch((s) => pressTempo(s, performance.now())),
      rec: () => dispatch((s) => pressRec(s, performance.now())),
      play,
      stop,
      yes: () => {
        const r = pressYes(stateRef.current);
        commit(r.state);
        if (r.audition) audition(r.state, r.audition);
      },
      no: () => dispatch(pressNo),
      arrow: (dir) => dispatch((s) => pressArrow(s, dir)),
      pageKey: () => dispatch(pressPageKey),
      fill: (on) => dispatch((s) => setFill(s, on)),
      selectTrack: (t) => {
        const next = selectTrack(stateRef.current, t);
        commit(next);
        audition(next, { track: t });
      },
      loadPreset,
      startMission: (m) => {
        loadPreset(m.presetId);
        setMissionId(m.id);
      },
      closeMission: () => setMissionId(null),
    };
  }, [audition, callbacks, commit, dispatch, engine]);

  // Atajos de teclado del ordenador
  useEffect(() => {
    if (!enabled) return;
    const keyMap = '12345678qwertyui';
    const isField = (t: EventTarget | null) =>
      t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement;
    const down = (e: KeyboardEvent) => {
      if (isField(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === 'Space') {
        e.preventDefault();
        actions.play();
      } else if (e.key === 'Shift') {
        if (!stateRef.current.funcHeld) dispatch((s) => setFuncHeld(s, true));
      } else if (e.key === 'Escape') {
        actions.no();
      } else if (e.key === 'Enter') {
        actions.yes();
      } else if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        actions.arrow(e.key.slice(5).toLowerCase() as DtArrow);
      } else if (!e.repeat) {
        const idx = keyMap.indexOf(e.key.toLowerCase());
        if (idx >= 0) actions.trigKey(idx);
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'Shift') dispatch((s) => setFuncHeld(s, false));
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [enabled, actions, dispatch]);

  const activeMission = useMemo(() => DIGITAKT_MISSIONS.find((m) => m.id === missionId) ?? null, [missionId]);
  const missionProgress = useMemo(() => {
    if (!activeMission) return null;
    const checks = activeMission.steps.map((st) => st.check(state));
    const completed = checks.filter(Boolean).length;
    return { checks, completed, total: checks.length, firstPending: checks.findIndex((c) => !c), allDone: completed === checks.length };
  }, [activeMission, state]);

  return { state, playhead, lastTrig, activeMission, missionProgress, actions };
}

// ---------------------------------------------------------------------------
// OLED (SVG a resolución fija, se escala igual en la foto y en el panel)
// ---------------------------------------------------------------------------

const OLED_W = 256;
const OLED_H = 134;
const FG = '#e6f0f4';
const DIM = '#5d6b72';

function polyline(points: [number, number][]): string {
  return points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
}

function lfoShape(wave: number, sph: number, x0: number, y0: number, w: number, h: number): string {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 64; i++) {
    const ph = ((i / 64) * 2 + sph / 128) % 1;
    let v: number;
    switch (wave) {
      case 0:
        v = ph < 0.25 ? ph * 4 : ph < 0.75 ? 2 - ph * 4 : ph * 4 - 4;
        break;
      case 1:
        v = Math.sin(2 * Math.PI * ph);
        break;
      case 2:
        v = ph < 0.5 ? 1 : -1;
        break;
      case 3:
        v = 1 - ph * 2;
        break;
      case 4:
        v = Math.exp(-ph * 5) * 2 - 1;
        break;
      case 5:
        v = (1 - ph) * 2 - 1;
        break;
      default: {
        const n = Math.floor((i / 64) * 2 * 8 + sph / 16);
        const x = Math.sin(n * 12.9898) * 43758.5453;
        v = (x - Math.floor(x)) * 2 - 1;
      }
    }
    pts.push([x0 + (i / 64) * w, y0 + h / 2 - (v * h) / 2]);
  }
  return polyline(pts);
}

function OledMiddle({ s, playhead }: { s: DigitaktState; playhead: number | null }) {
  const track = activeTrackOf(s);
  const pattern = currentPattern(s);
  const y0 = 24;
  const h = 54;
  const listMenu = s.menu === 'MACHINE' || s.menu === 'FILTER_MACHINE' || s.menu === 'SAMPLES' || s.menu === 'SETTINGS' || s.menu === 'SONG';

  if (listMenu) {
    const items = getMenuItems(s);
    const start = Math.max(0, Math.min(items.length - 5, s.menuCursor - 2));
    return (
      <g>
        {items.slice(start, start + 5).map((item, i) => {
          const idx = start + i;
          const sel = idx === s.menuCursor;
          return (
            <g key={item}>
              {sel && <rect x={4} y={y0 + i * 11 - 1} width={248} height={11} fill={FG} />}
              <text x={8} y={y0 + i * 11 + 8} fontSize={9} fill={sel ? '#000' : FG}>
                {item}
              </text>
            </g>
          );
        })}
      </g>
    );
  }

  if (s.menu === 'MIXER') {
    const offset = s.menuSub % 2 === 0 ? 0 : 8;
    return (
      <g>
        {Array.from({ length: 8 }, (_, i) => {
          const t = pattern.tracks[offset + i];
          const lvl = t.params['amp.vol'] / 127;
          const muted = isTrackMuted(s, offset + i);
          return (
            <g key={i}>
              <rect x={10 + i * 31} y={y0} width={12} height={h} fill="none" stroke={DIM} />
              <rect x={10 + i * 31} y={y0 + h * (1 - lvl)} width={12} height={h * lvl} fill={muted ? DIM : FG} />
              <text x={26 + i * 31} y={y0 + h} fontSize={7} fill={FG}>
                {offset + i + 1}
              </text>
            </g>
          );
        })}
      </g>
    );
  }

  if (s.menu === 'SCALE') {
    const len = s.menu && pattern.scaleMode === 'TRACK' ? track.length : pattern.length;
    return (
      <g>
        {Array.from({ length: 128 }, (_, i) => {
          const col = i % 16;
          const row = Math.floor(i / 16);
          return <rect key={i} x={8 + col * 15} y={y0 + row * 6.6} width={12} height={4.6} fill={i < len ? FG : 'none'} stroke={DIM} strokeWidth={0.5} />;
        })}
      </g>
    );
  }

  if (s.menu === 'TEMPO') {
    return (
      <text x={128} y={y0 + 38} fontSize={30} fill={FG} textAnchor="middle" fontWeight={700}>
        {s.tempo.toFixed(1)}
      </text>
    );
  }

  if (s.menu === 'SEND_FX') {
    const layout = DT_SEND_FX_LAYOUT[s.menuSub % DT_SEND_FX_LAYOUT.length];
    return (
      <g>
        <text x={128} y={y0 + 20} fontSize={16} fill={FG} textAnchor="middle" fontWeight={700}>
          {layout.name}
        </text>
        {DT_SEND_FX_LAYOUT.map((l, i) => (
          <rect key={l.name} x={92 + i * 20} y={y0 + 34} width={14} height={5} fill={i === s.menuSub % 4 ? FG : DIM} />
        ))}
      </g>
    );
  }

  if (s.menu === 'QUANTIZE' || s.menu === 'SEQUENCER' || s.menu === 'KB_SETUP') {
    const screen = getScreen(s);
    return (
      <text x={128} y={y0 + 34} fontSize={20} fill={FG} textAnchor="middle" fontWeight={700}>
        {screen.slots[0].label} {screen.slots[0].valueText}
      </text>
    );
  }

  const held = s.heldStep;
  const P = (id: string) => effectiveParam(track, held, id);

  switch (s.page) {
    case 'TRIG': {
      if (s.subpage % 2 === 1) {
        const len = Math.min(16, trackLength(pattern, s.activeTrack));
        return (
          <g>
            {Array.from({ length: 16 }, (_, i) => {
              const on = i < len && track.steps[i].trig;
              const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
              return <circle key={i} cx={128 + Math.cos(a) * 24} cy={y0 + 27 + Math.sin(a) * 24} r={3.4} fill={on ? FG : 'none'} stroke={i < len ? FG : DIM} strokeWidth={0.8} />;
            })}
            <text x={8} y={y0 + 12} fontSize={9} fill={FG}>
              {P('euc.on') ? 'EUCLID ON' : 'EUCLID OFF'}
            </text>
          </g>
        );
      }
      const base = s.viewPage * 16;
      const len = trackLength(pattern, s.activeTrack);
      const pos = playhead !== null ? playhead % len : -1;
      return (
        <g>
          <text x={8} y={y0 + 24} fontSize={22} fill={FG} fontWeight={700}>
            {noteName(60 + P('trig.note') + P('src.tune'))}
          </text>
          <text x={8} y={y0 + 36} fontSize={8} fill={FG}>
            VEL {P('trig.vel')} · {DT_CONDITIONS[P('trig.cond')]} · {P('trig.prob')}%
          </text>
          {Array.from({ length: 16 }, (_, i) => {
            const st = track.steps[base + i];
            const inLen = base + i < len;
            return (
              <rect
                key={i}
                x={104 + (i % 8) * 18}
                y={y0 + 6 + Math.floor(i / 8) * 18}
                width={14}
                height={14}
                fill={!inLen ? 'none' : st.trig ? FG : st.lock ? DIM : 'none'}
                stroke={base + i === pos ? '#ffffff' : inLen ? DIM : '#222'}
                strokeWidth={base + i === pos ? 2 : 0.8}
              />
            );
          })}
        </g>
      );
    }
    case 'SRC': {
      const samp = P('src.samp');
      const peaks = sampleOverview(samp, 120);
      const x0 = 8;
      const w = 240;
      const mid = y0 + h / 2;
      const grid = track.machine === 'GRID';
      const slice = P('src.slic');
      const regionStart = grid ? slice / 16 : 0;
      const regionLen = grid ? 1 / 16 : 1;
      const strt = regionStart + (P('src.strt') / 128) * regionLen;
      const end = strt + (P('src.len') / 127) * (regionStart + regionLen - strt);
      const loopOn = P('src.play') >= 2;
      const loopPt = strt + (P('src.loop') / 128) * (end - strt);
      return (
        <g>
          {peaks.map((pk, i) => {
            const x = x0 + (i / peaks.length) * w;
            const inRegion = i / peaks.length >= strt && i / peaks.length <= end;
            return <line key={i} x1={x} x2={x} y1={mid - pk * (h / 2 - 2)} y2={mid + pk * (h / 2 - 2)} stroke={inRegion ? FG : DIM} strokeWidth={1.4} />;
          })}
          {grid && Array.from({ length: 15 }, (_, i) => <line key={i} x1={x0 + ((i + 1) / 16) * w} x2={x0 + ((i + 1) / 16) * w} y1={y0} y2={y0 + h} stroke={DIM} strokeWidth={0.5} strokeDasharray="2 2" />)}
          <line x1={x0 + strt * w} x2={x0 + strt * w} y1={y0} y2={y0 + h} stroke="#fff" strokeWidth={1} />
          <line x1={x0 + end * w} x2={x0 + end * w} y1={y0} y2={y0 + h} stroke="#fff" strokeWidth={1} strokeDasharray="3 2" />
          {loopOn && <line x1={x0 + loopPt * w} x2={x0 + loopPt * w} y1={y0} y2={y0 + h} stroke="#fff" strokeWidth={1} strokeDasharray="1 2" />}
          <text x={x0} y={y0 + 7} fontSize={7.5} fill={FG}>
            {String(samp + 1).padStart(3, '0')} {DT_SAMPLES[samp]?.name}
          </text>
        </g>
      );
    }
    case 'FLTR': {
      if (s.subpage % 2 === 1) {
        const b = P('flt.base') / 127;
        const wdt = Math.min(1, b + P('flt.wdth') / 127);
        return (
          <g>
            <polyline
              points={polyline([
                [8, y0 + h],
                [8 + b * 240, y0 + h],
                [8 + b * 240 + 6, y0 + 8],
                [8 + wdt * 240 - 6, y0 + 8],
                [8 + wdt * 240, y0 + h],
                [248, y0 + h],
              ])}
              fill="none"
              stroke={FG}
              strokeWidth={1.4}
            />
          </g>
        );
      }
      const f = P('flt.freq') / 127;
      const reso = P('flt.reso') / 127;
      const type = P('flt.type') / 127;
      const pts: [number, number][] = [];
      for (let i = 0; i <= 80; i++) {
        const x = i / 80;
        const d = (x - f) * 8;
        const lp = 1 / (1 + Math.exp(d * 2)) + reso * Math.exp(-d * d * 6) * 0.9;
        const hp = 1 / (1 + Math.exp(-d * 2)) + reso * Math.exp(-d * d * 6) * 0.9;
        const bp = Math.exp(-d * d * 0.8) * (0.7 + reso);
        const mixV = track.filterMachine === 'MULTI' ? (type < 0.5 ? lp * (1 - type * 2) + bp * type * 2 : bp * (2 - type * 2) + hp * (type * 2 - 1)) : lp;
        pts.push([8 + x * 240, y0 + h - Math.min(1.6, mixV) * (h / 1.7)]);
      }
      return <polyline points={polyline(pts)} fill="none" stroke={FG} strokeWidth={1.4} />;
    }
    case 'AMP': {
      const atk = P('amp.atk') / 127;
      const hold = P('amp.hold') / 127;
      const dec = P('amp.dec') / 127;
      const sus = P('amp.sus') / 127;
      const rel = P('amp.rel') / 127;
      const adsr = P('amp.mode') === 1;
      const W = 240;
      const seg = W / 4;
      const pts: [number, number][] = adsr
        ? [
            [8, y0 + h],
            [8 + atk * seg, y0 + 4],
            [8 + atk * seg + dec * seg, y0 + 4 + (1 - sus) * (h - 4)],
            [8 + atk * seg + dec * seg + seg, y0 + 4 + (1 - sus) * (h - 4)],
            [8 + atk * seg + dec * seg + seg + rel * seg, y0 + h],
          ]
        : [
            [8, y0 + h],
            [8 + atk * seg, y0 + 4],
            [8 + atk * seg + hold * seg, y0 + 4],
            [8 + atk * seg + hold * seg + dec * seg * 1.6, y0 + h],
          ];
      const pan = P('amp.pan');
      return (
        <g>
          <polyline points={polyline(pts)} fill="none" stroke={FG} strokeWidth={1.4} />
          <text x={248} y={y0 + 8} fontSize={8} fill={FG} textAnchor="end">
            {adsr ? 'ADSR' : 'AHD'} · PAN {pan === 0 ? 'C' : pan < 0 ? `L${-pan}` : `R${pan}`}
          </text>
        </g>
      );
    }
    case 'FX': {
      const bars: [string, number][] = [
        ['BR', P('fx.br')],
        ['SRR', P('fx.srr')],
        ['OVR', P('fx.ovr')],
        ['CHR', P('fx.chr')],
        ['DEL', P('fx.del')],
        ['REV', P('fx.rev')],
      ];
      return (
        <g>
          {bars.map(([label, v], i) => (
            <g key={label}>
              <text x={8} y={y0 + 7 + i * 9} fontSize={7} fill={FG}>
                {label}
              </text>
              <rect x={30} y={y0 + 2 + i * 9} width={210} height={5} fill="none" stroke={DIM} strokeWidth={0.6} />
              <rect x={30} y={y0 + 2 + i * 9} width={(210 * v) / 127} height={5} fill={FG} />
            </g>
          ))}
        </g>
      );
    }
    case 'MOD': {
      const n = (s.subpage % 3) + 1;
      const wave = P(`lfo${n}.wave`);
      const dest = DT_LFO_DESTS[P(`lfo${n}.dest`)];
      return (
        <g>
          <line x1={8} x2={248} y1={y0 + h / 2} y2={y0 + h / 2} stroke={DIM} strokeWidth={0.5} />
          <polyline points={lfoShape(wave, P(`lfo${n}.sph`), 8, y0 + 4, 240, h - 8)} fill="none" stroke={FG} strokeWidth={1.4} />
          <text x={248} y={y0 + 8} fontSize={8} fill={FG} textAnchor="end">
            LFO{n} → {dest}
          </text>
        </g>
      );
    }
  }
}

export function DigitaktOled({ s, playhead, className }: { s: DigitaktState; playhead: number | null; className?: string }) {
  const screen = getScreen(s);
  const track = activeTrackOf(s);
  const pages = pageCount(s);
  return (
    <svg className={className} viewBox={`0 0 ${OLED_W} ${OLED_H}`} preserveAspectRatio="none" role="img" aria-label={`OLED ${screen.title}`}>
      <rect width={OLED_W} height={OLED_H} fill="#020405" />
      <g fontFamily="'JetBrains Mono', 'IBM Plex Mono', ui-monospace, monospace">
        {/* Cabecera */}
        <rect x={2} y={2} width={26} height={11} fill={FG} />
        <text x={15} y={10.5} fontSize={8.5} fill="#000" textAnchor="middle" fontWeight={700}>
          {s.current}
        </text>
        <text x={32} y={10.5} fontSize={9} fill={FG} fontWeight={700}>
          T{s.activeTrack + 1} {track.name}
        </text>
        <text x={254} y={10.5} fontSize={8.5} fill={FG} textAnchor="end">
          {s.recMode !== 'OFF' ? (s.recMode === 'LIVE' ? '● LIVE ' : '● ') : ''}
          {s.playing ? '▶' : s.paused ? '❚❚' : '■'} ♩{s.tempo.toFixed(1)}
        </text>
        <text x={4} y={21} fontSize={7.5} fill={FG} fontWeight={700}>
          {screen.title}
        </text>
        <text x={254} y={21} fontSize={7} fill={FG} textAnchor="end">
          {screen.subtitle}
          {!s.menu && pages > 1 ? ` · PG ${s.viewPage + 1}/${pages}` : ''}
          {s.queued ? ` · NEXT ${s.queued}` : ''}
          {s.perform ? ' · PERF' : ''}
        </text>

        <OledMiddle s={s} playhead={playhead} />

        {/* 8 parámetros A–H (dos filas, como los encoders) */}
        {screen.slots.map((slot, i) => {
          const col = i % 4;
          const row = Math.floor(i / 4);
          const x = 2 + col * 63.5;
          const y = 82 + row * 26;
          if (!slot.label) return <rect key={i} x={x} y={y} width={61} height={24} fill="none" stroke="#101518" />;
          return (
            <g key={i}>
              <rect x={x} y={y} width={61} height={24} fill={slot.locked ? FG : 'none'} stroke={slot.locked ? FG : '#1d2629'} />
              <text x={x + 3} y={y + 8.5} fontSize={7} fill={slot.locked ? '#000' : DIM}>
                {'ABCDEFGH'[i]} {slot.label}
              </text>
              <text x={x + 58} y={y + 20} fontSize={10} fill={slot.locked ? '#000' : FG} textAnchor="end" fontWeight={700}>
                {slot.valueText}
              </text>
              {slot.id && (
                <rect x={x + 3} y={y + 21} width={Math.max(0.5, slot.norm * 30)} height={1.5} fill={slot.locked ? '#000' : DIM} />
              )}
            </g>
          );
        })}

        {/* Mensaje emergente */}
        {s.flash && (
          <g>
            <rect x={20} y={40} width={216} height={22} fill="#020405" stroke={FG} strokeWidth={1.2} />
            <text x={128} y={55} fontSize={9.5} fill={FG} textAnchor="middle" fontWeight={700}>
              {s.flash.length > 34 ? `${s.flash.slice(0, 33)}…` : s.flash}
            </text>
          </g>
        )}
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Controles sobre la foto
// ---------------------------------------------------------------------------

const SWEEP = 270;
function polar(r: number, deg: number, c: number) {
  const a = ((deg - 90) * Math.PI) / 180;
  return { x: c + r * Math.cos(a), y: c + r * Math.sin(a) };
}

type EncoderProps = {
  cx: number;
  cy: number;
  label: string;
  valueText: string;
  norm: number;
  locked?: boolean;
  bipolar?: boolean;
  disabled?: boolean;
  /** Potenciómetro absoluto (Main Volume) en vez de encoder infinito. */
  absolute?: boolean;
  onDelta: (delta: number) => void;
  onReset?: () => void;
};

/** Encoder infinito: arrastra en vertical, rueda del ratón o flechas. Alt = saltos ×8, doble clic = reset. */
function PhotoEncoder({ cx, cy, label, valueText, norm, locked, bipolar, disabled, absolute, onDelta, onReset }: EncoderProps) {
  const drag = useRef<{ y: number; acc: number } | null>(null);
  const [active, setActive] = useState(false);
  const c = 24;
  const r = 21;
  const angle = -SWEEP / 2 + Math.max(0, Math.min(1, norm)) * SWEEP;
  const from = bipolar ? 0 : -SWEEP / 2;
  const a0 = Math.min(from, angle);
  const a1 = Math.max(from, angle);
  const p0 = polar(r, a0, c);
  const p1 = polar(r, a1, c);
  const large = a1 - a0 > 180 ? 1 : 0;
  const tick0 = polar(6, angle, c);
  const tick1 = polar(17, angle, c);
  const accent = locked ? '#ffd24a' : '#D8FF3E';

  const step = (e: { altKey: boolean }) => (e.altKey ? 8 : 1);
  const wheelRef = useWheel<HTMLDivElement>((e) => {
    if (disabled) return;
    e.preventDefault();
    onDelta((e.deltaY < 0 ? 1 : -1) * step(e) * (absolute ? 3 : 1));
  });

  return (
    <div
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-valuetext={valueText}
      aria-valuenow={Math.round(norm * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-disabled={disabled}
      className={`dt-encoder ${active ? 'active' : ''} ${disabled ? 'disabled' : ''}`}
      style={{ left: `${cx}%`, top: `${cy}%` }}
      onPointerDown={(e) => {
        if (disabled) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { y: e.clientY, acc: 0 };
        setActive(true);
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        const px = absolute ? 1.4 : 4;
        const total = (drag.current.y - e.clientY) / px;
        const whole = Math.trunc(total - drag.current.acc);
        if (whole !== 0) {
          drag.current.acc += whole;
          onDelta(whole * step(e));
        }
      }}
      onPointerUp={() => {
        drag.current = null;
        setActive(false);
      }}
      onPointerCancel={() => {
        drag.current = null;
        setActive(false);
      }}
      ref={wheelRef}
      onKeyDown={(e) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
          e.preventDefault();
          e.stopPropagation();
          onDelta(step(e));
        } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
          e.preventDefault();
          e.stopPropagation();
          onDelta(-step(e));
        }
      }}
      onDoubleClick={() => onReset?.()}
    >
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <circle cx={c} cy={c} r={r} fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="2.5" />
        {!disabled && Math.abs(a1 - a0) > 1 && (
          <path d={`M ${p0.x} ${p0.y} A ${r} ${r} 0 ${large} 1 ${p1.x} ${p1.y}`} fill="none" stroke={accent} strokeWidth="3.2" strokeLinecap="round" />
        )}
        {!disabled && <line x1={tick0.x} y1={tick0.y} x2={tick1.x} y2={tick1.y} stroke={accent} strokeWidth="3" strokeLinecap="round" />}
      </svg>
      <span className="dt-tooltip">
        {label}
        {valueText ? `: ${valueText}` : ''}
        {locked ? ' (P-LOCK)' : ''}
      </span>
    </div>
  );
}

type BtnProps = {
  cx: number;
  cy: number;
  w: number;
  h: number;
  label: string;
  tip: string;
  lit?: 'red' | 'green' | 'white' | 'orange' | 'yellow' | 'blink' | null;
  face?: string;
  onPress?: () => void;
  onPointerDown?: () => void;
  onPointerUp?: () => void;
};

function PhotoButton({ cx, cy, w, h, label, tip, lit, face, onPress, onPointerDown, onPointerUp }: BtnProps) {
  return (
    <button
      type="button"
      className={`dt-btn ${lit ? `lit-${lit}` : ''} ${face !== undefined ? 'has-face' : ''}`}
      style={{ left: `${cx}%`, top: `${cy}%`, width: `${w}%`, height: `${h}%` }}
      aria-label={label}
      aria-pressed={Boolean(lit)}
      onClick={onPress}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerUp}
    >
      {face !== undefined && <span className="dt-btn-face">{face}</span>}
      <span className="dt-tooltip">{tip}</span>
    </button>
  );
}

const ENC_X = [54.4, 66.4, 78.4, 90.4];
const ENC_Y = [24.1, 35.6];
const PAGE_X: Record<DtPage, number> = { TRIG: 54.3, SRC: 61.5, FLTR: 68.7, AMP: 76.0, FX: 83.3, MOD: 90.4 };
const PAGE_FUNC_LABEL: Record<DtPage, string> = { TRIG: 'QUANTIZE', SRC: 'MACHINE', FLTR: 'FILTER SETUP', AMP: 'SEQUENCER', FX: 'SEND FX', MOD: 'MIXER' };
const KEY_X = [22.2, 31.8, 41.3, 50.9, 60.4, 70.0, 79.6, 89.2];
const KEY_Y = [71.0, 81.3];
const LED_X = [85.2, 87.9, 90.6, 93.3];
const LED_Y = [53.3, 56.0];

type KeyLook = { color: 'off' | 'red' | 'dimred' | 'yellow' | 'green' | 'purple' | 'white' | 'dimwhite'; blink?: boolean; playhead?: boolean; badge?: string };

function keyLook(s: DigitaktState, key: number, playhead: number | null, lastTrig: number[], now: number): KeyLook {
  const pattern = currentPattern(s);
  if (s.modifier === 'BANK') return { color: key < 8 ? (key === parsePatternKey(s.current).bank ? 'red' : 'dimwhite') : 'off', badge: key < 8 ? DT_BANKS[key] : undefined };
  if (s.modifier === 'PTN') {
    const bank = s.pendingBank ?? parsePatternKey(s.current).bank;
    const k = patternKey(bank, key);
    if (k === s.queued) return { color: 'red', blink: true };
    if (k === s.current) return { color: 'red' };
    return { color: s.patterns[k] ? 'dimwhite' : 'off' };
  }
  if (s.modifier === 'TRK') return { color: key === s.activeTrack ? 'red' : 'dimwhite' };
  if (s.muteMode === 'GLOBAL') return { color: s.globalMutes[key] ? 'off' : 'green' };
  if (s.muteMode === 'PATTERN') return { color: pattern.mutes[key] ? 'off' : 'purple' };

  if (s.recMode !== 'OFF') {
    const track = activeTrackOf(s);
    const len = trackLength(pattern, s.activeTrack);
    const abs = s.viewPage * 16 + key;
    if (abs >= len) return { color: 'off' };
    const st = track.steps[abs];
    const isPlayhead = playhead !== null && playhead % len === abs;
    const cond = st.locks?.['trig.cond'];
    const badge = st.locks ? (cond ? DT_CONDITIONS[cond] : 'P') : undefined;
    if (s.heldStep === abs) return { color: 'white', blink: true, playhead: isPlayhead, badge };
    if (st.trig) return { color: 'red', playhead: isPlayhead, badge };
    if (st.lock) return { color: 'yellow', playhead: isPlayhead, badge };
    return { color: 'off', playhead: isPlayhead };
  }

  if (s.trigMode === 'CHROMATIC') {
    const n = chromaticNote(key);
    if (n === null) return { color: 'off' };
    return { color: key < 8 ? 'dimwhite' : 'white', badge: noteName(48 + n + s.kbOctave * 12).replace(/-?\d+$/, '') };
  }
  if (s.trigMode === 'VELOCITY') return { color: 'dimred', badge: String(Math.round(((key + 1) / 16) * 127)) };
  if (s.trigMode === 'SLICES') return { color: key === effectiveParam(activeTrackOf(s), null, 'src.slic') ? 'red' : 'dimred', badge: `S${key + 1}` };
  if (s.trigMode === 'SAMPLES') return { color: key === effectiveParam(activeTrackOf(s), null, 'src.samp') ? 'red' : 'dimred' };

  // TRACKS: las teclas destellan cuando suena su pista; la activa queda tenue.
  const flashing = now - (lastTrig[key] ?? 0) < 120;
  if (flashing) return { color: isTrackMuted(s, key) ? 'dimwhite' : 'red' };
  return { color: key === s.activeTrack ? 'dimwhite' : 'off' };
}

function TrigKey({ s, keyIdx, look, actions }: { s: DigitaktState; keyIdx: number; look: KeyLook; actions: DigitaktController['actions'] }) {
  const timer = useRef<number | null>(null);
  const longFired = useRef(false);
  const grid = s.recMode === 'GRID';
  const col = keyIdx % 8;
  const row = Math.floor(keyIdx / 8);
  return (
    <button
      type="button"
      className={['dt-key', `c-${look.color}`, look.blink ? 'blink' : '', look.playhead ? 'playhead' : ''].filter(Boolean).join(' ')}
      style={{ left: `${KEY_X[col]}%`, top: `${KEY_Y[row]}%` }}
      aria-label={`Trig ${keyIdx + 1}`}
      onContextMenu={(e) => {
        e.preventDefault();
        actions.holdKey(keyIdx);
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        longFired.current = false;
        if (!grid || s.heldStep !== null || s.funcHeld || s.modifier || s.muteMode) {
          actions.trigKey(keyIdx);
          longFired.current = true;
          return;
        }
        timer.current = window.setTimeout(() => {
          longFired.current = true;
          actions.holdKey(keyIdx);
        }, 380);
      }}
      onPointerUp={(e) => {
        if (e.button !== 0) return;
        if (timer.current !== null) window.clearTimeout(timer.current);
        timer.current = null;
        if (!longFired.current) actions.trigKey(keyIdx);
        longFired.current = true;
      }}
      onPointerLeave={() => {
        if (timer.current !== null) window.clearTimeout(timer.current);
        timer.current = null;
      }}
    >
      <span className="dt-key-num">{keyIdx + 1}</span>
      {look.badge && <span className="dt-key-badge">{look.badge}</span>}
    </button>
  );
}

export function DigitaktInteractiveBench({ imageUrl, ctrl }: { imageUrl: string; ctrl: DigitaktController }) {
  const { t } = useI18n();
  const { state: s, playhead, lastTrig, actions } = ctrl;
  const screen = getScreen(s);
  const pageTimer = useRef<number | null>(null);
  const fillOn = useRef(false);
  const suppressPageClick = useRef(false);
  const now = performance.now();
  const pattern = currentPattern(s);
  const pages = pageCount(s);
  const len = trackLength(pattern, s.activeTrack);
  const playPage = playhead !== null ? Math.floor((playhead % len) / 16) : -1;
  const f = s.funcHeld;

  const lev = effectiveParam(activeTrackOf(s), s.heldStep, 'src.lev');

  return (
    <div className="machine-replica">
      <div className="machine-bench" data-synth="digitakt-v2">
        <img src={imageUrl} alt="Elektron Digitakt II, vista cenital interactiva" />
        <div className="dt-overlay">
          <span className="machine-camera">LIVE SIM</span>
          <span className="machine-angle">
            {s.recMode === 'LIVE' ? 'LIVE REC' : s.recMode === 'GRID' ? 'GRID REC' : s.muteMode ? `${s.muteMode} MUTE` : f ? 'FUNC' : `TRIG MODE: ${s.trigMode}`}
          </span>

          <DigitaktOled s={s} playhead={playhead} className="dt-oled" />

          {/* MAIN VOLUME (potenciómetro) y LEVEL/DATA (encoder) */}
          <PhotoEncoder cx={8.7} cy={24.1} label="MAIN VOLUME" valueText={`${s.mainVolume}%`} norm={s.mainVolume / 100} absolute onDelta={(d) => actions.mainVolume(s.mainVolume + d)} />
          <PhotoEncoder
            cx={8.7}
            cy={35.6}
            label={s.menu ? 'LEVEL/DATA (DATA)' : 'LEVEL/DATA · TRACK LEV'}
            valueText={s.menu ? '' : String(lev)}
            norm={s.menu ? 0.5 : lev / 127}
            onDelta={actions.levelData}
          />

          {/* ENCODERS A–H */}
          {screen.slots.map((slot, i) => (
            <PhotoEncoder
              key={i}
              cx={ENC_X[i % 4]}
              cy={ENC_Y[Math.floor(i / 4)]}
              label={`${'ABCDEFGH'[i]} · ${slot.label || '—'}`}
              valueText={slot.valueText}
              norm={slot.norm}
              locked={slot.locked}
              bipolar={slot.bipolar}
              disabled={!slot.id}
              onDelta={(d) => actions.encoder(i, d)}
              onReset={() => actions.resetEncoder(i)}
            />
          ))}

          {/* Botones de página */}
          {(Object.keys(PAGE_X) as DtPage[]).map((p) => {
            const menuLit =
              (p === 'FX' && s.menu === 'SEND_FX') || (p === 'MOD' && s.menu === 'MIXER') || (p === 'SRC' && s.menu === 'MACHINE') || (p === 'FLTR' && s.menu === 'FILTER_MACHINE') || (p === 'TRIG' && s.menu === 'QUANTIZE') || (p === 'AMP' && s.menu === 'SEQUENCER');
            const pageLit = !s.menu && s.page === p;
            return (
              <PhotoButton
                key={p}
                cx={PAGE_X[p]}
                cy={45.9}
                w={4.9}
                h={4.3}
                label={p}
                face={p}
                tip={f ? `FUNC + ${p}: ${PAGE_FUNC_LABEL[p]}` : `${p}${DT_PAGE_LAYOUT[p].length > 1 ? ` (×${DT_PAGE_LAYOUT[p].length})` : ''}`}
                lit={menuLit ? 'yellow' : pageLit ? 'white' : null}
                onPress={() => actions.page(p)}
              />
            );
          })}

          <PhotoButton cx={10.1} cy={50.6} w={7.6} h={4.6} label="FUNC" tip="FUNC (Shift)" lit={f ? 'orange' : null} onPress={actions.func} />

          <PhotoButton cx={20.8} cy={50.6} w={4.8} h={4.6} label="Perform" tip="PERFORM KIT" lit={s.perform ? 'white' : null} onPress={actions.perform} />
          <PhotoButton cx={28.1} cy={50.6} w={4.8} h={4.6} label="Settings / Save Proj" tip={f ? 'FUNC: SAVE PROJECT' : 'SETTINGS'} lit={s.menu === 'SETTINGS' ? 'white' : null} onPress={actions.settings} />
          <PhotoButton cx={35.4} cy={50.6} w={4.8} h={4.6} label="Samples" tip="SAMPLES" lit={s.menu === 'SAMPLES' ? 'white' : null} onPress={actions.samples} />
          <PhotoButton cx={42.7} cy={50.6} w={4.8} h={4.6} label="Tempo / Tap Tempo" tip={f ? 'FUNC: TAP TEMPO' : 'TEMPO'} lit={s.menu === 'TEMPO' ? 'white' : null} onPress={actions.tempo} />

          <PhotoButton cx={22.2} cy={57.9} w={7.2} h={4.4} label="REC / Copy" tip={f ? 'COPY' : s.recMode === 'OFF' ? 'REC (Grid) · ×2 = LIVE' : 'REC OFF'} lit={s.recMode === 'LIVE' ? 'blink' : s.recMode === 'GRID' ? 'red' : null} onPress={actions.rec} />
          <PhotoButton cx={31.8} cy={57.9} w={7.2} h={4.4} label="PLAY / Clear" tip={f ? 'CLEAR' : s.playing ? 'PAUSE' : 'PLAY'} lit={s.playing ? 'green' : s.paused ? 'blink' : null} onPress={actions.play} />
          <PhotoButton cx={41.3} cy={57.9} w={7.2} h={4.4} label="STOP / Paste" tip={f ? 'PASTE' : 'STOP'} onPress={actions.stop} />

          <PhotoButton cx={10.1} cy={57.9} w={7.4} h={4.4} label="KB / KB Setup" tip={f ? 'KB SETUP' : 'KEYBOARD'} lit={s.trigMode === 'CHROMATIC' ? 'white' : s.menu === 'KB_SETUP' ? 'yellow' : null} onPress={actions.kb} />
          <PhotoButton cx={10.1} cy={66.1} w={7.4} h={4.4} label="TRK / Mute Mode" tip={f ? 'MUTE MODE' : 'TRK (+ tecla / + encoder = CONTROL ALL)'} lit={s.modifier === 'TRK' ? 'white' : s.muteMode === 'GLOBAL' ? 'green' : s.muteMode === 'PATTERN' ? 'yellow' : null} onPress={actions.trk} />
          <PhotoButton cx={10.1} cy={73.7} w={7.4} h={4.4} label="PTN / Bank" tip={f ? 'BANK' : 'PTN (+ tecla)'} lit={s.modifier === 'PTN' || s.modifier === 'BANK' ? 'white' : null} onPress={actions.ptn} />
          <PhotoButton cx={10.1} cy={81.3} w={7.4} h={4.4} label="SONG / Song Edit" tip={f ? 'SONG EDIT' : 'SONG MODE'} lit={s.songMode ? 'white' : null} onPress={actions.song} />

          <PhotoButton cx={54.3} cy={54.1} w={5} h={4.4} label="YES / Save" tip={f ? 'SAVE PATTERN' : 'YES'} onPress={actions.yes} />
          <PhotoButton cx={54.3} cy={61.5} w={5} h={4.4} label="NO / Reload" tip={f ? 'RELOAD PATTERN' : 'NO'} onPress={actions.no} />
          <PhotoButton cx={68.7} cy={54.1} w={5} h={4.4} label="Arriba" tip={f ? 'TRIG MODE ▲' : '▲ OCT / NOTE'} onPress={() => actions.arrow('up')} />
          <PhotoButton cx={68.7} cy={61.5} w={5} h={4.4} label="Abajo" tip={f ? 'TRIG MODE ▼' : '▼ OCT / NOTE'} onPress={() => actions.arrow('down')} />
          <PhotoButton cx={61.5} cy={61.5} w={5} h={4.4} label="Izquierda / μTime-" tip={f ? 'SHIFT ←' : 'μTIME −'} onPress={() => actions.arrow('left')} />
          <PhotoButton cx={76.0} cy={61.5} w={5} h={4.4} label="Derecha / μTime+" tip={f ? 'SHIFT →' : 'μTIME +'} onPress={() => actions.arrow('right')} />

          <PhotoButton
            cx={89.2}
            cy={61.6}
            w={7.4}
            h={4.4}
            label="PAGE / Fill / Setup"
            tip={f ? 'SCALE SETUP' : s.playing ? 'PAGE · MANTÉN = FILL' : 'PAGE'}
            lit={s.fillActive ? 'yellow' : null}
            onPointerDown={() => {
              if (f) return;
              fillOn.current = false;
              if (!s.playing) return;
              pageTimer.current = window.setTimeout(() => {
                fillOn.current = true;
                actions.fill(true);
              }, 280);
            }}
            onPointerUp={() => {
              if (pageTimer.current !== null) window.clearTimeout(pageTimer.current);
              pageTimer.current = null;
              if (fillOn.current) {
                fillOn.current = false;
                suppressPageClick.current = true;
                actions.fill(false);
              }
            }}
            onPress={() => {
              if (suppressPageClick.current) {
                suppressPageClick.current = false;
                return;
              }
              actions.pageKey();
            }}
          />

          {/* LEDs de página (8 × 16 = 128 pasos) */}
          {Array.from({ length: 8 }, (_, i) => {
            const exists = i < pages;
            const cls = !exists ? 'off' : i === playPage && s.playing ? 'green' : i === s.viewPage ? 'red' : 'dim';
            return <span key={i} className={`dt-page-led ${cls}`} style={{ left: `${LED_X[i % 4]}%`, top: `${LED_Y[Math.floor(i / 4)]}%` }} />;
          })}

          {/* 16 teclas de trig */}
          {Array.from({ length: 16 }, (_, k) => (
            <TrigKey key={k} s={s} keyIdx={k} look={keyLook(s, k, playhead, lastTrig.current, now)} actions={actions} />
          ))}
        </div>
      </div>
      <p className="dt-bench-hint mono">
        {t(
          'Arrastra encoders (Alt = saltos ×8, doble clic = reset). En GRID REC: clic = trig, pulsación larga o clic derecho = mantener paso para P-Locks. Shift = FUNC, Espacio = PLAY, Intro/Esc = YES/NO, 1–8 / Q–I = teclas.',
          'Drag encoders (Alt = ×8 jumps, double-click = reset). In GRID REC: click = trig, long press or right-click = hold step for P-Locks. Shift = FUNC, Space = PLAY, Enter/Esc = YES/NO, 1–8 / Q–I = keys.',
        )}
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Panel inspector (modo Usar / Testear)
// ---------------------------------------------------------------------------

export function DigitaktInspectorPanel({ ctrl }: { ctrl: DigitaktController }) {
  const { locale, t } = useI18n();
  const { state: s, playhead, activeMission, missionProgress, actions } = ctrl;
  const pattern = currentPattern(s);
  const track = activeTrackOf(s);
  const heldParams = s.heldStep !== null ? track.steps[s.heldStep]?.locks : null;

  return (
    <aside className="panel dt-inspector">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span className="badge" style={{ background: 'var(--acid)', color: '#111111', borderColor: '#111111' }}>
          {t('MODO USAR / TESTEAR', 'PLAY & TEST MODE')}
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className="btn btn-sm btn-primary" onClick={actions.play}>
            {s.playing ? <Square size={13} /> : <Play size={13} />}
            {s.playing ? 'PAUSE' : 'PLAY'}
          </button>
          <button type="button" className="btn btn-sm" onClick={actions.stop}>
            <Square size={13} /> STOP
          </button>
        </div>
      </div>

      <DigitaktOled s={s} playhead={playhead} className="dt-inspector-oled" />

      {/* Pistas */}
      <div>
        <span className="legend">{t('Pistas (clic = TRK + tecla)', 'Tracks (click = TRK + key)')}</span>
        <div className="dt-track-grid">
          {pattern.tracks.map((tr, i) => {
            const trigs = tr.steps.slice(0, trackLength(pattern, i)).filter((st) => st.trig).length;
            return (
              <button
                key={i}
                type="button"
                className={`dt-track-chip ${i === s.activeTrack ? 'active' : ''} ${isTrackMuted(s, i) ? 'muted' : ''}`}
                onClick={() => actions.selectTrack(i)}
                title={`${tr.machine} · ${tr.filterMachine}`}
              >
                <strong>{i + 1}</strong>
                <span>{tr.name}</span>
                <em>{trigs}</em>
              </button>
            );
          })}
        </div>
      </div>

      {s.heldStep !== null && (
        <div className="dt-lock-box mono">
          <strong>
            {t('P-LOCKS DEL PASO', 'STEP P-LOCKS')} {s.heldStep + 1}
          </strong>
          <span>
            {heldParams && Object.keys(heldParams).length
              ? Object.entries(heldParams)
                  .map(([id, v]) => `${id.split('.')[1].toUpperCase()}=${id === 'trig.cond' ? DT_CONDITIONS[v] : id === 'trig.len' ? String(DT_LEN_VALUES[v]) : id === 'src.samp' ? DT_SAMPLES[v]?.name : v}`)
                  .join(' · ')
              : t('Gira A–H o LEVEL/DATA para bloquear valores en este paso.', 'Turn A–H or LEVEL/DATA to lock values on this step.')}
          </span>
        </div>
      )}

      <div>
        <span className="legend">{t('Proyectos de prueba', 'Test projects')}</span>
        <div className="chip-row" style={{ marginTop: 6 }}>
          {(
            [
              { id: 'techno', es: 'Techno A01–A02', en: 'Techno A01–A02' },
              { id: 'breaks', es: 'Breaks (Grid + polirritmia)', en: 'Breaks (Grid + polyrhythm)' },
              { id: 'blank', es: 'Init vacío', en: 'Init blank' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              className={`chip ${s.presetId === p.id ? 'active' : ''}`}
              onClick={() => {
                actions.closeMission();
                actions.loadPreset(p.id);
              }}
            >
              {t(p.es, p.en)}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
          <span className="legend">
            <Target size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            {t('Misiones guiadas', 'Guided missions')}
          </span>
          {activeMission && (
            <button type="button" className="btn btn-sm" onClick={() => actions.startMission(activeMission)}>
              <RotateCcw size={12} /> {t('Reiniciar', 'Reset')}
            </button>
          )}
        </div>
        <div className="chip-row">
          {DIGITAKT_MISSIONS.map((m) => (
            <button key={m.id} type="button" className={`chip ${activeMission?.id === m.id ? 'active' : ''}`} onClick={() => actions.startMission(m)}>
              <Sparkles size={12} /> {locale === 'en' ? m.titleEn : m.titleEs}
            </button>
          ))}
        </div>
        {activeMission && missionProgress && (
          <div className="dt-mission-list" aria-live="polite">
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--muted)' }}>{locale === 'en' ? activeMission.goalEn : activeMission.goalEs}</p>
            {activeMission.steps.map((step, idx) => {
              const done = missionProgress.checks[idx];
              const current = idx === missionProgress.firstPending;
              return (
                <div key={step.id} className={`dt-mission-item ${done ? 'done' : current ? 'current' : ''}`}>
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
            {missionProgress.allDone && <strong style={{ color: 'var(--success)' }}>{t('¡Misión completada!', 'Mission complete!')}</strong>}
          </div>
        )}
      </div>

      <details className="dt-cheats">
        <summary className="legend">{t('Combos del hardware', 'Hardware combos')}</summary>
        <ul className="mono">
          <li>FUNC + SRC → MACHINE · FUNC + FLTR → FILTER · FUNC + FX → SEND FX · FUNC + MOD → MIXER</li>
          <li>FUNC + YES / NO → SAVE / RELOAD · FUNC + REC / PLAY / STOP → COPY / CLEAR / PASTE</li>
          <li>FUNC + TRK → GLOBAL / PATTERN MUTE · FUNC + PTN → BANK · FUNC + PAGE → SCALE</li>
          <li>FUNC + ▲/▼ → TRIG MODE · KB → teclado cromático (▲/▼ octava)</li>
          <li>{t('TRK + encoder → CONTROL ALL · REC ×2 (o REC → PLAY) → LIVE REC', 'TRK + encoder → CONTROL ALL · REC ×2 (or REC → PLAY) → LIVE REC')}</li>
          <li>{t('Paso mantenido + ◄/► → μTIME · FUNC + tecla (GRID) → trigless lock', 'Held step + ◄/► → μTIME · FUNC + key (GRID) → trigless lock')}</li>
        </ul>
      </details>
    </aside>
  );
}
