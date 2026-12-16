/**
 * Máquina de estados pura del simulador Korg Volca Drum.
 * Modela las 6 partes de doble capa (SRC/MOD/EG), FX por parte (BIT/FOLD/DRIVE/GAIN/PAN),
 * resonador físico Waveguide (TUBE/STRING), secuenciador de 16 pasos con Active Step,
 * Slice, Accent, Choke, Motion Sequence y combos con FUNC.
 */

export type VolcaSrcWave = 'SIN' | 'SAW' | 'HPF' | 'LPF' | 'BPF';
export type VolcaModType = 'RISE' | 'SIN' | 'RND';
export type VolcaEgType = 'EXP' | 'LIN' | 'ATK';
export type VolcaLayerTarget = '1' | '2' | '1+2';
export type VolcaWaveguideModel = 'TUBE' | 'STRING';

export type VolcaSelectParam =
  | 'LEVEL'
  | 'SRC'
  | 'MOD_TYPE'
  | 'EG_TYPE'
  | 'BIT'
  | 'FOLD'
  | 'DRIVE'
  | 'GAIN'
  | 'PAN';

export type VolcaMode =
  | 'PLAY'
  | 'EDIT_STEP'
  | 'ACT_STEP'
  | 'SLICE'
  | 'ACCENT'
  | 'MUTE'
  | 'STEP_JUMP';

export type VolcaMotionParam = 'pitch' | 'modAmount' | 'egRelease' | 'send' | 'wgTune';

export type VolcaLayerParams = {
  level: number; // 0..100
  pitch: number; // 0..100
  src: VolcaSrcWave;
  modType: VolcaModType;
  modAmount: number; // 0..100
  modRate: number; // 0..100
  egType: VolcaEgType;
  egAttack: number; // 0..100
  egRelease: number; // 0..100
};

export type VolcaPartStep = {
  active: boolean;
  accent: boolean;
  slice: 1 | 2 | 3 | 4;
  motion?: Partial<Record<VolcaMotionParam, number>>;
};

export type VolcaPart = {
  id: number; // 0..5
  name: string;
  layers: [VolcaLayerParams, VolcaLayerParams];
  bit: number; // 0..100
  fold: number; // 0..100
  drive: number; // 0..100
  gain: number; // 0..100
  pan: number; // -50..50
  send: number; // 0..100
  muted: boolean;
  choke: boolean;
  steps: VolcaPartStep[];
};

export type VolcaPresetId = 'techno' | 'industrial' | 'blank';

export type VolcaDrumState = {
  presetId: VolcaPresetId;
  parts: VolcaPart[];
  selectedPart: number; // 0..5
  layerTarget: VolcaLayerTarget;
  selectParam: VolcaSelectParam;
  mode: VolcaMode;
  funcLatched: boolean;
  playing: boolean;
  recording: boolean;
  motionEnabled: boolean;
  activeSteps: boolean[]; // 16
  waveguide: {
    model: VolcaWaveguideModel;
    decay: number; // 0..100
    body: number; // 0..100
    tune: number; // 0..100
  };
  tempo: number; // 40..240
  swing: number; // 50..75
  volume: number; // 0..100
  oledFlash: string | null;
};

export const VOLCA_SRC_WAVES: readonly VolcaSrcWave[] = ['SIN', 'SAW', 'HPF', 'LPF', 'BPF'];
export const VOLCA_MOD_TYPES: readonly VolcaModType[] = ['RISE', 'SIN', 'RND'];
export const VOLCA_EG_TYPES: readonly VolcaEgType[] = ['EXP', 'LIN', 'ATK'];
export const VOLCA_SELECT_PARAMS: readonly VolcaSelectParam[] = [
  'LEVEL',
  'SRC',
  'MOD_TYPE',
  'EG_TYPE',
  'BIT',
  'FOLD',
  'DRIVE',
  'GAIN',
  'PAN',
];

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(v)));
}

function makeSteps(activeIndices: number[], accents: number[] = [], slices: Record<number, 2 | 3 | 4> = {}): VolcaPartStep[] {
  return Array.from({ length: 16 }, (_, i) => ({
    active: activeIndices.includes(i),
    accent: accents.includes(i),
    slice: slices[i] ?? 1,
  }));
}

function defaultLayer(overrides: Partial<VolcaLayerParams> = {}): VolcaLayerParams {
  return {
    level: 80,
    pitch: 45,
    src: 'SIN',
    modType: 'RISE',
    modAmount: 0,
    modRate: 30,
    egType: 'EXP',
    egAttack: 0,
    egRelease: 38,
    ...overrides,
  };
}

