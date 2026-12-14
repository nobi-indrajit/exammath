// The first network calls this app makes. One question, straight to the provider whose key he saved,
// with the key in the request header or query string and nowhere else: no server of ours in the
// middle, no logging, no analytics.
import {shellPresent,type AiProvider,type AiPrefs,type NativeAi} from './AiStore';
import {gateCandidate,type AiQuestion,type GateReason,type RawCandidate} from './AiGate';

export type Anchor={bn:string;en:string;options:string[];answer?:number};
export type GenCtx={chapter:string;level:string;anchors:Anchor[];bankValues:Set<string>;idFor:(q:string)=>string};
const BUILT_IN=['gemini','openai','openrouter'];
export const specFor=(provider:string)=>BUILT_IN.includes(provider)?SPECS[provider as AiProvider]:SPECS.custom;
export type Rejection={attempt:number;raw:string;reasons:GateReason[]};
export type GenOutcome=
 |{ok:true;question:AiQuestion;attempts:number;rejections:Rejection[]}
 |{ok:false;error:string;attempts:number;rejections:Rejection[]};

const LEVEL_NOTE:Record<string,string>={
 Beginner:'the easiest level: one step, whole numbers, no trick wording',
 Easy:'easy: one or two steps, small whole numbers',
 Medium:'medium: two or three steps, one of them needs care',
 Hard:'hard: three or more steps, or a percentage or ratio applied twice',
 Expert:'expert: the hardest level in the chapter, several steps and a trap in the wording',
};
const SYSTEM='You write single maths multiple-choice questions for a Bengali exam-practice app used by WBPSC Clerkship and RRB aspirants. You reply with one JSON object and nothing else.';
const SCHEMA='{"q":"Bengali question","en":"the same question in English","solution":"Bengali solution with the working","enSolution":"English solution with the working","options":["a","b","c","d"],"enOptions":["a","b","c","d"],"answer":0}';

function promptFor(ctx:GenCtx):string{
 const last=ctx.anchors;
 const anchors=last.length
  ?`The last ${last.length} question${last.length===1?'':'s'} of this level, in the order he meets them. A level ramps: the first question is the easiest and the last is the hardest.\n`
   +last.map((a,i)=>`${i+1}. Bengali: ${a.bn}\n   English: ${a.en}\n   Options: ${a.options.join(' | ')}${typeof a.answer==='number'&&a.options[a.answer]!==undefined?`\n   Answer: ${a.options[a.answer]}`:''}`).join('\n')
   +(last.length<5?`\n\nThis level has only ${last.length} question${last.length===1?'':'s'} so far, so these are the whole guide to its difficulty.`:'')
  :'This level has no questions yet, so there is nothing to copy the difficulty from: write an easy first question for the level.';
 return `Chapter: ${ctx.chapter}
Level: ${ctx.level} (${LEVEL_NOTE[ctx.level]??'same difficulty as the level he is in'})

${anchors}

Write ONE new question of this chapter at this level, to be placed after the last question above. Not a copy of any of them: a new problem with new numbers.
It must be slightly harder than the last question above, because it comes next in the ramp, and it must still be inside this level: not a jump to the next level, and not a reset to the easy end.

Rules, every one of them mandatory:
- The same question in Bengali ("q") and in English ("en"), with the same numbers and the same meaning.
- A solution in Bengali ("solution") and in English ("enSolution"), showing the working and using only numbers that appear in the question.
- Exactly four options. Each option is a plain number written as a string: digits, an optional decimal point, an optional leading minus sign. No units, no currency signs, no percent signs, no fractions, no expressions, no words.
- The four option values must all be different.
- "answer" is the position of the correct option in the list: 0, 1, 2 or 3.
- The three wrong options must come from believable mistakes (a wrong operation, a missed step, a rounded result), not from random numbers.
- Two wrong options must never be the same distance from the correct answer.
- The correct answer must not be the middle value of any three options that are evenly spaced.
- Do not always put the answer in the same position.

Reply with JSON only, in this shape:
${SCHEMA}`;
}
const retryFor=(previous:string,reasons:GateReason[]):string=>
 `Your previous question was rejected by the app's quality check:\n${reasons.map(r=>'- '+r.en).join('\n')}\n\nThat question was:\n${previous}\n\nWrite the question again, fixing exactly those problems, and keep every other rule. JSON only.`;

