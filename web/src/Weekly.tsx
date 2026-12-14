import React from 'react';
import {Caption,FileButton} from '@instinct/files';
import type {ChapterLog} from './StudyPlan';
import {dayDate} from './DailyStats';
import {useLocale,useText} from './Locale';
export function weekSummary(log:ChapterLog,end:number){
 const chapters=new Map<string,{chapter:string;attempts:number;right:number}>();let total=0;
 for(const [d,data] of log){if(d>end||d<end-6)continue;for(const [chapter,[n,r]] of Object.entries(data)){
  const old=chapters.get(chapter);chapters.set(chapter,{chapter,attempts:(old?.attempts??0)+n,right:(old?.right??0)+r});total+=n;
 }}
 const eligible=[...chapters.values()].filter(x=>x.attempts>=5);
 const focus=eligible.filter(x=>x.attempts-x.right>=2&&x.right/x.attempts<.8).sort((a,b)=>a.right/a.attempts-b.right/b.attempts||b.attempts-a.attempts||a.chapter.localeCompare(b.chapter)).slice(0,3);
 return {total,focus,enough:eligible.length};
}
export function Weekly({log,today,ready,status,practice}:{log:ChapterLog;today:number;ready:boolean;status:string;practice:(c:string)=>void}){
 const lang=useLocale(),t=useText(),loc='en-IN',fmt=(n:number)=>n.toLocaleString(loc);
 const {total,focus,enough}=weekSummary(log,today),date=new Intl.DateTimeFormat(loc,{day:'numeric',month:'short',timeZone:'UTC'});
 return <details className="math-weekly"><summary>{t('Weekly weakness report')}</summary><p className="math-weekly-date">{date.format(dayDate(today-6))} – {date.format(dayDate(today))} · {t('India time')}</p>
 {!ready?<p role="status">{t('Loading study activity…')}</p>:<><p>{lang==='bn'?`গত ৭ দিনে ${fmt(total)}টি উত্তর।`:`${fmt(total)} answered in the last 7 days.`}</p>
 {focus.length?<ul>{focus.map(x=><li key={x.chapter}><div><h3>{t(x.chapter)}</h3><p>{fmt(x.right)}/{fmt(x.attempts)} {t('correct in this chapter')} · {fmt(Math.round(x.right/x.attempts*100))}%</p></div><FileButton variant="secondary" onClick={()=>practice(x.chapter)}>{t('Practice 5')}</FileButton></li>)}</ul>:<p>{t(enough?'No clear weak chapter this week. Keep practicing a mix of topics.':'Not enough answers yet. Try at least five questions in a chapter to see useful feedback.')}</p>}
 <Caption>{t('A focus chapter has at least five answers and two misses, with under 80% correct. The report uses only this browser’s Practice and completed Test answers.')} {t(status)}</Caption></>}
 </details>;
}
