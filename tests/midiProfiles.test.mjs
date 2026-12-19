import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCore } from './load-core.mjs';
const { AKAI_BANKS, AKAI_PAD_ACTIONS, AKAI_SEQUENCE_NOTES, detectMidiProfile, getKnobPosition, mapControlChange, normalizeAkaiKnobController, parseMidiMessage } = loadCore('midiProfiles');
const akai = 'akai-mpk-mini-mk2';

test('detects Akai names and falls back to generic', () => {
  for (const name of ['Akai MPK Mini Mk2', 'MPKmini2', 'MPK MINI', 'AKAI USB']) assert.equal(detectMidiProfile(name), akai);
  for (const name of ['MPD218', 'MPD218 MIDI 1', 'Akai MPD 218']) assert.equal(detectMidiProfile(name), 'akai-mpd218');
  for (const name of ['', 'USB Keyboard', 'Other controller']) assert.equal(detectMidiProfile(name), 'generic');
});
test('all eight knobs and DAW aliases cover their specified ranges', () => {
  const expected = [
    ['filterCutoff', 60, 14000], ['filterResonance', 0.5, 18], ['filterEnvAmount', 0, 8000],
    null, ['attack', 0.005, 2], ['decay', 0.02, 2.5], ['sustain', 0, 1], ['release', 0.02, 3],
  ];
  assert.deepEqual(mapControlChange(akai, 4, 0), { param: 'filterType', value: 'lowpass' });
  assert.deepEqual(mapControlChange(akai, 73, 127), { param: 'filterType', value: 'bandpass' });
  expected.forEach((range, i) => {
    if (!range) return;
    const [param, min, max] = range;
    for (const cc of [i + 1, i + 70]) {
      assert.deepEqual(mapControlChange(akai, cc, 0), { param, value: min });
      assert.deepEqual(mapControlChange(akai, cc, 127), { param, value: max });
      for (let value = 0; value <= 127; value++) {
        const mapped = mapControlChange(akai, cc, value);
        assert.ok(mapped.value >= min && mapped.value <= max);
        assert.deepEqual(mapped, mapControlChange(akai, i + 1, value));
      }
    }
  });
  assert.ok(Math.abs(mapControlChange(akai, 1, 63.5).value - Math.sqrt(60 * 14000)) < 1e-8);
  assert.equal(mapControlChange(akai, 69, 64), null);
  assert.equal(mapControlChange('generic', 2, 64), null);
  assert.deepEqual(mapControlChange('generic', 1, 127), { param: 'lfoDepth', value: 1 });
});
test('factory knob messages map by program without consuming pad CCs on channel 10', () => {
  const factoryControllers = {
    '1': [1, 2, 3, 4, 5, 6, 7, 8],
    '2': [20, 21, 22, 23, 16, 17, 18, 19],
    '3': [20, 21, 22, 23, 24, 25, 26, 27],
    '4': [20, 21, 22, 23, 24, 25, 26, 27],
  };
  for (const [program, controllers] of Object.entries(factoryControllers)) {
    for (const [index, cc] of controllers.entries()) {
      const knob = parseMidiMessage(Uint8Array.of(0xb0, cc, 37));
      const mappedCC = normalizeAkaiKnobController(program, knob.controller, knob.channel);
      assert.equal(mappedCC, 70 + index);
      for (const { id } of AKAI_BANKS) {
        assert.deepEqual(mapControlChange(akai, mappedCC, knob.value, undefined, id),
          mapControlChange(akai, index + 1, knob.value, undefined, id));
      }
    }
    for (const cc of [20, 23, 27, 35]) {
      const pad = parseMidiMessage(Uint8Array.of(0xb9, cc, 127));
      assert.equal(normalizeAkaiKnobController(program, pad.controller, pad.channel), cc);
    }
    assert.equal(normalizeAkaiKnobController(program, 74, 0), 74);
  }
  assert.equal(normalizeAkaiKnobController('1', 20, 0), 20);
  assert.equal(normalizeAkaiKnobController('3', 16, 0), 16);
});

