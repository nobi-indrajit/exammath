import React,{useState} from 'react';
import {Caption,FileButton} from '@instinct/files';
import {useLocale,useText,num} from './Locale';
import {checkCount,checkInterval,formatInterval,perDay,volumeWarning,newAutomation,type Automation} from './AiAutomations';
import {shellProviders,type ProviderOption} from './AiStore';

const words:Record<string,[string,string]>={
 lead:['Automations make new questions while you do something else. Each one has its own chapter, level, interval and number of questions.','অটোমেশন নিজে নিজে নতুন প্রশ্ন বানায়, তুমি অন্য কাজ করলেও। প্রতিটার আলাদা অধ্যায়, স্তর, কত মিনিট পর পর আর প্রতিবার কতগুলো প্রশ্ন।'],
 caveat:['Android can run background work no faster than every 15 minutes, and may run it a little late when the battery is low. The next-run time is an estimate, not a promise.','অ্যান্ড্রয়েড ১৫ মিনিটের কম সময়ে ব্যাকগ্রাউন্ডে কাজ চালাতে পারে না, আর ব্যাটারি কম থাকলে একটু দেরিতে চালাতে পারে। পরের সময়টা আন্দাজ, কথা দিলাম এমন নয়।'],
 total:['questions made by automations','অটোমেশন তৈরি করেছে মোট'],
 none:['No automation yet. Add one and it starts by itself.','এখনও কোনো অটোমেশন নেই। একটা যোগ করো, নিজে থেকেই শুরু হবে।'],
 add:['Add automation','অটোমেশন যোগ করো'],
 edit:['Edit','বদলাও'],
 save:['Save','সেভ করো'],
 cancel:['Cancel','বাতিল'],
 delete:['Delete','মুছো'],
 pause:['Pause','থামাও'],
 resume:['Resume','চালু করো'],
 chapter:['Chapter','অধ্যায়'],
 level:['Level','স্তর'],
 interval:['Every (minutes)','কত মিনিট পর পর'],
 count:['Questions each time','প্রতিবার কতগুলো'],
 each:['each time','প্রতিবার'],
 made:['made','তৈরি'],
 last:['Last run','শেষ চলা'],
 next:['Next run','পরের বার'],
 never:['not yet','এখনও নয়'],
 paused:['Paused','থেমে আছে'],
 failed:['Last attempt produced nothing','শেষ চেষ্টায় কিছু তৈরি হয়নি'],
 missingKey:['Save an API key in Settings and the automations start running.','সেটিংসে একটা API কী সেভ করো, তাহলে অটোমেশন চলবে।'],
 perDay:['a day','দিনে'],
 ai:['Which AI','কোন AI'],
 noAi:['No provider is saved yet. Add one in AI settings and it will appear here.','এখনও কোনো provider সেভ নেই। AI সেটিংসে একটা যোগ করো, এখানে দেখাবে।'],
 deleted:['The AI this automation used has been deleted. Choose another one.','এই অটোমেশনের AI মুছে গেছে। অন্যটা বেছে নাও।'],
 keep:['Saving keeps the questions it has already made.','সেভ করলে আগের তৈরি প্রশ্নগুলো থেকে যাবে।'],
 intervalChange:['The next run moves to one interval from now, because the interval changed.','মিনিট বদলেছে, তাই পরের বার এখন থেকে নতুন মিনিট পরে হবে।'],
 tapEdit:['Tap a row to edit it.','বদলাতে সারিতে ট্যাপ করো।'],
};
export function AiAutomations({automations,setAutomations,chapters,levels,ready,hasKey}:{
 automations:Automation[];setAutomations:(f:(rows:Automation[])=>Automation[])=>void;
 chapters:string[];levels:string[];ready:boolean;hasKey:boolean;
}){
 const lang=useLocale(),t=useText();
 const txt=(k:string)=>words[k]?.[lang==='en'?0:1]??k;
 const [editing,setEditing]=useState<Automation|null>(null);
 const [form,setForm]=useState<{chapter:string;level:string;interval:string;count:string;providerId:string;model:string}|null>(null);
 const all:ProviderOption[]=shellProviders();
 const providers=all.filter(p=>p.offered!==false&&p.enabled!==false);
 const [error,setError]=useState<{en:string;bn:string}|null>(null);
 const total=automations.reduce((n,a)=>n+a.produced,0);
 const when=(ts:number|null)=>ts===null?txt('never'):new Date(ts).toLocaleString(lang==='bn'?'bn-IN':'en-IN',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
 function startNew(){
  setEditing(null);
  setForm({chapter:chapters[0]??'',level:levels[0]??'',interval:'60',count:'5',providerId:'',model:''});
  setError(null);
 }
 function startEdit(a:Automation){
  setEditing(a);
  setForm({chapter:a.chapter,level:a.level,interval:String(a.intervalMinutes),count:String(a.count),providerId:a.providerId??'',model:a.model??''});
  setError(null);
 }
 function commit(){
  if(!form)return;
  const iv=checkInterval(form.interval),ct=checkCount(form.count);
  if(!iv.ok){setError(iv);return;}
  if(!ct.ok){setError(ct);return;}
  if(!(editing?.providerId===form.providerId&&all.some(p=>p.id===form.providerId))&&!providers.some(p=>p.id===form.providerId&&p.configured!==false)){setError({en:'Choose a configured AI first.',bn:'আগে সেটিংসে একটি AI ঠিক করো।'});return;}
  if(!form.chapter||!form.level){setError({en:'Pick a chapter and a level.',bn:'অধ্যায় আর স্তর বেছে নাও।'});return;}
  if(editing){
   setAutomations(rows=>rows.map(x=>x.id===editing.id?{...x,chapter:form.chapter,level:form.level,intervalMinutes:iv.value,count:ct.value,providerId:form.providerId,model:form.model,nextRunAt:Date.now()+iv.value*60_000}:x));
  }else{
   const a=newAutomation(form.chapter,form.level,iv.value,ct.value,Date.now(),form.providerId,form.model);
   setAutomations(rows=>[...rows,a]);
  }
  setForm(null);setEditing(null);setError(null);
 }
 const preview=form?checkInterval(form.interval):null;
 const failureLabel=(code:string)=>{
  if(code==='provider-off')return lang==='bn'?'এই AI বন্ধ আছে। সেটিংসে চালু করো বা অন্যটি বেছে নাও।':'This AI is switched off. Turn it on in Settings or pick another.';
  if(code==='provider-missing')return lang==='bn'?'এই অটোমেশনের AI মুছে গেছে। অন্য একটি বেছে নাও।':'The AI selected for this automation was deleted. Choose another one.';
  if(code==='provider-unassigned')return lang==='bn'?'এই অটোমেশনের জন্য একটি AI বেছে নাও।':'Choose an AI for this automation.';
  if(code==='network'||code==='network-error')return lang==='bn'?'প্রোভাইডারে পৌঁছানো যায়নি। ইন্টারনেট আর ঠিকানা দেখো।':'Could not reach the provider. Check your connection and address.';
  if(code==='provider-not-allowed')return lang==='bn'?'সেটিংসে প্রোভাইডার বেছে নাও।':'Choose a configured provider in Settings.';
  if(code==='model')return lang==='bn'?'সেটিংসে মডেলের নাম দেখো।':'Check the model in Settings.';
  if(code==='key'||code==='nokey'||code==='key-invalid')return lang==='bn'?'সেটিংসে API কী দেখো।':'Check the API key in Settings.';
  if(code==='limit'||code==='rate-limited')return lang==='bn'?'প্রোভাইডারের ব্যবহারের সীমা শেষ।':'The provider’s usage limit was reached.';
  if(code==='timeout')return lang==='bn'?'প্রোভাইডার সময়মতো উত্তর দেয়নি।':'The provider took too long to respond.';
  return code;
 };
 const billing=lang==='bn'?'অটোমেশন তোমার নির্বাচিত API ব্যবহার করে। ব্যবহারের জন্য প্রোভাইডার টাকা নিতে পারে।':'Automations use your selected API. Your provider may charge for usage.';
 return <section className="ai-auto">
  <p className="ai-lead">{txt('lead')}</p>
  <p className="ai-total"><b>{num(total,lang)}</b> {txt('total')}</p>
  <p className="ai-caveat">{txt('caveat')}</p><p className="ai-caveat">{billing}</p>
  {!hasKey&&<p className="ai-msg" data-ok="0">{txt('missingKey')}</p>}
  {automations.length===0&&!form&&<p className="ai-empty">{txt('none')}</p>}
  {automations.length>0&&!form&&<Caption>{txt('tapEdit')}</Caption>}
  <ul className="ai-auto-list">
   {automations.map(a=>{
    const warn=volumeWarning(a,lang);
    return <li key={a.id} className="ai-auto-row" data-off={a.enabled?'0':'1'}>
     <button type="button" className="ai-auto-head" onClick={()=>startEdit(a)} aria-label={`${txt('edit')}: ${t(a.chapter)} - ${t(a.level)}`}>
      <strong>{t(a.chapter)}</strong><span className="ai-auto-level">{t(a.level)}</span>
      {!a.enabled&&<span className="ai-auto-pill">{txt('paused')}</span>}
     </button>
     <p className="ai-auto-meta">{(()=>{const p=all.find(x=>x.id===a.providerId);return p?`${p.name} · ${a.model||p.model}${p.enabled===false?(lang==='bn'?' · বন্ধ':' · switched off'):p.kind==='builtin'?' · built-in':''}`:a.providerId?txt('deleted'):(lang==='bn'?'AI বাছা হয়নি':'No AI selected');})()} · {formatInterval(a.intervalMinutes,lang)} · {a.count} {txt('each')} · <b>{a.produced}</b> {txt('made')} · ≈{perDay(a)}/{txt('perDay')}</p>
     <p className="ai-auto-times">{txt('last')}: {when(a.lastRunAt)} · {txt('next')}: {a.enabled?when(a.nextRunAt):txt('paused')}</p>
     {warn&&<p className="ai-msg" data-ok="0">{warn}</p>}
     {a.lastError&&<p className="ai-msg" data-ok="0">{txt('failed')}: {failureLabel(a.lastError)}</p>}
     <div className="pyq-actions">
      <FileButton variant="secondary" onClick={()=>setAutomations(rows=>rows.map(x=>x.id===a.id?{...x,enabled:!x.enabled,nextRunAt:!x.enabled?Date.now()+x.intervalMinutes*60_000:x.nextRunAt}:x))}>{a.enabled?txt('pause'):txt('resume')}</FileButton>
      <FileButton variant="secondary" onClick={()=>startEdit(a)}>{txt('edit')}</FileButton>
      <FileButton variant="secondary" onClick={()=>setAutomations(rows=>rows.filter(x=>x.id!==a.id))}>{txt('delete')}</FileButton>
     </div>
    </li>;
   })}
  </ul>
  {form?<div className="ai-auto-form">
   <label><span>{txt('chapter')}</span><select value={form.chapter} onChange={e=>setForm({...form,chapter:e.target.value})}>{chapters.map(c=><option key={c} value={c}>{t(c)}</option>)}</select></label>
   <label><span>{txt('level')}</span><select value={form.level} onChange={e=>setForm({...form,level:e.target.value})}>{levels.map(l=><option key={l} value={l}>{t(l)}</option>)}</select></label>
   <label><span>{txt('ai')}</span>
    {(providers.length||editing?.providerId)?<><select value={form.providerId} onChange={e=>{const p=providers.find(x=>x.id===e.target.value);setForm({...form,providerId:e.target.value,model:p?.model||p?.models?.[0]||''});}}>
     {editing?.providerId&&!providers.some(p=>p.id===editing.providerId)&&<option value={editing.providerId} disabled>{all.find(p=>p.id===editing.providerId)?.name??txt('deleted')}</option>}<option value="">{lang==='bn'?'AI বেছে নাও':'Choose AI'}</option>{providers.map(p=><option key={p.id} value={p.id} disabled={p.configured===false}>{p.name}</option>)}
    </select>
    {(()=>{const p=all.find(x=>x.id===form.providerId);const models=p?.models??[];return models.length?<select value={form.model} onChange={e=>setForm({...form,model:e.target.value})}>
     {models.map(m=><option key={m} value={m}>{m}</option>)}
    </select>:null;})()}</>:<Caption>{txt('noAi')}</Caption>}
   </label>
   <label><span>{txt('interval')}</span><input type="number" inputMode="numeric" min={15} step={1} value={form.interval} onChange={e=>setForm({...form,interval:e.target.value})}/></label>
   {preview&&preview.ok&&<Caption>{formatInterval(preview.value,lang)}</Caption>}
   <label><span>{txt('count')}</span><input type="number" inputMode="numeric" min={1} step={1} value={form.count} onChange={e=>setForm({...form,count:e.target.value})}/></label>
   {editing&&<Caption>{txt('keep')} {preview&&preview.ok&&preview.value!==editing.intervalMinutes?txt('intervalChange'):''}</Caption>}
   {error&&<p className="ai-msg" data-ok="0">{lang==='en'?error.en:error.bn}</p>}
   <div className="pyq-actions">
    <FileButton disabled={!ready} onClick={commit}>{txt('save')}</FileButton>
    <FileButton variant="secondary" onClick={()=>{setForm(null);setEditing(null);setError(null);}}>{txt('cancel')}</FileButton>
   </div>
  </div>:<div className="pyq-actions"><FileButton onClick={startNew}>{txt('add')}</FileButton></div>}
 </section>;
}
