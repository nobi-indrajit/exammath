import {useEffect,useRef,useState} from 'react';
export type SlowQuestion={id:string;ms:number};
export const isSlow=(ms:number)=>ms>90000;
export function useQuestionPace(key:string,active:boolean){
 const round=key.split(':',1)[0];
 const states=useRef({round,items:new Map<string,{ms:number;since:number|null;frozen:boolean}>()});
 if(states.current.round!==round)states.current={round,items:new Map()};
 const state=states.current.items.get(key)??{ms:0,since:null,frozen:false};
 states.current.items.set(key,state);
 const [,tick]=useState(0);
 useEffect(()=>{const s=state;if(!active||s.frozen)return;
  function pause(){if(s.since!==null){s.ms+=Math.max(0,performance.now()-s.since);s.since=null;}}
  function resume(){if(!document.hidden&&!s.frozen&&s.since===null)s.since=performance.now();}
  function visibility(){if(document.hidden)pause();else resume();tick(x=>x+1);}
  resume();const timer=window.setInterval(()=>tick(x=>x+1),1000);
  document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',pause);window.addEventListener('pageshow',resume);
  return ()=>{pause();window.clearInterval(timer);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',pause);window.removeEventListener('pageshow',resume);};
 },[active,key,state]);
 const s=state;
 const elapsed=()=>s.ms+(s.since===null?0:Math.max(0,performance.now()-s.since));
 return {ms:elapsed(),finish:()=>{s.ms=elapsed();s.since=null;s.frozen=true;return s.ms;}};
}
