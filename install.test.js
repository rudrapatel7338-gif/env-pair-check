import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

test('all installed command links show usage', { skip: process.platform === 'win32' }, t => {
  const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
  const bin = mkdtempSync(join(tmpdir(), 'pair-check-'));
  t.after(() => rmSync(bin, { force: true, recursive: true }));
  for (const [name, file] of Object.entries(pkg.bin)) {
    const path = join(bin, name);
    symlinkSync(fileURLToPath(new URL(file, import.meta.url)), path);
    const result = spawnSync(process.execPath, [path, '--help'], { encoding: 'utf8' });
    assert.equal(result.status, 0);
    assert.match(result.stdout, /^Usage:/);
  }
});
