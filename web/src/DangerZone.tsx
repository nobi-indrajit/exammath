import React,{useEffect,useRef,useState} from 'react';
import {Caption,FileButton} from '@instinct/files';
import {useLocale} from './Locale';

type DriveState={email?:string;copies?:number;savedAt?:number;deleted?:number;status?:string};

const words={
 title:['More options','আরও অপশন'],
 wipe:['Delete all data','সব ডেটা মুছুন'],
 wipeNote:['Removes everything you have done in this app on this phone.','এই ফোনে অ্যাপে তুমি যা করেছ, সব মুছে যাবে।'],
 backups:['Delete backups','ব্যাকআপ মুছুন'],
 backupsNote:['Removes the backup copies saved in your own Google Drive.','তোমার Google Drive-এ রাখা ব্যাকআপের কপিগুলো মুছে যাবে।'],
 wipeTitle:['Delete all data?','সব ডেটা মুছবেন?'],
 wipeList:['This deletes, on this phone:','এই ফোনে এগুলো মুছে যাবে:'],
 wipeItems:[
  ['practice history and every answer you have given','অনুশীলনের হিসাব আর তুমি দেওয়া প্রতিটি উত্তর'],
  ['progress and level state for every chapter','প্রতিটি অধ্যায়ের অগ্রগতি ও স্তরের অবস্থা'],
  ['bookmarks and saved mistakes','বুকমার্ক আর সেভ করা ভুল'],
  ['questions you saved from the AI feature','AI থেকে সেভ করা প্রশ্ন'],
  ['notes, study target, streak and settings','নোট, পড়ার লক্ষ্য, স্ট্রিক আর সেটিং'],
 ],
 wipeKeep:['The question bank stays. It is part of the app, not your data.','প্রশ্নের ভান্ডার থাকবে। ওটা অ্যাপের অংশ, তোমার হিসাব নয়।'],
 wipeType:['Type DELETE to confirm','নিশ্চিত করতে DELETE লেখো'],
 wipeDo:['Delete all data','সব ডেটা মুছুন'],
 backupsTitle:['Delete backups?','ব্যাকআপ মুছবেন?'],
 backupsWhere:['backup files in the app folder of','টি ব্যাকআপ ফাইল আছে এই অ্যাকাউন্টে:'],
 backupsSafe:['Your study data on this phone is not touched.','এই ফোনের পড়ার হিসাব মুছবে না।'],
 backupsNone:['There are no backups to delete. Nothing will be removed.','মোছার মতো কোনো ব্যাকআপ নেই। কিছু মুছবে না।'],
 backupsChecking:['Checking your Drive…','Drive দেখে নেওয়া হচ্ছে…'],
 backupsDo:['Delete','মুছুন'],
 close:['Close','বন্ধ করো'],
 done:['Your Drive backup is gone; this phone’s data is untouched.','Drive-এর ব্যাকআপ আর নেই; এই ফোনের হিসাব অটুট আছে।'],
 deletedWord:['backups deleted.','টি ব্যাকআপ মুছে গেছে।'],
};
const txt=(k:keyof typeof words,lang:string)=>{const v=words[k] as string[];return lang==='en'?v[0]:v[1];};

export function DangerZone(){
 const lang=useLocale();
 const seenRef=useRef<DriveState|null>(null);
 const [drive,setDrive]=useState<DriveState>({copies:-1});
 const [open,setOpen]=useState(false);
 const [sheet,setSheet]=useState<'none'|'wipe'|'backups'>('none');
 const [typed,setTyped]=useState('');
 const [deleted,setDeleted]=useState<number|null>(null);
 useEffect(()=>{
  const read=()=>{
   const holder=window as Window&{atlasDriveResult?:DriveState};
   const next=holder.atlasDriveResult;
   if(!next||next===seenRef.current)return;
   seenRef.current=next;
   setDrive(next);
   if(typeof next.deleted==='number'&&next.deleted>=0)setDeleted(next.deleted);
  };
  window.addEventListener('atlas-drive-result',read);
  read();
  console.info('ATLAS_DRIVE:STATUS');
  return()=>window.removeEventListener('atlas-drive-result',read);
 },[]);
 const copies=typeof drive.copies==='number'?drive.copies:-1;
 function wipeAll(){
  try{Object.keys(localStorage).filter(k=>k.startsWith('exammath.')).forEach(k=>localStorage.removeItem(k));}catch{}
  window.location.reload();
 }
 return <section className="danger-group" aria-label={txt('title',lang)}>
  <button type="button" className="danger-toggle" aria-expanded={open} onClick={()=>{setOpen(!open);if(open){setSheet('none');setTyped('');}}}>
   <span>{txt('title',lang)}</span>
   <span className="danger-caret" aria-hidden="true">{open?'\u25be':'\u25b8'}</span>
  </button>
  {open&&<div className="danger-zone">
   <button type="button" className="danger-row" onClick={()=>{setDeleted(null);setTyped('');setSheet('wipe');}}>
    <span>{txt('wipe',lang)}</span><small>{txt('wipeNote',lang)}</small>
   </button>
   <button type="button" className="danger-row" onClick={()=>{setDeleted(null);setSheet('backups');console.info('ATLAS_DRIVE:STATUS');}}>
    <span>{txt('backups',lang)}</span><small>{txt('backupsNote',lang)}</small>
   </button>
   {sheet==='wipe'&&<div className="danger-sheet" role="dialog" aria-label={txt('wipeTitle',lang)}>
    <strong>{txt('wipeTitle',lang)}</strong>
    <p>{txt('wipeList',lang)}</p>
    <ul>{(words.wipeItems as string[][]).map((item,i)=><li key={i}>{lang==='en'?item[0]:item[1]}</li>)}</ul>
    <p>{txt('wipeKeep',lang)}</p>
    <label className="danger-type"><span>{txt('wipeType',lang)}</span><input value={typed} onChange={e=>setTyped(e.currentTarget.value)} autoCapitalize="characters" spellCheck={false}/></label>
    <div className="pyq-actions">
     <FileButton variant="secondary" onClick={()=>{setSheet('none');setTyped('');}}>{txt('close',lang)}</FileButton>
     <FileButton disabled={typed.trim().toUpperCase()!=='DELETE'} onClick={wipeAll}>{txt('wipeDo',lang)}</FileButton>
    </div>
   </div>}
   {sheet==='backups'&&<div className="danger-sheet" role="dialog" aria-label={txt('backupsTitle',lang)}>
    <strong>{txt('backupsTitle',lang)}</strong>
    {copies>0?<>
     <p>{copies} {txt('backupsWhere',lang)} <b dir="ltr">{drive.email||'Google Drive'}</b></p>
     <p>{txt('backupsSafe',lang)}</p>
     <div className="pyq-actions">
      <FileButton variant="secondary" onClick={()=>setSheet('none')}>{txt('close',lang)}</FileButton>
      <FileButton onClick={()=>{console.info('ATLAS_DRIVE:DELETE_BACKUPS');setSheet('none');}}>{txt('backupsDo',lang)} {copies}</FileButton>
     </div>
    </>:<>
     <p>{copies===0?txt('backupsNone',lang):txt('backupsChecking',lang)}</p>
     <div className="pyq-actions"><FileButton variant="secondary" onClick={()=>setSheet('none')}>{txt('close',lang)}</FileButton></div>
    </>}
   </div>}
   {deleted!==null&&<Caption>{deleted} {txt('deletedWord',lang)} {txt('done',lang)}</Caption>}
  </div>}
 </section>;
}
