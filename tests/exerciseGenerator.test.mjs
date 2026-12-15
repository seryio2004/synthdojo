import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCore } from './load-core.mjs';
const { generateReplicaExercise } = loadCore('exerciseGenerator');
const { evaluatePatch } = loadCore('scoring');
const { REPLICA_EXERCISES } = loadCore('exercises');
const { INIT_PATCH } = loadCore('patch');

// A deterministic PRNG exercises combinations beyond the endpoints.
let seed = 937;
const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
test('procedural targets stay musical and restrict changes by difficulty', () => {
  const ids = new Set();
  for (const difficulty of ['Básico', 'Intermedio', 'Avanzado']) {
    for (let i = 0; i < 100; i++) {
      const ex = generateReplicaExercise(difficulty, random);
      assert.ok(!ids.has(ex.id));
      ids.add(ex.id);
      assert.equal(ex.difficulty, difficulty);
      assert.ok(ex.targetPatch.filterCutoff >= 450 && ex.targetPatch.filterCutoff <= 4800);
      assert.equal(ex.targetPatch.filterType, 'lowpass');
      assert.ok(ex.phrase.every((n) => n.midi >= 48 && n.midi <= 72 && n.durationSec > 0));
      assert.ok(ex.phrase.every((n, i) => i === 0 || n.startSec > ex.phrase[i - 1].startSec));
      const root = ex.phrase[0].midi;
      assert.ok(ex.phrase.every((n) => [0, 3, 5, 7, 10].includes((n.midi - root) % 12)));
      assert.equal(evaluatePatch(ex.targetPatch, ex.targetPatch, ex.sections).totalScore, 100);
      assert.equal(evaluatePatch(ex.startPatch, ex.targetPatch, ex.sections).passed, false);
      if (difficulty === 'Básico') {
        assert.deepEqual(ex.sections, ['osc', 'filter']);
        const { osc1Wave, filterCutoff, ...rest } = ex.targetPatch;
        const { osc1Wave: initialWave, filterCutoff: initialCutoff, ...initialRest } = INIT_PATCH;
        assert.deepEqual(rest, initialRest);
      }
      if (difficulty !== 'Avanzado') {
        assert.equal(ex.targetPatch.osc2Mix, 0);
        assert.equal(ex.targetPatch.lfoDepth, 0);
        assert.equal(ex.targetPatch.drive, 0);
        assert.equal(ex.targetPatch.delayMix, 0);
      } else {
        assert.ok(ex.sections.includes('fx'));
        const changedFx = { ...ex.targetPatch, drive: 0, delayMix: 0 };
        const result = evaluatePatch(changedFx, ex.targetPatch, ex.sections);
        assert.equal(result.items.filter((item) => item.section === 'fx').length, 2);
        assert.ok(result.totalScore < 100);
      }
    }
  }
});

test('fixed exercises still evaluate perfectly without new FX scoring', () => {
  for (const ex of REPLICA_EXERCISES) {
    const result = evaluatePatch(ex.targetPatch, ex.targetPatch, ex.sections);
    assert.equal(result.totalScore, 100);
    assert.ok(result.items.every((item) => item.section !== 'fx'));
  }
});
