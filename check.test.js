import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compare } from './compare.js';

test('supports BOM, CRLF, comments, export, zero and false', () => {
  assert.deepEqual(compare('\uFEFFA=\r\nB=\r\n', '# comment\nexport A=0\nB=false'), []);
});
test('supports quoted hashes and embedded equals', () => {
  assert.deepEqual(compare('A=\nB=', 'A="#" # comment\nB=x=y'), []);
});
test('distinguishes missing and blank with source lines', () => {
  assert.deepEqual(compare('# App\nA=\nB=', 'B="  "'), [
    { type: 'missing', key: 'A', source: 'template', line: 2 },
    { type: 'blank', key: 'B', source: 'local', line: 1 }
  ]);
});
test('reports duplicates on both sides', () => {
  assert.deepEqual(compare('A=\nA=', 'A=x\nA=y').map(i => i.source), ['template', 'local']);
});
test('extras are opt-in and key names are case sensitive', () => {
  assert.deepEqual(compare('A=', 'A=x\na=y'), []);
  assert.equal(compare('A=', 'A=x\na=y', { strict: true })[0].type, 'extra');
});
test('rejects comment-only templates', () => {
  assert.equal(compare('# hi', '')[0].type, 'empty-template');
});
test('rejects multiline quotes and hides continuation text', () => {
  assert.deepEqual(compare('TOKEN=', 'TOKEN="abc\nPRIVATE=def\n"'), [
    { type: 'invalid', source: 'local', line: 1 }
  ]);
});
test('skips malformed variable names and flags trailing junk', () => {
  assert.equal(compare('1BAD=123', '')[0].type, 'invalid');
  assert.equal(compare('A=', 'A="x"oops')[0].type, 'invalid');
});

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'env-pair-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const write = (name, content) => writeFileSync(join(cwd, name), content);
  const cli = (...args) => spawnSync(process.execPath, [fileURLToPath(new URL('check.js', import.meta.url)), ...args], { cwd, encoding: 'utf8' });
  return { write, cli };
}

test('default paths work, ignoring extra variables', t => {
  const { write, cli } = fixture(t);
  write('.env.example', 'PORT=');
  write('.env', 'PORT=3000\nDEBUG=false');
  assert.equal(cli().status, 0);
  const result = cli('--strict', '--json');
  assert.equal(result.status, 1);
  assert.equal(JSON.parse(result.stdout).issues[0].key, 'DEBUG');
});
test('no sample secrets in text, JSON or errors, even on malformed input', t => {
  const { write, cli } = fixture(t);
  write('required', 'A=NEVER_PRINT\nB=');
  for (const input of ['A=NEVER_PRINT\nA=NEVER_PRINT', 'A=NEVER_PRINT\n!NEVER_PRINT']) {
    write('actual', input);
    for (const options of [[], ['--json']]) {
      const result = cli('required', 'actual', ...options);
      assert.equal(result.status, 1);
      assert.doesNotMatch(result.stdout + result.stderr, /NEVER_PRINT/);
    }
  }
});
test('unreadable files and bad arguments return 2', t => {
  const { cli } = fixture(t);
  assert.equal(cli().status, 2);
  assert.equal(cli('one').status, 2);
  assert.equal(cli('--unknown').status, 2);
});
test('demo works without local files', t => {
  const { cli } = fixture(t);
  const result = cli('--demo', '--json');
  assert.equal(result.status, 1);
  assert.deepEqual(JSON.parse(result.stdout).issues.map(i => i.type), ['missing', 'blank']);
});
