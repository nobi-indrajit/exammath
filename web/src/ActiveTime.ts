import {useEffect,useRef} from 'react';
export function useActiveTime(active:boolean,add:(ms:number)=>void){
 const live=useRef(add);live.current=add;
 useEffect(()=>{if(!active)return;let last=document.hidden?null:performance.now();
  function flush(){const now=performance.now();if(last!==null){const ms=Math.min(11_000,Math.max(0,Math.round(now-last)));if(ms)live.current(ms);}last=document.hidden?null:now;}
  function pause(){flush();last=null;}
  const timer=window.setInterval(flush,10_000);document.addEventListener('visibilitychange',flush);window.addEventListener('pagehide',pause);
  return ()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',flush);window.removeEventListener('pagehide',pause);pause();};
 },[active]);
}
export function durationShort(ms:number,lang='en'){const s=Math.floor(ms/1000);const h=Math.floor(s/3600),m=Math.floor(s%3600/60);const d=(n:number)=>lang==='bn'?String(n).replace(/[0-9]/g,x=>'০১২৩৪৫৬৭৮৯'[Number(x)]):String(n);if(s<60)return `${d(s)}${lang==='bn'?' সেকেন্ড':'s'}`;return [h?`${d(h)}${lang==='bn'?' ঘণ্টা':'h'}`:'',m?`${d(m)}${lang==='bn'?' মিনিট':'m'}`:''].filter(Boolean).join(' ');}
export function duration(ms:number,lang='en'){const s=Math.floor(ms/1000);const h=Math.floor(s/3600),m=Math.floor(s%3600/60);const d=(n:number)=>lang==='bn'?String(n).replace(/[0-9]/g,x=>'০১২৩৪৫৬৭৮৯'[Number(x)]):String(n);return [h?`${d(h)}${lang==='bn'?' ঘণ্টা':'h'}`:'',m?`${d(m)}${lang==='bn'?' মিনিট':'m'}`:'',`${d(s%60)}${lang==='bn'?' সেকেন্ড':'s'}`].filter(Boolean).join(' ');}
export function patternKey(id:string){return /^g-\d+-\d+-/.exec(id)?.[0];}
