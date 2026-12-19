import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import { useI18n, type Locale } from '../../core/i18n';
import {
  AKAI_BANKS,
  AKAI_KNOB_ALIAS_CC,
  AKAI_PAD_ACTIONS,
  AKAI_PAD_CC,
  AKAI_SEQUENCE_NOTES,
  getKnobPosition,
  mapControlChange,
  type AkaiBank,
  type PadNote,
} from '../../core/midiProfiles';
import {
  ARP_KEY_FUNCTIONS,
  DEFAULT_ARP,
  applyArpKey,
  arpSequence,
  arpStepMs,
  isArpKeyActive,
  padVelocity,
  tapTempo,
  type ArpSettings,
} from '../../core/akaiArp';
import type { AkaiHardwareState } from '../../audio/useWebMidi';
import {
  INIT_PATCH,
  filterLabel,
  lfoTargetLabel,
  waveLabel,
  type FilterKind,
  type LfoTarget,
  type SynthPatch,
  type WaveType,
} from '../../core/patch';
import type { PatchSection } from '../../core/scoring';
import '../replicas/RealMachineBench.css';
import './AkaiMpkMiniSimulator.css';

export type AkaiPadBank = 'A' | 'B';
export type AkaiPadMode = 'notes' | 'cc';

export type AkaiMpkMiniSimulatorProps = {
  /** URL of the local Akai MPK Mini MKII top-panel photo. */
  imageUrl: string;
  patch: SynthPatch;
  /** Lab knob bank whose 8 parameters are mapped onto the 8 physical knobs. */
  knobBank: AkaiBank;
  /** Changes the knob bank (PROG SELECT + pad, and the ◀ ▶ arrows of the display). */
  onKnobBankChange?: (bank: AkaiBank) => void;
  padBank: AkaiPadBank;
  onPadBankChange: (bank: AkaiPadBank) => void;
  padMode: AkaiPadMode;
  onPadModeChange: (mode: AkaiPadMode) => void;
  /** 16 pad note assignments: Bank A pads 1–8, then Bank B pads 1–8. */
  padNotes?: readonly PadNote[];
  /** 16 Lab sequencer steps (Bank A shows steps 1–8, Bank B shows 9–16). */
  steps?: readonly { enabled: boolean }[];
  padSequencer?: boolean;
  playhead?: number | null;
  /** Keyboard octave using the same C-octave convention as PianoKeyboard (1–6). */
  octave: number;
  onOctaveChange: (octave: number) => void;
  activeSections?: readonly PatchSection[];
  /** Sends pads, knobs, joystick, and buttons through the simulated Akai MIDI path. */
  simulate: (data: number[]) => void;
  /** Sends keyboard notes on the separate key-note source. */
  simulateKeys: (data: number[]) => void;
  /** Live state of the physical Akai; the viewer mirrors every move made on it. */
  hardware?: AkaiHardwareState;
  /** Name of the connected Akai, or null when no controller is connected. */
  device?: string | null;
};

/* The photo is cropped from the 1200×750 source to 1052×600 (offset 70, 80)
   and saved at 1000×570. All hotspot coordinates below use the 1052×600 crop. */
const IMG_W = 1052;
const IMG_H = 600;

const MIN_OCTAVE = 1;
const MAX_OCTAVE = 6;
/** Octava de fábrica: los LED de OCTAVE ▼/▲ se encienden al desplazarse de aquí. */
const HOME_OCTAVE = 3;
const KEYBOARD_KEY_COUNT = 25;

const WHITE_KEY_SEMITONES = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24];
const WHITE_KEY_LEFT = [45, 108, 173, 237, 302, 367, 432, 497, 561, 626, 690, 754, 819, 883, 948];
const WHITE_KEY_WIDTH = 60.5;
const WHITE_KEY_TOP = 309;
const WHITE_KEY_HEIGHT = 262;

const BLACK_KEYS: readonly { semitone: number; x: number; w: number }[] = [
  { semitone: 1, x: 85, w: 34 },
  { semitone: 3, x: 159, w: 34 },
  { semitone: 6, x: 275, w: 34 },
  { semitone: 8, x: 347, w: 35 },
  { semitone: 10, x: 420, w: 34 },
  { semitone: 13, x: 535, w: 35 },
  { semitone: 15, x: 611, w: 34 },
  { semitone: 18, x: 727, w: 34 },
  { semitone: 20, x: 799, w: 34 },
  { semitone: 22, x: 871, w: 34 },
];
const BLACK_KEY_TOP = 310;
const BLACK_KEY_HEIGHT = 158;

/** Centro horizontal de cada tecla (para la serigrafía del arpegiador). */
const KEY_CENTER_X: number[] = Array.from({ length: KEYBOARD_KEY_COUNT }, (_, semitone) => {
  const white = WHITE_KEY_SEMITONES.indexOf(semitone);
  if (white >= 0) return WHITE_KEY_LEFT[white] + WHITE_KEY_WIDTH / 2;
  const black = BLACK_KEYS.find((k) => k.semitone === semitone);
  return black ? black.x + black.w / 2 : 0;
});
const ARP_LABEL_Y = 303;

const PAD_COLS = [186, 300.5, 414.5, 529.5];
const PAD_WIDTH = 92;
const PAD_HEIGHT = 91;
const PAD_ROW_TOP = 37;
const PAD_ROW_BOTTOM = 151;

const KNOB_CENTERS: readonly { x: number; y: number }[] = [
  { x: 681, y: 58 },
  { x: 781, y: 58 },
  { x: 880, y: 58 },
  { x: 979, y: 58 },
  { x: 681, y: 156 },
  { x: 781, y: 156 },
  { x: 880, y: 156 },
  { x: 979, y: 156 },
];
const KNOB_DIAMETER = 62;
/** Distancia del centro de la perilla a su serigrafía «K1…K8». */
const KNOB_LABEL_OFFSET = 40;

const JOY_CENTER = { x: 95, y: 72 };
const JOY_DIAMETER = 86;
const JOY_BEND_RADIUS = 0.36;
const JOY_DEPTH_TRAVEL = 1.05;
const JOY_THUMB_TRAVEL = 27;

type Box = { x: number; y: number; w: number; h: number };

const BUTTON_BOXES = {
  arp: { x: 41, y: 126, w: 52, h: 31 },
  tap: { x: 108, y: 127, w: 50, h: 29 },
  octDown: { x: 42, y: 171, w: 51, h: 30 },
  octUp: { x: 108, y: 172, w: 50, h: 29 },
  fullLevel: { x: 42, y: 215, w: 50, h: 31 },
  noteRepeat: { x: 105, y: 216, w: 51, h: 30 },
  bank: { x: 656, y: 214, w: 50, h: 32 },
  cc: { x: 731, y: 214, w: 48, h: 32 },
  progChange: { x: 804, y: 214, w: 51, h: 32 },
  progSelect: { x: 906, y: 216, w: 49, h: 33 },
} as const satisfies Record<string, Box>;

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

type AkaiBankDef = (typeof AKAI_BANKS)[number];
type AkaiKnobDef = AkaiBankDef['knobs'][number];

function pct(value: number, total: number) {
  return `${(value / total) * 100}%`;
}

function boxStyle(box: Box, grow = 0): CSSProperties {
  return {
    left: pct(box.x - grow, IMG_W),
    top: pct(box.y - grow, IMG_H),
    width: pct(box.w + grow * 2, IMG_W),
    height: pct(box.h + grow * 2, IMG_H),
  };
}

