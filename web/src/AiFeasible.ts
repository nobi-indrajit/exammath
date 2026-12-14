// Can this option be the answer at all? A value that cannot be the quantity the question asks for can
// be struck without any working, however right the printed answer is: an interior angle of 3240 in a
// four-option question leaves one possible answer standing.
//
// This is deliberately a short list of rules for quantities where impossibility is arithmetic rather
// than opinion, and each rule needs the wording to ask for that quantity. A question whose quantity is
// not recognised here is not failed by this check: a rule that guessed would reject good questions, and
// the gate's other rules still cover distinct values, equal distances and duplicates.
export type Impossible={index:number;value:number;en:string;bn:string;quantity:string};

type Rule={quantity:string;match:(text:string)=>boolean;ok:(v:number)=>boolean;en:string;bn:string};
const has=(t:string,words:string[])=>words.some(w=>t.includes(w));
const asksForSides=(t:string)=>has(t,['how many sides','number of sides','কত বাহু','বাহুর সংখ্যা']);

const RULES:Rule[]=[
 {quantity:'interior angle',
  match:t=>has(t,['interior angle','অভ্যন্তরীণ কোণ'])&&!asksForSides(t),
  ok:v=>v>0&&v<180,
  en:'an interior angle of a polygon is always between 0 and 180 degrees',
  bn:'বহুভুজের অভ্যন্তরীণ কোণ সবসময় ০° থেকে ১৮০°-র মধ্যে থাকে'},
 {quantity:'exterior angle of a regular polygon',
  match:t=>has(t,['exterior angle','বহিঃকোণ','বহিঃস্থ কোণ'])&&has(t,['regular','সুষম'])&&!asksForSides(t),
  ok:v=>v>0&&v<=120,
  en:'an exterior angle of a regular polygon is between 0 and 120 degrees',
  bn:'সুষম বহুভুজের বহিঃকোণ ০° থেকে ১২০°-র মধ্যে থাকে'},
];

export function impossibleOption(bn:string,en:string,values:(number|null)[]):Impossible|null{
 const text=(bn+' '+en).toLowerCase();
 for(const rule of RULES){
  if(!rule.match(text))continue;
  for(let i=0;i<values.length;i++){
   const v=values[i];
   if(v===null)continue;
   if(!rule.ok(v))return {index:i,value:v,quantity:rule.quantity,en:rule.en,bn:rule.bn};
  }
 }
 return null;
}
