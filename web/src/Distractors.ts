export type DistractorRow=[id:string,a:number,b:number,c:number,d:number,answered:number,options?:string[]];
export type DistractorLog=DistractorRow[];
export type AnswerDetail={id:string;chapter:string;correct:boolean;picked:number;options?:string[]};
// Counts are positional, so a row saved under a different option order would credit
// the wrong option. Re-attribute by option text; undefined means it cannot be trusted.
export function alignDistractors(row:DistractorRow,current?:string[]):DistractorRow|undefined{
 const saved=row[6];
 if(!current||current.length!==4||!saved||saved.length!==4)return undefined;
 if(new Set(saved).size!==4||new Set(current).size!==4)return undefined;
 const byValue=new Map<string,number>();
 for(let i=0;i<4;i++)byValue.set(saved[i],(byValue.get(saved[i])??0)+row[1+i]);
 if(current.some(v=>!byValue.has(v)))return undefined;
 const counts=current.map(v=>byValue.get(v) as number);
 return [row[0],counts[0],counts[1],counts[2],counts[3],row[5],[...current]];
}
export function addDistractors(log:DistractorLog,answers:AnswerDetail[]):DistractorLog{
 const index=new Map(log.map(row=>[row[0],row]));
 for(const a of answers){
  const old=index.get(a.id);if(!old&&a.correct)continue;
  const row:DistractorRow=old?[...old]:[a.id,0,0,0,0,0];
  if(!a.correct&&a.picked>=0&&a.picked<4){const slot=(a.picked+1) as 1|2|3|4;row[slot]=Math.min(99999,row[slot]+1);}
  row[5]=Math.min(999999,row[5]+1);
  index.delete(a.id);index.set(a.id,row);
 }
 return [...index.values()].slice(-200);
}
export function repeatedDistractors(log:DistractorLog){return log.flatMap(([id,a,b,c,d,answered])=>[a,b,c,d].map((count,picked)=>({id,count,picked,answered})).filter(x=>x.count>=2)).sort((a,b)=>b.count-a.count||b.count/b.answered-a.count/a.answered);}
