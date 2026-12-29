import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, readFileSync, symlinkSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { discover, createScan, templateFor, example, limits } from './scanner.js';
import { renderSnapshot } from './scan-cli.js';

function fixture(t) {
  const cwd=mkdtempSync(join(tmpdir(),'env-pair-check-'));
  t.after(()=>rmSync(cwd,{recursive:true,force:true}));
  const put=(path,data)=>writeFileSync(join(cwd,path),data);
  const run=(...args)=>spawnSync(process.execPath,[fileURLToPath(new URL('check.js',import.meta.url)),...args],{cwd,encoding:'utf8'});
  return { cwd, put, run };
}

test('JSX, TypeScript, optional chaining, quoted keys and destructuring aliases',()=>{
  const text = [
    'const port: number = Number(process.env.PORT ?? 3000);',
    "const {API_URL: api, TIMEOUT = 5} = process.env;",
    "const input = import.meta.env['VITE_URL'];",
    'const component = <h1>{process.env?.TITLE}</h1>;',
    "const target = process['env']['APP_HOST'];"
  ].join('\n');
  const data = discover('app.tsx',text);
  assert.deepEqual(data.hits.map(r=>r.key),['PORT','API_URL','TIMEOUT','VITE_URL','TITLE','APP_HOST']);
  assert.deepEqual(data.hits.filter(r=>r.fallback).map(r=>r.key),['PORT','TIMEOUT']);
});

test('ignores comments, strings, regexes, built-ins and write-only references',()=>{
  const text = [
    '// process.env.COMMENT', '/* import.meta.env.COMMENT */',
    "const fake='process.env.FAKE';", 'const pattern=/process.env.REGEX/;',
    'process.env.A = "hello"; delete process.env.B;',
    'console.log(import.meta.env.DEV, import.meta.env.MODE);',
    'const a = `hello ${process.env.REAL}`;'
  ].join('\n');
  assert.deepEqual(discover('app.js',text).hits.map(h=>h.key),['REAL']);
});

test('static references are deduplicated while preserving source locations',()=>{
  const s=createScan();
  s.add('app.js','process.env.A; process.env.A;\nprocess.env.A;');
  s.add('b.ts','const y=process.env.A');
  const result=s.finish('A=0');
  assert.equal(result.total,1);
  assert.equal(result.score,100);
  assert.equal(result.ok,true);
  assert.deepEqual(result.entries[0].locations.map(l=>l.line),[1,2,1]);
});

test('coverage is transparent, a public name warning is independent',()=>{
  const sample=example();
  assert.equal(sample.score,67);
  assert.equal(sample.ready,4);
  assert.equal(sample.total,6);
  assert.equal(sample.entries.filter(i=>i.review).length,1);
  assert.ok(!sample.ok);
  const s=createScan();
  s.add('web.js','import.meta.env.VITE_SECRET');
  const result=s.finish('VITE_SECRET=example');
  assert.equal(result.score,100);
  assert.equal(result.ok,false);
});

test('malformed sources and computed keys are reported without printing text',()=>{
  const s=createScan();
  s.add('bad.ts','const SAMPLE_HIDDEN = ;');
  s.add('config.js','console.log(process.env[SAMPLE_HIDDEN])');
  const r=s.finish();
  assert.equal(r.complete,false);
  assert.equal(r.notes.length,2);
  assert.equal(r.score,null);
  assert.doesNotMatch(JSON.stringify(r),/SAMPLE_HIDDEN/);
});

test('offline reports safely encode filenames, including closing tags',()=>{
  const s=createScan();
  s.add('x</script><script>bad()</script>.js','process.env.PORT');
  const output=renderSnapshot(s.finish('PORT=1234'));
  assert.doesNotMatch(output,/<script>bad\(\)/);
  assert.match(output,/\\u003c/);
});

test('JSON contains the correct rows with secrets and absolute paths omitted',t=>{
  const {cwd,put,run}=fixture(t);
  put('server.js',"throw Error('NEVER_LEAK');\nconst {A,B,C}=process.env;");
  put('.env','A=NEVER_LEAK\nB=');
  for (const args of [['scan'],['scan','--json'],['scan','--html'],['generate']]) {
    const r=run(...args);
    assert.equal(r.status,args[0]==='generate'?0:1);
    assert.doesNotMatch(r.stdout+r.stderr,/NEVER_LEAK/);
    assert.ok(!(r.stdout+r.stderr).includes(cwd));
    if (args[1]==='--json') {
      const o=JSON.parse(r.stdout);
      assert.equal(o.score,33);
      assert.deepEqual(o.entries.map(e=>e.status),['set','blank','missing']);
    }
  }
});

test('preview is read-only, --write creates once and never overwrites',t=>{
  const {cwd,put,run}=fixture(t);
  put('app.js','process.env.X; process.env.Y;');
  const example=join(cwd,'.env.example');
  assert.equal(run('generate').stdout,'X=\nY=\n');
  assert.equal(existsSync(example),false);
  assert.equal(run('generate','--write').status,0);
  assert.equal(readFileSync(example,'utf8'),'X=\nY=\n');
  put('.env.example','# original');
  assert.equal(run('generate','--write').status,2);
  assert.equal(readFileSync(example,'utf8'),'# original');
  assert.equal(existsSync(join(cwd,'.env')),false);
});

