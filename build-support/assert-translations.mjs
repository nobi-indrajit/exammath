// Fails the build when a user-visible string has no Bengali entry, or when a
// dictionary value is still English text. Proved by planting a bad value and
// watching the build write no bundle at all.
//
// Seven rules:
//   1. every literal key passed to t('...') must exist in the Locale dictionary
//   2. every text('en','bn') call must carry Bengali script in its second argument
//   3. every dictionary value must contain Bengali script unless the key is listed
//      in ENGLISH_ONLY below, which is the only place English may be shown on the
//      Bengali side. A stale entry in that list is itself a failure.
//   4. every sentence-like literal handed to a status setter (setError, setStatus,
//      setFileStatus, setMessage) must exist in the dictionary, because those
//      strings reach the screen through t(state) rather than t('literal').
//   5. every copy('en','bn') call must carry Bengali in its second argument, and a
//      one-argument copy() is a failure: copy is the second bilingual helper and
//      never names a dictionary key, so nothing else would catch it.
//
// Interpolated keys - t(`...${x}...`) - cannot be checked statically, so they are
// counted and printed on every cut instead of being skipped in silence.
import {readFileSync,readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';

const ENGLISH_ONLY = new Set([]);

const src=resolve(process.argv[2]??'../web/src');
const locale=readFileSync(join(src,'Locale.tsx'),'utf8');
const bengali=/[\u0980-\u09FF]/;

// Every occurrence is checked, not just the last one for a key: the same chapter name can
// appear in two tables in this file, and an English value in either is still shown to him.
const pairs=[];
for(const m of locale.matchAll(/'((?:[^'\\]|\\.)*)'\s*:\s*'((?:[^'\\]|\\.)*)'/g))pairs.push([m[1],m[2]]);
for(const m of locale.matchAll(/"((?:[^"\\]|\\.)*)"\s*:\s*"((?:[^"\\]|\\.)*)"/g))pairs.push([m[1],m[2]]);
const dictionary=new Map(pairs);

const files=readdirSync(src).filter(f=>/\.(ts|tsx)$/.test(f)&&f!=='Locale.tsx');
const problems=[];
const interpolated=[];

for(const file of files){
 const text=readFileSync(join(src,file),'utf8');
 const lineOf=index=>text.slice(0,index).split('\n').length;
 for(const m of text.matchAll(/(?<![A-Za-z0-9_$.])t\(\s*'((?:[^'\\]|\\.)*)'\s*\)/g)){
  const key=m[1].replace(/\\'/g,"'");
  if(!dictionary.has(key))problems.push(`${file}:${lineOf(m.index)}: t('${key}') has no Bengali entry`);
 }
 for(const m of text.matchAll(/(?<![A-Za-z0-9_$.])t\(\s*"((?:[^"\\]|\\.)*)"\s*\)/g)){
  const key=m[1].replace(/\\"/g,'"');
  if(!dictionary.has(key))problems.push(`${file}:${lineOf(m.index)}: t("${key}") has no Bengali entry`);
 }
 // An interpolated call cannot be looked up in the dictionary, so it is only safe
 // when it carries a Bengali second argument. Bilingual ones are counted and
 // printed; single-argument ones fail, because they can only render English.
 for(const m of text.matchAll(/(?<![A-Za-z0-9_$.])(?:t|text)\(\s*`[^`]*\$\{[^`]*`\s*(,?)/g)){
  const rest=text.slice(m.index+m[0].length-1,m.index+m[0].length+220);
  const bilingual=m[1]===','&&/`[^`]*[\u0980-\u09FF][^`]*`/.test(rest.split('\n')[0]);
  const site=`${file}:${lineOf(m.index)}: ${m[0].replace(/\s+/g,' ').slice(0,90)}`;
  if(bilingual)interpolated.push(site);
  else problems.push(`${site} is interpolated and carries no Bengali second argument`);
 }
 // Rule 4: a state message is rendered through t(state), so a literal handed to a
 // status setter is a user-visible string even though t() never names it. Only
 // sentence-like literals are checked, so short state tokens stay out of this rule.
 for(const m of text.matchAll(/set(?:Error|FileStatus|Status|Message)\(([^;]{0,700})/g)){
  for(const lit of m[1].matchAll(/'((?:[^'\\]|\\.)*)'/g)){
   const key=lit[1].replace(/\\'/g,"'");
   if(!/\s/.test(key)||key.length<12)continue;
   if(bengali.test(key))continue;
   if(/^\s*,\s*'/.test(m[1].slice(lit.index+lit[0].length)))continue; // already a bilingual t(en,bn) pair
   if(!dictionary.has(key))problems.push(`${file}:${lineOf(m.index)}: status message '${key.slice(0,60)}' has no Bengali entry`);
  }
 }
 // Rule 5: copy('en','bn') is the other bilingual helper. A one-argument copy, or a
 // pair whose second argument has no Bengali, renders English on the Bengali side and
 // no other rule would see it, because copy() never names a dictionary key.
 for(const m of text.matchAll(/(?<![A-Za-z0-9_$.])copy\(\s*'((?:[^'\\]|\\.)*)'\s*(\)|,)/g)){
  if(m[2]===')'){problems.push(`${file}:${lineOf(m.index)}: copy() called with one argument`);continue;}
  const after=text.slice(m.index+m[0].length,m.index+m[0].length+400);
  const second=/'((?:[^'\\]|\\.)*)'/.exec(after);
  if(!second){problems.push(`${file}:${lineOf(m.index)}: copy() second argument is not a literal and could not be checked`);continue;}
  if(!bengali.test(second[1]))problems.push(`${file}:${lineOf(m.index)}: copy() second argument has no Bengali: ${second[1].slice(0,60)}`);
 }
 for(const m of text.matchAll(/(?<![A-Za-z0-9_$.])copy\(\s*`[^`]*`/g)){
  const after=text.slice(m.index,m.index+600);
  if(!bengali.test(after.split('\n')[0]))problems.push(`${file}:${lineOf(m.index)}: interpolated copy() carries no Bengali on the same statement`);
 }
 for(const m of text.matchAll(/(?<![A-Za-z0-9_$.])text\(\s*'(?:[^'\\]|\\.)*'\s*(,)?/g)){
  if(!m[1])problems.push(`${file}:${lineOf(m.index)}: text() called with one argument`);
 }
 for(const m of text.matchAll(/(?<![A-Za-z0-9_$.])text\(\s*'(?:[^'\\]|\\.)*'\s*,\s*(['"`])((?:[^'"`\\]|\\.)*)\1/g)){
  if(!bengali.test(m[2]))problems.push(`${file}:${lineOf(m.index)}: text() second argument has no Bengali: ${m[2].slice(0,60)}`);
 }
}

for(const [key,value] of pairs){
 if(bengali.test(value))continue;
 if(ENGLISH_ONLY.has(key))continue;
 problems.push(`Locale.tsx: dictionary value for '${key}' is English text (${JSON.stringify(value)}) and is not marked English-only`);
}
for(const key of ENGLISH_ONLY)if(!dictionary.has(key))problems.push(`Locale.tsx: ENGLISH_ONLY lists '${key}', which is no longer a dictionary key`);


// Rule 6: the native shell paints before React does, so any copy hardcoded in
// index.html is outside the dictionary and outside the selected language. The
// shell must carry no Bengali text at all (its <title> excepted) and the root
// element must be empty, so nothing can show in the wrong language on a cold start.
try{
 const shell=readFileSync(join(src,'..','..','android','app','src','main','assets','app','index.html'),'utf8');
 const withoutTitle=shell.replace(/<title>[^<]*<\/title>/g,'');
 if(bengali.test(withoutTitle))problems.push('index.html: the native shell carries Bengali text outside its title');
 const root=/<div id="root">([\s\S]*?)<\/div>/.exec(shell);
 if(root&&root[1].replace(/<[^>]*>/g,'').trim())problems.push('index.html: the root element carries boot copy; it must be empty');
}catch(e){problems.push(`index.html: could not be read for the shell-copy rule (${e.message})`)}

// Rule 7: a dictionary entry must carry both languages, and the two sides must be
// different languages. A Bengali value on the English side is how two chapter names
// shipped Bengali in English mode; nothing may map an English key to Bengali text
// outside the two dictionaries that the language switch actually reads.
try{
 const loc=readFileSync(join(src,'Locale.tsx'),'utf8');
 const beng=/[\u0980-\u09FF]/;
 const pairs=(body)=>{const out=[];const re=/'((?:[^'\\]|\\.)*)'\s*:\s*'((?:[^'\\]|\\.)*)'/g;let m;while((m=re.exec(body)))out.push([m[1],m[2]]);return out;};
 const grab=(name)=>{const i=loc.indexOf(`const ${name}:Record<string,string>=`);if(i<0)return null;const start=loc.indexOf('{',i);let depth=0,j=start;for(;j<loc.length;j++){if(loc[j]==='{')depth++;else if(loc[j]==='}'){depth--;if(!depth)break;}}return loc.slice(start+1,j);};
 const labelsBody=grab('labels');
 if(labelsBody===null)problems.push('Locale.tsx: the labels dictionary was not found');
 else{
  const entries=pairs(labelsBody);
  const bad=entries.filter(([k,v])=>!beng.test(v)||v===k);
  if(bad.length)problems.push(`Locale.tsx: ${bad.length} of ${entries.length} dictionary entries do not carry a Bengali value (${bad.slice(0,4).map(([k])=>k).join(', ')})`);
 }
 const mapNames=[...loc.matchAll(/const (\w+):Record<string,string>=/g)].map(m=>m[1]);
 for(const name of mapNames){
  if(name==='labels'||name==='bnChapters')continue;
  const body=grab(name)??'';
  const hit=pairs(body).filter(([,v])=>beng.test(v));
  if(hit.length)problems.push(`Locale.tsx: ${name} maps English keys to Bengali text (${hit.slice(0,3).map(([k])=>k).join(', ')}); the English branch must return its own text`);
 }
}catch(e){problems.push(`Locale.tsx: could not be read for the two-language rule (${e.message})`)}
if(problems.length){
 console.error(`Translation gate failed: ${problems.length} problem(s)`);
 for(const p of problems.slice(0,40))console.error('  '+p);
 if(problems.length>40)console.error(`  ...and ${problems.length-40} more`);
 process.exit(1);
}
console.log(`Translation gate: ${dictionary.size} keys, all values Bengali or marked English-only, no untranslated literal in ${files.length} files`);
console.log(`Translation gate: ${interpolated.length} interpolated key call site(s) cannot be checked statically${interpolated.length?':' : '.'}`);
for(const line of interpolated)console.log('  '+line);
