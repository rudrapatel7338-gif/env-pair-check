#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { compare } from './compare.js';

const usage = `Usage: node check.js [--strict] [--json] [template local]
       node check.js --demo [--json]
       node check.js scan [folder] [--env file] [--json | --html] [--demo]
       node check.js docs [folder] [--template file] [--json]
       node check.js generate [folder] [--write] [--demo]
Defaults: .env.example and .env
--strict  Report local keys absent from the template
--json    Write a machine-readable report
--demo    Compare sample strings without reading files`;

function run(args) {
  if (args.includes('--help') || args.includes('-h')) {
    console.log(usage);
    return 0;
  }
  const json = args.includes('--json');
  const demo = args.includes('--demo');
  const strict = args.includes('--strict');
  const paths = args.filter(arg => !arg.startsWith('-'));
  function error(message) {
    if (json) console.log(JSON.stringify({ ok: false, error: message }));
    else console.error(message);
    return 2;
  }
  const unknown = args.some(arg => arg.startsWith('-') && !['--demo', '--json', '--strict'].includes(arg));
  if (unknown || (paths.length && (demo || paths.length !== 2))) return error('Invalid arguments. Try --help.');

  const data = ['PORT=\nMONGO_URI=\nCLIENT_URL=', 'PORT=5000\nCLIENT_URL=\nDEBUG=1'];
  if (!demo) {
    for (const [i, path] of (paths.length ? paths : ['.env.example', '.env']).entries()) {
      try {
        data[i] = readFileSync(path, 'utf8');
      } catch {
        return error('Cannot read the ' + (i ? 'local' : 'template') + ' file. Check its path and permissions.');
      }
    }
  }
  const issues = compare(data[0], data[1], { strict });
  const ok = issues.length === 0;
  if (json) console.log(JSON.stringify({ ok, issues }));
  else if (ok) console.log('OK  All required keys are present and filled.');
  else for (const item of issues) {
    const location = item.source + (item.line ? ':' + item.line : '');
    console.log([item.type.toUpperCase(), item.key, '(' + location + ')'].filter(Boolean).join('  '));
  }
  return ok ? 0 : 1;
}

const [command, ...rest] = process.argv.slice(2);
if (['scan','generate','docs'].includes(command)) {
  const { runScan } = await import('./scan-cli.js');
  process.exitCode = runScan(command,rest);
} else {
  process.exitCode = run(process.argv.slice(2));
}
