import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { plan } from './plan.js';

const before = 'PORT=\nOLD_QUEUE=';
const after = 'PORT=\nNEW_QUEUE=';
const both = 'OLD_QUEUE=x\nNEW_QUEUE=y\nPORT=0';

test('detects a rollback risk even when the next version has all its keys', () => {
  const r = plan(before, after, 'PORT=3000\nNEW_QUEUE=z');
  assert.equal(r.ok, false);
  assert.deepEqual(r.nextGaps, []);
  assert.deepEqual(r.rollbackGaps, [{ key: 'OLD_QUEUE', reason: 'missing' }]);
});

test('keeps old and new keys together during a rolling update', () => {
  assert.equal(plan(before, after, both).ok, true);
  assert.equal(plan(before, after, both, { failOnChange: true }).ok, false);
});

test('an omitted current file is different from an empty current file', () => {
  assert.equal(plan(before, before).nextGaps, null);
  assert.equal(plan(before, before, '').nextGaps.length, 2);
  assert.equal(plan(before, before, '').ok, false);
});

test('checks a template change without needing any live values', () => {
  const r = plan(before, after);
  assert.equal(r.reviewRequired, true);
  assert.deepEqual(r.added, ['NEW_QUEUE']);
  assert.deepEqual(r.removed, ['OLD_QUEUE']);
});

test('ordering, comments and example values alone do not change the key set', () => {
  assert.equal(plan(before, '# example\nOLD_QUEUE=z\nPORT=0').ok, true);
});

test('a blank shared key affects both versions and points to the local line', () => {
  const r = plan(before, after, both.replace('PORT=0', 'PORT="  "'));
  assert.deepEqual(r.nextGaps, [{ key: 'PORT', reason: 'blank', line: 3 }]);
  assert.deepEqual(r.nextGaps, r.rollbackGaps);
});

test('invalid inputs cannot produce a partial plan', () => {
  for (const inputs of [['', after], [before, '# comment'], [before, after, 'X=2\nX=3'], ['x', after]]) {
    const r = plan(...inputs);
    assert.ok(r.errors.length);
    assert.equal(r.added, undefined);
  }
});

test('all formats and errors omit paths and sample values', t => {
  const dir = mkdtempSync(join(tmpdir(), 'plan-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const paths = ['old', 'new', 'current'].map(key => join(dir, key));
  const cli = (...args) => spawnSync(process.execPath,
    [fileURLToPath(new URL('plan.js', import.meta.url)), ...args], { encoding: 'utf8' });
  for (const [text, code] of [[both, 0], ['PORT=3000', 1], ['bad line', 2]]) {
    [before, after, text].forEach((body, i) => writeFileSync(paths[i], body + '\nX=NEVER_SHOW'));
    for (const options of [[], ['--markdown'], ['--json']]) {
      const result = cli(...options, ...paths);
      assert.equal(result.status, code);
      assert.doesNotMatch(result.stdout + result.stderr, /NEVER_SHOW/);
      assert.ok(!(result.stdout + result.stderr).includes(dir));
      if (options[0] === '--json') assert.equal(JSON.parse(result.stdout).ok, code === 0);
    }
  }
  assert.equal(cli('--markdown', '--json', ...paths).status, 2);
  assert.equal(cli('--demo', ...paths).status, 2);
  assert.equal(cli(...paths, 'too-many').status, 2);
  assert.equal(cli(paths[0], join(dir, 'missing')).status, 2);
});
