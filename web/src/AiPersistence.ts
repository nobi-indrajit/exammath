// Where the AI questions and the automations live. In the app the shell owns them, in its encrypted
// private store, so a background fire can add to them with the app closed and so nothing depends on the
// WebView's localStorage. In the browser build there is no shell, and localStorage is the store.
import type * as React from 'react';
import {useEffect,useRef,useState} from 'react';
import type {AiQuestion} from './AiGate';
import type {Automation} from './AiAutomations';

export type AiStored={chapter:string;level:string;createdAt:number;provider:string;model:string;question:AiQuestion};
type ShellState={hasKey?:boolean;provider?:string;model?:string;questions?:unknown[];automations?:unknown[]};

const shell=():ShellState|undefined=>{
 if(typeof window==='undefined')return undefined;
 const state=(window as unknown as {atlasAiState?:ShellState}).atlasAiState;
 return state&&typeof state==='object'?state:undefined;
};
export const shellPresent=()=>!!shell();

const readLocal=<T,>(key:string,fallback:T):T=>{
 try{const raw=localStorage.getItem(key);return raw?JSON.parse(raw) as T:fallback;}catch{return fallback;}
};
const writeLocal=(key:string,value:unknown)=>{try{localStorage.setItem(key,JSON.stringify(value));}catch{/* full: the shell is the store in the app */}};

function useSynced<T>(storageKey:string,field:'questions'|'automations',command:string,windowVar:string){
 const [rows,setRows]=useState<T[]>(()=>readLocal<T[]>(storageKey,[]));
 const ref=useRef(rows);ref.current=rows;
 useEffect(()=>{
  const adopt=()=>{const incoming=shell()?.[field];if(Array.isArray(incoming)){ref.current=incoming as T[];setRows(incoming as T[]);}};
  const questions=()=>{if(field!=='questions')return;const incoming=(window as unknown as {atlasAiQuestionsOut?:T[]}).atlasAiQuestionsOut;if(Array.isArray(incoming)){ref.current=incoming;setRows(incoming);}};
  adopt();window.addEventListener('atlas-ai-state',adopt);window.addEventListener('atlas-ai-questions',questions);
  return()=>{window.removeEventListener('atlas-ai-state',adopt);window.removeEventListener('atlas-ai-questions',questions);};
 },[field]);
 const commit=(update:React.SetStateAction<T[]>)=>{
  const next=typeof update==='function'?update(ref.current):update;ref.current=next;setRows(next);
  if(shellPresent()){(window as unknown as Record<string,unknown>)[windowVar]=JSON.stringify(next);console.info(command);}
  else writeLocal(storageKey,next);
 };
 return [rows,commit,{ready:true}] as const;
}

export const useAiQuestions=()=>useSynced<AiStored>('ai-questions.v1','questions','ATLAS_AI:SAVE_QUESTIONS','atlasAiQuestions');
export const useAiAutomations=()=>useSynced<Automation>('ai-automations.v1','automations','ATLAS_AI:SAVE_AUTOMATIONS','atlasAiAutomations');

/** Tell the shell the last questions of a level in the app's own ramp order, for its background fires. */
export const cacheAnchors=(chapter:string,level:string,anchors:unknown[])=>{
 if(!shellPresent())return;
 (window as unknown as {atlasAiAnchors?:string}).atlasAiAnchors=JSON.stringify({chapter,level,anchors});
 console.info('ATLAS_AI:SET_ANCHORS');
};
