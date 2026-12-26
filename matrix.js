#!/usr/bin/env node
import { readFileSync, realpathSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from './compare.js';
import { renderHtml } from './report.js';

const usage = `Usage: node matrix.js [--json | --html] TEMPLATE NAME=FILE [NAME=FILE ...]
       node matrix.js --demo [--json | --html]
Example: node matrix.js .env.example dev=.env staging=.env.staging prod=.env.production
All template keys are required. Extra keys are flagged. Values are omitted.`;

// A name is a lead for review, never proof of exposure.
function reviewName(key) {
  return /^(VITE_|NEXT_PUBLIC_|REACT_APP_|PUBLIC_|NUXT_PUBLIC_)/.test(key) &&
    /(?:^|_)(?:SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE_KEY|API_KEY|DATABASE_URL|DB_URI|MONGO_URI)(?:_|$)/i.test(key);
}

export function inspect(template, environments) {
  const spec = parse(template, 'template');
  const configs = environments.map(({ name, text }) => ({ name, ...parse(text, name) }));
  const errors = [spec, ...configs].flatMap(c => c.issues);
  if (!spec.keys.size && !spec.issues.length) errors.push({ type: 'empty-template', source: 'template' });
  if (errors.length) return { ok: false, errors };

  const keys = new Set(spec.keys.keys());
  for (const config of configs) for (const key of config.keys.keys()) keys.add(key);
  const columns = configs.map(c => c.name);
  const rows = Array.from(keys, key => {
    const required = spec.keys.has(key);
    const review = reviewName(key);
    const cells = configs.map(c => {
      const entry = c.keys.get(key);
      if (!entry) return { status: required ? 'missing' : 'absent' };
      const status = !required ? 'extra' : entry.empty ? 'blank' : 'set';
      return { status, line: entry.line };
    });
    const flagged = review || cells.some(c => !['absent', 'set'].includes(c.status));
    return { key, review, flagged, cells };
  });
  return { ok: !rows.some(r => r.flagged), columns, rows };
}

const sample = [
  'CLIENT_URL', 'PORT', 'MONGO_URI', 'JWT_SECRET', 'REDIS_URL',
  'LOG_LEVEL', 'CORS_ORIGIN', 'SMTP_HOST', 'SESSION_TTL'
];
function demo() {
  const base = sample.map(k => k + '=sample').join('\n');
  return inspect(sample.map(k => k + '=').join('\n'), [
    { name: 'Development', text: base + '\nDEBUG=true' },
    { name: 'Staging', text: base.replace('REDIS_URL=sample', 'REDIS_URL=') },
    { name: 'Production', text: base.replace('JWT_SECRET=sample\n', '') + '\nVITE_API_SECRET=sample' }
  ]);
}

function textReport(result) {
  if (result.errors) return result.errors.map(e =>
    [e.source, e.line, e.type, e.key].filter(Boolean).join(' ')).join('\n');
  const lines = [['KEY', ...result.columns, 'REVIEW'].join('\t')];
  for (const row of result.rows) {
    lines.push([row.key, ...row.cells.map(c => c.status), row.review ? 'check public prefix' : ''].join('\t'));
  }
  return lines.join('\n');
}

function run(args) {
  if (args.includes('--help')) {
    console.log(usage);
    return 0;
  }
  const json = args.includes('--json');
  const html = args.includes('--html');
  const useDemo = args.includes('--demo');
  const positional = args.filter(a => !a.startsWith('-'));
  const unknown = args.some(a => a.startsWith('-') && !['--json', '--html', '--demo'].includes(a));
  function fail(message) {
    if (json) console.log(JSON.stringify({ ok: false, error: message }));
    else console.error(message);
    return 2;
  }
  if (unknown || (json && html) || (useDemo ? positional.length : positional.length < 2)) {
    return fail('Invalid arguments. Use --help for syntax.');
  }
  let result;
  if (useDemo) result = demo();
  else {
    const [template, ...pairs] = positional;
    const inputs = pairs.map(s => /^([A-Za-z][A-Za-z0-9_-]{0,31})=(.+)$/.exec(s));
    const labels = new Set(['template']);
    for (const match of inputs) {
      if (!match || labels.has(match[1].toLowerCase())) {
        return fail('Use unique NAME=FILE labels. The name template is reserved.');
      }
      labels.add(match[1].toLowerCase());
    }
    let spec, configs;
    try {
      spec = readFileSync(template, 'utf8');
      configs = inputs.map(([, name, path]) => ({ name, text: readFileSync(path, 'utf8') }));
    } catch {
      return fail('Cannot read one of the input files. Check paths and permissions.');
    }
    result = inspect(spec, configs);
  }
  console.log(json ? JSON.stringify(result) : html ? renderHtml(result) : textReport(result));
  return result.ok ? 0 : 1;
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = run(process.argv.slice(2));
}
