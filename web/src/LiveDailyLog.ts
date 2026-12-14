import {useCallback,useRef,useState,type SetStateAction} from 'react';
import type {DailyLog} from './DailyStats';
const key='exammath.daily-activity.v1';
function readDaily(){
 try{const raw=localStorage.getItem(key);const list:unknown=raw===null?[]:JSON.parse(raw);if(!Array.isArray(list)||!list.every(row=>Array.isArray(row)&&row.length===4&&row.every(Number.isFinite)))return null;return {raw,list:list as DailyLog};}catch{return null;}
}
export function useLiveDailyLog(){
 const [initial]=useState(readDaily);
 const [log,setLog]=useState<DailyLog>(initial?.list??[]);
 const current=useRef(log),lastRaw=useRef(initial?.raw??null);
 const [status,setStatus]=useState<'saved'|'error'|'unavailable'>(initial?'saved':'unavailable');
 const refresh=useCallback(()=>{
  const latest=readDaily();if(latest&&latest.raw!==lastRaw.current){lastRaw.current=latest.raw;current.current=latest.list;setLog(latest.list);setStatus('saved');}
 },[]);
 const update=useCallback((change:SetStateAction<DailyLog>)=>{
  refresh();const next=typeof change==='function'?change(current.current):change;current.current=next;setLog(next);
  try{const raw=JSON.stringify(next);localStorage.setItem(key,raw);lastRaw.current=raw;setStatus('saved');}catch{setStatus('error');}
 },[refresh]);
 return [log,update,{status,ready:true,message:status==='saved'?'Saved on this device.':status==='error'?'Could not save. Changes last only while this File is open.':'Not saved. Changes last only while this File is open.'},refresh] as const;
}