export function createVolcaPreset(presetId: VolcaPresetId = 'techno'): VolcaDrumState {
  if (presetId === 'blank') {
    const parts: VolcaPart[] = Array.from({ length: 6 }, (_, i) => ({
      id: i,
      name: `PART ${i + 1}`,
      layers: [
        defaultLayer({ pitch: 20 + i * 12 }),
        defaultLayer({ level: 0, src: 'HPF', pitch: 65, egRelease: 16 }),
      ],
      bit: 0,
      fold: 0,
      drive: 0,
      gain: 55,
      pan: 0,
      send: 0,
      muted: false,
      choke: false,
      steps: makeSteps([]),
    }));
    return {
      presetId,
      parts,
      selectedPart: 0,
      layerTarget: '1+2',
      selectParam: 'LEVEL',
      mode: 'PLAY',
      funcLatched: false,
      playing: false,
      recording: false,
      motionEnabled: true,
      activeSteps: Array(16).fill(true),
      waveguide: { model: 'TUBE', decay: 45, body: 55, tune: 48 },
      tempo: 126,
      swing: 50,
      volume: 82,
      oledFlash: 'KIT: INIT BLANK',
    };
  }

  if (presetId === 'industrial') {
    const parts: VolcaPart[] = [
      {
        id: 0,
        name: 'KICK',
        layers: [
          defaultLayer({ level: 92, pitch: 15, src: 'SIN', modType: 'RISE', modAmount: 78, modRate: 84, egRelease: 52 }),
          defaultLayer({ level: 55, pitch: 58, src: 'SAW', modType: 'RISE', modAmount: 42, modRate: 92, egRelease: 14 }),
        ],
        bit: 8,
        fold: 18,
        drive: 58,
        gain: 78,
        pan: 0,
        send: 8,
        muted: false,
        choke: false,
        steps: makeSteps([0, 4, 8, 12, 14], [0, 8]),
      },
      {
        id: 1,
        name: 'CLANG',
        layers: [
          defaultLayer({ level: 82, pitch: 56, src: 'SAW', modType: 'SIN', modAmount: 66, modRate: 76, egRelease: 34 }),
          defaultLayer({ level: 74, pitch: 72, src: 'BPF', modType: 'RND', modAmount: 45, modRate: 82, egRelease: 40 }),
        ],
        bit: 25,
        fold: 62,
        drive: 34,
        gain: 70,
        pan: -12,
        send: 72,
        muted: false,
        choke: false,
        steps: makeSteps([4, 12], [4, 12]),
      },
      {
        id: 2,
        name: 'CH',
        layers: [
          defaultLayer({ level: 68, pitch: 86, src: 'HPF', modType: 'RND', modAmount: 20, modRate: 90, egRelease: 12 }),
          defaultLayer({ level: 30, pitch: 92, src: 'SAW', modType: 'SIN', modAmount: 70, modRate: 94, egRelease: 9 }),
        ],
        bit: 15,
        fold: 12,
        drive: 12,
        gain: 60,
        pan: 18,
        send: 18,
        muted: false,
        choke: true,
        steps: makeSteps([0, 2, 3, 6, 8, 10, 11, 14], [2, 10], { 14: 2 }),
      },
      {
        id: 3,
        name: 'METAL',
        layers: [
          defaultLayer({ level: 78, pitch: 63, src: 'SAW', modType: 'SIN', modAmount: 55, modRate: 68, egRelease: 28 }),
          defaultLayer({ level: 65, pitch: 74, src: 'BPF', modType: 'RISE', modAmount: 30, modRate: 60, egRelease: 22 }),
        ],
        bit: 18,
        fold: 74,
        drive: 25,
        gain: 68,
        pan: -22,
        send: 85,
        muted: false,
        choke: false,
        steps: makeSteps([2, 6, 11, 15], [11], { 15: 3 }),
      },
      {
        id: 4,
        name: 'SUB TOM',
        layers: [
          defaultLayer({ level: 75, pitch: 30, src: 'SIN', modType: 'RISE', modAmount: 48, modRate: 58, egRelease: 44 }),
          defaultLayer({ level: 35, pitch: 44, src: 'LPF', modType: 'RISE', modAmount: 22, modRate: 70, egRelease: 20 }),
        ],
        bit: 0,
        fold: 30,
        drive: 42,
        gain: 65,
        pan: 15,
        send: 32,
        muted: false,
        choke: false,
        steps: makeSteps([3, 9]),
      },
      {
        id: 5,
        name: 'ZAP',
        layers: [
          defaultLayer({ level: 70, pitch: 78, src: 'SIN', modType: 'RISE', modAmount: 90, modRate: 74, egRelease: 24 }),
          defaultLayer({ level: 42, pitch: 82, src: 'HPF', modType: 'RND', modAmount: 40, modRate: 80, egRelease: 16 }),
        ],
        bit: 35,
        fold: 40,
        drive: 20,
        gain: 62,
        pan: 28,
        send: 65,
        muted: false,
        choke: false,
        steps: makeSteps([7, 13]),
      },
    ];
    return {
      presetId,
      parts,
      selectedPart: 3,
      layerTarget: '1+2',
      selectParam: 'FOLD',
      mode: 'PLAY',
      funcLatched: false,
      playing: false,
      recording: false,
      motionEnabled: true,
      activeSteps: Array(16).fill(true),
      waveguide: { model: 'STRING', decay: 72, body: 64, tune: 62 },
      tempo: 132,
      swing: 54,
      volume: 82,
      oledFlash: 'KIT: INDUSTRIAL WG',
    };
  }

  // Default: Techno Kit
  const parts: VolcaPart[] = [
    {
      id: 0,
      name: 'KICK',
      layers: [
        defaultLayer({ level: 95, pitch: 16, src: 'SIN', modType: 'RISE', modAmount: 76, modRate: 86, egRelease: 48 }),
        defaultLayer({ level: 42, pitch: 74, src: 'HPF', modType: 'RISE', modAmount: 18, modRate: 92, egRelease: 8 }),
      ],
      bit: 0,
      fold: 0,
      drive: 32,
      gain: 76,
      pan: 0,
      send: 0,
      muted: false,
      choke: false,
      steps: makeSteps([0, 4, 8, 12], [0, 8]),
    },
    {
      id: 1,
      name: 'SNARE',
      layers: [
        defaultLayer({ level: 74, pitch: 42, src: 'SIN', modType: 'RISE', modAmount: 54, modRate: 78, egRelease: 26 }),
        defaultLayer({ level: 82, pitch: 68, src: 'BPF', modType: 'RND', modAmount: 15, modRate: 60, egRelease: 34 }),
      ],
      bit: 0,
      fold: 10,
      drive: 18,
      gain: 70,
      pan: 0,
      send: 24,
      muted: false,
      choke: false,
      steps: makeSteps([4, 12], [4, 12]),
    },
    {
      id: 2,
      name: 'CH HAT',
      layers: [
        defaultLayer({ level: 68, pitch: 86, src: 'HPF', modType: 'RND', modAmount: 12, modRate: 85, egRelease: 11 }),
        defaultLayer({ level: 24, pitch: 90, src: 'SAW', modType: 'SIN', modAmount: 65, modRate: 92, egRelease: 8 }),
      ],
      bit: 0,
      fold: 0,
      drive: 0,
      gain: 58,
      pan: 16,
      send: 10,
      muted: false,
      choke: true,
      steps: makeSteps([0, 2, 4, 6, 8, 10, 12, 14], [2, 6, 10, 14]),
    },
    {
      id: 3,
      name: 'OH HAT',
      layers: [
        defaultLayer({ level: 64, pitch: 82, src: 'HPF', modType: 'RND', modAmount: 18, modRate: 80, egRelease: 42 }),
        defaultLayer({ level: 26, pitch: 88, src: 'SAW', modType: 'SIN', modAmount: 58, modRate: 88, egRelease: 30 }),
      ],
      bit: 0,
      fold: 8,
      drive: 0,
      gain: 56,
      pan: -16,
      send: 16,
      muted: false,
      choke: true,
      steps: makeSteps([2, 10]),
    },
    {
      id: 4,
      name: 'PERC',
      layers: [
        defaultLayer({ level: 76, pitch: 54, src: 'SAW', modType: 'RISE', modAmount: 42, modRate: 72, egRelease: 22 }),
        defaultLayer({ level: 48, pitch: 66, src: 'BPF', modType: 'SIN', modAmount: 30, modRate: 64, egRelease: 18 }),
      ],
      bit: 10,
      fold: 36,
      drive: 16,
      gain: 64,
      pan: -24,
      send: 62,
      muted: false,
      choke: false,
      steps: makeSteps([3, 7, 11, 15], [7], { 15: 2 }),
    },
    {
      id: 5,
      name: 'TOM',
      layers: [
        defaultLayer({ level: 78, pitch: 33, src: 'SIN', modType: 'RISE', modAmount: 52, modRate: 66, egRelease: 40 }),
        defaultLayer({ level: 30, pitch: 48, src: 'LPF', modType: 'RISE', modAmount: 16, modRate: 70, egRelease: 16 }),
      ],
      bit: 0,
      fold: 14,
      drive: 12,
      gain: 66,
      pan: 22,
      send: 38,
      muted: false,
      choke: false,
      steps: makeSteps([6, 13, 14]),
    },
  ];

  return {
    presetId: 'techno',
    parts,
    selectedPart: 0,
    layerTarget: '1+2',
    selectParam: 'LEVEL',
    mode: 'PLAY',
    funcLatched: false,
    playing: false,
    recording: false,
    motionEnabled: true,
    activeSteps: Array(16).fill(true),
    waveguide: { model: 'TUBE', decay: 54, body: 58, tune: 52 },
    tempo: 128,
    swing: 54,
    volume: 82,
    oledFlash: 'KIT: TECHNO 01',
  };
}

