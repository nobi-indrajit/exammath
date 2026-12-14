import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const [js,jh,css,ch]=process.argv.slice(2);
for(const [path,wanted] of [[js,jh],[css,ch]]){const got=createHash('sha256').update(readFileSync(path)).digest('hex');if(got!==wanted)throw Error(`Feature asset mismatch: ${path}`);console.log(`Verified ${path}: ${got}`);}
