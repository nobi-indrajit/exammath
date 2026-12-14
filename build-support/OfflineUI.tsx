import React,{useCallback,useState} from 'react';
type Saved={status:'saved'|'unavailable'|'error',ready:true,message:string};
const state=(status:Saved['status']):Saved=>({status,ready:true,message:status==='saved'?'Saved on this device.':status==='error'?'Could not save. Changes last only while this File is open.':'Not saved. Changes last only while this File is open.'});
const prefix='exammath.';
export function useLocalState<T>(name:string,fallback:T):[T,React.Dispatch<React.SetStateAction<T>>,Saved]{
 const key=prefix+name;
 const [loaded]=useState(()=>{try{const value=localStorage.getItem(key);return {data:value===null?fallback:JSON.parse(value) as T,status:state('saved')};}catch{return {data:fallback,status:state('unavailable')};}});
 const [curr,setCurr]=useState(loaded.data),[status,setStatus]=useState(loaded.status);
 // Event handlers can update the same key in one render. The ref always holds the newest value.
 const ref=React.useRef(curr);
 const change=useCallback((update:React.SetStateAction<T>)=>{const value=typeof update==='function'?(update as (x:T)=>T)(ref.current):update;ref.current=value;setCurr(value);try{localStorage.setItem(key,JSON.stringify(value));setStatus(state('saved'));}catch{setStatus(state('error'));}},[key]);
 return [curr,change,status];
}
export const FileRouter=({children}:React.PropsWithChildren)=> <>{children}</>;
export const FileCard=({children}:React.PropsWithChildren)=> <div className="file-card">{children}</div>;
export const Caption=({children}:React.PropsWithChildren)=> <div className="file-caption">{children}</div>;
export function Group({children,label,heading}:React.PropsWithChildren<{label:string;heading?:boolean}>){return <section className="offline-group" aria-label={label}>{heading?<h2>{label}</h2>:<b>{label}</b>}{children}</section>;}
export function FileButton({variant='primary',compact=false,...rest}:React.ButtonHTMLAttributes<HTMLButtonElement>&{variant?:string;compact?:boolean}){return <button type="button" data-variant={variant} data-compact={compact} className="file-button" {...rest}/>;}
export function TextLink({href,children}:React.PropsWithChildren<{href:string}>){return /^https:\/\//.test(href)?<a href={href} className="offline-source" rel="noopener noreferrer">{children}</a>:<span>{children}</span>;}
export function CopyButton({text,label,blockedLabel='Copy blocked'}:{text:string;label:string;blockedLabel?:string}){
 const [blocked,setBlocked]=React.useState(false);
 const fallback=()=>{if(!copyLegacy(text)){setBlocked(true);window.setTimeout(()=>setBlocked(false),5000);}};
 return <FileButton variant="secondary" onClick={()=>{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(()=>setBlocked(false)).catch(fallback);}else fallback();}}>{blocked?blockedLabel:label}</FileButton>;}
function copyLegacy(text:string){const el=document.createElement('textarea');el.value=text;el.setAttribute('readonly','');el.style.position='fixed';el.style.left='-9999px';document.body.appendChild(el);el.select();let ok=false;try{ok=document.execCommand('copy');}catch{ok=false;}finally{el.remove();}return ok;}