test('the three Akai knob pages cover every patch parameter through both CC ranges', () => {
  const { INIT_PATCH } = loadCore('patch');
  const params = new Set();
  for (const { id, knobs } of AKAI_BANKS) {
    assert.equal(knobs.length, 8);
    const pageParams = knobs.map((knob) => ('choices' in knob ? knob.choices[0].param : knob.param));
    assert.equal(new Set(pageParams).size, 8, `page ${id} repeats a parameter`);
    knobs.forEach((knob, i) => {
      const cc = i + 1;
      const low = mapControlChange(akai, cc, 0, undefined, id);
      const high = mapControlChange(akai, cc, 127, undefined, id);
      assert.equal(low.param, high.param);
      assert.notEqual(low.value, high.value);
      assert.equal(typeof low.value, typeof INIT_PATCH[low.param]);
      assert.deepEqual(mapControlChange(akai, cc + 69, 0, undefined, id), low);
      assert.deepEqual(mapControlChange(akai, cc + 69, 127, undefined, id), high);
      assert.equal(mapControlChange(akai, cc, 127, [], id), null);
      for (const ccValue of [0, 37, 64, 127]) {
        const change = mapControlChange(akai, cc, ccValue, undefined, id);
        const patch = { ...INIT_PATCH, [change.param]: change.value };
        const position = getKnobPosition(knob, patch);
        const simulatedCC = Math.round(position.value * 127 / position.max);
        assert.deepEqual(mapControlChange(akai, cc, simulatedCC, undefined, id), change);
      }
      params.add(low.param);
    });
  }
  assert.deepEqual(params, new Set(Object.keys(INIT_PATCH)));
  for (const cc of [5, 74]) {
    const attack = (value) => mapControlChange(akai, cc, value).value;
    assert.ok(attack(1) - attack(0) < 0.001);
    assert.ok(attack(64) > 0.09 && attack(64) < 0.11);
    assert.equal(attack(127), 2);
  }
  assert.deepEqual(mapControlChange(akai, 16, 127, undefined, 'b'), { param: 'lfoDepth', value: 1 });
  assert.equal(mapControlChange(akai, 2, 50, undefined, 'b').value, 0);
  assert.equal(mapControlChange(akai, 1, 127, undefined, 'b').param, 'osc1Wave');
});

test('both pad banks have unique sequence notes and CC actions', () => {
  assert.equal(AKAI_SEQUENCE_NOTES.length, 16);
  assert.equal(new Set(AKAI_SEQUENCE_NOTES.map(({ note }) => note)).size, 16);
  assert.equal(AKAI_PAD_ACTIONS.length, 16);
  assert.deepEqual(AKAI_PAD_ACTIONS.slice(0, 2).map(({ direction }) => direction), [-1, 1]);
  assert.equal(new Set(AKAI_PAD_ACTIONS.slice(2).map(({ change }) => JSON.stringify(change))).size, 14);
});

test('challenge sections block inactive mappings', () => {
  assert.equal(mapControlChange(akai, 6, 127, ['filter']), null);
  assert.equal(mapControlChange(akai, 8, 127, ['filter']), null);
  assert.equal(mapControlChange(akai, 5, 127, ['filter']), null);
  assert.equal(mapControlChange(akai, 4, 127, ['filter']).param, 'filterType');
  assert.equal(mapControlChange(akai, 1, 127, ['filter']).value, 14000);
  assert.equal(mapControlChange(akai, 77, 127, ['fx']), null);
  assert.equal(mapControlChange(akai, 74, 127, ['fx'], 'c').value, 1);
});
test('parses notes, zero velocity, CC on all channels, and 14-bit pitch bend', () => {
  for (let channel = 0; channel < 16; channel++) {
    assert.deepEqual(parseMidiMessage([0xc0 + channel, 2]), { type: 'programChange', channel, program: 2 });
    assert.deepEqual(parseMidiMessage([0xb0 + channel, 74, 127]), { type: 'controlChange', channel, controller: 74, value: 127 });
    assert.equal(parseMidiMessage([0x90 + channel, 60, 100]).type, 'noteOn');
    assert.equal(parseMidiMessage([0x90 + channel, 60, 0]).type, 'noteOff');
    assert.equal(parseMidiMessage([0x80 + channel, 60, 100]).type, 'noteOff');
  }
  for (const [data, value] of [[[0xe0, 0, 0], -1], [[0xe0, 0, 64], 0], [[0xe0, 127, 127], 1]]) assert.equal(parseMidiMessage(data).value, value);
  for (const invalid of [[], [0x90, 60], [0xf8], [0xc0, 1, 0], [0xb0, 128, 0], [0x90, 60, -1], [0x90, 60, 0.5]]) assert.equal(parseMidiMessage(invalid), null);
});

/** Fake MIDIInput with an event-listener port, like the browser's. */
function fakeInput(name) {
  const listeners = new Set();
  return {
    name, state: 'connected', listeners,
    addEventListener(type, listener) { if (type === 'midimessage') listeners.add(listener); },
    removeEventListener(type, listener) { if (type === 'midimessage') listeners.delete(listener); },
    emit(bytes) { listeners.forEach((listener) => listener({ data: new Uint8Array(bytes) })); },
  };
}

