import {studyDay} from './DailyStats';
export const weeklyMockDay=(at=Date.now())=>{const d=studyDay(at);return d-((d+4)%7+7)%7;};
export type WeeklyScore={week:number;right:number;total:number};
export function weeklyQuestions<T extends {id:string}>(bank:T[],week:number,count:number){
 const weight=(id:string)=>{let n=2166136261^week;for(const c of id)n=Math.imul(n^c.charCodeAt(0),16777619);return n>>>0;};
 return [...bank].sort((a,b)=>weight(a.id)-weight(b.id)||(a.id<b.id?-1:1)).slice(0,count);
}
