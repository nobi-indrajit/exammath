// The quality gate every AI question must pass before he ever sees it.
// The rules are the bank's own, ported from the gate archive the question bank was rebuilt against
// (distinctgate, rungate, keygate): four distinct option values, the answer printed among them
// exactly once, and the answer never the middle term of three options in arithmetic progression,
// which is the same statement as no two wrong options equidistant from the answer.
import {parseValue,stemNumbers,sameMultiset,sameValue} from './AiValue';
import {impossibleOption} from './AiFeasible';

export type GateReason={rule:string;en:string;bn:string};
export type RawCandidate={q?:unknown;en?:unknown;solution?:unknown;enSolution?:unknown;options?:unknown;answer?:unknown;answerIndex?:unknown};
export type AiQuestion={
 id:string;chapter:string;level:string;pattern:string;origin:string;bilingual:boolean;
 q:string;en:[string,string];solution:string;options:string[];enOptions:string[];answer:number;exact:[number,1];
};
export type GateResult={ok:boolean;reasons:GateReason[];question?:AiQuestion};

const str=(v:unknown)=>typeof v==='string'?v.trim():'';
const fail=(rule:string,en:string,bn:string):GateReason=>({rule,en,bn});

export function gateCandidate(raw:RawCandidate,ctx:{chapter:string;level:string;bankValues?:Set<string>;idFor:(q:string)=>string}):GateResult{
 const reasons:GateReason[]=[];
 const bn=str(raw.q),en=str(raw.en),sol=str(raw.solution),enSol=str(raw.enSolution);
 const options=Array.isArray(raw.options)?raw.options.map(o=>str(o)):[];
 const enOptions=Array.isArray((raw as {enOptions?:unknown}).enOptions)?((raw as {enOptions:unknown[]}).enOptions).map(o=>str(o)):options;
 const answerIndex=typeof raw.answer==='number'?raw.answer:typeof raw.answerIndex==='number'?raw.answerIndex:NaN;

 if(!bn||!en||!sol||!enSol||options.length!==4||!Number.isInteger(answerIndex)||answerIndex<0||answerIndex>3){
  reasons.push(fail('shape','The AI reply was not a complete question: both languages, a solution in each, four options and an answer position are required.',
   'AI-এর উত্তরটা পূর্ণ প্রশ্ন নয়: দুই ভাষায় প্রশ্ন ও সমাধান, চারটি অপশন আর উত্তর কোন জায়গায় — সব দরকার।'));
  return {ok:false,reasons};
 }
 if(bn.length<8||en.length<8){
  reasons.push(fail('shape','One language version of the question was too short to be a question.',
   'প্রশ্নের একটা ভাষার লেখা এত ছোট যে সেটা প্রশ্নই নয়।'));
 }
 const values=options.map(parseValue);
 const unread=options.filter((_,i)=>values[i]===null);
 if(unread.length){
  reasons.push(fail('readable',`These options are not plain numbers, so their values cannot be checked: ${unread.join(', ')}.`,
   `এই অপশনগুলো সাধারণ সংখ্যা নয়, তাই মান যাচাই করা যায় না: ${unread.join(', ')}।`));
 }
 if(!reasons.length){
  const v=values as number[];
  const answerValue=v[answerIndex];
  // distinctgate: four distinct values, and the answer printed among them exactly once
  let dup=false;
  for(let i=0;i<4&&!dup;i++)for(let j=i+1;j<4;j++)if(sameValue(options[i],options[j])){dup=true;break;}
  if(dup){
   reasons.push(fail('distinct','Two of the four options are the same value, so the question has three choices, not four.',
    'চারটি অপশনের মধ্যে দুটির মান এক, তাই প্রশ্নে চারটি নয় তিনটে বাছাই আছে।'));
  }else{
   const printed=options.filter(o=>sameValue(o,options[answerIndex])).length;
   if(printed!==1){
    reasons.push(fail('answer-once','The answer value is not printed among the options exactly once.',
     'উত্তর যে মান, সেটা অপশনে ঠিক একবার নেই।'));
   }
   // rungate, the zero-tolerance limb: the answer must never be the middle term of three options in
   // arithmetic progression, whatever the step. Equidistant wrong options are the same statement.
   for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)for(let k=j+1;k<4;k++){
    const three=[v[i],v[j],v[k]].sort((a,b)=>a-b);
    const mid=three[1];
    if(Math.abs(three[0]+three[2]-2*mid)>1e-9)continue;
    if(Math.abs(answerValue-mid)<1e-9&&[i,j,k].includes(answerIndex)){
     reasons.push(fail('run',`Two wrong options are the same distance from the answer (${three.join(', ')}), so the middle value gives the answer away without any working.`,
      `উত্তর থেকে দুইটা ভুল অপশন সমান দূরত্বে (${three.join(', ')}), তাই হিসাব না করেই মাঝের মানটা ধরে ফেলা যায়।`));
     i=4;break;
    }
   }
  }
  // an option that cannot be the quantity at all, so it can be struck without any working
  const impossible=impossibleOption(bn,en,v);
  if(impossible){
   reasons.push(fail('impossible',`The option ${impossible.value} can never be right here: ${impossible.en}, so a student can strike it without computing anything.`,
    `অপশন ${impossible.value} এখানে কখনও উত্তর হতে পারে না: ${impossible.bn}, তাই হিসাব না করেই সেটা বাদ দেওয়া যায়।`));
  }
  // keygate: the two language arrays must carry the same value in the same slot, or the app grades
  // one thing in Bangla and another in English
  if(enOptions.length===4){
   const enValues=enOptions.map(parseValue);
   if(enValues.some(x=>x===null)||enValues.some((x,i)=>x===null||Math.abs(x-v[i])>1e-9)){
    reasons.push(fail('languages','The English options do not carry the same values in the same slots as the Bengali ones.',
     'ইংরেজি অপশনে বাংলা অপশনের মতো একই জায়গায় একই মান নেই।'));
   }
  }else{
   reasons.push(fail('languages','The two languages did not come back with four options each.',
    'দুই ভাষায় চারটি করে অপশন আসেনি।'));
  }
  // both languages present and saying the same thing: the numbers in the stem must match
  const bnNums=stemNumbers(bn),enNums=stemNumbers(en);
  if(bnNums.length&&!sameMultiset(bnNums,enNums)){
   reasons.push(fail('languages','The Bengali and English versions of the question do not use the same numbers, so they are not the same question.',
    'বাংলা আর ইংরেজি প্রশ্নে একই সংখ্যা নেই, তাই দুটো এক প্রশ্ন নয়।'));
  }
  if(bn.replace(/\s+/g,'')===en.replace(/\s+/g,'')){
   reasons.push(fail('languages','The English version is the Bengali text, not an English question.',
    'ইংরেজি জায়গায় বাংলা লেখাই আছে, ইংরেজি প্রশ্ন নেই।'));
  }
  // the same four values with the same answer already exist in this level (numdupgate)
  if(ctx.bankValues){
   const key=[...v].sort((a,b)=>a-b).map(x=>x.toFixed(4)).join('|')+'#'+answerValue.toFixed(4);
   if(ctx.bankValues.has(key)){
    reasons.push(fail('duplicate','This level already has a question with exactly these four values and this answer.',
     'এই স্তরে ঠিক এই চারটি মান আর এই উত্তর দিয়েই আগেই একটা প্রশ্ন আছে।'));
   }
  }
 }
 if(enOptions.some(x=>/[\u0980-\u09ff]/.test(x)))reasons.push(fail('languages','English options contain Bengali text.','ইংরেজি বিকল্পে বাংলা লেখা আছে।'));
 if(reasons.length)return {ok:false,reasons};
 const v=values as number[];
 return {ok:true,reasons:[],question:{
  id:ctx.idFor(bn),chapter:ctx.chapter,level:ctx.level,pattern:'ai',origin:'ai-generated',bilingual:true,
  q:bn,en:[en,enSol],solution:sol,options,enOptions,answer:answerIndex,exact:[v[answerIndex],1],
 }};
}

// The value fingerprint the duplicate rule uses, so a level can be indexed once.
export const valueKey=(options:string[],answer:number)=>{
 const v=options.map(parseValue);
 if(v.some(x=>x===null))return '';
 const sorted=[...(v as number[])].sort((a,b)=>a-b).map(x=>x.toFixed(4)).join('|');
 return sorted+'#'+(v[answer] as number).toFixed(4);
};
