import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCore } from './load-core.mjs';
const { detectMidiProfile, mapControlChange, parseMidiMessage } = loadCore('midiProfiles');
const akai = 'akai-mpk-mini-mk2';

test('detects Akai names and falls back to generic', () => {
  for (const name of ['Akai MPK Mini Mk2', 'MPKmini2', 'MPK MINI', 'AKAI USB']) assert.equal(detectMidiProfile(name), akai);
  for (const name of ['', 'USB Keyboard', 'Other controller']) assert.equal(detectMidiProfile(name), 'generic');
});
test('all eight knobs and DAW aliases cover their specified ranges', () => {
  const expected = [
    ['filterCutoff', 60, 14000], ['filterResonance', 0.5, 18], ['filterEnvAmount', 0, 8000],
    ['lfoRate', 0.1, 14], ['lfoDepth', 0, 1], ['attack', 0.005, 2], ['release', 0.02, 3], ['drive', 0, 1],
  ];
  expected.forEach(([param, min, max], i) => {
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
test('challenge sections block inactive mappings', () => {
  assert.equal(mapControlChange(akai, 6, 127, ['filter']), null);
  assert.equal(mapControlChange(akai, 8, 127, ['filter']), null);
  assert.equal(mapControlChange(akai, 4, 127, ['filter']), null);
  assert.equal(mapControlChange(akai, 1, 127, ['filter']).value, 14000);
  assert.equal(mapControlChange(akai, 77, 127, ['fx']).value, 1);
});
test('parses notes, zero velocity, CC on all channels, and 14-bit pitch bend', () => {
  for (let channel = 0; channel < 16; channel++) {
    assert.deepEqual(parseMidiMessage([0xb0 + channel, 74, 127]), { type: 'controlChange', channel, controller: 74, value: 127 });
    assert.equal(parseMidiMessage([0x90 + channel, 60, 100]).type, 'noteOn');
    assert.equal(parseMidiMessage([0x90 + channel, 60, 0]).type, 'noteOff');
    assert.equal(parseMidiMessage([0x80 + channel, 60, 100]).type, 'noteOff');
  }
  for (const [data, value] of [[[0xe0, 0, 0], -1], [[0xe0, 0, 64], 0], [[0xe0, 127, 127], 1]]) assert.equal(parseMidiMessage(data).value, value);
  for (const invalid of [[], [0x90, 60], [0xf8], [0xc0, 1, 0], [0xb0, 128, 0], [0x90, 60, -1], [0x90, 60, 0.5]]) assert.equal(parseMidiMessage(invalid), null);
});

test('input listener delivers CC and releases shared notes on disconnect and cleanup', () => {
  const { listenToMidiInputs } = loadCore('../audio/useWebMidi');
  const a = { name: 'MPK Mini Mk2', state: 'connected', onmidimessage: null };
  const b = { name: 'Other', state: 'connected', onmidimessage: null };
  let sync;
  const access = {
    inputs: new Map([['a', a], ['b', b]]),
    addEventListener: (_, listener) => { sync = listener; },
    removeEventListener: (_, listener) => { assert.equal(listener, sync); },
  };
  const notesOn = [], notesOff = [], messages = [];
  let devices;
  const cleanup = listenToMidiInputs(access, (names) => { devices = names; }, (note) => notesOn.push(note), (note) => notesOff.push(note), (msg, device) => messages.push([msg, device]));
  const send = (input, bytes) => input.onmidimessage({ data: new Uint8Array(bytes) });
  assert.deepEqual(devices, ['MPK Mini Mk2', 'Other']);
  send(a, [0x90, 60, 100]);
  send(b, [0x91, 60, 100]);
  send(a, [0xbf, 1, 127]);
  assert.equal(messages.at(-1)[0].type, 'controlChange');
  assert.equal(messages.at(-1)[1], 'MPK Mini Mk2');
  a.state = 'disconnected';
  sync();
  assert.equal(a.onmidimessage, null);
  assert.deepEqual(notesOff, []);
  send(b, [0x91, 60, 0]);
  assert.deepEqual(notesOff, [60]);
  send(b, [0x90, 67, 100]);
  cleanup();
  assert.deepEqual(notesOn, [60, 60, 67]);
  assert.deepEqual(notesOff, [60, 67]);
  assert.equal(b.onmidimessage, null);
});
