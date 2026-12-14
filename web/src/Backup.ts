import {decodePortable,decodePortableStorage,type PortableStudy} from './DriveSnapshot';
import {decodeTags,type ErrorTag} from './ErrorTagStore';
import type {SavedMistakes} from './Mistakes';
import type {Ladder} from './Revision';
import type {DailyLog} from './DailyStats';
import type {ChapterLog} from './StudyPlan';
import type {Score} from './Study';
import {alignDistractors,type DistractorLog,type DistractorRow} from './Distractors';
import type {Lang,Options} from './Locale';
export const BACKUP_LIMIT=2*1024*1024;
export type BackupData={language:Lang;appearance:'light'|'dark'|'system';font:'regular'|'large'|'largest';settings:Options;totalMs:number;daily:DailyLog;chapters:ChapterLog;bookmarks:SavedMistakes;mistakes:SavedMistakes;history:Score[];ladder:Ladder;distractors?:DistractorLog;errorTags?:ErrorTag[];portable?:PortableStudy;deviceState?:Record<string,string>};
export const encodeBackup=({errorTags,portable,deviceState,...data}:BackupData)=>JSON.stringify({format:'ExamAtlas',version:portable?2:1,data,...(portable?{portable,deviceState}:{} ),...(errorTags?.length?{errorTags}:{})});
const bytes=(v:string)=>new TextEncoder().encode(v).length;
const isRecord=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const number=(v:unknown,low=0,high=Number.MAX_SAFE_INTEGER):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=low&&v<=high;
const bounded=(v:unknown,max:number)=>bytes(JSON.stringify(v)??'')<=max;
const fields=(value:Record<string,unknown>,allowed:string[])=>Object.keys(value).every(k=>allowed.includes(k))&&allowed.every(k=>Object.hasOwn(value,k));
export function decodeBackup(code:string,currentOptions:Options,knownPast:Set<string>,knownChapters:Set<string>,knownIds:{get:(id:string)=>{answer:number}|undefined}):{ok:true;data:BackupData}|{ok:false;why:'size'|'invalid'|'version'}{
 const fail=(why:'size'|'invalid'|'version')=>({ok:false as const,why});
 if(!code.trim()||bytes(code)>BACKUP_LIMIT)return fail(code.trim()?'size':'invalid');
 let v:unknown;try{v=JSON.parse(code);}catch{return fail('invalid');}
 if(!isRecord(v)||v.format!=='ExamAtlas')return fail('invalid');if(v.version!==1&&v.version!==2)return fail('version');
 const portable=v.version===2?decodePortable(v.portable,id=>knownIds.get(id)!==undefined):undefined;if(v.version===2&&!portable)return fail('invalid');
 const deviceState=v.version===2?decodePortableStorage(v.deviceState):undefined;if(v.version===2&&!deviceState)return fail('invalid');
 const d=v.data;
 if(!isRecord(d)||!fields(d,['language','appearance','font','settings','totalMs','daily','chapters','bookmarks','mistakes','history','ladder',...(Object.hasOwn(d,'distractors')?['distractors']:[])]))return fail('invalid');
 if(!['en','bn'].includes(d.language as string)||!['light','dark','system'].includes(d.appearance as string)||!['regular','large','largest'].includes(d.font as string)||!number(d.totalMs))return fail('invalid');
 if(!isRecord(d.settings)||Object.values(d.settings).some(x=>typeof x!=='boolean')||!bounded(d.settings,2048))return fail('invalid');
 const saved=(s:unknown)=>isRecord(s)&&fields(s,['generated','past'])&&typeof s.generated==='string'&&/^[0-9a-f]{0,2624}$/.test(s.generated)&&Array.isArray(s.past)&&s.past.length===new Set(s.past).size&&s.past.every(id=>typeof id==='string'&&(knownPast.has(id)||knownIds.get(id)!==undefined))&&bounded(s,16384);
 if(!saved(d.bookmarks)||!saved(d.mistakes))return fail('invalid');
 const sortedDays=(rows:unknown[],count:number)=>rows.length<=count&&rows.every((x,j)=>Array.isArray(x)&&number(x[0],18000,100000)&&(!j||rows[j-1] instanceof Array&&x[0]>rows[j-1][0]));
 if(!Array.isArray(d.daily)||!sortedDays(d.daily,366)||!d.daily.every(x=>x.length===4&&number(x[1],0,1e8)&&number(x[2],0,x[1])&&number(x[3],0,86400000))||!bounded(d.daily,16384))return fail('invalid');
 if(!Array.isArray(d.chapters)||!sortedDays(d.chapters,14)||!d.chapters.every(x=>x.length===2&&isRecord(x[1])&&Object.entries(x[1]).every(([k,y])=>knownChapters.has(k)&&Array.isArray(y)&&y.length===2&&number(y[0],1,1e8)&&number(y[1],0,y[0])))||!bounded(d.chapters,16384))return fail('invalid');
 if(!Array.isArray(d.history)||d.history.length>100||!d.history.every(x=>isRecord(x)&&Object.keys(x).every(k=>['when','kind','right','total','seconds'].includes(k))&&['practice','test'].includes(x.kind as string)&&number(x.when,1,8640000000000000)&&number(x.total,1,10000)&&number(x.right,0,x.total)&&(x.seconds===undefined||number(x.seconds,0,86400)))||!bounded(d.history,16384))return fail('invalid');
 let distractors:DistractorLog|undefined;
 if(Object.hasOwn(d,'distractors')){
  if(!Array.isArray(d.distractors)||d.distractors.length>200)return fail('invalid');
  const kept:DistractorLog=[];const seen=new Set<string>();let dropped=0;
  for(const x of d.distractors as unknown[]){
   if(!Array.isArray(x)||(x.length!==6&&x.length!==7)){dropped++;continue;}
   const id=x[0];
   if(typeof id!=='string'||seen.has(id)){dropped++;continue;}
   const known=knownIds.get(id) as {answer:number;options?:string[]}|undefined;
   if(!known){dropped++;continue;}
   const counts=x.slice(1,5);
   if(!counts.every(n=>number(n,0,99999))||!number(x[5],1,999999)||counts.reduce((a:number,b:number)=>a+b,0)>x[5]){dropped++;continue;}
   let row:DistractorRow|undefined;
   if(x.length===7){
    const saved=x[6];
    if(!Array.isArray(saved)||saved.length!==4||!saved.every(v=>typeof v==='string')){dropped++;continue;}
    row=alignDistractors([id,counts[0],counts[1],counts[2],counts[3],x[5],saved as string[]],known.options);
   }else if(counts[known.answer]===0){
    row=[id,counts[0],counts[1],counts[2],counts[3],x[5]];
   }
   if(!row||row[1+known.answer]!==0){dropped++;continue;}
   seen.add(id);kept.push(row);
  }
  while(kept.length&&!bounded(kept,16384))kept.shift();
  if(dropped)console.info('ATLAS_DISTRACTORS_DROPPED:'+dropped);
  distractors=kept;
 }
 const l=d.ladder;
 if(!isRecord(l)||!fields(l,['gen','real'])||!Array.isArray(l.gen)||l.gen.length!==6||!l.gen.every((row,i)=>typeof row==='string'&&row.length<=(i===5?1746:1750)*4&&/^(?:[0-9a-z]{3}[0-3])*$/.test(row))||!isRecord(l.real)||!Object.entries(l.real).every(([k,s])=>(knownPast.has(k)||knownIds.get(k)!==undefined)&&typeof s==='string'&&/^[0-9a-z]{3}[0-3]$/.test(s))||!bounded(l.real,16384))return fail('invalid');
 const settings=Object.fromEntries(Object.entries(currentOptions).map(([k,x])=>[k,(d.settings as Record<string,boolean>)[k]??x])) as Options;
 const data={...d,...(distractors?{distractors}:{}),settings,...(portable&&deviceState?{portable,deviceState}:{})} as BackupData;
 const stateBytes=Object.entries(data).reduce((sum,[k,x])=>sum+(k==='ladder'?l.gen.reduce((a,row)=>a+bytes(JSON.stringify(row)),0)+bytes(JSON.stringify(l.real)):bytes(JSON.stringify(x))),0);
 if(stateBytes>BACKUP_LIMIT-768)return fail('size');
 const errorTags=decodeTags(v.errorTags);
 return {ok:true,data:errorTags===undefined?data:{...data,errorTags}};
}
