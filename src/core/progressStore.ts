import type { ThemeName } from '../theme/palette';
import type { Locale } from './i18n';

export type ExerciseRecord = {
  bestScore: number;
  attempts: number;
  completed: boolean;
  lastPlayed: string;
};

export type DojoState = {
  theme: ThemeName;
  locale: Locale;
  streakDays: number;
  lastActiveDay: string;
  xp: number;
  exercises: Record<string, ExerciseRecord>;
  completedLessons: string[];
};

export type ProgressBackup = {
  version: 1;
  state: DojoState;
  patches: Record<string, unknown>;
};

const STORAGE_KEY = 'synthdojo_state_v2';
const PATCH_STORAGE_PREFIX = 'synthdojo_patch';

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

const DEFAULT_STATE: DojoState = {
  theme: 'light',
  locale: 'es',
  streakDays: 1,
  lastActiveDay: todayKey(),
  xp: 0,
  exercises: {},
  completedLessons: [],
};

function isDayKey(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

export function updateStreak(streakDays: number, lastActiveDay: string, today: string): number {
  if (!isDayKey(lastActiveDay) || !isDayKey(today)) return 1;
  const delta = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${lastActiveDay}T00:00:00Z`)) / 86400000);
  if (delta <= 0) return Math.max(1, streakDays);
  return delta === 1 ? Math.max(1, streakDays) + 1 : 1;
}

export function normalizeStreakOnLoad(state: DojoState, today = todayKey()): DojoState {
  if (!isDayKey(state.lastActiveDay) || !isDayKey(today)) return { ...state, streakDays: 1 };
  const delta = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${state.lastActiveDay}T00:00:00Z`)) / 86400000);
  return { ...state, streakDays: delta > 1 ? 1 : Math.max(1, state.streakDays) };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validateDojoState(value: unknown): value is DojoState {
  if (!isRecord(value)) return false;
  return (value.theme === 'light' || value.theme === 'dark') &&
    (value.locale === 'es' || value.locale === 'en') &&
    Number.isInteger(value.streakDays) && (value.streakDays as number) >= 1 &&
    isDayKey(value.lastActiveDay) && Number.isFinite(value.xp) && (value.xp as number) >= 0 &&
    isRecord(value.exercises) && Object.values(value.exercises).every((record) =>
      isRecord(record) && Number.isFinite(record.bestScore) && Number.isInteger(record.attempts) &&
      (record.attempts as number) >= 0 && typeof record.completed === 'boolean' && isDayKey(record.lastPlayed)) &&
    Array.isArray(value.completedLessons) && value.completedLessons.every((id) => typeof id === 'string');
}

export function parseProgressBackup(json: string): ProgressBackup {
  let value: unknown;
  try { value = JSON.parse(json); } catch { throw new Error('El archivo no contiene un JSON válido.'); }
  if (!isRecord(value)) throw new Error('El formato del archivo de progreso no es válido.');
  const rawState = value.version === 1 ? value.state : value;
  if (!validateDojoState(rawState)) throw new Error('El archivo no contiene un estado de progreso válido.');
  const patches = value.version === 1 && isRecord(value.patches) ? value.patches : {};
  return { version: 1, state: normalizeStreakOnLoad(rawState), patches };
}

export function exportProgressBackup(state: DojoState, storage?: Pick<Storage, 'length' | 'key' | 'getItem'>): string {
  const source = storage ?? (typeof localStorage === 'undefined' ? undefined : localStorage);
  const patches: Record<string, unknown> = {};
  if (source) {
    for (let i = 0; i < source.length; i += 1) {
      const key = source.key(i);
      if (key?.startsWith(PATCH_STORAGE_PREFIX)) {
        const raw = source.getItem(key);
        if (raw !== null) {
          try { patches[key] = JSON.parse(raw); } catch { patches[key] = raw; }
        }
      }
    }
  }
  return JSON.stringify({ version: 1, state, patches } satisfies ProgressBackup, null, 2);
}

export function importProgressBackup(json: string, storage?: Pick<Storage, 'setItem'>): DojoState {
  const backup = parseProgressBackup(json);
  const target = storage ?? (typeof localStorage === 'undefined' ? undefined : localStorage);
  if (target) {
    for (const [key, value] of Object.entries(backup.patches)) {
      if (key.startsWith(PATCH_STORAGE_PREFIX)) target.setItem(key, JSON.stringify(value));
    }
  }
  return backup.state;
}

export function loadDojoState(): DojoState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw) as Partial<DojoState>;
    return normalizeStreakOnLoad({
      ...DEFAULT_STATE,
      ...parsed,
      exercises: parsed.exercises ?? {},
      completedLessons: parsed.completedLessons ?? [],
    });
  } catch {
    return { ...DEFAULT_STATE };
  }
}

export function saveDojoState(state: DojoState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignorar si localStorage no está disponible
  }
}

export function recordExerciseAttempt(
  state: DojoState,
  exerciseId: string,
  score: number,
  passed: boolean,
  xpReward: number,
): DojoState {
  const prev = state.exercises[exerciseId];
  const wasCompleted = prev?.completed ?? false;
  const newlyCompleted = passed && !wasCompleted;
  const today = todayKey();
  const streakDays = today === state.lastActiveDay
    ? Math.max(1, state.streakDays)
    : updateStreak(state.streakDays, state.lastActiveDay, today);

  return {
    ...state,
    lastActiveDay: today,
    streakDays,
    xp: state.xp + (newlyCompleted ? xpReward : passed ? 10 : 5),
    exercises: {
      ...state.exercises,
      [exerciseId]: {
        bestScore: Math.max(prev?.bestScore ?? 0, score),
        attempts: (prev?.attempts ?? 0) + 1,
        completed: wasCompleted || passed,
        lastPlayed: today,
      },
    },
  };
}

export function toggleLessonDone(state: DojoState, lessonId: string): DojoState {
  const exists = state.completedLessons.includes(lessonId);
  return {
    ...state,
    xp: exists ? state.xp : state.xp + 25,
    completedLessons: exists
      ? state.completedLessons.filter((id) => id !== lessonId)
      : [...state.completedLessons, lessonId],
  };
}
