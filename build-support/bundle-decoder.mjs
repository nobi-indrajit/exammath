import {build} from 'esbuild';
await build({entryPoints:['decoder-entry.mjs'],bundle:true,platform:'node',format:'esm',outfile:'/tmp/decoder.bundle.mjs',nodePaths:['node_modules']});
