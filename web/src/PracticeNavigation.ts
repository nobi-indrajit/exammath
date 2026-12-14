/** Untimed practice only. A missing mark is unattempted, never an incorrect answer. */
export type Slot = 0|1|2|3;
export type RoundMark = Slot|null;
export type PracticeEntry = {id:string;answer:number;chapter:string;level?:string};
export type LegacyProgress = {marks:string;at:number;done:boolean};
export type SavedPractice = {answers:Record<string,Slot>;prints?:Record<string,string>;cursor:string;done:boolean};
export const emptyPractice:SavedPractice={answers:{},prints:{},cursor:'',done:false};
/** A row's identity as the student saw it: the stem, the option set in order, and the key slot.
 *  A stored attempt is only scored while this still matches, so a row repaired after it was
 *  practised (distractor swapped, given changed, key moved) reads as unattempted instead of
 *  being marked against an answer the student never saw. */
export type PrintRow = {q?:string;options?:string[];answer?:number};
export function rowPrint(row:PrintRow){
 let h=2166136261;const text=`${row.q??''}|${(row.options??[]).join('|')}|${row.answer??''}`;
 for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619);}
 return (h>>>0).toString(36).padStart(6,'0').slice(-6);
}
export const isSlot=(v:unknown):v is Slot=>v===0||v===1||v===2||v===3;
export function snapshotLegacy(rows:(PracticeEntry&PrintRow)[],old:LegacyProgress,keyOf:(id:string)=>string):SavedPractice {
 const answers:Record<string,Slot>={},prints:Record<string,string>={};
 for(let i=0;i<Math.min(old.marks.length,rows.length);i++){
  const k=Number(old.marks[i]); if(isSlot(k)){const key=keyOf(rows[i].id);answers[key]=k;prints[key]=rowPrint(rows[i]);}
 }
 return {answers,prints,cursor:rows[old.at]?keyOf(rows[old.at].id):'',done:old.done};
}
export function restorePractice(rows:(PracticeEntry&PrintRow)[],saved:SavedPractice,keyOf:(id:string)=>string){
 const marks=rows.map(r=>{const key=keyOf(r.id),x=saved.answers[key];if(!isSlot(x))return null;
  const print=saved.prints?.[key];return print&&print!==rowPrint(r)?null:x;});
 const firstUnanswered=marks.indexOf(null),at=rows.findIndex(r=>keyOf(r.id)===saved.cursor);
 return {marks,at:at>=0?at:Math.max(0,firstUnanswered),done:saved.done&&firstUnanswered<0};
}
export function selectSlot(marks:RoundMark[],index:number,slot:Slot){
 if(index<0||index>=marks.length||marks[index]!=null)return marks;
 return marks.map((x,i)=>i===index?slot:x);
}
export function scorePractice(rows:(PracticeEntry&PrintRow)[],marks:RoundMark[]){
 let attempted=0,right=0; const wrong:PracticeEntry[]=[];
 rows.forEach((r,i)=>{const mark=marks[i];if(!isSlot(mark))return;attempted++;if(mark===r.answer)right++;else wrong.push(r);});
 return {attempted,right,wrong,unattempted:rows.length-attempted};
}
function hash(id:string){let h=2166136261;for(let i=0;i<id.length;i++){h^=id.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
export const storageShard=(s:string)=>hash(s)%4;
export function mergeStatus<T extends {ready:boolean;status:string}>(states:T[]):T {
 const focus=states.find(x=>!x.ready)??states.find(x=>x.status==='error'||x.status==='unavailable')??states[0];
 return {...focus,ready:states.every(x=>x.ready)};
}
/** The bundled ledger is append-only across releases. Never sort or remove old IDs. */
export function practiceKeys(ledger:string[]){
 const ids=new Map(ledger.map((id,i)=>[id,i.toString(36).padStart(3,'0')]));
 if(ids.size!==ledger.length||ledger.length>=36**3)throw new Error('Invalid practice ID ledger');
 return (id:string)=>ids.get(id)??`!${id}`;
}
export function packPrints(prints:Record<string,string>|undefined){
 return Object.entries(prints??{}).filter(([id,v])=>/^[0-9a-z]{3}$/.test(id)&&/^[0-9a-z]{6}$/.test(v)).map(([id,v])=>id+v).join('');
}
export function unpackPrints(data:unknown):Record<string,string>{
 const out:Record<string,string>={};if(typeof data!=='string')return out;
 for(let i=0;i+9<=data.length;i+=9){const id=data.slice(i,i+3),v=data.slice(i+3,i+9);
  if(/^[0-9a-z]{3}$/.test(id)&&/^[0-9a-z]{6}$/.test(v))out[id]=v;}return out;
}
export function packAnswers(answers:Record<string,Slot>){return Object.entries(answers).filter(([id,v])=>/^[0-9a-z]{3}$/.test(id)&&isSlot(v)).map(([id,v])=>id+v).join('');}
export function unpackAnswers(data:unknown):Record<string,Slot>{
 const out:Record<string,Slot>={};if(typeof data!=='string')return out;
 for(let i=0;i+3<data.length;i+=4){const id=data.slice(i,i+3),v=Number(data[i+3]);if(/^[0-9a-z]{3}$/.test(id)&&isSlot(v))out[id]=v;}return out;
}
export const packSkips=(keys:string[])=>keys.filter(x=>/^[0-9a-z]{3}$/.test(x)).join('');
export const unpackSkips=(data:unknown):string[]=>typeof data==='string'?(data.match(/[0-9a-z]{3}/g)??[]):[];
export function updateSkipped(saved:string[],key:string,add:boolean){
 if(add)return saved.includes(key)?saved:[...saved,key];
 return saved.includes(key)?saved.filter(x=>x!==key):saved;
}
