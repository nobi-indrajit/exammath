import React,{useState} from 'react';
import {MathText} from './MathText';
import {Icon} from './Icons';
import {useLocale,useText} from './Locale';
import {keyStore,type AiPrefs} from './AiStore';
import {runAdBreak,adAvailable} from './AiAd';
import {generateQuestion,type Anchor} from './AiProviders';
import type {AiQuestion,GateReason} from './AiGate';

const words:Record<string,[string,string]>={
 lead:['AI writes one new question for this chapter and level, in Bengali and English, and the app checks it before you see it.','AI এই অধ্যায় আর এই স্তরের জন্য একটা নতুন প্রশ্ন বানাবে — বাংলা আর ইংরেজি দুটোতেই — আর দেখার আগে অ্যাপ সেটা যাচাই করবে।'],
 go:['Generate a question','প্রশ্ন বানাও'],
 again:['Try another','আরেকটা বানাও'],
 add:['Add to this level','এই স্তরে যোগ করো'],
 added:['Added. It is saved on this phone and marked AI.','যোগ হয়েছে। ফোনে সেভ হল, AI লেখা থাকবে।'],
 close:['Close','বন্ধ করো'],
 busy:['Writing the question…','প্রশ্ন লেখা হচ্ছে…'],
 check:['Checking: four different options, the answer once, and no two wrong options the same distance from it.','যাচাই চলছে: চারটি আলাদা অপশন, উত্তর একবার, আর উত্তরের দুই পাশে সমান দূরত্বে দুইটা ভুল অপশন নেই।'],
 nokey:['Save an API key in Settings first.','আগে সেটিংসে একটা API কী সেভ করো।'],
 nokeyGo:['Open Settings','সেটিংস খোলো'],
 quality:['The AI could not make a clean question this time. Nothing was added.','এবার AI ঠিকঠাক প্রশ্ন বানাতে পারেনি। কিছু যোগ হয়নি।'],
 key:['The provider refused the key. Check it in Settings.','Provider কী-টা নিল না। সেটিংসে দেখে নাও।'],
 limit:['The key has hit its limit for now. Try later or use another key.','কী-এর সীমা শেষ হয়ে গেছে। পরে চেষ্টা করো বা অন্য কী ব্যবহার করো।'],
 model:['That model was not found. Pick another in Settings.','এই মডেল পাওয়া গেল না। সেটিংসে অন্যটা বেছে নাও।'],
 network:['Could not reach the provider. Check the internet and try again.','Provider-এ পৌঁছানো গেল না। ইন্টারনেট দেখে আবার চেষ্টা করো।'],
 timeout:['The provider took too long. Try again.','Provider অনেক সময় নিচ্ছে। আবার চেষ্টা করো।'],
 answerLine:['Answer','উত্তর'],
 adSpace:['Ad space before the question','প্রশ্নের আগে বিজ্ঞাপনের জায়গা'],
 aiBadge:['AI-generated','AI তৈরি'],
 enVersion:['English version','ইংরেজি ভার্সন'],
};
export function AiGenerate({chapter,level,prefs,anchors,bankValues,idFor,onAdd,onClose,openSettings}:{
 chapter:string;level:string;prefs:AiPrefs;anchors:Anchor[];bankValues:Set<string>;idFor:(q:string)=>string;
 onAdd:(q:AiQuestion)=>void;onClose:()=>void;openSettings:()=>void;
}){
 const lang=useLocale(),t=useText();
 const txt=(k:string)=>words[k]?.[lang==='en'?0:1]??k;
 const [phase,setPhase]=useState<'idle'|'busy'|'ready'|'failed'>('idle');
 const [question,setQuestion]=useState<AiQuestion|null>(null);
 const [failure,setFailure]=useState<{error:string;reasons:GateReason[]}|null>(null);
 const [added,setAdded]=useState(false);
 const letters='ABCD';
 const noKey=!keyStore.has();
 async function run(){
  const key=keyStore.get();
  if(!keyStore.has()){setFailure({error:'nokey',reasons:[]});setPhase('failed');return;}
  setPhase('busy');setFailure(null);setQuestion(null);setAdded(false);
  await runAdBreak('ai-generate');
  const out=await generateQuestion(prefs,key,{chapter,level,anchors,bankValues,idFor});
  if(out.ok){setQuestion(out.question);setPhase('ready');}
  else{const last=out.rejections[out.rejections.length-1];setFailure({error:out.error,reasons:last?.reasons??[]});setPhase('failed');}
 }
 return <section className="ai-gen" aria-live="polite">
  <div className="ai-hero">
   <div className="ai-hero-top">
    <span className="ai-hero-ic" aria-hidden="true"><Icon name="bolt" size={20}/></span>
    <p className="ai-where"><b>{t(chapter)}</b> · {t(level)}</p>
   </div>
   <p className="ai-lead">{txt('lead')}</p>
  </div>
  {adAvailable()&&<div className="ai-adslot" aria-hidden="true">{txt('adSpace')}</div>}
  {phase==='idle'&&(noKey
   ? <div className="ai-state ai-state-empty">
      <span className="ai-state-ic" aria-hidden="true"><Icon name="settings" size={24}/></span>
      <p className="ai-state-title">{txt('nokey')}</p>
      <button className="ai-primary" type="button" onClick={openSettings}>{txt('nokeyGo')}</button>
     </div>
   : <div className="ai-state">
      <p className="ai-state-text">{txt('check')}</p>
      <button className="ai-primary" type="button" onClick={run}>{txt('go')}</button>
     </div>)}
  {phase==='busy'&&<div className="ai-state ai-busy"><span className="ai-spin" aria-hidden="true"/><p className="ai-state-title">{txt('busy')}</p><p className="ai-state-text">{txt('check')}</p></div>}
  {phase==='failed'&&failure&&<div className="ai-state ai-fail" role="status">
   <p className="ai-state-title">{txt(failure.error==='quality'?'quality':failure.error==='nokey'?'nokey':failure.error)}</p>
   {failure.reasons.length>0&&<ul>{failure.reasons.map((r,i)=><li key={i}>{lang==='en'?r.en:r.bn}</li>)}</ul>}
   <div className="ai-actions">{failure.error==='nokey'?<button className="ai-primary" type="button" onClick={openSettings}>{txt('nokeyGo')}</button>:<button className="ai-primary" type="button" onClick={run}>{txt('again')}</button>}<button className="ai-secondary" type="button" onClick={onClose}>{txt('close')}</button></div>
  </div>}
  {phase==='ready'&&question&&<div className="ai-card">
   <p className="ai-badge">{txt('aiBadge')}</p>
   <h2 className="ai-stem"><MathText text={question.q}/></h2>
   <ol className="ai-opts">{question.options.map((o,i)=><li key={i} data-right={i===question.answer?'1':'0'}><span className="k">{letters[i]}</span><span><MathText text={o}/></span></li>)}</ol>
   <p className="ai-answer"><b>{txt('answerLine')}:</b> {letters[question.answer]}. <MathText text={question.options[question.answer]}/></p>
   <div className="ai-sol"><h3>{lang==='bn'?'সমাধান':'Solution'}</h3><p><MathText text={question.solution}/></p>
    <details><summary>{txt('enVersion')}</summary><p lang="en"><MathText text={question.en[0]}/></p><p lang="en"><MathText text={question.en[1]}/></p></details>
   </div>
   {added?<p className="ai-msg" data-ok="1" role="status">{txt('added')}</p>:<div className="ai-actions">
    <button className="ai-primary" type="button" onClick={()=>{onAdd(question);setAdded(true);}}>{txt('add')}</button>
    <button className="ai-secondary" type="button" onClick={run}>{txt('again')}</button>
    <button className="ai-secondary" type="button" onClick={onClose}>{txt('close')}</button>
   </div>}
  </div>}
 </section>;
}
