import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadCore } from './load-core.mjs';

const { HARDWARE_SYNTHS } = loadCore('hardwareGuides');
const { HARDWARE_RECIPES } = loadCore('hardwareRecipes');
const { hardwareDemoFamily } = loadCore('../audio/hardwareSynthDemos');
const additions = ['mvave-fm1', 'arturia-microfreak', 'korg-minilogue-xd', 'roland-s1', 'teenage-op1-field', 'behringer-crave', 'novation-circuit-tracks', 'korg-electribe'];

test('every guided recipe can select its controls on the matching machine', () => {
  assert.equal(new Set(HARDWARE_SYNTHS.map(s => s.id)).size, HARDWARE_SYNTHS.length);
  for (const synth of HARDWARE_SYNTHS) {
    const controls = new Set(synth.controls.map(c => c.id));
    assert.equal(controls.size, synth.controls.length, `${synth.id}: duplicate control ID`);
    assert.ok(HARDWARE_RECIPES[synth.id].length >= 2);
    for (const recipe of HARDWARE_RECIPES[synth.id]) {
      assert.ok(recipe.steps.length >= 3, recipe.title);
      for (const step of recipe.steps) {
        assert.ok(controls.has(step.controlId), `${synth.id}: missing ${step.controlId}`);
        assert.ok(step.instruction.trim().length > 0);
      }
    }
  }
});

test('new machines ship real PNG assets, bounded hotspots, software and dedicated audio', () => {
  for (const id of additions) {
    const synth = HARDWARE_SYNTHS.find(s => s.id === id);
    assert.ok(synth, id);
    const png = readFileSync(`public/${synth.imageUrl.replace(/^\.\//, '')}`);
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.ok(png.readUInt32BE(16) >= 800, `${id}: photo too small`);
    assert.ok(png.readUInt32BE(20) >= 400, `${id}: invalid photo height`);
    assert.ok(synth.controls.length >= 7 && synth.controls.length <= 40, `${id}: unexpected control count ${synth.controls.length}`);
    const validSections = new Set(synth.sections);
    for (const { id: controlId, section, pos } of synth.controls) {
      assert.ok(validSections.has(section), `${id}/${controlId}: unknown section ${section}`);
      assert.ok(hardwareDemoFamily(controlId), `${controlId}: missing audio family`);
      assert.ok(pos.w > 0 && pos.h > 0, `${controlId}: empty hotspot`);
      assert.ok(pos.x >= 0 && pos.y >= 0 && pos.x + pos.w <= 100 && pos.y + pos.h <= 100, controlId);
    }
    assert.ok(synth.shortcuts.length >= 2);
    assert.ok(synth.softwareLinks.length > 0);
    for (const link of synth.softwareLinks) assert.equal(new URL(link.url).protocol, 'https:');
  }
});
