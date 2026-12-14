export const levels=['Beginner','Easy','Medium','Hard','Expert'] as const;
export function nextLevel(level:number, recent:number[],right:boolean){
 const now=[...recent,right?1:0];if(now.length<3)return {level,recent:now};
 const total=now.reduce((a,b)=>a+b,0);
 return {level:Math.min(4,Math.max(0,level+(total===3?1:total===0?-1:0))),recent:[] as number[]};
}
export function selectAdaptive<T extends {level?:string;id:string}>(supply:T[],used:string[],level:number){
 const taken=new Set(used);let closest:T[]=[];let distance=6;
 for(const q of supply){if(taken.has(q.id))continue;const d=Math.abs(level-levels.findIndex(l=>l===q.level));if(d<distance){distance=d;closest=[q];}else if(d===distance)closest.push(q);}
 return closest[Math.floor(Math.random()*closest.length)];
}

// The target belongs to this round, not to a saved chapter-level run.
export function nextAdaptiveQuestion<T extends {chapter:string;level?:string;id:string}>(bank:T[],used:string[],target:number,chapters:string[]){
 const seen=new Set(used);
 for(let offset=0;offset<chapters.length;offset++){
  const chapter=chapters[(used.length+offset)%chapters.length];
  const available=bank.filter(q=>q.chapter===chapter&&!seen.has(q.id));
  const ideal=available.filter(q=>q.level===levels[target]);
  const pool=ideal.length?ideal:available;
  if(pool.length)return pool[Math.floor(Math.random()*pool.length)];
 }
}
