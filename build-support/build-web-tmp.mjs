import {build} from 'esbuild';
import {resolve} from 'node:path';
const root='/downloads/ankapath-4.2-source/tree';
const out='/tmp/app-preview';
await build({
  entryPoints:{main:resolve(root,'web/src/main.tsx')},
  outdir:out, bundle:true, format:'iife', target:['chrome58'], minify:true,
  legalComments:'none',
  nodePaths:[resolve(root,'build-support/node_modules'), resolve(root,'web/node_modules')],
  loader:{'.png':'dataurl'},
  alias:{'@instinct/files':resolve(root,'build-support/OfflineUI.tsx')}
});
console.log('built main.js');
