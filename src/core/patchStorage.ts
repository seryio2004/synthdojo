import type { SynthPatch } from './patch';

export type SavedPatch = { id: string; name: string; patch: SynthPatch };

const STORAGE_KEY = 'synthdojo.patches';
const MAX_PATCH_LENGTH = 4096;
const WAVES = ['sine', 'triangle', 'sawtooth', 'square'] as const;
const PATCH_FIELDS = {
  osc1Wave: WAVES,
  osc1Octave: [-2, 2],
  osc2Wave: WAVES,
  osc2Mix: [0, 1],
  osc2Detune: [-50, 50],
  osc2Semi: [-12, 12],
  subLevel: [0, 1],
  filterType: ['lowpass', 'highpass', 'bandpass'],
  filterCutoff: [60, 14000],
  filterResonance: [0.5, 18],
  filterEnvAmount: [0, 8000],
  attack: [0.005, 2],
  decay: [0.02, 2.5],
  sustain: [0, 1],
  release: [0.02, 3],
  lfoRate: [0.1, 14],
  lfoDepth: [0, 1],
  lfoTarget: ['cutoff', 'pitch', 'amp'],
  drive: [0, 1],
  delayMix: [0, 0.6],
} as const satisfies Record<keyof SynthPatch, readonly string[] | readonly [number, number]>;

function parsePatch(value: unknown): SynthPatch | null {
  if (!value || typeof value !== 'object') return null;
  const source = value as Record<string, unknown>;
  const patch: Record<string, unknown> = {};
  for (const [key, choices] of Object.entries(PATCH_FIELDS)) {
    const field = source[key];
    if (typeof choices[0] === 'number') {
      const [min, max] = choices as readonly [number, number];
      if (typeof field !== 'number' || !Number.isFinite(field) || field < min || field > max) {
        return null;
      }
    } else if (typeof field !== 'string' || !(choices as readonly string[]).includes(field)) {
      return null;
    }
    patch[key] = field;
  }
  return patch as SynthPatch;
}

export function importPatch(text: string): SynthPatch | null {
  if (text.length > MAX_PATCH_LENGTH) return null;
  try {
    return parsePatch(JSON.parse(text));
  } catch {
    return null;
  }
}

export function exportPatch(patch: SynthPatch): string {
  return JSON.stringify(patch, null, 2);
}

export function encodePatch(patch: SynthPatch): string {
  return btoa(JSON.stringify(patch)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export function decodePatch(encoded: string): SynthPatch | null {
  if (encoded.length > MAX_PATCH_LENGTH || !/^[\w-]+$/.test(encoded)) return null;
  try {
    return importPatch(atob(encoded.replaceAll('-', '+').replaceAll('_', '/')));
  } catch {
    return null;
  }
}

export function loadSavedPatches(): SavedPatch[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    if (!Array.isArray(stored)) return [];
    return stored.flatMap((entry) => {
      if (!entry || typeof entry.id !== 'string' || typeof entry.name !== 'string') return [];
      const patch = parsePatch(entry.patch);
      return patch ? [{ id: entry.id, name: entry.name, patch }] : [];
    });
  } catch {
    return [];
  }
}

function persist(patches: SavedPatch[]): SavedPatch[] {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(patches));
  return patches;
}

export function savePatch(name: string, patch: SynthPatch): SavedPatch[] {
  const id = globalThis.crypto?.randomUUID?.() ?? `patch-${Date.now()}-${Math.random()}`;
  return persist([...loadSavedPatches(), { id, name, patch }]);
}

export function renamePatch(id: string, name: string): SavedPatch[] {
  return persist(loadSavedPatches().map((entry) => (entry.id === id ? { ...entry, name } : entry)));
}

export function deletePatch(id: string): SavedPatch[] {
  return persist(loadSavedPatches().filter((entry) => entry.id !== id));
}
