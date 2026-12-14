import React,{useState} from 'react';
const notes:Record<string,[string,string]>={
 'Percentage':['Choose the amount that represents 100%.','কোন পরিমাণকে 100% ধরবে, আগে সেটা ঠিক করো।'],
 'Ratio & proportion':['Before comparing two measurements, convert them to the same unit.','দুটি মাপ তুলনা করার আগে একই এককে লিখে নাও।'],
 'Time & work':['Treat the whole job as one unit and compare how much each worker does per unit of time.','পুরো কাজকে 1 ধরে, একক সময়ে কে কতটা কাজ করে হিসাব করো।'],
 'Speed, time & distance':['Put speed and time in compatible units before using distance = speed × time.','দূরত্ব = গতি × সময় বসানোর আগে গতি ও সময়ের একক মিলিয়ে নাও।'],
 'Statistics':['Identify whether the question asks for a mean, a middle value, or the most frequent value.','প্রশ্নে গড়, মাঝের মান, না সবচেয়ে বেশি বার আসা মান চাইছে, আগে সেটা চিনে নাও।'],
 'Mensuration':['Decide whether you need a length, an area, or a volume. They use different units.','দৈর্ঘ্য, ক্ষেত্রফল, না আয়তন চাইছে দেখো। এগুলোর একক আলাদা।'],
 'Geometry':['Sketch the relationships given in the question. Do not measure from the sketch.','প্রশ্নে দেওয়া সম্পর্কগুলো এঁকে নাও। চিত্র দেখে মাপ অনুমান কোরো না।'],
 'Simple & compound interest':['Identify the principal, rate, period, and which kind of interest the question names.','আসল, সুদের হার, সময় আর কোন ধরনের সুদ বলা আছে, আলাদা করে লেখো।'],
 'Probability':['List the possible and favorable outcomes. Check whether they are equally likely before dividing.','মোট সম্ভাব্য ফল আর অনুকূল ফল আলাদা করো। ভাগ করার আগে সব ফল সমান সম্ভাব্য কি না দেখো।'],
 'Profit & loss':['Use cost price as the base when the question asks for a profit or loss percentage.','শতকরা লাভ বা ক্ষতি চাইলে ক্রয়মূল্যকে ভিত্তি ধরো।'],
 'Average':['Write down the total and how many values it covers. The mean connects those two.','মোট আর কতগুলো মান আছে, লিখে নাও। গড় এই দুটিকে যুক্ত করে।'],
};
export function ProgressiveHint({chapter,bn,open,onOpenChange}:{chapter:string;bn:boolean;open?:boolean;onOpenChange?:(open:boolean)=>void}){
 const [level,setLevel]=useState(0);const t=(en:string,local:string)=>bn?local:en;
 const first=notes[chapter]?.[bn?1:0]??t('Mark what is given and what you are asked to find.','কী দেওয়া আছে আর কী বের করতে হবে, আলাদা করে লেখো।');
 const second=t('Write one equation or draw one small example using the given values. Then check that the answer has the unit and size you expect.','দেওয়া মান দিয়ে একটি সমীকরণ লেখো বা ছোট উদাহরণ আঁকো। তারপর উত্তরের একক আর মান যুক্তিসঙ্গত কি না দেখো।');
 if(open!==undefined){
  if(!open)return null;
  return <aside className="em-hints em-toolpanel" aria-live="polite"><div className="em-toolpanel-head"><h2>{t('Hint','ইঙ্গিত')}</h2><button className="em-toolpanel-x" type="button" aria-label={t('Close hint','ইঙ্গিত বন্ধ করো')} onClick={()=>onOpenChange?.(false)}>×</button></div><ol><li>{first}</li>{level>0&&<li>{second}</li>}</ol>{level===0?<button className="em-formula-link" type="button" onClick={()=>setLevel(1)}>{t('Show another hint','আরেকটি ইঙ্গিত দেখো')}</button>:<p className="em-toolpanel-note">{t('Both hints shown','দুটি ইঙ্গিতই দেখানো হয়েছে')}</p>}</aside>;
 }
 return <aside className="em-hints"><button className="em-formula-link" type="button" onClick={()=>setLevel(n=>Math.min(2,n+1))} disabled={level===2} aria-expanded={level>0}>{level===0?t('Show a hint','একটি ইঙ্গিত দেখো'):level===1?t('Show another hint','আরেকটি ইঙ্গিত দেখো'):t('Both hints shown','দুটি ইঙ্গিতই দেখানো হয়েছে')}</button>{level>0&&<ol aria-live="polite"><li>{first}</li>{level>1&&<li>{second}</li>}</ol>}</aside>;
}
