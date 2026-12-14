import React,{useEffect,useRef,useState} from 'react';
import {Caption,FileButton} from '@instinct/files';
import {useLocale,optionsDefault} from './Locale';
import {decodeBackup,encodeBackup,type BackupData} from './Backup';
import {readPortableStorage} from './DriveSnapshot';
export type DriveState={status:string;busy:boolean;email:string;auto:boolean;canAuto:boolean;reconnect:boolean;conflict:boolean;conflictAck:boolean;autoRefused:number;copies:number;savedAt:number;code?:string;createdTime?:string};
export type CloudProps={data:BackupData;knownPast:Set<string>;knownChapters:Set<string>;knownIds:{get:(id:string)=>{answer:number}|undefined};ready:boolean;visible:boolean;sync:()=>boolean;commit:(x:BackupData)=>boolean;offerRestore:boolean};
const current=(data:BackupData)=>data.portable?{...data,deviceState:readPortableStorage(localStorage)}:data;
const fingerprint=()=>JSON.stringify(readPortableStorage(localStorage));
const send=(s:string)=>console.info('ATLAS_DRIVE:'+s);
const w=window as Window&{atlasDriveResult?:DriveState;atlasDriveExport?:string};
const words:Record<string,[string,string]>={
 title:['Google Drive backup','Google Drive-এ ব্যাকআপ'],
 hint:['Keep a copy of your study data in your own Drive. Studying still works offline.','পড়ার হিসাবের একটা কপি নিজের Drive-এ রাখো। ইন্টারনেট ছাড়াও পড়তে পারবে।'],
 account:['Connected account','যে অ্যাকাউন্টে ব্যাকআপ যাবে'],
 connect:['Sign in with Google','Google দিয়ে সাইন ইন করো'],
 reconnect:['Reconnect Google Drive','Google Drive আবার কানেক্ট করো'],
 disconnect:['Disconnect','কানেকশন বন্ধ করো'],
 disconnectNote:['Disconnecting does not delete your local data or the backup in Drive.','কানেকশন বন্ধ করলে ফোনের হিসাব বা Drive-এর ব্যাকআপ মুছবে না।'],
 save:['Back up to Drive','Drive-এ ব্যাকআপ রাখো'],
 open:['Restore from Drive','Drive থেকে পড়ার হিসাব ফেরাও'],
 offer:['Already backed up on another phone? Connect the same Google account to look for your backup.','অন্য ফোনে ব্যাকআপ আছে? খুঁজতে সেই Google অ্যাকাউন্ট কানেক্ট করো।'],
 check:['Review Drive backup','Drive-এর ব্যাকআপ দেখো'],
 preview:['Review before restoring','ফেরানোর আগে দেখে নাও'],
 date:['Drive backup created','Drive ব্যাকআপের তারিখ'],
 unknownDate:['Date unavailable','তারিখ জানা যায়নি'],
 answers:['Recorded answers','রেকর্ড হওয়া উত্তর'],
 restore:['Restore this backup','এই ব্যাকআপ ফেরাও'],
 restoreScope:['This restores the data in this backup (activity, scores, bookmarks, mistakes, revision and settings), not individual in-progress answers or skipped questions.','এতে ব্যাকআপের পড়ার হিসাব, স্কোর, বুকমার্ক, ভুল, রিভিশন ও সেটিং ফেরে। চলতি রাউন্ডের একেকটি উত্তর বা এড়ানো প্রশ্ন ফেরে না।'],
 changedDuringReview:['This phone’s data changed while the preview was open. Review the backup again.','দেখার সময় ফোনের পড়ার হিসাব বদলেছে। আবার ব্যাকআপটি দেখে নাও।'],
 restorePending:['Finish or cancel the restore preview first.','আগে ব্যাকআপ ফেরাও বা বাতিল করো।'],
 auto:['Back up automatically after a round or when you leave the app','রাউন্ড শেষে বা অ্যাপ থেকে বেরোলে নিজে থেকেই ব্যাকআপ নাও'],
 enableNote:['Connect your Google account to turn on automatic backup.','নিজে থেকে ব্যাকআপ নিতে আগে Google অ্যাকাউন্ট কানেক্ট করো।'],
 last:['Last confirmed backup','শেষ ব্যাকআপ'],
 busy:['Connecting to Google Drive…','Google Drive-এর সঙ্গে যোগাযোগ হচ্ছে…'],
 connected:['Drive connected.','Drive কানেক্ট হয়েছে।'],
 saved:['Backup saved in your Drive.','তোমার Drive-এ ব্যাকআপ সেভ হয়েছে।'],
 restored:['Study data restored on this phone.','এই ফোনে পড়ার হিসাব ফিরেছে।'],
 missing:['No backup was found in this account. Nothing changed.','এই অ্যাকাউন্টে কোনও ব্যাকআপ পাওয়া যায়নি। কিছুই বদলায়নি।'],
 conflict:['Drive has a different backup. To make this phone’s copy the latest, choose Back up to Drive and confirm. You can review that backup before restoring. This phone’s data has not changed.','Drive-এ অন্য একটি ব্যাকআপ আছে। এই ফোনের হিসাবকে সর্বশেষ ব্যাকআপ করতে Drive-এ ব্যাকআপ রাখো বেছে নিয়ে নিশ্চিত করো। Drive থেকে ফেরানো আপাতত বন্ধ; এই ফোনের হিসাব বদলায়নি।'],
 reconnectNote:['Drive needs your permission again. Tap to reconnect. Your study data is still on this phone.','Drive আবার অনুমতি চাইছে। কানেক্ট করতে ট্যাপ করো। পড়ার হিসাব ফোনেই আছে।'],
 disconnected:['Drive disconnected.','Drive-এর কানেকশন বন্ধ হয়েছে।'],
 invalid:['This backup could not be read or saved. Nothing changed.','এই ব্যাকআপ খোলা বা সেভ করা গেল না। কিছুই বদলায়নি।'],
 invalidBackup:['This is not a backup this app can restore. Nothing changed.','এই ব্যাকআপ থেকে হিসাব ফেরানো গেল না। কিছুই বদলায়নি।'],
 localError:['Could not prepare the backup. Try saving a file or code.','ব্যাকআপ তৈরি করা গেল না। ফাইল বা কোড দিয়ে চেষ্টা করো।'],
 network:['Could not reach Drive. Check your internet and try again. Local study still works.','Drive-এ পৌঁছানো গেল না। ইন্টারনেট দেখে আবার চেষ্টা করো। ফোনে পড়তে কোনও সমস্যা নেই।'],
 signInFailed:['Google sign-in did not work. Try again, or use a backup file or code.','Google সাইন ইন হল না। আবার চেষ্টা করো, অথবা ব্যাকআপ ফাইল বা কোড ব্যবহার করো।'],
 denied:['Google did not allow Drive access. Check the account’s access, or use a backup file or code.','Google Drive-এ ঢোকার অনুমতি দেয়নি। অ্যাকাউন্টের অনুমতি দেখো, অথবা ব্যাকআপ ফাইল বা কোড ব্যবহার করো।'],
 restoreStorage:['Some restored data could not save on this phone. Your Drive backup is unchanged.','ফোনে ফেরানো সব হিসাব সেভ করা গেল না। Drive-এর ব্যাকআপ বদলায়নি।'],
 empty:['Answer a question or save a bookmark before backing up to Drive.','Drive-এ ব্যাকআপ নেওয়ার আগে একটা প্রশ্নের উত্তর দাও বা বুকমার্ক সেভ করো।'],
 days:['days with answers','দিন উত্তর দিয়েছ'],
 rounds:['saved rounds','টা সেভ করা রাউন্ড'],
 cancel:['Cancel','বাতিল করো'],
 dismiss:['Dismiss','সরিয়ে দাও'],
 autoRefused:['Last automatic backup attempt was refused','শেষ অটো ব্যাকআপের চেষ্টা আটকে গিয়েছিল'],
 copies:['copies in Drive','কপি আছে Drive-এ'],
 autoRefusedWhat:['Automatic backup resumes once the two copies match.','দুটো কপি মিলে গেলে অটো ব্যাকআপ আবার চলবে।'],
 accountMismatch:['The Drive account did not match. Nothing changed.','Drive-এর অ্যাকাউন্ট মিলল না। কিছুই বদলায়নি।'],
 ready:['Finish the current round to save or restore.','সেভ করতে বা ফেরত আনতে আগে রাউন্ড শেষ করো।'],
 replace:['Replace this phone’s study data?','এই ফোনের পড়ার হিসাব বদলাতে চাও?'],
 replaceHint:['This replaces your current study data; it does not merge it. Save a local backup first if you want to keep both.','এতে ফোনের পড়ার হিসাব বদলে যাবে। দুটো হিসাব এক হবে না। দুটোই রাখতে চাইলে আগে ফোনের ব্যাকআপ নাও।'],
};
const empty:DriveState={status:'',busy:false,email:'',auto:false,canAuto:false,reconnect:false,conflict:false,conflictAck:false,autoRefused:0,copies:-1,savedAt:0};
export function CloudPanel(p:CloudProps){
 const [state,setState]=useState(empty),[localError,fail]=useState(''),[working,setWorking]=useState(false),[saveIntro,intro]=useState(false);
 const [review,setReview]=useState<{data:BackupData;createdTime?:string;fingerprint:string}|null>(null);
 const [ignored,setIgnored]=useState(false);
 const latest=useRef(p);latest.current=p;const confirming=useRef(false);confirming.current=saveIntro||!!review;
 const reviewed=useRef(false), autoAsked=useRef(false), reloadAfterAck=useRef(false);
 const seen=useRef<DriveState|null>(null);
 useEffect(()=>()=>{if(reviewed.current)send('CANCEL_RESTORE');},[]);
 const lang=useLocale(),txt=(key:string)=>words[key]?.[lang==='en'?0:1]??'';
 useEffect(()=>{
  function receive(){const next=w.atlasDriveResult;if(!next||next===seen.current)return;seen.current=next;setState(next);setWorking(next.busy);if(next.status==='restored'&&reloadAfterAck.current){reloadAfterAck.current=false;window.location.reload();return;}if(next.status==='read'&&typeof next.code==='string'){
   const props=latest.current;
   const decoded=decodeBackup(next.code,optionsDefault,props.knownPast,props.knownChapters,props.knownIds);
   if(!decoded.ok||!props.ready){fail(decoded.ok?'ready':'invalidBackup');send('CANCEL_RESTORE');setWorking(false);return;}
   try{const before=fingerprint();reviewed.current=true;confirming.current=true;fail('');setReview({data:decoded.data,createdTime:next.createdTime,fingerprint:before});}catch{fail('restoreStorage');send('CANCEL_RESTORE');}
  }}
  function automatic(){if(latest.current.sync()&&!confirming.current)prepare('AUTO');}
  function prepare(op:string){const x=latest.current;if(op==='AUTO'?!x.sync():!x.ready)return;let code:string;try{code=encodeBackup(current(x.data));}catch{if(op!=='AUTO')fail('localError');return;}if(!decodeBackup(code,optionsDefault,x.knownPast,x.knownChapters,x.knownIds).ok){if(op!=='AUTO')fail('localError');return;}w.atlasDriveExport=code;send(op);}
  window.addEventListener('atlas-drive-result',receive);window.addEventListener('atlas-drive-check',automatic);receive();send('STATUS');return()=>{window.removeEventListener('atlas-drive-result',receive);window.removeEventListener('atlas-drive-check',automatic);};
 },[]);
 function request(op:string){fail('');intro(false);setWorking(true);send(op);}
 function save(){if(review)return;intro(false);let code:string;try{code=encodeBackup(current(p.data));}catch{fail('localError');return;}if(!decodeBackup(code,optionsDefault,p.knownPast,p.knownChapters,p.knownIds).ok){fail('localError');return;}w.atlasDriveExport=code;request(state.conflict?'SAVE_CONFIRMED':'SAVE');}
 useEffect(()=>{
  if(!p.visible&&p.offerRestore&&p.ready&&state.email&&!state.reconnect&&!state.busy&&!working&&!ignored&&!review&&!autoAsked.current){autoAsked.current=true;request('OPEN');}
 },[p.visible,p.offerRestore,p.ready,state.email,state.reconnect,state.busy,working,ignored,review]);
 const fresh=p.offerRestore&&!ignored;
 function cancelReview(){reviewed.current=false;confirming.current=false;setReview(null);setIgnored(true);send('CANCEL_RESTORE');}
 function applyReview(){
  if(!review||!p.ready)return;
  try{if(fingerprint()!==review.fingerprint){cancelReview();fail('changedDuringReview');return;}}catch{fail('restoreStorage');return;}
  if(!p.commit(review.data)){fail('restoreStorage');return;}
  reviewed.current=false;confirming.current=false;setReview(null);setIgnored(true);reloadAfterAck.current=!!review.data.portable;setWorking(true);send('RESTORED');
 }
 if(!p.visible&&!fresh&&!review&&!state.reconnect)return null;
 if(!p.visible&&!fresh&&!review)return <div className="pyq-feedback" role="status"><Caption>{txt('reconnectNote')}</Caption><FileButton variant="secondary" disabled={working} onClick={()=>request('CONNECT')}>{txt('reconnect')}</FileButton></div>;
 const notice=p.visible&&state.conflict&&!state.conflictAck;const message=localError?txt(localError):state.busy?txt('busy'):state.reconnect?txt('reconnectNote'):state.conflict?(notice?txt('conflict'):''):txt(state.status);
 return <section className="math-backup" aria-labelledby="atlas-cloud-title"><h3 id="atlas-cloud-title">{txt('title')}</h3><p>{txt('hint')}</p>
 {state.email&&<p>{txt('account')}: <b dir="ltr" style={{overflowWrap:'anywhere'}}>{state.email}</b></p>}
 {state.savedAt>0&&<Caption>{txt('last')}: {new Date(state.savedAt).toLocaleString(lang==='bn'?'bn-IN':'en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'})}{state.copies>0?' · '+state.copies+' '+txt('copies'):''}</Caption>}
 {message&&<p role={localError?'alert':'status'} className={localError?'math-backup-warning':undefined}>{message}</p>}
 {p.visible&&state.autoRefused>0&&<Caption>{txt('autoRefused')}: {new Date(state.autoRefused).toLocaleString(lang==='bn'?'bn-IN':'en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'})}. {txt('autoRefusedWhat')}</Caption>}
 {notice&&<div className="math-backup-actions"><FileButton variant="secondary" disabled={working} onClick={()=>{send('CONFLICT_ACK');setState(s=>({...s,conflictAck:true}));}}>{txt('dismiss')}</FileButton></div>}
 {(!state.email||state.reconnect)&&<div className="math-backup-actions"><FileButton disabled={working} onClick={()=>request('CONNECT')}>{txt(state.reconnect?'reconnect':'connect')}</FileButton></div>}
 {!p.visible&&fresh&&!review&&<p>{txt('offer')}</p>}{!p.visible&&state.email&&!review&&!state.reconnect&&<div className="math-backup-actions"><FileButton disabled={!p.ready||working} onClick={()=>request('OPEN')}>{txt('check')}</FileButton><FileButton variant="secondary" onClick={()=>setIgnored(true)}>{txt('cancel')}</FileButton></div>}{p.visible&&state.email&&<><div className="math-backup-actions"><FileButton disabled={!p.ready||working||state.reconnect||!!review} onClick={()=>{fail('');intro(true);}}>{txt('save')}</FileButton><FileButton variant="secondary" disabled={!p.ready||working||state.reconnect||!!review} onClick={()=>request('OPEN')}>{txt('open')}</FileButton></div>
 {!p.ready&&<Caption>{txt('ready')}</Caption>}
 <label style={{display:'flex',alignItems:'flex-start',gap:'.5rem',margin:'.75rem 0',cursor:'pointer'}}><input style={{width:'auto',marginTop:'.27em',flexShrink:0}} type="checkbox" checked={state.auto} disabled={working||!state.canAuto||!!review} onChange={e=>request(e.target.checked?'AUTO_ON':'AUTO_OFF')}/> <span>{txt('auto')}</span></label>{!state.canAuto&&<Caption>{txt('enableNote')}</Caption>}
 <div className="math-backup-actions"><FileButton variant="secondary" disabled={working} onClick={()=>{if(review)cancelReview();request('DISCONNECT');}}>{txt('disconnect')}</FileButton></div><Caption>{txt('disconnectNote')}</Caption></>}
 {review&&<div className="math-backup-confirm" role="group" aria-label={txt('preview')}><strong>{txt('preview')}</strong><p>{txt('date')}: {review.createdTime&&!Number.isNaN(Date.parse(review.createdTime))?new Date(review.createdTime).toLocaleString(lang==='bn'?'bn-IN':'en-IN'):txt('unknownDate')}</p><p>{txt('answers')}: {review.data.daily.reduce((n,x)=>n+x[1],0).toLocaleString(lang==='bn'?'bn-IN':'en-IN')}</p><p>{review.data.portable?(lang==='bn'?'এতে সেভ করা উত্তর, এড়ানো প্রশ্ন, স্কোর, অগ্রগতি আর সেটিং ফিরবে।':'This backup restores saved answers, skips, scores, progress and study settings.'):txt('restoreScope')}</p>{!p.offerRestore&&<p>{txt('replaceHint')}</p>}<div className="math-backup-actions"><FileButton disabled={!p.ready||working} onClick={applyReview}>{txt('restore')}</FileButton><FileButton variant="secondary" onClick={cancelReview}>{txt('cancel')}</FileButton></div></div>}
 {saveIntro&&<div className="math-backup-confirm"><p>{state.conflict?(lang==='bn'?'এই ফোনের হিসাব Drive-এর বর্তমান ব্যাকআপের জায়গায় সর্বশেষ ব্যাকআপ হবে। আগের কপিটা মুছবে না।':'Make this phone’s copy the current Drive backup? The older copy will not be deleted.'):(lang==='bn'?'এই ফোনের পড়ার হিসাব তোমার Drive-এ সেভ হবে।':'Save this phone’s study data to your Drive?')}</p><div className="math-backup-actions"><FileButton disabled={!p.ready||working} onClick={save}>{state.conflict?(lang==='bn'?'নতুন ব্যাকআপ নিশ্চিত করো':'Confirm new backup'):txt('save')}</FileButton><FileButton variant="secondary" onClick={()=>intro(false)}>{txt('cancel')}</FileButton></div></div>}
 </section>;
}
