import { lstatSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createScan, example, ignored, limits, sourceFile, templateFor } from './scanner.js';

const help = `env-pair-check scan [folder] [--env file] [--json | --html] [--demo]
env-pair-check docs [folder] [--template file] [--json]
env-pair-check generate [folder] [--write] [--demo]

Scan JS, JSX, TS and TSX without running them. --env paths are relative to the
current working directory. The default is .env in the selected folder.
Docs checks key names against .env.example, accepting empty assignments.
--template is relative to the current working directory.
Generate previews a blank template. --write creates a new .env.example and
never replaces an existing file. Generation does not read any .env values.`;

function scanTree(root, envPath, generation, docs) {
  if (!lstatSync(root).isDirectory()) throw Error();
  const scan = createScan();
  let count = 0, bytes = 0, stopped = false, examined = 0;
  function walk(dir, prefix = '', depth = 0) {
    if (depth > 45) { scan.skip(prefix,'Directory nesting limit'); return; }
    let list;
    try { list = readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name)); }
    catch { scan.skip(prefix || '.', 'Unreadable directory'); return; }
    for (const item of list) {
      if (stopped) return;
      if (++examined > 50000) { scan.skip('.', 'Directory entry limit'); stopped=true; return; }
      if (item.name.startsWith('.') || item.isSymbolicLink()) continue;
      const file = join(dir,item.name), path = prefix + item.name;
      if (item.isDirectory()) {
        if (!ignored.has(item.name)) walk(file,path+'/',depth+1);
      } else if (item.isFile() && sourceFile(item.name)) {
        if (++count > limits.files) { scan.skip('.', 'Source file count limit'); stopped=true; return; }
        try {
          const size = lstatSync(file).size;
          if (size > limits.bytes) { scan.skip(path,'Over 1 MiB'); continue; }
          if ((bytes += size) > limits.total) { scan.skip('.', 'Total source size limit'); stopped=true; return; }
          scan.add(path,readFileSync(file,'utf8'));
        } catch { scan.skip(path,'Unreadable source'); }
      }
    }
  }
  walk(root);
  let env;
  if (!generation) {
    const path = envPath ? resolve(envPath) : join(root,docs ? '.env.example' : '.env');
    try {
      const stat = lstatSync(path);
      if (!stat.isFile() || stat.size > limits.bytes) throw Error();
      env = readFileSync(path,'utf8');
    } catch (err) {
      if (docs || envPath || err.code !== 'ENOENT') throw err;
    }
  }
  return scan.finish(env,docs);
}

export function renderSnapshot(result) {
  const page = readFileSync(new URL('./scan.html',import.meta.url),'utf8');
  const data = JSON.stringify(result).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026');
  return page.replace('const snapshot = null;', () => 'const snapshot = '+data+';');
}

function warnings(result) {
  const messages = result.notes.map(n=>n.file + (n.line ? ':'+n.line : '') + ' — ' + n.reason);
  for (const item of result.issues) messages.push((result.mode==='docs'?'Template':'.env')+' line ' + item.line + ' — ' + item.type);
  if (!result.total) messages.push('No static environment keys found.');
  return messages;
}

function textReport(result) {
  if (result.mode === 'docs') {
    const lines = [result.ready + '/' + result.total + ' detected keys documented'];
    for (const entry of result.entries) {
      if (entry.status === 'missing') {
        const first = entry.locations[0];
        lines.push('MISSING  ' + entry.key + '=  (' + first.file + ':' + first.line + ')');
      }
    }
    return [...lines,...warnings(result)].join('\n');
  }
  const lines = ['Key coverage  ' + (result.score === null ? 'N/A' : result.score + '%') +
    '  (' + result.ready + '/' + result.total + ' set)  ·  ' + result.files + ' source files'];
  if (!result.hasEnv) lines.push('No .env found. Local values were treated as absent.');
  for (const entry of result.entries) {
    const locations = entry.locations.map(l=>l.file+':'+l.line).join(', ');
    lines.push([entry.status.toUpperCase().padEnd(7),entry.key,locations,
      entry.review && '[review public prefix]',entry.fallback && '[fallback expression]'].filter(Boolean).join('  '));
  }
  return [...lines,...warnings(result)].join('\n');
}

export function runScan(mode,args) {
  const docs = mode === 'docs';
  const generate = mode === 'generate';
  const json = args.includes('--json');
  function error(message) {
    if (json) console.log(JSON.stringify({ok:false,error:message}));
    else console.error(message);
    return 2;
  }
  if (args.includes('--help') || args.includes('-h')) { console.log(help); return 0; }
  const demo = args.includes('--demo'), html = args.includes('--html'), write = args.includes('--write');
  const allowed = docs ? ['--json'] : generate ? ['--demo','--write'] : ['--demo','--html','--json'];
  let folder, env;
  for (let i=0;i<args.length;i++) {
    const arg = args[i];
    if (arg === (docs ? '--template' : '--env') && !generate && !env && args[i+1] && !args[i+1].startsWith('-')) env = args[++i];
    else if (allowed.includes(arg)) continue;
    else if (arg.startsWith('-') || folder || !arg) return error('Invalid arguments. Try --help.');
    else folder = arg;
  }
  if ((demo && (write || folder || env)) || (html && json)) return error('Incompatible options. Try --help.');
  const root = resolve(folder || '.');
  let result;
  try { result = demo ? example() : scanTree(root,env,generate,docs); }
  catch { return error(docs ? 'Cannot read the source folder or template. Provide .env.example or use --template file (up to 1 MiB).' : 'Cannot read the source folder or environment file. Check paths, permissions and the 1 MiB limit.'); }
  if (generate) {
    for (const message of warnings(result)) console.error(message);
    const template = templateFor(result);
    if (write) {
      if (!template || !result.complete) return error('Skipped writing an empty or incomplete template. Review the preview.');
      try { writeFileSync(join(root,'.env.example'),template,{flag:'wx',mode:0o600}); }
      catch (err) { return error(err.code === 'EEXIST' ? '.env.example already exists. No changes made.' : 'Cannot create .env.example.'); }
      console.log('Created .env.example with ' + result.total + ' empty keys.');
    } else process.stdout.write(template);
    return template && result.complete ? 0 : 1;
  }
  console.log(html ? renderSnapshot(result) : json ? JSON.stringify(result) : textReport(result));
  return result.ok ? 0 : 1;
}
