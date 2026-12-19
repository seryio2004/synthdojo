import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCore } from './load-core.mjs';
const {
  MPD_DEFAULT_MAP, MPD_KNOB_BANKS, SYNTH_TRACK, learnMpdPad, migrateMpdMap, mpdPadNote, clearPattern, clearTrack, createMpdState, detectMpd218, duplicatePattern,
  isValidMpdMap, mpdKnobFromCc, mpdKnobNorm, nextChainPattern, mpdLeds, mpdPadFromNote, padSlot, parseMpdState, pressMpdPad, randomizeTrack, setMpdKnob,
  synthPadNote,
} = loadCore('mpd218');
const idle = { playing: false, recordStep: null };

test('MPD218 detection and default pad/knob map', () => {
  for (const name of ['MPD218', 'MPD218 MIDI 1', 'Akai MPD 218']) assert.ok(detectMpd218(name));
  assert.ok(!detectMpd218('MPK Mini Mk II'));
  assert.deepEqual(mpdPadFromNote(MPD_DEFAULT_MAP, 36), { bank: 'A', pad: 0 });
  assert.deepEqual(mpdPadFromNote(MPD_DEFAULT_MAP, 67), { bank: 'B', pad: 15 });
  assert.deepEqual(mpdPadFromNote(MPD_DEFAULT_MAP, 68), { bank: 'C', pad: 0 });
  assert.equal(mpdPadFromNote(MPD_DEFAULT_MAP, 20), null);
  assert.deepEqual(mpdKnobFromCc(MPD_DEFAULT_MAP, 9), { bank: 'A', knob: 1 });
  assert.deepEqual(mpdKnobFromCc(MPD_DEFAULT_MAP, 27), { bank: 'C', knob: 5 });
  assert.equal(mpdKnobFromCc(MPD_DEFAULT_MAP, 1), null);
  assert.ok(isValidMpdMap(MPD_DEFAULT_MAP));
  assert.ok(!isValidMpdMap({ padBase: [36, 52], knobs: [] }));
  assert.equal(mpdPadNote(MPD_DEFAULT_MAP, 'B', 3), 55);
});

test('pads 1 and 2 never collapse: overlapping saved maps fall back to the factory map', () => {
  const knobs = MPD_DEFAULT_MAP.knobs;
  // A bad earlier learn (PAD 1 then PAD 2 of bank A) stored overlapping banks.
  assert.equal(migrateMpdMap({ padBase: [36, 37, 38], knobs }), null);
  const upgraded = migrateMpdMap({ padBase: [36, 52, 68], knobs });
  assert.deepEqual(upgraded, MPD_DEFAULT_MAP);
  assert.deepEqual(migrateMpdMap(MPD_DEFAULT_MAP), MPD_DEFAULT_MAP);
  assert.notDeepEqual(mpdPadFromNote(upgraded, 36), mpdPadFromNote(upgraded, 37));
});

test('learning pads one by one supports any layout and rejects repeated notes', () => {
  // MPC-style layout: notes are not in order.
  const mpc = [37, 36, 42, 82, 40, 38, 46, 44, 48, 47, 45, 43, 49, 55, 51, 53];
  let map = MPD_DEFAULT_MAP;
  for (let step = 0; step < 16; step += 1) {
    const result = learnMpdPad(map, step, mpc[step]);
    assert.ok(result.ok && !result.done);
    map = result.map;
  }
  const repeated = learnMpdPad({ ...map }, 3, 37);
  assert.deepEqual(repeated, { ok: false, reason: 'duplicate', pad: 0, bank: 'A' });
  assert.deepEqual(learnMpdPad(map, 16, 38).ok, false, 'bank B shifted by 1 would reuse bank A notes');
  let result = learnMpdPad(map, 16, 7); // bank B = bank A − 30
  assert.ok(result.ok && !result.done);
  map = result.map;
  assert.deepEqual(learnMpdPad(map, 17, 87), { ok: false, reason: 'range' }, 'C would pass note 127 (82 + 50)');
  result = learnMpdPad(map, 17, 57); // bank C = bank A + 20
  assert.ok(result.ok && result.done);
  map = result.map;
  assert.ok(isValidMpdMap(map));
  assert.deepEqual(mpdPadFromNote(map, 37), { bank: 'A', pad: 0 });
  assert.deepEqual(mpdPadFromNote(map, 36), { bank: 'A', pad: 1 });
  assert.deepEqual(mpdPadFromNote(map, 82), { bank: 'A', pad: 3 });
  assert.deepEqual(mpdPadFromNote(map, 6), { bank: 'B', pad: 1 });
  assert.deepEqual(mpdPadFromNote(map, 57), { bank: 'C', pad: 0 });
});

