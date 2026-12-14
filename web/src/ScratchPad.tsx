import React,{useRef,useState} from 'react';
import {Icon} from './Icons';
type Point=[number,number];
type Kind='pen'|'highlighter';
type Stroke={k:Kind;c:string|null;pts:Point[]};
/* The drawing lives on a surface three screens tall. The canvas element never changes size, so a
   stroke is never distorted; scrolling only moves the viewBox down the surface. */
const SURFACE=300, VIEW=100;
const SWATCHES:[string,string][]=[['ink',''],['blue','#3b82f6'],['red','#ef4444'],['green','#22c55e']];
export function ScratchPadTrigger({bn,open,onToggle}:{bn:boolean;open:boolean;onToggle:()=>void}){
 const say=(en:string,local:string)=>bn?local:en;
 return <button className="em-scratch-trigger" type="button" aria-label={say('Scratch pad','রাফ ওয়ার্ক প্যাড')} aria-pressed={open} onClick={onToggle}><Icon name="edit_square" size={20}/></button>;
}
export function ScratchPadPanel({bn,open}:{bn:boolean;open:boolean}){
 const say=(en:string,local:string)=>bn?local:en;
 const [mode,setMode]=useState<'draw'|'type'>('draw');
 const [tool,setTool]=useState<Kind|'eraser'>('pen');
 const [color,setColor]=useState<string|null>(null);
 const [paper,setPaper]=useState<0|1|2>(0);
 const [text,setText]=useState('');
 const [strokes,setStrokes]=useState<Stroke[]>([]);
 const [redo,setRedo]=useState<Stroke[]>([]);
 const [viewY,setViewY]=useState(0);
 const pointer=useRef<number|null>(null);
 const second=useRef<number|null>(null);
 const panFrom=useRef<number|null>(null);
 const clamp=(n:number,lo=0,hi=SURFACE)=>Math.max(lo,Math.min(hi,n));
 const maxView=SURFACE-VIEW;
 function point(e:React.PointerEvent<SVGSVGElement>):Point{
  const r=e.currentTarget.getBoundingClientRect();
  return [clamp((e.clientX-r.left)*100/r.width,0,100),clamp(viewY+(e.clientY-r.top)*VIEW/r.height)];
 }
 const stop=()=>{pointer.current=null;second.current=null;panFrom.current=null;};
 const near=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])<5;
 function erase(p:Point){setStrokes(old=>{const next=old.filter(s=>!s.pts.some(q=>near(q,p)));return next.length===old.length?old:next;});}
 function dropPartial(){setStrokes(old=>old.length&&old[old.length-1].pts.length<4?old.slice(0,-1):old);}
 const ink=()=>color??null;
 const kind=tool==='eraser'?'pen':tool;
 const paperLabel=paper===0?say('Ruled lines','সরল দাগ'):paper===1?say('Square grid','চৌকো ঘর'):say('Plain paper','সাদা পাতা');
 const toolButton=(name:'draw'|'highlight'|'ink_eraser'|'undo'|'redo'|'delete_sweep'|'grid_on'|'keyboard',label:string,active:boolean,onClick:()=>void,disabled=false)=>
  <button type="button" key={name} aria-label={label} title={label} aria-pressed={active} disabled={disabled} onClick={onClick}><Icon name={name} size={20}/></button>;
 const railTop=maxView>0?(viewY/maxView)*(100-100*VIEW/SURFACE):0;
 return <div className="em-scratch-panel" hidden={!open}>
  <div className="em-scratch-tools" role="group" aria-label={say('Scratch pad tools','রাফ ওয়ার্ক প্যাডের সরঞ্জাম')}>
   {toolButton('draw',say('Pen','কলম'),mode==='draw'&&tool==='pen',()=>{setMode('draw');setTool('pen');})}
   {toolButton('highlight',say('Highlighter','হাইলাইটার'),mode==='draw'&&tool==='highlighter',()=>{setMode('draw');setTool('highlighter');})}
   {toolButton('ink_eraser',say('Eraser','রবার'),mode==='draw'&&tool==='eraser',()=>{setMode('draw');setTool('eraser');})}
   <span className="em-scratch-sep" aria-hidden="true"/>
   {toolButton('undo',say('Undo','ফেরাও'),false,()=>{setStrokes(old=>{if(!old.length)return old;setRedo(r=>[...r,old[old.length-1]]);return old.slice(0,-1);});},!strokes.length||mode!=='draw')}
   {toolButton('redo',say('Redo','আবার করো'),false,()=>{setRedo(old=>{if(!old.length)return old;const back=old[old.length-1];setStrokes(s=>[...s,back]);return old.slice(0,-1);});},!redo.length||mode!=='draw')}
   {toolButton('delete_sweep',say('Clear pad','প্যাড মুছো'),false,()=>{setStrokes([]);setRedo([]);setViewY(0);},!strokes.length||mode!=='draw')}
   {toolButton('grid_on',paperLabel,paper>0,()=>setPaper(p=>(p===0?1:p===1?2:0) as 0|1|2))}
   {toolButton('keyboard',say('Type rough work','খসড়া হিসাব লেখো'),mode==='type',()=>setMode('type'))}
   <span className="em-scratch-sep" aria-hidden="true"/>
   <span className="em-scratch-swatches" role="group" aria-label={say('Ink colour','কালির রং')}>
    {SWATCHES.map(([name,hex])=><button type="button" key={name} className="em-scratch-swatch" data-hex={hex||'ink'} aria-label={say(name==='ink'?'Ink':'Ink '+name,name==='ink'?'কালি':'কালি '+name)} aria-pressed={color===(hex||null)} onClick={()=>{setColor(hex||null);if(mode!=='draw')setMode('draw');}}><i style={hex?{background:hex}:undefined}/></button>)}
   </span>
  </div>
  {mode==='draw'?<div className="em-scratch-wrap">
   <svg className="em-scratch-canvas" viewBox={`0 ${viewY} 100 ${VIEW}`} preserveAspectRatio="none" data-tool={tool} data-paper={paper} aria-label={say('Draw rough work. Two fingers move down the page.','খসড়া হিসাব আঁকো। দুই আঙুলে পাতা সরাও।')}
    onWheel={e=>{e.preventDefault();setViewY(v=>clamp(v+e.deltaY*VIEW/400,0,maxView));}}
    onPointerDown={e=>{if(pointer.current===null){if(e.button!==0&&e.pointerType==='mouse')return;const id=e.pointerId,p=point(e);pointer.current=id;e.currentTarget.setPointerCapture(id);
      if(tool==='eraser'){erase(p);return;}if(strokes.length>=300)return;setRedo([]);setStrokes(old=>[...old,{k:kind,c:kind==='highlighter'?(ink()??'#f59e0b'):ink(),pts:[p]}]);return;}
     if(second.current===null){second.current=e.pointerId;panFrom.current=e.clientY;dropPartial();}}}
    onPointerMove={e=>{if(second.current!==null&&pointer.current!==null){const dy=(e.clientY-(panFrom.current??e.clientY))*VIEW/e.currentTarget.getBoundingClientRect().height;panFrom.current=e.clientY;setViewY(v=>clamp(v-dy,0,maxView));return;}
     if(pointer.current!==e.pointerId)return;const p=point(e);
     if(tool==='eraser'){erase(p);return;}
     setStrokes(old=>{const last=old[old.length-1];if(!last||last.pts.length>=2000)return old;return [...old.slice(0,-1),{...last,pts:[...last.pts,p]}];});
     if(p[1]>viewY+VIEW*0.88)setViewY(v=>clamp(v+VIEW*0.12,0,maxView));}}
    onPointerUp={e=>{if(second.current===e.pointerId){second.current=null;panFrom.current=null;return;}if(pointer.current===e.pointerId)pointer.current=null;}}
    onPointerCancel={()=>stop()} onLostPointerCapture={()=>stop()}>
    {paper>0&&<g className="em-scratch-paper" aria-hidden="true">
     {Array.from({length:Math.ceil(SURFACE/6)},(_,i)=><line key={`h${i}`} x1="0" y1={i*6} x2="100" y2={i*6}/>)}
     {paper===2&&Array.from({length:11},(_,i)=><line key={`v${i}`} x1={i*10} y1="0" x2={i*10} y2={SURFACE}/>)}
    </g>}
    {strokes.map((s,i)=><polyline key={i} data-kind={s.k} style={s.c?{stroke:s.c}:undefined} points={s.pts.length===1?`${s.pts[0][0]},${s.pts[0][1]} ${s.pts[0][0]+0.01},${s.pts[0][1]}`:s.pts.map(p=>p.join(',')).join(' ')}/>)}
   </svg>
   <span className="em-scratch-rail" aria-hidden="true"><i style={{top:`${railTop}%`,height:`${(VIEW/SURFACE)*100}%`}}/></span>
  </div>:<label className="em-scratch-type">{say('Type rough work','খসড়া হিসাব লেখো')}<textarea rows={6} maxLength={2000} value={text} onChange={e=>setText(e.target.value)}/></label>}
  <p>{say('Rough work is not saved after leaving the question. Two fingers move down the page while the pen draws with one.','প্রশ্ন ছেড়ে গেলে খসড়া হিসাব সেভ থাকবে না। এক আঙুলে কলম চলে, দুই আঙুলে পাতা নিচে সরানো যায়।')}</p>
 </div>;
}
