import React from 'react';
import data from './QuestionDiagrams.json';
const entries=data as Record<string,[string,string,string]>;
const poly:Record<string,string>={triangle:'48,105 111,29 196,105',isosceles:'53,105 122,25 191,105',square:'71,22 173,22 173,124 71,124',rect:'38,30 205,30 205,112 38,112',pentagon:'122.0000,20.0000 174.3081,58.0041 154.3282,119.4959 89.6718,119.4959 69.6919,58.0041',quad:'46,96 75,28 169,32 203,104'};
const center={cx:121,cy:72};
function drawing(kind:string){
 const circle=(rad:number)=> <circle {...center} r={rad}/>;
 const line=(x1:number,y1:number,x2:number,y2:number,extra={})=><line {...{x1,y1,x2,y2}} {...extra}/>;
 if(kind in poly)return <polygon points={poly[kind]}/>;
 switch(kind){
 case 'altitude':return <><polygon points={poly.isosceles}/>{line(122,25,122,105,{strokeDasharray:'5 4'})}<path d="M122 94h11v11"/></>;
 case 'diameter':return <>{circle(49)}{line(72,72,170,72)}<circle {...center} r="2" fill="currentColor"/></>;
 case 'radius':return <>{circle(49)}{line(121,72,170,72)}<circle {...center} r="2" fill="currentColor"/></>;
 case 'circle':return circle(49);
 case 'ring':return <>{circle(50)}{circle(27)}</>;
 case 'bed':return <><polygon points={poly.square}/>{circle(33)}</>;
 case 'inscribed':return <><polygon points={poly.square}/><circle cx="122" cy="73" r="51"/></>;
 case 'straight':return <>{line(33,102,211,102)}{line(123,102,93,30)}</>;
 case 'cross':return <>{line(36,41,207,109)}{line(57,121,187,23)}</>;
 case 'right':return <>{line(82,102,82,21)}{line(82,102,181,102)}{line(82,102,149,40)}<path d="M82 88h14v14"/></>;
 case 'exterior':return <><polygon points={poly.triangle}/>{line(196,105,225,105)}</>;
 case 'around':return <>{line(121,72,122,16)}{line(121,72,214,64)}{line(121,72,143,128)}{line(121,72,38,94)}</>;
 case 'diagonal':return <><polygon points={poly.rect}/>{line(38,112,205,30)}</>;
 case 'cyclic':return <>{circle(51)}<polygon points="103.56,24.08 167.22,50.45 146.5,116.17 71.74,85.20"/></>;
 case 'parallel':return <>{line(30,43,214,43)}{line(30,100,214,100)}{line(156,18,92,127)}</>;
 case 'chord':return <>{circle(49)}{line(80.79,100,161.21,100)}{line(121,72,121,100,{strokeDasharray:'4 3'})}<path d="M121 92h8v8"/></>;
 case 'tangent':return <>{circle(49)}{line(170,72,170,20)}{line(121,72,170,72)}{line(121,72,170,20,{strokeDasharray:'5 4'})}<path d="M160 72V62h10"/></>;
 case 'bisector':return <><polygon points="122,24 60,115 185,115"/>{line(60,115,122.5,82)}{line(185,115,122.5,82)}<circle cx="122.5" cy="82" r="2.5" fill="currentColor"/><text x="129" y="84" stroke="none" fill="currentColor">O</text></>;
 case 'cube':return <path d="M63 50 151 50 178 23 90 23Z M63 50v78h88V50 M151 128l27-27V23"/>;
 case 'box':return <><path d="M52 53 153 53 187 25 86 25Z M52 53v65h101V53 M153 118l34-28V25"/></>;
 case 'cylinder':return <><ellipse cx="122" cy="35" rx="47" ry="15"/><path d="M75 35v73a47 15 0 0 0 94 0V35"/></>;
 case 'transfer':return <><ellipse cx="50" cy="47" rx="26" ry="9"/><path d="M24 47v56a26 9 0 0 0 52 0V47 M89 76h39l-9-7m9 7-9 7 M146 59h63l20-14h-63z M146 59v51h63V59 M209 110l20-14V45"/></>;
 case 'wire':return <><circle cx="53" cy="73" r="34"/><path d="M100 73h42l-9-7m9 7-9 7 M157 39h68v68h-68z"/></>;
 case 'sheet':return <><path d="M69 45h22V23h62v22h22v62h-22v22H91v-22H69z"/><rect x="91" y="45" width="62" height="62" strokeDasharray="4 3"/></>;
 }
 return null;
}
export function QuestionDiagram({id,bn}:{id:string;bn:boolean}){
 const entry=Object.prototype.hasOwnProperty.call(entries,id)?entries[id]:undefined;if(!entry)return null;
 const [kind,captionBn,captionEn]=entry;const caption=bn?captionBn:captionEn;
 return <figure className="em-question-diagram"><svg viewBox="0 0 245 143" role="img" aria-label={caption} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round">{drawing(kind)}</svg><figcaption>{caption} · {bn?'মাপ অনুযায়ী নয়':'Not to scale'}</figcaption></figure>;
}
