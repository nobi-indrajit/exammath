// Checks every constant the Android build compares against the files it is given:
// the two asset pins and the approved-bank pin. A stale one of these fails the
// gradle build, not the JavaScript asserts, so it is checked here as well.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const here=dirname(fileURLToPath(import.meta.url));
const app=join(here,'..','android','app');
const assets=join(app,'src','main','assets','app');
const sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const gradle=readFileSync(join(app,'build.gradle.kts'),'utf8');

const want={
  approvedBankSha: sha(join(app,'approved-practice.json')),
  mainJs: sha(join(assets,'main.js')),
  mainCss: sha(join(assets,'main.css')),
  bank: sha(join(assets,'practice.json')),
};

const problems=[];
const pin=(name)=>{const m=new RegExp(`${name}\\s*=\\s*"([0-9a-f]{64})"`).exec(gradle);return m?m[1]:null;};
const approved=pin('approvedBankSha');
if(!approved)problems.push('build.gradle.kts: approvedBankSha pin not found');
else if(approved!==want.approvedBankSha)problems.push(`build.gradle.kts: approvedBankSha ${approved.slice(0,12)} but approved-practice.json is ${want.approvedBankSha.slice(0,12)}`);
const js=pin('mainJsSha')||pin('appMainJsSha');
const css=pin('mainCssSha')||pin('appMainCssSha');
if(js&&js!==want.mainJs)problems.push(`build.gradle.kts: main.js pin ${js.slice(0,12)} but the asset is ${want.mainJs.slice(0,12)}`);
if(css&&css!==want.mainCss)problems.push(`build.gradle.kts: main.css pin ${css.slice(0,12)} but the asset is ${want.mainCss.slice(0,12)}`);
if(want.bank!==want.approvedBankSha)problems.push(`approved-practice.json ${want.approvedBankSha.slice(0,12)} does not match the shipped bank ${want.bank.slice(0,12)}`);
// The build script carries its own copy of the approved bank hash and refuses to
// build an unapproved bank. A stale copy there fails the bundle, not the gradle
// build, so it is checked with the same weight.
const buildScript=readFileSync(join(here,'build-local.mjs'),'utf8');
const buildExpected=/const expected = '([0-9a-f]{64})'/.exec(buildScript);
if(!buildExpected)problems.push('build-local.mjs: approved bank constant not found');
else if(buildExpected[1]!==want.approvedBankSha)problems.push(`build-local.mjs: approved bank ${buildExpected[1].slice(0,12)} but approved-practice.json is ${want.approvedBankSha.slice(0,12)}`);
const vn=/versionName\s*=\s*"([^"]+)"/.exec(gradle), vc=/versionCode\s*=\s*(\d+)/.exec(gradle);
const ts=/APP_VERSION='([^']+)'/.exec(readFileSync(join(here,'..','web','src','AppVersion.ts'),'utf8'));
if(!vn||!vc||!ts)problems.push('version fields not found (gradle versionName/versionCode or AppVersion.ts)');
else if(vn[1]!==ts[1])problems.push(`version drift: gradle versionName "${vn[1]}" but AppVersion.ts "${ts[1]}"`);

if(problems.length){console.error('Gradle pin check failed:');for(const p of problems)console.error('  '+p);process.exit(1);}
console.log(`Gradle pins agree: approvedBank ${want.approvedBankSha.slice(0,12)}, main.js ${want.mainJs.slice(0,12)}, main.css ${want.mainCss.slice(0,12)}, version ${vn[1]} / ${vc[1]}`);
