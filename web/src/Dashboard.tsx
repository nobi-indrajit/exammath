import React,{useEffect,useRef,useState} from 'react';
import {Caption,FileButton,Group,useLocalState} from '@instinct/files';
import {useLocale,useText,num} from './Locale';
import {currentStreak,dayDate,msToNextStudyDay,studyDay,type DailyLog} from './DailyStats';
import {duration} from './ActiveTime';

export function Dashboard({log,chapters,answers,standing,onOpenChapter,back,ready,status,calendar}:{log:DailyLog;chapters?:Record<string,number>;answers?:Record<string,number>;standing?:Record<string,[number,number]>;onOpenChapter?:(chapter:string)=>void;back:()=>void;ready:boolean;status:string;calendar:boolean}){
 const t=useText(),lang=useLocale();
 const [today,setToday]=useState(studyDay),[month,shift]=useState(0);
 const focus=useRef<HTMLHeadingElement>(null);
 const topTime=Object.entries(chapters??{}).filter(([,ms])=>Number.isFinite(ms)&&ms>=60000).sort((a,b)=>b[1]-a[1]).slice(0,4);
 // Chapters where he is both slow and wrong: the two signals that cost marks together.
 const slowWrong=Object.entries(standing??{}).map(([chapter,[tries,right]])=>{const ms=chapters?.[chapter]??0;const n=answers?.[chapter]??0;if(tries<5||!ms||n<10)return null;const pct=Math.round(100*right/tries);const secs=Math.round(ms/1000/n);return {chapter,pct,secs};}).filter((x):x is {chapter:string;pct:number;secs:number}=>!!x&&x.pct<70&&x.secs>54).sort((a,b)=>b.secs-a.secs).slice(0,3);
 useEffect(()=>focus.current?.focus(),[]);
 useEffect(()=>{let timer:number;
  const tick=()=>{setToday(studyDay());window.clearTimeout(timer);timer=window.setTimeout(tick,msToNextStudyDay()+60)};
  tick();document.addEventListener('visibilitychange',tick);
  return ()=>{window.clearTimeout(timer);document.removeEventListener('visibilitychange',tick)};
 },[]);
 const dt=dayDate(today), shown=new Date(Date.UTC(dt.getUTCFullYear(),dt.getUTCMonth()+month,1));
 const startDay=shown.getTime()/86_400_000;
 const totalDays=new Date(Date.UTC(shown.getUTCFullYear(),shown.getUTCMonth()+1,0)).getUTCDate();
 const [,answered,right,time]=log.find(x=>x[0]===today)??[today,0,0,0];
 const [storedFreeze,setFreeze,freezeState]=useLocalState<number[]>('streak-freezes.v1',[]);
 const freezes=Array.from(new Set((Array.isArray(storedFreeze)?storedFreeze:[]).filter(Number.isInteger))).slice(0,2);
 const yesterday=today-1, missed=!log.some(r=>r[0]===yesterday&&r[1]>0);
 const canFreeze=freezeState.ready&&freezes.length<2&&missed&&!freezes.includes(yesterday)&&(log.some(r=>r[0]===yesterday-1&&r[1]>0)||freezes.includes(yesterday-1));
 const [confirmFreeze,setConfirmFreeze]=useState<number|null>(null);
 const streak=currentStreak(log,today,freezes);
 const fmt=(x:number)=>num(x,lang);
 const localeTag=lang==='bn'?'bn-IN':'en-IN';
 const monthFormat=new Intl.DateTimeFormat(localeTag,{month:'long',year:'numeric',timeZone:'UTC'});
 const dateFormat=new Intl.DateTimeFormat(localeTag,{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
 const weekdays=lang==='bn'?['সোম','মঙ্গল','বুধ','বৃহঃ','শুক্র','শনি','রবি']:['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
 const measurements=[['Questions answered',fmt(answered)],['Accuracy',answered?`${fmt(Math.round(right/answered*100))}%`:'–'],['Active study time',duration(time,lang)]];
 return <section className="math-view math-dashboard" aria-labelledby="math-dashboard-title">
  <FileButton variant="ghost" onClick={back}>{t('← Modes')}</FileButton>
  <p className="math-kicker">{t('YOUR STUDY')}</p><h1 id="math-dashboard-title" tabIndex={-1} ref={focus}>{t('Study dashboard')}</h1>
  <p className="pyq-muted">{dateFormat.format(dt)} · {t('India time')}</p>
  {!ready?<p role="status">{t('Loading study activity…')}</p>:<><div className="math-dash-stats">{measurements.map(([label,value])=><div className="math-dash-stat" key={label}><strong>{value}</strong><span>{t(label)}</span></div>)}</div>
  <p className="math-dash-note">{t(answered?'Accuracy counts answered questions. Submitted or expired tests count once; blanks don’t count.':'Answer a Practice question or finish a Test to start tracking your accuracy.')}</p>
  {calendar&&<section className="math-dash-streakblock"><h2 className="math-dash-h">{t('Study streak')}</h2><div className="math-dash-streak"><strong>{streak===366?`${fmt(streak)}+`:fmt(streak)}</strong><span>{t(streak===1?'day in a row':'days in a row')}</span></div>
    <p className="math-dash-note">{t('Answer at least one question to mark a day. Today can still extend yesterday’s streak.')}</p>
    <p className="math-dash-pill">{lang==='bn'?`স্ট্রিক বাঁচানোর সুযোগ বাকি: ${2-freezes.length}`:`Streak freezes left: ${2-freezes.length}`}</p>{canFreeze&&<FileButton onClick={()=>setConfirmFreeze(yesterday)}>{lang==='bn'?'গতকালকে স্ট্রিক ফ্রিজ দাও':'Freeze yesterday'}</FileButton>}{confirmFreeze===yesterday&&canFreeze&&<div><p>{lang==='bn'?'একটি সুযোগ খরচ হবে। উত্তরের হিসাবে কিছু যোগ হবে না।':'Uses one freeze. No answers will be added to your history.'}</p><FileButton onClick={()=>{setFreeze([...freezes,yesterday]);setConfirmFreeze(null);}}>{lang==='bn'?'ফ্রিজ করো':'Use one freeze'}</FileButton><FileButton onClick={()=>setConfirmFreeze(null)}>{lang==='bn'?'বাতিল':'Cancel'}</FileButton></div>}
    <div className="math-dash-calendar"><div className="math-dash-calhead"><button aria-label={t('Previous month')} disabled={month<=-11} onClick={()=>shift(v=>v-1)}>‹</button><h3 aria-live="polite">{monthFormat.format(shown)}</h3><button aria-label={t('Next month')} disabled={month>=0} onClick={()=>shift(v=>v+1)}>›</button></div>
    <div className="math-dash-days" role="list" aria-label={monthFormat.format(shown)}>{weekdays.map(w=><span aria-hidden="true" className="math-dash-weekday" key={w}>{w}</span>)}{Array.from({length:(shown.getUTCDay()+6)%7},(_,i)=><span aria-hidden="true" key={`space-${i}`}/>)}{Array.from({length:totalDays},(_,i)=>{
      const d=startDay+i,attempted=log.find(x=>x[0]===d)?.[1]??0,label=`${dateFormat.format(dayDate(d))}${attempted?`, ${fmt(attempted)} ${t('answered')}`:''}`;
      return <span role="listitem" aria-label={label} aria-current={today===d?'date':undefined} data-active={attempted>0} data-frozen={attempted===0&&freezes.includes(d)} data-future={d>today} key={d}>{fmt(i+1)}{attempted===0&&freezes.includes(d)?" ❄":""}</span>;
    })}</div><p className="math-dash-note math-dash-legend"><i aria-hidden="true"/> {t('At least one answer')}</p></div></section>}
  </>}
  {slowWrong.length>0&&<Group label={t('Where slow and wrong meet')} heading><div className="math-dash-time">{slowWrong.map(x=><div key={x.chapter}><button type="button" className="math-dash-link" onClick={()=>onOpenChapter?.(x.chapter)}><span>{t(x.chapter)}</span><b>{lang==='bn'?`${num(x.pct)}% · ${num(x.secs)} সেকেন্ড`:`${num(x.pct)}% · ${num(x.secs)}s`}<span className="math-dash-chev" aria-hidden="true">›</span></b></button></div>)}</div><Caption>{lang==='bn'?'যেখানে গতি পরীক্ষার চেয়ে ধীর আর সঠিকতা ৭০%-এর কম, সেখানে আগে সময় কমানোই লাভ।':'Where the pace is slower than the exam and accuracy is under 70%, cutting time there pays first.'}</Caption></Group>}
  {topTime.length>0&&<Group label={t('Where your time goes')} heading><div className="math-dash-time">{topTime.map(([chapter,ms])=>{const n=answers?.[chapter]??0;const secs=n>=10?Math.round(ms/1000/n):0;return <div key={chapter}><span>{t(chapter)}{secs>0&&<i>{lang==='bn'?`প্রশ্নে ${num(secs)} সেকেন্ড · পরীক্ষায় ৫৪ সেকেন্ড`:`${num(secs)}s a question · the exam gives 54s`}</i>}</span><b>{duration(ms,lang)}</b></div>;})}</div></Group>}
  <Caption>{t('Tracks activity from this update on this browser.')} {t(status)}</Caption>
 </section>;
}
