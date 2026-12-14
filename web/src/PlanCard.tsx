import React from 'react';
import {FileButton} from '@instinct/files';
import type {Plan} from './StudyPlan';
import {useLocale,useText,num} from './Locale';

export function PlanCard({plan,ready,status,start}:{plan:Plan;ready:boolean;status:string;start:()=>void}){
 const t=useText(),lang=useLocale(),fmt=(n:number)=>num(n,lang);
 const count=plan.items.reduce((a,b)=>a+b.count,0);
 return <section className="math-plan" aria-labelledby="math-plan-title">
 <div className="math-plan-head"><div><p className="math-kicker">{t('TODAY’S PLAN')}</p><h2 id="math-plan-title">{t('What should I study today?')}</h2></div><span className="math-plan-count">{fmt(count)} {t('Questions')}</span></div>
 {ready?<><p>{t(plan.kind==='focus'?'Start with the topics where you missed more answers recently.':plan.kind==='diagnostic'?'Start with a short check of four basics. It’s too early to call any topic a weak spot.':'Keep the basics fresh with a short mixed review. Your recent results don’t show a clear weak spot.')}</p>
 <ul className="math-plan-topics">{plan.items.map(item=>{const focus=plan.focus.find(f=>f.chapter===item.chapter);return <li key={item.chapter}><div><strong>{t(item.chapter)}</strong>{focus&&<small>{lang==='bn'?`${fmt(focus.r)}/${fmt(focus.n)} সঠিক · গত ১৪ দিন`:`${fmt(focus.r)}/${fmt(focus.n)} correct · last 14 days`}</small>}</div><span aria-label={`${fmt(item.count)} ${t('Questions')}`}>{fmt(item.count)}</span></li>})}</ul>
 <FileButton variant="primary" onClick={start}>{t('Start today’s plan')}</FileButton><small className="math-plan-foot">{t('Untimed · Generated questions · Activity stays on this browser')} {t(status)}</small></>:<p role="status">{t('Loading study activity…')}</p>}
 </section>;
}