function updateSelectedPart(state: VolcaDrumState, updater: (part: VolcaPart) => VolcaPart): VolcaDrumState {
  const parts = state.parts.map((part, idx) => (idx === state.selectedPart ? updater(part) : part));
  return { ...state, parts };
}

function updateTargetLayers(
  state: VolcaDrumState,
  updater: (layer: VolcaLayerParams) => VolcaLayerParams,
): VolcaDrumState {
  return updateSelectedPart(state, (part) => {
    const l1 = state.layerTarget === '1' || state.layerTarget === '1+2' ? updater(part.layers[0]) : part.layers[0];
    const l2 = state.layerTarget === '2' || state.layerTarget === '1+2' ? updater(part.layers[1]) : part.layers[1];
    return { ...part, layers: [l1, l2] };
  });
}

export function getActiveLayer(state: VolcaDrumState): VolcaLayerParams {
  const part = state.parts[state.selectedPart];
  return state.layerTarget === '2' ? part.layers[1] : part.layers[0];
}

export function getSelectParamDisplay(state: VolcaDrumState): { label: string; valueText: string; numericValue: number; min: number; max: number } {
  const part = state.parts[state.selectedPart];
  const layer = getActiveLayer(state);
  switch (state.selectParam) {
    case 'LEVEL':
      return { label: 'LEVEL', valueText: `${layer.level}`, numericValue: layer.level, min: 0, max: 100 };
    case 'SRC': {
      const idx = VOLCA_SRC_WAVES.indexOf(layer.src);
      return { label: 'SRC WAVE', valueText: layer.src, numericValue: idx, min: 0, max: VOLCA_SRC_WAVES.length - 1 };
    }
    case 'MOD_TYPE': {
      const idx = VOLCA_MOD_TYPES.indexOf(layer.modType);
      return { label: 'MOD TYPE', valueText: layer.modType, numericValue: idx, min: 0, max: VOLCA_MOD_TYPES.length - 1 };
    }
    case 'EG_TYPE': {
      const idx = VOLCA_EG_TYPES.indexOf(layer.egType);
      return { label: 'EG CURVE', valueText: layer.egType, numericValue: idx, min: 0, max: VOLCA_EG_TYPES.length - 1 };
    }
    case 'BIT':
      return { label: 'BIT RED', valueText: `${part.bit}`, numericValue: part.bit, min: 0, max: 100 };
    case 'FOLD':
      return { label: 'WAVEFOLD', valueText: `${part.fold}`, numericValue: part.fold, min: 0, max: 100 };
    case 'DRIVE':
      return { label: 'DRIVE', valueText: `${part.drive}`, numericValue: part.drive, min: 0, max: 100 };
    case 'GAIN':
      return { label: 'GAIN', valueText: `${part.gain}`, numericValue: part.gain, min: 0, max: 100 };
    case 'PAN': {
      const panText = part.pan === 0 ? 'CTR' : part.pan < 0 ? `L${Math.abs(part.pan)}` : `R${part.pan}`;
      return { label: 'PAN', valueText: panText, numericValue: part.pan, min: -50, max: 50 };
    }
  }
}

