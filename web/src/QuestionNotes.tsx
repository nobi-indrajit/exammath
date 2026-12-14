import React,{useEffect,useState} from 'react';
import {useLocalState} from '@instinct/files';
type Note=[string,string];
export function QuestionNotes({id,bn,open,onOpenChange,onNoteState}:{id:string;bn:boolean;open?:boolean;onOpenChange?:(open:boolean)=>void;onNoteState?:(has:boolean)=>void}){
 const [notes,save,state]=useLocalState<Note[]>('question-notes.v1',[]);
 const prior=(Array.isArray(notes)?notes:[]).find(x=>Array.isArray(x)&&x[0]===id&&typeof x[1]==='string')?.[1]??'';
 const [draft,setDraft]=useState(prior),[confirm,showConfirm]=useState(false);
 const t=(en:string,local:string)=>bn?local:en;
 useEffect(()=>{setDraft(prior);},[prior,id]);
 useEffect(()=>{onNoteState?.(!!prior);},[prior,onNoteState]);
 function persist(value:string){save(old=>[...(Array.isArray(old)?old:[]).filter(x=>Array.isArray(x)&&x[0]!==id),...(value?[[id,value] as Note]:[])]);showConfirm(false);}
 const body=<><label>{t('Note for this question','এই প্রশ্নের নোট')}<textarea maxLength={2000} value={draft} onChange={e=>setDraft(e.target.value)} /></label><p>{t('Saved only on this device. Not included in backup.','শুধু এই ফোনে সেভ হয়, ব্যাকআপে থাকে না।')}</p><div className="em-goal-actions"><button className="em-formula-link" type="button" disabled={!state.ready||!draft.trim()||draft===prior} onClick={()=>persist(draft)}>{t('Save note','নোট সেভ করো')}</button>{prior&&!confirm&&<button className="em-formula-link" type="button" onClick={()=>showConfirm(true)}>{t('Delete note','নোট মুছো')}</button>}</div>{confirm&&<p>{t('Delete this saved note?','সেভ করা নোটটি মুছবে?')} <button className="em-formula-link" type="button" onClick={()=>{persist('');setDraft('')}}>{t('Delete','মুছে দাও')}</button> <button className="em-formula-link" type="button" onClick={()=>showConfirm(false)}>{t('Cancel','বাতিল')}</button></p>}{state.status==='error'&&<p role="alert">{t('Could not save on this device.','এই ফোনে সেভ হয়নি।')}</p>}</>;
 if(open!==undefined){
  if(!open)return null;
  return <section className="em-toolpanel em-question-notes"><div className="em-toolpanel-head"><h2>{t('My note','আমার নোট')}</h2><button className="em-toolpanel-x" type="button" aria-label={t('Close note','নোট বন্ধ করো')} onClick={()=>onOpenChange?.(false)}>×</button></div>{body}</section>;
 }
 return <details className="em-question-notes"><summary>{t('My note','আমার নোট')}{prior?' •':''}</summary>{body}</details>;
}
