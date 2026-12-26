#!/usr/bin/env node
import { readFileSync, realpathSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from './compare.js';

const usage = `Usage: node plan.js [--json | --markdown] [--fail-on-change] BEFORE AFTER [CURRENT]
       node plan.js --demo [--json | --markdown]
Compare two .env templates. Optionally check one file against both versions.
Exit 0 = no blocking findings, 1 = changes requiring review, 2 = input error.`;

function difference(a, b) {
  return [...a.keys()].filter(key => !b.has(key)).sort();
}

function gaps(required, current) {
  return [...required.keys()].sort().flatMap(key => {
    const item = current.get(key);
    if (!item) return [{ key, reason: 'missing' }];
    return item.empty ? [{ key, reason: 'blank', line: item.line }] : [];
  });
}

export function plan(beforeText, afterText, currentText, { failOnChange = false } = {}) {
  const before = parse(beforeText, 'before');
  const after = parse(afterText, 'after');
  const current = currentText === undefined ? null : parse(currentText, 'current');
  const errors = [...before.issues, ...after.issues, ...(current?.issues ?? [])];
  for (const [source, spec] of [['before', before], ['after', after]]) {
    if (!spec.keys.size && !spec.issues.length) errors.push({ source, type: 'empty-template' });
  }
  if (errors.length) return { ok: false, errors };

  const added = difference(after.keys, before.keys);
  const removed = difference(before.keys, after.keys);
  const changed = Boolean(added.length || removed.length);
  const nextGaps = current ? gaps(after.keys, current.keys) : null;
  const rollbackGaps = current ? gaps(before.keys, current.keys) : null;
  const reviewRequired = changed && (failOnChange || !current);
  const ok = !reviewRequired && !nextGaps?.length && !rollbackGaps?.length;
  return { ok, changed, reviewRequired, added, removed, nextGaps, rollbackGaps };
}

function format(result, markdown) {
  // Keys and source names are constrained by the parser and fixed labels.
  const name = key => markdown ? '`' + key + '`' : key;
  if (result.errors) return result.errors.map(e =>
    '- ' + [e.source, e.line && 'line ' + e.line, e.type, e.key && name(e.key)].filter(Boolean).join(' ')).join('\n');
  const list = keys => keys.map(name).join(', ') || 'none';
  const describe = entries => entries.map(e =>
    name(e.key) + ' (' + e.reason + (e.line ? ' on line ' + e.line : '') + ')').join(', ') || 'none';
  const lines = [(markdown ? '## ' : '') + 'Environment changes', '',
    '- Added requirements — ' + list(result.added),
    '- Removed requirements — ' + list(result.removed)];
  if (result.nextGaps === null) {
    lines.push('- No current file supplied. Deployment and rollback checks skipped.');
  } else {
    lines.push('- New version gaps — ' + describe(result.nextGaps),
      '- Rollback gaps — ' + describe(result.rollbackGaps));
  }
  if (result.removed.length) lines.push('', 'Keep old keys while previous instances or rollback paths still need them.');
  if (result.reviewRequired) lines.push('', 'The required key set changed. Review the deployment plan.');
  return lines.join('\n');
}

function run(args) {
  if (args.includes('--help')) {
    console.log(usage);
    return 0;
  }
  const json = args.includes('--json');
  const markdown = args.includes('--markdown');
  const demo = args.includes('--demo');
  const files = args.filter(arg => !arg.startsWith('-'));
  const flags = ['--demo', '--json', '--markdown', '--fail-on-change'];
  function error(message) {
    if (json) console.log(JSON.stringify({ ok: false, error: message }));
    else console.error(message);
    return 2;
  }
  if ((json && markdown) || args.some(a => a.startsWith('-') && !flags.includes(a)) ||
      (demo ? files.length !== 0 : ![2, 3].includes(files.length))) {
    return error('Invalid arguments. Use --help for syntax.');
  }
  let inputs;
  try {
    inputs = demo ? ['PORT=\nOLD_QUEUE=', 'PORT=\nNEW_QUEUE=', 'PORT=3000\nNEW_QUEUE=sample']
      : files.map(path => readFileSync(path, 'utf8'));
  } catch {
    return error('Cannot read an input file. Check paths and permissions.');
  }
  const result = plan(inputs[0], inputs[1], inputs[2], { failOnChange: args.includes('--fail-on-change') });
  console.log(json ? JSON.stringify(result) : format(result, markdown));
  return result.errors ? 2 : result.ok ? 0 : 1;
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = run(process.argv.slice(2));
}