export function cycleLayerTarget(state: VolcaDrumState): VolcaDrumState {
  if (state.funcLatched) {
    return {
      ...state,
      mode: state.mode === 'ACCENT' ? 'PLAY' : 'ACCENT',
      funcLatched: false,
      oledFlash: state.mode === 'ACCENT' ? 'MODE: PLAY' : 'MODE: ACCENT',
    };
  }
  const order: VolcaLayerTarget[] = ['1', '2', '1+2'];
  const next = order[(order.indexOf(state.layerTarget) + 1) % order.length];
  return { ...state, layerTarget: next, oledFlash: `LAYER ${next}` };
}

export function pressActStepButton(state: VolcaDrumState): VolcaDrumState {
  if (state.funcLatched) {
    return {
      ...state,
      mode: state.mode === 'SLICE' ? 'PLAY' : 'SLICE',
      funcLatched: false,
      oledFlash: state.mode === 'SLICE' ? 'MODE: PLAY' : 'MODE: SLICE',
    };
  }
  return {
    ...state,
    mode: state.mode === 'ACT_STEP' ? 'PLAY' : 'ACT_STEP',
    oledFlash: state.mode === 'ACT_STEP' ? 'MODE: PLAY' : 'MODE: ACT. STEP',
  };
}

export function setSelectParamValue(state: VolcaDrumState, value: number): VolcaDrumState {
  switch (state.selectParam) {
    case 'LEVEL':
      return {
        ...updateTargetLayers(state, (l) => ({ ...l, level: clamp(value, 0, 100) })),
        oledFlash: `LEVEL: ${clamp(value, 0, 100)}`,
      };
    case 'SRC': {
      const wave = VOLCA_SRC_WAVES[clamp(value, 0, VOLCA_SRC_WAVES.length - 1)];
      return {
        ...updateTargetLayers(state, (l) => ({ ...l, src: wave })),
        oledFlash: `SRC: ${wave}`,
      };
    }
    case 'MOD_TYPE': {
      const modType = VOLCA_MOD_TYPES[clamp(value, 0, VOLCA_MOD_TYPES.length - 1)];
      return {
        ...updateTargetLayers(state, (l) => ({ ...l, modType })),
        oledFlash: `MOD: ${modType}`,
      };
    }
    case 'EG_TYPE': {
      const egType = VOLCA_EG_TYPES[clamp(value, 0, VOLCA_EG_TYPES.length - 1)];
      return {
        ...updateTargetLayers(state, (l) => ({ ...l, egType })),
        oledFlash: `EG: ${egType}`,
      };
    }
    case 'BIT':
      return { ...updateSelectedPart(state, (p) => ({ ...p, bit: clamp(value, 0, 100) })), oledFlash: `BIT: ${clamp(value, 0, 100)}` };
    case 'FOLD':
      return { ...updateSelectedPart(state, (p) => ({ ...p, fold: clamp(value, 0, 100) })), oledFlash: `FOLD: ${clamp(value, 0, 100)}` };
    case 'DRIVE':
      return { ...updateSelectedPart(state, (p) => ({ ...p, drive: clamp(value, 0, 100) })), oledFlash: `DRIVE: ${clamp(value, 0, 100)}` };
    case 'GAIN':
      return { ...updateSelectedPart(state, (p) => ({ ...p, gain: clamp(value, 0, 100) })), oledFlash: `GAIN: ${clamp(value, 0, 100)}` };
    case 'PAN': {
      const pan = clamp(value, -50, 50);
      return { ...updateSelectedPart(state, (p) => ({ ...p, pan })), oledFlash: `PAN: ${pan === 0 ? 'CTR' : pan < 0 ? `L${Math.abs(pan)}` : `R${pan}`}` };
    }
  }
}

