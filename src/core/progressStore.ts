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

const STORAGE_KEY = 'synthdojo_state_v2';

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

export function loadDojoState(): DojoState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw) as Partial<DojoState>;
    return {
      ...DEFAULT_STATE,
      ...parsed,
      exercises: parsed.exercises ?? {},
      completedLessons: parsed.completedLessons ?? [],
    };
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

  return {
    ...state,
    lastActiveDay: today,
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
