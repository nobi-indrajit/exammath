export type ChapterQuestion={id:string;chapter:string;level?:string;paper?:string;exact?:number[];en?:string[]};
// Relative reasoning load for the five known generator templates in each chapter. Equal values use arithmetic load below.
const load=[[1,2,4,2,3],[2,3,4,2,3],[1,3,3,2,4],[1,4,4,2,4],[1,4,3,1,4],[2,2,4,2,4],[2,3,4,2,3],[1,2,4,3,3],[1,3,4,2,4],[2,3,3,2,4],[1,3,4,1,3],[1,2,4,1,3],[2,3,4,3,4],[2,3,4,2,4],[2,1,4,1,3],[1,2,4,2,4]];
function effort(q:ChapterQuestion){
 const parts=q.id.split('-');const method=load[Number(parts[1])]?.[Number(parts[2])]??0;
 const text=(q.en?.[0]??'').replace(/(cm|m)[²³]/g,'$1');
 const numbers=(text.match(/[0-9]+(?:\.[0-9]+)?/g)??[]).map(Number);
 const arithmetic=numbers.reduce((n,x)=>n+Math.log10(1+x)+(x%1!==0?.65:x%100===0?-.75:x%10===0?-.42:0),0);
 const denom=q.exact?.[1]??1;
 const fraction=denom<=1?0:[2,4,5,8,10,20,25,50,100].includes(denom)?0.8:1.5+Math.log10(denom)*.12;
 return method*12+arithmetic+fraction;
}
export function ordered<T extends ChapterQuestion>(rows:T[]):T[]{return rows.map((q,i)=>({q,i,rank:effort(q)})).sort((a,b)=>a.rank-b.rank||a.i-b.i).map(x=>x.q);}
export type Progress={marks:string;at:number;done:boolean};
export const blankProgress:Progress={marks:'',at:0,done:false};
export function safeProgress(p:Progress|undefined,total:number):Progress{
 if(!p||typeof p.marks!=='string'||!/^[0-3]*$/.test(p.marks)||!Number.isSafeInteger(p.at)||p.at<0||p.marks.length>total||p.at>p.marks.length||p.at>=total||p.marks.length-p.at>1||typeof p.done!=='boolean'||(p.done&&p.marks.length!==total))return blankProgress;
 return p;
}
