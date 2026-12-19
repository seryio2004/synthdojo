import {
  useEffect,
  useId,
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
const KNOB_DIAMETER = 60;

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

type HardwareOnlyKey = 'arp' | 'tap' | 'fullLevel' | 'noteRepeat' | 'progChange' | 'progSelect';

const HARDWARE_ONLY_BUTTONS: readonly {
  key: HardwareOnlyKey;
  box: Box;
  align: 'left' | 'center';
}[] = [
  { key: 'arp', box: BUTTON_BOXES.arp, align: 'left' },
  { key: 'tap', box: BUTTON_BOXES.tap, align: 'left' },
  { key: 'fullLevel', box: BUTTON_BOXES.fullLevel, align: 'left' },
  { key: 'noteRepeat', box: BUTTON_BOXES.noteRepeat, align: 'left' },
  { key: 'progChange', box: BUTTON_BOXES.progChange, align: 'center' },
  { key: 'progSelect', box: BUTTON_BOXES.progSelect, align: 'center' },
];

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

type AkaiBankDef = (typeof AKAI_BANKS)[number];
type AkaiKnobDef = AkaiBankDef['knobs'][number];

function pct(value: number, total: number) {
  return `${(value / total) * 100}%`;
}

function boxStyle(box: Box): CSSProperties {
  return {
    left: pct(box.x, IMG_W),
    top: pct(box.y, IMG_H),
    width: pct(box.w, IMG_W),
    height: pct(box.h, IMG_H),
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

/* Short value labels for the small CC-mode pad tiles. */
function padChoiceValue(param: string, value: string, locale: Locale): string {
  if (param === 'osc1Wave' || param === 'osc2Wave') return waveLabel(value as WaveType, locale);
  if (param === 'filterType') {
    switch (value) {
      case 'lowpass': return t_en_es(locale, 'Paso bajo', 'Low pass');
      case 'highpass': return t_en_es(locale, 'Paso alto', 'High pass');
      default: return t_en_es(locale, 'Pasa banda', 'Band pass');
    }
  }
  if (param === 'lfoTarget') return lfoTargetLabel(value as LfoTarget, locale);
  return value;
}

function t_en_es(locale: Locale, es: string, en: string) {
  return locale === 'en' ? en : es;
}

/* Compact knob captions shown persistently under each knob. */
const KNOB_CAPTIONS: Record<string, [es: string, en: string]> = {
  filterCutoff: ['Corte', 'Cutoff'],
  filterResonance: ['Resonancia', 'Resonance'],
  filterEnvAmount: ['Env. filtro', 'Filter Env'],
  lfoRate: ['Vel. LFO', 'LFO Rate'],
  lfoDepth: ['Prof. LFO', 'LFO Depth'],
  attack: ['Ataque', 'Attack'],
  release: ['Release', 'Release'],
  drive: ['Drive', 'Drive'],
  osc1Octave: ['OSC 1 8va', 'OSC 1 Oct'],
  osc2Mix: ['Mezcla OSC 2', 'OSC 2 Mix'],
  osc2Detune: ['Detune', 'Detune'],
  osc2Semi: ['Semitonos', 'Semitones'],
  subLevel: ['Sub 8va', 'Sub Oct'],
  decay: ['Decaim.', 'Decay'],
  sustain: ['Sostén', 'Sustain'],
  delayMix: ['Delay', 'Delay'],
  osc1Wave: ['Onda OSC 1', 'OSC 1 Wave'],
  osc2Wave: ['Onda OSC 2', 'OSC 2 Wave'],
  filterType: ['Tipo filtro', 'Filter Type'],
  lfoTarget: ['Destino LFO', 'LFO Target'],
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
      return `${value.toFixed(1)}`;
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

const KNOB_SWEEP = 270;
const KNOB_RING_RADIUS = 27;

/** Rotary knob overlay drawn around the photographed knob. */
function OverlayKnob({
  x,
  y,
  label,
  caption,
  valueText,
  value,
  max,
  disabled,
  inactiveText,
  align,
  onChangeCc,
  onReset,
  hardwareNorm,
  hardwareText,
  touched,
}: {
  x: number;
  y: number;
  label: string;
  caption: string;
  valueText: string;
  value: number;
  max: number;
  disabled: boolean;
  inactiveText: string;
  align: 'center' | 'right';
  onChangeCc: (cc: number) => void;
  onReset: () => void;
  /** Physical knob position (0–1) when it differs from the patch value. */
  hardwareNorm: number | null;
  hardwareText: string;
  touched: boolean;
}) {
  const dragRef = useRef<{ startY: number; startNorm: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const norm = max > 0 ? clamp(value / max, 0, 1) : 0;

  const endDrag = () => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setDragging(false);
  };

  useEffect(() => {
    const stop = () => endDrag();
    window.addEventListener('blur', stop);
    return () => window.removeEventListener('blur', stop);
  }, []);

  const commitNorm = (nextNorm: number) => {
    if (disabled) return;
    const clamped = clamp(nextNorm, 0, 1);
    const currentCc = Math.round(norm * 127);
    const nextCc = Math.round(clamped * 127);
    if (nextCc === currentCc) return;
    onChangeCc(nextCc);
  };

  const stepFor = (shiftKey: boolean) => {
    if (max > 0 && max !== 127) return 1 / max;
    return shiftKey ? 0.015 : 0.05;
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.preventDefault();
    dragRef.current = { startY: event.clientY, startNorm: norm };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture can fail for synthetic/edge pointer events.
    }
    setDragging(true);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const sensitivity = event.shiftKey ? 320 : 130;
    commitNorm(drag.startNorm + (drag.startY - event.clientY) / sensitivity);
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Home') {
      event.preventDefault();
      commitNorm(0);
      return;
    }
    if (event.key === 'End') {
      event.preventDefault();
      commitNorm(1);
      return;
    }
    let direction = 0;
    if (event.key === 'ArrowUp' || event.key === 'ArrowRight') direction = 1;
    else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') direction = -1;
    if (!direction) return;
    event.preventDefault();
    commitNorm(norm + direction * stepFor(event.shiftKey));
  };

  const onWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    if (disabled) return;
    event.preventDefault();
    const direction = event.deltaY < 0 ? 1 : -1;
    commitNorm(norm + direction * stepFor(event.shiftKey));
  };

  const start = polar(KNOB_RING_RADIUS, -KNOB_SWEEP / 2, 30);
  const end = polar(KNOB_RING_RADIUS, -KNOB_SWEEP / 2 + norm * KNOB_SWEEP, 30);
  const dot = polar(KNOB_RING_RADIUS, -KNOB_SWEEP / 2 + norm * KNOB_SWEEP, 30);
  const largeArc = norm * KNOB_SWEEP > 180 ? 1 : 0;
  const ringColor = disabled ? '#8b8b8b' : '#d8ff3e';
  const ghostInner = hardwareNorm === null ? null : polar(KNOB_RING_RADIUS - 6, -KNOB_SWEEP / 2 + hardwareNorm * KNOB_SWEEP, 30);
  const ghostOuter = hardwareNorm === null ? null : polar(KNOB_RING_RADIUS + 4, -KNOB_SWEEP / 2 + hardwareNorm * KNOB_SWEEP, 30);

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={disabled ? `${valueText} · ${inactiveText}` : valueText}
      aria-disabled={disabled || undefined}
      className={`akai-photo-knob ${dragging ? 'dragging' : ''} ${disabled ? 'is-disabled' : ''} ${touched ? 'is-touched' : ''}`}
      style={centeredStyle(x, y, KNOB_DIAMETER)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
      onKeyDown={onKeyDown}
      onWheel={onWheel}
      onDoubleClick={() => {
        if (!disabled) onReset();
      }}
      onBlur={endDrag}
    >
      <svg viewBox="0 0 60 60" aria-hidden="true">
        <circle cx={30} cy={30} r={KNOB_RING_RADIUS} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="2.4" />
        {norm > 0.004 && (
          <path
            d={`M ${start.x} ${start.y} A ${KNOB_RING_RADIUS} ${KNOB_RING_RADIUS} 0 ${largeArc} 1 ${end.x} ${end.y}`}
            fill="none"
            stroke={ringColor}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        )}
        <circle cx={dot.x} cy={dot.y} r="2.8" fill={ringColor} stroke="#111" strokeWidth="1" />
        {ghostInner && ghostOuter && (
          <line x1={ghostInner.x} y1={ghostInner.y} x2={ghostOuter.x} y2={ghostOuter.y}
            className="akai-knob-ghost" strokeWidth="2.4" strokeLinecap="round" />
        )}
      </svg>
      <span className="akai-knob-caption" aria-hidden="true">
        {caption}
        <span className="akai-knob-value">{valueText}</span>
      </span>
      <span className={`akai-tip akai-tip--knob ${align === 'right' ? 'akai-tip--right' : ''}`} aria-hidden="true">
        {label}: {valueText}{disabled ? ` · ${inactiveText}` : ''}
        {hardwareNorm !== null && <><br />{hardwareText}</>}
      </span>
    </div>
  );
}

function useLatestRef<T>(value: T) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}

