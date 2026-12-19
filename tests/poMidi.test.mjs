import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCore } from './load-core.mjs';
const {
  PO_GENERIC_DEFAULT, PO_LEARN_TARGETS, isPoGenericMap, learnPoBinding, mapGenericToPo, mapMk2ToPo, mk2KnobIndex, noteToPoKey,
} = loadCore('poMidi');

const on = (note, channel = 0, velocity = 100) => ({ type: 'noteOn', channel, note, velocity });
const off = (note, channel = 0) => ({ type: 'noteOff', channel, note, velocity: 0 });
const cc = (controller, value, channel = 0) => ({ type: 'controlChange', channel, controller, value });

test('notes map to PO keys 1–16 from C3 in blocks of 16', () => {
  assert.deepEqual([48, 49, 63, 64, 72, 47].map((note) => noteToPoKey(note)), [0, 1, 15, 0, 8, 15]);
});

test('MPK Mini MK2: keys, pads, CC pads, knobs and program change', () => {
  assert.deepEqual(mapMk2ToPo(on(50)), { kind: 'key', key: 2, on: true, note: 50 });
  assert.deepEqual(mapMk2ToPo(off(50)), { kind: 'key', key: 2, on: false, note: 50 });
  // Factory pads: notes 36–51 on channel 10 (bank A 36–43 = PO buttons, bank B 44–51 = patterns).
  assert.deepEqual(mapMk2ToPo(on(36, 9)), { kind: 'button', button: 'SOUND' });
  assert.deepEqual(mapMk2ToPo(on(41, 9)), { kind: 'button', button: 'PLAY' });
  assert.deepEqual(mapMk2ToPo(on(45, 9)), { kind: 'pattern', pattern: 1 });
  assert.equal(mapMk2ToPo(off(36, 9)), null);
  assert.deepEqual(mapMk2ToPo(cc(26, 127, 9)), { kind: 'button', button: 'WRITE' });
  assert.equal(mapMk2ToPo(cc(26, 0, 9)), null, 'pad release in CC mode');
  assert.deepEqual(mapMk2ToPo(cc(1, 64)), { kind: 'knob', target: 'A', value: 64 });
  assert.deepEqual(mapMk2ToPo(cc(74, 10)), { kind: 'knob', target: 'BPM', value: 10 });
  assert.deepEqual(mapMk2ToPo(cc(75, 10)), { kind: 'knob', target: 'VOLUME', value: 10 });
  assert.equal(mapMk2ToPo(cc(7, 10)), null, 'K7 and K8 are free');
  assert.deepEqual([mk2KnobIndex(20, 0), mk2KnobIndex(16, 0), mk2KnobIndex(27, 0), mk2KnobIndex(20, 9)], [0, 4, 7, null]);
  assert.deepEqual(mapMk2ToPo({ type: 'programChange', channel: 0, program: 3 }), { kind: 'pattern', pattern: 3 });
  const learned = Array.from({ length: 16 }, (_, i) => ({ note: 60 + i, channel: 1 }));
  assert.deepEqual(mapMk2ToPo(on(60, 1), learned), { kind: 'button', button: 'SOUND' }, 'uses the pads learned in the Lab');
});

test('generic MIDI: defaults, learning and validation', () => {
  assert.deepEqual(mapGenericToPo(on(60), PO_GENERIC_DEFAULT), { kind: 'key', key: 12, on: true, note: 60 });
  assert.deepEqual(mapGenericToPo(cc(1, 90), PO_GENERIC_DEFAULT), { kind: 'knob', target: 'A', value: 90 });
  assert.deepEqual(mapGenericToPo(cc(74, 5), PO_GENERIC_DEFAULT), { kind: 'knob', target: 'B', value: 5 });
  assert.equal(mapGenericToPo(cc(20, 5), PO_GENERIC_DEFAULT), null);
  assert.equal(PO_LEARN_TARGETS.length, 14);
  const play = PO_LEARN_TARGETS.find((target) => target.kind === 'button' && target.button === 'PLAY');
  let map = learnPoBinding(PO_GENERIC_DEFAULT, play, on(36, 9));
  assert.deepEqual(mapGenericToPo(on(36, 9), map), { kind: 'button', button: 'PLAY' });
  assert.equal(mapGenericToPo(off(36, 9), map), null, 'learned notes stop playing keys');
  map = learnPoBinding(map, play, cc(64, 127));
  assert.deepEqual(mapGenericToPo(on(36, 9), map).kind, 'key', 'relearning moves the binding');
  assert.deepEqual(mapGenericToPo(cc(64, 127), map), { kind: 'button', button: 'PLAY' });
  assert.equal(mapGenericToPo(cc(64, 0), map), null);
  const knobA = PO_LEARN_TARGETS.find((target) => target.kind === 'knob' && target.target === 'A');
  map = learnPoBinding(map, knobA, cc(21, 3));
  assert.equal(mapGenericToPo(cc(1, 3), map), null, 'CC 1 no longer drives A');
  assert.deepEqual(mapGenericToPo(cc(21, 3), map), { kind: 'knob', target: 'A', value: 3 });
  assert.equal(learnPoBinding(map, knobA, off(40)), null);
  assert.ok(isPoGenericMap(map));
  assert.ok(!isPoGenericMap({ x1: { kind: 'button', button: 'PLAY' } }));
  assert.ok(!isPoGenericMap({ c1: { kind: 'button', button: 'NOPE' } }));
});