// Hardware pad (0 = PAD 1, bottom left) for a reading-order slot (0 = top left).
const pad = (slot) => padSlot(slot);

test('pads read like text: PAD 13 is slot 0 and PAD 4 is slot 15', () => {
  assert.deepEqual([padSlot(12), padSlot(15), padSlot(0), padSlot(3)], [0, 3, 12, 15]);
  for (let p = 0; p < 16; p += 1) assert.equal(padSlot(padSlot(p)), p);
});

test('Bank A pads write the steps of the selected page from the top left', () => {
  let state = createMpdState();
  assert.equal(state.patterns[0][0][1].on, false);
  const result = pressMpdPad(state, 'A', pad(1), 90, idle);
  state = result.state;
  assert.equal(state.patterns[0][0][1].on, true, 'the second pad of the top row is step 2');
  assert.equal(state.patterns[0][0][1].velocity, 90);
  assert.deepEqual(result.effects, [{ type: 'play', track: 0, note: 48, velocity: 90 }]);
  assert.equal(pressMpdPad(state, 'A', pad(1), 90, { playing: true, recordStep: 3 }).effects.length, 0);
  const leds = mpdLeds(state, 'A', null, false);
  assert.deepEqual([0, 1, 2, 3, 4].map((slot) => leds[pad(slot)]), [true, true, false, false, true]);
  assert.equal(mpdLeds(state, 'A', 1, true)[pad(1)], false, 'the playhead blinks over lit steps');
  state = pressMpdPad(state, 'A', pad(1), 90, idle).state;
  assert.equal(state.patterns[0][0][1].on, false);
});

test('64 steps: Bank C pages, length and page copy', () => {
  let state = createMpdState();
  assert.equal(state.patterns[0][0].length, 64);
  state = pressMpdPad(state, 'C', pad(2), 100, idle).state;
  assert.deepEqual([state.page, state.global.length], [2, 48]);
  state = pressMpdPad(state, 'A', pad(0), 100, idle).state;
  assert.equal(state.patterns[0][0][32].on, true);
  assert.equal(mpdLeds(state, 'A', null, false)[pad(0)], true);
  assert.equal(mpdLeds(state, 'C', null, false)[pad(2)], true);
  state = pressMpdPad(state, 'C', pad(15), 100, idle).state;
  assert.deepEqual([state.page, state.global.length], [3, 64]);
  assert.equal(state.patterns[0][0][48].on, true, 'page 3 copied onto page 4');
  state = pressMpdPad(state, 'C', pad(0), 100, idle).state;
  assert.deepEqual([state.page, state.global.length], [0, 64], 'going back keeps the length');
  state = setMpdKnob(state, 'B', 2, 1);
  assert.equal(state.global.length, 64);
  state = setMpdKnob(state, 'B', 2, 0);
  assert.equal(state.global.length, 1);
});

