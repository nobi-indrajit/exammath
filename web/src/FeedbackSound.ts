let audio:AudioContext|undefined;
export function feedbackSound(correct:boolean){
 try{
  const Audio=window.AudioContext??(window as Window&{webkitAudioContext?:typeof AudioContext}).webkitAudioContext;if(!Audio)return;
  const ctx=audio??(audio=new Audio());const start=()=>{const t=ctx.currentTime,o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.setValueAtTime(correct?620:340,t);o.frequency.setValueAtTime(correct?780:260,t+.055);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.045,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+.13);o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+.14);};
  if(ctx.state==='suspended')void ctx.resume().then(start).catch(()=>{});else start();
 }catch{}
}
