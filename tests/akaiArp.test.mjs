import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCore } from './load-core.mjs';

const arp = loadCore('akaiArp');

test('las 25 teclas tienen la función serigrafiada del MPK Mini MKII', () => {
  assert.equal(arp.ARP_KEY_FUNCTIONS.length, 25);
  assert.equal(arp.ARP_KEY_FUNCTIONS[8].label, 'UP');
  assert.equal(arp.ARP_KEY_FUNCTIONS[14].label, 'LATCH');
  assert.equal(arp.ARP_KEY_FUNCTIONS[24].label, 'SWING 64%');
});

test('applyArpKey cambia el ajuste y alterna LATCH', () => {
  let s = arp.DEFAULT_ARP;
  s = arp.applyArpKey(s, 4);
  assert.equal(s.division, '1/16');
  s = arp.applyArpKey(s, 13);
  assert.equal(s.mode, 'RAND');
  s = arp.applyArpKey(s, 14);
  assert.equal(s.latch, true);
  s = arp.applyArpKey(s, 14);
  assert.equal(s.latch, false);
  s = arp.applyArpKey(s, 17);
  assert.equal(s.octaves, 3);
  assert.equal(arp.isArpKeyActive(s, 17), true);
  assert.equal(arp.isArpKeyActive(s, 16), false);
});

test('secuencias UP, DOWN, INCL, EXCL, ORDER y octavas', () => {
  const played = [64, 60, 67];
  assert.deepEqual(arp.arpSequence(played, 'UP', 1), [60, 64, 67]);
  assert.deepEqual(arp.arpSequence(played, 'DOWN', 1), [67, 64, 60]);
  assert.deepEqual(arp.arpSequence(played, 'INCL', 1), [60, 64, 67, 67, 64, 60]);
  assert.deepEqual(arp.arpSequence(played, 'EXCL', 1), [60, 64, 67, 64]);
  assert.deepEqual(arp.arpSequence(played, 'ORDER', 1), [64, 60, 67]);
  assert.deepEqual(arp.arpSequence([60], 'UP', 3), [60, 72, 84]);
  assert.deepEqual(arp.arpSequence([], 'UP', 2), []);
});

test('tiempo de paso con división y swing', () => {
  assert.equal(arp.arpStepMs(120, '1/8', 0, 50), 250);
  assert.equal(arp.arpStepMs(120, '1/16', 1, 50), 125);
  const a = arp.arpStepMs(120, '1/8', 0, 64);
  const b = arp.arpStepMs(120, '1/8', 1, 64);
  assert.ok(a > b);
  assert.ok(Math.abs(a + b - 500) < 1e-9);
});

test('Tap Tempo y velocidad de pads', () => {
  let r = arp.tapTempo([], 0);
  assert.equal(r.tempo, null);
  r = arp.tapTempo(r.taps, 500);
  r = arp.tapTempo(r.taps, 1000);
  assert.equal(r.tempo, 120);
  assert.equal(arp.tapTempo(r.taps, 5000).tempo, null);
  assert.equal(arp.padVelocity(0.5, true), 127);
  assert.equal(arp.padVelocity(0, false), 127);
  assert.ok(arp.padVelocity(1, false) < 50);
});