test('Bank B selects sounds and synth notes; synth steps keep their own note', () => {
  let state = createMpdState();
  state = pressMpdPad(state, 'B', pad(1), 100, idle).state;
  assert.equal(state.track, 1);
  const synth = pressMpdPad(state, 'B', pad(12), 100, idle);
  state = synth.state;
  assert.equal(state.track, SYNTH_TRACK);
  assert.equal(state.synthNote, synthPadNote(12));
  assert.equal(state.synthNote, 55);
  assert.deepEqual(synth.effects, [{ type: 'play', track: SYNTH_TRACK, note: 55, velocity: 100 }]);
  state = pressMpdPad(state, 'A', pad(1), 100, idle).state;
  assert.equal(state.patterns[0][SYNTH_TRACK][1].note, 55);
  state = pressMpdPad(state, 'B', pad(8), 100, idle).state;
  state = pressMpdPad(state, 'A', pad(1), 100, idle).state;
  assert.deepEqual([state.patterns[0][SYNTH_TRACK][1].on, state.patterns[0][SYNTH_TRACK][1].note], [true, 48]);
  const leds = mpdLeds(state, 'B', null, false);
  assert.deepEqual(Array.from({ length: 16 }, (_, slot) => Number(leds[pad(slot)])), [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]);
});

test('live recording writes the quantized step while playing', () => {
  let state = { ...createMpdState(), recording: true };
  state = pressMpdPad(state, 'B', pad(5), 77, { playing: true, recordStep: 40 }).state;
  assert.deepEqual(state.patterns[0][5][40], { on: true, note: 48, velocity: 77 });
  state = pressMpdPad({ ...state, fullLevel: true }, 'B', pad(5), 10, { playing: true, recordStep: 9 }).state;
  assert.equal(state.patterns[0][5][9].velocity, 127);
});

test('Bank C patterns, transport and screen functions', () => {
  let state = createMpdState();
  assert.deepEqual(pressMpdPad(state, 'C', pad(12), 100, idle).effects, [{ type: 'transport' }]);
  state = pressMpdPad(state, 'C', pad(13), 100, idle).state;
  assert.equal(state.recording, true);
  state = pressMpdPad(state, 'C', pad(14), 100, idle).state;
  assert.equal(state.mutes[0], true);
  state = pressMpdPad(state, 'C', pad(9), 100, idle).state;
  assert.equal(state.pattern, 5);
  state = pressMpdPad(state, 'C', pad(4), 100, idle).state;
  assert.equal(state.pattern, 0);
  state = duplicatePattern(state);
  assert.equal(state.pattern, 1);
  assert.deepEqual(state.patterns[1], state.patterns[0]);
  state = clearTrack(state);
  assert.ok(state.patterns[1][0].every((step) => !step.on));
  assert.ok(state.patterns[0][0][0].on, 'clearing a copy leaves the original');
  state = randomizeTrack(state, () => 0.1);
  assert.ok(state.patterns[1][0].slice(0, 16).every((step) => step.on));
  assert.ok(state.patterns[1][0].slice(16).every((step) => !step.on), 'random only fills the current page');
  state = clearPattern(state);
  assert.ok(state.patterns[1].every((steps) => steps.every((step) => !step.on)));
  const leds = mpdLeds({ ...state, pattern: 0 }, 'C', null, true);
  assert.deepEqual(Array.from({ length: 16 }, (_, slot) => Number(leds[pad(slot)])), [1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0]);
});

test('knob banks cover 18 parameters with stepped controls', () => {
  assert.equal(MPD_KNOB_BANKS.flatMap((bank) => bank.knobs).length, 18);
  let state = createMpdState();
  state = setMpdKnob(state, 'A', 1, 1);
  assert.equal(state.tracks[0].tune, 12);
  state = setMpdKnob(state, 'A', 0, 1);
  assert.equal(state.track, 8, 'knob 1 of Ctrl Bank A picks the sound like SOUND on a Pocket Operator');
  state = setMpdKnob(state, 'A', 0, 0);
  state = setMpdKnob(state, 'B', 0, 0.5);
  assert.equal(state.global.tempo, 130);
  state = setMpdKnob(state, 'B', 1, 1);
  assert.equal(state.global.swing, 62);
  state = setMpdKnob(state, 'C', 0, 0.5);
  assert.equal(state.synth.wave, 'square');
  state = setMpdKnob(state, 'C', 5, 0);
  assert.equal(state.synth.octave, -2);
  for (const bank of MPD_KNOB_BANKS) {
    for (const knob of bank.knobs) {
      for (const norm of [0, 0.37, 1]) {
        const next = knob.set(state, norm);
        assert.ok(Math.abs(knob.get(next) - norm) <= (knob.steps ? 0.5 / (knob.steps - 1) + 1e-9 : 1e-9), `${bank.id} ${knob.en}`);
        assert.equal(typeof knob.format(next, 'es'), 'string');
      }
    }
  }
});

