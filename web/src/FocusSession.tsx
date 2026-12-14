import React,{useEffect,useState} from 'react';
import {useLocalState} from '@instinct/files';
type Focus={start:number;until:number;answered:number;ended?:true};
const length=25*60_000;
export function useFocusSession(){
 const [stored,set,state]=useLocalState<Focus|null>('focus-session.v1',null);
 const session=stored&&Number.isFinite(stored.until)&&stored.until-stored.start===length&&Number.isSafeInteger(stored.answered)?stored:null;
 const add=(count:number,at:number)=>{if(session&&!session.ended&&at>=session.start&&at<session.until&&count>0)set(old=>old&&!old.ended&&at>=old.start&&at<old.until?{...old,answered:old.answered+count}:old);};
 return {session,ready:state.ready,add,start:()=>{const start=Date.now();set({start,until:start+length,answered:0});},end:()=>set(old=>old?{...old,ended:true}:null),clear:()=>set(null)};
}
export function FocusSession({focus,bn}:{focus:ReturnType<typeof useFocusSession>;bn:boolean}){
 const [now,tick]=useState(Date.now),f=focus.session;
 useEffect(()=>{tick(Date.now());if(!f||f.ended)return;const update=()=>tick(Date.now());const id=window.setInterval(update,1000);document.addEventListener('visibilitychange',update);return()=>{window.clearInterval(id);document.removeEventListener('visibilitychange',update);};},[f?.until,f?.ended]);
 const t=(en:string,local:string)=>bn?local:en;const seconds=Math.max(0,Math.ceil(((f?.until??now)-now)/1000)),active=f&&!f.ended&&seconds>0;
 return <section className="em-study-goal em-focus-session em-goal-tile a-test" onClick={f||!focus.ready?undefined:focus.start} role={f?undefined:"button"} tabIndex={f?undefined:0} onKeyDown={e=>{if(!f&&focus.ready&&(e.key==="Enter"||e.key===" ")){e.preventDefault();focus.start();}}}><h2>{t('25-minute focus','২৫ মিনিট মন দিয়ে পড়া')}</h2><p>{t('A quiet timer in the app. It does not change phone notifications.','অ্যাপের মধ্যে শব্দহীন সময়গণনা। ফোনের নোটিফিকেশন বদলাবে না।')}</p>{f?<><p>{active?`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`:t('Focus session ended','মন দিয়ে পড়ার সময় শেষ')}</p><p>{t(`${f.answered} answered in this session`,`এই সময়ে ${f.answered}টি উত্তর দিয়েছ`)}</p><button type="button" className="em-formula-link" onClick={active?focus.end:focus.clear}>{active?t('End focus session','এখনই শেষ করো'):t('Dismiss summary','ফল সরাও')}</button></>:<button type="button" className="em-formula-link" disabled={!focus.ready} onClick={focus.start}>{t('Start focus session','শুরু করো')}</button>}</section>;
}
