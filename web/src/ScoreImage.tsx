import React,{useEffect,useState} from 'react';
export function makeScorePng(right:number,total:number,bn:boolean){
 const c=document.createElement('canvas');c.width=720;c.height=400;const g=c.getContext('2d');if(!g)return null;
 g.fillStyle='#171436';g.fillRect(0,0,720,400);g.fillStyle='#bcb3ff';g.font='bold 30px sans-serif';g.fillText(bn?'অঙ্কপথ':'Ankapath',52,76);
 g.fillStyle='white';g.font='bold 92px sans-serif';g.fillText(`${right} / ${total}`,52,205);g.fillStyle='#dcd8fc';g.font='32px sans-serif';g.fillText(bn?'সঠিক উত্তর':'Correct answers',52,267);
 g.fillStyle='#514976';g.fillRect(52,318,616,12);g.fillStyle='#bcb3ff';g.fillRect(52,318,616*Math.max(0,Math.min(1,total?right/total:0)),12);return c.toDataURL('image/png');
}
export function ScoreImage({right,total,bn}:{right:number;total:number;bn:boolean}){
 const [image,setImage]=useState(''),[status,setStatus]=useState(''); const t=(en:string,local:string)=>bn?local:en;
 useEffect(()=>{const done=(e:Event)=>{const result=(e as CustomEvent<string>).detail;setStatus(result==='saved'?t('Saved.','সেভ হয়েছে।'):result==='cancel'?t('Save canceled.','সেভ করা হয়নি।'):t('Could not save the image.','ছবিটি সেভ করা গেল না।'));};window.addEventListener('atlas-score-result',done);return()=>window.removeEventListener('atlas-score-result',done);},[bn]);
 const native=document.documentElement.dataset.ankapathNative==='true'&&(window as Window&{atlasPlatform?:unknown}).atlasPlatform!==undefined;
 return <section className="em-score-image"><button type="button" className="pyq-study-chip" onClick={()=>{const png=makeScorePng(right,total,bn);if(png)setImage(png);else setStatus(t('Image unavailable.','ছবি তৈরি করা গেল না।'));}}>{t('Create score image','স্কোরের ছবি বানাও')}</button>{image&&<><img src={image} alt={t(`${right} of ${total} correct`,`${total}টির মধ্যে ${right}টি সঠিক`)}/>{native?<button type="button" className="pyq-study-chip" onClick={()=>{(window as Window&{atlasScoreImage?:string}).atlasScoreImage=image;console.info('ATLAS_SCORE_IMAGE:SAVE');}}>{t('Save PNG','PNG সেভ করো')}</button>:<a download="Ankapath-score.png" href={image}>{t('Download PNG','PNG ডাউনলোড করো')}</a>}</>}{status&&<p role="status">{status}</p>}</section>;
}
