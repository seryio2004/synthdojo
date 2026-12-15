import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCore } from './load-core.mjs';
const { createEarTrainingRound } = loadCore('earTraining');

test('ten questions cover every category with an answer matching the audible patch', () => {
  for (const value of [0, 0.3, 0.6, 0.999]) {
    const round = createEarTrainingRound(() => value);
    assert.equal(round.length, 10);
    assert.equal(new Set(round.map((q) => q.category)).size, 4);
    for (const q of round) {
      assert.equal(q.options.filter((o) => o.id === q.answer).length, 1);
      if (q.category === 'wave') assert.equal(q.patch.osc1Wave, q.answer);
      if (q.category === 'filter') assert.equal(q.patch.filterType, q.answer);
      if (q.category === 'resonance') assert.equal(q.patch.filterResonance, { low: 0.7, medium: 5, high: 12 }[q.answer]);
      if (q.category === 'lfo') {
        assert.equal(q.patch.lfoRate, { low: 0.8, medium: 3, high: 9 }[q.answer]);
        assert.ok(q.patch.lfoDepth > 0);
        assert.ok(q.phrase[0].durationSec * q.patch.lfoRate >= 2);
      }
      assert.equal(q.patch.osc2Mix, 0);
      assert.equal(q.patch.drive, 0);
    }
  }
});
