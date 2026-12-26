import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { plan } from './plan.js';

const page = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const script = page.match(/<script>([\s\S]+?)<\/script>/)[1];
const options = Array.from(page.matchAll(/<option value="(\w+)">/g), m => m[1]);

function createDemo() {
  const element = () => ({
    children: [],
    append(...items) { this.children.push(...items); },
    replaceChildren() { this.children = []; },
    setAttribute(key, value) { this[key] = value; },
    addEventListener(type, fn) { this[type] = fn; }
  });
  const ids = Object.fromEntries(Array.from(page.matchAll(/ id="([A-Za-z]+)"/g), m => [m[1], element()]));
  const selector = ids.case;
  selector.options = options;
  selector.selectedIndex = 0;
  Object.defineProperty(selector, 'value', { get: () => options[selector.selectedIndex] });
  const document = { getElementById: id => ids[id], createElement: element };
  // Only the fixed demo script from this repository runs here. No user input.
  const model = new Function('document', script + '\nreturn { scenarios, evaluateKeys };')(document);
  return { ids, ...model };
}

test('all 24 sample configurations agree with the CLI deployment planner', () => {
  const { scenarios, evaluateKeys } = createDemo();
  assert.deepEqual(Object.keys(scenarios), options);
  const file = keys => keys.map(k => k + '=example').join('\n');
  let checked = 0;
  for (const example of Object.values(scenarios)) {
    const keys = [...new Set([...example.old, ...example.next])];
    for (let mask = 0; mask < 2 ** keys.length; mask++) {
      const enabled = keys.filter((key, i) => mask & (1 << i));
      const result = plan(file(example.old), file(example.next), file(enabled));
      assert.deepEqual(evaluateKeys(example, new Set(enabled)), {
        deploy: result.nextGaps.map(g => g.key), rollback: result.rollbackGaps.map(g => g.key)
      });
      checked++;
    }
  }
  assert.equal(checked, 24);
});

test('switches, reset, restore and scenario cycling update both checks', () => {
  const { ids } = createDemo();
  assert.equal(ids.deploy.textContent, 'Keys ready');
  assert.equal(ids.rollbackDetail.textContent, 'OLD_QUEUE');
  ids.keys.children[0].click();
  assert.equal(ids.deployDetail.textContent, 'PORT');
  assert.equal(ids.keys.children[0]['aria-checked'], 'false');
  ids.reset.click();
  assert.equal(ids.keys.children[0]['aria-checked'], 'true');
  for (const name of options) {
    assert.equal(ids.case.value, name);
    ids.fix.click();
    assert.equal(ids.deploy.textContent, 'Keys ready');
    assert.equal(ids.rollback.textContent, 'Keys ready');
    ids.fix.click();
  }
  assert.equal(ids.case.value, 'queue');
});

test('demo has no input for credentials or external scripts', () => {
  assert.doesNotMatch(page, /<input|<textarea|<form|<script\s+src|\bfetch\(|XMLHttpRequest|localStorage/i);
  assert.match(page, /default-src 'none'/);
});

test('inventory example detects the rollback gap and verifies the transition', () => {
  const input = name => readFileSync(new URL('./inventory-' + name + '.example', import.meta.url), 'utf8');
  const check = name => plan(input('before'), input('after'), input(name));
  assert.deepEqual(check('current').nextGaps, []);
  assert.deepEqual(check('current').rollbackGaps, [{ key: 'STOCK_URL', reason: 'missing' }]);
  assert.equal(check('transition').ok, true);
});
