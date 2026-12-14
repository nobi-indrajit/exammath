export type SavedMistakes={generated:string;past:string[]};
const LEGACY=16*3*112;
const EXTRA=16*2*160;
const MAX=LEGACY+EXTRA;
const WIDTH=Math.ceil(MAX/4);
export const emptyMistakes:SavedMistakes={generated:'',past:[]};
export function generatedIndex(id:string){
 const m=/^g-(\d+)-(\d+)-(\d+)$/.exec(id);if(!m)return -1;
 const ch=Number(m[1]),level=Number(m[2]),q=Number(m[3]);
 if(ch>=16)return -1;
 if(level<3 && q<112)return (ch*3+level)*112+q;
 return level>=3&&level<5&&q<160?LEGACY+(ch*2+level-3)*160+q:-1;
}
export function isSaved(value:SavedMistakes,id:string){
 const i=generatedIndex(id);
 return i<0?(value.past??[]).includes(id): Boolean((parseInt((value.generated??'')[Math.floor(i/4)]??'0',16)||0)&(1<<(i%4)));
}
export function updateMistakes(value:SavedMistakes,ids:string[],save=true):SavedMistakes{
 let gen=(value.generated??'').slice(0,WIDTH).padEnd(WIDTH,'0').split(''); const past=new Set(value.past??[]);
 for(const id of ids){const i=generatedIndex(id);if(i<0){if(save)past.add(id);else past.delete(id);continue;}
 const p=Math.floor(i/4),v=parseInt(gen[p],16)||0,bit=1<<(i%4);gen[p]=(save?v|bit:v&~bit).toString(16);
 }
 return {generated:gen.join('').replace(/0+$/,''),past:[...past]};
}
