export const tagStoreKey='exammath.error-tags.v1';
export const tagNames=['calculation','formula','misread','guess'] as const;
export type ErrorTag={attempt:string;questionId:string;tag:typeof tagNames[number];when:number};
const cap=160;
function valid(x:unknown):x is ErrorTag{
 if(!x||typeof x!=='object'||Array.isArray(x))return false;
 const r=x as ErrorTag;
 return Object.keys(r).length===4&&typeof r.attempt==='string'&&/^[a-z0-9-]{1,60}$/.test(r.attempt)&&typeof r.questionId==='string'&&/^[a-zA-Z0-9._:-]{1,150}$/.test(r.questionId)&&tagNames.includes(r.tag)&&Number.isSafeInteger(r.when)&&r.when>0&&r.when<=8640000000000000;
}
export function decodeTags(raw:unknown):ErrorTag[]|undefined{
 if(!Array.isArray(raw)||raw.length>cap)return undefined;
 const seen=new Set<string>(),rows:ErrorTag[]=[];
 for(const x of raw){if(valid(x)&&!seen.has(x.attempt)){seen.add(x.attempt);rows.push(x);}}
 return raw.length&&!rows.length?undefined:rows;
}
export function readTags():ErrorTag[]{const raw=localStorage.getItem(tagStoreKey);if(raw===null)return [];const rows=decodeTags(JSON.parse(raw));if(!rows)throw new Error('Invalid tag data');return rows;}
export function writeTags(rows:ErrorTag[]){const bytes=JSON.stringify(rows);if(rows.length>cap)throw new Error('Tag storage full');localStorage.setItem(tagStoreKey,bytes);if(localStorage.getItem(tagStoreKey)!==bytes)throw new Error('Tag write not confirmed');}
