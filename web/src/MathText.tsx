import React from 'react';
const superChars:Record<string,string>={'⁰':'0','¹':'1','²':'2','³':'3','⁴':'4','⁵':'5','⁶':'6','⁷':'7','⁸':'8','⁹':'9','⁻':'−','⁺':'+'};
const exponent='[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+';
const root='√(?:\\([^()\\n]+\\)|[0-9]+(?:\\.[0-9]+)?|[a-zA-Z])';
const fraction='\\d+/\\d+(?![\\d/])';
const token=new RegExp(`${root}|${exponent}|\\^(?:\\([0-9+×− -]+\\)|-?[0-9]+)|${fraction}`,'g');
export function MathText({text,stacked=false}: {text?:string;stacked?:boolean}){
 if(!text)return null; const nodes:React.ReactNode[]=[]; let at=0;
 const matcher=new RegExp(token); let m:RegExpExecArray|null;
 while((m=matcher.exec(text))!==null){
  const i=m.index,s=m[0];if(s.includes('/')&&!s.startsWith('√')&&(text[i-1]==='/'||text[i+s.length]==='/'))continue;nodes.push(text.slice(at,i));at=i+s.length;
  if(s.startsWith('√'))nodes.push(<span key={i} className="math-radical"><span>√</span><span className="math-radicand">{s.slice(1)}</span></span>);
  else if(s.startsWith('^')||superChars[s[0]])nodes.push(<sup key={i}>{s.startsWith('^')?s.slice(1).replace(/^\((.*)\)$/,'$1'):[...s].map(c=>superChars[c]).join('')}</sup>);
  else if(stacked){const [n,d]=s.split('/');nodes.push(<span key={i} className="math-stacked" aria-label={s}><span aria-hidden="true">{n}</span><span aria-hidden="true">{d}</span></span>);}
  else nodes.push(<span key={i} className="math-fraction">{s}</span>);
 }
 return <>{nodes}{text.slice(at)}</>;
}