test('input listener delivers CC and releases shared notes on disconnect and cleanup', () => {
  const { listenToMidiInputs } = loadCore('../audio/useWebMidi');
  const a = fakeInput('MPK Mini Mk2');
  const b = fakeInput('Other');
  let sync;
  const access = {
    inputs: new Map([['a', a], ['b', b]]),
    addEventListener: (_, listener) => { sync = listener; },
    removeEventListener: (_, listener) => { assert.equal(listener, sync); },
  };
  const notesOn = [], notesOff = [], messages = [];
  let devices;
  const cleanup = listenToMidiInputs(access, (names) => { devices = names; }, (note) => notesOn.push(note), (note) => notesOff.push(note), (msg, device) => messages.push([msg, device]));
  const send = (input, bytes) => input.emit(bytes);
  assert.deepEqual(devices, ['MPK Mini Mk2', 'Other']);
  send(a, [0x90, 60, 100]);
  send(b, [0x91, 60, 100]);
  send(a, [0xbf, 1, 127]);
  assert.equal(messages.at(-1)[0].type, 'controlChange');
  assert.equal(messages.at(-1)[1], 'MPK Mini Mk2');
  a.state = 'disconnected';
  sync();
  assert.equal(a.listeners.size, 0);
  assert.deepEqual(notesOff, []);
  send(b, [0x91, 60, 0]);
  assert.deepEqual(notesOff, [60]);
  send(b, [0x90, 67, 100]);
  const other = () => {};
  b.addEventListener('midimessage', other);
  cleanup();
  assert.deepEqual(notesOn, [60, 60, 67]);
  assert.deepEqual(notesOff, [60, 67]);
  // Another listener on the same port (the MPD218 groovebox) survives the Lab's cleanup.
  assert.deepEqual([...b.listeners], [other]);
});

test('consumed pad notes reach the sequencer without starting or releasing synth voices', () => {
  const { listenToMidiInputs } = loadCore('../audio/useWebMidi');
  const input = fakeInput('MPK Mini Mk2');
  const access = { inputs: new Map([['input', input]]), addEventListener() {}, removeEventListener() {} };
  const notesOn = [], notesOff = [], steps = [];
  const cleanup = listenToMidiInputs(access, () => {}, (...args) => notesOn.push(args), (note) => notesOff.push(note), (message) => {
    if (message.type !== 'noteOn') return false;
    const step = AKAI_SEQUENCE_NOTES.findIndex(({ note, channel }) => note === message.note && channel === message.channel);
    if (step === -1) return false;
    steps.push(step);
    return true;
  });
  const send = (data) => input.emit(data);
  send([0x90, 36, 90]);
  send([0x99, 36, 127]);
  send([0x89, 36, 0]);
  send([0x99, 51, 127]);
  send([0x99, 51, 0]);
  send([0x80, 36, 0]);
  cleanup();
  assert.deepEqual(steps, [0, 15]);
  assert.deepEqual(notesOn, [[36, 90]]);
  assert.deepEqual(notesOff, [36]);
});
test('classifies physical Akai messages for the on-screen mirror', () => {
  const { classifyAkaiInput } = loadCore('midiProfiles');
  assert.deepEqual(classifyAkaiInput({ type: 'noteOn', channel: 0, note: 60, velocity: 90 }, '1'),
    { kind: 'key', note: 60, velocity: 90, on: true });
  assert.deepEqual(classifyAkaiInput({ type: 'noteOn', channel: 9, note: 45, velocity: 70 }, '1'),
    { kind: 'pad', index: 9, velocity: 70, on: true, mode: 'notes' });
  assert.deepEqual(classifyAkaiInput({ type: 'noteOff', channel: 9, note: 36, velocity: 0 }, '1'),
    { kind: 'pad', index: 0, velocity: 0, on: false, mode: 'notes' });
  assert.deepEqual(classifyAkaiInput({ type: 'controlChange', channel: 0, controller: 3, value: 38 }, '1'),
    { kind: 'knob', index: 2, value: 38, controller: 3 });
  assert.deepEqual(classifyAkaiInput({ type: 'controlChange', channel: 0, controller: 16, value: 10 }, '2'),
    { kind: 'knob', index: 4, value: 10, controller: 16 });
  assert.deepEqual(classifyAkaiInput({ type: 'controlChange', channel: 0, controller: 16, value: 10 }, '1'),
    { kind: 'mod', value: 10 });
  assert.deepEqual(classifyAkaiInput({ type: 'controlChange', channel: 9, controller: 21, value: 127 }, '3'),
    { kind: 'pad', index: 1, velocity: 127, on: true, mode: 'cc' });
  assert.deepEqual(classifyAkaiInput({ type: 'pitchBend', channel: 0, value: -1 }, '1'), { kind: 'bend', value: -1 });
  assert.equal(classifyAkaiInput({ type: 'controlChange', channel: 0, controller: 64, value: 127 }, '1'), null);
  const learned = [{ note: 60, channel: 0 }];
  assert.equal(classifyAkaiInput({ type: 'noteOn', channel: 0, note: 60, velocity: 1 }, '1', learned).kind, 'pad');
});