type Spec={id:AiProvider;modelsUrl:(key:string)=>string;models:(json:unknown)=>string[];genUrl:(key:string,model:string)=>string;headers:(key:string)=>Record<string,string>;body:(model:string,user:string)=>unknown;parse:(json:unknown)=>string};

const anyJson=(json:unknown)=>json as Record<string,any>;
const SPECS:Record<AiProvider,Spec>={
 gemini:{
  id:'gemini',
  modelsUrl:key=>`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`,
  models:json=>((anyJson(json).models??[]) as Record<string,any>[])
   .filter(m=>Array.isArray(m.supportedGenerationMethods)&&m.supportedGenerationMethods.includes('generateContent'))
   .map(m=>String(m.name??'').replace(/^models\//,''))
   .filter(Boolean)
   .sort((a,b)=>(Number(b.includes('flash'))-Number(a.includes('flash')))||a.localeCompare(b)),
  genUrl:(key,model)=>`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,
  headers:()=>({'Content-Type':'application/json'}),
  body:(model,user)=>({contents:[{role:'user',parts:[{text:user}]}],generationConfig:{temperature:0.95,responseMimeType:'application/json'}}),
  parse:json=>((anyJson(json).candidates?.[0]?.content?.parts??[]) as Record<string,any>[]).map(p=>String(p.text??'')).join(''),
 },
 openai:{
  id:'openai',
  modelsUrl:()=>'https://api.openai.com/v1/models',
  models:json=>((anyJson(json).data??[]) as Record<string,any>[]).map(m=>String(m.id??''))
   .filter(id=>/^(gpt-|o1|o3|o4|chatgpt)/.test(id)&&!/(audio|realtime|image|tts|whisper|embed|moderation|transcribe|search)/.test(id))
   .sort((a,b)=>b.localeCompare(a,undefined,{numeric:true})),
  genUrl:()=>'https://api.openai.com/v1/chat/completions',
  headers:key=>({'Content-Type':'application/json',Authorization:`Bearer ${key}`}),
  body:(model,user)=>({model,messages:[{role:'system',content:SYSTEM},{role:'user',content:user}],response_format:{type:'json_object'},temperature:0.9}),
  parse:json=>String(anyJson(json).choices?.[0]?.message?.content??''),
 },
 custom:{
  id:'custom',
  modelsUrl:()=>'',
  models:json=>((anyJson(json).data??[]) as Record<string,any>[]).map(m=>String(m.id??'')).filter(Boolean),
  genUrl:()=>'',
  headers:key=>({'Content-Type':'application/json',Authorization:`Bearer ${key}`}),
  body:(model,user)=>({model,messages:[{role:'system',content:SYSTEM},{role:'user',content:user}],response_format:{type:'json_object'},temperature:0.9}),
  parse:json=>String(anyJson(json).choices?.[0]?.message?.content??''),
 },
 openrouter:{
  id:'openrouter',
  modelsUrl:()=>'https://openrouter.ai/api/v1/models',
  models:json=>((anyJson(json).data??[]) as Record<string,any>[])
   .filter(m=>String(m.pricing?.prompt??'1')==='0'&&String(m.pricing?.completion??'1')==='0')
   .map(m=>String(m.id??'')).filter(Boolean).sort(),
  genUrl:()=>'https://openrouter.ai/api/v1/chat/completions',
  headers:key=>({'Content-Type':'application/json',Authorization:`Bearer ${key}`,'HTTP-Referer':'https://files.instinct.com','X-Title':'Ankapath'}),
  body:(model,user)=>({model,messages:[{role:'system',content:SYSTEM},{role:'user',content:user}],response_format:{type:'json_object'},temperature:0.9}),
  parse:json=>String(anyJson(json).choices?.[0]?.message?.content??''),
 },
};

const nativeAi=():NativeAi|undefined=>{
 if(typeof window==='undefined')return undefined;
 const n=(window as unknown as {atlasAi?:NativeAi}).atlasAi;
 return n&&typeof n.request==='function'?n:undefined;
};
let seq=0;
function nativeCall(url:string,method:string,headers:Record<string,string>,body?:unknown,timeoutMs=60000):Promise<{status:number;text:string}>{
 return new Promise((resolve,reject)=>{
  const bridge=nativeAi();
  if(!bridge?.request){reject(new Error('no-native'));return;}
  const id=`ai${++seq}`;
  let done=false;
  const finish=(fn:()=>void)=>{if(done)return;done=true;window.clearTimeout(timer);window.removeEventListener('atlas-ai-result',read);fn();};
  const timer=window.setTimeout(()=>finish(()=>reject(new Error('timeout'))),timeoutMs);
  const read=()=>{
   const r=(window as unknown as {atlasAiResult?:{id?:string;status?:number;body?:string;error?:string}}).atlasAiResult;
   if(!r||r.id!==id)return;
   delete (window as unknown as {atlasAiResult?:unknown}).atlasAiResult;
   finish(()=>r.error?reject(new Error(r.error)):resolve({status:r.status??0,text:r.body??''}));
  };
  window.addEventListener('atlas-ai-result',read);
  try{bridge.request(JSON.stringify({id,url,method,headers,body:body===undefined?null:JSON.stringify(body)}));}
  catch(e){finish(()=>reject(e instanceof Error?e:new Error('bridge')));}
 });
}
async function call(url:string,method:string,headers:Record<string,string>,body:unknown,preferNative:boolean):Promise<{status:number;text:string}>{
 const run=async()=>{
  const ctl=new AbortController();
  const timer=setTimeout(()=>ctl.abort(),60000);
  try{
   const res=await fetch(url,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:ctl.signal});
   return {status:res.status,text:await res.text()};
  }finally{clearTimeout(timer);}
 };
 if(preferNative&&nativeAi())return nativeCall(url,method,headers,body);
 try{return await run();}
 catch(e){
  // A browser build cannot call some providers at all: the request is blocked before a status comes
  // back. The app's own shell can, so the same call is retried through it.
  if(nativeAi())return nativeCall(url,method,headers,body);
  throw e;
 }
}
const parseBody=(text:string)=>{try{return JSON.parse(text) as unknown;}catch{return {};}};

/**
 * One call into the app shell. The page sends the provider, the model and the prompt; the shell builds the
 * URL, adds the key from its encrypted store and posts. The key never crosses into the page, and the page
 * makes no external request, which is what the app's CSP requires.
 */
function shellCall(payload:Record<string,unknown>,timeoutMs=90000):Promise<{status:number;body:string;error?:string}>{
 return new Promise((resolve,reject)=>{
  const id=`sh${++seq}`;
  let done=false;
  const finish=(fn:()=>void)=>{if(done)return;done=true;window.clearTimeout(timer);window.removeEventListener('atlas-ai-result',read);fn();};
  const timer=window.setTimeout(()=>finish(()=>reject(new Error('timeout'))),timeoutMs);
  const read=()=>{
   const r=(window as unknown as {atlasAiResult?:{id?:string;status?:number;body?:string;error?:string}}).atlasAiResult;
   if(!r||r.id!==id)return;
   delete (window as unknown as {atlasAiResult?:unknown}).atlasAiResult;
   finish(()=>resolve({status:r.status??0,body:r.body??'',error:r.error}));
  };
  window.addEventListener('atlas-ai-result',read);
  (window as unknown as {atlasAiRequest?:Record<string,unknown>}).atlasAiRequest={id,...payload};
  console.info('ATLAS_AI:GENERATE');
 });
}

// Model names retire, so the app carries a short built-in list per provider instead of asking the provider
// for one: the shell's bridge is for generation only, and a model-list GET is not something it will carry.
export const BUILT_IN_MODELS:Record<AiProvider,string[]>={
 gemini:['gemini-2.0-flash','gemini-2.0-flash-lite','gemini-1.5-flash','gemini-1.5-pro'],
 openai:['gpt-4o-mini','gpt-4o','gpt-4.1-mini','o4-mini'],
 openrouter:['google/gemini-2.0-flash-exp:free','meta-llama/llama-3.3-70b-instruct:free','mistralai/mistral-small-3.2-24b-instruct:free','deepseek/deepseek-chat-v3-0324:free'],
 custom:[],
};

// A custom provider is any OpenAI-compatible base URL he typed: GET {base}/models lists the models and
// POST {base}/chat/completions generates. In the app both are made by the shell, which owns the stored base
// URL and the key; the browser build calls them directly.
const customBase=(base?:string)=>{
 const t=(base??'').trim().replace(/\/+$/,'');
 if(!/^https:\/\//i.test(t))return '';
 try{const u=new URL(t);if(!u.host||u.search||u.hash)return '';}catch{return '';}
 return t;
};
export const customBaseOf=(prefs:AiPrefs)=>customBase(prefs.base);

export async function listModels(provider:AiProvider,key:string,base?:string):Promise<string[]>{
 const spec=SPECS[provider];
 if(shellPresent())return BUILT_IN_MODELS[provider];
 if(provider==='custom'){
  const url=customBase(base);
  if(!url)throw new Error('base');
  const {status,text}=await call(url+'/models','GET',spec.headers(key),undefined,false);
  if(status<200||status>=300)throw new Error(status===401||status===403?'key':'status '+status);
  return spec.models(parseBody(text));
 }
 const {status,text}=await call(spec.modelsUrl(key),'GET',spec.headers(key),undefined,provider==='openai');
 if(status<200||status>=300)throw new Error(status===401||status===403?'key':'status '+status);
 return spec.models(parseBody(text));
}

const looseJson=(text:string):RawCandidate|null=>{
 const t=text.trim().replace(/^```(?:json)?/i,'').replace(/```$/,'').trim();
 const start=t.indexOf('{'),end=t.lastIndexOf('}');
 if(start<0||end<=start)return null;
 try{return JSON.parse(t.slice(start,end+1)) as RawCandidate;}catch{return null;}
};

const responsesBody=(model:string,user:string)=>({model,input:user});
const responsesText=(json:unknown)=>{
 const any=json as Record<string,any>;
 if(typeof any.output_text==='string')return any.output_text;
 const parts:any[]=Array.isArray(any.output)?any.output.flatMap((o:any)=>o?.content??[]):[];
 return parts.map(p=>String(p?.text??'')).join('');
};
export async function generateQuestion(prefs:AiPrefs,key:string,ctx:GenCtx):Promise<GenOutcome>{
 const spec=specFor(prefs.provider);
 const responses=(prefs.style==='responses');
 const bodyFor=(model:string,user:string)=>responses?responsesBody(model,user):spec.body(model,user);
 const textOf=(raw:string)=>responses?responsesText(parseBody(raw)):spec.parse(parseBody(raw));
 const rejections:Rejection[]=[];
 let previous='';
 for(let attempt=1;attempt<=2;attempt++){
  const user=attempt===1?promptFor(ctx):promptFor(ctx)+'\n\n'+retryFor(previous,rejections[rejections.length-1].reasons);
  let text='';
  try{
   const browserUrl=prefs.provider==='custom'?customBase(prefs.base)+(responses?'/responses':'/chat/completions'):spec.genUrl(key,prefs.model);
   const res=shellPresent()
    ?await shellCall({provider:prefs.provider,model:prefs.model,body:bodyFor(prefs.model,user)})
       .then(r=>({status:r.error==='nokey'||r.error==='key-invalid'?401:r.error==='rate-limited'?429:r.error==='model'?404:r.error==='provider-not-allowed'?400:r.status,text:r.body}))
    :await call(browserUrl,'POST',spec.headers(key),bodyFor(prefs.model,user),prefs.provider==='openai');
   if(res.status<200||res.status>=300){
    const err=res.status===401||res.status===403?'key':res.status===429?'limit':res.status===404?'model':'status '+res.status;
    return {ok:false,error:err,attempts:attempt,rejections};
   }
   text=textOf(res.text);
  }catch(e){
   const m=e instanceof Error?e.message:'';
   return {ok:false,error:m==='timeout'?'timeout':m==='key'||m==='limit'||m==='model'?m:'network',attempts:attempt,rejections};
  }
  const raw=looseJson(text);
  if(!raw){
   rejections.push({attempt,raw:text,reasons:[{rule:'json',en:'The reply was not JSON.',bn:'উত্তরটা JSON নয়।'}]});
   previous=text.slice(0,1500);
   continue;
  }
  const gate=gateCandidate(raw,{chapter:ctx.chapter,level:ctx.level,bankValues:ctx.bankValues,idFor:ctx.idFor});
  if(gate.ok&&gate.question)return {ok:true,question:gate.question,attempts:attempt,rejections};
  rejections.push({attempt,raw:text,reasons:gate.reasons});
  previous=text.slice(0,1500);
 }
 return {ok:false,error:'quality',attempts:2,rejections};
}