test('saved state round-trips and rejects broken data', () => {
  const state = pressMpdPad(createMpdState(), 'A', 2, 99, idle).state;
  assert.deepEqual(parseMpdState(JSON.stringify(state)), state);
  const old = { ...state, patterns: state.patterns.map((pattern) => pattern.map((steps) => steps.slice(0, 16))) };
  delete old.page;
  const migrated = parseMpdState(JSON.stringify(old));
  assert.equal(migrated.patterns[0][0].length, 64, 'old 16-step patterns grow to 64 steps');
  assert.deepEqual(migrated.patterns[0][0].slice(0, 16), state.patterns[0][0].slice(0, 16));
  assert.equal(migrated.page, 0);
  assert.equal(parseMpdState('{"patterns": []}'), null);
  assert.equal(parseMpdState('nope'), null);
  assert.equal(parseMpdState(null), null);
});

test('Pocket Operator flow: P-Locks on a held step and pattern chains', () => {
  let state = createMpdState();
  // Hold step 3 and turn Tune (Ctrl Bank A knob 2): only that step changes.
  state = setMpdKnob(state, 'A', 1, 1, 2);
  assert.equal(state.patterns[0][0][2].locks.tune, 12);
  assert.equal(state.patterns[0][0][2].on, true, 'a lock on an empty step adds the trig');
  assert.equal(state.tracks[0].tune, 0);
  assert.equal(mpdKnobNorm(state, 'A', 1, 2), 1);
  assert.equal(mpdKnobNorm(state, 'A', 1, null), 0.5);
  // The Sound knob is not lockable: it always selects the sound.
  state = setMpdKnob(state, 'A', 0, 1, 2);
  assert.equal(state.track, 8);

  // Bank C: hold pattern 1 (slot 4) and hit pattern 3 (slot 6) → chain 1 → 3.
  const p1 = pad(4);
  state = pressMpdPad(state, 'C', p1, 100, idle).state;
  assert.deepEqual(state.chain, []);
  state = pressMpdPad(state, 'C', pad(6), 100, { ...idle, held: [p1] }).state;
  assert.deepEqual(state.chain, [0, 2]);
  state = pressMpdPad(state, 'C', pad(5), 100, { ...idle, held: [p1] }).state;
  assert.deepEqual(state.chain, [0, 2, 1]);
  assert.equal(nextChainPattern(state), 2);
  assert.equal(nextChainPattern({ ...state, pattern: 1 }), 0);
  state = pressMpdPad(state, 'C', pad(7), 100, idle).state;
  assert.deepEqual([state.pattern, state.chain], [3, []], 'a single pattern pad clears the chain');
});

test('a corrupt saved MPD218 state falls back to defaults field by field', () => {
  const { createMpdState, parseMpdState } = loadCore('mpd218');
  const saved = createMpdState();
  saved.global = { ...saved.global, tempo: null, swing: 'x', length: 999 };
  saved.synth = { ...saved.synth, wave: 'laser', attack: NaN };
  saved.tracks[0] = { ...saved.tracks[0], decay: 'long' };
  const parsed = parseMpdState(JSON.stringify(saved));
  const base = createMpdState();
  assert.equal(parsed.global.tempo, base.global.tempo);
  assert.equal(parsed.global.swing, base.global.swing);
  assert.equal(parsed.global.length, 64);
  assert.equal(parsed.synth.wave, base.synth.wave);
  assert.equal(parsed.synth.attack, base.synth.attack);
  assert.equal(parsed.tracks[0].decay, base.tracks[0].decay);
});
