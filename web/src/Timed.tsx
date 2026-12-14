import {rowPrint} from './PracticeNavigation';
import {ScoreImage} from './ScoreImage';
import {BestLine,usePersonalBest} from './PersonalBest';
import {weeklyMockDay,weeklyQuestions,type WeeklyScore} from './WeeklyMock';
import {examPool,examSources,type ExamPractice} from './ExamPractice';
import {QuestionDiagram} from './QuestionDiagram';
import {MathText} from './MathText';
import {Icon} from './Icons';
import {createPortal} from 'react-dom';
import React,{useEffect,useRef,useState} from 'react';
import {FileButton,useLocalState} from '@instinct/files';
import type {Score} from './Study';
import type {AnswerDetail} from './Distractors';
import {ProgressRing,AnimatedScore} from './Design';
import {dailyItems} from './Revision';
import type {TimedSession,Marking} from './TimedSession';
import {useActiveTime,duration} from './ActiveTime';
import {useText,useLocale,languageQuestion,digits,type Options} from './Locale';
export type TestQuestion={id:string;chapter:string;level?:string;q:string;options:string[];answer:number;solution?:string;en?:string[];enOptions?:string[]};
const L='ABCD';
const field:React.CSSProperties={alignSelf:'start',width:110,minHeight:48,fontSize:16,padding:'0 12px',borderRadius:14,border:'1px solid rgba(120,110,160,.35)',background:'color-mix(in srgb,currentColor 7%,transparent)',color:'inherit'};
const officialMarking='https://psc.wb.gov.in/Download?param1=An_20231204154303_Clerkship.pdf&param2=advertisement';
export function netMark(right:number,wrong:number){return (4*right-wrong)/4;}
function time(s:number){return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`}
export function Timed({launch,initialChapter,bank,restored,persist,persistence,reduced,back,registerBack,saveWrong,saveMockFlags,canSave,record,bookmarked,toggleBookmark,bookmarkReady,addTime,track,chapters,flags,completeDue}:{launch?:string;initialChapter?:string;bank:TestQuestion[];restored:{session:TimedSession;round:TestQuestion[]}|null;persist:(v:TimedSession|null)=>void;persistence:{ready:boolean;status:string;message:string};reduced:boolean;back:()=>void;registerBack?:(fn:(()=>boolean)|null)=>void;saveWrong:(ids:string[])=>void;saveMockFlags:(ids:string[])=>void;canSave:boolean;record:(score:Score)=>void;bookmarked:(id:string)=>boolean;toggleBookmark:(id:string)=>void;bookmarkReady:boolean;addTime:(ms:number)=>void;track:(answers:AnswerDetail[],when:number)=>void;chapters:Record<string,string>;flags:Options;completeDue:(ids:string[])=>void}){
 const lang=useLocale(),t=useText();
 const [current,setCurrent]=useState(()=>restored);
 const latest=useRef(current);
 const [now,tick]=useState(()=>Date.now()),[end,finish]=useState(0),[confirm,setConfirm]=useState(false),[nav,setNav]=useState(false);
 const session=current?.session,round=current?.round??[],i=session?.index??0,since=session?.since??0,until=session?.until??0,picks=session?.picks??[],challenge=session?.kind??'';
 const reviewEnabled=!!session&&session.kind==='';
 const snapshot=reviewEnabled?round.map((item,j)=>({id:item.id,answered:picks[j]!=null,flagged:session?.reviewFlags?.[j]===true})):[];
 const reviewAnswered=snapshot.filter(row=>row.answered).length,reviewFlagged=snapshot.filter(row=>row.flagged).length;
 const scoring=session?.marking??{marks:1,negative:0};
 function update(patch:Partial<TimedSession>){const old=latest.current;if(!old||end||Date.now()>=old.session.until)return;const next={...old,session:{...old.session,...patch}};latest.current=next;setCurrent(next);persist(next.session);}
 function go(index:number){update({index});questionSince.current=Date.now();}
 function toggleReviewFlag(){const old=latest.current;if(!old||old.session.kind!=='')return;const marks=old.session.ids.map((_,j)=>old.session.reviewFlags?.[j]===true);const at=old.session.index;marks[at]=!marks[at];update({reviewFlags:marks});}
 function choose(option:number){const old=latest.current;if(!old)return;const choices=[...old.session.picks];choices[old.session.index]=option;
  const chapter=old.round?.[old.session.index]?.chapter;const spent=Math.max(0,Date.now()-questionSince.current);
  const spentMap={...(old.session.spent??{})};if(chapter&&spent>0)spentMap[chapter]=Math.round((spentMap[chapter]??0)+spent);
  questionSince.current=Date.now();update({picks:choices,spent:spentMap});}
 const [instructions,setInstructions]=useState(false);
 const questionSince=useRef(Date.now());
 const chapterChoices=[...new Set(bank.map(q=>q.chapter))];
 const [miniChapter,setMiniChapter]=useState('');
 const miniBank=miniChapter?bank.filter(q=>q.chapter===miniChapter):[];
 const [examPractice,setExamPractice]=useState<ExamPractice>('all');
 const examBank=examPool(bank,examPractice);
 const allChapters=[...new Set(examBank.map(q=>q.chapter))];
 const [pickerOpen,setPickerOpen]=useState(false);
 const [setupOpen,setSetupOpen]=useState(false),[miniOpen,setMiniOpen]=useState(false);
 const [scope,setScope]=useState<string[]>(initialChapter?[initialChapter]:[]),[countText,setCountText]=useState(initialChapter?'10':'20'),[clock,setClock]=useState('auto'),[minutes,setMinutes]=useState('');
 const [marksText,setMarksText]=useState('1'),[negativeOn,setNegativeOn]=useState(false),[negativeText,setNegativeText]=useState('0.25');
 const marksOK=/^\d{1,3}(\.\d{1,2})?$/.test(marksText)&&Number(marksText)>0&&Number(marksText)<=100;
 const negativeOK=!negativeOn||(/^\d{1,3}(\.\d{1,2})?$/.test(negativeText)&&Number(negativeText)>=0&&Number(negativeText)<=100);
 const marksPer=marksOK?Number(marksText):1,negativeMark=negativeOn&&negativeOK?Number(negativeText):0;
 const count=Math.min(200,Math.max(1,Number(countText)||0));
 const copy=(en:string,bn:string)=>lang==='bn'?digits(bn):en;
 const automaticSeconds=count*54, custom=Number(minutes), customOK=/^\d{1,3}$/.test(minutes)&&Number.isInteger(custom)&&custom>=1&&custom<=360;
 const selectedMinutes=clock==='auto'?automaticSeconds/60:custom;
 const resultsBank=scope.length?examBank.filter(q=>scope.includes(q.chapter)):examBank;
 useActiveTime(canSave&&!!until&&!end,addTime);
 const q=round[i]?languageQuestion(round[i],lang):undefined,left=Math.max(0,Math.ceil(Math.min(until-now,until-since)/1000));
 const n=picks.filter(p=>p!=null).length,score=round.filter((r,j)=>picks[j]===r.answer).length, wrong=round.filter((r,j)=>picks[j]!==r.answer);
 const chapterCost=(()=>{const m=new Map<string,[number,number,number]>();const spent=session?.spent??{};round.forEach((r,j)=>{const p=picks[j];if(p===r.answer)return;const old=m.get(r.chapter)??[0,0,Math.round(spent[r.chapter]??0)];m.set(r.chapter,p==null?[old[0],old[1]+1,old[2]]:[old[0]+1,old[1],old[2]]);});return [...m.entries()].sort((a,b)=>(b[1][0]+b[1][1])-(a[1][0]+a[1][1])).slice(0,3);})();
 const net=Math.round((score*scoring.marks-(n-score)*scoring.negative)*100)/100,showNet=scoring.marks!==1||scoring.negative>0;
 const [series,setSeries,seriesState]=useLocalState<WeeklyScore[]>('weekly-mock-scores.v1',[]);
 const weeks=Array.isArray(series)?series:[];
 useEffect(()=>{if(until)return;const sync=()=>tick(Date.now());const id=window.setInterval(sync,30_000);document.addEventListener('visibilitychange',sync);return()=>{window.clearInterval(id);document.removeEventListener('visibilitychange',sync)};},[until]);
 const week=weeklyMockDay(now), previous=weeks.find(row=>row.week===week-7), thisWeek=weeks.find(row=>row.week===week);
 const best=usePersonalBest();
 const bestKey=`drill:${challenge}:${round.length}`;
 const [newBest,setNewBest]=useState(false);
 const savedEnd=useRef(0);
 useEffect(()=>{if(end&&canSave&&savedEnd.current!==end){savedEnd.current=end;if(['sprint','daily','mini','weekly'].includes(challenge)&&score===round.length)setNewBest(best.record(bestKey,end-since));if(challenge==='weekly'){const w=weeklyMockDay(since);setSeries(old=>Array.isArray(old)&&old.some(row=>row.week===w)?old:[...(Array.isArray(old)?old:[]),{week:w,right:score,total:round.length}].slice(-104));}if(reviewEnabled)saveMockFlags(snapshot.filter(row=>row.flagged).map(row=>row.id));saveWrong(round.filter((r,j)=>picks[j]!=null&&picks[j]!==r.answer).map(r=>r.id));completeDue(round.filter((r,j)=>picks[j]===r.answer).map(r=>r.id));track(round.flatMap((r,j)=>picks[j]==null?[]:[{id:r.id,chapter:r.chapter,correct:picks[j]===r.answer,picked:picks[j]!}]),end);record({when:end,kind:'test',right:score,total:round.length,seconds:Math.floor((end-since)/1000)});persist(null);}},[persist,end,canSave,picks,round,saveWrong,completeDue,record,track,n,score,since]);
 const focus=useRef<HTMLHeadingElement>(null),scroller=useRef<HTMLElement>(null);
 useEffect(()=>{if(scroller.current){scroller.current.scrollTop=0;scroller.current.scrollIntoView({block:'start',behavior:'instant'});}focus.current?.focus({preventScroll:true});},[i,until,end]);
 useEffect(()=>{if(!until||end)return;const update=()=>{const t=Date.now();tick(t);if(t>=until){finish(until);setConfirm(false);}};update();const id=window.setInterval(update,250);document.addEventListener('visibilitychange',update);return()=>{window.clearInterval(id);document.removeEventListener('visibilitychange',update)}},[until,end]);
 function start(count:number,minutes:number,source=bank,fixed?:Marking,kind=''){
  if(!persistence.ready||source.length<count||!Number.isInteger(count))return;
  const a=[...source];for(let k=a.length-1;k>0;k--){const j=Math.floor(Math.random()*(k+1));[a[k],a[j]]=[a[j],a[k]];}
  const at=Date.now(),questions=kind==='daily'?dailyItems(bank,count):kind==='weekly'?weeklyQuestions(bank,weeklyMockDay(at),count):a.slice(0,count);
  const next={round:questions,session:{ids:questions.map(q=>q.id),picks:questions.map(()=>null),prints:questions.map(q=>rowPrint(q)),index:0,since:at,until:at+Math.round(minutes*60_000),marking:fixed??{marks:marksPer,negative:negativeOn&&negativeOK?negativeMark:0},kind}};
  latest.current=next;setCurrent(next);persist(next.session);finish(0);setNewBest(false);setInstructions(false);setConfirm(false);setNav(false);tick(at);
 }
 // The phone's back press, handled inside the test: close a dialog, ask before leaving a running test, then leave.
 useEffect(()=>{if(!registerBack)return;registerBack(()=>{if(confirm){setConfirm(false);return true;}if(instructions){setInstructions(false);return true;}if(pickerOpen){setPickerOpen(false);return true;}if(setupOpen){setSetupOpen(false);return true;}if(miniOpen){setMiniOpen(false);return true;}if(until&&!end){setConfirm(true);return true;}back();return true;});return()=>registerBack(null);},[registerBack,confirm,instructions,pickerOpen,setupOpen,miniOpen,until,end,back]);
 useEffect(()=>{if(!persistence.ready||latest.current)return;if(launch==='daily'&&bank.length>=10)start(10,5,bank,{marks:1,negative:0},'daily');if(launch==='sprint'&&bank.length>=20)start(20,.5,bank,{marks:1,negative:0},'sprint');},[launch,persistence.ready]);
 function submit(){finish(Math.min(Date.now(),until));setConfirm(false);persist(null)}
 if(!until&&instructions)return <section className="math-view"><FileButton variant="ghost" onClick={()=>setInstructions(false)}>{t('Back to test choices')}</FileButton><h1>{t('Simulation instructions')}</h1><p>{t('100 generated maths questions · 90 minutes')}</p><p>{t('This is a maths-only simulation, not the official mixed-subject WBPSC paper.')}</p><p>{t('Correct +1 · Wrong −0.25 · Blank 0')}</p><p>{t('You can skip questions, return to them, and change answers until you submit or the time ends.')}</p><a href={officialMarking} target="_blank" rel="noreferrer">{t('Official WBPSC notice')}</a><FileButton onClick={()=>start(100,90,bank,{marks:1,negative:0.25})}>{t('Start simulation')}</FileButton></section>;
 if(!until)return <section className="math-view mock-setup em-timed">
  <FileButton variant="ghost" onClick={back}>{t('← Modes')}</FileButton>
  <div className="math-kicker">{t('TIMED MODE')}</div>
  <h1 ref={focus} tabIndex={-1}>{t('Take a maths test')}</h1>
  {(!persistence.ready||!canSave)&&<p role="status">{copy('Loading your saved study data. You can start the test when it is ready.','সেভ করা পড়ার হিসাব খুলছে। তৈরি হলেই টেস্ট শুরু করতে পারবে।')}</p>}
  <p className="pyq-muted">{scope.length?copy('Generated questions from the chapters you picked. Answers are shown after submission or time runs out.','বেছে নেওয়া অধ্যায়গুলির তৈরি প্রশ্ন। জমা দিলে বা সময় শেষ হলে উত্তর দেখাবে।'):t('Mixed chapters and difficulty. These are generated questions, not a full WBPSC paper. You’ll see the answers after you submit or time runs out.')}</p>
  <button type="button" className="em-set-row" aria-haspopup="dialog" aria-expanded={setupOpen} onClick={()=>setSetupOpen(true)}>
   <span className="em-mode-ic" aria-hidden="true"><Icon name="tune" size={20}/></span>
   <span className="em-mode-text"><b>{digits(count)} {copy('questions','প্রশ্ন')} · {clock==='custom'?`${digits(minutes)} ${copy('minutes','মিনিট')}`:digits(time(automaticSeconds))}</b><small>{scope.length?copy(`${scope.length} of ${allChapters.length} chapters`,`${allChapters.length}টির মধ্যে ${scope.length}টি অধ্যায়`):copy('All chapters mixed','সব অধ্যায় মেশানো')} · {negativeOn?copy(`−${negativeMark} per wrong`,`প্রতি ভুলে −${negativeMark}`):copy('no negative marking','নেগেটিভ নেই')}</small></span>
   <Icon name="chevron_right" size={20}/>
  </button>
  {!marksOK&&<p role="alert">{copy('Enter marks per question as a number, such as 1 or 1.5.','প্রতি প্রশ্নে নম্বর সংখ্যায় লেখো, যেমন 1 বা 1.5।')}</p>}
  {negativeOn&&!negativeOK&&<p role="alert">{copy('Enter the deduction as a number, such as 0.25.','কাটার পরিমাণ সংখ্যায় লেখো, যেমন 0.25।')}</p>}
  <FileButton disabled={!persistence.ready||!canSave||!marksOK||!negativeOK||resultsBank.length<count||(clock==='custom'&&!customOK)} onClick={()=>start(count,selectedMinutes,resultsBank)}>{!persistence.ready?copy('Getting ready…','প্রস্তুত হচ্ছে…'):copy('Start test','টেস্ট শুরু করো')}</FileButton>
  <div className="em-mode-list">
   <button type="button" className="em-mode-row" disabled={!!thisWeek||bank.length<20||!seriesState.ready||!canSave} onClick={()=>start(20,18,bank,{marks:1,negative:0},'weekly')}>
    <span className="em-mode-ic" aria-hidden="true"><Icon name="calendar_month" size={20}/></span>
    <span className="em-mode-text"><b>{copy('Weekly mock','সাপ্তাহিক মক টেস্ট')}</b><small>{copy('20 questions · 18 minutes · one attempt a week','২০টি প্রশ্ন · ১৮ মিনিট · সপ্তাহে একবার')} · {thisWeek?copy(`this week ${thisWeek.right}/${thisWeek.total}`,`এই সপ্তাহে ${thisWeek.right}/${thisWeek.total}`):copy('no result yet this week','এই সপ্তাহে এখনও ফল নেই')}</small></span>
    <Icon name="chevron_right" size={20}/>
   </button>
   {flags.mini&&<button type="button" className="em-mode-row" onClick={()=>setMiniOpen(true)}>
    <span className="em-mode-ic" aria-hidden="true"><Icon name="checklist" size={20}/></span>
    <span className="em-mode-text"><b>{t('Chapter mini-test')}</b><small>{copy('10 questions · 10 minutes','১০টি প্রশ্ন · ১০ মিনিট')}{miniChapter?` · ${chapters[miniChapter]&&lang==='bn'?chapters[miniChapter]:t(miniChapter)}`:''}</small></span>
    <Icon name="chevron_right" size={20}/>
   </button>}
   {flags.penalty&&<button type="button" className="em-mode-row" disabled={!persistence.ready||!canSave} onClick={()=>setInstructions(true)}>
    <span className="em-mode-ic" aria-hidden="true"><Icon name="timer" size={20}/></span>
    <span className="em-mode-text"><b>{t('Exam simulation')}</b><small>{copy('100 questions · 90 minutes · −0.25 per wrong','১০০টি প্রশ্ন · ৯০ মিনিট · প্রতি ভুলে −০.২৫')}</small></span>
    <Icon name="chevron_right" size={20}/>
   </button>}
   {flags.drills&&<button type="button" className="em-mode-row" disabled={!persistence.ready||!canSave} onClick={()=>start(10,5,bank,undefined,'daily')}>
    <span className="em-mode-ic" aria-hidden="true"><Icon name="speed" size={20}/></span>
    <span className="em-mode-text"><b>{t('Daily speed drill')}</b><small>{copy('10 questions · 5 minutes · same set today','১০টি প্রশ্ন · ৫ মিনিট · আজ একই সেট')}</small></span>
    <Icon name="chevron_right" size={20}/>
   </button>}
   {flags.drills&&<button type="button" className="em-mode-row" disabled={!persistence.ready||!canSave} onClick={()=>start(20,.5,bank,undefined,'sprint')}>
    <span className="em-mode-ic" aria-hidden="true"><Icon name="bolt" size={20}/></span>
    <span className="em-mode-text"><b>{t('30-second challenge')}</b><small>{copy('As many as you can before the clock ends','সময় শেষের আগে যতটা পারো')}</small></span>
    <Icon name="chevron_right" size={20}/>
   </button>}
  </div>
  <p className="pyq-muted">{persistence.status==='saved'?copy('This test can resume on this device if you close it. The timer keeps running.','ফোন বন্ধ হয়ে গেলেও টেস্ট ও উত্তর থেকে যাবে। সময় চলতে থাকবে।'):(persistence.ready?t(persistence.message):'')||copy('Closing this tab on this browser may lose the running test.','এই ব্রাউজারে ট্যাব বন্ধ করলে চলতি টেস্ট হারাতে পারে।')}</p>
  {setupOpen&&createPortal(<div className="em-sheet-backdrop" role="presentation" onClick={()=>setSetupOpen(false)}><div className="em-sheet" role="dialog" aria-modal="true" aria-label={copy('Test settings','টেস্টের সেটিং')} onClick={e=>e.stopPropagation()}>
   <div className="em-sheet-head"><h2>{copy('Test settings','টেস্টের সেটিং')}</h2><button type="button" className="em-sheet-x" aria-label={copy('Close','বন্ধ করো')} onClick={()=>setSetupOpen(false)}>×</button></div>
   <div className="em-sheet-body">
    <label className="pyq-filter"><span>{copy('Maths practice profile','অঙ্ক অনুশীলনের ধরন')}</span><select value={examPractice} onChange={e=>{setExamPractice(e.target.value as ExamPractice);setScope([]);if(e.target.value!=='all')setCountText('30');}}><option value="all">{copy('All topics','সব অধ্যায়')}</option><option value="wbpsc">WBPSC Clerkship Part I (2024)</option><option value="rrb">RRB NTPC Graduate CBT 1 (05/2024)</option></select></label>
    {examPractice!=='all'&&<p className="em-sheet-note">{copy('Maths only. The notice lists 30 maths questions or marks, but gives no chapter-by-chapter weights. This app mixes available topics; it is not an official paper.','শুধু অঙ্ক। বিজ্ঞপ্তিতে অঙ্কের জন্য ৩০টি প্রশ্ন বা ৩০ নম্বর আছে, কিন্তু অধ্যায়ভিত্তিক নম্বর ভাগ নেই। অ্যাপটি পাওয়া অধ্যায়গুলো মিশিয়ে দেয়; এটি অফিসিয়াল প্রশ্নপত্র নয়।')} <a href={examSources[examPractice]} target="_blank" rel="noreferrer">{copy('Read the syllabus','সিলেবাস দেখো')}</a></p>}
    <button type="button" className="em-chapter-picker" aria-haspopup="dialog" onClick={()=>setPickerOpen(true)}><Icon name="checklist" size={20}/><span className="em-chapter-picker-text"><b>{scope.length?copy(`${scope.length} of ${allChapters.length} chapters`,`${allChapters.length}টির মধ্যে ${scope.length}টি অধ্যায়`):copy('All mixed','সব মিশিয়ে')}</b><small>{copy('Tap to change','বদলাতে চাপো')}</small></span><Icon name="chevron_right" size={20}/></button>
    <label className="pyq-filter"><span>{copy('Number of questions','প্রশ্নের সংখ্যা')}</span><input type="number" inputMode="numeric" style={field} min={1} max={Math.min(200,Math.max(1,resultsBank.length))} step={1} value={countText} onChange={e=>setCountText(e.target.value)}/></label>
    <label className="pyq-filter"><span>{copy('Time limit','সময়সীমা')}</span><select value={clock} onChange={e=>setClock(e.target.value)}><option value="auto">{copy('Automatic','নিজে থেকে')} · {digits(time(automaticSeconds))}</option><option value="custom">{copy('My own time','নিজের সময়')}</option></select></label>
    {clock==='custom'&&<label className="pyq-filter"><span>{copy('Minutes (1–360)','মিনিট (১–৩৬০)')}</span><input type="number" inputMode="numeric" style={field} min={1} max={360} step={1} value={minutes} onChange={e=>setMinutes(e.target.value)}/></label>}
    <label className="pyq-filter"><span>{copy('Marks per question','প্রতি প্রশ্নে নম্বর')}</span><input type="number" inputMode="decimal" style={field} min={0.25} max={100} step={0.25} value={marksText} onChange={e=>setMarksText(e.target.value)}/></label>
    <div className="pyq-filter" role="group" aria-label={copy('Negative marking','নেগেটিভ মার্কিং')}><span>{copy('Negative marking','নেগেটিভ মার্কিং')}</span><div className="chips"><button type="button" className="pyq-study-chip" aria-pressed={negativeOn} onClick={()=>setNegativeOn(true)}>{copy('On','চালু')}</button><button type="button" className="pyq-study-chip" aria-pressed={!negativeOn} onClick={()=>setNegativeOn(false)}>{copy('Off','বন্ধ')}</button></div></div>
    {negativeOn&&<label className="pyq-filter"><span>{copy('Deducted per wrong answer','প্রতি ভুলে কাটা')}</span><input type="number" inputMode="decimal" style={field} min={0} max={100} step={0.25} value={negativeText} onChange={e=>setNegativeText(e.target.value)}/></label>}
    <p className="em-sheet-note">{negativeOn?copy('Correct +'+digits(marksPer)+' · Wrong −'+digits(negativeMark)+' · Blank 0','সঠিক +'+digits(marksPer)+' · ভুল −'+digits(negativeMark)+' · বাদ 0'):copy('Correct +'+digits(marksPer)+' · no deduction for a wrong answer','সঠিক +'+digits(marksPer)+' · ভুল উত্তরে কাটা হয় না')}{clock==='auto'?' · '+copy('54 seconds a question','প্রতি প্রশ্নে ৫৪ সেকেন্ড'):''} <a href={officialMarking} target="_blank" rel="noreferrer">{t('Official WBPSC notice')}</a></p>
   </div>
   <button type="button" className="em-sheet-done" onClick={()=>setSetupOpen(false)}>{copy('Done','হয়ে গেছে')}</button>
  </div></div>,document.body)}
  {pickerOpen&&createPortal(<div className="em-sheet-backdrop" role="presentation" onClick={()=>setPickerOpen(false)}><div className="em-sheet" role="dialog" aria-modal="true" aria-label={copy('Choose chapters','অধ্যায় বেছে নাও')} onClick={e=>e.stopPropagation()}><div className="em-sheet-head"><h2>{copy('Choose chapters','অধ্যায় বেছে নাও')}</h2><button type="button" className="em-sheet-x" aria-label={copy('Close','বন্ধ করো')} onClick={()=>setPickerOpen(false)}>×</button></div><div className="em-sheet-actions"><button type="button" className="pyq-study-chip" aria-pressed={!scope.length} onClick={()=>setScope([])}>{copy('All mixed','সব মিশিয়ে')}</button><button type="button" className="pyq-study-chip" onClick={()=>setScope(allChapters)}>{copy('Select all','সব বেছে নাও')}</button><button type="button" className="pyq-study-chip" onClick={()=>setScope([])}>{copy('Clear','মুছো')}</button></div><div className="em-sheet-list">{allChapters.map(c=><label key={c} className="em-sheet-row"><span>{t(c)}</span><input type="checkbox" checked={scope.includes(c)} onChange={()=>setScope(s=>s.includes(c)?s.filter(x=>x!==c):[...s,c])}/></label>)}</div><p className="em-sheet-note">{copy('With nothing picked, the test uses every chapter mixed. Start stays off until there are enough questions.','কিছু না বাছলে টেস্টে সব অধ্যায় মেশানো থাকে। যথেষ্ট প্রশ্ন না হলে শুরু বন্ধ থাকে।')}</p><button type="button" className="em-sheet-done" onClick={()=>setPickerOpen(false)}>{copy('Done','হয়ে গেছে')}</button></div></div>,document.body)}
  {miniOpen&&createPortal(<div className="em-sheet-backdrop" role="presentation" onClick={()=>setMiniOpen(false)}><div className="em-sheet" role="dialog" aria-modal="true" aria-label={t('Chapter mini-test')} onClick={e=>e.stopPropagation()}>
   <div className="em-sheet-head"><h2>{t('Chapter mini-test')}</h2><button type="button" className="em-sheet-x" aria-label={copy('Close','বন্ধ করো')} onClick={()=>setMiniOpen(false)}>×</button></div>
   <div className="em-sheet-body">
    <p className="em-sheet-note">{t('10 questions from one chapter · 10 minutes.')}</p>
    <label className="pyq-filter"><span>{t('Chapter for mini-test')}</span><select value={miniChapter} onChange={e=>setMiniChapter(e.target.value)}><option value="">{copy('Choose a chapter','অধ্যায় বেছে নাও')}</option>{chapterChoices.map(c=><option key={c} value={c}>{chapters[c]&&lang==='bn'?chapters[c]:t(c)}</option>)}</select></label>
    {miniChapter&&miniBank.length<10&&<p role="status">{copy('There are not enough questions in this chapter yet.','এই অধ্যায়ে এখন যথেষ্ট প্রশ্ন নেই।')}</p>}
    <FileButton variant="secondary" disabled={!miniChapter||miniBank.length<10||!persistence.ready||!canSave} onClick={()=>{setMiniOpen(false);start(10,10,miniBank,{marks:1,negative:0},'mini')}}>{t('Start chapter mini-test')}</FileButton>
   </div>
   <button type="button" className="em-sheet-done" onClick={()=>setMiniOpen(false)}>{copy('Done','হয়ে গেছে')}</button>
  </div></div>,document.body)}
 </section>;
 if(end)return <section className="math-view"><div className="math-result-banner"><ProgressRing at={score} total={round.length}/><div><small>{t(end>=until?'TIME IS UP':'TEST SUBMITTED')}</small><h1 ref={focus} tabIndex={-1}><AnimatedScore value={showNet?net:score} reduced={reduced}/> / {digits(round.length)}</h1><p>{t(showNet?'Net score':'Raw correct answers')}{showNet?` · ${t('Raw correct answers')}: ${digits(score)}`:''}{showNet?` · ${copy('Marking','নম্বর বিভাজন')}: +${digits(scoring.marks)}${scoring.negative?` / −${digits(scoring.negative)}`:''}`:''}</p></div></div><ScoreImage right={score} total={round.length} bn={lang==='bn'}/><BestLine ms={best.table.get(bestKey)} improved={newBest} bn={lang==='bn'}/><div className="math-stat"><span><b>{digits(time(Math.floor((end-since)/1000)))}</b> {t('time taken')}</span><span><b>{digits(n-score)}</b> {t('wrong')}</span><span><b>{digits(round.length-n)}</b> {t('skipped')}</span></div>{n>=5&&<p className="pyq-muted">{copy(`About ${Math.round((end-since)/1000/n)} seconds a question · the exam gives 54`,`প্রশ্নে গড়ে ${digits(Math.round((end-since)/1000/n))} সেকেন্ড · পরীক্ষায় ৫৪ সেকেন্ড`)}</p>}{chapterCost.length>0&&<div className="math-chapter-cost"><h2>{copy('Where the marks went','কোথায় নম্বর গেল')}</h2><ul>{chapterCost.map(([chapter,[w,u,ms]])=><li key={chapter}><b>{t(chapter)}</b><span>{copy(`${w} wrong${u?` · ${u} unanswered`:''}${ms>=30000?` · ${duration(ms,'en')}`:''}`,`${w}টি ভুল${u?` · ${u}টি উত্তর বাকি`:''}${ms>=30000?` · ${duration(ms,'bn')}`:''}`)}</span></li>)}</ul></div>}<div className="pyq-actions">{wrong.length>0&&<FileButton variant="primary" onClick={()=>start(wrong.length,Math.max(1,Math.round(wrong.length*0.9)),wrong)}>{copy(`Retry the ${wrong.length} wrong`,`ভুল ${wrong.length}টি আবার করো`)}</FileButton>}<FileButton variant="secondary" onClick={()=>{latest.current=null;setCurrent(null);finish(0)}}>{t('Another test')}</FileButton><FileButton variant="secondary" onClick={back}>{t('Back to modes')}</FileButton></div><h2>{t('Wrong and skipped answers')}</h2>{!wrong.length&&<p>{t('You got every question right.')}</p>}{round.map((item,j)=>{const r=languageQuestion(item,lang);return picks[j]!==r.answer&&<details key={r.id} className="pyq-review"><summary lang={lang}>{digits(j+1)}. {r.q} <small className="mock-review-cue">{copy('Review answer','উত্তর দেখো')}</small></summary><div className="pyq-tags"><span>{t(r.chapter)}</span><span>{t('Generated')} · {t(r.level??'')}</span></div><p>{t('Your answer:')} {picks[j]==null?t('Skipped'):r.options[picks[j]!]}</p><p><strong>{t('Correct:')} {r.options[r.answer]}</strong></p>{r.solution&&<p lang={lang}><MathText text={r.solution}/></p>}</details>})}</section>;
 if(!q)return null;
 return <section className="math-view math-test" ref={scroller}><div className="test-clock" data-urgent={left<=60}><span>{challenge==='weekly'?copy('Weekly mock','সাপ্তাহিক মক'):challenge==='mini'?copy('Chapter mini-test','অধ্যায়ের ছোট টেস্ট'):t(challenge==='daily'?'Daily speed drill':challenge==='sprint'?'30-second challenge':'Test')} · {digits(i+1)} / {digits(round.length)}</span><b aria-label={t('Time remaining')}>{digits(time(left))}</b><span>{digits(n)} {lang==='bn'?'উত্তর দেওয়া':'answered'}</span></div><div className="pyq-actions"><FileButton variant="secondary" onClick={()=>setNav(x=>!x)}>{t(nav?'Hide questions':'Jump to question')}</FileButton><FileButton variant="ghost" onClick={()=>setConfirm(true)}>{t('Finish test')}</FileButton></div>{nav&&<div aria-label={t('Questions')} className="test-nav">{round.map((r,j)=><button type="button" key={r.id} aria-current={j===i?'step':undefined} data-answered={picks[j]!=null} onClick={()=>{go(j);setNav(false)}}>{j+1}</button>)}</div>}{confirm&&<div className="pyq-feedback" role="group" aria-label={reviewEnabled?copy('Review before submitting','জমা দেওয়ার আগে দেখে নাও'):t('Confirm submission')}>
 {reviewEnabled&&<div className="mock-review-grid"><h2>{copy('Review before submitting','জমা দেওয়ার আগে দেখে নাও')}</h2><p className="mock-review-totals">{copy(`${reviewAnswered} answered · ${snapshot.length-reviewAnswered} unanswered · ${reviewFlagged} flagged`,`${reviewAnswered}টি উত্তর দেওয়া · ${snapshot.length-reviewAnswered}টি বাকি · ${reviewFlagged}টি চিহ্নিত`)}</p><div className="test-nav" aria-label={copy('Review questions','প্রশ্নের তালিকা')}>{snapshot.map((row,j)=><button type="button" key={row.id} aria-current={i===j?'step':undefined} data-answered={row.answered} data-flagged={row.flagged} aria-label={`${j+1}, ${row.answered?copy('answered','উত্তর দেওয়া'):copy('unanswered','উত্তর বাকি')}${row.flagged?copy(', flagged',', চিহ্নিত'):''}`} onClick={()=>{go(j);setNav(false);setConfirm(false);requestAnimationFrame(()=>focus.current?.focus({preventScroll:true}));}}>{j+1}{row.flagged&&<span aria-hidden="true"> ⚑</span>}</button>)}</div></div>}
 <strong>{t('Submit and see your score?')}</strong><p>{lang==='bn'?`${round.length-n}টি উত্তর দেওয়া হয়নি। জমা দেওয়ার পর উত্তর বদলানো যাবে না।`:`${round.length-n} unanswered. After submitting you can’t change answers.`}</p><div className="pyq-actions"><FileButton variant="primary" onClick={submit}>{t('Submit test')}</FileButton><FileButton variant="secondary" onClick={()=>setConfirm(false)}>{t('Keep testing')}</FileButton></div></div>}{reviewEnabled&&<button className="pyq-study-chip mock-review-flag" type="button" aria-pressed={snapshot[i]?.flagged===true} onClick={toggleReviewFlag}>{snapshot[i]?.flagged?copy('⚑ Flagged · remove flag','⚑ চিহ্নিত · চিহ্ন সরাও'):copy('Flag for review','পরে দেখার জন্য চিহ্নিত করো')}</button>}<div className="pyq-tags"><span>{t(q.chapter)}</span><span>{t('Generated')} · {t(q.level??'')}</span></div>{flags.revision&&<button className="pyq-study-chip pyq-bookmark" type="button" disabled={!bookmarkReady} aria-pressed={bookmarked(q.id)} onClick={()=>toggleBookmark(q.id)}>{t(bookmarked(q.id)?'★ Bookmarked':'☆ Bookmark')}</button>}<h2 className="pyq-question" lang={lang} ref={focus} tabIndex={-1}><MathText text={q.q}/></h2><QuestionDiagram id={q.id} bn={lang==='bn'}/><div className="pyq-options" role="group" aria-label={t('Answer choices')}>{q.options.map((s,j)=><button aria-pressed={picks[i]===j} key={j} onClick={()=>choose(j)}><b>{L[j]}</b><span lang={lang}><MathText text={s} stacked={q.chapter==='Probability'}/></span></button>)}</div><div className="pyq-actions"><FileButton variant="secondary" disabled={i===0} onClick={()=>go(i-1)}>{t('Previous')}</FileButton><FileButton variant="primary" onClick={()=>i+1<round.length?go(i+1):setConfirm(true)}>{t(i+1<round.length?'Next':'Finish test')}</FileButton></div></section>
}
