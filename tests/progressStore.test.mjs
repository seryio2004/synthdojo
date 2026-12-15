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
const { updateStreak, normalizeStreakOnLoad, exportProgressBackup, importProgressBackup } = module.exports;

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