export function setLayerKnob(
  state: VolcaDrumState,
  param: 'pitch' | 'modAmount' | 'modRate' | 'egAttack' | 'egRelease',
  value: number,
  currentStep?: number | null,
): VolcaDrumState {
  const clamped = clamp(value, 0, 100);
  let next = updateTargetLayers(state, (l) => ({ ...l, [param]: clamped }));
  if (state.recording && state.playing && currentStep !== undefined && currentStep !== null && (param === 'pitch' || param === 'modAmount' || param === 'egRelease')) {
    next = recordMotionAtStep(next, currentStep, param, clamped);
  }
  const labels: Record<typeof param, string> = {
    pitch: 'PITCH',
    modAmount: 'MOD AMT',
    modRate: 'MOD RATE',
    egAttack: 'EG ATK',
    egRelease: 'EG REL',
  };
  return { ...next, oledFlash: `${labels[param]}: ${clamped}` };
}

export function setPartSend(state: VolcaDrumState, value: number, currentStep?: number | null): VolcaDrumState {
  const clamped = clamp(value, 0, 100);
  let next = updateSelectedPart(state, (p) => ({ ...p, send: clamped }));
  if (state.recording && state.playing && currentStep !== undefined && currentStep !== null) {
    next = recordMotionAtStep(next, currentStep, 'send', clamped);
  }
  return { ...next, oledFlash: `WG SEND: ${clamped}` };
}

