import React,{useState} from 'react';
import {Caption,FileButton,Group} from '@instinct/files';
import {useLocale} from './Locale';
import {PROVIDERS,aiShell,keyStore,openKeyEntry,shellProvider,shellCustomName,maskKey,type AiPrefs} from './AiStore';

const words:Record<string,[string,string]>={
 title:['AI questions','AI প্রশ্ন'],
 hint:['Save your own API key and the app can write a new question at any level. The key stays on this phone and is sent only to the provider you pick.','নিজের API কী সেভ করো, তাহলে অ্যাপ যেকোনো স্তরে নতুন প্রশ্ন বানাতে পারবে। কী শুধু এই ফোনে থাকবে, আর শুধু তুমি যে provider বাছবে তার কাছেই যাবে।'],
 open:['Open AI settings','AI সেটিংস খোলো'],
 configured:['Key saved','কী সেভ আছে'],
 missing:['No key yet','এখনও কী নেই'],
 providerLabel:['Provider','Provider'],
 keyHere:['The key is typed on the phone’s own screen and kept in this app’s private encrypted storage. It is not in the study backup, not in Google Drive, and never enters the page you are looking at.','কী ফোনের নিজের স্ক্রিনে লেখা হয় আর অ্যাপের নিজস্ব এনক্রিপ্ট করা স্টোরেজে থাকে। পড়ার ব্যাকআপে নেই, Google Drive-এ নেই, আর তুমি যে পেজটা দেখছ তার ভেতরেও আসে না।'],
 keyBrowser:['In a browser the key is kept in this browser only. The website has no Drive backup, so it is never copied anywhere.','ব্রাউজারে কী শুধু এই ব্রাউজারেই থাকবে। ওয়েবসাইটে Drive ব্যাকআপ নেই, তাই এটা কোথাও কপি হয় না।'],
 keyStale:['This app build has no private storage for a key yet. Update the app to save one.','এই অ্যাপ বিল্ডে কী রাখার নিজস্ব স্টোরেজ এখনও নেই। নতুন বিল্ড ইনস্টল করলে সেভ করা যাবে।'],
 saved:['Key saved.','কী সেভ হয়েছে।'],
 removed:['Key removed from this phone.','এই ফোন থেকে কী মুছে গেছে।'],
 key:['API key','API কী'],
 save:['Save key','কী সেভ করো'],
 remove:['Remove key','কী মুছো'],
 marked:['AI questions are marked AI everywhere and kept apart from the app’s own bank, so a bank update never overwrites them.','AI প্রশ্ন সব জায়গায় AI লেখা থাকে আর অ্যাপের নিজের ব্যাংক থেকে আলাদা থাকে, তাই ব্যাংক আপডেট হলে সেগুলো মুছে যায় না।'],
};
export function AiPanel({prefs,ready}:{prefs:AiPrefs;setPrefs:(p:AiPrefs)=>void;ready:boolean}){
 const lang=useLocale();
 const txt=(k:string)=>words[k]?.[lang==='en'?0:1]??k;
 const shell=aiShell();
 const [draft,setDraft]=useState('');
 const [note,setNote]=useState<string|null>(null);
 const hasKey=keyStore.has();
 const providerId=shell==='native'?shellProvider():prefs.provider;
 const customName=shell==='native'?shellCustomName():'';
 const providerLabel=providerId==='custom'
  ?(customName||PROVIDERS.find(p=>p[0]==='custom')?.[1]||'Custom')
  :(PROVIDERS.find(p=>p[0]===providerId)?.[1]??providerId);
 if(shell==='stale')return <Group label={txt('title')} heading><Caption>{txt('keyStale')}</Caption></Group>;
 return <Group label={txt('title')} heading>
  <Caption>{txt('hint')}</Caption>
  <p className="ai-status" data-on={hasKey?'1':'0'}><b>{providerLabel}</b> · {hasKey?txt('configured'):txt('missing')}</p>
  {shell==='native'
   ?<div className="pyq-actions"><FileButton onClick={()=>{openKeyEntry();setNote(txt('open'));}}>{txt('open')}</FileButton></div>
   :<div className="ai-keyrow">
     <input className="ai-key" type="password" autoComplete="off" spellCheck={false} aria-label={txt('key')}
      placeholder={PROVIDERS.find(p=>p[0]===prefs.provider)?.[2]??''} value={draft} disabled={!ready}
      onChange={e=>setDraft(e.target.value)}/>
     <FileButton disabled={!ready||!draft.trim()} onClick={()=>{keyStore.save(draft.trim());setDraft('');setNote(txt('saved'));}}>{txt('save')}</FileButton>
     {hasKey&&<FileButton variant="secondary" disabled={!ready} onClick={()=>{keyStore.clear();setNote(txt('removed'));}}>{txt('remove')}</FileButton>}
    </div>}
  {hasKey&&shell!=='native'&&<p className="ai-status" data-on="1">{maskKey(keyStore.get())}</p>}
  {note&&<p className="ai-msg" data-ok="1" role="status">{note}</p>}
  <Caption>{shell==='native'?txt('keyHere'):txt('keyBrowser')}</Caption>
  <Caption>{txt('marked')}</Caption>
 </Group>;
}
