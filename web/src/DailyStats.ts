// Dates follow India time, including when the device is set to another zone.
const HOUR=3_600_000, DAY=24*HOUR, IST=5.5*HOUR;
export const studyDay=(ms=Date.now())=>Math.floor((ms+IST)/DAY);
export const msToNextStudyDay=(ms=Date.now())=>(studyDay(ms)+1)*DAY-IST-ms;
export const dayDate=(day:number)=>new Date(day*DAY);
export type DayTotals=[day:number,answered:number,right:number,activeMs:number];
export type DailyLog=DayTotals[];
export function updateDay(log:DailyLog,d:number,answered:number,right:number,ms:number):DailyLog{
 if(!answered&&!ms)return log;
 const old=log.find(x=>x[0]===d)??[d,0,0,0];
 const fresh:DayTotals=[d,old[1]+answered,old[2]+right,old[3]+ms];
 return [...log.filter(x=>x[0]!==d&&x[0]>=d-365),fresh].sort((a,b)=>a[0]-b[0]).slice(-366);
}
export function currentStreak(log:DailyLog,today:number,frozen:number[] = []){
 const active=new Set(log.filter(x=>x[1]>0).map(x=>x[0]));
 for(const day of frozen)if(Number.isInteger(day)&&day<today)active.add(day);
 let d=active.has(today)?today:today-1,count=0;
 while(active.has(d)){count++;d--;}
 return count;
}
