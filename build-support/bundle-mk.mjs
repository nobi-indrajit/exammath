import {build} from 'esbuild';
await build({entryPoints:['mkcode-entry.mjs'],bundle:true,platform:'node',format:'esm',outfile:'/tmp/mkcode.bundle.mjs',nodePaths:['node_modules']});
