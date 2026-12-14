import {studyDay} from './DailyStats';
import {patternKey} from './ActiveTime';
export type ChapterDay=[day:number,stats:Record<string,[attempts:number,right:number]>];
export type ChapterLog=ChapterDay[];
export type AnsweredChapter={chapter:string;correct:boolean};
export function recordChapters(log:ChapterLog,when:number,answers:AnsweredChapter[]):ChapterLog{
 if(!answers.length)return log;
 const d=studyDay(when),stats={...log.find(x=>x[0]===d)?.[1]};
 for(const {chapter,correct} of answers){const [n,r]=stats[chapter]??[0,0];stats[chapter]=[n+1,r+Number(correct)];}
 return [...log.filter(x=>x[0]!==d&&x[0]>=d-13),[d,stats] as ChapterDay].sort((a,b)=>a[0]-b[0]).slice(-14);
}
export const foundations=['Percentage','Ratio & proportion','Average','Simplification'];
export type Focus={chapter:string;n:number;r:number;count:number};
export type Plan={focus:Focus[];items:{chapter:string;count:number}[];kind:'focus'|'diagnostic'|'mixed'};
export function makePlan(log:ChapterLog,today:number):Plan{
 const sums=new Map<string,{chapter:string;n:number;r:number}>();
 for(const [day,stats] of log) if(day<=today&&day>=today-13){
  for(const [chapter,[n,r]] of Object.entries(stats)){const old=sums.get(chapter);sums.set(chapter,{chapter,n:n+(old?.n??0),r:r+(old?.r??0)});}
 }
 const enough=[...sums.values()].filter(x=>x.n>=5);
 // Add two virtual correct and two virtual incorrect answers to limit the influence of very small samples.
 const weak=enough.filter(x=>x.r/x.n<.85).sort((a,b)=>(a.r+2)/(a.n+4)-(b.r+2)/(b.n+4)||b.n-a.n||a.chapter.localeCompare(b.chapter)).slice(0,2);
 if(weak.length){
  const focus=weak.map(x=>({...x,count:weak.length===2?4:5}));
  const other=foundations.filter(c=>c!==weak[0].chapter);
  const items=focus.length===2?focus:[...focus,...other.slice(0,3).map(chapter=>({chapter,count:1}))];
  return {focus,items,kind:'focus'};
 }
 return {focus:[],items:foundations.map(chapter=>({chapter,count:2})),kind:enough.length?'mixed':'diagnostic'};
}
export function pickPlan<T extends {id:string;chapter:string;level?:string}>(bank:T[],plan:Plan,today:number):T[]{
 const out:T[]=[];
 function rank(id:string){let h=(today+1)|0;for(let i=0;i<id.length;i++)h=Math.imul(h^id.charCodeAt(i),0x01000193);return h>>>0;}
 for(const item of plan.items){
  const focus=plan.focus.some(f=>f.chapter===item.chapter);
  const candidates=bank.filter(q=>q.chapter===item.chapter&&['Easy','Medium'].includes(q.level??'')).sort((a,b)=>rank(a.id)-rank(b.id));
  const patterns=new Set<string>(),chosen:T[]=[];
  for(let k=0;k<item.count;k++){
   const level=focus&&k<Math.ceil(item.count/2)?'Easy':k%2===0?'Easy':'Medium';
   const q=candidates.find(q=>q.level===level&&!patterns.has(patternKey(q.id)??q.id))??candidates.find(q=>!patterns.has(patternKey(q.id)??q.id))??candidates.find(q=>!chosen.includes(q));
   if(q){chosen.push(q);patterns.add(patternKey(q.id)??q.id);}
  }
  out.push(...chosen);
 }
 return out;
}
