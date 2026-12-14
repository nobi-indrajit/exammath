import {num} from './Locale';
import React,{useState} from 'react';
import {useLocalState} from '@instinct/files';
import {dayDate,type DailyLog} from './DailyStats';
type ExamGoal={id:string;date:string};
type StudyGoals={exams:ExamGoal[];dailyTarget:number|null};
const initial:StudyGoals={exams:[],dailyTarget:null};
const primary='primary';
const shift=86_400_000;
export function examDay(s:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||s.startsWith('0000'))return null;
 const t=Date.parse(s+'T00:00:00Z');
 return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s?t/shift:null;
}
export function StudyTarget({log,today,lang,ready}:{log:DailyLog;today:number;lang:string;ready:boolean}){
 const [stored,setStored,state]=useLocalState<StudyGoals>('study-goals.v1',initial);
 const [draft,setDraft]=useState<{date:string;target:string}|null>(null);
 const exams=Array.isArray(stored?.exams)?stored.exams:[];
 const date=exams.find(x=>x?.id===primary)?.date??'';
 const target=Number.isSafeInteger(stored?.dailyTarget)&&stored.dailyTarget!>=1&&stored.dailyTarget!<=9999?stored.dailyTarget:null;
 const t=(en:string,bn:string)=>lang==='bn'?bn:en;
 const number=(n:number)=>num(n);
 const local=examDay(date), delta=local===null?null:local-today;
 const dateLabel=local===null?'':new Intl.DateTimeFormat(lang==='bn'?'bn-IN':'en-IN',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(dayDate(local));
 const answered=log.find(r=>r[0]===today)?.[1]??0;
 const validDate=!draft?.date||examDay(draft.date)!==null;
 const validTarget=!draft?.target||(/^\d+$/.test(draft.target)&&Number(draft.target)>=1&&Number(draft.target)<=9999);
 return <section className="em-study-goal em-goal-tile a-practice" aria-labelledby="em-study-goal-title">
  <h2 id="em-study-goal-title">{t('Exam date and daily target','পরীক্ষার তারিখ ও দৈনিক লক্ষ্য')}</h2>
  {!state.ready||!ready?<p>{t('Loading…','লোড হচ্ছে…')}</p>:<>
   <p className="em-exam-countdown">{delta===null?t('No exam date set.','পরীক্ষার তারিখ সেট করা হয়নি।'):delta===0?t(`Exam today · ${dateLabel} · 0 days left`,`আজ পরীক্ষা · ${dateLabel} · ${number(0)} দিন বাকি`):delta<0?t(`Exam date passed · ${dateLabel}`,`পরীক্ষার তারিখ পেরিয়ে গেছে · ${dateLabel}`):t(`${number(delta)} ${delta===1?'day':'days'} left · ${dateLabel}`,`${number(delta)} দিন বাকি · ${dateLabel}`)}</p>
   <p className="em-target-count">{target===null?t(`${number(answered)} answered today · No target set`, `আজ ${number(answered)}টি উত্তর দিয়েছ · লক্ষ্য সেট করা হয়নি`):t(`${number(answered)} answered today · Target ${number(target)}`, `আজ ${number(answered)}টি উত্তর দিয়েছ · লক্ষ্য ${number(target)}টি`)}</p>
   {target!==null&&<><progress aria-label={t('Daily question target progress','দৈনিক প্রশ্নের লক্ষ্যে অগ্রগতি')} max={target} value={Math.min(target,answered)}/>{answered>=target&&<p className="em-target-met">{t('Daily target met','আজকের লক্ষ্য পূরণ হয়েছে')}</p>}</>}
   {!draft?<button type="button" className="em-formula-link" onClick={()=>setDraft({date:local===null?'':date,target:target===null?'':String(target)})}>{t('Edit date or target','তারিখ বা লক্ষ্য বদলাও')}</button>:<form onSubmit={e=>{e.preventDefault();if(!validDate||!validTarget)return;setStored(old=>({exams:[...(Array.isArray(old?.exams)?old.exams:[]).filter(x=>x?.id!==primary),...(draft.date?[{id:primary,date:draft.date}]:[])],dailyTarget:draft.target?Number(draft.target):null}));setDraft(null);}}>
    <label>{t('Exam date','পরীক্ষার তারিখ')}<input type="date" value={draft.date} onChange={e=>setDraft({...draft,date:e.target.value})}/></label>
    <button className="em-formula-link" type="button" disabled={!draft.date} onClick={()=>setDraft({...draft,date:''})}>{t('Clear date','তারিখ সরাও')}</button>
    <label>{t('Questions per day (1–9999)','প্রতিদিনের প্রশ্ন (১–৯৯৯৯)')}<input type="number" min="1" max="9999" step="1" inputMode="numeric" value={draft.target} onChange={e=>setDraft({...draft,target:e.target.value})}/></label>
    <div className="em-goal-actions"><button type="submit" className="primary" disabled={!validDate||!validTarget}>{t('Save','সেভ করো')}</button><button className="em-formula-link" type="button" onClick={()=>setDraft(null)}>{t('Cancel','বাতিল')}</button></div>
   </form>}
  </>}
 </section>;
}
