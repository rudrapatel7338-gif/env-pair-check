// Optional maintainer step. Rebuild with the pinned tools described in CONTRIBUTING.md.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const license = readFileSync(require.resolve('@babel/parser/package.json').replace('package.json','LICENSE'),'utf8');
await build({
  stdin: { contents: "export { parse as parseSource } from '@babel/parser'", resolveDir:process.cwd() },
  platform:'browser', target:'es2020', format:'esm', bundle:true, minify:true,
  define:{'process.env.BABEL_TYPES_8_BREAKING':'false','process.env.BABEL_8_BREAKING':'false'},
  banner:{js:'/*! @babel/parser ' + require('@babel/parser/package.json').version + ' (MIT)\n' + license + '\n*/'},
  outfile:'parser.js'
});
