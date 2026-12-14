/** Dynamic colour: the shell reads the phone's Material You palette and hands it to the page as
 *  window.atlasPalette, one object per theme. This module turns the setting into a CSS layer:
 *  with the toggle off nothing changes, with it on every surface, accent and chapter tone comes
 *  from the wallpaper. Below Android 12 there is no system palette, so the fixed colours stay. */
export type ThemePalette=Record<string,string>;
export type SystemPalette={light?:ThemePalette;dark?:ThemePalette};

type WindowWithPalette=Window&{atlasPalette?:SystemPalette};

export function readSystemPalette():SystemPalette|null{
 if(typeof window==='undefined')return null;
 const p=(window as WindowWithPalette).atlasPalette;
 if(!p||typeof p!=='object')return null;
 const has=(t?:ThemePalette)=>!!t&&typeof t.primary==='string'&&typeof t.surface==='string';
 return has(p.light)||has(p.dark)?p:null;
}
export function systemPaletteAvailable(){return readSystemPalette()!==null}

const keys:Record<string,string>={
 surface:'--sys-surface',surfaceContainer:'--sys-sc',surfaceHigh:'--sys-sc2',surfaceHighest:'--sys-sc2',
 onSurface:'--sys-on-surface',onSurfaceVariant:'--sys-osv',
 primary:'--sys-primary',primaryContainer:'--sys-ac',onPrimaryContainer:'--sys-aon',
 accent2Container:'--sys-ac2',onAccent2Container:'--sys-aon2',
 accent3Container:'--sys-ac3',onAccent3Container:'--sys-aon3',
};

/* Material 3 dark surfaces are a tonal ramp, not black. Android can hand back a surface tone that
 *  reads as pure black on a dark wallpaper, so the three surface levels are rebuilt from the
 *  palette's own primary hue at fixed tonal lightness: background, then cards, then sheets and nav.
 *  The hue keeps it looking like the wallpaper's colour family; the lightness keeps the layering
 *  readable, which is what "dark mode, not black dark" means. */
function hsl(hex:string):{h:number;s:number;l:number}|null{
 const m=/^#?([0-9a-f]{6})$/i.exec(hex.trim());
 if(!m)return null;
 const n=parseInt(m[1],16),r=(n>>16&255)/255,g=(n>>8&255)/255,b=(n&255)/255;
 const max=Math.max(r,g,b),min=Math.min(r,g,b),l=(max+min)/2,d=max-min;
 if(d===0)return {h:0,s:0,l:l*100};
 const s=d/(1-Math.abs(2*l-1));
 const h=max===r?((g-b)/d)%6:max===g?(b-r)/d+2:(r-g)/d+4;
 return {h:(h*60+360)%360,s:s*100,l:l*100};
}
function toHex(h:number,s:number,l:number):string{
 const S=s/100,L=l/100,k=(n:number)=>(n+h/30)%12,a=S*Math.min(L,1-L);
 const f=(n:number)=>{const v=L-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1)));return Math.round(255*v).toString(16).padStart(2,'0')};
 return '#'+f(0)+f(8)+f(4);
}
function darkSurfaceRamp(tones:ThemePalette):Record<string,string>|null{
 const base=hsl(tones.primary??'')??hsl(tones.surface??'');
 if(!base)return null;
 const hue=base.h,sat=Math.min(base.s,28);
 return {
  surface:toHex(hue,sat*0.55,9),
  surfaceContainer:toHex(hue,sat*0.5,13),
  surfaceHigh:toHex(hue,sat*0.45,17),
  surfaceHighest:toHex(hue,sat*0.4,21),
 };
}

/** Apply the palette layer. Returns true when the page is actually themed from the wallpaper. */
export function applyPalette(on:boolean,dark:boolean):boolean{
 if(typeof document==='undefined')return false;
 const root=document.documentElement;
 const palette=readSystemPalette();
 const tones=palette?(dark?palette.dark:palette.light)??palette.light??palette.dark:undefined;
 if(!on||!tones){delete root.dataset.palette;return false;}
 for(const [from,to] of Object.entries(keys)){
  const value=tones[from];
  if(typeof value==='string'&&value)root.style.setProperty(to,value);
 }
 if(dark){
  const ramp=darkSurfaceRamp(tones);
  if(ramp){
   root.style.setProperty('--sys-surface',ramp.surface);
   root.style.setProperty('--sys-sc',ramp.surfaceContainer);
   root.style.setProperty('--sys-sc2',ramp.surfaceHigh);
   root.style.setProperty('--sys-sc3',ramp.surfaceHighest);
  }
 }
 root.dataset.palette='system';
 return true;
}
