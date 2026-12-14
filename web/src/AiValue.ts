// One parser for a printed option value, ported from the bank's own gate parser (gates/values.py).
// It is deliberately narrower: it reads the plain numeric forms an AI-written option is allowed to
// use, and returns null for everything else, so the gate refuses what it cannot verify instead of
// ranking a value it guessed. Currency, percent, degrees, commas, Bengali digits, fractions and a
// trailing unit word are all read; a roman numeral, a coordinate pair or an algebraic expression is not.
const BN_DIGITS:Record<string,string>={'০':'0','১':'1','২':'2','৩':'3','৪':'4','৫':'5','৬':'6','৭':'7','৮':'8','৯':'9'};
const UNITS=['sq cm','sq m','sq km','square cm','square metres','square meters','cubic cm','cubic metres','cubic meters','km/h','kmph','m/s','cm/s','cm','mm','km','m','kg','g','mg','ml','litres','litre','liters','liter','l','hours','hour','hrs','hr','h','minutes','minute','mins','min','seconds','second','secs','sec','days','day','years','year','months','month','degrees','degree','deg','people','persons','person','men','man','women','boys','girls','students','items','books','sacks','mangoes','apples','rupees','rupee','rs.','rs','taka','tk','paise','paisa','percent','per cent','times'];
const CURRENCY='₹$£€';

const outer=(t:string)=>{
 let s=t.trim();
 while(s.length>1&&s.startsWith('(')&&s.endsWith(')')){
  let depth=0,balanced=true;
  for(let i=0;i<s.length;i++){if(s[i]==='(')depth++;else if(s[i]===')')depth--;if(depth===0&&i!==s.length-1){balanced=false;break;}}
  if(!balanced)break;
  s=s.slice(1,-1).trim();
 }
 return s;
};

const clean=(raw:string)=>{
 let t=String(raw).replace(/[০-৯]/g,d=>BN_DIGITS[d]??d).trim();
 t=outer(t);
 t=t.replace(/[−–]/g,'-').replace(/×/g,'*').replace(/÷/g,'/').replace(/,/g,'');
 for(const ch of CURRENCY)t=t.split(ch).join('');
 t=t.replace(/^(rs\.?|inr|taka|tk)\s*/i,'');
 // Bengali and English mixed numbers and decimals: 1 পূর্ণ 1/2, 1 দশমিক 5, 4 and 5/12
 t=t.replace(/(\d+)\s*পূর্ণ\s*(\d+)\/(\d+)/g,'($1+$2/$3)');
 t=t.replace(/(\d+)\s*দশমিক\s*(\d+)/g,'$1.$2');
 t=t.replace(/(\d+)\s*(?:and|-)\s*(\d+)\/(\d+)/g,'($1+$2/$3)');
 t=t.replace(/[°%]/g,'');
 t=t.replace(/\s+/g,' ').trim();
 const strip=()=>{
  const low=t.toLowerCase();
  for(const u of [...UNITS].sort((a,b)=>b.length-a.length)){if(low.endsWith(u)){t=t.slice(0,t.length-u.length).trim();return true;}}
  return false;
 };
 while(strip());
 // A Bengali unit or direction word after the number: "240 কিমি/ঘণ্টা", "25% বৃদ্ধি".
 const word=/[^\s\d.,:%+\-()×÷√₹$£€]+(?:\s+[^\s\d.,:%+\-()×÷√₹$£€]+)*$/;
 while(word.test(t)&&/[\d%)]/.test(t.replace(word,'')))t=t.replace(word,'').trim();
 while(strip());
 return outer(t);
};

export function parseValue(raw:string):number|null{
 const t=clean(raw);
 if(!t)return null;
 let m=t.match(/^(-?\d+)\s+(\d+)\/(\d+)$/);
 if(m){const w=Number(m[1]),n=Number(m[2]),d=Number(m[3]);if(!d)return null;return w+(w<0?-n/d:n/d);}
 m=t.match(/^(-?\d+)\/(\d+)$/);
 if(m){const d=Number(m[2]);if(!d)return null;return Number(m[1])/d;}
 m=t.match(/^(-?\d+)\s*:\s*(-?\d+)$/);
 if(m){const d=Number(m[2]);if(!d)return null;return Number(m[1])/d;}
 m=t.match(/^-?\d+(?:\.\d+)?$/);
 if(m){const v=Number(t);return Number.isFinite(v)?v:null;}
 return null;
}

// The numbers a stem prints, in printed order, so two language versions of one question can be
// compared for saying the same thing.
export const stemNumbers=(text:string):number[]=>(String(text).replace(/[০-৯]/g,d=>BN_DIGITS[d]??d).match(/\d+(?:\.\d+)?/g)??[]).map(Number);

export const sameMultiset=(a:number[],b:number[])=>{
 if(a.length!==b.length)return false;
 const x=[...a].sort((p,q)=>p-q),y=[...b].sort((p,q)=>p-q);
 return x.every((v,i)=>Math.abs(v-y[i])<1e-9);
};

// The residual is what is left of an option once its digits, punctuation and units are removed, so
// two options are the same answer only when the number AND the qualifier match: "2% বৃদ্ধি" and
// "2% হ্রাস" are the two halves of one question, not a duplicate. Ported from distinctgate.
const RESIDUAL_UNITS=new Set(['m','cm','mm','km','metre','metres','meter','meters','kg','g','mg','l','litre','litres','liter','liters','ml','hour','hours','hr','hrs','minute','minutes','min','mins','second','seconds','sec','secs','day','days','year','years','month','months','rupee','rupees','rs','taka','tk','paise','percent','degree','degrees','মিটার','কেজি','গ্রাম','লিটার','ঘণ্টা','মিনিট','সেকেন্ড','দিন','বছর','মাস','টাকা','পয়সা','ডিগ্রি']);
export const residual=(raw:string)=>{
 const t=String(raw).replace(/[০-৯]/g,d=>BN_DIGITS[d]??d).toLowerCase().replace(/[−]/g,'-').replace(/,/g,'').replace(/\s+/g,' ').trim();
 return t.replace(/[0-9০-৯.,%°√/\-+×x()=:]/g,' ').split(' ').filter(w=>w&&!RESIDUAL_UNITS.has(w)).join(' ');
};
export const sameValue=(a:string,b:string)=>{
 const va=parseValue(a),vb=parseValue(b);
 if(va!==null&&vb!==null&&Math.abs(va-vb)<1e-9)return residual(a)===residual(b);
 return a.trim().toLowerCase().replace(/\s+/g,' ')===b.trim().toLowerCase().replace(/\s+/g,' ');
};
