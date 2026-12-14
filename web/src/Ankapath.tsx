import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {Icon,type IconName} from './Icons';
import './Ankapath.css';
export const chapterKeys=['Percentage','Ratio & proportion','Average','Time & work','Speed, time & distance','Profit & loss','Simple & compound interest','LCM & HCF','Number system','Fractions & decimals','Mensuration','Algebra','Age'];
const chapterIcons:IconName[]=['percent','balance','functions','schedule','speed','sell','savings','calculate','numbers','bar_chart','square_foot','edit_square','cake'];
const extraChapters:Record<string,[IconName,string]>={
 'Partnership':['balance','c2'],'Statistics':['bar_chart','c6'],'Geometry':['square_foot','c3'],'Trigonometry':['square_foot','c5'],'Pipe & Cistern':['timer','c6'],'Clock, Calendar & Miscellaneous':['calendar_month','c8'],'Squares Cubes & Roots':['calculate','c11'],'Probability':['percent','c1'],'Permutation & Combination':['checklist','c4'],'Discount':['sell','c13'],'Sequence & Series':['functions','c5'],'Data interpretation':['bar_chart','c10'],'Number Series':['numbers','c12'],'Boat & Stream':['speed','c9'],'Surds & Indices':['functions','c7'],'Co-ordinate Geometry':['square_foot','c2']
};
export const colour=(c:string)=>chapterKeys.includes(c)?`c${chapterKeys.indexOf(c)+1}`:(extraChapters[c]?.[1]??'a-practice');
export const chapterIcon=(c:string):IconName=>chapterIcons[chapterKeys.indexOf(c)]??extraChapters[c]?.[0]??'calculate';
export const stagger=(i:number)=>({'--i':i} as React.CSSProperties);
import {digits} from './Locale';
export const NumberText=(n:number)=>digits(n.toLocaleString('en-IN'));
export function Meter({done,total,kind='bar'}:{done:number;total:number;kind?:string}){return <span className={kind} role="progressbar" aria-valuemin={0} aria-valuemax={Math.max(1,total)} aria-valuenow={Math.max(0,done)}><i className="em-meter" style={{'--em-width':`${total?100*done/total:0}%`} as React.CSSProperties}/></span>}
export function Count({value,reduced=false}:{value:number;reduced?:boolean}){const [v,set]=useState(()=>reduced||matchMedia('(prefers-reduced-motion: reduce)').matches?value:0);useEffect(()=>{if(reduced||matchMedia('(prefers-reduced-motion: reduce)').matches){set(value);return;}let frame=0;const start=performance.now();function tick(t:number){const f=Math.min(1,(t-start)/900);set(Math.round(value*(1-(1-f)**3)));if(f<1)frame=requestAnimationFrame(tick);}frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);},[value,reduced]);return <>{NumberText(reduced?value:v)}</>}
const scrollMemory=new Map<string,number>();
export function Screen({name,title,back,right,children,bar,accent='',backward=false,keepHidden=false}:{name:string;title:string;back?:()=>void;right?:React.ReactNode;children:React.ReactNode;bar?:React.ReactNode;accent?:string;backward?:boolean;keepHidden?:boolean}){
 const key=`${name}|${title}`;
 const flow=useRef<HTMLDivElement|null>(null);
 useLayoutEffect(()=>{
  const el=flow.current;if(!el)return;
  el.scrollTop=scrollMemory.get(key)??0;
  const save=()=>{scrollMemory.set(key,el.scrollTop);};
  el.addEventListener('scroll',save,{passive:true});
  return ()=>{el.removeEventListener('scroll',save);};
 },[key]);
 return <section className={`em-app em-${name} ${accent}${keepHidden?' em-keep-hidden':''}`} aria-hidden={keepHidden||undefined}><header className="topbar"><div className="brand">{back?<button className="iconbtn" type="button" onClick={back} aria-label={typeof document!=='undefined'&&document.querySelector('.em-ui')?.getAttribute('lang')==='bn'?'ফিরে যাও':'Back'}><Icon name="arrow_back"/></button>:<i aria-hidden="true">∑</i>}<b>{title}</b></div>{right}</header><div ref={flow} key={name} className="em-wrap em-flow" data-back={backward}>{children}</div>{bar&&<div className="em-wrap em-bottombox">{bar}</div>}</section>;
}
export function Nav({tab,move,bn}:{tab:string;move:(x:string)=>void;bn:boolean}){return <nav className="em-nav" aria-label={bn?'প্রধান বিভাগ':'Main sections'}>{([['modes','home','হোম','Home','a-practice'],['previous','calendar_month','আগের বছর','Previous year','a-past'],['settings','settings','সেটিং','Settings','a-settings']] as [string,IconName,string,string,string][]).map(([id,icon,local,en,accent])=><button type="button" key={id} className={accent} aria-current={tab===id?'page':undefined} onClick={()=>move(id)}><span className="pill" aria-hidden="true"><Icon name={icon}/></span>{bn?local:en}</button>)}</nav>}
export function ChapterRow({title,icon,detail,accent,onClick,done,total,featured=false,i=0,disabled=false}:{title:string;icon:IconName;detail:string;accent:string;onClick:()=>void;done?:number;total?:number;featured?:boolean;i?:number;disabled?:boolean}){return <button type="button" disabled={disabled} className={`prow ${featured?'feat':''} anim ${accent}`} style={stagger(i)} onClick={onClick}><span className="key"/><span className="ic" aria-hidden="true"><Icon name={icon}/></span><span><h3>{title}</h3><p>{detail}</p></span><span className="chev" aria-hidden="true"><Icon name="chevron_right" size={20}/></span>{!!done&&!!total&&<Meter done={done} total={total}/>}</button>}