function centeredStyle(x: number, y: number, diameter: number): CSSProperties {
  return {
    left: pct(x, IMG_W),
    top: pct(y, IMG_H),
    width: pct(diameter, IMG_W),
  };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function noteName(midi: number) {
  const normalized = ((midi % 12) + 12) % 12;
  return `${NOTE_NAMES[normalized]}${Math.floor(midi / 12) - 1}`;
}

function choiceValueText(param: string, value: string, locale: Locale): string {
  if (param === 'osc1Wave' || param === 'osc2Wave') return waveLabel(value as WaveType, locale);
  if (param === 'filterType') return filterLabel(value as FilterKind, locale);
  if (param === 'lfoTarget') return lfoTargetLabel(value as LfoTarget, locale);
  return value;
}

function choiceParamShort(param: string, locale: Locale): string {
  switch (param) {
    case 'osc1Wave': return 'OSC 1';
    case 'osc2Wave': return 'OSC 2';
    case 'filterType': return locale === 'en' ? 'Filter' : 'Filtro';
    case 'lfoTarget': return 'LFO';
    default: return param;
  }
}

function choiceParamName(param: string, locale: Locale): string {
  switch (param) {
    case 'osc1Wave': return locale === 'en' ? 'OSC 1 Wave' : 'Onda OSC 1';
    case 'osc2Wave': return locale === 'en' ? 'OSC 2 Wave' : 'Onda OSC 2';
    case 'filterType': return locale === 'en' ? 'Filter Type' : 'Tipo de filtro';
    case 'lfoTarget': return locale === 'en' ? 'LFO Target' : 'Destino LFO';
    default: return param;
  }
}

function padChoiceValue(param: string, value: string, locale: Locale): string {
  if (param === 'osc1Wave' || param === 'osc2Wave') return waveLabel(value as WaveType, locale);
  if (param === 'filterType') {
    switch (value) {
      case 'lowpass': return locale === 'en' ? 'Low pass' : 'Paso bajo';
      case 'highpass': return locale === 'en' ? 'High pass' : 'Paso alto';
      default: return locale === 'en' ? 'Band pass' : 'Pasa banda';
    }
  }
  if (param === 'lfoTarget') return lfoTargetLabel(value as LfoTarget, locale);
  return value;
}

/* Short knob names for the panel label and the display. */
const KNOB_CAPTIONS: Record<string, [es: string, en: string]> = {
  filterCutoff: ['Corte', 'Cutoff'],
  filterResonance: ['Resonancia', 'Resonance'],
  filterEnvAmount: ['Env. filtro', 'Filter env'],
  lfoRate: ['Vel. LFO', 'LFO rate'],
  lfoDepth: ['Prof. LFO', 'LFO depth'],
  attack: ['Ataque', 'Attack'],
  release: ['Release', 'Release'],
  drive: ['Drive', 'Drive'],
  osc1Octave: ['Octava OSC 1', 'OSC 1 oct'],
  osc2Mix: ['Mezcla OSC 2', 'OSC 2 mix'],
  osc2Detune: ['Detune', 'Detune'],
  osc2Semi: ['Semitonos', 'Semitones'],
  subLevel: ['Sub', 'Sub'],
  decay: ['Decay', 'Decay'],
  sustain: ['Sustain', 'Sustain'],
  delayMix: ['Delay', 'Delay'],
  osc1Wave: ['Onda OSC 1', 'OSC 1 wave'],
  osc2Wave: ['Onda OSC 2', 'OSC 2 wave'],
  filterType: ['Tipo filtro', 'Filter type'],
  lfoTarget: ['Destino LFO', 'LFO target'],
};

function knobCaption(knob: AkaiKnobDef, locale: Locale): string {
  const param = 'choices' in knob ? knob.choices[0]?.param : knob.param;
  const entry = param ? KNOB_CAPTIONS[param] : undefined;
  if (!entry) return knob.label;
  return locale === 'en' ? entry[1] : entry[0];
}

function formatKnobValue(knob: AkaiKnobDef, patch: SynthPatch, locale: Locale): string {
  if ('choices' in knob) {
    const found = knob.choices.find((choice) => patch[choice.param] === choice.value);
    return found ? choiceValueText(found.param, String(found.value), locale) : '—';
  }
  const raw = patch[knob.param];
  const value = typeof raw === 'number' ? raw : 0;
  switch (knob.param) {
    case 'filterCutoff':
      return value >= 1000 ? `${(value / 1000).toFixed(value >= 10000 ? 1 : 2)} kHz` : `${Math.round(value)} Hz`;
    case 'filterResonance':
      return `Q ${value.toFixed(1)}`;
    case 'filterEnvAmount':
      return `${Math.round(value)} Hz`;
    case 'lfoRate':
      return `${value.toFixed(1)} Hz`;
    case 'osc1Octave':
      return `${value > 0 ? '+' : ''}${value} oct`;
    case 'osc2Detune':
      return `${value > 0 ? '+' : ''}${Math.round(value)} ct`;
    case 'osc2Semi':
      return `${value > 0 ? '+' : ''}${Math.round(value)} st`;
    case 'attack':
    case 'decay':
    case 'release':
      return value < 1 ? `${Math.round(value * 1000)} ms` : `${value.toFixed(2)} s`;
    default:
      return `${Math.round(value * 100)}%`;
  }
}

function polar(radius: number, degrees: number, center: number) {
  const angle = ((degrees - 90) * Math.PI) / 180;
  return { x: center + radius * Math.cos(angle), y: center + radius * Math.sin(angle) };
}

const KNOB_SWEEP = 300;
const KNURLS = Array.from({ length: 36 }, (_, i) => i * 10);

/**
 * Arrastre de un valor 0–1 con el ratón/dedo: vale tanto vertical como horizontal,
 * Shift = ajuste fino. Devuelve los manejadores para el elemento.
 */
function useNormDrag(norm: number, disabled: boolean, commit: (next: number) => void, onStart?: () => void) {
  const drag = useRef<{ x: number; y: number; start: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const end = () => {
    if (!drag.current) return;
    drag.current = null;
    setDragging(false);
  };
  return {
    dragging,
    handlers: {
      onPointerDown: (event: ReactPointerEvent<HTMLElement>) => {
        if (disabled || (event.pointerType === 'mouse' && event.button !== 0)) return;
        event.preventDefault();
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Pointer capture can fail for synthetic pointer events.
        }
        drag.current = { x: event.clientX, y: event.clientY, start: norm };
        setDragging(true);
        onStart?.();
      },
      onPointerMove: (event: ReactPointerEvent<HTMLElement>) => {
        const d = drag.current;
        if (!d) return;
        const range = event.shiftKey ? 600 : 180;
        commit(d.start + ((d.y - event.clientY) + (event.clientX - d.x)) / range);
      },
      onPointerUp: end,
      onPointerCancel: end,
      onLostPointerCapture: end,
    },
  };
}

/** Perilla física: tapa la de la foto y gira su línea blanca como la real. */
function PhysicalKnob({
  x,
  y,
  index,
  label,
  name,
  valueText,
  value,
  max,
  disabled,
  inactiveText,
  active,
  onChangeCc,
  onReset,
  onFocusKnob,
  hardwareNorm,
  hardwareText,
}: {
  x: number;
  y: number;
  index: number;
  label: string;
  name: string;
  valueText: string;
  value: number;
  max: number;
  disabled: boolean;
  inactiveText: string;
  active: boolean;
  onChangeCc: (cc: number) => void;
  onReset: () => void;
  onFocusKnob: () => void;
  hardwareNorm: number | null;
  hardwareText: string;
}) {
  const norm = max > 0 ? clamp(value / max, 0, 1) : 0;
  const commitNorm = (next: number) => {
    if (disabled) return;
    const nextCc = Math.round(clamp(next, 0, 1) * 127);
    if (nextCc !== Math.round(norm * 127)) onChangeCc(nextCc);
  };
  const { dragging, handlers } = useNormDrag(norm, disabled, commitNorm, onFocusKnob);
  const step = (fine: boolean) => (max > 0 && max !== 127 ? 1 / max : fine ? 1 / 127 : 4 / 127);

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    let dir = 0;
    if (event.key === 'ArrowUp' || event.key === 'ArrowRight') dir = 1;
    else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') dir = -1;
    else if (event.key === 'Home') {
      event.preventDefault();
      commitNorm(0);
      return;
    } else if (event.key === 'End') {
      event.preventDefault();
      commitNorm(1);
      return;
    }
    if (!dir) return;
    event.preventDefault();
    onFocusKnob();
    commitNorm(norm + dir * step(event.shiftKey));
  };

  const onWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    if (disabled) return;
    event.preventDefault();
    onFocusKnob();
    commitNorm(norm + (event.deltaY < 0 ? 1 : -1) * step(event.shiftKey));
  };

  const angle = -KNOB_SWEEP / 2 + norm * KNOB_SWEEP;
  const ghostAngle = hardwareNorm === null ? null : -KNOB_SWEEP / 2 + hardwareNorm * KNOB_SWEEP;
  const ghostIn = ghostAngle === null ? null : polar(28, ghostAngle, 31);
  const ghostOut = ghostAngle === null ? null : polar(31.5, ghostAngle, 31);

  return (
    <>
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={disabled ? `${valueText} · ${inactiveText}` : valueText}
        aria-disabled={disabled || undefined}
        className={`akai-knob ${dragging ? 'dragging' : ''} ${disabled ? 'is-disabled' : ''} ${active ? 'is-active' : ''}`}
        style={centeredStyle(x, y, KNOB_DIAMETER)}
        onKeyDown={onKeyDown}
        onWheel={onWheel}
        onFocus={onFocusKnob}
        onDoubleClick={() => {
          if (!disabled) onReset();
        }}
        {...handlers}
      >
        <svg viewBox="0 0 62 62" aria-hidden="true">
          <defs>
            <radialGradient id={`akai-knob-cap-${index}`} cx="40%" cy="35%" r="70%">
              <stop offset="0%" stopColor="#3b3b3d" />
              <stop offset="70%" stopColor="#1c1c1e" />
              <stop offset="100%" stopColor="#101011" />
            </radialGradient>
          </defs>
          {/* Faldón moleteado */}
          <circle cx={31} cy={31} r={27} fill="#0d0d0e" />
          <g transform={`rotate(${angle} 31 31)`}>
            {KNURLS.map((deg) => {
              const a = polar(23.6, deg, 31);
              const b = polar(26.6, deg, 31);
              return <line key={deg} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#2c2c2e" strokeWidth="1.4" />;
            })}
            <circle cx={31} cy={31} r={22.5} fill={`url(#akai-knob-cap-${index})`} stroke="#060606" strokeWidth="1" />
            {/* Línea blanca indicadora (gira con el valor) */}
            <line x1={31} y1={29} x2={31} y2={6.5} stroke={disabled ? '#8a8a8a' : '#f4f4f2'} strokeWidth="3.4" strokeLinecap="round" />
          </g>
          {ghostIn && ghostOut && (
            <line x1={ghostIn.x} y1={ghostIn.y} x2={ghostOut.x} y2={ghostOut.y} className="akai-knob-ghost" strokeWidth="2.6" strokeLinecap="round" />
          )}
        </svg>
        <span className="akai-tip akai-tip--knob" aria-hidden="true">
          <strong>{name}</strong> {valueText}
          {disabled ? ` · ${inactiveText}` : ''}
          {hardwareNorm !== null && <><br />{hardwareText}</>}
        </span>
      </div>
      <span
        className={`akai-knob-label ${active || dragging ? 'is-active' : ''} ${disabled ? 'is-disabled' : ''}`}
        style={{ left: pct(x, IMG_W), top: pct(y + KNOB_LABEL_OFFSET, IMG_H) }}
        aria-hidden="true"
      >
        <b>K{index + 1}</b> {name}
      </span>
    </>
  );
}

