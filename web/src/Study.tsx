import React,{useMemo,useState} from 'react';
import {Caption,FileButton,Group} from '@instinct/files';
import {EmptyStudy} from './Design';
import {useText,useLocale,languageQuestion,bankLabel,type Bilingual} from './Locale';
export type SearchItem=Bilingual&{id:string;chapter:string;level?:string;paper?:string;number?:number};
export type Score={when:number;kind:'practice'|'test';right:number;total:number;seconds?:number};
export const normalize=(s:string)=>s.normalize('NFC').toLowerCase().replace(/[০-৯]/g,d=>String('০১২৩৪৫৬৭৮৯'.indexOf(d))).replace(/\s+/g,' ').trim();
export function StudySearch<T extends SearchItem>({entries,chapters,start,source,roundSize}:{entries:T[],chapters:Record<string,string>,start:(qs:T[],ordered?:boolean)=>void,source:(q:T)=>string,roundSize:number}){
 const lang=useLocale(),t=useText();
 const [query,setQuery]=useState(''),[page,setPage]=useState(0);
 const index=useMemo(()=>entries.map(q=>({q,text:normalize([q.q,q.en?.[0],q.chapter,chapters[q.chapter],q.paper,q.paper&&bankLabel(q.paper,'bn'),q.level].join(' '))})),[entries,chapters]);
 const words=normalize(query).split(' ').filter(Boolean);
 const matches=words.length?index.filter(({text})=>words.every(w=>text.includes(w))).map(({q})=>q):[];
 const visible=matches.slice(page*12,(page+1)*12);
 return <Group label={t('Search questions')} heading><label className="pyq-filter"><span>{t('Enter a keyword, chapter or number')}</span><input type="search" value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}} placeholder={lang==='bn'?'শতকরা, সুদ, ২৪০…':'percentage, interest, 240…'} maxLength={100}/></label><p className="pyq-muted" role="status">{words.length?(lang==='en'?`${matches.length.toLocaleString('en-IN')} matches`:`${matches.length.toLocaleString('en-IN')}টি প্রশ্ন মিলেছে`):(lang==='bn'?'প্রশ্নের শব্দ, অধ্যায়ের নাম বা সংখ্যা দিয়ে খোঁজো।':'Search by a word in the question, a chapter name, or a number.')}</p>{matches.length>0&&<><FileButton onClick={()=>start(matches)}>{lang==='bn'?`এই ফল থেকে ${Math.min(roundSize,matches.length)}টি প্রশ্ন অনুশীলন করো`:`Practise ${Math.min(roundSize,matches.length)} ${Math.min(roundSize,matches.length)===1?'question':'questions'} from these results`}</FileButton><div className="pyq-saved">{visible.map(q=><button key={q.id} className="pyq-search-item" onClick={()=>start([q],true)}><span lang={lang}>{languageQuestion(q,lang).q}</span><small>{source(q)}{!q.paper&&q.level?` · ${t(q.level)}`:''}</small></button>)}</div>{matches.length>12&&<div className="pyq-actions"><FileButton variant="secondary" disabled={page===0} onClick={()=>setPage(p=>p-1)}>{t('Previous results')}</FileButton><FileButton variant="secondary" disabled={(page+1)*12>=matches.length} onClick={()=>setPage(p=>p+1)}>{t('Next results')}</FileButton></div>}</>}</Group>
}
const f=new Intl.DateTimeFormat('en-IN',{month:'short',day:'numeric'});
export function ScoreHistory({scores,status,back}:{scores:Score[];status:string;back:()=>void}){
 const lang=useLocale(),t=useText();
 const [filter,setFilter]=useState<'all'|'practice'|'test'>('all');
 const rounds=scores.filter(s=>filter==='all'||s.kind===filter);
 const shown=rounds.slice(-12);
 const points=shown.map((s,i)=>[shown.length<2?152:38+i/(shown.length-1)*231,117-93*s.right/s.total]);
 return <section className="math-view"><FileButton variant="ghost" onClick={back}>{t('← Practice')}</FileButton><div className="math-kicker">{t('ON THIS DEVICE')}</div><h1>{t('Score history')}</h1><p className="pyq-muted">{t('Completed rounds only. Up to 100 scores are kept on this browser and device.')}</p><Caption>{status}</Caption><div role="group" aria-label={t('Filter scores')} className="pyq-actions">{(['all','practice','test'] as const).map(k=><button type="button" className="pyq-study-chip" aria-pressed={k===filter} key={k} onClick={()=>setFilter(k)}>{t(k==='all'?'All':k==='practice'?'Practice':'Test')}</button>)}</div>{shown.length===0?<EmptyStudy kind="history"/>:<><figure className="pyq-chart"><figcaption>{lang==='bn'?`শেষ ${shown.length}টি রাউন্ডের নির্ভুলতা`:`Accuracy, last ${shown.length} ${shown.length===1?'round':'rounds'}`}</figcaption><svg role="img" aria-label={t('Accuracy across completed rounds; exact scores follow below')} viewBox="0 0 300 139"><path className="pyq-chart-grid" d="M38 24H269 M38 70.5H269 M38 117H269"/><text x="2" y="28">100%</text><text x="8" y="74">50%</text><text x="14" y="121">0%</text>{points.length>1&&<polyline className="pyq-chart-line" points={points.map(p=>p.join(',')).join(' ')}/>} {points.map(([x,y],i)=><circle className="pyq-chart-dot" key={i} cx={x} cy={y} r="3.6"/>)}</svg></figure><ol className="pyq-history-list">{[...shown].reverse().map((s,i)=><li key={`${s.when}-${i}`}><span>{t(s.kind==='test'?'Test':'Practice')} · {f.format(s.when)}</span><strong>{s.right} / {s.total} · {Math.round(100*s.right/s.total)}%</strong></li>)}</ol></>}</section>
}
