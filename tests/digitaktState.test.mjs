import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCore } from './load-core.mjs';

const dt = loadCore('digitaktState');
const pat = (s) => dt.currentPattern(s);
const func = (s) => dt.setFuncHeld(s, true);

test('presets crean 16 pistas de 128 pasos con parámetros completos', () => {
  for (const id of ['techno', 'breaks', 'blank']) {
    const s = dt.createDigitaktPreset(id);
    const p = pat(s);
    assert.equal(p.tracks.length, 16);
    for (const t of p.tracks) {
      assert.equal(t.steps.length, 128);
      for (const def of Object.values(dt.DT_PARAMS)) assert.equal(typeof t.params[def.id], 'number', def.id);
    }
  }
});

test('cada página expone 8 encoders y las subpáginas rotan al repetir el botón', () => {
  let s = dt.createDigitaktPreset('techno');
  s = dt.pressPageButton(s, 'MOD');
  assert.equal(dt.getScreen(s).title, 'LFO 1');
  s = dt.pressPageButton(s, 'MOD');
  assert.equal(dt.getScreen(s).title, 'LFO 2');
  s = dt.pressPageButton(s, 'MOD');
  s = dt.pressPageButton(s, 'MOD');
  assert.equal(dt.getScreen(s).title, 'LFO 1');
  for (const page of dt.DT_PAGES) {
    s = dt.pressPageButton({ ...s, page: 'SRC', menu: null }, page);
    assert.equal(dt.getScreen(s).slots.length, 8);
  }
});

test('Grid Recording enciende/apaga trigs en la página visible', () => {
  let s = dt.createDigitaktPreset('blank');
  s = dt.pressRec(s, 0);
  assert.equal(s.recMode, 'GRID');
  s = dt.pressTrigKey(s, 4).state;
  assert.equal(pat(s).tracks[0].steps[4].trig, true);
  s = dt.pressTrigKey(s, 4).state;
  assert.equal(pat(s).tracks[0].steps[4].trig, false);
  // Página 2 con patrón de 32 pasos
  s = { ...s, menu: 'SCALE' };
  s = dt.turnEncoder(s, 1, 16);
  assert.equal(pat(s).length, 32);
  s = dt.pressNo(s);
  s = dt.pressPageKey(s);
  assert.equal(s.viewPage, 1);
  s = dt.pressTrigKey(s, 0).state;
  assert.equal(pat(s).tracks[0].steps[16].trig, true);
});

test('P-Locks: paso mantenido + encoder bloquea solo ese paso', () => {
  let s = dt.createDigitaktPreset('techno');
  s = dt.pressRec(s, 0);
  s = dt.holdTrigKey(s, 12);
  assert.equal(s.heldStep, 12);
  s = dt.pressPageButton(s, 'SRC');
  s = dt.turnEncoder(s, 0, 5); // A = TUNE
  const track = pat(s).tracks[0];
  assert.equal(track.steps[12].locks['src.tune'], 5);
  assert.equal(track.params['src.tune'], 0);
  assert.equal(dt.getScreen(s).slots[0].locked, true);
  assert.equal(dt.effectiveParam(track, 12, 'src.tune'), 5);
  // FUNC + doble clic (reset) quita el lock
  s = dt.resetEncoder(s, 0);
  assert.equal(pat(s).tracks[0].steps[12].locks, null);
});

test('Control All: TRK + encoder cambia las 16 pistas', () => {
  let s = dt.createDigitaktPreset('techno');
  s = dt.pressPageButton(s, 'FX');
  s = dt.pressTrk(s);
  s = dt.turnEncoder(s, 6, 20); // G = REV send
  for (const t of pat(s).tracks) assert.ok(t.params['fx.rev'] >= 20);
  assert.equal(s.stats.controlAll, 1);
  // TRK + tecla selecciona pista
  s = dt.pressTrigKey(s, 7).state;
  assert.equal(s.activeTrack, 7);
});

test('Save / Reload (FUNC + YES / FUNC + NO) restauran el patrón', () => {
  let s = dt.createDigitaktPreset('techno');
  s = dt.pressYes(func(s)).state;
  assert.equal(s.stats.saves, 1);
  s = dt.pressRec(s, 0);
  s = dt.pressTrigKey(s, 1).state;
  assert.equal(pat(s).tracks[0].steps[1].trig, true);
  s = dt.pressNo(func(s));
  assert.equal(pat(s).tracks[0].steps[1].trig, false);
  assert.equal(s.stats.reloads, 1);
});