/** Celda de la pantalla: también funciona como deslizador grande. */
function DisplayKnobCell({
  index,
  name,
  valueText,
  norm,
  disabled,
  active,
  onNorm,
  onFocusKnob,
}: {
  index: number;
  name: string;
  valueText: string;
  norm: number;
  disabled: boolean;
  active: boolean;
  onNorm: (next: number) => void;
  onFocusKnob: () => void;
}) {
  const { dragging, handlers } = useNormDrag(norm, disabled, onNorm, onFocusKnob);
  return (
    <div
      className={`akai-cell ${active || dragging ? 'is-active' : ''} ${disabled ? 'is-disabled' : ''}`}
      role="slider"
      tabIndex={-1}
      aria-label={`K${index + 1} ${name}`}
      aria-valuetext={valueText}
      aria-valuenow={Math.round(norm * 127)}
      aria-valuemin={0}
      aria-valuemax={127}
      onWheel={(event) => {
        if (disabled) return;
        event.preventDefault();
        onFocusKnob();
        onNorm(norm + (event.deltaY < 0 ? 1 : -1) * (event.shiftKey ? 1 : 4) / 127);
      }}
      {...handlers}
    >
      <span className="akai-cell-name">
        <b>K{index + 1}</b> {name}
      </span>
      <span className="akai-cell-value">{valueText}</span>
      <span className="akai-cell-bar" aria-hidden="true">
        <span style={{ width: `${norm * 100}%` }} />
      </span>
    </div>
  );
}

type PanelButtonKey = keyof typeof BUTTON_BOXES;
type Led = 'off' | 'red' | 'green' | 'blink' | 'tempo';

function PanelButton({
  box,
  face,
  led,
  label,
  tip,
  align,
  disabled,
  onPress,
  onLongPress,
}: {
  box: Box;
  face: string;
  led: Led;
  label: string;
  tip: string;
  align: 'left' | 'center' | 'right';
  disabled?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
}) {
  const timer = useRef<number | null>(null);
  const longFired = useRef(false);
  const clear = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  };
  return (
    <button
      type="button"
      className={`akai-btn led-${led}`}
      style={boxStyle(box, 3)}
      aria-label={label}
      aria-pressed={led !== 'off'}
      disabled={disabled}
      onPointerDown={(event) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        longFired.current = false;
        if (!onLongPress) return;
        timer.current = window.setTimeout(() => {
          longFired.current = true;
          onLongPress();
        }, 450);
      }}
      onPointerUp={clear}
      onPointerLeave={clear}
      onContextMenu={(event) => {
        if (!onLongPress) return;
        event.preventDefault();
        onLongPress();
      }}
      onClick={() => {
        if (longFired.current) {
          longFired.current = false;
          return;
        }
        onPress();
      }}
    >
      <span className="akai-btn-face" aria-hidden="true">
        {face.split('\n').map((line) => <span key={line}>{line}</span>)}
      </span>
      <span className={`akai-tip ${align === 'left' ? 'akai-tip--left' : align === 'right' ? 'akai-tip--right' : ''}`} aria-hidden="true">
        {tip}
      </span>
    </button>
  );
}

function useLatestRef<T>(value: T) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}

type HeldPad =
  | { kind: 'note'; channel: number; note: number; repeat: number | null }
  | { kind: 'cc'; channel: number; controller: number }
  | { kind: 'program' }
  | { kind: 'select' };

