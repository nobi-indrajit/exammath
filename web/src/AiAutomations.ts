// Automations: he sets a chapter, a level, an interval he types and a count he types, and the app
// keeps making questions for him. Everything here is plain logic so it can be tested without a
// browser or a phone; the screen and the Android worker both call into it.
import type {GenOutcome} from './AiProviders';

export type Automation={
 id:string;
 chapter:string;
 level:string;
 /** The provider this automation uses: a built-in name or a custom profile id. Empty means Settings' own. */
 providerId?:string;
 /** The model for that provider. Empty means the provider's saved model. */
 model?:string;
 intervalMinutes:number;
 count:number;
 enabled:boolean;
 createdAt:number;
 lastRunAt:number|null;
 nextRunAt:number|null;
 produced:number;
 failures:number;
 runs:number;
 lastError?:string;
};
export type FireReport={added:number;failures:number;error?:string;stopped:boolean;nextRunAt:number};

export const MIN_INTERVAL=15;
export const MAX_INTERVAL=7*24*60;
const DAY=24*60;

export type Check<T>={ok:true;value:T}|{ok:false;en:string;bn:string};

// Android's periodic work cannot repeat faster than every fifteen minutes, so that is the floor and
// the reason is given rather than a bare refusal.
export function checkInterval(raw:string|number):Check<number>{
 const n=typeof raw==='number'?raw:Number(String(raw).replace(/[^0-9.]/g,''));
 if(!Number.isFinite(n))return {ok:false,en:'Type how often, in minutes.',bn:'কত মিনিট পর পর, সেটা লেখো।'};
 const minutes=Math.round(n);
 if(minutes<MIN_INTERVAL)return {ok:false,en:'Android cannot repeat background work faster than every 15 minutes, so 15 is the smallest interval.',bn:'অ্যান্ড্রয়েড ১৫ মিনিটের কম সময়ে ব্যাকগ্রাউন্ডে কাজ চালাতে পারে না, তাই সবচেয়ে কম ১৫ মিনিট।'};
 if(minutes>MAX_INTERVAL)return {ok:false,en:'The longest interval is 7 days (10080 minutes).',bn:'সবচেয়ে বেশি ৭ দিন (১০০৮০ মিনিট)।'};
 return {ok:true,value:minutes};
}
export function checkCount(raw:string|number):Check<number>{
 const n=typeof raw==='number'?raw:Number(String(raw).replace(/[^0-9]/g,''));
 if(!Number.isFinite(n)||n<1)return {ok:false,en:'At least one question per fire.',bn:'প্রতিবার অন্তত একটা প্রশ্ন।'};
 const count=Math.round(n);
 if(count>200)return {ok:false,en:'That is more than 200 questions in one fire; set a smaller number and let it repeat.',bn:'একবারে ২০০-র বেশি প্রশ্ন হবে; ছোট সংখ্যা দাও, বারবার চলতে থাকবে।'};
 return {ok:true,value:count};
}

const bnNum=(n:number)=>String(n).replace(/[0-9]/g,d=>'০১২৩৪৫৬৭৮৯'[Number(d)]);
export function formatInterval(minutes:number,lang:'bn'|'en'):string{
 const n=lang==='bn'?bnNum: (x:number)=>String(x);
 if(minutes>=DAY){
  const days=Math.floor(minutes/DAY),rest=minutes%DAY;
  const d=lang==='bn'?`${n(days)} দিন`:`${n(days)} ${days===1?'day':'days'}`;
  if(!rest)return d;
  return `${d} ${formatInterval(rest,lang)}`;
 }
 if(minutes>=60){
  const hours=Math.floor(minutes/60),rest=minutes%60;
  const h=lang==='bn'?`${n(hours)} ঘণ্টা`:`${n(hours)} ${hours===1?'hour':'hours'}`;
  if(!rest)return h;
  const m=lang==='bn'?`${n(rest)} মিনিট`:`${n(rest)} ${rest===1?'minute':'minutes'}`;
  return `${h} ${m}`;
 }
 return lang==='bn'?`${n(minutes)} মিনিট`:`${n(minutes)} ${minutes===1?'minute':'minutes'}`;
}

export const perDay=(a:{intervalMinutes:number;count:number})=>Math.round(a.count*(DAY/Math.max(MIN_INTERVAL,a.intervalMinutes)));

// A warning, never a block: it is his phone and his key.
export function volumeWarning(a:{intervalMinutes:number;count:number},lang:'bn'|'en'):string|null{
 const n=perDay(a);
 if(n<60)return null;
 const num=lang==='bn'?bnNum(n):String(n);
 return lang==='bn'
  ?`এতে দিনে প্রায় ${num}টি প্রশ্ন তৈরি হবে — অনেক, আর আপনার API কী-এর সীমা দ্রুত শেষ হতে পারে।`
  :`This would make about ${num} questions a day, which will burn through most API keys quickly.`;
}

export const dueAt=(a:Automation,now:number)=>a.enabled&&(a.nextRunAt===null||a.nextRunAt<=now);
export const nextFrom=(from:number,intervalMinutes:number)=>from+intervalMinutes*60_000;

// One fire: generate `count` questions through the same gate the + button uses and add each good one
// to that chapter and level. A quality failure is recorded and the fire moves on to the next
// question; a hard failure (no key, no network, provider error) stops the fire at once, because
// repeating a call that cannot succeed is how a phone burns a battery and a key.
export async function fireAutomation(
 a:Automation,
 now:number,
 generate:(a:Automation)=>Promise<GenOutcome>,
 add:(q:NonNullable<Extract<GenOutcome,{ok:true}>['question']>)=>void,
):Promise<{automation:Automation;report:FireReport}>{
 let produced=a.produced,failures=a.failures,added=0,stopped=false,error=a.lastError;
 for(let i=0;i<a.count;i++){
  const out=await generate(a);
  if(out.ok){add(out.question);produced++;added++;continue;}
  failures++;
  const last=out.rejections[out.rejections.length-1];
  error=out.error==='quality'
   ?(last?.reasons[0]?`quality: ${last.reasons[0].en}`:'quality: the question failed the check')
   :out.error;
  if(out.error!=='quality'){stopped=true;break;}
 }
 const nextRunAt=nextFrom(now,a.intervalMinutes);
 const automation:Automation={...a,produced,failures,runs:a.runs+1,lastRunAt:now,nextRunAt,lastError:error};
 return {automation,report:{added,failures:failures-a.failures,error,stopped,nextRunAt}};
}

export const newAutomation=(chapter:string,level:string,intervalMinutes:number,count:number,now=Date.now(),providerId='',model=''):Automation=>({
 id:`au-${now.toString(36)}${Math.floor(Math.random()*1e4).toString(36)}`,
 chapter,level,providerId,model,intervalMinutes,count,enabled:true,createdAt:now,
 lastRunAt:null,nextRunAt:now+intervalMinutes*60_000,produced:0,failures:0,runs:0,
});
