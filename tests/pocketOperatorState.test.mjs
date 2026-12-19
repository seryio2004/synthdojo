import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCore } from './load-core.mjs';

const po = loadCore('pocketOperatorState');
const pat = (s) => po.poPattern(s);

test('los 9 modelos definen 16 sonidos, 16 patrones y un patrón de demo', () => {
  assert.equal(po.PO_MODEL_IDS.length, 9);
  for (const id of po.PO_MODEL_IDS) {
    const s = po.createPoState(id);
    assert.equal(po.PO_MODELS[id].sounds.length, 16, id);
    assert.equal(s.patterns.length, 16);
    assert.ok(pat(s).tracks.some((t) => t.steps.some((st) => st.notes.length)), `${id} demo`);
  }
});

test('SOUND + tecla elige sonido; en cajas de ritmos las teclas disparan los 16 sonidos', () => {
  let s = po.createPoState('po-12');
  s = po.pressModeButton(s, 'SOUND');
  s = po.pressKey(s, 4).state;
  assert.equal(s.sound, 4);
  assert.equal(s.mode, null);
  const r = po.pressKey(s, 9);
  assert.deepEqual(r.play, [{ track: 9, key: 0 }]);
});

test('WRITE enciende pasos del sonido actual y guarda la última nota en melódicos', () => {
  let s = po.createPoState('po-16');
  s = po.pressKey(s, 5).state; // toca la nota 6
  s = po.toggleWrite(s);
  s = po.pressKey(s, 4).state;
  assert.deepEqual(pat(s).tracks[0].steps[4].notes, [5]);
  s = po.pressKey(s, 4).state;
  assert.deepEqual(pat(s).tracks[0].steps[4].notes, []);
});

test('micro drum: cada paso acumula golpes distintos', () => {
  let s = po.createPoState('po-14');
  s = po.pressModeButton(s, 'SOUND');
  s = po.pressKey(s, 15).state;
  s = po.pressKey(s, 2).state; // toca el golpe 3
  s = po.toggleWrite(s);
  s = po.pressKey(s, 1).state;
  assert.ok(pat(s).tracks[15].steps[1].notes.includes(2));
});

test('P-Locks con knobs: paso mantenido o WRITE durante PLAY', () => {
  let s = po.toggleWrite(po.createPoState('po-12'));
  s = po.holdStep(s, 4);
  s = po.turnKnob(s, 'a', 80);
  assert.equal(pat(s).tracks[0].steps[4].a, 80);
  assert.equal(pat(s).tracks[0].a, 50);
  s = { ...po.holdStep(s, 4), playing: true };
  s = po.turnKnob(s, 'b', 10, 7);
  assert.equal(pat(s).tracks[0].steps[7].b, 10);
});

test('PATTERN encadena, WRITE + PATTERN copia', () => {
  let s = po.createPoState('po-12');
  s = po.toggleWrite(s);
  s = po.pressModeButton(s, 'PATTERN');
  s = po.pressKey(s, 1).state;
  assert.deepEqual(pat({ ...s, current: 1 }).tracks[0].steps[0].notes, [0]);
  s = po.toggleWrite(s);
  s = po.pressModeButton(s, 'PATTERN');
  s = po.pressKey(s, 0).state;
  s = po.pressKey(s, 1).state;
  assert.deepEqual(s.chain, [0, 1]);
  s = po.advanceChain({ ...s, playing: true });
  assert.equal(s.current, 1);
});

test('BPM: presets, volumen con teclas y tempo/swing con knobs', () => {
  let s = po.createPoState('po-12');
  s = po.cycleBpm(s);
  assert.equal(s.bpm, 140);
  s = po.cycleBpm(s);
  assert.equal(s.bpm, 80);
  s = po.pressModeButton(s, 'BPM');
  s = po.pressKey(s, 7).state;
  assert.equal(s.volume, 8);
  s = po.turnKnob(s, 'b', 40);
  assert.equal(s.swing, 40);
});

test('FX: punch-in, se graba con WRITE + PLAY y 16 lo quita', () => {
  let s = { ...po.toggleWrite(po.createPoState('po-33')), playing: true };
  s = po.pressModeButton(s, 'FX');
  s = po.pressKey(s, 14, 5).state;
  assert.equal(s.activeFx, 14);
  assert.equal(pat(s).fx[5], 14);
  s = po.pressKey(s, 15).state;
  assert.equal(s.activeFx, null);
});

test('botones especiales por modelo', () => {
  let s = po.pressModeButton(po.createPoState('po-20'), 'SPECIAL');
  s = po.pressKey(s, 0).state;
  s = po.pressKey(s, 5).state;
  assert.deepEqual(s.chords, [0, 5]);
  assert.equal(po.chordShift(s, 1), 5);

  s = po.pressModeButton(po.createPoState('po-24'), 'SPECIAL');
  s = po.pressKey(s, 3).state;
  assert.equal(s.solo, 3);

  s = po.pressModeButton(po.createPoState('po-28'), 'SPECIAL');
  assert.equal(s.glide, true);

  s = po.pressModeButton(po.createPoState('po-16'), 'SPECIAL');
  s = po.pressKey(s, 2).state;
  s = po.pressKey(s, 13).state;
  assert.equal(s.keyRoot, 2);
  assert.equal(s.scale, 1);
  assert.equal(po.poMelodicNote(s, 0), 62);

  s = po.toggleWrite(po.createPoState('po-32'));
  s = po.pressModeButton(s, 'SPECIAL');
  s = po.pressKey(s, 6).state;
  assert.equal(pat(s).tracks[0].steps[6].accent, true);

  s = po.pressModeButton(po.createPoState('po-33'), 'SPECIAL');
  s = po.pressKey(s, 9).state;
  assert.equal(s.recordTarget, 9);
});

test('grabación en vivo: tocar con LIVE REC escribe en el paso que suena', () => {
  let s = { ...po.toggleLiveRec(po.createPoState('po-12')), playing: true };
  s = po.pressKey(s, 6, 11).state;
  assert.deepEqual(pat(s).tracks[6].steps[11].notes, [0]);
});

test('acciones directas del port MPD218: FX mantenido, sonido, patrón, BPM, volumen y P-Lock', () => {
  let s = { ...po.toggleWrite(po.createPoState('po-12')), playing: true };
  s = po.setPunchFx(s, 8, 3);
  assert.equal(s.activeFx, 8);
  assert.equal(po.poPattern(s).fx[3], 8);
  s = po.setPunchFx(s, null);
  assert.equal(s.activeFx, null);
  s = po.selectSoundDirect(s, 6);
  assert.equal(s.sound, 6);
  s = po.selectPatternDirect(s, 4);
  assert.deepEqual([s.current, s.chain], [4, [4]]);
  assert.equal(po.setBpmDirect(s, 300).bpm, 200);
  assert.equal(po.setVolumeDirect(s, 0).volume, 1);
  s = po.turnKnobOnStep(s, 'a', 90, 5);
  assert.equal(po.poPattern(s).tracks[6].steps[5].a, 90);
  // En PO-14/16 el banco C elige estilos y soltar el pad no lo quita.
  let sub = po.setPunchFx(po.createPoState('po-14'), 3);
  assert.equal(sub.style, 3);
  sub = po.setPunchFx(sub, null);
  assert.equal(sub.style, 3);
});