export function setWaveguideParam(
  state: VolcaDrumState,
  param: 'decay' | 'body' | 'tune',
  value: number,
  currentStep?: number | null,
): VolcaDrumState {
  const clamped = clamp(value, 0, 100);
  let next: VolcaDrumState = {
    ...state,
    waveguide: { ...state.waveguide, [param]: clamped },
    oledFlash: `WG ${param.toUpperCase()}: ${clamped}`,
  };
  if (param === 'tune' && state.recording && state.playing && currentStep !== undefined && currentStep !== null) {
    next = recordMotionAtStep(next, currentStep, 'wgTune', clamped);
  }
  return next;
}

export function recordMotionAtStep(
  state: VolcaDrumState,
  stepIndex: number,
  param: VolcaMotionParam,
  value: number,
): VolcaDrumState {
  if (stepIndex < 0 || stepIndex >= 16) return state;
  return updateSelectedPart(state, (part) => ({
    ...part,
    steps: part.steps.map((s, idx) =>
      idx === stepIndex ? { ...s, motion: { ...s.motion, [param]: value } } : s,
    ),
  }));
}

export function handleStepPress(
  state: VolcaDrumState,
  stepIndex: number,
  rng: () => number = Math.random,
): { state: VolcaDrumState; triggerPart?: number; jumpToStep?: number } {
  if (stepIndex < 0 || stepIndex >= 16) return { state };

  // FUNC combos on steps 8..16 (0-indexed: 7..15)
  if (state.funcLatched) {
    if (stepIndex === 7) {
      // FUNC + 8: CHOKE
      const toggled = !state.parts[state.selectedPart].choke;
      return {
        state: {
          ...updateSelectedPart(state, (p) => ({ ...p, choke: toggled })),
          funcLatched: false,
          oledFlash: `P${state.selectedPart + 1} CHOKE ${toggled ? 'ON' : 'OFF'}`,
        },
      };
    }
    if (stepIndex === 8) {
      // FUNC + 9: RANDOMIZE LAYER
      const next = updateTargetLayers(state, (layer) => ({
        ...layer,
        src: VOLCA_SRC_WAVES[Math.floor(rng() * VOLCA_SRC_WAVES.length)],
        modType: VOLCA_MOD_TYPES[Math.floor(rng() * VOLCA_MOD_TYPES.length)],
        egType: VOLCA_EG_TYPES[Math.floor(rng() * VOLCA_EG_TYPES.length)],
        pitch: clamp(12 + rng() * 82, 0, 100),
        modAmount: clamp(rng() * 90, 0, 100),
        modRate: clamp(20 + rng() * 75, 0, 100),
        egAttack: clamp(rng() < 0.75 ? 0 : rng() * 30, 0, 100),
        egRelease: clamp(10 + rng() * 65, 0, 100),
      }));
      return {
        state: { ...next, funcLatched: false, oledFlash: `RND LAYER ${state.layerTarget}!` },
        triggerPart: state.selectedPart,
      };
    }
    if (stepIndex === 9) {
      // FUNC + 10: RANDOMIZE PATTERN (selected part)
      const next = updateSelectedPart(state, (p) => ({
        ...p,
        steps: p.steps.map(() => ({
          active: rng() < 0.36,
          accent: rng() < 0.2,
          slice: rng() < 0.14 ? 2 : 1,
        })),
      }));
      return {
        state: { ...next, funcLatched: false, oledFlash: `RND PAT P${state.selectedPart + 1}!` },
      };
    }
    if (stepIndex === 10) {
      // FUNC + 11: MODEL (TUBE / STRING)
      const model: VolcaWaveguideModel = state.waveguide.model === 'TUBE' ? 'STRING' : 'TUBE';
      return {
        state: {
          ...state,
          waveguide: { ...state.waveguide, model },
          funcLatched: false,
          oledFlash: `WG MODEL: ${model}`,
        },
      };
    }
    if (stepIndex === 11) {
      // FUNC + 12: MOTION ON/OFF
      const motionEnabled = !state.motionEnabled;
      return {
        state: {
          ...state,
          motionEnabled,
          funcLatched: false,
          oledFlash: `MOTION ${motionEnabled ? 'ON' : 'OFF'}`,
        },
      };
    }
    if (stepIndex === 12) {
      // FUNC + 13: CLEAR MOTION PART
      const next = updateSelectedPart(state, (p) => ({
        ...p,
        steps: p.steps.map((s) => ({ ...s, motion: undefined })),
      }));
      return {
        state: { ...next, funcLatched: false, oledFlash: `CLR MOTION P${state.selectedPart + 1}` },
      };
    }
    if (stepIndex === 14) {
      // FUNC + 15: CLEAR PART
      const next = updateSelectedPart(state, (p) => ({
        ...p,
        steps: p.steps.map((s) => ({ ...s, active: false, accent: false, slice: 1, motion: undefined })),
      }));
      return {
        state: { ...next, funcLatched: false, oledFlash: `CLEAR PART ${state.selectedPart + 1}` },
      };
    }
    if (stepIndex === 15) {
      // FUNC + 16: CLEAR ALL
      const parts: VolcaPart[] = state.parts.map((p) => ({
        ...p,
        steps: p.steps.map((s) => ({ ...s, active: false, accent: false, slice: 1 as const, motion: undefined })),
      }));
      return {
        state: { ...state, parts, funcLatched: false, oledFlash: 'CLEAR ALL PAT' },
      };
    }
    return { state: { ...state, funcLatched: false } };
  }

  if (state.mode === 'ACT_STEP') {
    const activeSteps = [...state.activeSteps];
    const activeCount = activeSteps.filter(Boolean).length;
    if (activeSteps[stepIndex] && activeCount <= 1) {
      return { state: { ...state, oledFlash: 'MIN 1 ACT.STEP' } };
    }
    activeSteps[stepIndex] = !activeSteps[stepIndex];
    return { state: { ...state, activeSteps, oledFlash: `STEP ${stepIndex + 1} ${activeSteps[stepIndex] ? 'ON' : 'SKIP'}` } };
  }

  if (state.mode === 'SLICE') {
    const current = state.parts[state.selectedPart].steps[stepIndex];
    const nextSlice = ((current.slice % 4) + 1) as 1 | 2 | 3 | 4;
    const next = updateSelectedPart(state, (p) => ({
      ...p,
      steps: p.steps.map((s, idx) => (idx === stepIndex ? { ...s, active: true, slice: nextSlice } : s)),
    }));
    return { state: { ...next, oledFlash: `STEP ${stepIndex + 1} SLICE ×${nextSlice}` } };
  }

  if (state.mode === 'ACCENT') {
    const current = state.parts[state.selectedPart].steps[stepIndex];
    const accent = !current.accent;
    const next = updateSelectedPart(state, (p) => ({
      ...p,
      steps: p.steps.map((s, idx) => (idx === stepIndex ? { ...s, active: accent ? true : s.active, accent } : s)),
    }));
    return { state: { ...next, oledFlash: `STEP ${stepIndex + 1} ACC ${accent ? 'ON' : 'OFF'}` } };
  }

  if (state.mode === 'MUTE') {
    if (stepIndex < 6) {
      const muted = !state.parts[stepIndex].muted;
      const parts = state.parts.map((p, idx) => (idx === stepIndex ? { ...p, muted } : p));
      return { state: { ...state, parts, oledFlash: `P${stepIndex + 1} ${muted ? 'MUTED' : 'ACTIVE'}` } };
    }
    return { state };
  }

  if (state.mode === 'STEP_JUMP') {
    return { state: { ...state, oledFlash: `JUMP → STEP ${stepIndex + 1}` }, jumpToStep: stepIndex };
  }

  // Default (PLAY or EDIT_STEP): toggle step for selected part
  const current = state.parts[state.selectedPart].steps[stepIndex];
  const nextActive = !current.active;
  const next = updateSelectedPart(state, (p) => ({
    ...p,
    steps: p.steps.map((s, idx) => (idx === stepIndex ? { ...s, active: nextActive } : s)),
  }));
  return {
    state: { ...next, oledFlash: `P${state.selectedPart + 1} S${stepIndex + 1} ${nextActive ? 'ON' : 'OFF'}` },
  };
}