export function AkaiMpkMiniSimulator({
  imageUrl,
  patch,
  knobBank,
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
  const tipId = useId();
  const simulateRef = useLatestRef(simulate);
  const simulateKeysRef = useLatestRef(simulateKeys);
  const simulatePitchBend = (semitonesBend14: number) => {
    const v14 = clamp(Math.round(semitonesBend14), 0, 16383);
    simulateRef.current([0xe0, v14 & 0x7f, (v14 >> 7) & 0x7f]);
  };

  /* ---------------- Keyboard / octave ---------------- */
  const currentOctave = Math.round(octave);
  const baseMidi = clamp((currentOctave + 1) * 12, 0, 127 - (KEYBOARD_KEY_COUNT - 1));
  const heldKeysRef = useRef(new Map<number, number>()); // semitone offset -> MIDI note sent
  const [activeKeys, setActiveKeys] = useState<ReadonlySet<number>>(() => new Set());

  const pressKey = (semitone: number, note: number) => {
    if (heldKeysRef.current.has(semitone)) return;
    heldKeysRef.current.set(semitone, note);
    setActiveKeys(new Set(heldKeysRef.current.keys()));
    simulateKeysRef.current([0x90, note, 100]);
  };

  const releaseKey = (semitone: number) => {
    const note = heldKeysRef.current.get(semitone);
    if (note === undefined) return;
    heldKeysRef.current.delete(semitone);
    setActiveKeys(new Set(heldKeysRef.current.keys()));
    simulateKeysRef.current([0x80, note, 0]);
  };

  const keyPointerDown = (event: ReactPointerEvent<HTMLButtonElement>, semitone: number) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture can fail for synthetic/edge pointer events.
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
  type HeldPad =
    | { kind: 'note'; channel: number; note: number }
    | { kind: 'cc'; channel: number; controller: number };
  const heldPadsRef = useRef(new Map<number, HeldPad>()); // keyed by physical pad number 1–8
  const [activePads, setActivePads] = useState<ReadonlySet<number>>(() => new Set());

  const pressPad = (padNumber: number, logicalIndex: number) => {
    if (heldPadsRef.current.has(padNumber)) return;
    const padNote = padNotes[logicalIndex] ?? AKAI_SEQUENCE_NOTES[logicalIndex] ?? { note: 36 + logicalIndex, channel: 9 };
    if (padMode === 'cc') {
      const controller = AKAI_PAD_CC + logicalIndex;
      heldPadsRef.current.set(padNumber, { kind: 'cc', channel: padNote.channel, controller });
      simulateRef.current([0xb0 | padNote.channel, controller, 127]);
    } else {
      heldPadsRef.current.set(padNumber, { kind: 'note', channel: padNote.channel, note: padNote.note });
      simulateRef.current([0x90 | padNote.channel, padNote.note, 100]);
    }
    setActivePads(new Set(heldPadsRef.current.keys()));
  };

  const releasePad = (padNumber: number) => {
    const held = heldPadsRef.current.get(padNumber);
    if (!held) return;
    heldPadsRef.current.delete(padNumber);
    setActivePads(new Set(heldPadsRef.current.keys()));
    if (held.kind === 'note') {
      simulateRef.current([0x80 | held.channel, held.note, 0]);
    } else {
      simulateRef.current([0xb0 | held.channel, held.controller, 0]);
    }
  };

  const padPointerDown = (event: ReactPointerEvent<HTMLButtonElement>, padNumber: number, logicalIndex: number) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture can fail for synthetic/edge pointer events.
    }
    pressPad(padNumber, logicalIndex);
  };

  const padKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, padNumber: number, logicalIndex: number) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (!event.repeat) pressPad(padNumber, logicalIndex);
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
  const joyDragRef = useRef<{
    pointerId: number;
    startY: number;
    startDepth: number;
    lastCc: number;
  } | null>(null);
  const depthRef = useRef(clamp(patch.lfoDepth, 0, 1));
  if (!joyDragRef.current) depthRef.current = clamp(patch.lfoDepth, 0, 1);
  const currentDepth = clamp(patch.lfoDepth, 0, 1);
  const displayDepth = dragDepth ?? currentDepth;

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

  const centerBend = () => {
    if (bendRef.current === 0) return;
    bendRef.current = 0;
    setBend(0);
    simulatePitchBend(8192);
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
      // Pointer capture can fail for synthetic/edge pointer events.
    }
    const startDepth = clamp(patch.lfoDepth, 0, 1);
    joyDragRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startDepth,
      lastCc: Math.round(startDepth * 127),
    };
    depthRef.current = startDepth;
    setDragDepth(startDepth);
    setJoyDragging(true);
  };

  const joyPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = joyDragRef.current;
    if (!drag) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (bendEnabled) {
      const offsetX = event.clientX - (rect.left + rect.width / 2);
      applyBend(offsetX / (rect.width * JOY_BEND_RADIUS));
    }
    if (modEnabled) {
      const deltaDepth = (drag.startY - event.clientY) / Math.max(24, rect.height * JOY_DEPTH_TRAVEL);
      const nextDepth = clamp(drag.startDepth + deltaDepth, 0, 1);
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
      const nextCc = Math.round(nextDepth * 127);
      depthRef.current = nextDepth;
      simulateRef.current([0xb0, 16, nextCc]);
      return;
    }
    if (event.key === 'Escape' || event.key === 'Home') {
      event.preventDefault();
      centerBend();
    }
  };

  const joyKeyUp = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') centerBend();
  };

  /* ---------------- Hardware-only button explanations ---------------- */
  const [pinnedTip, setPinnedTip] = useState<HardwareOnlyKey | null>(null);

  /* ---------------- Release-all safety net ---------------- */
  const releaseAll = (updateState: boolean) => {
    heldKeysRef.current.forEach((note) => simulateKeysRef.current([0x80, note, 0]));
    heldKeysRef.current.clear();
    heldPadsRef.current.forEach((held) => {
      if (held.kind === 'note') simulateRef.current([0x80 | held.channel, held.note, 0]);
      else simulateRef.current([0xb0 | held.channel, held.controller, 0]);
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
      setPinnedTip(null);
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

  /* ---------------- Hardware button copy ---------------- */
  const hardwareCopy: Record<HardwareOnlyKey, { title: string; desc: string }> = {
    arp: {
      title: 'ARP ON/OFF',
      desc: t(
        'Enciende el arpegiador interno del Akai. El Laboratorio no lo emula: toca las teclas o programa pasos en el secuenciador.',
        'Turns the Akai’s internal arpeggiator on or off. The Lab does not emulate it: play the keys or program steps in the sequencer.',
      ),
    },
    tap: {
      title: 'TAP TEMPO',
      desc: t(
        'Marca el tempo del arpegiador y de Note Repeat en el Akai. Aquí el tempo se ajusta en el secuenciador.',
        'Sets the Akai’s arpeggiator and Note Repeat tempo. Here, tempo is set in the sequencer.',
      ),
    },
    fullLevel: {
      title: 'FULL LEVEL',
      desc: t(
        'En el Akai fija la velocidad de los pads al máximo (127). El Laboratorio no tiene modo de velocidad fija: los pads tocan a velocidad 100.',
        'On the Akai it forces pads to maximum velocity (127). The Lab has no fixed-velocity mode: pads play at velocity 100.',
      ),
    },
    noteRepeat: {
      title: 'NOTE REPEAT',
      desc: t(
        'Mantén pulsado mientras tocas un pad para repetirlo al tempo del Akai. El Laboratorio no emula Note Repeat; usa el secuenciador de 16 pasos.',
        'Hold while striking a pad to retrigger it at the Akai’s tempo. The Lab does not emulate Note Repeat; use the 16-step sequencer.',
      ),
    },
    progChange: {
      title: 'PROG CHANGE',
      desc: t(
        'Con este modo activo, los pads del Akai envían cambios de programa. El Laboratorio usa los pads como notas o controles CC; esta función no se emula.',
        'When active, the Akai’s pads send Program Change messages. The Lab uses pads as notes or CC controls; this hardware mode is not emulated.',
      ),
    },
    progSelect: {
      title: 'PROG SELECT',
      desc: t(
        'En el Akai, mantén pulsado PROG SELECT y pulsa Pad 5–8 para elegir Prog 1–4. En el Laboratorio el banco de perillas A/B/C se elige arriba del visor.',
        'On the Akai, hold PROG SELECT and press Pad 5–8 to choose Prog 1–4. In the Lab, pick knob bank A/B/C above the viewer.',
      ),
    },
  };

  /* ---------------- Knobs ---------------- */
  const selectedBank: AkaiBankDef = AKAI_BANKS.find((item) => item.id === knobBank) ?? AKAI_BANKS[0];
  const knobs: readonly AkaiKnobDef[] = selectedBank.knobs;
  const inactiveText = t('Módulo inactivo', 'Inactive module');

  const changeKnob = (index: number, cc: number) => {
    simulateRef.current([0xb0, AKAI_KNOB_ALIAS_CC + index, clamp(cc, 0, 127)]);
  };

  /* ---------------- Pad labels (shared by the pads and the readout) ---------------- */
  const describePad = (logicalIndex: number) => {
    const padNote = padNotes[logicalIndex] ?? AKAI_SEQUENCE_NOTES[logicalIndex] ?? { note: 36 + logicalIndex, channel: 9 };
    const padNumber = (logicalIndex % 8) + 1;
    if (padSequencer) {
      const enabled = Boolean(steps?.[logicalIndex]?.enabled);
      return {
        main: String(logicalIndex + 1),
        sub: enabled ? 'ON' : 'OFF',
        tip: t(
          `Paso ${logicalIndex + 1} · ${enabled ? 'activado' : 'desactivado'} · Pad ${padNumber}`,
          `Step ${logicalIndex + 1} · ${enabled ? 'on' : 'off'} · Pad ${padNumber}`,
        ),
        isCurrent: false,
      };
    }
    if (padMode === 'cc') {
      const action = AKAI_PAD_ACTIONS[logicalIndex];
      if (action.type === 'bank') {
        return {
          main: t('Banco', 'Bank'),
          sub: action.direction < 0 ? '◀' : '▶',
          tip: action.direction < 0
            ? t('Banco de perillas anterior', 'Previous knob bank')
            : t('Banco de perillas siguiente', 'Next knob bank'),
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
      sub: String(padNote.note),
      tip: t(`Nota ${name} · MIDI ${padNote.note}`, `Note ${name} · MIDI ${padNote.note}`),
      isCurrent: false,
    };
  };

  /* ---------------- Physical Akai mirroring ---------------- */
  const hardwareKeys = new Set(hardware?.keys ?? []);
  const hardwarePads = new Set(hardware?.pads ?? []);
  const touch = hardware?.touch ?? null;
  const [flash, setFlash] = useState<string | null>(null);
  const live = useLatestRef({ padBank, padMode, padSequencer, currentOctave, onPadBankChange, onPadModeChange, onOctaveChange });

  useEffect(() => {
    if (!touch) return;
    const target = touch.kind === 'knob' ? `knob-${touch.index}`
      : touch.kind === 'pad' ? `pad-${touch.index}`
      : touch.kind === 'bend' || touch.kind === 'mod' ? 'joystick'
      : touch.kind === 'key' ? `key-${touch.note}` : null;
    setFlash(target);
    const timer = window.setTimeout(() => setFlash(null), 900);
    if (touch.source === 'hardware') {
      const current = live.current;
      if (touch.kind === 'pad' && touch.on) {
        // The Akai does not report its BANK A/B or CC buttons, so infer them from what the pad sent.
        const bank = touch.index < 8 ? 'A' : 'B';
        if (bank !== current.padBank) current.onPadBankChange(bank);
        if (!current.padSequencer && touch.mode !== current.padMode) current.onPadModeChange(touch.mode);
      }
      if (touch.kind === 'key' && touch.on) {
        // Follow the physical OCTAVE buttons so the pressed key is always visible.
        let next = current.currentOctave;
        while (next > MIN_OCTAVE && touch.note < (next + 1) * 12) next -= 1;
        while (next < MAX_OCTAVE && touch.note > (next + 1) * 12 + KEYBOARD_KEY_COUNT - 1) next += 1;
        if (next !== current.currentOctave) current.onOctaveChange(next);
      }
    }
    return () => window.clearTimeout(timer);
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

  const touchText = (() => {
    if (!touch) return null;
    switch (touch.kind) {
      case 'knob': {
        const knob = knobs[touch.index];
        if (!knob) return null;
        const raw = touch.source === 'hardware' ? ` · CC ${touch.controller} = ${touch.value}/127` : ` · ${touch.value}/127`;
        return `K${touch.index + 1} · ${knobCaption(knob, locale)} → ${formatKnobValue(knob, patch, locale)}${raw}`;
      }
      case 'pad': {
        const bank = touch.index < 8 ? 'A' : 'B';
        const { tip } = describePad(touch.index);
        return `Pad ${bank}${(touch.index % 8) + 1} · ${tip}${touch.mode === 'notes' ? ` · vel ${touch.velocity}` : ''}`;
      }
      case 'key':
        return `${t('Tecla', 'Key')} ${noteName(touch.note)} · MIDI ${touch.note} · vel ${touch.velocity}`;
      case 'bend': {
        const semis = touch.value * 2;
        return `Joystick ↔ Pitch Bend ${semis >= 0 ? '+' : ''}${semis.toFixed(2)} st`;
      }
      case 'mod':
        return `Joystick ↕ LFO Depth ${Math.round(patch.lfoDepth * 100)}% · CC 16 = ${touch.value}/127`;
      case 'program': {
        const selected = AKAI_BANKS[touch.program];
        return selected
          ? `Program Change ${touch.program} → ${t('banco de perillas', 'knob bank')} ${selected.id.toUpperCase()} · ${t(selected.es, selected.en)}`
          : `Program Change ${touch.program}`;
      }
    }
  })();

  /* ---------------- Derived display helpers ---------------- */
  const nextOctaveDown = Math.max(MIN_OCTAVE, currentOctave - 1);
  const nextOctaveUp = Math.min(MAX_OCTAVE, currentOctave + 1);
  const keyRange = `${noteName(baseMidi)}–${noteName(baseMidi + KEYBOARD_KEY_COUNT - 1)}`;
  const shownBend = joyDragging || bend !== 0 ? bend : hardware?.bend ?? 0;
  const signedBend = shownBend * 2;
  const joyTip = `${t('Joystick', 'Joystick')}: ↔ ${signedBend >= 0 ? '+' : ''}${signedBend.toFixed(2)} st · ↕ LFO ${Math.round(displayDepth * 100)}%`;
  const joyStyle: CSSProperties & Record<'--akai-joy-x' | '--akai-joy-y', string> = {
    ...centeredStyle(JOY_CENTER.x, JOY_CENTER.y, JOY_DIAMETER),
    '--akai-joy-x': `${shownBend * JOY_THUMB_TRAVEL}%`,
    '--akai-joy-y': `${(1 - 2 * displayDepth) * JOY_THUMB_TRAVEL}%`,
  };

  const octaveDownLabel = currentOctave <= MIN_OCTAVE
    ? t(`OCTAVE ▼: octava mínima (C${currentOctave})`, `OCTAVE ▼: lowest octave (C${currentOctave})`)
    : t(`OCTAVE ▼: C${currentOctave} → C${nextOctaveDown}`, `OCTAVE ▼: C${currentOctave} → C${nextOctaveDown}`);
  const octaveUpLabel = currentOctave >= MAX_OCTAVE
    ? t(`OCTAVE ▲: octava máxima (C${currentOctave})`, `OCTAVE ▲: highest octave (C${currentOctave})`)
    : t(`OCTAVE ▲: C${currentOctave} → C${nextOctaveUp}`, `OCTAVE ▲: C${currentOctave} → C${nextOctaveUp}`);
  const bankLabel = t(`BANK A/B: banco de pads ${padBank}`, `BANK A/B: pad bank ${padBank}`);
  const ccLabel = t(
    `CC: modo de pads ${padMode === 'cc' ? 'CC' : 'notas'}`,
    `CC: pad mode ${padMode === 'cc' ? 'CC' : 'notes'}`,
  );

  const padPointerEnd = (padNumber: number) => () => releasePad(padNumber);

  return (
    <div className="akai-viewer">
      <div className="akai-readout" role="status" aria-live="polite">
        <span className={`akai-led ${device ? 'is-on' : ''}`} key={touch?.source === 'hardware' ? touch.id : 'idle'} aria-hidden="true" />
        <span className="akai-readout-device">
          {device ? device : t('Sin Akai conectado · toca el visor', 'No Akai connected · play the viewer')}
        </span>
        <span className="akai-readout-value">
          {touchText
            ? <><small>{touch?.source === 'hardware' ? t('Akai', 'Akai') : t('Pantalla', 'Screen')}</small> {touchText}</>
            : t('Mueve un control para ver su valor exacto', 'Move a control to see its exact value')}
        </span>
      </div>
      <p className="akai-scroll-hint">{t('Desliza el visor para ver todos los controles.', 'Swipe across the viewer to see all controls.')}</p>
      <div className="machine-replica">
        <div className="machine-bench akai-bench" data-synth="akai-mpk-mini-mk2">
          <img
            src={imageUrl}
            alt={t(
              'Akai MPK Mini MKII: teclado de 25 teclas, 8 pads, 8 perillas y joystick',
              'Akai MPK Mini MKII: 25-key keyboard, 8 pads, 8 knobs and joystick',
            )}
            draggable={false}
          />
          <div className="akai-overlay">
            {/* 25-note keyboard */}
            <div className="akai-layer akai-layer--keys" role="group" aria-label={t('Teclado de 25 teclas', '25-key keyboard')}>
              {WHITE_KEY_SEMITONES.map((semitone, index) => {
                const note = baseMidi + semitone;
                const name = noteName(note);
                const hw = hardwareKeys.has(note);
                const pressed = activeKeys.has(semitone) || hw;
                return (
                  <button
                    key={`white-${semitone}`}
                    type="button"
                    className={`akai-photo-key white ${pressed ? 'pressed' : ''} ${hw ? 'is-hardware' : ''}`}
                    style={{
                      left: pct(WHITE_KEY_LEFT[index], IMG_W),
                      top: pct(WHITE_KEY_TOP, IMG_H),
                      width: pct(WHITE_KEY_WIDTH, IMG_W),
                      height: pct(WHITE_KEY_HEIGHT, IMG_H),
                    }}
                    aria-label={`${name} · MIDI ${note}`}
                    aria-pressed={pressed}
                    onPointerDown={(event) => keyPointerDown(event, semitone)}
                    onPointerUp={() => releaseKey(semitone)}
                    onPointerCancel={() => releaseKey(semitone)}
                    onLostPointerCapture={() => releaseKey(semitone)}
                    onKeyDown={(event) => keyKeyDown(event, semitone)}
                    onKeyUp={(event) => keyKeyUp(event, semitone)}
                    onBlur={() => releaseKey(semitone)}
                  >
                    <span className="akai-key-badge" aria-hidden="true">{name}</span>
                    <span className="akai-tip akai-tip--knob akai-key-tip" aria-hidden="true">
                      {name} · MIDI {note}
                    </span>
                  </button>
                );
              })}
              {BLACK_KEYS.map((key) => {
                const note = baseMidi + key.semitone;
                const name = noteName(note);
                const hw = hardwareKeys.has(note);
                const pressed = activeKeys.has(key.semitone) || hw;
                return (
                  <button
                    key={`black-${key.semitone}`}
                    type="button"
                    className={`akai-photo-key black ${pressed ? 'pressed' : ''} ${hw ? 'is-hardware' : ''}`}
                    style={{
                      left: pct(key.x, IMG_W),
                      top: pct(BLACK_KEY_TOP, IMG_H),
                      width: pct(key.w, IMG_W),
                      height: pct(BLACK_KEY_HEIGHT, IMG_H),
                    }}
                    aria-label={`${name} · MIDI ${note}`}
                    aria-pressed={pressed}
                    onPointerDown={(event) => keyPointerDown(event, key.semitone)}
                    onPointerUp={() => releaseKey(key.semitone)}
                    onPointerCancel={() => releaseKey(key.semitone)}
                    onLostPointerCapture={() => releaseKey(key.semitone)}
                    onKeyDown={(event) => keyKeyDown(event, key.semitone)}
                    onKeyUp={(event) => keyKeyUp(event, key.semitone)}
                    onBlur={() => releaseKey(key.semitone)}
                  >
                    <span className="akai-tip akai-tip--knob akai-key-tip" aria-hidden="true">
                      {name} · MIDI {note}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 8 velocity pads — Bank A/B, notes / CC / sequencer steps */}
            <div
              className="akai-layer akai-layer--pads"
              role="group"
              aria-label={t(`Pads · banco ${padBank}`, `Pads · bank ${padBank}`)}
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((padNumber) => {
                const inBank = padNumber - 1;
                const logicalIndex = bankIndex * 8 + inBank;
                const col = inBank % 4;
                const top = padNumber > 4 ? PAD_ROW_TOP : PAD_ROW_BOTTOM;
                const pressed = activePads.has(padNumber);
                const step = steps?.[logicalIndex];
                const stepEnabled = Boolean(step?.enabled);
                const playing = padSequencer && playhead === logicalIndex;
                const align = col === 0 ? 'akai-tip--left' : col === 3 ? 'akai-tip--right' : '';

                const { main, sub, tip, isCurrent } = describePad(logicalIndex);
                const hwPad = hardwarePads.has(logicalIndex);
                let classes = `akai-photo-pad ${pressed || hwPad ? 'pressed' : ''} ${hwPad ? 'is-hardware' : ''}`;
                if (padSequencer && stepEnabled) classes += ' step-on';
                if (padSequencer && !stepEnabled) classes += ' step-off';
                if (flash === `pad-${logicalIndex}`) classes += ' is-touched';
                const aria = `${t('Pad', 'Pad')} ${padNumber}, ${tip}`;
                const velocity = hwPad && touch?.kind === 'pad' && touch.index === logicalIndex ? touch.velocity : null;
                if (playing) classes += ' playing';
                if (isCurrent) classes += ' is-current';

                return (
                  <button
                    key={padNumber}
                    type="button"
                    className={classes}
                    style={{
                      left: pct(PAD_COLS[col], IMG_W),
                      top: pct(top, IMG_H),
                      width: pct(PAD_WIDTH, IMG_W),
                      height: pct(PAD_HEIGHT, IMG_H),
                    }}
                    aria-label={aria}
                    aria-pressed={pressed}
                    onPointerDown={(event) => padPointerDown(event, padNumber, logicalIndex)}
                    onPointerUp={padPointerEnd(padNumber)}
                    onPointerCancel={padPointerEnd(padNumber)}
                    onLostPointerCapture={padPointerEnd(padNumber)}
                    onKeyDown={(event) => padKeyDown(event, padNumber, logicalIndex)}
                    onKeyUp={(event) => padKeyUp(event, padNumber)}
                    onBlur={() => releasePad(padNumber)}
                  >
                    <span className="akai-pad-id" aria-hidden="true">{`${padBank}${padNumber}`}</span>
                    <span className="akai-pad-main" aria-hidden="true">{main}</span>
                    <span className="akai-pad-sub" aria-hidden="true">{sub}</span>
                    <span className={`akai-tip ${align}`} aria-hidden="true">{tip}</span>
                    {velocity !== null && (
                      <span className="akai-pad-velocity" aria-hidden="true" style={{ width: `${(velocity / 127) * 100}%` }} />
                    )}
                  </button>
                );
              })}
            </div>

            {/* 8 assignable knobs — labels and positions follow the current bank/patch */}
            <div
              className="akai-layer akai-layer--knobs"
              role="group"
              aria-label={t(
                `Perillas K1–K8 · banco ${selectedBank.id.toUpperCase()} (${t(selectedBank.es, selectedBank.en)})`,
                `Knobs K1–K8 · bank ${selectedBank.id.toUpperCase()} (${t(selectedBank.es, selectedBank.en)})`,
              )}
            >
              {knobs.map((knob, index) => {
                const position = getKnobPosition(knob, patch);
                const valueText = formatKnobValue(knob, patch, locale);
                const disabled = Boolean(activeSections && !activeSections.includes(knob.section));
                const center = KNOB_CENTERS[index];
                const raw = hardware?.knobs[index] ?? null;
                const pickup = raw === null ? null : knobPickup(index, raw);
                return (
                  <OverlayKnob
                    key={`${selectedBank.id}-${index}`}
                    x={center.x}
                    y={center.y}
                    label={`K${index + 1} · ${knob.label}`}
                    caption={`K${index + 1} ${knobCaption(knob, locale)}`}
                    valueText={valueText}
                    value={position.value}
                    max={position.max}
                    disabled={disabled}
                    inactiveText={inactiveText}
                    align={index % 4 === 3 ? 'right' : 'center'}
                    onChangeCc={(cc) => changeKnob(index, cc)}
                    onReset={() => {
                      const initial = getKnobPosition(knob, INIT_PATCH);
                      changeKnob(index, initial.max > 0 ? Math.round((initial.value * 127) / initial.max) : 0);
                    }}
                    hardwareNorm={pickup}
                    hardwareText={t(
                      `Perilla física en ${raw}/127: gírala hasta aquí para recoger el valor`,
                      `Physical knob at ${raw}/127: turn it here to pick up the value`,
                    )}
                    touched={flash === `knob-${index}`}
                  />
                );
              })}
            </div>

            {/* 4-axis joystick: X pitch bend (springs back), Y CC16 modulation depth */}
            <div className="akai-layer akai-layer--joystick">
              <div
                role="slider"
                tabIndex={0}
                aria-label={t(
                  'Joystick: pitch bend horizontal y modulación vertical',
                  'Joystick: horizontal pitch bend and vertical modulation',
                )}
                aria-valuemin={0}
                aria-valuemax={127}
                aria-valuenow={Math.round(displayDepth * 127)}
                aria-valuetext={joyTip}
                aria-disabled={!bendEnabled && !modEnabled ? true : undefined}
                className={`akai-joystick ${joyDragging ? 'dragging' : ''} ${!bendEnabled && !modEnabled ? 'is-disabled' : ''} ${flash === 'joystick' ? 'is-touched' : ''}`}
                style={joyStyle}
                onPointerDown={joyPointerDown}
                onPointerMove={joyPointerMove}
                onPointerUp={endJoyDrag}
                onPointerCancel={endJoyDrag}
                onLostPointerCapture={endJoyDrag}
                onKeyDown={joyKeyDown}
                onKeyUp={joyKeyUp}
                onBlur={() => {
                  centerBend();
                  endJoyDrag();
                }}
              >
                <span className="akai-joystick-thumb" aria-hidden="true" />
                <span className="akai-tip akai-tip--left akai-tip--joystick" aria-hidden="true">
                  {joyTip}
                </span>
              </div>
            </div>

            {/* Physical panel buttons */}
            <div className="akai-layer akai-layer--buttons" role="group" aria-label={t('Botones del panel', 'Panel buttons')}>
              {/* Hardware-only buttons: explain instead of faking firmware */}
              {HARDWARE_ONLY_BUTTONS.map(({ key, box, align }) => {
                const copy = hardwareCopy[key];
                const tipKey = `${tipId}-${key}`;
                return (
                  <button
                    key={key}
                    type="button"
                    className={`akai-photo-btn ${pinnedTip === key ? 'is-explaining' : ''}`}
                    style={boxStyle(box)}
                    aria-label={copy.title}
                    aria-describedby={tipKey}
                    onClick={() => setPinnedTip((previous) => (previous === key ? null : key))}
                    onBlur={() => setPinnedTip((previous) => (previous === key ? null : previous))}
                    onKeyDown={(event) => {
                      if (event.key === 'Escape' && pinnedTip === key) {
                        event.stopPropagation();
                        setPinnedTip(null);
                      }
                    }}
                  >
                    <span
                      id={tipKey}
                      className={`akai-tip akai-tip--explain ${align === 'left' ? 'akai-tip--left' : 'akai-tip--right'}`}
                    >
                      <strong>{copy.title}</strong>
                      <span>{copy.desc}</span>
                    </span>
                  </button>
                );
              })}

              {/* Octave down / up */}
              <button
                type="button"
                className="akai-photo-btn"
                style={boxStyle(BUTTON_BOXES.octDown)}
                aria-label={octaveDownLabel}
                disabled={currentOctave <= MIN_OCTAVE}
                onClick={() => onOctaveChange(nextOctaveDown)}
              >
                <span className="akai-tip akai-tip--left" aria-hidden="true">{octaveDownLabel}</span>
              </button>
              <button
                type="button"
                className="akai-photo-btn"
                style={boxStyle(BUTTON_BOXES.octUp)}
                aria-label={octaveUpLabel}
                disabled={currentOctave >= MAX_OCTAVE}
                onClick={() => onOctaveChange(nextOctaveUp)}
              >
                <span className="akai-tip akai-tip--left" aria-hidden="true">{octaveUpLabel}</span>
              </button>

              {/* Pad bank A/B */}
              <button
                type="button"
                className={`akai-photo-btn ${padBank === 'B' ? 'is-on' : ''}`}
                style={boxStyle(BUTTON_BOXES.bank)}
                aria-label={bankLabel}
                aria-pressed={padBank === 'B'}
                onClick={() => onPadBankChange(padBank === 'A' ? 'B' : 'A')}
              >
                <span className="akai-tip" aria-hidden="true">
                  {bankLabel} · {t('clic para cambiar', 'click to switch')}
                </span>
              </button>

              {/* CC / notes pad mode */}
              <button
                type="button"
                className={`akai-photo-btn ${padMode === 'cc' ? 'is-on' : ''}`}
                style={boxStyle(BUTTON_BOXES.cc)}
                aria-label={ccLabel}
                aria-pressed={padMode === 'cc'}
                onClick={() => onPadModeChange(padMode === 'cc' ? 'notes' : 'cc')}
              >
                <span className="akai-tip" aria-hidden="true">
                  {ccLabel} · {t('clic para cambiar', 'click to switch')}
                </span>
              </button>

              <span className="akai-sr-only" aria-live="polite">
                {t(
                  `Banco de pads ${padBank}, modo ${padMode === 'cc' ? 'CC' : 'notas'}, octava C${currentOctave} (${keyRange}).`,
                  `Pad bank ${padBank}, ${padMode === 'cc' ? 'CC' : 'notes'} mode, octave C${currentOctave} (${keyRange}).`,
                )}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
