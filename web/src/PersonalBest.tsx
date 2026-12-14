import React from 'react';
import {useLocalState} from '@instinct/files';
import {duration} from './ActiveTime';
type Best=[string,number];
export function usePersonalBest(){
 const [rows,save,state]=useLocalState<Best[]>('personal-best.v1',[]);
 const table=new Map((Array.isArray(rows)?rows:[]).filter(x=>Array.isArray(x)&&typeof x[0]==='string'&&Number.isFinite(x[1])&&x[1]>0));
 return {table,record:(key:string,ms:number)=>{if(!state.ready||!Number.isFinite(ms)||ms<=0)return false;const old=table.get(key);if(old!==undefined&&old<=ms)return false;save(prev=>{const next=new Map(Array.isArray(prev)?prev.filter(x=>Array.isArray(x)&&typeof x[0]==='string'):[]);if((next.get(key)??Infinity)>ms){next.delete(key);next.set(key,ms);}return Array.from(next).slice(-400);});return old!==undefined;}};
}
export function BestLine({ms,improved,bn}:{ms:number|undefined;improved:boolean;bn:boolean}){return ms?<p className="em-note">{improved?(bn?'নতুন ব্যক্তিগত রেকর্ড! ':'New personal best! '):(bn?'দ্রুততম নির্ভুল সময়: ':'Fastest perfect time: ')}{duration(ms,bn?'bn':'en')}</p>:null;}