export function nextActiveStep(activeSteps: readonly boolean[], current: number): number {
  for (let offset = 1; offset <= 16; offset++) {
    const candidate = (current + offset) % 16;
    if (activeSteps[candidate]) return candidate;
  }
  return (current + 1) % 16;
}

export type VolcaMissionStep = {
  id: string;
  es: string;
  en: string;
  hintControl: string;
  check: (state: VolcaDrumState) => boolean;
};

export type VolcaMission = {
  id: string;
  titleEs: string;
  titleEn: string;
  goalEs: string;
  goalEn: string;
  presetId: VolcaPresetId;
  steps: readonly VolcaMissionStep[];
};

export const VOLCA_DRUM_MISSIONS: readonly VolcaMission[] = [
  {
    id: 'techno-kick',
    titleEs: 'Bombo Techno seco con pegada',
    titleEn: 'Dry Punchy Techno Kick',
    goalEs: 'Aprende a esculpir un kick de 2 capas en PART 1 sin ensuciar los subgraves.',
    goalEn: 'Learn to sculpt a 2-layer kick on PART 1 without muddying the sub-bass.',
    presetId: 'blank',
    steps: [
      {
        id: 'select-p1-l1',
        es: 'Selecciona PART 1 y pulsa LAYER 1/2 hasta ver solo "LAYER 1" en la pantalla OLED.',
        en: 'Select PART 1 and press LAYER 1/2 until the OLED shows only "LAYER 1".',
        hintControl: 'PART 1 + LAYER 1/2',
        check: (s) => s.selectedPart === 0 && s.layerTarget === '1',
      },
      {
        id: 'kick-pitch-mod',
        es: 'Baja PITCH por debajo de 25 y sube MOD AMOUNT por encima de 65 para dar pegada al golpe.',
        en: 'Lower PITCH below 25 and raise MOD AMOUNT above 65 for kick punch.',
        hintControl: 'PITCH + MOD AMOUNT',
        check: (s) => s.parts[0].layers[0].pitch <= 25 && s.parts[0].layers[0].modAmount >= 65,
      },
      {
        id: 'kick-layer2-click',
        es: 'Pulsa LAYER 1/2 para editar "LAYER 2", elige SRC = HPF en SELECT/PARAM y sube LEVEL por encima de 25.',
        en: 'Press LAYER 1/2 for "LAYER 2", set SRC = HPF via SELECT/PARAM, and raise LEVEL above 25.',
        hintControl: 'LAYER 1/2 + SELECT/PARAM',
        check: (s) => s.parts[0].layers[1].src === 'HPF' && s.parts[0].layers[1].level >= 25,
      },
      {
        id: 'kick-steps',
        es: 'Enciende el bombo a negras en los pasos 1, 5, 9 y 13 y deja SEND ≤ 10.',
        en: 'Program four-on-the-floor on steps 1, 5, 9, and 13 and keep SEND ≤ 10.',
        hintControl: 'PASOS 1, 5, 9, 13 + SEND',
        check: (s) =>
          [0, 4, 8, 12].every((idx) => s.parts[0].steps[idx].active) && s.parts[0].send <= 10,
      },
    ],
  },
  {
    id: 'waveguide-metal',
    titleEs: 'Percusión metálica con Waveguide y Slice',
    titleEn: 'Metallic Waveguide & Slice Percussion',
    goalEs: 'Domina el resonador físico dorado, el combo FUNC + MODEL y los redobles SLICE.',
    goalEn: 'Master the gold physical resonator, FUNC + MODEL combo, and SLICE rolls.',
    presetId: 'techno',
    steps: [
      {
        id: 'wg-model-string',
        es: 'Activa FUNC y pulsa el paso 11 (MODEL) para cambiar el Waveguide a modo STRING.',
        en: 'Latch FUNC and press step 11 (MODEL) to switch the Waveguide to STRING mode.',
        hintControl: 'FUNC + 11 (MODEL)',
        check: (s) => s.waveguide.model === 'STRING',
      },
      {
        id: 'wg-send-p5',
        es: 'Selecciona PART 5 (PERC) y sube su perilla SEND por encima de 70.',
        en: 'Select PART 5 (PERC) and turn its SEND knob above 70.',
        hintControl: 'PART 5 + SEND',
        check: (s) => s.selectedPart === 4 && s.parts[4].send >= 70,
      },
      {
        id: 'wg-slice',
        es: 'Activa FUNC + ACT. STEP para entrar en modo SLICE y aplica un redoble (×2 o más) a cualquier paso de PART 5.',
        en: 'Press FUNC + ACT. STEP to enter SLICE mode and add a roll (×2 or higher) on any step of PART 5.',
        hintControl: 'FUNC + ACT. STEP → PASO',
        check: (s) => s.parts[4].steps.some((step) => step.active && step.slice >= 2),
      },
      {
        id: 'wg-tune',
        es: 'Ajusta DECAY ≥ 65 y mueve TUNE en el triángulo WAVE GUIDE para afinar la resonancia.',
        en: 'Set DECAY ≥ 65 and move TUNE in the WAVE GUIDE triangle to tune the resonance.',
        hintControl: 'WAVE GUIDE DECAY & TUNE',
        check: (s) => s.waveguide.decay >= 65 && s.waveguide.tune !== 52,
      },
    ],
  },
];
