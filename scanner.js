import { parseSource } from './parser.js';
import { parse } from './compare.js';

export const ignored = new Set(['node_modules','dist','coverage','build','vendor','out','target','bower_components']);
export const sourceFile = name => /\.(?:[cm]?[jt]s|[jt]sx)$/i.test(name) &&
  !/(?:\.d\.[cm]?ts|\.min\.js|\.bundle\.js)$/i.test(name);
export const limits = { files: 1500, bytes: 1024 * 1024, total: 25 * 1024 * 1024 };
const member = n => n?.type === 'MemberExpression' || n?.type === 'OptionalMemberExpression';
const prop = n => !n.computed && n.property?.type === 'Identifier' ? n.property.name :
  n.property?.type === 'StringLiteral' ? n.property.value : null;
function envKind(n) {
  if (!member(n) || prop(n) !== 'env') return;
  if (n.object.type === 'Identifier' && n.object.name === 'process') return 'node';
  if (n.object.type === 'MetaProperty' && n.object.meta.name === 'import' && n.object.property.name === 'meta') return 'vite';
}
const builtIns = new Set(['DEV','PROD','SSR','MODE','BASE_URL']);
const validKey = /^[a-zA-Z_][a-zA-Z_0-9]*$/;
const sensitive = key => /^(VITE_|REACT_APP_|NEXT_PUBLIC_|NUXT_PUBLIC_|PUBLIC_)/.test(key) &&
  /_(TOKEN|PASSWORD|PASSWD|SECRET|API_KEY|PRIVATE_KEY|DATABASE_URL|MONGO_URI|DB_URI)(_|$)/i.test(key);
const safePath = path => path.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,'?');

export function discover(file, source) {
  const plugins = ['decorators-legacy','importAttributes'];
  if (/\.[cm]?tsx?$/i.test(file)) plugins.push('typescript');
  if (!/\.[cm]?ts$/i.test(file)) plugins.push('jsx');
  const root = parseSource(source, {sourceType:'unambiguous', plugins, allowReturnOutsideFunction:true, attachComment:false});
  const hits = [], unresolved = [];
  function add(kind, key, n, fallback = false) {
    const line = n.loc.start.line;
    if (!key || !validKey.test(key)) { unresolved.push(line); return; }
    if (kind === 'vite' && builtIns.has(key)) return;
    hits.push({key,line,fallback});
  }
  const stack = [[root.program,null]];
  while (stack.length) {
    const [n, parent] = stack.pop();
    const kind = member(n) && envKind(n.object);
    if (kind) {
      const writeOnly = (parent?.type === 'AssignmentExpression' && parent.left === n && parent.operator === '=') ||
        (parent?.type === 'UnaryExpression' && parent.operator === 'delete');
      const fallback = parent?.type === 'LogicalExpression' && parent.left === n && ['??','||'].includes(parent.operator);
      if (!writeOnly) add(kind, prop(n), n, fallback);
    }
    if (n.type === 'VariableDeclarator' || n.type === 'AssignmentExpression') {
      const target = n.id ?? n.left;
      const type = envKind(n.init ?? n.right);
      if (type && target.type === 'ObjectPattern') {
        for (const field of target.properties) {
          if (field.type === 'RestElement') { unresolved.push(field.loc.start.line); continue; }
          const key = field.key.type === 'StringLiteral' ? field.key.value : !field.computed && field.key.name;
          add(type,key,field,field.value.type === 'AssignmentPattern');
        }
      } else if (type) unresolved.push(n.loc.start.line);
    }
    for (const value of Object.values(n)) {
      if (Array.isArray(value)) {
        for (const child of value) if (child?.type) stack.push([child,n]);
      } else if (value?.type && typeof value.type === 'string') stack.push([value,n]);
    }
  }
  return { hits:hits.sort((a,b)=>a.line-b.line), unresolved:[...new Set(unresolved)].sort((a,b)=>a-b) };
}

export function createScan() {
  const keys = new Map(), notes = [];
  let files = 0;
  function skip(path, reason, line) {
    notes.push({file:safePath(path),reason,line});
  }
  function add(path, text) {
    let found;
    try { found = discover(path,text); }
    catch (err) { skip(path,'Could not parse source',err.loc?.line); return; }
    files++;
    for (const line of found.unresolved) skip(path,'Dynamic or indirect reference',line);
    for (const {key,line,fallback} of found.hits) {
      if (!keys.has(key)) keys.set(key,{key, review:sensitive(key), fallback:true, locations:[]});
      const row = keys.get(key);
      row.fallback &&= fallback;
      const last = row.locations.at(-1);
      const file = safePath(path);
      if (last?.file !== file || last?.line !== line) row.locations.push({file,line});
    }
  }
  function finish(envText, documentation = false) {
    const env = parse(envText ?? '', 'env');
    const issues = env.issues.map(({type,line})=>({ type,line }));
    const entries = [...keys.values()].sort((a,b)=>a.key.localeCompare(b.key)).map(row => {
      const setting = env.keys.get(row.key);
      const status = !setting ? 'missing' : documentation ? 'documented' : setting.empty ? 'blank' : 'set';
      return {...row,status};
    });
    const ready = entries.filter(e=>e.status === (documentation ? 'documented' : 'set')).length;
    const total = entries.length;
    const complete = !notes.length && !issues.length && files > 0;
    const score = total && !issues.length ? Math.round(100*ready/total) : null;
    const ok = complete && total > 0 && ready === total && (documentation || !entries.some(e=>e.review));
    return {...(documentation ? {mode:'docs'} : {}), ok, files, total, ready, score, complete, hasEnv:envText !== undefined, entries, notes, issues};
  }
  return {add, skip, finish};
}

export function templateFor(result) {
  return result.entries.map(({key})=>key+'=\n').join('');
}
export function example() {
  const s = createScan();
  s.add('server/app.ts', 'const port = process.env.PORT ?? 3000;\nconst db = process.env.MONGO_URI;\nconst { JWT_SECRET } = process.env;');
  s.add('web/client.tsx', 'const api = import.meta.env.VITE_API_URL;\nconst token = import.meta.env.VITE_API_TOKEN;');
  s.add('server/cache.js', 'const url = process.env["REDIS_URL"];\nconst db = process.env.MONGO_URI;');
  return s.finish('PORT=3000\nMONGO_URI=sample\nJWT_SECRET=\nVITE_API_URL=sample\nVITE_API_TOKEN=sample');
}
