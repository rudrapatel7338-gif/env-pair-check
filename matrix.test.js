import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inspect } from './matrix.js';
import { renderHtml } from './report.js';

const cli = (...args) => spawnSync(process.execPath, [fileURLToPath(new URL('matrix.js', import.meta.url)), ...args], { encoding: 'utf8' });
const dev = text => ({ name: 'dev', text });

test('shows missing, blank and extra states in the correct column', () => {
  const result = inspect('A=\nB=', [dev('A=1\nC=x'), { name: 'prod', text: 'A=\nB=5' }]);
  assert.deepEqual(result.columns, ['dev', 'prod']);
  assert.deepEqual(result.rows.map(r => r.cells.map(c => c.status)), [
    ['set', 'blank'], ['missing', 'set'], ['extra', 'absent']
  ]);
  assert.equal(result.rows[2].cells[0].line, 2);
});

test('only flags public names with sensitive terms', () => {
  for (const key of ['VITE_API_SECRET', 'NEXT_PUBLIC_DB_PASSWORD', 'REACT_APP_TOKEN',
    'NUXT_PUBLIC_PRIVATE_KEY', 'PUBLIC_DATABASE_URL']) {
    const result = inspect(key + '=', [dev(key + '=x')]);
    assert.equal(result.rows[0].review, true);
    assert.equal(result.ok, false);
  }
  assert.equal(inspect('VITE_TITLE=\nJWT_SECRET=', [dev('VITE_TITLE=app\nJWT_SECRET=x')]).ok, true);
});

test('malformed or duplicate inputs stop comparison', () => {
  for (const text of ['A=1\nA=2', 'not-an-assignment', 'A="oops']) {
    const result = inspect('A=', [dev(text)]);
    assert.ok(result.errors.length);
    assert.equal(result.rows, undefined);
    assert.match(renderHtml(result), /Comparison paused/);
  }
  assert.equal(inspect('# no keys', [dev('')]).errors[0].type, 'empty-template');
});

test('unknown options, duplicate labels and unreadable files are usage errors', () => {
  for (const args of [['--demo', '--unknown'], ['--json', '--html'], ['file', 'A=1', 'a=2'],
    ['file', 'template=a'], ['file', '<script>=a'], ['file', 'dev=missing-file']]) {
    assert.equal(cli(...args).status, 2);
  }
});

test('no input values or file paths in any matrix output format', t => {
  const dir = mkdtempSync(join(tmpdir(), 'matrix-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const spec = join(dir, 'example');
  const actual = join(dir, 'live');
  writeFileSync(spec, 'API_KEY=NOT_FOR_DISPLAY');
  for (const text of ['API_KEY=NOT_FOR_DISPLAY', 'API_KEY=NOT_FOR_DISPLAY\nA=extra', '!NOT_FOR_DISPLAY']) {
    writeFileSync(actual, text);
    for (const args of [[], ['--json'], ['--html']]) {
      const result = cli(spec, 'dev=' + actual, ...args);
      assert.equal(result.status, text === 'API_KEY=NOT_FOR_DISPLAY' ? 0 : 1);
      assert.doesNotMatch(result.stdout + result.stderr, /NOT_FOR_DISPLAY/);
      assert.ok(!(result.stdout + result.stderr).includes(dir));
    }
  }
});

test('HTML escapes labels and needs no external resources', () => {
  const html = renderHtml(inspect('A=', [{ name: '<script>BAD</script>', text: 'A=b' }]));
  assert.match(html, /&lt;script&gt;BAD/);
  assert.doesNotMatch(html, /<script>BAD|https?:\/\//);
});

test('demo has three environments and four actionable keys', () => {
  const result = cli('--demo', '--json');
  assert.equal(result.status, 1);
  const data = JSON.parse(result.stdout);
  assert.equal(data.columns.length, 3);
  assert.deepEqual(data.rows.filter(r => r.flagged).map(r => r.key),
    ['JWT_SECRET','REDIS_URL','DEBUG','VITE_API_SECRET']);
});

test('report script combines search, review filter and empty state', () => {
  const html = cli('--demo', '--html').stdout;
  const rows = ['JWT_SECRET', 'PORT'].map((key, index) => ({
    cells: [{ firstChild: { textContent: key } }], dataset: { flag: String(!index) }
  }));
  const controls = { empty: {}, count: {}, query: { value: '' }, filter: { state: 'false',
    getAttribute() { return this.state; }, setAttribute(name, value) { this.state = value; } } };
  for (const c of [controls.query, controls.filter]) c.addEventListener = (name, fn) => { c[name] = fn; };
  const dom = { getElementById: name => controls[name], querySelectorAll: () => rows };
  // Execute only the project's own fixed script built with the synthetic demo.
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  new Function('document', script)(dom);
  controls.filter.click();
  assert.deepEqual(rows.map(r => r.hidden), [false, true]);
  controls.query.value = 'port';
  controls.query.input();
  assert.equal(controls.empty.hidden, false);
  controls.filter.click();
  assert.equal(controls.count.textContent, '1 of 2 keys');
  assert.deepEqual(rows.map(r => r.hidden), [true, false]);
});
