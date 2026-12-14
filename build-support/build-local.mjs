// Path-adapted copy of build-review.mjs for this checkout. Same entry, same
// format, same inline bank shape, same single-bank-import assertion.
import {build} from 'esbuild';
import {readFileSync, realpathSync, mkdirSync, writeFileSync} from 'node:fs';
import {resolve, dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';

const root = resolve(process.argv[2] || '..');
const out = resolve(process.argv[3] || '/tmp/ankapath-build');
const expected = '15306b662a1cffc3a1e1d605c951f6fe76ce72e5166a6f5b593e9e98dd3947a3';

const source = resolve(root, 'web/src/practice.json');
const entry = resolve(root, 'web/src/main.tsx');
mkdirSync(out, {recursive: true});

// A user-visible string with no Bengali entry fails the build, the same way an
// unapproved bank does. Proved by planting an untranslated key and watching this refuse.
execFileSync(process.execPath, [resolve(dirname(new URL(import.meta.url).pathname), 'assert-translations.mjs'), resolve(root, 'web/src')], {stdio: 'inherit'});

const raw = readFileSync(source);
const got = createHash('sha256').update(raw).digest('hex');
if (got !== expected) throw Error(`Unapproved bank ${got}`);
writeFileSync(resolve(out, 'practice.json'), raw);

let loaded = 0;
await build({
  entryPoints: {main: entry},
  outdir: out,
  bundle: true,
  format: 'iife',
  target: ['chrome58'],
  minify: true,
  legalComments: 'external',
  nodePaths: [resolve('node_modules'), resolve(root, 'node_modules')],
  loader: {'.png': 'dataurl'},
  alias: {'@instinct/files': resolve('OfflineUI.tsx')},
  plugins: [{
    name: 'exact-approved-bank',
    setup(api) {
      api.onLoad({filter: /\/practice\.json$/}, args => {
        if (realpathSync(args.path) !== realpathSync(source)) throw Error('Unexpected practice source');
        loaded++;
        const actual = readFileSync(args.path);
        if (!actual.equals(raw)) throw Error('Practice source changed');
        return {loader: 'js', contents: `export default JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(${JSON.stringify('AnkapathBankV1:' + actual.toString('base64'))}.slice(15)),x=>x.charCodeAt(0))));`};
      });
    }
  }]
});
if (loaded !== 1) throw Error(`Expected exactly one bank import, found ${loaded}`);
console.log(execFileSync(process.execPath, [resolve('assert-ankapath-bank.mjs'), source, resolve(out, 'main.js'), resolve(out, 'practice.json'), expected], {encoding: 'utf8'}).trim());
