// The ad break that runs before a question is generated. The app carries no ad SDK today, so this
// resolves at once and costs nothing: no network call, no dependency, no waiting. When an ad SDK is
// added, it registers window.atlasAd.show(slot) and signals window.atlasAdResult, and this same
// call site starts showing an ad with no other change.
export type AdResult='shown'|'none'|'timeout';
type AdBridge={show?:(slot:string)=>void};
export function runAdBreak(slot:string,limitMs=20000):Promise<AdResult>{
 return new Promise(resolve=>{
  const bridge=typeof window==='undefined'?undefined:(window as unknown as {atlasAd?:AdBridge}).atlasAd;
  if(!bridge||typeof bridge.show!=='function'){resolve('none');return;}
  let done=false;
  const finish=(r:AdResult)=>{if(done)return;done=true;window.clearTimeout(timer);window.removeEventListener('atlas-ad-result',receive);resolve(r);};
  const receive=()=>finish('shown');
  const timer=window.setTimeout(()=>finish('timeout'),limitMs);
  window.addEventListener('atlas-ad-result',receive);
  try{bridge.show(slot);}catch{finish('none');}
 });
}
export const adAvailable=()=>typeof window!=='undefined'&&typeof (window as unknown as {atlasAd?:AdBridge}).atlasAd?.show==='function';
