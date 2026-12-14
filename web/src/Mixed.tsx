import React,{useMemo,useState} from 'react';
import {FileButton} from '@instinct/files';
import {useText,useLocale,bankLabel,num} from './Locale';
type Entry={id:string;chapter:string;exam?:string;paper?:string;level?:string};
function shuffle<T,>(a:T[],random=Math.random){for(let k=a.length-1;k>0;k--){const j=Math.floor(random()*(k+1));[a[k],a[j]]=[a[j],a[k]];}return a;}
export function balancedRound<T extends Entry>(items:T[],limit:number,random=Math.random){
 const groups=new Map<string,T[]>(),ids=new Set<string>();
 for(const q of items){if(ids.has(q.id))continue;ids.add(q.id);const same=groups.get(q.chapter);if(same)same.push(q);else groups.set(q.chapter,[q]);}
 for(const group of groups.values())shuffle(group,random);
 const round:T[]=[];while(round.length<limit){const keys=shuffle([...groups.keys()],random);if(!keys.length)break;for(const c of keys){const group=groups.get(c)!;round.push(group.pop()!);if(!group.length)groups.delete(c);if(round.length===limit)break;}}
 return round;
}
export function Mixed<T extends Entry>({generated,past,start,ready}:{generated:T[];past:T[];start:(list:T[])=>void;ready:boolean}){
 const lang=useLocale(),t=useText(),fmt=(n:number)=>num(n,lang);
 const [bank,setBank]=useState('generated'),[exam,setExam]=useState('All');
 const examOf=(q:Entry)=>q.exam??'WBPSC Clerkship';
 const bankRows=useMemo(()=>bank==='generated'?generated:past.filter(q=>exam==='All'||examOf(q)===exam),[bank,exam,past,generated]);
 const chapterCount=new Set(bankRows.map(q=>q.chapter)).size, size=Math.min(10,bankRows.length), spread=Math.min(chapterCount,size);
 const exams=[...new Set(past.map(examOf))];
 return <details className="math-mixed" open><summary>{t('Mixed random practice')}</summary><p>{t('Switch chapters within one untimed round. The app picks from different chapters before repeating one.')}</p>
 <div className="pyq-actions" role="group" aria-label={t('Question bank')}>
 {['generated','past'].map(k=><button type="button" key={k} className="pyq-study-chip" aria-pressed={bank===k} onClick={()=>{setBank(k);setExam('All')}}>{t(k==='generated'?'Generated practice':'Real past papers')}</button>)}
 </div>
 {bank==='past'&&<label className="pyq-filter"><span>{t('Exam')}</span><select value={exam} onChange={e=>setExam(e.target.value)}>{['All',...exams].map(x=><option key={x} value={x}>{t(bankLabel(x,lang))}</option>)}</select></label>}
 <p className="math-mixed-count" role="status">{lang==='bn'?`${fmt(size)}টি প্রশ্ন · ${fmt(spread)}টি অধ্যায়`:`${fmt(size)} questions · ${fmt(spread)} chapters`}{bank==='past'?` · ${t('Verified selections, not a full paper')}`:''}</p>
 <FileButton variant="primary" disabled={!ready||spread<2} onClick={()=>start(balancedRound(bankRows,size))}>{t('Start mixed round')}</FileButton>
 {ready&&spread<2&&<p className="math-mixed-why" role="status">{lang==='bn'?'মিশ্র রাউন্ডে কমপক্ষে ২টি অধ্যায়ের প্রশ্ন দরকার। এখন এই বাছাইয়ে '+fmt(chapterCount)+'টি অধ্যায় আছে।':'A mixed round needs questions from at least 2 chapters. This selection has '+fmt(chapterCount)+'.'}</p>}
 </details>;
}
