import React,{useEffect,useRef,useState} from 'react';
import {Caption,CopyButton,FileButton} from '@instinct/files';
import {useLocale,useText,type Options} from './Locale';
import {BACKUP_LIMIT,decodeBackup,encodeBackup,type BackupData} from './Backup';

type AndroidFileBackup=Window&{atlasBackupExport?:string;atlasBackupResult?:{kind:string;code?:string}};
export function BackupPanel({data,android=false,defaults,knownPast,knownChapters,knownIds,ready,commit,status}:{data:BackupData;android?:boolean;defaults:Options;knownPast:Set<string>;knownChapters:Set<string>;knownIds:{get:(id:string)=>{answer:number}|undefined};ready:boolean;commit:(x:BackupData)=>boolean;status:string}){
 const t=useText(),lang=useLocale();
 const [out,setOut]=useState(''),[input,write]=useState(''),[error,setError]=useState(''),[review,check]=useState<BackupData|null>(null),[applied,setApplied]=useState(false);
 const [fileStatus,setFileStatus]=useState(''),[fileBusy,setFileBusy]=useState(false);
 const fileWindow=window as AndroidFileBackup;
 const readyRef=useRef(ready);readyRef.current=ready;
 const readRef=useRef<(code:string)=>void>(()=>{});
 readRef.current=(code:string)=>{
  if(!readyRef.current){setError('Open Study backup again after you finish the round.');return;}
  const result=decodeBackup(code,defaults,knownPast,knownChapters,knownIds);
  if(!result.ok){setError(result.why==='size'?'This backup file is too large.':result.why==='version'?'This backup version is not supported.':'This is not an ExamMath backup file for this question bank. Nothing was replaced.');return;}
  setError('');check(result.data);
 };
 useEffect(()=>{
  function receive(){const r=fileWindow.atlasBackupResult;delete fileWindow.atlasBackupResult;if(!r)return;setFileBusy(false);
   if(r.kind==='saved'){setFileStatus('Backup file saved. If you chose Drive, check that it finished syncing before uninstalling.');return;}
   if(r.kind==='cancel'){setFileStatus('');return;}
   if(r.kind==='read'&&typeof r.code==='string'){setApplied(false);check(null);readRef.current(r.code);return;}
   setError(r.kind==='size'?'This backup file is too large.':r.kind==='invalid'?'This is not an ExamMath backup file for this question bank. Nothing was replaced.':r.kind==='unavailable'?'Android’s file picker is not available. You can still use a backup code.':r.kind==='saveError'?'Could not save the backup file. Try a different folder or use a backup code.':'Could not open the backup file. Try downloading it first or use a backup code.');
  }
  window.addEventListener('atlas-backup-result',receive);receive();return ()=>window.removeEventListener('atlas-backup-result',receive);
 },[]);
 function pickFile(kind:'SAVE'|'OPEN'){
  if(!ready||fileBusy)return;check(null);setApplied(false);setError('');setFileStatus('');
  if(kind==='SAVE'){const code=encodeBackup(data);const own=decodeBackup(code,defaults,knownPast,knownChapters,knownIds);if(!own.ok){setError(own.why==='size'?'This backup file is too large.':'This browser’s data could not be backed up safely.');return;}fileWindow.atlasBackupExport=code;}
  setFileBusy(true);console.info('ATLAS_BACKUP_FILE:'+kind);
 }
 const codeRef=useRef<HTMLTextAreaElement>(null);
 function exportCode(){const code=encodeBackup(data);const own=decodeBackup(code,defaults,knownPast,knownChapters,knownIds);if(!own.ok){setError(own.why==='size'?'This backup is too large to transfer here.':'This browser’s data could not be backed up safely.');return;}setError('');setOut(code);}
 function read(){setApplied(false);const result=decodeBackup(input,defaults,knownPast,knownChapters,knownIds);if(!result.ok){check(null);setError(result.why==='size'?'This backup is too large to transfer here.':result.why==='version'?'This backup version is not supported.':'This is not a valid Exam Atlas backup for this question bank.');return;}setError('');check(result.data);}
 function restore(){if(!ready||!review)return;if(!commit(review)){setError('Could not restore this backup safely. Nothing was confirmed.');return;}if(review.portable){window.location.reload();return;}check(null);write('');setOut('');setApplied(true);}
 const fmt=(n:number)=>n.toLocaleString(lang==='bn'?'bn-IN':'en-IN');
 return <section className="math-backup" aria-labelledby="math-backup-title">
 <h3 id="math-backup-title">{t('Study backup')}</h3><p>{t('Save a copy of your progress and settings, or move them to another browser. The app does not send the code anywhere.')}</p>
 {android&&<><div className="math-backup-actions"><FileButton disabled={!ready||fileBusy} onClick={()=>pickFile('SAVE')}>{t('Save backup file')}</FileButton><FileButton variant="secondary" disabled={!ready||fileBusy} onClick={()=>pickFile('OPEN')}>{t('Restore backup file')}</FileButton></div>
 <Caption>{t('Choose Drive if it appears in the Android picker, or save the file to Downloads and move it yourself.')}</Caption>
 {fileStatus&&<p role="status">{t(fileStatus)}</p>}</>}
 <div className="math-backup-actions"><FileButton disabled={!ready} onClick={exportCode}>{t('Create backup code')}</FileButton>{out&&<CopyButton text={out} label={t('Copy backup code')} blockedLabel={t('Copy blocked')}/>}</div>
 {out&&<label>{t('Backup code')}<textarea ref={codeRef} readOnly dir="ltr" rows={3} value={out} onFocus={()=>codeRef.current?.select()}/><small>{t('Keep it somewhere private. It contains your study history and settings.')}</small></label>}
 <label>{t('Paste a backup code to restore')}<textarea dir="ltr" rows={3} value={input} maxLength={BACKUP_LIMIT+1} onChange={e=>{write(e.target.value);setError('');check(null);setApplied(false)}} spellCheck={false} autoComplete="off"/></label>
 <div className="math-backup-actions"><FileButton variant="secondary" disabled={!ready||!input.trim()} onClick={read}>{t('Review backup')}</FileButton></div>
 {error&&<p role="alert" className="math-backup-warning">{t(error)}</p>}
 {review&&<div className="math-backup-confirm" role="group" aria-label={t('Confirm backup restore')}><strong>{t('Replace this device’s study data?')}</strong><p>{t('This replaces bookmarks, mistakes, revision, activity, score history and settings. It does not merge them. Back up this device first if you want to keep both.')}</p><ul><li>{fmt(review.daily.filter(x=>x[1]>0).length)} {t('days with answers')}</li><li>{fmt(review.history.length)} {t('saved rounds')}</li></ul><div className="math-backup-actions"><FileButton variant="primary" onClick={restore}>{t('Replace and restore')}</FileButton><FileButton variant="secondary" onClick={()=>check(null)}>{t('Cancel restore')}</FileButton></div></div>}
 {applied&&<p role="status">{t('Backup loaded. Check the storage status below before you close this page.')}</p>}
 <Caption>{t(status)}</Caption>
 </section>;
}
