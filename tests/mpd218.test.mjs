import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCore } from './load-core.mjs';
const {
  MPD_DEFAULT_MAP, MPD_KNOB_BANKS, SYNTH_TRACK, createMpdState, detectMpd218, isValidMpdMap, mpdKnobFromCc, mpdLeds,
  mpdPadFromNote, parseMpdState, pressMpdPad, setMpdKnob, synthPadNote,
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
});

test('Bank A pads write steps of the selected sound and light the LEDs', () => {
  let state = createMpdState();
  assert.equal(state.patterns[0][0][1].on, false);
  const result = pressMpdPad(state, 'A', 1, 90, idle);
  state = result.state;
  assert.equal(state.patterns[0][0][1].on, true);
  assert.equal(state.patterns[0][0][1].velocity, 90);
  assert.deepEqual(result.effects, [{ type: 'play', track: 0, note: 48, velocity: 90 }]);
  assert.equal(pressMpdPad(state, 'A', 1, 90, { playing: true, recordStep: 3 }).effects.length, 0);
  const leds = mpdLeds(state, 'A', null, false);
  assert.deepEqual(leds.slice(0, 5), [true, true, false, false, true]);
  assert.equal(mpdLeds(state, 'A', 1, true)[1], false, 'the playhead blinks over lit steps');
  state = pressMpdPad(state, 'A', 1, 90, idle).state;
  assert.equal(state.patterns[0][0][1].on, false);
});

test('Bank B selects sounds and synth notes; synth steps keep their own note', () => {
  let state = createMpdState();
  state = pressMpdPad(state, 'B', 1, 100, idle).state;
  assert.equal(state.track, 1);
  const synth = pressMpdPad(state, 'B', 12, 100, idle);
  state = synth.state;
  assert.equal(state.track, SYNTH_TRACK);
  assert.equal(state.synthNote, synthPadNote(12));
  assert.equal(state.synthNote, 55);
  assert.deepEqual(synth.effects, [{ type: 'play', track: SYNTH_TRACK, note: 55, velocity: 100 }]);
  state = pressMpdPad(state, 'A', 1, 100, idle).state;
  assert.equal(state.patterns[0][SYNTH_TRACK][1].note, 55);
  state = pressMpdPad(state, 'B', 8, 100, idle).state;
  state = pressMpdPad(state, 'A', 1, 100, idle).state;
  assert.deepEqual([state.patterns[0][SYNTH_TRACK][1].on, state.patterns[0][SYNTH_TRACK][1].note], [true, 48]);
  assert.deepEqual(mpdLeds(state, 'B', null, false).map(Number), [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]);
});

test('live recording writes the quantized step while playing', () => {
  let state = { ...createMpdState(), recording: true };
  state = pressMpdPad(state, 'B', 5, 77, { playing: true, recordStep: 7 }).state;
  assert.deepEqual(state.patterns[0][5][7], { on: true, note: 48, velocity: 77 });
  state = pressMpdPad({ ...state, fullLevel: true }, 'B', 5, 10, { playing: true, recordStep: 9 }).state;
  assert.equal(state.patterns[0][5][9].velocity, 127);
});

test('Bank C patterns and functions', () => {
  let state = createMpdState();
  const random = () => 0.1;
  assert.deepEqual(pressMpdPad(state, 'C', 8, 100, idle).effects, [{ type: 'transport' }]);
  assert.deepEqual(pressMpdPad(state, 'C', 15, 100, idle).effects, [{ type: 'tap' }]);
  state = pressMpdPad(state, 'C', 9, 100, idle).state;
  assert.equal(state.recording, true);
  state = pressMpdPad(state, 'C', 10, 100, idle).state;
  assert.equal(state.mutes[0], true);
  state = pressMpdPad(state, 'C', 14, 100, idle).state;
  assert.equal(state.pattern, 1);
  assert.deepEqual(state.patterns[1], state.patterns[0]);
  state = pressMpdPad(state, 'C', 12, 100, idle).state;
  assert.ok(state.patterns[1][0].every((step) => !step.on));
  assert.ok(state.patterns[0][0][0].on, 'clearing a copy leaves the original');
  state = pressMpdPad(state, 'C', 11, 100, { ...idle, random }).state;
  assert.ok(state.patterns[1][0].every((step) => step.on));
  state = pressMpdPad(state, 'C', 13, 100, idle).state;
  assert.ok(state.patterns[1].every((steps) => steps.every((step) => !step.on)));
  state = pressMpdPad(state, 'C', 0, 100, idle).state;
  assert.equal(state.pattern, 0);
  assert.deepEqual(mpdLeds(state, 'C', null, true).map(Number), [1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0]);
});

test('knob banks cover 18 parameters with stepped controls', () => {
  assert.equal(MPD_KNOB_BANKS.flatMap((bank) => bank.knobs).length, 18);
  let state = createMpdState();
  state = setMpdKnob(state, 'A', 0, 1);
  assert.equal(state.tracks[0].tune, 12);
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
  assert.equal(parseMpdState('{"patterns": []}'), null);
  assert.equal(parseMpdState('nope'), null);
  assert.equal(parseMpdState(null), null);
});
