import {encodeBackup,decodeBackup} from '../web/src/Backup.ts';
const q=(id,answer,options)=>({answer,options});
const bank=new Map([
 ['q-keep',q('q-keep',1,['A','B','C','D'])],
 ['q-moved',q('q-moved',2,['A','B','C','D'])],
 ['q-order',q('q-order',2,['A','C','B','D'])],
 ['q-junk',q('q-junk',0,['A','B','C','D'])],
]);
const known={get:id=>bank.get(id)};
const base={language:'en',appearance:'dark',font:'regular',settings:{},totalMs:0,daily:[],chapters:[],bookmarks:{generated:'',past:[]},mistakes:{generated:'',past:[]},history:[],ladder:{gen:['','','','','',''],real:{}}};
const rows=[
 ['q-keep',0,0,0,0,5],                       // legacy, correct slot empty: keep
 ['q-moved',0,0,4,0,5],                      // legacy, current key slot (2) holds 4: drop
 ['q-order',0,0,2,0,5,['A','B','C','D']],    // saved order B/C, now A/C/B: remap 2 from C to slot 1
 ['q-junk',1],                               // malformed: drop
];
const code=encodeBackup({...base,distractors:rows});
const out=decodeBackup(code,{},new Set(),new Set(),known);
const res=[];
const check=(ok,msg)=>{res.push((ok?'PASS':'FAIL')+' '+msg);};
check(out.ok,'backup with one bad distractor row still decodes');
if(out.ok){
 const kept=out.data.distractors||[];
 check(kept.length===2,`two rows kept, two dropped (kept ${kept.length})`);
 const keep=kept.find(r=>r[0]==='q-keep');
 check(!!keep&&keep[1+1]===0,'legacy row whose key slot still matches is kept as it was');
 check(!kept.some(r=>r[0]==='q-moved'),'legacy row whose key slot moved is dropped, not fatal');
 const order=kept.find(r=>r[0]==='q-order');
 check(!!order&&order[1+2]===0,'row with a saved option order is realigned to the current key slot');
 check(!!order&&order[2]===2,'its counts follow the option value, not the old index');
 check(!kept.some(r=>r[0]==='q-junk'),'malformed row is dropped');
}
for(const l of res)console.log(l);
process.exit(res.some(l=>l.startsWith('FAIL'))?1:0);
