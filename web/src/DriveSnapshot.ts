import {isSlot,packAnswers,packSkips,storageShard,type Slot} from './PracticeNavigation';
export type SavedLevel={answers:Record<string,Slot>;cursor:string;done:boolean};
export type PortableStudy={levels:Record<string,SavedLevel>;skipped:string[];streakFreezes:number[];goals:{exams:{id:string;date:string}[];dailyTarget:number|null};preferences:{sounds:boolean;vibration:boolean;reminders:boolean;reducedMotion:boolean}};
export const record=(v:unknown):v is Record<string,unknown>=>typeof v==='object'&&v!==null&&!Array.isArray(v);
export const natural=(v:unknown,max:number):v is number=>Number.isSafeInteger(v)&&Number(v)>=0&&Number(v)<=max;
const exact=(x:Record<string,unknown>,keys:string[])=>Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export function decodePortable(v:unknown,known:(id:string)=>boolean, levelIds?:(key:string)=>Set<string>|undefined):PortableStudy|null{
 if(!record(v)||!exact(v,['levels','skipped','streakFreezes','goals','preferences'])||!record(v.levels)||Object.keys(v.levels).length>160)return null;
 if(!Array.isArray(v.skipped)||v.skipped.length>10000||new Set(v.skipped).size!==v.skipped.length||!v.skipped.every(x=>typeof x==='string'&&known(x)))return null;
 if(!Array.isArray(v.streakFreezes)||v.streakFreezes.length>2||new Set(v.streakFreezes).size!==v.streakFreezes.length||!v.streakFreezes.every(x=>natural(x,100000)&&x>=18000))return null;
 const g=v.goals;if(!record(g)||!exact(g,['exams','dailyTarget'])||!(g.dailyTarget===null||natural(g.dailyTarget,9999)&&g.dailyTarget>0)||!Array.isArray(g.exams)||g.exams.length>10)return null;
 if(!g.exams.every(x=>record(x)&&exact(x,['id','date'])&&typeof x.id==='string'&&/^[a-z0-9_-]{1,40}$/i.test(x.id)&&typeof x.date==='string'&&/^\d{4}-\d\d-\d\d$/.test(x.date)&&Number.isFinite(Date.parse(x.date+'T00:00:00Z'))&&new Date(x.date+'T00:00:00Z').toISOString().slice(0,10)===x.date)||new Set(g.exams.map(x=>x.id)).size!==g.exams.length)return null;
 if(!record(v.preferences)||!exact(v.preferences,['sounds','vibration','reminders','reducedMotion'])||Object.values(v.preferences).some(x=>typeof x!=='boolean'))return null;
 let count=0;
 for(const [key,p] of Object.entries(v.levels)){
  let parts:unknown;try{parts=JSON.parse(key);}catch{return null;}
  if(!Array.isArray(parts)||parts.length!==2||typeof parts[0]!=='string'||!parts[0]||parts[0].length>96||!['Beginner','Easy','Medium','Hard','Expert'].includes(parts[1]))return null;
  const ids=levelIds?.(key);if(levelIds&&!ids)return null;
  const belongs=(id:string)=>known(id)&&(!ids||ids.has(id));
  if(!record(p)||!exact(p,['answers','cursor','done'])||!record(p.answers)||typeof p.done!=='boolean'||typeof p.cursor!=='string'||(p.cursor!==''&&!belongs(p.cursor))||!Object.entries(p.answers).every(([id,slot])=>belongs(id)&&isSlot(slot)))return null;
  count+=Object.keys(p.answers).length;if(count>10000)return null;
 }
 return v as PortableStudy;
}
export function portableWrites(p:PortableStudy,keyOf:(id:string)=>string,activeKey:(key:string)=>string){
 const attempts:Record<string,{answers:string;cursor:string;done:boolean}>[]=[{},{},{},{}],skips:string[][]=[[],[],[],[]];
 for(const [key,level] of Object.entries(p.levels)){
  const k=activeKey(key);attempts[storageShard(k)][k]={answers:packAnswers(Object.fromEntries(Object.entries(level.answers).map(([id,slot])=>[keyOf(id),slot]))),cursor:level.cursor?keyOf(level.cursor):'',done:level.done};
 }
 for(const id of p.skipped){const k=keyOf(id);skips[storageShard(k)].push(k);}
 return Object.fromEntries([
  ...attempts.map((v,i)=>[`practice-attempts-id${i}.v1`,v] as const),...skips.map((v,i)=>[`practice-skipped-id${i}.v1`,packSkips(v)] as const),
  ['chapter-progress-normalized.v1',{}],['chapter-progress-order1.v1',{}],['streak-freezes.v1',p.streakFreezes],['study-goals.v1',p.goals],['practice-feedback-audio.v1',p.preferences.sounds],['practice-haptics.v1',p.preferences.vibration],['review-reminders.v1',p.preferences.reminders],['motion-reduced.v1',p.preferences.reducedMotion]
 ]);
}
export function checkedRestore(storage:Storage, values:Record<string,unknown|null>){
 const keys=Object.keys(values);const before=new Map<string,string|null>();
 try{
  for(const k of keys)before.set(k,storage.getItem('exammath.'+k));
  for(const [k,v] of Object.entries(values)){const key='exammath.'+k;const data=JSON.stringify(v);storage.setItem(key,data);if(storage.getItem(key)!==data)throw Error('Write failed');}
  return true;
 }catch{
  for(const [k,old] of before){try{if(old===null)storage.removeItem('exammath.'+k);else storage.setItem('exammath.'+k,old);}catch{/* Caller reports failure, does not acknowledge Drive. */}}
  return false;
 }
}

