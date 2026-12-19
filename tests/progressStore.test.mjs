import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/core/progressStore.ts', import.meta.url), 'utf8');
const js = ts.transpile(source, { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 });
const module = { exports: {} };
new Function('require', 'module', 'exports', js)((name) => {
  if (name.includes('palette') || name.includes('i18n')) return {};
  throw new Error(`Unexpected dependency ${name}`);
}, module, module.exports);
const {
  updateStreak, normalizeStreakOnLoad, exportProgressBackup, importProgressBackup, toggleLessonDone, recordExerciseAttempt,
  sanitizeDojoState, todayKey,
} = module.exports;

const baseState = {
  theme: 'light', locale: 'es', streakDays: 3, lastActiveDay: '2026-12-14', xp: 75,
  exercises: { e1: { bestScore: 90, attempts: 2, completed: true, lastPlayed: '2026-12-14' } },
  completedLessons: ['lesson-1'],
};

test('updateStreak increments on the next day, stays same day, and resets after a gap', () => {
  assert.equal(updateStreak(3, '2026-12-14', '2026-12-15'), 4);
  assert.equal(updateStreak(3, '2026-12-15', '2026-12-15'), 3);
  assert.equal(updateStreak(3, '2026-12-13', '2026-12-15'), 1);
});

test('normalizeStreakOnLoad resets expired streaks and preserves current streaks', () => {
  assert.equal(normalizeStreakOnLoad(baseState, '2026-12-16').streakDays, 1);
  assert.equal(normalizeStreakOnLoad(baseState, '2026-12-15').streakDays, 3);
});

test('backup round-trip restores XP, exercise challenges, lessons, and custom patches', () => {
  const entries = [['synthdojo_patch_custom', JSON.stringify({ osc1Wave: 'square' })]];
  const storage = {
    get length() { return entries.length; },
    key(index) { return entries[index]?.[0] ?? null; },
    getItem(key) { return entries.find(([entryKey]) => entryKey === key)?.[1] ?? null; },
    setItem(key, value) { entries.push([key, value]); },
  };
  const backup = exportProgressBackup(baseState, storage);
  const imported = importProgressBackup(backup, storage);
  assert.equal(imported.xp, 75);
  assert.equal(imported.exercises.e1.completed, true);
  assert.deepEqual(imported.completedLessons, ['lesson-1']);
  assert.deepEqual(JSON.parse(entries.at(-1)[1]), { osc1Wave: 'square' });
});

test('import rejects malformed and structurally invalid backups', () => {
  assert.throws(() => importProgressBackup('{nope'), /JSON válido/);
  assert.throws(() => importProgressBackup(JSON.stringify({ version: 1, state: {} })), /estado de progreso válido/);
});

test('backup carries the patch library and hardware settings byte for byte', () => {
  const library = JSON.stringify([{ id: 'a', name: 'Bass', patch: { osc1Wave: 'sawtooth' } }]);
  const source = new Map([['synthdojo.patches', library], ['synthdojo.mpd218.leds', '1'], ['synthdojo.release-seen.v1', '0.5.0'], ['other', 'x']]);
  const reader = {
    get length() { return source.size; },
    key(index) { return [...source.keys()][index] ?? null; },
    getItem(key) { return source.get(key) ?? null; },
  };
  const target = new Map();
  importProgressBackup(exportProgressBackup(baseState, reader), { setItem: (key, value) => target.set(key, value) });
  assert.equal(target.get('synthdojo.patches'), library);
  assert.equal(target.get('synthdojo.mpd218.leds'), '1');
  assert.equal(target.get('synthdojo.release-seen.v1'), '0.5.0');
  assert.equal(target.has('other'), false);
});

test('XP cannot be farmed by toggling lessons or re-checking the same patch', () => {
  const on = toggleLessonDone(baseState, 'lesson-2');
  const off = toggleLessonDone(on, 'lesson-2');
  assert.equal(on.xp, baseState.xp + 25);
  assert.equal(off.xp, baseState.xp);
  const first = recordExerciseAttempt(baseState, 'e2', 40, false, 100);
  const again = recordExerciseAttempt(first, 'e2', 40, false, 100);
  const better = recordExerciseAttempt(again, 'e2', 60, false, 100);
  assert.equal(first.xp, baseState.xp + 5);
  assert.equal(again.xp, first.xp);
  assert.equal(better.xp, first.xp + 5);
  assert.equal(again.exercises.e2.attempts, 2);
});

test('todayKey uses the local calendar day and corrupt stored state is sanitized', () => {
  assert.equal(todayKey(new Date(2026, 11, 20, 0, 30)), '2026-12-20');
  const clean = sanitizeDojoState({ theme: 'neon', xp: -4, exercises: { ok: baseState.exercises.e1, bad: { bestScore: 'x' } }, completedLessons: ['a', 1] });
  assert.equal(clean.theme, 'light');
  assert.equal(clean.xp, 0);
  assert.deepEqual(Object.keys(clean.exercises), ['ok']);
  assert.deepEqual(clean.completedLessons, ['a']);
});
