import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCore } from './load-core.mjs';

const vd = loadCore('volcaDrumState');

test('presets initialize 6 dual-layer parts and 16 steps cleanly', () => {
  for (const id of ['techno', 'industrial', 'blank']) {
    const state = vd.createVolcaPreset(id);
    assert.equal(state.parts.length, 6);
    assert.equal(state.activeSteps.length, 16);
    for (const part of state.parts) {
      assert.equal(part.layers.length, 2);
      assert.equal(part.steps.length, 16);
    }
  }
});

test('FUNC combos toggle Waveguide model, Choke, Slice, Accent, and Randomize', () => {
  let state = vd.createVolcaPreset('techno');
  assert.equal(state.waveguide.model, 'TUBE');

  // FUNC + 11 (index 10) switches Tube <-> String
  state = { ...state, funcLatched: true };
  state = vd.handleStepPress(state, 10).state;
  assert.equal(state.waveguide.model, 'STRING');
  assert.equal(state.funcLatched, false);

  // FUNC + 8 (index 7) toggles Choke on Part 1
  state = { ...state, funcLatched: true };
  state = vd.handleStepPress(state, 7).state;
  assert.equal(state.parts[0].choke, true);

  // FUNC + ACT. STEP enters SLICE mode and cycles 1 -> 2 -> 3 -> 4 -> 1
  state = { ...state, funcLatched: true };
  state = vd.pressActStepButton(state);
  assert.equal(state.mode, 'SLICE');
  state = vd.handleStepPress(state, 0).state;
  assert.equal(state.parts[0].steps[0].slice, 2);

  // FUNC + LAYER 1/2 enters ACCENT mode
  state = { ...state, funcLatched: true };
  state = vd.cycleLayerTarget(state);
  assert.equal(state.mode, 'ACCENT');
  state = vd.handleStepPress(state, 1).state;
  assert.equal(state.parts[0].steps[1].accent, true);

  // FUNC + 9 (index 8) randomizes layer and returns triggerPart
  state = { ...state, funcLatched: true };
  const rnd = vd.handleStepPress(state, 8, () => 0.5);
  assert.equal(rnd.triggerPart, 0);
  assert.equal(rnd.state.funcLatched, false);
});

test('Active Step skips disabled steps and guards against disabling all 16', () => {
  let state = vd.createVolcaPreset('techno');
  state = vd.pressActStepButton(state);
  assert.equal(state.mode, 'ACT_STEP');

  // Disable steps 1..15 (leaving only step 0 active)
  for (let i = 1; i < 16; i++) {
    state = vd.handleStepPress(state, i).state;
  }
  assert.equal(state.activeSteps.filter(Boolean).length, 1);
  // Attempting to disable the last active step must be blocked
  state = vd.handleStepPress(state, 0).state;
  assert.equal(state.activeSteps[0], true);
  assert.equal(vd.nextActiveStep(state.activeSteps, 0), 0);
});

test('verified guided missions can be completed step by step', () => {
  // Mission 1: Techno Kick
  const m1 = vd.VOLCA_DRUM_MISSIONS[0];
  let s = vd.createVolcaPreset(m1.presetId);
  assert.equal(m1.steps[0].check(s), false);

  // Step 1: Select Layer 1 on Part 1
  s = vd.cycleLayerTarget(s); // 1+2 -> 1
  assert.equal(m1.steps[0].check(s), true);

  // Step 2: Pitch <= 25 and Mod Amount >= 65
  s = vd.setLayerKnob(s, 'pitch', 18);
  s = vd.setLayerKnob(s, 'modAmount', 75);
  assert.equal(m1.steps[1].check(s), true);

  // Step 3: Layer 2 SRC = HPF and Level >= 25
  s = vd.cycleLayerTarget(s); // 1 -> 2
  s = { ...s, selectParam: 'SRC' };
  s = vd.setSelectParamValue(s, 2); // HPF
  s = { ...s, selectParam: 'LEVEL' };
  s = vd.setSelectParamValue(s, 40);
  assert.equal(m1.steps[2].check(s), true);

  // Step 4: Steps 1, 5, 9, 13 active and SEND <= 10
  for (const idx of [0, 4, 8, 12]) {
    s = vd.handleStepPress(s, idx).state;
  }
  s = vd.setPartSend(s, 0);
  assert.equal(m1.steps[3].check(s), true);

  // Mission 2: Waveguide Metal
  const m2 = vd.VOLCA_DRUM_MISSIONS[1];
  let s2 = vd.createVolcaPreset(m2.presetId);
  s2 = { ...s2, funcLatched: true };
  s2 = vd.handleStepPress(s2, 10).state; // MODEL -> STRING
  assert.equal(m2.steps[0].check(s2), true);

  s2 = { ...s2, selectedPart: 4 };
  s2 = vd.setPartSend(s2, 80);
  assert.equal(m2.steps[1].check(s2), true);
  assert.equal(m2.steps[2].check(s2), true); // techno preset already has slice on step 16 of part 5

  s2 = vd.setWaveguideParam(s2, 'decay', 75);
  s2 = vd.setWaveguideParam(s2, 'tune', 68);
  assert.equal(m2.steps[3].check(s2), true);
});