test('Copy / Clear / Paste de página en Grid Rec', () => {
  let s = dt.createDigitaktPreset('techno');
  s = dt.pressRec(s, 0);
  s = dt.pressRec(func(s));
  assert.equal(s.clipboard.kind, 'PAGE');
  s = dt.pressPlay(func(s)).state;
  assert.equal(pat(s).tracks[0].steps.slice(0, 16).some((st) => st.trig), false);
  s = dt.pressStop(func(s));
  assert.deepEqual([0, 4, 8, 12].map((i) => pat(s).tracks[0].steps[i].trig), [true, true, true, true]);
});

test('Mute Mode global y de patrón', () => {
  let s = dt.createDigitaktPreset('techno');
  s = dt.pressTrk(func(s));
  assert.equal(s.muteMode, 'GLOBAL');
  s = dt.pressTrigKey(s, 2).state;
  assert.equal(s.globalMutes[2], true);
  assert.equal(dt.isTrackMuted(s, 2), true);
  s = dt.pressTrk(func(s));
  assert.equal(s.muteMode, 'PATTERN');
  s = dt.pressTrigKey(s, 3).state;
  assert.equal(pat(s).mutes[3], true);
});

test('cambio de patrón: en cola si suena, directo si está parado; FUNC+PTN = banco', () => {
  let s = dt.createDigitaktPreset('techno');
  s = dt.pressPtn(s);
  s = dt.pressTrigKey(s, 1).state;
  assert.equal(s.current, 'A02');
  s = { ...s, playing: true };
  s = dt.pressPtn(s);
  s = dt.pressTrigKey(s, 0).state;
  assert.equal(s.current, 'A02');
  assert.equal(s.queued, 'A01');
  s = dt.advanceToPattern(s, s.queued);
  assert.equal(s.current, 'A01');
  s = dt.pressPtn(func(s));
  assert.equal(s.modifier, 'BANK');
  s = dt.pressTrigKey({ ...s, playing: false }, 2).state;
  s = dt.pressTrigKey(s, 4).state;
  assert.equal(s.current, 'C05');
  assert.ok(s.patterns.C05);
});

test('máquinas SRC y de filtro desde FUNC + SRC / FUNC + FLTR', () => {
  let s = dt.createDigitaktPreset('techno');
  s = dt.pressPageButton(func(s), 'SRC');
  assert.equal(s.menu, 'MACHINE');
  s = dt.turnLevelData(s, 10);
  assert.equal(s.menuCursor, dt.DT_MACHINES.length - 1);
  s = dt.pressYes(s).state;
  assert.equal(dt.activeTrackOf(s).machine, 'GRID');
  s = dt.pressPageButton(func(s), 'FLTR');
  s = dt.pressArrow(s, 'down');
  s = dt.pressArrow(s, 'down');
  s = dt.pressArrow(s, 'down');
  s = dt.pressArrow(s, 'down');
  s = dt.pressYes(s).state;
  assert.equal(dt.activeTrackOf(s).filterMachine, 'COMB+');
});

test('condiciones de trig A:B, FILL, PRE y 1ST', () => {
  const idx = (c) => dt.DT_CONDITIONS.indexOf(c);
  const ctx = { iteration: 1, fill: false, pre: true, nei: false, first: true };
  assert.equal(dt.evaluateCondition(idx('1:2'), ctx), true);
  assert.equal(dt.evaluateCondition(idx('1:2'), { ...ctx, iteration: 2 }), false);
  assert.equal(dt.evaluateCondition(idx('2:2'), { ...ctx, iteration: 2 }), true);
  assert.equal(dt.evaluateCondition(idx('3:4'), { ...ctx, iteration: 7 }), true);
  assert.equal(dt.evaluateCondition(idx('FILL'), ctx), false);
  assert.equal(dt.evaluateCondition(idx('FILL'), { ...ctx, fill: true }), true);
  assert.equal(dt.evaluateCondition(idx('!PRE'), ctx), false);
  assert.equal(dt.evaluateCondition(idx('1ST'), ctx), true);
  assert.equal(dt.evaluateCondition(idx('---'), ctx), true);
});

