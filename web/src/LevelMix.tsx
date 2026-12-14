import React,{useState} from 'react';
import {Icon} from './Icons';
export function mixLevels<T>(a:T[],b:T[]){const result:T[]=[];for(let j=0;j<Math.max(a.length,b.length);j++){if(j<a.length)result.push(a[j]);if(j<b.length)result.push(b[j]);}return result;}
export function LevelMix({levels,bn,t,start,ready}:{levels:{id:string;size:number}[];bn:boolean;t:(s:string)=>string;start:(a:string,b:string)=>void;ready:boolean}){
 const available=levels.filter(x=>x.size>0); const [selected,set]=useState<string[]>([]);
 if(available.length<2)return null;
 const enough=selected.length===2;
 return <details className="em-mix-card"><summary><span className="ic" aria-hidden="true"><Icon name="checklist" size={18}/></span><span><b>{bn?'দুই স্তর মিশিয়ে অনুশীলন':'Mix two levels'}</b><small>{bn?'সেভ করা অগ্রগতি বদলাবে না':'Saved progress stays as it is'}</small></span><span className="chev" aria-hidden="true"><Icon name="chevron_right" size={20}/></span></summary>
 <div className="em-mix-body"><p>{bn?'একই অধ্যায়ের দুটি স্তর বেছে নাও।':'Choose two levels in this chapter.'}</p>
 <div className="em-goal-actions">{available.map(l=><button className="pyq-study-chip" key={l.id} type="button" aria-pressed={selected.includes(l.id)} disabled={!selected.includes(l.id)&&selected.length===2} onClick={()=>set(s=>s.includes(l.id)?s.filter(x=>x!==l.id):[...s,l.id])}>{t(l.id)}</button>)}</div>
 <button className="primary" type="button" disabled={!ready||!enough} onClick={()=>start(selected[0],selected[1])}>{bn?'মিশ্র রাউন্ড শুরু করো':'Start mixed-level round'}</button>
 {!enough&&<p className="em-mix-hint">{bn?'শুরু করতে দুইটি স্তর বেছে নাও।':'Pick two levels to start.'}</p>}
 </div></details>;
}