test('skips ignored folders, hidden files, declaration files and symlinks',t=>{
  const {cwd,put,run}=fixture(t);
  for (const dir of ['node_modules','dist','.git']) {
    mkdirSync(join(cwd,dir));put(dir+'/demo.js','process.env.BAD');
  }
  put('app.d.ts','process.env.BAD');put('.hidden.js','process.env.BAD');
  if (process.platform!=='win32') symlinkSync(join(cwd,'.hidden.js'),join(cwd,'link.js'));
  put('app.mjs','process.env.OK');
  assert.equal(run('generate').stdout,'OK=\n');
});

test('malformed settings suppress the score and partial scans cannot write',t=>{
  const {put,run,cwd}=fixture(t);
  put('app.js','process.env.APP');put('.env','APP=a\nAPP=b');
  const r=JSON.parse(run('scan','--json').stdout);
  assert.equal(r.score,null);
  assert.equal(r.issues[0].type,'duplicate');
  put('large.js',' '.repeat(limits.bytes+1));
  assert.equal(run('generate','--write').status,2);
  assert.ok(!existsSync(join(cwd,'.env.example')));
});

test('explicit paths, bad flags and demo cannot write unexpectedly',t=>{
  const {put,run,cwd}=fixture(t);
  mkdirSync(join(cwd,'src'));put('src/app.cjs','process.env.PORT');
  put('local.config','PORT=0');
  assert.equal(run('scan','src','--env','local.config').status,0);
  for (const args of [['scan','--html','--json'],['scan','--env','absent'],['generate','--demo','--write'],['scan','--write']]) {
    assert.equal(run(...args).status,2);
  }
  assert.doesNotMatch(templateFor(example()),/sample/);
});

import { challenges } from './challenges.js';

test('challenges each have exactly one working fix using the real parser',()=>{
  assert.equal(new Set(challenges.map(c=>c.id)).size,challenges.length);
  for (const c of challenges) {
    assert.match(c.id,/^[a-z0-9-]+$/);
    assert.equal(c.choices.length,3);
    assert.equal(new Set(c.choices).size,3);
    assert.ok(c.template.endsWith('\n'));
    const s=createScan();
    s.add(c.path,c.source);
    const start=s.finish(c.template,true);
    assert.equal(start.complete,true);
    assert.equal(start.total-start.ready,1);
    assert.equal(c.choices.filter(k=>s.finish(c.template+k+'=\n',true).ok).length,1);
  }
});

test('docs accepts blank and extra keys without loading the real .env',t=>{
  const {put,run}=fixture(t);
  put('app.ts','process.env.REQUIRED; process.env.PORT ?? 3000;');
  put('.env','invalid real configuration');
  put('.env.example','REQUIRED=\nPORT=\nEXTRA=unused\n');
  assert.equal(run('docs').status,0);
  const r=JSON.parse(run('docs','--json').stdout);
  assert.equal(r.score,100);
  assert.equal(r.mode,'docs');
  assert.equal(r.entries[0].status,'documented');
  assert.equal(run('scan','--env','.env.example').status,1);
});

test('docs reports missing names with locations and redacts defaults',t=>{
  const {put,run}=fixture(t);
  put('app.ts','process.env.PORT;\nprocess.env.ORDERS_DB;');
  put('.env.example','PORT=DO_NOT_LOG');
  const result=run('docs');
  assert.equal(result.status,1);
  assert.match(result.stdout,/ORDERS_DB=.*app.ts:2/);
  assert.doesNotMatch(result.stdout+result.stderr+run('docs','--json').stdout,/DO_NOT_LOG/);
});

test('docs rejects incomplete, ambiguous or empty scans',t=>{
  const {put,run}=fixture(t);
  put('app.ts','process.env[name];process.env.DATA;');
  put('.env.example','DATA=\n');
  assert.equal(run('docs').status,1);
  put('app.ts','process.env.DATA;');
  for (const template of ['DATA=\nDATA=','DATA=\nbad input']) {
    put('.env.example',template);
    assert.equal(run('docs').status,1);
  }
  put('.env.example','DATA=');put('app.ts','const n=2;');
  assert.equal(run('docs').status,1);
});

test('docs supports separate source and template paths, rejects invalid arguments',t=>{
  const {put,run,cwd}=fixture(t);
  mkdirSync(join(cwd,'src'));put('src/app.jsx','process.env.NEXT_PUBLIC_API_TOKEN;');
  put('sample','NEXT_PUBLIC_API_TOKEN=');
  const good=run('docs','src','--template','sample','--json');
  assert.equal(good.status,0);
  assert.equal(JSON.parse(good.stdout).entries[0].review,true);
  for (const a of [[],['--env','sample'],['--template'],['--write'],['--demo'],['--html']])
    assert.equal(run('docs',...a).status,2);
});