test('escala por pista y secuenciador euclidiano', () => {
  let s = dt.createDigitaktPreset('techno');
  s = dt.pressPageKey(func(s));
  assert.equal(s.menu, 'SCALE');
  s = dt.turnEncoder(s, 0, 1);
  assert.equal(pat(s).scaleMode, 'TRACK');
  s = dt.selectTrack(s, 10);
  s = dt.turnEncoder(s, 3, -4);
  assert.equal(pat(s).tracks[10].length, 12);
  assert.equal(dt.trackLength(pat(s), 10), 12);
  s = dt.pressNo(s);
  s = dt.pressPageButton(s, 'TRIG');
  s = dt.pressPageButton(s, 'TRIG');
  assert.equal(dt.getScreen(s).title, 'EUCLIDEAN');
  s = dt.turnEncoder(s, 0, 1); // EUCL ON
  s = dt.turnEncoder(s, 1, 1); // PL1 4 → 5
  const trigs = pat(s).tracks[10].steps.slice(0, 12).filter((st) => st.trig).length;
  assert.equal(trigs, 5);
});

test('Live Recording: doble REC con la secuencia en marcha graba trigs y P-Locks', () => {
  let s = { ...dt.createDigitaktPreset('blank'), playing: true };
  s = dt.pressRec(s, 1000);
  s = dt.pressRec(s, 1200);
  assert.equal(s.recMode, 'LIVE');
  const r = dt.pressTrigKey(s, 2, 21);
  s = r.state;
  assert.equal(r.auditions[0].track, 2);
  assert.equal(pat(s).tracks[2].steps[5].trig, true);
  s = dt.turnEncoder(s, 0, 3, 22); // SRC TUNE en el paso 6 de la pista activa
  assert.equal(pat(s).tracks[0].steps[6].locks['src.tune'], 3);
});

test('teclado cromático, μTime y trigless lock', () => {
  let s = dt.createDigitaktPreset('techno');
  s = dt.pressKb(s);
  assert.equal(s.trigMode, 'CHROMATIC');
  const r = dt.pressTrigKey(s, 12); // tecla 13 = G
  assert.equal(r.auditions[0].note, 7);
  s = dt.pressArrow(s, 'up');
  assert.equal(s.kbOctave, 1);
  s = dt.pressRec(dt.pressKb(s), 0);
  s = dt.holdTrigKey(s, 0);
  s = dt.pressArrow(s, 'right');
  s = dt.pressArrow(s, 'right');
  assert.equal(pat(s).tracks[0].steps[0].locks['trig.utim'], 2);
  s = dt.pressNo(s);
  s = dt.pressTrigKey(func(s), 3).state;
  assert.equal(pat(s).tracks[0].steps[3].lock, true);
  assert.equal(pat(s).tracks[0].steps[3].trig, false);
});

test('Perform Kit restaura el kit al salir y Tap Tempo calcula BPM', () => {
  let s = dt.createDigitaktPreset('techno');
  s = dt.pressPerform(s);
  s = dt.pressPageButton(s, 'FLTR');
  s = dt.turnEncoder(s, 4, -60);
  assert.equal(dt.activeTrackOf(s).params['flt.freq'], 67);
  s = dt.pressPerform(s);
  assert.equal(dt.activeTrackOf(s).params['flt.freq'], 127);
  for (const t of [0, 500, 1000, 1500]) s = dt.pressTempo(func(s), t);
  assert.equal(s.tempo, 120);
});

test('misiones: cada paso es alcanzable con acciones reales', () => {
  let s = dt.createDigitaktPreset('blank');
  const m = dt.DIGITAKT_MISSIONS.find((x) => x.id === 'first-beat');
  s = dt.pressRec(s, 0);
  for (const k of [0, 4, 8, 12]) s = dt.pressTrigKey(s, k).state;
  s = dt.pressTrigKey(dt.pressTrk(s), 4).state;
  for (const k of [2, 6, 10, 14]) s = dt.pressTrigKey(s, k).state;
  s = dt.pressPlay(s, 99999).state;
  assert.deepEqual(m.steps.map((st) => st.check(s)), [true, true, true, true, true]);
});
