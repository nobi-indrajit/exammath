import React,{useState} from 'react';
import {Caption,FileButton} from '@instinct/files';
import {languageQuestion,useLocale,useText,type Bilingual,num} from './Locale';
import {repeatedDistractors,type DistractorLog} from './Distractors';
type Q=Bilingual&{id:string;chapter:string;answer:number};
export function DistractorView<T extends Q>({log,bank,start,status}:{log:DistractorLog;bank:Map<string,T>;start:(q:T)=>void;status:string}){
 const t=useText(),lang=useLocale(),f=(n:number)=>num(n,lang);
 const [show,open]=useState(false);
 const all=repeatedDistractors(log).filter(x=>bank.has(x.id)),entries=all.slice(0,12);
 // Nothing repeated yet means nothing to show: a box that says nothing happened is noise.
 if(!all.length)return null;
 return <details className="math-distractors" onToggle={e=>open(e.currentTarget.open)}><summary>{t('Repeated wrong choices')} <span>{f(all.length)}</span></summary>{show&&<><p>{t('See the exact wrong answer you picked at least twice for the same question. Test answers count only after the test ends.')}</p>
 {!entries.length&&<p>{t('No repeated wrong choice yet. A single miss does not count as a pattern.')}</p>}
 {entries.map(({id,count,picked})=>{const raw=bank.get(id)!;const q=languageQuestion(raw,lang);return <article className="math-distractor-item" key={`${id}:${picked}`}><small>{t(q.chapter)}</small><h3>{q.q}</h3><dl><div><dt>{t('Picked')}</dt><dd>{q.options[picked]} <b>×{f(count)}</b></dd></div><div><dt>{t('Correct answer')}</dt><dd>{q.options[q.answer]}</dd></div></dl>{q.solution&&<details className="pyq-review"><summary>{t('See the solution')}</summary><p>{q.solution}</p></details>}<FileButton variant="secondary" onClick={()=>start(raw)}>{t('Retry this question')}</FileButton></article>})}
 {all.length>entries.length&&<Caption>{t('Showing the 12 most repeated choices.')}</Caption>}
 <Caption>{t('Tracks up to 200 recently missed questions on this browser, from this update.')} {t(status)}</Caption></>}</details>;
}
