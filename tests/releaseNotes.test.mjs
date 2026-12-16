import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadCore } from './load-core.mjs';

const rn = loadCore('releaseNotes');
const releasesMod = loadCore('../content/releases');
const pkg = JSON.parse(readFileSync(resolve('package.json'), 'utf8'));

test('latest release matches package.json SemVer and releases are strictly descending', () => {
  const { RELEASES } = releasesMod;
  assert.ok(RELEASES.length >= 2);
  assert.equal(RELEASES[0].version, pkg.version);
  for (const rel of RELEASES) {
    assert.ok(rn.isValidSemver(rel.version), `Invalid SemVer: ${rel.version}`);
    assert.match(rel.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(rel.changes.length > 0);
  }
  for (let i = 1; i < RELEASES.length; i++) {
    assert.ok(
      rn.compareVersions(RELEASES[i - 1].version, RELEASES[i].version) > 0,
      `Expected ${RELEASES[i - 1].version} > ${RELEASES[i].version}`,
    );
  }
});

test('shouldShowReleaseNotes triggers on unseen or older versions only', () => {
  assert.equal(rn.shouldShowReleaseNotes({ current: '0.2.0', seen: null }), true);
  assert.equal(rn.shouldShowReleaseNotes({ current: '0.2.0', seen: '0.1.0' }), true);
  assert.equal(rn.shouldShowReleaseNotes({ current: '0.2.0', seen: '0.2.0' }), false);
  assert.equal(rn.shouldShowReleaseNotes({ current: '0.2.0', seen: '0.3.0' }), false);
});

test('filterReleasesByType and formatReleaseDate work for es and en', () => {
  const { RELEASES } = releasesMod;
  const onlyFeatures = rn.filterReleasesByType(RELEASES, 'feature');
  assert.ok(onlyFeatures.length >= 1);
  for (const rel of onlyFeatures) {
    assert.ok(rel.changes.every((c) => c.type === 'feature'));
  }
  assert.equal(rn.formatReleaseDate('2026-12-16', 'es'), '16 de diciembre de 2026');
  assert.equal(rn.formatReleaseDate('2026-12-16', 'en'), 'December 16, 2026');
});
