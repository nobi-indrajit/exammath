import type {TestQuestion} from './Timed';
import {rowPrint} from './PracticeNavigation';
export type Marking={marks:number;negative:number};
export type TimedSession={ids:string[];picks:(number|null)[];prints?:string[];index:number;since:number;until:number;marking:Marking;kind:string;reviewFlags?:boolean[];spent?:Record<string,number>};
export const timedKey='active-mock-test.v1';
export function restoreTimed(raw:TimedSession|null,bank:Map<string,TestQuestion>){
 if(!raw||!Array.isArray(raw.ids)||!Array.isArray(raw.picks)||raw.ids.length<1||raw.ids.length>200||raw.ids.length!==raw.picks.length||new Set(raw.ids).size!==raw.ids.length)return null;
 if(!Number.isInteger(raw.index)||raw.index<0||raw.index>=raw.ids.length||!Number.isSafeInteger(raw.since)||!Number.isSafeInteger(raw.until)||raw.since<1||raw.until<=raw.since||raw.until-raw.since>360*60_000)return null;
 if(!raw.marking||!Number.isFinite(raw.marking.marks)||raw.marking.marks<=0||raw.marking.marks>100||!Number.isFinite(raw.marking.negative)||raw.marking.negative<0||raw.marking.negative>100||!['','daily','sprint','mini','weekly'].includes(raw.kind))return null;
 const round=raw.ids.map(id=>bank.get(id));
 if(round.some((q,j)=>!q||(raw.picks[j]!==null&&(!Number.isInteger(raw.picks[j])||raw.picks[j]!<0||raw.picks[j]!>=q.options.length))))return null;
 const flags=raw.reviewFlags;
 const clean=flags!==undefined&&(!Array.isArray(flags)||flags.length!==raw.ids.length||flags.some(x=>typeof x!=='boolean'))?{...raw,reviewFlags:undefined}:raw;
 // A row repaired after the paper was started is not the row the student answered, so its pick is
 // dropped rather than scored against a key or an option set they never saw.
 const prints=clean.prints;
 const picks=Array.isArray(prints)&&prints.length===clean.ids.length
  ? clean.picks.map((p,j)=>p===null?null:(prints[j]&&prints[j]!==rowPrint(round[j] as TestQuestion)?null:p))
  : clean.picks;
 return {session:{...clean,picks},round:round as TestQuestion[]};
}
