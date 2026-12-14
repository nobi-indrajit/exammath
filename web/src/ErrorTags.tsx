import React,{useState} from 'react';
import {readTags,writeTags} from './ErrorTagStore';
const choices=[['calculation','Calculation slip','হিসাবের গোলমাল'],['formula','Forgot the formula','সূত্র ভুলে গেছি'],['misread','Misread the question','প্রশ্ন পড়তে ভুল'],['guess','Guessed','অনুমান করেছি']] as const;
type Tag=typeof choices[number][0];
export function ErrorTagPick({attempt,questionId,bn,when}:{attempt:string;questionId:string;bn:boolean;when:number}){
 const [tag,setTag]=useState<Tag|undefined>(()=>{try{return readTags().find(x=>x.questionId===questionId)?.tag;}catch{return undefined;}});
 const [status,setStatus]=useState<'saved'|'failed'|null>(null);
 function save(next:Tag){try{const all=readTags();const prior=all.find(x=>x.questionId===questionId);const rows=all.filter(x=>x.questionId!==questionId);rows.push({attempt:prior?.attempt??attempt,questionId,tag:next,when:prior?.when??when});writeTags(rows);setTag(next);setStatus('saved');}catch{setStatus('failed');}}
 return <div className="em-error-tags" role="group" aria-label={bn?'ভুলের ধরন':'Mistake type'}><p>{bn?'কেন ভুল হলো? চাইলে একটি কারণ বেছে নাও।':'Why did you miss this? Pick a reason if you want.'}</p><div>{choices.map(([value,en,local])=><button type="button" key={value} aria-pressed={tag===value} onClick={()=>save(value)}>{bn?local:en}</button>)}</div>{status&&<p role="status">{status==='saved'?(bn?'ভুলের ধরন সেভ হয়েছে।':'Mistake type saved.'):(bn?'ভুলের ধরন সেভ হয়নি।':'Mistake type wasn’t saved.')}</p>}</div>;
}
