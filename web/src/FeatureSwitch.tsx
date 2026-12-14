import React from 'react';
import {Icon,type IconName} from './Icons';
/* Material 3 switch, built to the component spec: 52x32 track, 24px thumb growing to 28px when on,
   2px outline when off, primary track when on. It is a checkbox input with role="switch" so TalkBack
   reads it as a switch and reports its state, rather than a drawn imitation. */
export function FeatureSwitch({checked,disabled,onChange,label}:{checked:boolean;disabled?:boolean;onChange:(v:boolean)=>void;label:string}){
 return <span className="em-switch"><input type="checkbox" role="switch" aria-label={label} checked={checked} disabled={disabled} onChange={e=>onChange(e.currentTarget.checked)}/></span>;
}
export function FeatureRow({icon,title,note,id,children}:{icon:IconName;title:string;note?:string;id?:string;children:React.ReactNode}){
 return <div className="em-feature-row">
  <span className="em-feature-ic" aria-hidden="true"><Icon name={icon} size={20}/></span>
  <span className="em-feature-text"><span className="em-feature-title">{title}</span>{note&&<small id={id}>{note}</small>}</span>
  {children}
 </div>;
}
/* One line per feature, written only where the switch's effect is unambiguous in the code.
   A row without a note stays tight rather than carrying a sentence that guesses. */
export const featureNotes:Record<string,[string,string]>={
 ai:['Adds the AI question panel and automations in Settings.','সেটিংসে AI প্রশ্নের প্যানেল ও অটোমেশন যোগ করে।'],
 search:['Adds the question search screen.','প্রশ্ন খোঁজার স্ক্রিন যোগ করে।'],
 font:['Adds the question text size control.','প্রশ্নের লেখার মাপ বদলানোর নিয়ন্ত্রণ যোগ করে।'],
 revision:['Adds bookmarks and the revision list.','বুকমার্ক আর রিভিশনের তালিকা যোগ করে।'],
 scores:['Adds the score history list.','স্কোরের ইতিহাসের তালিকা যোগ করে।'],
 mini:['Adds short tests for one chapter.','একটি অধ্যায়ের ছোট টেস্ট যোগ করে।'],
 similar:['Adds More of this type after an answer.','উত্তর দেওয়ার পরে একই ধরনের প্রশ্নের বোতাম যোগ করে।'],
 time:['Counts the time you spend in practice.','অনুশীলনে কত সময় দিলে তা গোনে।'],
 penalty:['Mock tests subtract a mark for each wrong answer.','মক টেস্টে প্রতিটি ভুল উত্তরে এক নম্বর কাটে।'],
 adaptive:['Adds adaptive practice, which shifts difficulty with your answers.','উত্তর অনুযায়ী কঠিনতা বদলায় এমন অনুশীলন যোগ করে।'],
 notebook:['Adds the printable mistake notebook.','ছাপানোর যোগ্য ভুলের খাতা যোগ করে।'],
 ladder:['Adds spaced revision of questions you have finished.','শেষ করা প্রশ্নের বিরতি দিয়ে রিভিশন যোগ করে।'],
 dashboard:['Adds the study dashboard with your totals.','মোট হিসাবসহ পড়ার ড্যাশবোর্ড যোগ করে।'],
 calendar:['Adds the streak calendar.','নিয়মিত পড়ার ক্যালেন্ডার যোগ করে।'],
 plan:['Adds Today’s plan on the home screen.','হোম স্ক্রিনে আজকের পরিকল্পনা যোগ করে।'],
 backup:['Adds saving and restoring your progress.','আপনার অগ্রগতি সেভ ও ফিরিয়ে আনার সুবিধা যোগ করে।'],
 distractors:['Shows the wrong answers you have picked more than once.','একই প্রশ্নে একাধিকবার বেছে নেওয়া ভুল উত্তর দেখায়।'],
 mixed:['Adds mixed practice that pulls from several chapters.','একাধিক অধ্যায় থেকে প্রশ্ন নেওয়া মিশ্র অনুশীলন যোগ করে।'],
 weekly:['Adds the weekly weakness report.','সাপ্তাহিক দুর্বলতার হিসাব যোগ করে।'],
};
export const featureIcons:Record<string,IconName>={
 ai:'bolt',search:'search',font:'description',revision:'bookmark',scores:'bar_chart',mini:'checklist',similar:'shuffle',
 time:'timer',penalty:'percent',adaptive:'speed',notebook:'description',ladder:'history',drills:'bolt',dashboard:'bar_chart',
 calendar:'calendar_month',plan:'checklist',backup:'cloud_upload',distractors:'sell',mixed:'shuffle',weekly:'bar_chart',widget:'calendar_month',
};
