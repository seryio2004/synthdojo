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
  /** Raw localStorage values of the app's settings (patch library, MPD218, Akai, PO), restored byte for byte. */
  settings?: Record<string, string>;
};

const STORAGE_KEY = 'synthdojo_state_v2';
const PATCH_STORAGE_PREFIX = 'synthdojo_patch';
/** Settings keys (patch library `synthdojo.patches`, MPD218, Akai, PO…) travel in a backup as raw strings. */
const SETTINGS_PREFIX = 'synthdojo.';
const LESSON_XP = 25;

/** The user's local calendar day, so the streak rolls over at their midnight rather than UTC's. */
export function todayKey(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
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

function isExerciseRecord(record: unknown): record is ExerciseRecord {
  return isRecord(record) && Number.isFinite(record.bestScore) && Number.isInteger(record.attempts) &&
    (record.attempts as number) >= 0 && typeof record.completed === 'boolean' && isDayKey(record.lastPlayed);
}

export function validateDojoState(value: unknown): value is DojoState {
  if (!isRecord(value)) return false;
  return (value.theme === 'light' || value.theme === 'dark') &&
    (value.locale === 'es' || value.locale === 'en') &&
    Number.isInteger(value.streakDays) && (value.streakDays as number) >= 1 &&
    isDayKey(value.lastActiveDay) && Number.isFinite(value.xp) && (value.xp as number) >= 0 &&
    isRecord(value.exercises) && Object.values(value.exercises).every(isExerciseRecord) &&
    Array.isArray(value.completedLessons) && value.completedLessons.every((id) => typeof id === 'string');
}

export function parseProgressBackup(json: string): ProgressBackup {
  let value: unknown;
  try { value = JSON.parse(json); } catch { throw new Error('El archivo no contiene un JSON válido.'); }
  if (!isRecord(value)) throw new Error('El formato del archivo de progreso no es válido.');
  const rawState = value.version === 1 ? value.state : value;
  if (!validateDojoState(rawState)) throw new Error('El archivo no contiene un estado de progreso válido.');
  const patches = value.version === 1 && isRecord(value.patches) ? value.patches : {};
  const settings = value.version === 1 && isRecord(value.settings)
    ? Object.fromEntries(Object.entries(value.settings).filter(([key, raw]) => key.startsWith(SETTINGS_PREFIX) && typeof raw === 'string')) as Record<string, string>
    : {};
  return { version: 1, state: normalizeStreakOnLoad(rawState), patches, settings };
}

export function exportProgressBackup(state: DojoState, storage?: Pick<Storage, 'length' | 'key' | 'getItem'>): string {
  const source = storage ?? (typeof localStorage === 'undefined' ? undefined : localStorage);
  const patches: Record<string, unknown> = {};
  const settings: Record<string, string> = {};
  if (source) {
    for (let i = 0; i < source.length; i += 1) {
      const key = source.key(i);
      const raw = key === null ? null : source.getItem(key);
      if (key === null || raw === null) continue;
      if (key.startsWith(PATCH_STORAGE_PREFIX)) {
        try { patches[key] = JSON.parse(raw); } catch { patches[key] = raw; }
      } else if (key.startsWith(SETTINGS_PREFIX)) {
        settings[key] = raw;
      }
    }
  }
  return JSON.stringify({ version: 1, state, patches, settings } satisfies ProgressBackup, null, 2);
}

export function importProgressBackup(json: string, storage?: Pick<Storage, 'setItem'>): DojoState {
  const backup = parseProgressBackup(json);
  const target = storage ?? (typeof localStorage === 'undefined' ? undefined : localStorage);
  if (target) {
    for (const [key, value] of Object.entries(backup.patches)) {
      if (key.startsWith(PATCH_STORAGE_PREFIX)) target.setItem(key, JSON.stringify(value));
    }
    for (const [key, raw] of Object.entries(backup.settings ?? {})) target.setItem(key, raw);
  }
  return backup.state;
}

/** Keeps every valid field of a stored state and falls back to the default for the rest. */
export function sanitizeDojoState(value: unknown): DojoState {
  if (!isRecord(value)) return { ...DEFAULT_STATE };
  const exercises = isRecord(value.exercises)
    ? Object.fromEntries(Object.entries(value.exercises).filter(([, record]) => isExerciseRecord(record))) as Record<string, ExerciseRecord>
    : {};
  return {
    theme: value.theme === 'light' || value.theme === 'dark' ? value.theme : DEFAULT_STATE.theme,
    locale: value.locale === 'es' || value.locale === 'en' ? value.locale : DEFAULT_STATE.locale,
    streakDays: Number.isInteger(value.streakDays) && (value.streakDays as number) >= 1 ? value.streakDays as number : 1,
    lastActiveDay: isDayKey(value.lastActiveDay) ? value.lastActiveDay : DEFAULT_STATE.lastActiveDay,
    xp: Number.isFinite(value.xp) && (value.xp as number) >= 0 ? value.xp as number : 0,
    exercises,
    completedLessons: Array.isArray(value.completedLessons)
      ? [...new Set(value.completedLessons.filter((id): id is string => typeof id === 'string'))]
      : [],
  };
}

export function loadDojoState(): DojoState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    return normalizeStreakOnLoad(sanitizeDojoState(JSON.parse(raw)));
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
  // Practice XP only rewards a new best score, so checking the same patch again earns nothing.
  const improved = !prev || score > prev.bestScore;
  const practiceXp = improved ? (passed ? 10 : 5) : 0;
  const today = todayKey();
  const streakDays = today === state.lastActiveDay
    ? Math.max(1, state.streakDays)
    : updateStreak(state.streakDays, state.lastActiveDay, today);

  return {
    ...state,
    lastActiveDay: today,
    streakDays,
    xp: state.xp + (newlyCompleted ? xpReward : practiceXp),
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
    // Unmarking a lesson takes its XP back, so toggling cannot farm XP.
    xp: exists ? Math.max(0, state.xp - LESSON_XP) : state.xp + LESSON_XP,
    completedLessons: exists
      ? state.completedLessons.filter((id) => id !== lessonId)
      : [...state.completedLessons, lessonId],
  };
}
