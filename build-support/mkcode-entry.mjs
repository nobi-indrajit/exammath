import {encodeBackup,decodeBackup} from '../web/src/Backup.ts';
import fs from 'node:fs';
const data={language:'en',appearance:'dark',font:'regular',settings:{},totalMs:0,daily:[],chapters:[],bookmarks:{generated:'',past:[]},mistakes:{generated:'',past:[]},history:[],ladder:{gen:['','','','','',''],real:{}},distractors:[]};
const code=encodeBackup(data);
const out=decodeBackup(code,{},new Set(),new Set(),{get:()=>undefined});
console.log(JSON.stringify({len:code.length,ok:out.ok,why:out.ok?null:out.why}));
fs.writeFileSync('/tmp/backup-code.json',JSON.stringify({code}));