export function AkaiMpkMiniSimulator({
  imageUrl,
  patch,
  knobBank,
  onKnobBankChange,
  padBank,
  onPadBankChange,
  padMode,
  onPadModeChange,
  padNotes = AKAI_SEQUENCE_NOTES,
  steps,
  padSequencer = false,
  playhead = null,
  octave,
  onOctaveChange,
  activeSections,
  simulate,
  simulateKeys,
  hardware,
  device = null,
}: AkaiMpkMiniSimulatorProps) {
  const { locale, t } = useI18n();
  const simulateRef = useLatestRef(simulate);
  const simulateKeysRef = useLatestRef(simulateKeys);
  const simulatePitchBend = (v14: number) => {
    const value = clamp(Math.round(v14), 0, 16383);
    simulateRef.current([0xe0, value & 0x7f, (value >> 7) & 0x7f]);
  };

  /* ---------------- Firmware state (buttons with LEDs) ---------------- */
  const [arpOn, setArpOn] = useState(false);
  const [arpEdit, setArpEdit] = useState(false);
  const [arp, setArp] = useState<ArpSettings>(DEFAULT_ARP);
  const [tempo, setTempo] = useState(120);
  const tapsRef = useRef<number[]>([]);
  const [fullLevel, setFullLevel] = useState(false);
  const [noteRepeat, setNoteRepeat] = useState(false);
  const [progChange, setProgChange] = useState(false);
  const [progSelect, setProgSelect] = useState(false);
  const [message, setMessage] = useState<{ text: string; id: number } | null>(null);
  const say = (text: string) => setMessage({ text, id: Date.now() });
  const firmware = useLatestRef({ arpOn, arpEdit, arp, tempo, fullLevel, noteRepeat });

  /* ---------------- Keyboard / octave ---------------- */
  const currentOctave = Math.round(octave);
  const baseMidi = clamp((currentOctave + 1) * 12, 0, 127 - (KEYBOARD_KEY_COUNT - 1));
  const heldKeysRef = useRef(new Map<number, number>()); // semitone -> MIDI note
  const stickyRef = useRef(new Set<number>()); // semitones latched with right-click
  const [activeKeys, setActiveKeys] = useState<ReadonlySet<number>>(() => new Set());
  const [lastNote, setLastNote] = useState<number | null>(null);

  /* ---------------- Arpeggiator runner ---------------- */
  const arpInputRef = useRef<number[]>([]); // notes feeding the arp, in press order
  const arpTimer = useRef<number | null>(null);
  const arpSounding = useRef<number | null>(null);
  const arpStep = useRef(0);
  const [arpNote, setArpNote] = useState<number | null>(null);

  const arpNoteOff = () => {
    if (arpSounding.current !== null) {
      simulateKeysRef.current([0x80, arpSounding.current, 0]);
      arpSounding.current = null;
    }
  };

  const stopArp = (clearInput: boolean) => {
    if (arpTimer.current !== null) window.clearTimeout(arpTimer.current);
    arpTimer.current = null;
    arpNoteOff();
    arpStep.current = 0;
    setArpNote(null);
    if (clearInput) arpInputRef.current = [];
  };

  const arpTick = () => {
    const { arp: settings, tempo: bpm } = firmware.current;
    const seq = arpSequence(arpInputRef.current, settings.mode, settings.octaves);
    if (!seq.length) {
      stopArp(false);
      return;
    }
    const idx = settings.mode === 'RAND' ? Math.floor(Math.random() * seq.length) : arpStep.current % seq.length;
    const note = seq[idx];
    const ms = arpStepMs(bpm, settings.division, arpStep.current, settings.swing);
    arpNoteOff();
    simulateKeysRef.current([0x90, note, 100]);
    arpSounding.current = note;
    setArpNote(note);
    setLastNote(note);
    const gateTimer = window.setTimeout(() => {
      if (arpSounding.current === note) arpNoteOff();
    }, ms * 0.55);
    void gateTimer;
    arpStep.current += 1;
    arpTimer.current = window.setTimeout(arpTick, ms);
  };

  const feedArp = (notes: number[]) => {
    arpInputRef.current = notes;
    if (!notes.length) {
      stopArp(false);
      return;
    }
    if (arpTimer.current === null) {
      arpStep.current = 0;
      arpTick();
    }
  };

  const syncKeys = () => setActiveKeys(new Set(heldKeysRef.current.keys()));

  const pressKey = (semitone: number, note: number) => {
    const fw = firmware.current;
    if (fw.arpEdit) {
      // Edición del arpegiador: la tecla cambia el ajuste serigrafiado encima.
      const fn = ARP_KEY_FUNCTIONS[semitone];
      setArp((prev) => applyArpKey(prev, semitone));
      if (fn) say(`ARP · ${fn.kind === 'latch' ? `LATCH ${fw.arp.latch ? 'OFF' : 'ON'}` : fn.label}`);
      return;
    }
    if (heldKeysRef.current.has(semitone)) return;
    const wasEmpty = heldKeysRef.current.size === 0;
    heldKeysRef.current.set(semitone, note);
    syncKeys();
    setLastNote(note);
    if (fw.arpOn) {
      const held = [...heldKeysRef.current.values()];
      if (fw.arp.latch) feedArp(wasEmpty ? [note] : [...arpInputRef.current.filter((n) => n !== note), note]);
      else feedArp(held);
      return;
    }
    simulateKeysRef.current([0x90, note, 100]);
  };

  const releaseKey = (semitone: number) => {
    if (stickyRef.current.has(semitone)) return;
    const note = heldKeysRef.current.get(semitone);
    if (note === undefined) return;
    heldKeysRef.current.delete(semitone);
    syncKeys();
    const fw = firmware.current;
    if (fw.arpOn) {
      if (!fw.arp.latch) feedArp([...heldKeysRef.current.values()]);
      return;
    }
    simulateKeysRef.current([0x80, note, 0]);
  };

  const toggleSticky = (semitone: number) => {
    if (stickyRef.current.has(semitone)) {
      stickyRef.current.delete(semitone);
      releaseKey(semitone);
    } else {
      pressKey(semitone, baseMidi + semitone);
      if (heldKeysRef.current.has(semitone)) stickyRef.current.add(semitone);
    }
  };

  const keyPointerDown = (event: ReactPointerEvent<HTMLButtonElement>, semitone: number) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    if (stickyRef.current.has(semitone)) {
      toggleSticky(semitone);
      return;
    }
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture can fail for synthetic pointer events.
    }
    pressKey(semitone, baseMidi + semitone);
  };

  const keyKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, semitone: number) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (!event.repeat) pressKey(semitone, baseMidi + semitone);
  };

  const keyKeyUp = (event: ReactKeyboardEvent<HTMLButtonElement>, semitone: number) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    releaseKey(semitone);
  };

  /* ---------------- Pads ---------------- */
  const bankIndex = padBank === 'B' ? 1 : 0;
  const heldPadsRef = useRef(new Map<number, HeldPad>()); // physical pad number 1–8
  const [activePads, setActivePads] = useState<ReadonlySet<number>>(() => new Set());
  const [repeatFlash, setRepeatFlash] = useState<ReadonlySet<number>>(() => new Set());
  const [padVel, setPadVel] = useState<Record<number, number>>({});

  const flashRepeat = (padNumber: number) => {
    setRepeatFlash((prev) => new Set(prev).add(padNumber));
    window.setTimeout(() => setRepeatFlash((prev) => {
      const next = new Set(prev);
      next.delete(padNumber);
      return next;
    }), 60);
  };

  const pressPad = (padNumber: number, logicalIndex: number, velocity: number) => {
    if (heldPadsRef.current.has(padNumber)) return;
    const padNote = padNotes[logicalIndex] ?? AKAI_SEQUENCE_NOTES[logicalIndex] ?? { note: 36 + logicalIndex, channel: 9 };
    setPadVel((prev) => ({ ...prev, [padNumber]: velocity }));

    if (progSelect) {
      // PROG SELECT + PAD 5–8 = PROG 1–4 (serigrafía de los pads superiores).
      heldPadsRef.current.set(padNumber, { kind: 'select' });
      if (padNumber >= 5) {
        const bank = AKAI_BANKS[padNumber - 5];
        if (bank && onKnobBankChange) {
          onKnobBankChange(bank.id);
          say(`PROG ${padNumber - 4} → ${t('Banco de perillas', 'Knob bank')} ${bank.id.toUpperCase()} · ${t(bank.es, bank.en)}`);
        } else {
          say(`PROG ${padNumber - 4} · ${t('sin banco asignado en el Laboratorio', 'no Lab bank assigned')}`);
        }
        setProgSelect(false);
      } else {
        say(t('PROG SELECT: pulsa PAD 5–8 (PROG 1–4)', 'PROG SELECT: press PAD 5–8 (PROG 1–4)'));
      }
    } else if (progChange) {
      heldPadsRef.current.set(padNumber, { kind: 'program' });
      simulateRef.current([0xc0 | padNote.channel, logicalIndex]);
    } else if (padMode === 'cc') {
      const controller = AKAI_PAD_CC + logicalIndex;
      heldPadsRef.current.set(padNumber, { kind: 'cc', channel: padNote.channel, controller });
      simulateRef.current([0xb0 | padNote.channel, controller, 127]);
    } else {
      const send = () => simulateRef.current([0x90 | padNote.channel, padNote.note, velocity]);
      send();
      let repeat: number | null = null;
      if (noteRepeat && !padSequencer) {
        // NOTE REPEAT: redispara el pad a la división/tempo del arpegiador.
        let stepIndex = 0;
        const loop = () => {
          const { arp: settings, tempo: bpm } = firmware.current;
          const ms = arpStepMs(bpm, settings.division, stepIndex, settings.swing);
          stepIndex += 1;
          repeat = window.setTimeout(() => {
            simulateRef.current([0x80 | padNote.channel, padNote.note, 0]);
            send();
            flashRepeat(padNumber);
            loop();
            const held = heldPadsRef.current.get(padNumber);
            if (held?.kind === 'note') held.repeat = repeat;
          }, ms);
          const held = heldPadsRef.current.get(padNumber);
          if (held?.kind === 'note') held.repeat = repeat;
        };
        heldPadsRef.current.set(padNumber, { kind: 'note', channel: padNote.channel, note: padNote.note, repeat: null });
        loop();
      } else {
        heldPadsRef.current.set(padNumber, { kind: 'note', channel: padNote.channel, note: padNote.note, repeat });
      }
    }
    setActivePads(new Set(heldPadsRef.current.keys()));
  };

  const releasePad = (padNumber: number) => {
    const held = heldPadsRef.current.get(padNumber);
    if (!held) return;
    heldPadsRef.current.delete(padNumber);
    setActivePads(new Set(heldPadsRef.current.keys()));
    if (held.kind === 'note') {
      if (held.repeat !== null) window.clearTimeout(held.repeat);
      simulateRef.current([0x80 | held.channel, held.note, 0]);
    } else if (held.kind === 'cc') {
      simulateRef.current([0xb0 | held.channel, held.controller, 0]);
    }
  };

  const padPointerDown = (event: ReactPointerEvent<HTMLButtonElement>, padNumber: number, logicalIndex: number) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture can fail for synthetic pointer events.
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const yNorm = rect.height > 0 ? (event.clientY - rect.top) / rect.height : 0.3;
    pressPad(padNumber, logicalIndex, padVelocity(yNorm, fullLevel));
  };

  const padKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, padNumber: number, logicalIndex: number) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (!event.repeat) pressPad(padNumber, logicalIndex, fullLevel ? 127 : 100);
  };

  const padKeyUp = (event: ReactKeyboardEvent<HTMLButtonElement>, padNumber: number) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    releasePad(padNumber);
  };

  /* ---------------- Joystick ---------------- */
  const bendEnabled = !activeSections || activeSections.includes('osc');
  const modEnabled = !activeSections || activeSections.includes('modulation');
  const [bend, setBend] = useState(0);
  const bendRef = useRef(0);
  const [joyDragging, setJoyDragging] = useState(false);
  const [dragDepth, setDragDepth] = useState<number | null>(null);
  const joyDragRef = useRef<{ pointerId: number; startY: number; startDepth: number; lastCc: number } | null>(null);
  const depthRef = useRef(clamp(patch.lfoDepth, 0, 1));
  if (!joyDragRef.current) depthRef.current = clamp(patch.lfoDepth, 0, 1);
  const currentDepth = clamp(patch.lfoDepth, 0, 1);
  const displayDepth = dragDepth ?? currentDepth;

  const centerBend = () => {
    if (bendRef.current === 0) return;
    bendRef.current = 0;
    setBend(0);
    simulatePitchBend(8192);
  };

  const applyBend = (norm: number) => {
    if (!bendEnabled) {
      if (bendRef.current !== 0) centerBend();
      return;
    }
    const deadZone = Math.abs(norm) < 0.025 ? 0 : clamp(norm, -1, 1);
    const v14 = clamp(Math.round(8192 + deadZone * 8191), 0, 16383);
    const prevV14 = clamp(Math.round(8192 + bendRef.current * 8191), 0, 16383);
    if (v14 === prevV14) return;
    const quantized = (v14 - 8192) / 8191;
    bendRef.current = quantized;
    setBend(quantized);
    simulatePitchBend(v14);
  };

  const endJoyDrag = () => {
    if (!joyDragRef.current) return;
    joyDragRef.current = null;
    setJoyDragging(false);
    setDragDepth(null);
    centerBend();
  };

  const joyPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (!bendEnabled && !modEnabled) return;
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture can fail for synthetic pointer events.
    }
    const startDepth = clamp(patch.lfoDepth, 0, 1);
    joyDragRef.current = { pointerId: event.pointerId, startY: event.clientY, startDepth, lastCc: Math.round(startDepth * 127) };
    depthRef.current = startDepth;
    setDragDepth(startDepth);
    setJoyDragging(true);
  };

  const joyPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = joyDragRef.current;
    if (!drag) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (bendEnabled) applyBend((event.clientX - (rect.left + rect.width / 2)) / (rect.width * JOY_BEND_RADIUS));
    if (modEnabled) {
      const nextDepth = clamp(drag.startDepth + (drag.startY - event.clientY) / Math.max(24, rect.height * JOY_DEPTH_TRAVEL), 0, 1);
      const nextCc = Math.round(nextDepth * 127);
      if (nextCc !== drag.lastCc) {
        drag.lastCc = nextCc;
        depthRef.current = nextDepth;
        setDragDepth(nextDepth);
        simulateRef.current([0xb0, 16, nextCc]);
      }
    }
  };

  const joyKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      if (!bendEnabled) return;
      event.preventDefault();
      applyBend(bendRef.current + (event.key === 'ArrowRight' ? 0.25 : -0.25));
      return;
    }
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      if (!modEnabled) return;
      event.preventDefault();
      const stepDepth = event.shiftKey ? 0.02 : 0.05;
      const nextDepth = clamp(depthRef.current + (event.key === 'ArrowUp' ? stepDepth : -stepDepth), 0, 1);
      depthRef.current = nextDepth;
      simulateRef.current([0xb0, 16, Math.round(nextDepth * 127)]);
      return;
    }
    if (event.key === 'Escape' || event.key === 'Home') {
      event.preventDefault();
      centerBend();
    }
  };

  /* ---------------- Release-all safety net ---------------- */
  const releaseAll = (updateState: boolean) => {
    stickyRef.current.clear();
    if (!firmware.current.arpOn) heldKeysRef.current.forEach((note) => simulateKeysRef.current([0x80, note, 0]));
    heldKeysRef.current.clear();
    if (!firmware.current.arp.latch || !updateState) stopArp(true);
    heldPadsRef.current.forEach((held) => {
      if (held.kind === 'note') {
        if (held.repeat !== null) window.clearTimeout(held.repeat);
        simulateRef.current([0x80 | held.channel, held.note, 0]);
      } else if (held.kind === 'cc') simulateRef.current([0xb0 | held.channel, held.controller, 0]);
    });
    heldPadsRef.current.clear();
    if (bendRef.current !== 0) {
      bendRef.current = 0;
      simulatePitchBend(8192);
    }
    joyDragRef.current = null;
    if (updateState) {
      setActiveKeys(new Set());
      setActivePads(new Set());
      setBend(0);
      setJoyDragging(false);
      setDragDepth(null);
    }
  };

  useEffect(() => {
    const onBlur = () => releaseAll(true);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') releaseAll(true);
    };
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
      releaseAll(false);
    };
    // releaseAll only touches refs/stable setters; registered once for the viewer lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------------- Knobs ---------------- */
  const selectedBank: AkaiBankDef = AKAI_BANKS.find((item) => item.id === knobBank) ?? AKAI_BANKS[0];
  const bankPos = AKAI_BANKS.findIndex((item) => item.id === selectedBank.id);
  const knobs: readonly AkaiKnobDef[] = selectedBank.knobs;
  const inactiveText = t('Módulo inactivo', 'Inactive module');
  const [focusKnob, setFocusKnob] = useState<number | null>(null);

  const changeKnob = (index: number, cc: number) => {
    setFocusKnob(index);
    simulateRef.current([0xb0, AKAI_KNOB_ALIAS_CC + index, clamp(Math.round(cc), 0, 127)]);
  };

  const cycleKnobBank = (dir: number) => {
    if (!onKnobBankChange) return;
    const next = AKAI_BANKS[(bankPos + dir + AKAI_BANKS.length) % AKAI_BANKS.length];
    onKnobBankChange(next.id);
  };

  /* ---------------- Pad labels ---------------- */
  const describePad = (logicalIndex: number) => {
    const padNote = padNotes[logicalIndex] ?? AKAI_SEQUENCE_NOTES[logicalIndex] ?? { note: 36 + logicalIndex, channel: 9 };
    const padNumber = (logicalIndex % 8) + 1;
    if (progSelect) {
      const bank = padNumber >= 5 ? AKAI_BANKS[padNumber - 5] : undefined;
      return {
        main: padNumber >= 5 ? `PROG ${padNumber - 4}` : '—',
        sub: bank ? `${t('Banco', 'Bank')} ${bank.id.toUpperCase()}` : padNumber >= 5 ? t('libre', 'free') : '',
        tip: bank ? `PROG ${padNumber - 4} → ${t(bank.es, bank.en)}` : 'PROG SELECT',
        isCurrent: bank?.id === selectedBank.id,
      };
    }
    if (progChange) {
      const bank = AKAI_BANKS[logicalIndex];
      return {
        main: `PC ${logicalIndex}`,
        sub: bank ? `${t('Banco', 'Bank')} ${bank.id.toUpperCase()}` : '',
        tip: bank
          ? `Program Change ${logicalIndex} → ${t('banco de perillas', 'knob bank')} ${bank.id.toUpperCase()}`
          : `Program Change ${logicalIndex}`,
        isCurrent: bank?.id === selectedBank.id,
      };
    }
    if (padSequencer) {
      const enabled = Boolean(steps?.[logicalIndex]?.enabled);
      return {
        main: String(logicalIndex + 1),
        sub: enabled ? 'ON' : 'OFF',
        tip: t(`Paso ${logicalIndex + 1} · ${enabled ? 'activado' : 'desactivado'}`, `Step ${logicalIndex + 1} · ${enabled ? 'on' : 'off'}`),
        isCurrent: false,
      };
    }
    if (padMode === 'cc') {
      const action = AKAI_PAD_ACTIONS[logicalIndex];
      if (action.type === 'bank') {
        return {
          main: t('Banco', 'Bank'),
          sub: action.direction < 0 ? '◀' : '▶',
          tip: action.direction < 0 ? t('Banco de perillas anterior', 'Previous knob bank') : t('Banco de perillas siguiente', 'Next knob bank'),
          isCurrent: false,
        };
      }
      const { param, value } = action.change;
      return {
        main: choiceParamShort(param, locale),
        sub: padChoiceValue(param, String(value), locale),
        tip: `${choiceParamName(param, locale)}: ${choiceValueText(param, String(value), locale)}`,
        isCurrent: String(patch[param]) === String(value),
      };
    }
    const name = noteName(padNote.note);
    return {
      main: name,
      sub: `MIDI ${padNote.note}`,
      tip: t(`Nota ${name} · MIDI ${padNote.note}`, `Note ${name} · MIDI ${padNote.note}`),
      isCurrent: false,
    };
  };

  /* ---------------- Physical Akai mirroring ---------------- */
  const hardwareKeys = new Set(hardware?.keys ?? []);
  const hardwarePads = new Set(hardware?.pads ?? []);
  const touch = hardware?.touch ?? null;
  const live = useLatestRef({ padBank, padMode, padSequencer, currentOctave, onPadBankChange, onPadModeChange, onOctaveChange });

  useEffect(() => {
    if (!touch) return;
    if (touch.kind === 'knob') setFocusKnob(touch.index);
    if (touch.source !== 'hardware') return;
    const current = live.current;
    if (touch.kind === 'pad' && touch.on) {
      // The Akai does not report its BANK A/B or CC buttons, so infer them from what the pad sent.
      const bank = touch.index < 8 ? 'A' : 'B';
      if (bank !== current.padBank) current.onPadBankChange(bank);
      if (!current.padSequencer && touch.mode !== current.padMode) current.onPadModeChange(touch.mode);
    }
    if (touch.kind === 'key' && touch.on) {
      setLastNote(touch.note);
      let next = current.currentOctave;
      while (next > MIN_OCTAVE && touch.note < (next + 1) * 12) next -= 1;
      while (next < MAX_OCTAVE && touch.note > (next + 1) * 12 + KEYBOARD_KEY_COUNT - 1) next += 1;
      if (next !== current.currentOctave) current.onOctaveChange(next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [touch?.id]);

  /** Physical knob position (0–1) when the hardware and the patch disagree, e.g. after loading a preset. */
  const knobPickup = (index: number, raw: number): number | null => {
    const mapped = mapControlChange('akai-mpk-mini-mk2', AKAI_KNOB_ALIAS_CC + index, raw, undefined, knobBank);
    if (!mapped) return null;
    const current = patch[mapped.param];
    const same = typeof current === 'number' && typeof mapped.value === 'number'
      ? Math.abs(current - mapped.value) <= Math.max(1e-6, Math.abs(mapped.value) * 0.01)
      : current === mapped.value;
    return same ? null : raw / 127;
  };

  /* ---------------- Button handlers ---------------- */
  const toggleArp = () => {
    if (arpEdit) {
      setArpEdit(false);
      say(t('ARP: edición cerrada', 'ARP: edit closed'));
      return;
    }
    const next = !arpOn;
    setArpOn(next);
    firmware.current = { ...firmware.current, arpOn: next };
    // Las notas que estaban sonando pasan al arpegiador (o vuelven a sonar normal).
    const held = [...heldKeysRef.current.values()];
    if (next) {
      held.forEach((note) => simulateKeysRef.current([0x80, note, 0]));
      feedArp(held);
    } else {
      stopArp(true);
      held.forEach((note) => simulateKeysRef.current([0x90, note, 100]));
    }
    say(next ? `ARP ON · ${arp.mode} ${arp.division}` : 'ARP OFF');
  };

  const toggleArpEdit = () => {
    setArpEdit((prev) => !prev);
    say(arpEdit ? t('ARP: edición cerrada', 'ARP: edit closed') : t('ARP: pulsa una tecla para elegir su ajuste', 'ARP: press a key to pick its setting'));
  };

  const tap = () => {
    const result = tapTempo(tapsRef.current, performance.now());
    tapsRef.current = result.taps;
    if (result.tempo) {
      setTempo(result.tempo);
      say(`TAP TEMPO · ${result.tempo} BPM`);
    } else {
      say(t('TAP TEMPO: sigue pulsando al ritmo', 'TAP TEMPO: keep tapping in time'));
    }
  };

  const changeOctave = (dir: number) => {
    const next = clamp(currentOctave + dir, MIN_OCTAVE, MAX_OCTAVE);
    if (next === currentOctave) return;
    onOctaveChange(next);
    say(`OCTAVE ${next - HOME_OCTAVE > 0 ? '+' : ''}${next - HOME_OCTAVE} · ${noteName((next + 1) * 12)}–${noteName((next + 1) * 12 + 24)}`);
  };

  /* ---------------- Derived display ---------------- */
  const keyRange = `${noteName(baseMidi)}–${noteName(baseMidi + KEYBOARD_KEY_COUNT - 1)}`;
  const shownBend = joyDragging || bend !== 0 ? bend : hardware?.bend ?? 0;
  const signedBend = shownBend * 2;
  const joyTip = `${t('Joystick', 'Joystick')}: ↔ ${signedBend >= 0 ? '+' : ''}${signedBend.toFixed(2)} st · ↕ LFO ${Math.round(displayDepth * 100)}%`;
  const joyStyle: CSSProperties & Record<'--akai-joy-x' | '--akai-joy-y', string> = {
    ...centeredStyle(JOY_CENTER.x, JOY_CENTER.y, JOY_DIAMETER),
    '--akai-joy-x': `${shownBend * JOY_THUMB_TRAVEL}%`,
    '--akai-joy-y': `${(1 - 2 * displayDepth) * JOY_THUMB_TRAVEL}%`,
  };
  const beatStyle = { '--akai-beat': `${60 / tempo}s` } as CSSProperties;
  const padModeLabel = progSelect ? 'PROG SELECT' : progChange ? 'PROG CHANGE' : padSequencer ? t('SECUENCIADOR', 'SEQUENCER') : padMode === 'cc' ? 'CC' : t('NOTAS', 'NOTES');

  const leds: Record<PanelButtonKey, Led> = {
    arp: arpEdit ? 'blink' : arpOn ? 'red' : 'off',
    tap: arpOn || noteRepeat ? 'tempo' : 'off',
    octDown: currentOctave < HOME_OCTAVE ? 'red' : 'off',
    octUp: currentOctave > HOME_OCTAVE ? 'red' : 'off',
    fullLevel: fullLevel ? 'red' : 'off',
    noteRepeat: noteRepeat ? 'red' : 'off',
    bank: padBank === 'B' ? 'green' : 'off',
    cc: padMode === 'cc' && !progChange ? 'red' : 'off',
    progChange: progChange ? 'red' : 'off',
    progSelect: progSelect ? 'blink' : 'off',
  };

  const touchText = (() => {
    if (message) return message.text;
    if (!touch) return null;
    switch (touch.kind) {
      case 'pad': {
        const { tip } = describePad(touch.index);
        return `Pad ${touch.index < 8 ? 'A' : 'B'}${(touch.index % 8) + 1} · ${tip}${touch.mode === 'notes' ? ` · vel ${touch.velocity}` : ''}`;
      }
      case 'key':
        return `${t('Tecla', 'Key')} ${noteName(touch.note)} · MIDI ${touch.note} · vel ${touch.velocity}`;
      case 'bend':
        return `Joystick ↔ Pitch Bend ${touch.value * 2 >= 0 ? '+' : ''}${(touch.value * 2).toFixed(2)} st`;
      case 'mod':
        return `Joystick ↕ LFO ${Math.round(patch.lfoDepth * 100)}% · CC 16 = ${touch.value}`;
      case 'program': {
        const selected = AKAI_BANKS[touch.program];
        return selected ? `Program Change ${touch.program} → ${t('banco', 'bank')} ${selected.id.toUpperCase()}` : `Program Change ${touch.program}`;
      }
      case 'knob': {
        const knob = knobs[touch.index];
        return knob ? `K${touch.index + 1} ${knobCaption(knob, locale)} → ${formatKnobValue(knob, patch, locale)}${touch.source === 'hardware' ? ` · CC ${touch.controller} = ${touch.value}` : ''}` : null;
      }
    }
  })();

  useEffect(() => {
    if (!message) return;
    const id = window.setTimeout(() => setMessage(null), 2200);
    return () => window.clearTimeout(id);
  }, [message]);

  const padPointerEnd = (padNumber: number) => () => releasePad(padNumber);

  return (
    <div className="akai-viewer">
      {/* ---------- Pantalla: valores de K1–K8 siempre visibles ---------- */}
      <div className="akai-display" style={beatStyle}>
        <div className="akai-display-top">
          <span className={`akai-led ${device ? 'is-on' : ''}`} aria-hidden="true" />
          <span className="akai-display-device">{device ?? t('Sin Akai conectado', 'No Akai connected')}</span>
          <span className="akai-display-event" role="status" aria-live="polite">
            {touchText ?? t('Toca una tecla y gira una perilla: el sonido cambia en vivo', 'Hold a key and turn a knob: the sound changes live')}
          </span>
        </div>
        <div className="akai-display-bank">
          <button type="button" className="akai-bank-arrow" onClick={() => cycleKnobBank(-1)} disabled={!onKnobBankChange} aria-label={t('Banco de perillas anterior', 'Previous knob bank')}>
            ◀
          </button>
          <span>
            <b>{t('BANCO', 'BANK')} {selectedBank.id.toUpperCase()}</b> · {t(selectedBank.es, selectedBank.en)}
          </span>
          <button type="button" className="akai-bank-arrow" onClick={() => cycleKnobBank(1)} disabled={!onKnobBankChange} aria-label={t('Banco de perillas siguiente', 'Next knob bank')}>
            ▶
          </button>
        </div>
        <div className="akai-cells">
          {knobs.map((knob, index) => {
            const position = getKnobPosition(knob, patch);
            const norm = position.max > 0 ? position.value / position.max : 0;
            return (
              <DisplayKnobCell
                key={`${selectedBank.id}-${index}`}
                index={index}
                name={knobCaption(knob, locale)}
                valueText={formatKnobValue(knob, patch, locale)}
                norm={norm}
                disabled={Boolean(activeSections && !activeSections.includes(knob.section))}
                active={focusKnob === index}
                onFocusKnob={() => setFocusKnob(index)}
                onNorm={(next) => changeKnob(index, clamp(next, 0, 1) * 127)}
              />
            );
          })}
        </div>
        <div className="akai-display-status">
          <span>OCT {currentOctave - HOME_OCTAVE > 0 ? '+' : ''}{currentOctave - HOME_OCTAVE} · {keyRange}</span>
          <span>PADS {padBank} · {padModeLabel}</span>
          <span className={arpOn ? 'is-on' : ''}>
            ARP {arpOn ? 'ON' : 'OFF'} · {arp.mode} {arp.division} · OCT {arp.octaves} · SW {arp.swing}%{arp.latch ? ' · LATCH' : ''}
          </span>
          <span className={arpOn || noteRepeat ? 'is-on' : ''}>
            <i className="akai-beat-dot" aria-hidden="true" /> {tempo} BPM
          </span>
          {fullLevel && <span className="is-on">FULL LEVEL</span>}
          {noteRepeat && <span className="is-on">NOTE REPEAT</span>}
          {lastNote !== null && <span>{t('Nota', 'Note')} {noteName(lastNote)}</span>}
        </div>
      </div>

      <p className="akai-scroll-hint">{t('Desliza el visor para ver todos los controles.', 'Swipe across the viewer to see all controls.')}</p>
      <div className="machine-replica">
        <div className={`machine-bench akai-bench ${arpEdit ? 'is-arp-edit' : ''}`} data-synth="akai-mpk-mini-mk2" style={beatStyle}>
          <img
            src={imageUrl}
            alt={t('Akai MPK Mini MKII: teclado de 25 teclas, 8 pads, 8 perillas y joystick', 'Akai MPK Mini MKII: 25-key keyboard, 8 pads, 8 knobs and joystick')}
            draggable={false}
          />
          <div className="akai-overlay">
            {/* Serigrafía del arpegiador sobre las teclas (se ilumina el ajuste activo) */}
            <div className="akai-layer akai-layer--arp" aria-hidden="true">
              {ARP_KEY_FUNCTIONS.map((fn, semitone) => (
                <span
                  key={fn.label}
                  className={`akai-arp-mark ${isArpKeyActive(arp, semitone) ? 'is-on' : ''}`}
                  style={{ left: pct(KEY_CENTER_X[semitone], IMG_W), top: pct(ARP_LABEL_Y, IMG_H) }}
                />
              ))}
            </div>

            {/* 25 teclas */}
            <div className="akai-layer akai-layer--keys" role="group" aria-label={t('Teclado de 25 teclas', '25-key keyboard')}>
              {[...WHITE_KEY_SEMITONES.map((semitone, index) => ({ semitone, black: false, x: WHITE_KEY_LEFT[index], w: WHITE_KEY_WIDTH })), ...BLACK_KEYS.map((k) => ({ ...k, black: true }))].map(({ semitone, black, x, w }) => {
                const note = baseMidi + semitone;
                const name = noteName(note);
                const hw = hardwareKeys.has(note);
                const pressed = activeKeys.has(semitone) || hw;
                const arping = arpNote !== null && arpNote === note;
                const sticky = stickyRef.current.has(semitone);
                const fn = ARP_KEY_FUNCTIONS[semitone];
                const tip = arpEdit && fn ? `ARP · ${fn.label}` : `${name} · MIDI ${note}${sticky ? t(' · fijada (clic para soltar)', ' · held (click to release)') : ''}`;
                return (
                  <button
                    key={`${black ? 'b' : 'w'}-${semitone}`}
                    type="button"
                    className={`akai-photo-key ${black ? 'black' : 'white'} ${pressed ? 'pressed' : ''} ${hw ? 'is-hardware' : ''} ${arping ? 'is-arp' : ''} ${sticky ? 'is-sticky' : ''}`}
                    style={{
                      left: pct(x, IMG_W),
                      top: pct(black ? BLACK_KEY_TOP : WHITE_KEY_TOP, IMG_H),
                      width: pct(w, IMG_W),
                      height: pct(black ? BLACK_KEY_HEIGHT : WHITE_KEY_HEIGHT, IMG_H),
                    }}
                    aria-label={tip}
                    aria-pressed={pressed}
                    onPointerDown={(event) => keyPointerDown(event, semitone)}
                    onPointerUp={() => releaseKey(semitone)}
                    onPointerCancel={() => releaseKey(semitone)}
                    onLostPointerCapture={() => releaseKey(semitone)}
                    onContextMenu={(event) => {
                      event.preventDefault();
                      if (!arpEdit) toggleSticky(semitone);
                    }}
                    onKeyDown={(event) => keyKeyDown(event, semitone)}
                    onKeyUp={(event) => keyKeyUp(event, semitone)}
                    onBlur={() => releaseKey(semitone)}
                  >
                    {!black && <span className="akai-key-badge" aria-hidden="true">{name}</span>}
                    <span className="akai-tip akai-tip--knob akai-key-tip" aria-hidden="true">{tip}</span>
                  </button>
                );
              })}
            </div>

            {/* 8 pads retroiluminados */}
            <div className="akai-layer akai-layer--pads" role="group" aria-label={t(`Pads · banco ${padBank}`, `Pads · bank ${padBank}`)}>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((padNumber) => {
                const inBank = padNumber - 1;
                const logicalIndex = bankIndex * 8 + inBank;
                const col = inBank % 4;
                const top = padNumber > 4 ? PAD_ROW_TOP : PAD_ROW_BOTTOM;
                const pressed = activePads.has(padNumber);
                const hwPad = hardwarePads.has(logicalIndex);
                const stepEnabled = Boolean(steps?.[logicalIndex]?.enabled);
                const playing = padSequencer && playhead === logicalIndex;
                const { main, sub, tip, isCurrent } = describePad(logicalIndex);
                const lit = pressed || hwPad || repeatFlash.has(padNumber) || playing;
                const dim = !lit && ((padSequencer && stepEnabled) || isCurrent);
                const blink = progSelect && padNumber >= 5;
                const align = col === 0 ? 'akai-tip--left' : col === 3 ? 'akai-tip--right' : '';
                const velocity = hwPad && touch?.kind === 'pad' && touch.index === logicalIndex ? touch.velocity : pressed ? padVel[padNumber] ?? null : null;
                return (
                  <button
                    key={padNumber}
                    type="button"
                    className={`akai-pad ${lit ? 'lit' : dim ? 'dim' : ''} ${blink ? 'blink' : ''} ${playing ? 'playing' : ''} ${hwPad ? 'is-hardware' : ''}`}
                    style={{
                      left: pct(PAD_COLS[col] - 4, IMG_W),
                      top: pct(top - 4, IMG_H),
                      width: pct(PAD_WIDTH + 8, IMG_W),
                      height: pct(PAD_HEIGHT + 8, IMG_H),
                    }}
                    aria-label={`Pad ${padNumber}, ${tip}`}
                    aria-pressed={pressed}
                    onPointerDown={(event) => padPointerDown(event, padNumber, logicalIndex)}
                    onPointerUp={padPointerEnd(padNumber)}
                    onPointerCancel={padPointerEnd(padNumber)}
                    onLostPointerCapture={padPointerEnd(padNumber)}
                    onKeyDown={(event) => padKeyDown(event, padNumber, logicalIndex)}
                    onKeyUp={(event) => padKeyUp(event, padNumber)}
                    onBlur={() => releasePad(padNumber)}
                  >
                    <span className="akai-pad-face" aria-hidden="true">
                      <span className="akai-pad-main">{main}</span>
                      <span className="akai-pad-sub">{sub}</span>
                      {velocity !== null && <span className="akai-pad-velocity" style={{ width: `${(velocity / 127) * 100}%` }} />}
                    </span>
                    <span className={`akai-tip ${align}`} aria-hidden="true">
                      {tip}
                      {!fullLevel && !progSelect && !progChange ? t(' · golpea más arriba = más fuerte', ' · hit higher = louder') : ''}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 8 perillas */}
            <div className="akai-layer akai-layer--knobs" role="group" aria-label={t(`Perillas K1–K8 · banco ${selectedBank.id.toUpperCase()}`, `Knobs K1–K8 · bank ${selectedBank.id.toUpperCase()}`)}>
              {knobs.map((knob, index) => {
                const position = getKnobPosition(knob, patch);
                const center = KNOB_CENTERS[index];
                const raw = hardware?.knobs[index] ?? null;
                return (
                  <PhysicalKnob
                    key={`${selectedBank.id}-${index}`}
                    x={center.x}
                    y={center.y}
                    index={index}
                    label={`K${index + 1} · ${knobCaption(knob, locale)}`}
                    name={knobCaption(knob, locale)}
                    valueText={formatKnobValue(knob, patch, locale)}
                    value={position.value}
                    max={position.max}
                    disabled={Boolean(activeSections && !activeSections.includes(knob.section))}
                    inactiveText={inactiveText}
                    active={focusKnob === index}
                    onFocusKnob={() => setFocusKnob(index)}
                    onChangeCc={(cc) => changeKnob(index, cc)}
                    onReset={() => {
                      const initial = getKnobPosition(knob, INIT_PATCH);
                      changeKnob(index, initial.max > 0 ? Math.round((initial.value * 127) / initial.max) : 0);
                    }}
                    hardwareNorm={raw === null ? null : knobPickup(index, raw)}
                    hardwareText={t(`Perilla física en ${raw}/127: gírala hasta aquí para recoger el valor`, `Physical knob at ${raw}/127: turn it here to pick up the value`)}
                  />
                );
              })}
            </div>

            {/* Joystick */}
            <div className="akai-layer akai-layer--joystick">
              <div
                role="slider"
                tabIndex={0}
                aria-label={t('Joystick: pitch bend horizontal y modulación vertical', 'Joystick: horizontal pitch bend and vertical modulation')}
                aria-valuemin={0}
                aria-valuemax={127}
                aria-valuenow={Math.round(displayDepth * 127)}
                aria-valuetext={joyTip}
                aria-disabled={!bendEnabled && !modEnabled ? true : undefined}
                className={`akai-joystick ${joyDragging ? 'dragging' : ''} ${!bendEnabled && !modEnabled ? 'is-disabled' : ''}`}
                style={joyStyle}
                onPointerDown={joyPointerDown}
                onPointerMove={joyPointerMove}
                onPointerUp={endJoyDrag}
                onPointerCancel={endJoyDrag}
                onLostPointerCapture={endJoyDrag}
                onKeyDown={joyKeyDown}
                onKeyUp={(event) => {
                  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') centerBend();
                }}
                onBlur={() => {
                  centerBend();
                  endJoyDrag();
                }}
              >
                <span className="akai-joystick-thumb" aria-hidden="true" />
                <span className="akai-tip akai-tip--left akai-tip--joystick" aria-hidden="true">{joyTip}</span>
              </div>
            </div>

            {/* Botones con LED */}
            <div className="akai-layer akai-layer--buttons" role="group" aria-label={t('Botones del panel', 'Panel buttons')}>
              <PanelButton
                box={BUTTON_BOXES.arp}
                face={'ON/OFF'}
                led={leds.arp}
                align="left"
                label={t('Arpegiador ON/OFF (mantén pulsado para editar)', 'Arpeggiator ON/OFF (hold to edit)')}
                tip={arpEdit
                  ? t('Edición ARP: pulsa una tecla (1/4…SWING). Clic aquí para salir.', 'ARP edit: press a key (1/4…SWING). Click here to exit.')
                  : t(`ARP ${arpOn ? 'ON' : 'OFF'} · clic = encender/apagar · mantener o clic derecho = editar ajustes en las teclas`, `ARP ${arpOn ? 'ON' : 'OFF'} · click = on/off · hold or right-click = edit settings on the keys`)}
                onPress={toggleArp}
                onLongPress={toggleArpEdit}
              />
              <PanelButton
                box={BUTTON_BOXES.tap}
                face={'TAP\nTEMPO'}
                led={leds.tap}
                align="left"
                label={`Tap tempo ${tempo} BPM`}
                tip={t(`TAP TEMPO · ${tempo} BPM · pulsa al ritmo (arpegiador y Note Repeat)`, `TAP TEMPO · ${tempo} BPM · tap in time (arpeggiator and Note Repeat)`)}
                onPress={tap}
              />
              <PanelButton
                box={BUTTON_BOXES.octDown}
                face={'OCTAVE ▼'}
                led={leds.octDown}
                align="left"
                disabled={currentOctave <= MIN_OCTAVE}
                label="OCTAVE ▼"
                tip={`OCTAVE ▼ · ${keyRange}`}
                onPress={() => changeOctave(-1)}
              />
              <PanelButton
                box={BUTTON_BOXES.octUp}
                face={'OCTAVE ▲'}
                led={leds.octUp}
                align="left"
                disabled={currentOctave >= MAX_OCTAVE}
                label="OCTAVE ▲"
                tip={`OCTAVE ▲ · ${keyRange}`}
                onPress={() => changeOctave(1)}
              />
              <PanelButton
                box={BUTTON_BOXES.fullLevel}
                face={'FULL\nLEVEL'}
                led={leds.fullLevel}
                align="left"
                label="FULL LEVEL"
                tip={t('FULL LEVEL: los pads suenan siempre a velocidad 127', 'FULL LEVEL: pads always play at velocity 127')}
                onPress={() => {
                  setFullLevel((v) => !v);
                  say(`FULL LEVEL ${fullLevel ? 'OFF' : 'ON'}`);
                }}
              />
              <PanelButton
                box={BUTTON_BOXES.noteRepeat}
                face={'NOTE\nREPEAT'}
                led={leds.noteRepeat}
                align="left"
                label="NOTE REPEAT"
                tip={t('NOTE REPEAT: mientras mantienes un pad se repite a la división del ARP y al tempo', 'NOTE REPEAT: a held pad retriggers at the ARP division and tempo')}
                onPress={() => {
                  setNoteRepeat((v) => !v);
                  say(`NOTE REPEAT ${noteRepeat ? 'OFF' : `ON · ${arp.division} · ${tempo} BPM`}`);
                }}
              />
              <PanelButton
                box={BUTTON_BOXES.bank}
                face={'BANK\nA/B'}
                led={leds.bank}
                align="center"
                label={`BANK A/B · ${padBank}`}
                tip={t(`BANK A/B: pads del banco ${padBank} (${padBank === 'A' ? 'LED apagado' : 'LED verde'})`, `BANK A/B: pad bank ${padBank} (${padBank === 'A' ? 'LED off' : 'green LED'})`)}
                onPress={() => onPadBankChange(padBank === 'A' ? 'B' : 'A')}
              />
              <PanelButton
                box={BUTTON_BOXES.cc}
                face={'CC'}
                led={leds.cc}
                align="center"
                label={`CC · ${padMode === 'cc' ? 'ON' : 'OFF'}`}
                tip={t('CC: los pads envían controles (cambian ondas, filtro y destino LFO)', 'CC: pads send controls (switch waves, filter and LFO target)')}
                onPress={() => {
                  setProgChange(false);
                  onPadModeChange(padMode === 'cc' && !progChange ? 'notes' : 'cc');
                }}
              />
              <PanelButton
                box={BUTTON_BOXES.progChange}
                face={'PROG\nCHANGE'}
                led={leds.progChange}
                align="right"
                label={`PROG CHANGE · ${progChange ? 'ON' : 'OFF'}`}
                tip={t('PROG CHANGE: los pads envían Program Change (PC 0–2 = bancos de perillas A–C)', 'PROG CHANGE: pads send Program Change (PC 0–2 = knob banks A–C)')}
                onPress={() => {
                  const next = !progChange;
                  setProgChange(next);
                  if (next && padMode === 'cc') onPadModeChange('notes');
                  say(`PROG CHANGE ${next ? 'ON' : 'OFF'}`);
                }}
              />
              <PanelButton
                box={BUTTON_BOXES.progSelect}
                face={'PROG\nSELECT'}
                led={leds.progSelect}
                align="right"
                label="PROG SELECT"
                tip={t('PROG SELECT + PAD 5–8: elige PROG 1–4 (bancos de perillas A–C)', 'PROG SELECT + PAD 5–8: choose PROG 1–4 (knob banks A–C)')}
                onPress={() => {
                  setProgSelect((v) => !v);
                  say(progSelect ? 'PROG SELECT OFF' : t('PROG SELECT: pulsa PAD 5–8', 'PROG SELECT: press PAD 5–8'));
                }}
              />

              <span className="akai-sr-only" aria-live="polite">
                {t(
                  `Banco de pads ${padBank}, modo ${padModeLabel}, octava ${keyRange}, arpegiador ${arpOn ? 'encendido' : 'apagado'}.`,
                  `Pad bank ${padBank}, ${padModeLabel} mode, octave ${keyRange}, arpeggiator ${arpOn ? 'on' : 'off'}.`,
                )}
              </span>
            </div>
          </div>
        </div>
      </div>
      <p className="akai-help">
        {t(
          'Perillas: arrastra arriba/abajo o izquierda/derecha (Shift = fino), rueda o flechas; doble clic = Init. También puedes arrastrar las celdas de la pantalla. Clic derecho en una tecla la deja sonando para escuchar las perillas; o activa ARP con LATCH (mantén ON/OFF y pulsa la tecla LATCH).',
          'Knobs: drag up/down or left/right (Shift = fine), wheel or arrows; double-click = Init. You can also drag the display cells. Right-click a key to keep it sounding while you turn knobs, or enable ARP with LATCH (hold ON/OFF and press the LATCH key).',
        )}
      </p>
    </div>
  );
}