/** Per-chapter study time is a record, so a restore adds the two sides instead of letting the
 * incoming copy replace a larger local total. Only positive finite values are kept. */
export function mergeChapterTime(local:unknown,incoming:unknown):Record<string,number>{
 const out:Record<string,number>={};
 for(const source of [local,incoming]){
  if(!source||typeof source!=='object'||Array.isArray(source))continue;
  for(const [chapter,value] of Object.entries(source as Record<string,unknown>)){
   const ms=Number(value);if(!Number.isFinite(ms)||ms<=0)continue;
   out[chapter]=Math.round((out[chapter]??0)+ms);
  }
 }
 return out;
}

/** Dedicated offline app origin. Raw storage values remain JSON/text exactly as written. */
const deviceOnly=(key:string)=>/^(?:ai-key\.v1|exammath\.(?:drive-restore-transaction\.v1|focus-session\.v1|active-mock-test\.v1|timed-session[^ ]*))$/.test(key)||/(?:^|[.:_-])(?:password|apikey|api-key|secret|credential|oauth|access-token|refresh-token)(?:[.:_-]|$)/i.test(key);
const portableKey=(key:string)=>/^[a-zA-Z][a-zA-Z0-9._:-]{0,119}$/.test(key)&&!deviceOnly(key);
export function readPortableStorage(storage:Storage):Record<string,string>{
 const out:Record<string,string>={};for(let i=0;i<storage.length;i++){const key=storage.key(i);if(!key||!portableKey(key))continue;const value=storage.getItem(key);if(value!==null)out[key]=value;}
 return Object.fromEntries(Object.entries(out).sort(([a],[b])=>a.localeCompare(b)));
}
function validStored(key:string,value:string){
 if(value.length>256*1024)return false;
 if(!key.startsWith('exammath.'))return true;
 let parsed:unknown;try{parsed=JSON.parse(value);}catch{return false;}
 if(/(?:flags|flagged|slow-questions|notes|personal-best|weekly-mock-scores|streak-freezes|last-wrong-options)\.v1$/.test(key))return Array.isArray(parsed);
 if(/(?:study-goals|feature-switches|chapter-progress-normalized|chapter-progress-order1|ai-attempts-id|practice-attempts-id[0-3])\.v1$/.test(key))return record(parsed);
 return true;
}
export function decodePortableStorage(data:unknown):Record<string,string>|null{
 if(!record(data)||Object.keys(data).length>300||!Object.entries(data).every(([key,value])=>portableKey(key)&&typeof value==='string'&&validStored(key,value)))return null;
 if(new TextEncoder().encode(JSON.stringify(data)).length>1500*1024)return null;
 return data as Record<string,string>;
}
const restoreJournal='exammath.drive-restore-transaction.v1';
export function restorePortableStorage(storage:Storage,next:Record<string,string>){
 const prev=readPortableStorage(storage);
 const set=(state:Record<string,string>)=>{for(const k of Object.keys(readPortableStorage(storage)))if(!Object.hasOwn(state,k))storage.removeItem(k);for(const [k,v] of Object.entries(state))storage.setItem(k,v);};
 try{storage.setItem(restoreJournal,JSON.stringify(prev));set(next);const got=readPortableStorage(storage);if(Object.entries(next).some(([k,v])=>got[k]!==v)||Object.keys(got).length!==Object.keys(next).length)throw Error('Unverified restore');storage.removeItem(restoreJournal);return true;}
 catch{try{set(prev);storage.removeItem(restoreJournal);}catch{/* journal is retained for startup recovery */}return false;}
}
export function recoverPortableRestore(storage:Storage){
 const pending=storage.getItem(restoreJournal);if(pending===null)return;
 try{const prev=decodePortableStorage(JSON.parse(pending));if(!prev)return;for(const key of Object.keys(readPortableStorage(storage)))if(!Object.hasOwn(prev,key))storage.removeItem(key);for(const [k,v] of Object.entries(prev))storage.setItem(k,v);storage.removeItem(restoreJournal);}catch{/* Keep journal for manual recovery. */}
}
