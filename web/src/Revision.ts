import {generatedIndex} from './Mistakes';
export const offsets=[1,3,7,21] as const;
const DAY=86400000, EPOCH=Date.UTC(2020,0,1);
const genKey=(id:string)=>{const x=generatedIndex(id);return x<0?null:x.toString(36)};
type Due={code:string;date:number;step:number;};
export type Ladder={gen:string[];real:Record<string,string>};
export const emptyLadder:Ladder={gen:['','','','','',''],real:{}};
function row(date:number,step:number){return date.toString(36).padStart(3,'0')+String(step);}
function read(s:string,code:string):Due|null{if(s.length!==4)return null;const date=parseInt(s.slice(0,3),36),step=Number(s[3]);return date>0&&step<4?{date,step,code}:null;}
const today=(ms:number)=>{const x=new Date(ms);return Math.floor((Date.UTC(x.getFullYear(),x.getMonth(),x.getDate())-EPOCH)/DAY);};
export function itemDue(data:Ladder,id:string){
 const k=genKey(id);if(k===null)return read(data.real?.[id]??'',id);
 const x=parseInt(k,36),n=Math.floor(x/1750),p=(x%1750)*4;
 return read(data.gen?.[n]?.slice(p,p+4)??'',id);
}
export function updateLadder(data:Ladder,id:string,refresh:boolean,ms=Date.now()):Ladder{
 const old=itemDue(data,id), now=today(ms), step=refresh?0:(old?.step??-1)+1;
 if(!refresh&&(!old||old.date>now))return data;
 const date=refresh?now+offsets[0]:Math.max(old!.date,now)+(offsets[step]??22)-(offsets[step-1]??0);
 const value=step<4?row(date,step):'0000';const k=genKey(id);
 if(k===null){const real={...data.real};if(step<4)real[id]=value;else delete real[id];return {...data,real};}
 const x=parseInt(k,36),n=Math.floor(x/1750),p=(x%1750)*4, gen=[...data.gen];
 const oldStr=(gen[n]??'').padEnd(p+4,'0');gen[n]=oldStr.slice(0,p)+value+oldStr.slice(p+4);
 return {...data,gen};
}
/** Clear a retired row from one shard's packed ladder: its four characters go back to '0000'. */
export function clearLadderShard(bits:string,ids:string[],shard:number){
 let out=bits;
 for(const id of ids){
  const k=genKey(id);if(k===null)continue;
  const x=parseInt(k,36);if(Math.floor(x/1750)!==shard)continue;
  const p=(x%1750)*4,s=out.padEnd(p+4,'0');
  if(s.slice(p,p+4)!=='0000')out=s.slice(0,p)+'0000'+s.slice(p+4);
 }
 return out;
}
/** Clear retired rows that live in the unbounded real map (ids without a packed index). */
export function clearLadderReal(real:Ladder['real'],ids:string[]){
 let next=real,changed=false;
 for(const id of ids){if(genKey(id)!==null||!(id in next))continue;if(!changed){next={...real};changed=true;}delete next[id];}
 return changed?next:real;
}
export function shardOf(id:string){const k=genKey(id);return k===null?-1:Math.floor(parseInt(k,36)/1750);}
export const dueNow=(data:Ladder,id:string,ms=Date.now())=>{const o=itemDue(data,id);return Boolean(o&&o.date<=today(ms));};
export const dayOf=(d:number)=>new Date(EPOCH+d*DAY);
export function daySeed(ms=Date.now(),offset=0){const dt=new Date(ms);const k=dt.getFullYear()*10000+(dt.getMonth()+1)*100+dt.getDate()+offset;return k>>>0;}
export function dailyItems<T>(a:T[],count:number,seed=daySeed()):T[]{let out=[...a],x=seed;for(let j=out.length-1;j>0;j--){x=(Math.imul(x,1664525)+1013904223)>>>0;const k=x%(j+1);[out[j],out[k]]=[out[k],out[j]];}return out.slice(0,count);}
