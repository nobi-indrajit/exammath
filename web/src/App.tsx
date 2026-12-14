import {decodePortable,readPortableStorage,restorePortableStorage,portableWrites,type PortableStudy,type SavedLevel,mergeChapterTime} from './DriveSnapshot';
import {APP_VERSION} from './AppVersion';
import {feedbackSound} from './FeedbackSound';
import {LevelMix,mixLevels} from './LevelMix';
import {FocusSession,useFocusSession} from './FocusSession';
import {ScoreImage} from './ScoreImage';
import {QuestionNotes} from './QuestionNotes';
import alternateMethods from './AlternateMethods.json';
import {BestLine,usePersonalBest} from './PersonalBest';
import optionReasons from './OptionReasons.json';
import {balancedRound} from './Mixed';
import {ProgressiveHint} from './ProgressiveHint';
import {QuestionDiagram} from './QuestionDiagram';
import {useLiveDailyLog} from './LiveDailyLog';
import {StudyTarget} from './StudyTarget';
import {FeatureRow,FeatureSwitch,featureIcons,featureNotes} from './FeatureSwitch';
import {applyPalette,readSystemPalette} from './Palette';
import formulas from './FormulaCards.json';
import {useQuestionPace,isSlow,type SlowQuestion} from './QuestionPace';
import {ScratchPadPanel,ScratchPadTrigger} from './ScratchPad';
import {readTags,writeTags} from './ErrorTagStore';
import {ErrorTagPick} from './ErrorTags';
import {MathText} from './MathText';
import {createPortal} from 'react-dom';
import {navigate,routeDirection} from './ViewTransition';
import React, {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {Caption,FileButton,FileCard,Group,TextLink,useLocalState} from '@instinct/files';
import practice from './practice.json';
import pctGroups from './PatternPilot.json';
import compiledCatalog from './CompiledBank.json';
import previous from './pyq.json';
import {Timed} from './Timed';
import {restoreTimed,timedKey,type TimedSession} from './TimedSession';
import {repairCleanupIds,bankCleanupIds,retiredCleanupIds,cleanupAttemptStore,cleanupWrongPicks,cleanupDistractors} from './RepairCleanup';
import {conventionFor} from './ChapterConventions';
import {Count,Meter,Nav,Screen,ChapterRow,NumberText,chapterKeys,colour,chapterIcon,stagger} from './Ankapath';
import {Dashboard} from './Dashboard';
import {Weekly} from './Weekly';
import {Mixed} from './Mixed';
import {DistractorView} from './DistractorView';
import {addDistractors,type DistractorLog,type AnswerDetail} from './Distractors';
import {BackupPanel} from './BackupPanel';
import {CloudPanel} from './CloudPanel';
import {AiPanel} from './AiPanel';
import {AiGenerate} from './AiGenerate';
import {valueKey,type AiQuestion} from './AiGate';
import {keyStore,type AiPrefs} from './AiStore';
import {AiAutomations} from './AiAutomationsScreen';
import {useAiQuestions,useAiAutomations,cacheAnchors} from './AiPersistence';
const isAiQ=(q:{origin?:string})=>q.origin==='ai-generated';
import legacyBackupAnswers from './BackupLegacyAnswers.json';
import type {BackupData} from './Backup';
import {PlanCard} from './PlanCard';
import {makePlan,pickPlan,recordChapters,type ChapterLog} from './StudyPlan';
import {studyDay,msToNextStudyDay,updateDay} from './DailyStats';
import {StudySearch,ScoreHistory,type Score} from './Study';
import {duration,durationShort,patternKey,useActiveTime} from './ActiveTime';
import {Locale,setActiveLang,languageQuestion,optionsDefault,featureNames,bnChapters,useText,useLocale,bankLabel,labels,type Lang,type Options} from './Locale';
import {emptyLadder,shardOf,updateLadder,itemDue,dueNow,clearLadderShard,clearLadderReal,type Ladder} from './Revision';
import {Atlas,ChapterIcon,ProgressRing,AnimatedScore,EmptyStudy} from './Design';
import {Icon} from './Icons';
import {levels,nextLevel,nextAdaptiveQuestion} from './Adaptive';
import {emptyMistakes,isSaved,updateMistakes} from './Mistakes';

import {ordered,safeProgress,type Progress} from './ChapterOrder';
import {type RoundMark,type Slot,type SavedPractice,type PrintRow,practiceKeys,snapshotLegacy,restorePractice,selectSlot,isSlot,updateSkipped,storageShard,mergeStatus,packAnswers,unpackAnswers,packPrints,unpackPrints,rowPrint,packSkips,unpackSkips} from './PracticeNavigation';
import catalogue from './Catalogue.json';
 type Q={bilingual?:boolean;origin?:string;pattern?:string;exact?:number[];id:string,chapter:string,level?:string,q:string,options:string[],answer:number,solution?:string,paper?:string,number?:number,keyNumber?:number,key?:string,initialKey?:boolean,scan?:string;exam?:string;translated?:boolean;en?:string[];enOptions?:string[]};
const generated=practice as Q[], papers=previous as Q[];
const fullBank=[...generated,...papers];
const bankIndex=new Map(fullBank.map(q=>[q.id,q]));
import practiceLedger from './PracticeIdLedger.json';
import {DangerZone} from './DangerZone';
import legacyPracticeOrder from './PracticeLegacyOrder.json';
const practiceKey=practiceKeys(practiceLedger);
if(fullBank.some(q=>practiceKey(q.id).startsWith('!')))throw new Error('Append new questions to the practice ID ledger');
type EncodedAttempt=Omit<SavedPractice,'answers'|'prints'>&{answers:string;prints?:string};
const patterns=new Map<string,Q[]>();
for(const q of generated){const key=patternKey(q.id);if(key){const rows=patterns.get(key);if(rows)rows.push(q);else patterns.set(key,[q]);}}
const allCh=[...new Set([...catalogue,...fullBank.map(q=>q.chapter)])];
const pctIDs=new Set(pctGroups.flatMap(g=>g.ids));
const isCompiled=(q:Q)=>q.origin==='compilation-answer-not-independently-verified';
const activeGenerated=generated.filter(q=>q.chapter!=='Percentage'||!pctIDs.size||pctIDs.has(q.id)||isCompiled(q));
const timedBank=activeGenerated.filter(q=>!isCompiled(q));
const timedIndex=new Map(timedBank.map(q=>[q.id,q]));
// Only show these again when their entry points are restored and tested. Stored values and screens stay intact.
const parkedSettings={notebook:'Mistake notebook and print entry'};
const visibleSettings=(Object.keys(optionsDefault) as (keyof Options)[]).filter(key=>key!=='widget'&&!Object.prototype.hasOwnProperty.call(parkedSettings,key));
const compiledByChapter=new Map<string,Q[]>();for(const q of activeGenerated.filter(isCompiled)){const found=compiledByChapter.get(q.chapter);if(found)found.push(q);else compiledByChapter.set(q.chapter,[q]);}
const baseByChapter=new Set(generated.filter(q=>!isCompiled(q)).map(q=>q.chapter));
// Backup-only compatibility for retired question IDs. They are never part of the bank.
const knownPastIds=new Set([...fullBank.map(q=>q.id),...Object.keys(legacyBackupAnswers)]);
const backupAnswers=new Map<string,{answer:number}>(Object.entries(legacyBackupAnswers).map(([id,answer])=>[id,{answer}]));
for(const q of fullBank)backupAnswers.set(q.id,q);

const knownChapterNames=new Set([...allCh,...Object.keys(compiledCatalog.labels),'Number System']);
const examOf=(q:Q)=>q.exam??'WBPSC Clerkship';
const allExams=[...new Set(papers.map(examOf))];
const letters='ABCD';
const levelChoices=['Beginner','Easy','Medium','Hard','Expert'];
const chapterSets=new Map<string,Q[]>();
 const chapterKey=(c:string,l:string)=>JSON.stringify([c,l]);
 const progressKey=(key:string)=>key.startsWith('[\"Simple & compound interest\",')?`interest-rebuild.v1:${key}`:key;
 for(const q of generated.filter(q=>!isCompiled(q))){const k=chapterKey(q.chapter,q.level??'');const a=chapterSets.get(k);if(a)a.push(q);else chapterSets.set(k,[q]);}
 const priorOrder=(rows:Q[])=>[...ordered(rows.filter(q=>!q.id.startsWith('orig36-peer-'))),...rows.filter(q=>q.id.startsWith('orig36-peer-'))];
 const enlargedLevels=new Set<string>();
 for(const [k,rows] of chapterSets){const previous=rows.filter(q=>!q.id.startsWith('exp-')), appended=rows.filter(q=>q.id.startsWith('exp-'));if(appended.length&&previous.length===5)enlargedLevels.add(k);chapterSets.set(k,[...priorOrder(previous),...appended]);}
 function shuffled<T,>(rows:T[]):T[]{const a=[...rows];for(let k=a.length-1;k>0;k--){const j=Math.floor(Math.random()*(k+1));[a[j],a[k]]=[a[k],a[j]];}return a;}
const windowScrollMemory=new Map<string,number>();
const shellScrollMemory=new Map<string,number>();
export function App(){
 const [lang,setLang,langState]=useLocalState<Lang>('study-language.v1','bn');
 setActiveLang(lang);
 return <Locale.Provider value={lang}><Workspace setLang={setLang} languageState={langState}/></Locale.Provider>;
}
function Workspace({setLang,languageState}:{setLang:(l:Lang)=>void;languageState:{ready:boolean;message:string;status:string}}){
 const languageReady=languageState.ready;
 const lang=useLocale(),t=useText();
 const [option,setOption,optionState]=useLocalState('feature-switches.v1',optionsDefault);
 const [wallpaperColour,setWallpaperColour,wallpaperState]=useLocalState<boolean>('dynamic-colour.v1',false);
 const [pureBlack,setPureBlack,pureBlackState]=useLocalState<boolean>('pure-black.v1',false);
 const features={...optionsDefault,...option};
 const [settings,showSettings]=useState(false);
 const [feedbackAudio,setFeedbackAudio]=useLocalState('practice-feedback-audio.v1',false);
 const [haptic,setHaptic,hapticState]=useLocalState('practice-haptics.v1',false);
 const [pendingDaily,setPendingDaily]=useState<string|null>(null);
 const [notebookAnswers,showNotebookAnswers]=useState(true);
 const source=(q:Q)=>isAiQ(q)?(lang==='bn'?'AI তৈরি প্রশ্ন':'AI-generated question'):q.origin==='original-checked-practice'?(lang==='bn'?'নতুন যাচাই করা অনুশীলন':'New verified original practice'):q.origin==='compilation-answer-not-independently-verified'?(lang==='bn'?'সংকলনের অনুশীলন · উত্তর আলাদাভাবে যাচাই করা হয়নি':'Compiled practice · answer not independently checked'):q.paper?`${bankLabel(q.paper,lang)} · ${lang==='bn'?'প্রশ্ন':'Q'}${q.number}`:`${t('Generated')} · ${t(q.level??'')}`;
 const [activeMs,setActiveMs,activeState]=useLocalState('active-study-time.v1',0);
 const [daily,setDaily,dailyState,refreshDaily]=useLiveDailyLog();
 const [chaptersLog,setChaptersLog,chapterState]=useLocalState<ChapterLog>('chapter-activity.v1',[]);
 const [today,setToday]=useState(studyDay);
 const refreshHome=useCallback(()=>{setToday(studyDay());refreshDaily();},[refreshDaily]);
 useEffect(()=>{
  let timer:number;const tick=()=>{refreshHome();window.clearTimeout(timer);timer=window.setTimeout(tick,msToNextStudyDay()+60);};
  const storage=(e:StorageEvent)=>{if(e.key===null||e.key==='exammath.daily-activity.v1')tick();};
  tick();document.addEventListener('visibilitychange',tick);window.addEventListener('focus',tick);window.addEventListener('pageshow',tick);window.addEventListener('atlas-platform',tick);window.addEventListener('storage',storage);
  return ()=>{window.clearTimeout(timer);document.removeEventListener('visibilitychange',tick);window.removeEventListener('focus',tick);window.removeEventListener('pageshow',tick);window.removeEventListener('atlas-platform',tick);window.removeEventListener('storage',storage);};
 },[refreshHome]);
 const plan=useMemo(()=>makePlan(chaptersLog,today),[chaptersLog,today]);
 const [distractors,setDistractors,distractorState]=useLocalState<DistractorLog>('distractor-choices.v1',[]);
 const [pastWrong,setPastWrong,pastWrongState]=useLocalState<[string,number][]>('last-wrong-options.v1',[]);
 const wrongOptions=useMemo(()=>new Map((Array.isArray(pastWrong)?pastWrong:[]).filter(x=>Array.isArray(x)&&typeof x[0]==='string'&&Number.isInteger(x[1])&&x[1]>=0&&x[1]<4)),[pastWrong]);

 const focusSession=useFocusSession();
 const track=useCallback((answers:AnswerDetail[],when=Date.now())=>{
  if(!answers.length)return;
  focusSession.add(answers.length,when);
  const wrong=answers.filter(a=>!a.correct&&Number.isInteger(a.picked)&&a.picked>=0&&a.picked<4);
  if(wrong.length&&pastWrongState.ready)setPastWrong(old=>{const next=new Map((Array.isArray(old)?old:[]).filter(x=>Array.isArray(x)&&typeof x[0]==='string'&&Number.isInteger(x[1])));for(const row of wrong){next.delete(row.id);next.set(row.id,row.picked);}return Array.from(next).slice(-1500);});
  if(dailyState.ready)setDaily(log=>updateDay(log,studyDay(when),answers.length,answers.filter(x=>x.correct).length,0));
  if(chapterState.ready)setChaptersLog(log=>recordChapters(log,when,answers));
  if(distractorState.ready)setDistractors(log=>addDistractors(log,answers));
 },[dailyState.ready,setDaily,chapterState.ready,setChaptersLog,distractorState.ready,setDistractors,pastWrongState.ready,setPastWrong,focusSession]);
 const accrue=useCallback((ms:number)=>{
  if(features.time&&activeState.ready)setActiveMs(n=>n+ms);
  if(dailyState.ready){const now=Date.now(),start=now-ms,first=Math.min(ms,msToNextStudyDay(start));
   setDaily(log=>{const added=updateDay(log,studyDay(start),0,0,first);return first===ms?added:updateDay(added,studyDay(now),0,0,ms-first);});}
 },[features.time,activeState.ready,setActiveMs,dailyState.ready,setDaily]);
 const [theme,setTheme,saved]=useLocalState('appearance.v1','system');
 const [font,setFont,fontState]=useLocalState('study-font.v1','regular');
 const [bookmarks,setBookmarks,bookmarkState]=useLocalState('bookmarks.v1',emptyMistakes);
 const [scores,setScores,scoreState]=useLocalState<Score[]>('score-history.v1',[]);
 const record=useCallback((score:Score)=>{if(scoreState.ready&&option.scores)setScores(rows=>[...rows,score].slice(-100));if(typeof (window as Window&{atlasPlatform?:unknown}).atlasPlatform==='object')console.info('ATLAS_DRIVE:CHECKPOINT');},[scoreState.ready,setScores,option.scores]);
 const toggleBookmark=useCallback((id:string)=>{if(bookmarkState.ready)setBookmarks(rows=>updateMistakes(rows,[id],!isSaved(rows,id)));},[bookmarkState.ready,setBookmarks]);
 const [mistakes,setMistakes,mistakeState]=useLocalState('saved-mistakes.v1',emptyMistakes);
 const stored=useMemo(()=>fullBank.filter(q=>isSaved(mistakes,q.id)),[mistakes]);
 const revision=useMemo(()=>fullBank.filter(q=>isSaved(mistakes,q.id)||isSaved(bookmarks,q.id)),[mistakes,bookmarks]);
 const [revFilter,setRevFilter]=useState('Both');
 const revList=useMemo(()=>revision.filter(q=>revFilter==='Both'||(revFilter==='Bookmarks'?isSaved(bookmarks,q.id):isSaved(mistakes,q.id))),[revision,revFilter,bookmarks,mistakes]);
 const [lad0,sl0,l0]=useLocalState('ladder0.v1',''),[lad1,sl1,l1]=useLocalState('ladder1.v1',''),[lad2,sl2,l2]=useLocalState('ladder2.v1',''),[lad3,sl3,l3]=useLocalState('ladder3.v1',''),[lad4,sl4,l4]=useLocalState('ladder4.v1',''),[lad5,sl5,l5]=useLocalState('ladder5.v1','');
 const [ladReal,slReal,lr]=useLocalState<Ladder['real']>('ladder-pyq.v1',{});
 const ladderReady=[l0,l1,l2,l3,l4,l5,lr].every(x=>x.ready);
 const ladder=useMemo<Ladder>(()=>({gen:[lad0,lad1,lad2,lad3,lad4,lad5],real:ladReal}),[lad0,lad1,lad2,lad3,lad4,lad5,ladReal]);
 const [revisionDay,setRevisionDay]=useState(()=>new Date().toDateString());
 useEffect(()=>{const refresh=()=>setRevisionDay(new Date().toDateString());const id=window.setInterval(refresh,60_000);document.addEventListener('visibilitychange',refresh);return()=>{window.clearInterval(id);document.removeEventListener('visibilitychange',refresh)}},[]);
 const due=useMemo(()=>fullBank.filter(q=>dueNow(ladder,q.id)),[ladder,revisionDay]);
 const [reviewReminders,setReviewReminders,reminderState]=useLocalState('review-reminders.v1',false);
 const earliestReview=useMemo(()=>{let min=Infinity;for(const q of fullBank){const row=itemDue(ladder,q.id);if(row)min=Math.min(min,row.date);}return Number.isFinite(min)?min+18262:-1;},[ladder]);
 useEffect(()=>{if(reminderState.ready&&ladderReady)console.info(`ATLAS_REVIEW:${reviewReminders&&features.revision&&features.ladder?'on':'off'}:${earliestReview}:${lang}`);},[reviewReminders,features.revision,features.ladder,reminderState.ready,ladderReady,earliestReview,lang]);

 const changeLadder=useCallback((ids:string[],reset:boolean)=>{if(!features.ladder||!ladderReady||!ids.length)return;const groups=new Map<number,string[]>();for(const id of ids){const k=shardOf(id);groups.set(k,[...(groups.get(k)??[]),id]);}
  for(const [k,rows] of groups){if(k===-1){slReal(real=>rows.reduce((acc,id)=>updateLadder(acc,id,reset),{...emptyLadder,real}).real);continue;}
  [sl0,sl1,sl2,sl3,sl4,sl5][k](gen=>{const start={...emptyLadder,gen:[...emptyLadder.gen]};start.gen[k]=gen;return rows.reduce((acc,id)=>updateLadder(acc,id,reset),start).gen[k];});}
 },[features.ladder,ladderReady,slReal,sl0,sl1,sl2,sl3,sl4,sl5]);
 const saveWrong=useCallback((ids:string[])=>{if(ids.length&&mistakeState.ready){setMistakes(m=>updateMistakes(m,ids));changeLadder(ids,true);}},[mistakeState.ready,setMistakes,changeLadder]);
 const [themeNow,setThemeNow]=useState<string|null>(null);
 const [pastExam,setPastExam]=useState(''),[pastChapter,setPastChapter]=useState('');
 const [pool,setPool]=useState('practice');const [chapter,setChapter]=useState('All');const [level,setLevel]=useState('All');const [exam,setExam]=useState('All');const [paper,setPaper]=useState('All');const size=10;
 const [adaptive,setAdaptive]=useState<{pool:Q[];chapters:string[];level:number;recent:number[];count:number}|null>(null);
 const [timedSession,setTimedSession,timedState]=useLocalState<TimedSession|null>(timedKey,null);
 const [view,setViewRaw]=useState(()=>timedState.ready&&restoreTimed(timedSession,timedIndex)?'test':'modes');
 const routeRef=useRef<{view:string;stage:string}>({view:'modes',stage:'home'});
 const setView=(next:string)=>navigate(()=>setViewRaw(next),routeDirection(routeRef.current.view,routeRef.current.stage,next,routeRef.current.stage));
 useLayoutEffect(()=>{if(view==='modes')refreshHome();},[view,refreshHome]);
 const checkedTimed=useMemo(()=>restoreTimed(timedSession,timedIndex),[timedSession]);
 const restoredOnLoad=useRef(false);
 useEffect(()=>{if(!timedState.ready||restoredOnLoad.current)return;restoredOnLoad.current=true;if(checkedTimed)setView('test');else if(timedSession!==null)setTimedSession(null);},[timedState.ready,checkedTimed,timedSession,setTimedSession]);
 const [flowType,setFlowType]=useState('');
 const [backward,setBackward]=useState(false);
 // Preserve the stored bit: true has always meant reduced motion (Off).
 const [reduced,setReduced,reducedState]=useLocalState('motion-reduced.v1',false);
 const [offline,setOffline]=useState(()=>typeof window!=='undefined'&&navigator.onLine===false);
 const [systemDark,setSystemDark]=useState(()=>typeof window!=='undefined'&&!!window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);
 // The Android shell knows the real system theme even when the WebView's own media query is pinned. Its flag wins when it is present.
 const [platformDark,setPlatformDark]=useState<boolean|null>(()=>{const p=(typeof window!=='undefined'?(window as unknown as {atlasPlatform?:{dark?:boolean}}).atlasPlatform:undefined);return typeof p?.dark==='boolean'?p.dark:null;});
 useEffect(()=>{const sync=()=>setOffline(!navigator.onLine);window.addEventListener('online',sync);window.addEventListener('offline',sync);return()=>{window.removeEventListener('online',sync);window.removeEventListener('offline',sync);};},[]);
 // The phone's dark mode. Read it live, react to a switch without a reload, and re-check on every return to the front, because an Android WebView can miss the change event while the app is in the background.
 useEffect(()=>{if(typeof window==='undefined'||!window.matchMedia)return;const mq=window.matchMedia('(prefers-color-scheme: dark)');const apply=()=>setSystemDark(mq.matches);apply();if(mq.addEventListener)mq.addEventListener('change',apply);else if((mq as MediaQueryList & {addListener?:(f:()=>void)=>void}).addListener)(mq as MediaQueryList & {addListener:(f:()=>void)=>void}).addListener(apply);const recheck=()=>{if(document.visibilityState!=='hidden')apply();};document.addEventListener('visibilitychange',recheck);window.addEventListener('focus',recheck);return()=>{if(mq.removeEventListener)mq.removeEventListener('change',apply);else if((mq as MediaQueryList & {removeListener?:(f:()=>void)=>void}).removeListener)(mq as MediaQueryList & {removeListener:(f:()=>void)=>void}).removeListener(apply);document.removeEventListener('visibilitychange',recheck);window.removeEventListener('focus',recheck);};},[]);
 useEffect(()=>{if(typeof window==='undefined')return;const read=(e?:Event)=>{const d=(e as CustomEvent|undefined)?.detail as {dark?:boolean}|undefined;const flag=[d?.dark,(e as unknown as {dark?:boolean}|undefined)?.dark,(window as unknown as {atlasPlatform?:{dark?:boolean}}).atlasPlatform?.dark].find(x=>typeof x==='boolean');if(typeof flag==='boolean')setPlatformDark(flag);};read();window.addEventListener('atlas-platform',read as EventListener);return()=>window.removeEventListener('atlas-platform',read as EventListener);},[]);
 const [chapterProgress,setChapterProgress,chapterProgressState]=useLocalState<Record<string,Progress>>('chapter-progress-normalized.v1',{});
 const [chapterTime,setChapterTime,chapterTimeState]=useLocalState<Record<string,number>>('chapter-time.v1',{});
 const [aiPrefs,setAiPrefs]=useLocalState<AiPrefs>('ai-settings.v1',{provider:'gemini',model:''});
 useEffect(()=>{const read=()=>{const state=(window as unknown as {atlasAiState?:AiPrefs & {customStyle?:AiPrefs['style']}}).atlasAiState;if(state?.provider)setAiPrefs({provider:state.provider,model:state.model,style:state.customStyle});};read();window.addEventListener('atlas-ai-state',read);return()=>window.removeEventListener('atlas-ai-state',read);},[]);
 const [aiStore,setAiStore]=useAiQuestions();
 const [aiTarget,setAiTarget]=useState<{chapter:string;level:string}|null>(null);
 const [automations,setAutomations,autoState]=useAiAutomations();
 const autoBusy=useRef(false);
 const aiRows=(c:string,l:string)=>aiStore.filter(x=>x.chapter===c&&x.level===l).map(x=>x.question as unknown as Q);
 const aiLevels=(c:string)=>levelChoices.filter(l=>aiStore.some(x=>x.chapter===c&&x.level===l));
 const aiCount=(c:string)=>aiStore.filter(x=>x.chapter===c).length;
 const chapterTotal=(c:string)=>chapterCount(c)+aiCount(c);
 const aiBankValues=(c:string,l:string)=>new Set([...(chapterSets.get(chapterKey(c,l))??[]).map(x=>valueKey(x.options,x.answer)),...aiRows(c,l).map(x=>valueKey(x.options,x.answer))].filter(Boolean));
 // The last five questions of the level, bank first and then the AI ones already added, because a
 // level ramps and the new question is appended at the end. Without the AI ones in the sample the
 // ramp would restart from the bank's last question every time.
 const aiAnchors=(c:string,l:string)=>[...(chapterSets.get(chapterKey(c,l))??[]),...aiRows(c,l)].slice(-5).map(x=>({bn:x.q,en:x.en?.[0]??x.q,options:x.options,answer:x.answer}));
 const aiId=(c:string,l:string)=>(stem:string)=>{let h=0;for(let n=0;n<stem.length;n++)h=(h*31+stem.charCodeAt(n))|0;return `ai-${c.toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,20)}-${l.toLowerCase()}-${Math.abs(h).toString(36)}${Date.now().toString(36).slice(-4)}`;};
 const addAiQuestion=(q:AiQuestion)=>setAiStore(rows=>[...rows.filter(x=>x.question.id!==q.id),{chapter:q.chapter,level:q.level,createdAt:Date.now(),provider:aiPrefs.provider,model:aiPrefs.model,question:q}].slice(-200));
 const [legacyChapterProgress]=useLocalState<Record<string,Progress>>('chapter-progress-order1.v1',{});
 const [a0,sa0,aa0]=useLocalState<Record<string,EncodedAttempt>>('practice-attempts-id0.v1',{}),[a1,sa1,aa1]=useLocalState<Record<string,EncodedAttempt>>('practice-attempts-id1.v1',{}),[a2,sa2,aa2]=useLocalState<Record<string,EncodedAttempt>>('practice-attempts-id2.v1',{}),[a3,sa3,aa3]=useLocalState<Record<string,EncodedAttempt>>('practice-attempts-id3.v1',{});
 const [sk0,ss0,as0]=useLocalState('practice-skipped-id0.v1',''),[sk1,ss1,as1]=useLocalState('practice-skipped-id1.v1',''),[sk2,ss2,as2]=useLocalState('practice-skipped-id2.v1',''),[sk3,ss3,as3]=useLocalState('practice-skipped-id3.v1','');
 const attemptState=mergeStatus([aa0,aa1,aa2,aa3]),skippedState=mergeStatus([as0,as1,as2,as3]);
 const attemptParts=[a0,a1,a2,a3],attemptSetters=[sa0,sa1,sa2,sa3],skipSetters=[ss0,ss1,ss2,ss3];
 const skipped=useMemo(()=>[sk0,sk1,sk2,sk3].flatMap(unpackSkips),[sk0,sk1,sk2,sk3]);
 const saveSkipped=(key:string,add:boolean)=>skipSetters[storageShard(key)](old=>packSkips(updateSkipped(unpackSkips(old),key,add)));
 const skippedSet=useMemo(()=>new Set(Array.isArray(skipped)?skipped:[]),[skipped]);
 const skippedGroups=useMemo(()=>{const result=new Map<string,{chapter:string;level:string;rows:Q[]}>();for(const q of fullBank){if(!skippedSet.has(practiceKey(q.id)))continue;const l=q.level??'',k=JSON.stringify([q.chapter,l]);const group=result.get(k)??{chapter:q.chapter,level:l,rows:[]};group.rows.push(q);result.set(k,group);}return [...result.values()];},[skippedSet]);
 const [replaying,setReplaying]=useState(false);
 const [repairCleanupDone,setRepairCleanupDone,repairCleanupState]=useLocalState<boolean>('repair-cleanup-speed306.v1',false);
 useEffect(()=>{
  if(repairCleanupDone||!repairCleanupState.ready||!attemptState.ready||!distractorState.ready||!pastWrongState.ready||!mistakeState.ready||!bookmarkState.ready)return;
  const keys=new Set(repairCleanupIds.map(id=>practiceKey(id)));
  for(const set of attemptSetters)set(old=>cleanupAttemptStore(old,keys));
  setDistractors(log=>cleanupDistractors(log,new Set(repairCleanupIds)));
  setPastWrong(list=>cleanupWrongPicks(list,keys));
  setMistakes(value=>updateMistakes(value,repairCleanupIds,false));
  setBookmarks(value=>updateMistakes(value,repairCleanupIds,false));
  setRepairCleanupDone(true);
 },[repairCleanupDone,repairCleanupState.ready,attemptState.ready,distractorState.ready,pastWrongState.ready,mistakeState.ready,bookmarkState.ready]);

 const [bankCleanupDone,setBankCleanupDone,bankCleanupState]=useLocalState<boolean>('repair-cleanup-bank310.v1',false);
 useEffect(()=>{
  if(bankCleanupDone||!bankCleanupState.ready||!attemptState.ready||!distractorState.ready||!pastWrongState.ready)return;
  const keys=new Set(bankCleanupIds.map(id=>practiceKey(id)));
  for(const set of attemptSetters)set(old=>cleanupAttemptStore(old,keys));
  setDistractors(log=>cleanupDistractors(log,new Set(bankCleanupIds)));
  setPastWrong(list=>cleanupWrongPicks(list,keys));
  setBankCleanupDone(true);
 },[bankCleanupDone,bankCleanupState.ready,attemptState.ready,distractorState.ready,pastWrongState.ready]);

 const [retiredCleanupDone,setRetiredCleanupDone,retiredCleanupState]=useLocalState<boolean>('repair-cleanup-retired.v3',false);
 useEffect(()=>{
  if(retiredCleanupDone||!retiredCleanupState.ready||!attemptState.ready||!distractorState.ready||!pastWrongState.ready||!mistakeState.ready||!bookmarkState.ready||!ladderReady)return;
  const keys=new Set(retiredCleanupIds.map(id=>practiceKey(id))); // attempts and last-wrong picks are keyed by packed id; the distractor log keeps raw ids
  for(const set of attemptSetters)set(old=>cleanupAttemptStore(old,keys));
  setDistractors(log=>cleanupDistractors(log,new Set(retiredCleanupIds)));
  setPastWrong(list=>cleanupWrongPicks(list,keys));
  setMistakes(value=>updateMistakes(value,retiredCleanupIds,false));
  setBookmarks(value=>updateMistakes(value,retiredCleanupIds,false));
  [sl0,sl1,sl2,sl3,sl4,sl5].forEach((fn,i)=>fn(g=>clearLadderShard(g,retiredCleanupIds,i)));
  slReal(real=>clearLadderReal(real,retiredCleanupIds));
  setRetiredCleanupDone(true);
 },[retiredCleanupDone,retiredCleanupState.ready,attemptState.ready,distractorState.ready,pastWrongState.ready,mistakeState.ready,bookmarkState.ready,ladderReady]);

 // Carry current-bank positions over only under identical question order. Legacy Hard was saved under the replacement version key.
 const activeProgressKey=(key:string)=>enlargedLevels.has(key)?`expanded-level.v1:${key}`:progressKey(key);
 const progressAt=(key:string)=>{const current=activeProgressKey(key);if(Object.prototype.hasOwnProperty.call(chapterProgress??{},current))return chapterProgress[current];
  if(enlargedLevels.has(key)){
   const original=safeProgress(chapterProgress?.[key]??legacyChapterProgress?.[key],5);
   return original.done?{...original,at:5,done:false}:original;
  }
  if(current!==key)return undefined;
  if(key===chapterKey('Percentage','Hard'))return legacyChapterProgress?.[chapterKey('Percentage','Hard-fresh-v2')];
  return legacyChapterProgress?.[key];};
 function freezeLegacy(key:string,rows:Q[]){
  const ledger=(legacyPracticeOrder as Record<string,string>)[key];
  if(!ledger)return snapshotLegacy(rows,{marks:'',at:0,done:false},practiceKey);
  const ids=unpackSkips(ledger),old=safeProgress(progressAt(key),ids.length),answers:Record<string,Slot>={},prints:Record<string,string>={};
  for(let j=0;j<old.marks.length;j++){const slot=Number(old.marks[j]);if(isSlot(slot)){answers[ids[j]]=slot;const row=rows.find(r=>practiceKey(r.id)===ids[j]);if(row)prints[ids[j]]=rowPrint(row as PrintRow);}}
  return {answers,prints,cursor:ids[old.at]??'',done:old.done};
 }
 function loadAttempt(key:string){const current=activeProgressKey(key),entry=attemptParts[storageShard(current)]?.[current];return entry&&typeof entry.answers==='string'?{...entry,answers:unpackAnswers(entry.answers),prints:unpackPrints(entry.prints)}:undefined;}
 function readAttempt(key:string,rows:Q[]){
  const entry=loadAttempt(key)??freezeLegacy(key,rows);
  const restored=restorePractice(rows,entry,practiceKey);
  return {marks:restored.marks.filter(isSlot).join(''),at:restored.at,done:restored.done,right:restored.marks.filter((k,i)=>isSlot(k)&&k===rows[i]?.answer).length};
 }
 function saveAttempt(key:string,rows:Q[],marks:RoundMark[],at:number,done=false){
  if(!attemptState.ready)return;
  const answers:Record<string,Slot>={},prints:Record<string,string>={};
  rows.forEach((r,j)=>{const k=marks[j];if(isSlot(k)){const id=practiceKey(r.id);answers[id]=k;prints[id]=rowPrint(r as PrintRow);}});
  attemptSetters[storageShard(activeProgressKey(key))](old=>({...old,[activeProgressKey(key)]:{answers:packAnswers(answers),prints:packPrints(prints),cursor:rows[at]?practiceKey(rows[at].id):'',done}}));
 }
 const [aiAttempts,setAiAttempts,aiAttemptState]=useLocalState<Record<string,{answers:Record<string,Slot>;prints?:Record<string,string>;cursor:string;done:boolean}>>('ai-attempts-id.v1',{});
 function loadAiAttempt(key:string){const entry=aiAttempts?.[key];return entry&&entry.answers&&typeof entry.answers==='object'?{answers:entry.answers,prints:entry.prints??{},cursor:entry.cursor||'',done:!!entry.done}:undefined;}
 function readAiAttempt(key:string,rows:Q[]){
  const entry=loadAiAttempt(key)??snapshotLegacy(rows,{marks:'',at:0,done:false},(id:string)=>id);
  const restored=restorePractice(rows,entry,(id:string)=>id);
  return {marks:restored.marks.filter(isSlot).join(''),at:restored.at,done:restored.done,right:restored.marks.filter((k,j)=>isSlot(k)&&k===rows[j]?.answer).length};
 }
 function saveAiAttempt(key:string,rows:Q[],marks:RoundMark[],at:number,done=false){
  const answers:Record<string,Slot>={},prints:Record<string,string>={};
  rows.forEach((r,j)=>{const k=marks[j];if(isSlot(k)){answers[r.id]=k;prints[r.id]=rowPrint(r as PrintRow);}});
  setAiAttempts(old=>({...old,[key]:{answers,prints,cursor:rows[at]?.id??'',done}}));
 }
 function persistAttempt(key:string,rows:Q[],marks:RoundMark[],at:number,done=false){if(key.startsWith('ai:'))saveAiAttempt(key,rows,marks,at,done);else saveAttempt(key,rows,marks,at,done);}
 const [activeChapter,setActiveChapter]=useState<{key:string;chapter:string;level:string}|null>(null);
 const [testChapter,setTestChapter]=useState('');
 const [confirmLevelReset,setConfirmLevelReset]=useState(false),[reviewLimit,setReviewLimit]=useState(25);
 const text=(en:string,bn:string)=>lang==='bn'?bn:en;
 const num=NumberText;
 const chapterCount=(c:string)=>(c==='Percentage'&&pctIDs.size?pctRows.length:levelChoices.reduce((n,l)=>n+(chapterSets.get(chapterKey(c,l))?.length??0),0))+extraRows(c).length;
 const chapterDone=(c:string)=>(c==='Percentage'&&pctIDs.size?readAttempt(pctKey,pctRows).marks.length:levelChoices.reduce((n,l)=>{const k=chapterKey(c,l);return n+readAttempt(k,chapterSets.get(chapterKey(c,l))??[]).marks.length;},0))+readAttempt(chapterKey(c,c==='Height & Distance'?'compilation-v2':'compilation-v1'),extraRows(c)).marks.length;
 const extraRows=(c:string)=>(compiledByChapter.get(c)??[]).filter(q=>c!=='Percentage'||!pctIDs.has(q.id));
 const [sourceSet,setSourceSet]=useState('primary');
 const compiledRun=pool==='practice'&&chapter!=='All'&&(!baseByChapter.has(chapter)||sourceSet==='compiled')&&extraRows(chapter).length>0;
 const patternRun=pctIDs.size>0&&!compiledRun&&chapter==='Percentage'&&pool==='practice',pctKey=chapterKey('Percentage','pattern-run-v1');
 const pctRows=pctGroups.flatMap(g=>g.ids.map(id=>bankIndex.get(id)!).filter(Boolean));
 const selectionKey=compiledRun?chapterKey(chapter,chapter==='Height & Distance'?'compilation-v2':'compilation-v1'):patternRun?pctKey:chapterKey(chapter,level);
 const selection=compiledRun?extraRows(chapter):patternRun?pctRows:chapterSets.get(selectionKey)??[];
 const currentGroup=(id:string)=>pctGroups.find(g=>g.ids.includes(id));
 const progressName=(v:string)=>v==='compilation-v1'?text('Compiled questions','সংকলনের প্রশ্ন'):v==='pattern-run-v1'?text('By question pattern','প্রশ্নের ধরন অনুযায়ী'):t(v);
 const selectionProgress=safeProgress(progressAt(selectionKey),selection.length);
 const [stage,setStageRaw]=useState('home');
 const setStage=(next:string)=>navigate(()=>setStageRaw(next),routeDirection(routeRef.current.view,routeRef.current.stage,routeRef.current.view,next));const [round,setRound]=useState<Q[]>([]);const [marks,setMarks]=useState<RoundMark[]>([]);const [i,setI]=useState(0);const [exit,setExit]=useState(false);const [sameConfirm,setSameConfirm]=useState(false);
 useActiveTime((activeState.ready||dailyState.ready)&&view==='practice'&&stage==='quiz',accrue);
 const focus=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{if(stage!=='home')focus.current?.focus({preventScroll:true});},[stage,i]);
 const base=useMemo(()=>pool==='practice'?activeGenerated:papers.filter(q=>exam==='All'||examOf(q)===exam),[pool,exam]);
 const allPapers=useMemo(()=>[...new Set(base.map(q=>q.paper).filter(Boolean))] as string[],[base]);
 const rows=useMemo(()=>base.filter(q=>(chapter==='All'||q.chapter===chapter)&&(pool==='practice'?(level==='All'||q.level===level):(paper==='All'||q.paper===paper))),[base,pool,chapter,level,paper]);
 function start(list:Q[],keepOrder=false){setActiveChapter(null);setConfirmLevelReset(false);setReviewLimit(25);setAdaptive(null);setReplaying(false);if(!list.length||!mistakeState.ready||!scoreState.ready)return;setView('practice');const chosen=keepOrder?list:shuffled(list).slice(0,size);setRound(chosen);errorAttempts.current.clear();pastWrongAtAnswer.current.clear();chapterElapsed.current=0;fullAttempt.current=true;setChapterBestBeat(false);roundPaceKey.current++;setI(0);setMarks(chosen.map(()=>null));lastPick.current='';setStage('quiz');setExit(false);setSameConfirm(false);}
 const startNextQuestion=()=>{
  if(!canPractice)return;
  const order=plan.items.map(item=>item.chapter).filter((c,i,arr)=>arr.indexOf(c)===i);
  for(const c of order){if(!live.includes(c))continue;
   const next=highest(c).find(x=>x.n&&x.p.marks.length&&!x.p.done)??highest(c).find(x=>x.n&&!x.p.done);
   if(next){startLevel(c,next.l);return;}}
  if(weakPool.length>=10){roundFrom.current='home';start(balancedRound(weakPool,10),true);return;}
  openPractice();
 };
 function startLevel(c:string,l:string){
  const key=chapterKey(c,l), selected=chapterSets.get(key)??[];
  if(!selected.length||!chapterProgressState.ready||!attemptState.ready||!mistakeState.ready||!scoreState.ready)return;
  const saved=loadAttempt(key),stable=saved??freezeLegacy(key,selected),state=restorePractice(selected,stable,practiceKey);
  setChapter(c);setLevel(l);setBackward(false);start(selected,true);setActiveChapter({key,chapter:c,level:l});fullAttempt.current=state.marks.every(k=>!isSlot(k));setI(state.at);setMarks(state.marks);setStage(state.done?'result':'quiz');
  if(!saved&&Object.keys(stable.answers).length)saveAttempt(key,selected,state.marks,state.at,state.done);
 }
 function startAiLevel(c:string,l:string){
  const rows=aiRows(c,l),key='ai:'+chapterKey(c,l);
  if(!rows.length||!chapterProgressState.ready||!mistakeState.ready||!scoreState.ready)return;
  const saved=loadAiAttempt(key),stable=saved??snapshotLegacy(rows,{marks:'',at:0,done:false},(id:string)=>id),state=restorePractice(rows,stable,(id:string)=>id);
  setChapter(c);setLevel(l);setBackward(false);start(rows,true);
  setActiveChapter({key,chapter:c,level:l});fullAttempt.current=state.marks.every(k=>!isSlot(k));setI(state.at);setMarks(state.marks);setStage(state.done?'result':'quiz');
  if(!saved&&Object.keys(stable.answers).length)saveAiAttempt(key,rows,state.marks,state.at,state.done);
 }
 function restartChapter(){if(!activeChapter)return;setConfirmLevelReset(false);setReviewLimit(25);const clean=round.map(()=>null);persistAttempt(activeChapter.key,round,clean,0);errorAttempts.current.clear();pastWrongAtAnswer.current.clear();chapterElapsed.current=0;fullAttempt.current=true;setChapterBestBeat(false);roundPaceKey.current++;setI(0);setMarks(clean);lastPick.current='';setStage('quiz');}
 function startAdaptive(){
  if(!features.adaptive||!canPractice||!adaptiveCount)return;
  const first=nextAdaptiveQuestion(adaptivePool,[],2,adaptiveChapters);
  if(!first)return;
  start([first],true);setAdaptive({pool:adaptivePool,chapters:adaptiveChapters,level:2,recent:[],count:adaptiveCount});
 }
 function similarQuestions(item:Q){
  const from=isAiQ(item)?aiStore.map(x=>x.question as unknown as Q):papers.some(x=>x.id===item.id)?papers:activeGenerated;
  const chapterPool=from.filter(x=>x.id!==item.id&&x.chapter===item.chapter);
  const samePattern=item.pattern?chapterPool.filter(x=>x.pattern===item.pattern):[];
  if(samePattern.length>=4)return samePattern.slice(0,5);
  const used=new Set(samePattern.map(x=>x.id));
  const remaining=chapterPool.filter(x=>!used.has(x.id));
  return [...samePattern,...remaining.filter(x=>x.level===item.level),...remaining.filter(x=>x.level!==item.level)].slice(0,5);
 }
 const total=adaptive?.count??round.length;
 const similarPool=features.similar&&stage==='quiz'&&isSlot(marks[i])&&round[i]?similarQuestions(round[i]):[];
 function switchPool(s:string){setPool(s);setChapter('All');setLevel('All');setExam('All');setPaper('All');}
 const lastPick=useRef('');
 const best=usePersonalBest();
 const chapterElapsed=useRef(0),fullAttempt=useRef(true);
 const [chapterBestBeat,setChapterBestBeat]=useState(false);
 const chapterBestKey=activeChapter?`chapter:${activeChapter.key}:${round.length}`:'';
 const pastWrongAtAnswer=useRef(new Map<number,{prior:boolean;option:number|undefined}>());
 const errorAttempts=useRef(new Map<number,{id:string;when:number}>());
 const errorAttemptCounter=useRef(0);
 const roundPaceKey=useRef(0);
 const [slowQuestions,setSlowQuestions,slowState]=useLocalState<SlowQuestion[]>('slow-questions.v1',[]);
 const pace=useQuestionPace(`${roundPaceKey.current}:${i}:${round[i]?.id??''}`,view==='practice'&&stage==='quiz'&&!isSlot(marks[i])&&!exit);
 const slowBank=useMemo(()=>new Map([...activeGenerated,...papers,...aiStore.map(x=>x.question as unknown as Q)].map(q=>[q.id,q])),[aiStore]);
 const visibleSlow=useMemo(()=>Array.isArray(slowQuestions)?slowQuestions.filter(row=>row&&slowBank.has(row.id)&&Number.isFinite(row.ms)&&isSlow(row.ms)):[],[slowQuestions,slowBank]);
 const picked=isSlot(marks[i])?marks[i]:undefined, q=round[i]?languageQuestion(round[i],lang):undefined;
 const [qTools,setQTools]=useState({hint:false,note:false,scratch:false,noteHas:false});
 const [formulaSheet,setFormulaSheet]=useState(false);
 useEffect(()=>{setQTools({hint:false,note:false,scratch:false,noteHas:false});setFormulaSheet(false);},[q?.id]);
 const scrollKeyRef=useRef('');
 useEffect(()=>{const key=`${view}|${stage}`;const prev=scrollKeyRef.current;if(prev&&prev!==key)windowScrollMemory.set(prev,window.scrollY);const target=windowScrollMemory.get(key)??0;window.scrollTo(0,target);scrollKeyRef.current=key;const save=()=>windowScrollMemory.set(key,window.scrollY);window.addEventListener('scroll',save,{passive:true});const shell=document.querySelector('.em-ui') as HTMLElement|null;let shellSave:null|(()=>void)=null;if(shell){shell.scrollTop=shellScrollMemory.get(key)??0;shellSave=()=>shellScrollMemory.set(key,shell.scrollTop);shell.addEventListener('scroll',shellSave,{passive:true});}return ()=>{window.removeEventListener('scroll',save);if(shell&&shellSave)shell.removeEventListener('scroll',shellSave);};},[view,stage]);
 const alt=q?(alternateMethods as Record<string,{q:string;enStem:string;answer:number;options:string[];en:string;bn:string}>)[q.id]:undefined;
 const secondMethod=alt&&round[i]?.q===alt.q&&round[i]?.en?.[0]===alt.enStem&&round[i]?.answer===alt.answer&&round[i].options.length===alt.options.length&&round[i].options.every((value,j)=>value===alt.options[j])?alt:undefined;
 const formulaCardForQ=q?(formulas as Record<string,{formula:string;formulaBn:string;bn:string;en:string}[]>)[q.chapter]:undefined;
 const reasonRecord=q?(optionReasons as Record<string,{options:string[];answer:number;reasons:[string,string][]}>)[q.id]:undefined;
 const routeList=(round[i] as unknown as {routes?:string[]}|undefined)?.routes;
 const routeRow=q&&Array.isArray(routeList)&&routeList.length===q.options.length?routeList:undefined;
 const reasonRow=reasonRecord&&round[i]?.answer===reasonRecord.answer&&round[i].options.every((value,j)=>value===reasonRecord.options[j])?reasonRecord:undefined;
 const knownPrior=q?{prior:wrongOptions.has(q.id)||isSaved(mistakes,q.id),option:wrongOptions.get(q.id)}:undefined;
 const previousMistake=picked===undefined?knownPrior:pastWrongAtAnswer.current.get(i);
 const [flags,setFlags,flagState]=useLocalState<string[]>('broken-question-flags.v1',[]);
 const [mockFlags,setMockFlags,mockFlagState]=useLocalState<string[]>('mock-review-saved.v1',[]);
 const saveMockFlags=useCallback((ids:string[])=>{if(!ids.length)return;setMockFlags(old=>Array.from(new Set([...(Array.isArray(old)?old:[]),...ids])).slice(-1500));},[setMockFlags]);
 const mockFlagItems=useMemo(()=>Array.from(new Set(Array.isArray(mockFlags)?mockFlags:[])).reverse().flatMap(id=>{const item=slowBank.get(id);return item?[item]:[]}),[mockFlags,slowBank]);
 const flaggedIds=useMemo(()=>new Set(Array.isArray(flags)?flags.filter(id=>typeof id==='string'):[]),[flags]);
 const flaggedItems=useMemo(()=>Array.from(flaggedIds).reverse().flatMap(id=>{const item=slowBank.get(id);return item?[item]:[]}),[flaggedIds,slowBank]);
 const toggleQuestionFlag=(id:string)=>setFlags(old=>{const list=Array.isArray(old)?old.filter(x=>typeof x==='string'):[];return list.includes(id)?list.filter(x=>x!==id):[...list,id]});

 let retainedErrorTag;
 if(q&&picked!==undefined&&picked!==q.answer){try{retainedErrorTag=readTags().find(x=>x.questionId===q.id);}catch{/* unavailable: do not claim a saved tag */}}
 const errorAttempt=errorAttempts.current.get(i)??(retainedErrorTag?{id:retainedErrorTag.attempt,when:retainedErrorTag.when}:undefined);const attempted=marks.filter(isSlot).length;const score=marks.reduce<number>((n,k,j)=>n+Number(isSlot(k)&&round[j]?.answer===k),0);
 const same=q?patterns.get(patternKey(q.id)??'')?.filter(r=>r.id!==q.id)??[]:[];
 const wrong=round.filter((item,j)=>isSlot(marks[j])&&marks[j]!==item.answer);
 function opt(which:number){
  if(!q||!isSlot(which)||isSlot(marks[i])||!mistakeState.ready||lastPick.current===`${i}:${q.id}`)return;
  lastPick.current=`${i}:${q.id}`;const next=selectSlot(marks,i,which);
  if(knownPrior)pastWrongAtAnswer.current.set(i,knownPrior);
  if(feedbackAudio&&!(focusSession.session&&!focusSession.session.ended&&Date.now()<focusSession.session.until))feedbackSound(which===q.answer);
  if(haptic&&hapticState.ready&&typeof navigator.vibrate==='function'){try{navigator.vibrate(which===q.answer?35:[40,45,40]);}catch{}}
  const elapsed=pace.finish();chapterElapsed.current+=elapsed;
  if(chapterTimeState.ready&&elapsed>0)setChapterTime(old=>{const next={...(old??{})};next[q.chapter]=Math.round((next[q.chapter]??0)+elapsed);return next;});
  if(isSlow(elapsed))setSlowQuestions(old=>[...(Array.isArray(old)?old:[]).filter(x=>x&&x.id!==q.id),{id:q.id,ms:Math.ceil(elapsed)}]);
  if(which!==q.answer){const when=Date.now();errorAttempts.current.set(i,{id:`${when}-${++errorAttemptCounter.current}-${Math.random().toString(36).slice(2)}`,when});}else errorAttempts.current.delete(i);
  track([{id:q.id,chapter:q.chapter,correct:which===q.answer,picked:which}]);setMarks(next);
  if(activeChapter)persistAttempt(activeChapter.key,round,next,i);
  if(skippedState.ready&&skippedSet.has(practiceKey(q.id)))saveSkipped(practiceKey(q.id),false);
  if(replaying&&!activeChapter&&q.level){const rk=chapterKey(q.chapter,q.level),set=chapterSets.get(rk)??[],k=set.findIndex(r=>r.id===q.id);if(k>=0){const stable=loadAttempt(rk)??freezeLegacy(rk,set),saved=restorePractice(set,stable,practiceKey),updated=selectSlot(saved.marks,k,which);saveAttempt(rk,set,updated,saved.at,updated.every(isSlot));}}
  if(!isAiQ(q)){if(which!==q.answer)saveWrong([q.id]);else changeLadder([q.id],false);}
 }
 const tile=(s:string,title:string,n:number)=> <button className="pyq-pool" type="button" key={s} aria-pressed={pool===s} onClick={()=>switchPool(s)}><span>{t(title)}</span><small>{n.toLocaleString('en-IN')} {t('Questions')}</small></button>;
 const choose=(title:string,value:string,set:(s:string)=>void,choices:string[]) => <label className="pyq-filter" data-paper-filter={title==='Paper and year'||undefined} data-exam-filter={title==='Exam'||undefined}><span>{t(title)}</span><select value={value} onChange={e=>set(e.target.value)}>{['All',...choices].map(s=>{const label=title==='Paper and year'?s.replace(/^(.*?) (20\d{2}) · (.*)$/,'$2 · $3 · $1'):s;return <option key={s} value={s}>{t(bankLabel(label,lang))}</option>})}</select></label>;
 function goPrevious(){if(i<=0)return;setI(i-1);lastPick.current='';if(activeChapter)persistAttempt(activeChapter.key,round,marks,i-1);}
 function advance(skip=false){
  if(!q||(!skip&&!isSlot(marks[i])))return;
  if(skip){if(!skippedState.ready||isSlot(marks[i]))return;saveSkipped(practiceKey(q.id),true);}
  if(i+1<total){
   if(adaptive&&!round[i+1]){const state=skip?{level:adaptive.level,recent:adaptive.recent}:nextLevel(adaptive.level,adaptive.recent,marks[i]===round[i].answer);const next=nextAdaptiveQuestion(adaptive.pool,round.map(r=>r.id),state.level,adaptive.chapters);if(!next)return;setAdaptive({...adaptive,...state});setRound(old=>[...old,next]);setMarks(old=>[...old,null]);}
   if(activeChapter)persistAttempt(activeChapter.key,round,marks,i+1);
   lastPick.current='';setI(i+1);return;
  }
  if(stage!=='quiz')return;
  if(activeChapter)persistAttempt(activeChapter.key,round,marks,i,attempted===round.length);
  if(fullAttempt.current&&attempted===round.length&&score===attempted)setChapterBestBeat(best.record(chapterBestKey,Math.ceil(chapterElapsed.current)));
  if(attempted)record({when:Date.now(),kind:'practice',right:score,total:attempted});
  setStage('result');
 }
 const rawTheme=themeNow??String(theme);
 routeRef.current.view=view;routeRef.current.stage=stage;
 const selectedTheme=rawTheme==='light'||rawTheme==='dark'?rawTheme:'system';
 const [settingSheet,setSettingSheet]=useState<null|'theme'|'language'|'font'>(null);
 const effectiveDark=platformDark===null?systemDark:platformDark;
 
 const mode=selectedTheme==='dark'||(selectedTheme==='system'&&effectiveDark)?'dark':'light';
 useEffect(()=>{const root=document.documentElement;if(pureBlack===true)root.dataset.black='1';else delete root.dataset.black;},[pureBlack,pureBlackState.ready]);
 useEffect(()=>{if(!wallpaperState.ready)return;const run=()=>applyPalette(wallpaperColour===true,mode==='dark');run();window.addEventListener('atlas-palette',run);return ()=>window.removeEventListener('atlas-palette',run);},[wallpaperColour,mode,wallpaperState.ready]);
 useEffect(()=>{const root=document.documentElement;root.dataset.ankapathTheme=mode;return()=>{delete root.dataset.ankapathTheme;};},[mode]);
 useEffect(()=>{if(platformDark!==null&&optionState.ready&&languageReady)console.info('ATLAS_WIDGET_PREF:'+lang+':'+mode+':'+(features.widget===false?'off':'on'));},[platformDark,optionState.ready,languageReady,lang,mode,features.widget]);
 useEffect(()=>{if(platformDark===null)return;const w=window as Window&{atlasDailyPending?:string};function receive(){const id=w.atlasDailyPending;delete w.atlasDailyPending;if(typeof id==='string'&&timedIndex.has(id))setPendingDaily(id);}
  window.addEventListener('atlas-daily',receive);receive();return()=>window.removeEventListener('atlas-daily',receive);
 },[platformDark!==null]);
 function openDaily(){const question=pendingDaily?timedIndex.get(pendingDaily):undefined;setPendingDaily(null);if(question&&features.widget!==false&&view!=='test'&&!(view==='practice'&&stage==='quiz')){showSettings(false);start([question],true);}}
 useEffect(()=>{if(pendingDaily&&view==='modes'&&!settings&&timedState.ready&&optionState.ready&&mistakeState.ready&&scoreState.ready)openDaily();},[pendingDaily,view,settings,timedState.ready,optionState.ready,mistakeState.ready,scoreState.ready]);
 const saveStates=[attemptState,skippedState,languageState,saved,fontState,optionState,activeState,dailyState,chapterState,distractorState,bookmarkState,mistakeState,scoreState,l0,l1,l2,l3,l4,l5,lr];
 const storesReady=saveStates.every(x=>x.ready);
 const canBackup=storesReady&&!(view==='practice'&&stage==='quiz')&&view!=='test';
 let exportTags;try{exportTags=readTags();}catch{/* prior tag data remains unchanged */}
 const readDevice=(k:string,fallback:unknown)=>{try{const raw=localStorage.getItem('exammath.'+k);return raw===null?fallback:JSON.parse(raw);}catch{return fallback;}};
 const portable=useMemo(()=>{
  const levels:Record<string,SavedLevel>={};
  for(const [key,rows] of chapterSets){const state=loadAttempt(key)??freezeLegacy(key,rows);const answers:Record<string,Slot>={};for(const q of rows){const k=practiceKey(q.id),slot=state.answers[k];if(isSlot(slot))answers[q.id]=slot;}
   const cursor=rows.find(q=>practiceKey(q.id)===state.cursor)?.id??'';
   if(Object.keys(answers).length||loadAttempt(key)&&cursor)levels[key]={answers,cursor,done:state.done};}
  return {levels,skipped:fullBank.filter(q=>skippedSet.has(practiceKey(q.id))).map(q=>q.id)};
 },[a0,a1,a2,a3,chapterProgress,legacyChapterProgress,skippedSet]);
 const hasLocalSnapshot=!!(Object.keys(chapterProgress??{}).length||Object.keys(legacyChapterProgress??{}).length||Object.keys(aiAttempts??{}).length||daily.some(d=>d[1]>0||d[3]>0)||scores.length||chaptersLog.length||bookmarks.past?.length||mistakes.past?.length||/[1-9a-f]/.test((bookmarks.generated??'')+(mistakes.generated??''))||Object.keys(portable.levels).length||portable.skipped.length||aiStore.length||flags.length||mockFlags.length||activeMs||exportTags?.length);
 function buildPortable():PortableStudy {
  const result={...portable,streakFreezes:readDevice('streak-freezes.v1',[]),goals:readDevice('study-goals.v1',{exams:[],dailyTarget:null}),preferences:{sounds:feedbackAudio,vibration:haptic,reminders:reviewReminders,reducedMotion:reduced}};
  return result as PortableStudy;
 }
 function readSnapshotDevice(){try{return readPortableStorage(localStorage);}catch{return undefined;}}
 const snapshotDevice=platformDark!==null?readSnapshotDevice():undefined;
 const backupData:BackupData={portable:snapshotDevice?buildPortable():undefined,deviceState:snapshotDevice,errorTags:exportTags,language:lang,appearance:selectedTheme,font:font==='large'||font==='largest'?font:'regular',settings:features,totalMs:activeMs,daily,chapters:chaptersLog,bookmarks,mistakes,history:scores,ladder,distractors};
 const backupStatus=saveStates.find(x=>x.status==='error'||x.status==='unavailable')?.message??saveStates.find(x=>x.status!=='saved')?.message??optionState.message;
 const [restored,setRestored]=useState(false);
 const [tagRestoreError,setTagRestoreError]=useState(false);
 const bn=lang==='bn';
 function restoreBackup(d:BackupData){
  if(!canBackup)return false;
  if(d.portable){
   const validated=decodePortable(d.portable,id=>bankIndex.has(id),key=>{const rows=chapterSets.get(key);return rows?new Set(rows.map(q=>q.id)):undefined;});if(!validated)return false;
   const values:Record<string,unknown>={...portableWrites(validated,practiceKey,activeProgressKey),'study-language.v1':d.language,'appearance.v1':d.appearance,'study-font.v1':d.font,'feature-switches.v1':d.settings,'active-study-time.v1':d.totalMs,'daily-activity.v1':d.daily,'chapter-activity.v1':d.chapters,'distractor-choices.v1':d.distractors??[],'bookmarks.v1':d.bookmarks,'saved-mistakes.v1':d.mistakes,'score-history.v1':d.history,'ladder-pyq.v1':d.ladder.real};d.ladder.gen.forEach((v,i)=>{values[`ladder${i}.v1`]=v;});
   try{if(!d.deviceState)return false;const incoming={...d.deviceState,...Object.fromEntries(Object.entries(values).map(([k,v])=>['exammath.'+k,JSON.stringify(v)]))};
    try{const key='exammath.chapter-time.v1';const read=(raw:string|null)=>{if(!raw)return null;try{return JSON.parse(raw);}catch{return null;}};
     incoming[key]=JSON.stringify(mergeChapterTime(read(localStorage.getItem(key)),read(incoming[key]??null)));}catch{/* time merge never blocks a restore */}
    if(!restorePortableStorage(localStorage,incoming))return false;}catch{return false;}
   return true;
  }

  setLang(d.language);setThemeNow(d.appearance);setTheme(d.appearance);setFont(d.font);setOption({...d.settings,backup:true});setActiveMs(d.totalMs);
  setDaily(d.daily);setChaptersLog(d.chapters);setDistractors(d.distractors??[]);setBookmarks(d.bookmarks);setMistakes(d.mistakes);setScores(d.history);
  [sl0,sl1,sl2,sl3,sl4,sl5].forEach((fn,i)=>fn(d.ladder.gen[i]));slReal(d.ladder.real);if(d.errorTags?.length){try{const local=readTags();const merged=new Map(local.map(x=>[x.questionId,x]));for(const x of d.errorTags)if(!merged.has(x.questionId))merged.set(x.questionId,x);writeTags([...merged.values()]);}catch{setTagRestoreError(true);}}setRestored(true);return true;
 }
 const live=allCh.filter(c=>chapterCount(c)>0);
 const practiceCount=live.reduce((n,c)=>n+chapterCount(c),0);
 const practiceTotal=practiceCount+aiStore.length;
 const mixedPool:Q[]=[...activeGenerated,...aiStore.map(x=>x.question as unknown as Q)];
 const highest=(c:string)=>levelChoices.map(l=>({l,n:(chapterSets.get(chapterKey(c,l))??[]).length,p:readAttempt(chapterKey(c,l),chapterSets.get(chapterKey(c,l))??[])}));
 const aiRow=(c:string,l:string,j:number)=>{const rows=aiRows(c,l);const p=readAiAttempt('ai:'+chapterKey(c,l),rows);
  return <button type="button" key={'ai-'+l} className="prow ai-prow anim" style={stagger(j+1)} onClick={()=>startAiLevel(c,l)}><span className="key"/><span className="ic ai-ic" aria-hidden="true">AI</span><span><h3>{t(l)} · {text('AI questions','AI প্রশ্ন')}</h3><p>{`${num(p.marks.length)}/${num(rows.length)} ${text('answered','উত্তর দিয়েছ')}`}</p></span><span className="chev" aria-hidden="true">›</span></button>;};
 const finishedLevels=(c:string)=>highest(c).filter(({n,p})=>n>0&&p.done&&p.marks.length===n).length;
 const recent=[...new Set([...chaptersLog].reverse().flatMap(([,table])=>Object.keys(table)).concat(live.filter(c=>chapterDone(c)>0)))].filter(c=>live.includes(c));
 const resume=recent.flatMap(c=>highest(c).map(x=>({...x,c}))).find(x=>x.p.marks.length&&!x.p.done);
 const answeredUnique=live.reduce((n,c)=>n+chapterDone(c),0);
 const trackedAnswered=daily.reduce((n,r)=>n+r[1],0);
 const trackedRight=daily.reduce((n,r)=>n+r[2],0);
 const savedRight=live.reduce((n,c)=>n+highest(c).reduce((acc,{p})=>acc+p.right,0),0);
 const hasHistory=trackedAnswered>0||answeredUnique>0;
 const answered=trackedAnswered||answeredUnique, right=trackedAnswered?trackedRight:savedRight;
 const focused=highest(chapter).find(x=>x.n&&x.p.marks.length&&!x.p.done)??highest(chapter).find(x=>x.n&&!x.p.done);
 const canPractice=attemptState.ready&&chapterProgressState.ready&&mistakeState.ready&&scoreState.ready;
 const adaptiveFocus=plan.focus.map(x=>x.chapter).filter(c=>live.includes(c));
 const adaptiveChapters=adaptiveFocus.length?adaptiveFocus:live.slice(0,4);
 const adaptivePool=features.adaptive?activeGenerated.filter(r=>adaptiveChapters.includes(r.chapter)):[];
 const adaptiveCount=Math.min(size,adaptivePool.length);
 const planRows=pickPlan(activeGenerated,plan,today);
 const firstRunPlan=!hasHistory?live.slice(0,4).flatMap(c=>highest(c).filter(l=>l.n).slice(0,1).flatMap(l=>(chapterSets.get(chapterKey(c,l.l))??[]).slice(0,2))):planRows;
 const planNames=[...new Set(firstRunPlan.map(q=>t(q.chapter)))];
 const qr=(n:number)=>bn?`${num(n)}টি প্রশ্ন`:`${num(n)} ${n===1?'question':'questions'}`;
 const d=new Date(Date.now()),fmt=new Intl.DateTimeFormat(bn?'bn-IN':'en-IN',{weekday:'long',day:'numeric',month:'long',timeZone:'Asia/Kolkata'});const date=bn?fmt.formatToParts(d).map(x=>x.type==='weekday'?x.value+',':x.value).join(''):fmt.format(d);
 const move=(tab:string)=>{setExit(false);setStage('home');setView(tab);showSettings(tab==='settings');setBackward(false)};
 const openPractice=(c?:string)=>{setBackward(false);showSettings(false);setView('practice');setPool('practice');setStage(c?'chapter':'home');if(c)setChapter(c);};
 const backPractice=()=>{setBackward(true);setStage('home');setView('practice');};
 const drill=(kind:string)=>{setFlowType(kind);setTestChapter('');setView('test')};
 const nav=(current:string)=><Nav tab={current} move={move} bn={bn}/>;
 const notice=offline?<p className="em-note" role="status">{text('Offline · saved material still works','ইন্টারনেট নেই · যা সেভ আছে তা চলবে')}</p>:null;
 const loading=<div className="em-loading" role="status"><Caption>{text('Loading…','লোড হচ্ছে…')}</Caption></div>;
 const roundFrom=useRef<'home'|'mixed'>('home');
 const returning=()=>{setBackward(true);setExit(false);setStage(activeChapter?'chapter':replaying?'skipped':roundFrom.current);};
 const testBack=useRef<(()=>boolean)|null>(null);
 const registerTestBack=useCallback((fn:(()=>boolean)|null)=>{testBack.current=fn;},[]);
 // One press of the phone's back button goes back one screen inside the app. False only at the root screen.
 const backOne=():boolean=>{
  if(view==='test'&&testBack.current)return testBack.current();
  if(exit){setExit(false);return true;}
  if(sameConfirm){setSameConfirm(false);return true;}
  if(confirmLevelReset){setConfirmLevelReset(false);return true;}
  if(view==='automations'){move('settings');return true;}
  if(view==='practice'&&aiTarget){setAiTarget(null);setStage('chapter');return true;}
  if(settings){showSettings(false);setView('modes');return true;}
  if(view==='previous'){if(pastChapter){setPastChapter('');return true;}if(pastExam){setPastExam('');return true;}move('modes');return true;}
  if(view==='history'){backPractice();return true;}
  if(view==='dashboard'){if(dashFrom.current==='practice')backPractice();else move('modes');return true;}
  if(view==='practice'){
   if(stage==='formulas'){closeFormulas();return true;}
   if(stage==='quiz'){setExit(false);returning();return true;}
   if(stage==='skipped'){move('modes');return true;}
   if(stage==='result'){returning();return true;}
   if(stage==='chapter'||stage==='search'||stage==='revision'||stage==='saved'||stage==='mixed'||stage==='notebook'||stage==='slow'||stage==='flags'){backPractice();return true;}
   if(stage!=='home'){setStage('home');return true;}
   move('modes');return true;
  }
  if(view!=='modes'){move('modes');return true;}
  return false;
 };
 const chapterStanding=useMemo(()=>{const m=new Map<string,[number,number]>();
  for(const row of (Array.isArray(chaptersLog)?chaptersLog:[])){const stats=row&&row[1];if(!stats)continue;
   for(const [name,pair] of Object.entries(stats)){if(!Array.isArray(pair))continue;const old=m.get(name)??[0,0];m.set(name,[old[0]+Number(pair[0]||0),old[1]+Number(pair[1]||0)]);}}
  return m;},[chaptersLog]);
 const weakChapters=useMemo(()=>[...chapterStanding.entries()]
  .filter(([,v])=>v[0]>=5&&v[1]/v[0]<0.85)
  .map(([chapter,v])=>({chapter,n:v[0],r:v[1]}))
  .sort((a,b)=>a.r/a.n-b.r/b.n||b.n-a.n)
  .slice(0,3),[chapterStanding]);
 const weakPool=useMemo(()=>weakChapters.length?activeGenerated.filter(q=>weakChapters.some(w=>w.chapter===q.chapter)):[],[weakChapters,activeGenerated]);
 const dashFrom=useRef<'practice'|'modes'>('modes');
 const backRef=useRef(backOne);backRef.current=backOne;
 useEffect(()=>{const fn=()=>backRef.current();(window as unknown as {atlasBack?:(()=>boolean)}).atlasBack=fn;return()=>{delete (window as unknown as {atlasBack?:(()=>boolean)}).atlasBack;};},[]);
 const chapterConvention=conventionFor(chapter);
 const formulaCard=(formulas as Record<string,{formula:string;formulaBn:string;bn:string;en:string}[]>)[chapter];
 const closeFormulas=()=>{setBackward(true);setStage('chapter')};
 const questionConvention=q?conventionFor(q.chapter):null;
 const section=(view==='practice'?stage:view);
 return <div className="em-ui" data-screen={section} data-theme={mode} data-motion={reduced?'off':'on'} lang={lang} data-font={features.font?font:'regular'}>
 {view==='settings'&&<Screen name="settings" title={t('Settings')} bar={nav('settings')}><div className="em-main pyq-shell" lang={lang} data-theme={mode}><div className="em-set-rows">
  <button type="button" className="em-set-row" aria-haspopup="dialog" onClick={()=>setSettingSheet('theme')}><span className="em-mode-ic" aria-hidden="true"><Icon name="lightbulb" size={20}/></span><span className="em-mode-text"><b>{text('Theme','থিম')}</b><small>{selectedTheme==='system'?text('System','সিস্টেম'):selectedTheme==='light'?text('Light','হালকা'):text('Dark','গাঢ়')}</small></span><Icon name="chevron_right" size={20}/></button>
  <button type="button" className="em-set-row" aria-haspopup="dialog" disabled={!languageReady} onClick={()=>setSettingSheet('language')}><span className="em-mode-ic" aria-hidden="true"><Icon name="description" size={20}/></span><span className="em-mode-text"><b>{t('Language')}</b><small>{lang==='bn'?'বাংলা':'English'}</small></span><Icon name="chevron_right" size={20}/></button>
  {features.font&&<button type="button" className="em-set-row" aria-haspopup="dialog" disabled={!fontState.ready} onClick={()=>setSettingSheet('font')}><span className="em-mode-ic" aria-hidden="true"><Icon name="numbers" size={20}/></span><span className="em-mode-text"><b>{t('Question text size')}</b><small>{t(['Regular','Large','Largest'][font==='large'?1:font==='largest'?2:0])}</small></span><Icon name="chevron_right" size={20}/></button>}
 </div>
 {settingSheet&&createPortal(<div className="em-sheet-backdrop" role="presentation" onClick={()=>setSettingSheet(null)}><div className="em-sheet" role="dialog" aria-modal="true" aria-label={settingSheet==='theme'?text('Theme','থিম'):settingSheet==='language'?t('Language'):t('Question text size')} onClick={e=>e.stopPropagation()}><div className="em-sheet-head"><h2>{settingSheet==='theme'?text('Theme','থিম'):settingSheet==='language'?t('Language'):t('Question text size')}</h2><button type="button" className="em-sheet-x" aria-label={text('Close','বন্ধ করো')} onClick={()=>setSettingSheet(null)}>×</button></div><div className="em-sheet-body">
  {settingSheet==='theme'&&<div className="pyq-actions" role="group" aria-label={text('Theme','থিম')}>{[['system','System','সিস্টেম'],['light','Light','হালকা'],['dark','Dark','গাঢ়']].map(([k,e,b])=><button className="pyq-study-chip" key={k} aria-pressed={selectedTheme===k} onClick={()=>{setThemeNow(k);if(saved.ready)setTheme(k)}}>{text(e,b)}</button>)}</div>}
  {settingSheet==='language'&&<div className="pyq-actions"><button className="pyq-study-chip" lang="bn" aria-pressed={lang==='bn'} onClick={()=>setLang('bn')}>বাংলা</button><button className="pyq-study-chip" lang="en" aria-pressed={lang==='en'} onClick={()=>setLang('en')}>English</button></div>}
  {settingSheet==='font'&&<div className="pyq-actions" role="group" aria-label={t('Question text size')}>{(['regular','large','largest'] as const).map((v,i)=><button type="button" className="pyq-study-chip" key={v} aria-pressed={font===v} onClick={()=>setFont(v)}>{t(['Regular','Large','Largest'][i])}</button>)}</div>}
 </div><button type="button" className="em-sheet-done" onClick={()=>setSettingSheet(null)}>{text('Done','হয়ে গেছে')}</button></div></div>,document.body)}
 <section className="pyq-settings" aria-label={t('Settings')}><Group label={t('Features')} heading><div className="em-feature-list"><FeatureRow icon="grid_on" title={text('Pure black background','একদম কালো ব্যাকগ্রাউন্ড')} note={text('Turns the dark background to true black, the way OLED screens save power. Cards, sheets and the bottom bar stay a shade above it so the layering still reads. Accents do not change.','গাঢ় থিমে ব্যাকগ্রাউন্ড একদম কালো হবে, OLED স্ক্রিনে যা বিদ্যুৎ বাঁচায়। কার্ড, শিট আর নিচের বার তার থেকে একটু উঁচু টোনে থাকবে, তাই স্তর আলাদা বোঝা যাবে। অ্যাকসেন্টের রঙ বদলাবে না।')}><FeatureSwitch checked={pureBlack===true} disabled={!pureBlackState.ready} onChange={setPureBlack} label={text('Pure black background','একদম কালো ব্যাকগ্রাউন্ড')}/></FeatureRow><FeatureRow icon="balance" title={text('Wallpaper colours','ওয়ালপেপারের রঙ')} note={readSystemPalette()?text('Follows the colours Android takes from your wallpaper. Turning it off returns to the app’s own colours, with green for Practice and brown for Mock test.','Android আপনার ওয়ালপেপার থেকে যে রঙ নেয়, অ্যাপ সেটাই ব্যবহার করবে। বন্ধ করলে অ্যাপের নিজের রঙ ফিরে আসবে — Practice সবুজ, Mock test বাদামি।'):text('This phone does not provide a system colour palette, so the app keeps its own colours. Android 12 and newer provide one.','এই ফোন সিস্টেমের রঙের প্যালেট দেয় না, তাই অ্যাপ নিজের রঙই রাখবে। Android ১২ বা নতুন হলে পাওয়া যায়।')}><FeatureSwitch checked={wallpaperColour===true} disabled={!wallpaperState.ready||!readSystemPalette()} label={text('Wallpaper colours','ওয়ালপেপারের রঙ')} onChange={v=>setWallpaperColour(v)}/></FeatureRow><FeatureRow icon="shuffle" title={text('Motion','অ্যানিমেশন')} note={text('Turning animations off also stops the number count-up and screen transitions.','অ্যানিমেশন বন্ধ করলে সংখ্যা গোনা ও স্ক্রিন বদলের চলাও বন্ধ থাকে।')}><FeatureSwitch checked={!reduced} disabled={!reducedState.ready} label={text('Motion','অ্যানিমেশন')} onChange={v=>setReduced(!v)}/></FeatureRow>{visibleSettings.map(key=><FeatureRow key={key} icon={featureIcons[key]??'settings'} title={featureNames[key][lang==='en'?0:1]} note={featureNotes[key]?.[lang==='en'?0:1]}><FeatureSwitch checked={features[key]} disabled={!optionState.ready} label={featureNames[key][lang==='en'?0:1]} onChange={v=>setOption(previous=>({...optionsDefault,...previous,[key]:v}))}/></FeatureRow>)}{platformDark!==null&&<FeatureRow icon="calendar_month" title={featureNames.widget[lang==='en'?0:1]} note={text('Widgets you have placed show the daily question, or say that it is off. Turning this off does not remove them from your home screen.','আপনি যে উইজেট বসিয়েছেন সেগুলো দিনের অঙ্ক দেখায়, নয়তো বলে যে বন্ধ আছে। এটি বন্ধ করলে হোম স্ক্রিন থেকে উইজেট সরে যায় না।')}><FeatureSwitch checked={features.widget!==false} disabled={!optionState.ready} label={featureNames.widget[lang==='en'?0:1]} onChange={v=>setOption({...features,widget:v})}/></FeatureRow>}<FeatureRow icon="bolt" title={text('Answer sounds','উত্তরের শব্দ')} note={text('Optional in Practice. Silent during a focus session and mock tests.','শুধু প্র্যাকটিসে ঐচ্ছিক। মন দিয়ে পড়ার সময় ও মক টেস্টে শব্দ হবে না।')} id="feature-note-sounds"><FeatureSwitch checked={feedbackAudio===true} label={text('Answer sounds','উত্তরের শব্দ')} onChange={()=>setFeedbackAudio(!feedbackAudio)}/></FeatureRow><FeatureRow icon="speed" title={text('Answer vibration','উত্তরে কম্পন')} note={text('Optional, for Practice on devices that support vibration.','যে ডিভাইসে কম্পন চলে, সেখানে শুধু প্র্যাকটিসে ঐচ্ছিক।')} id="feature-note-vibration"><FeatureSwitch checked={haptic===true} disabled={!hapticState.ready} label={text('Answer vibration','উত্তরে কম্পন')} onChange={()=>setHaptic(!haptic)}/></FeatureRow><FeatureRow icon="history" title={text('Revision reminders','রিভিশনের মনে করানো')} note={text('Android only. The phone may delay a reminder. Notifications must be allowed in Android settings.','শুধু Android-এ। ফোন মনে করাতে দেরি করতে পারে। Android সেটিংসে নোটিফিকেশনের অনুমতি লাগবে।')} id="feature-note-reminders"><FeatureSwitch checked={reviewReminders===true} label={text('Revision reminders','রিভিশনের মনে করানো')} onChange={()=>{if(!reviewReminders)console.info('ATLAS_REVIEW_PERMISSION');setReviewReminders(!reviewReminders);}}/></FeatureRow></div><Caption>{t('Feature changes do not delete saved data.')}</Caption><Caption>{t('Dashboard switches hide the views without resetting tracking.')}</Caption></Group>{features.ai&&<AiPanel prefs={aiPrefs} setPrefs={setAiPrefs} ready={optionState.ready}/>}{features.ai&&<Group label={text('Automations','অটোমেশন')} heading><Caption>{`${num(automations.reduce((n,a)=>n+a.produced,0))} ${text('questions made by automations','প্রশ্ন অটোমেশন তৈরি করেছে')} · ${num(automations.filter(a=>a.enabled).length)} ${text('running','চলছে')}`}</Caption><div className="pyq-actions"><FileButton onClick={()=>move('automations')}>{text('Open automations','অটোমেশন খোলো')}</FileButton></div></Group>}{features.backup&&<BackupPanel ready={canBackup} data={backupData} android={platformDark!==null} defaults={optionsDefault} knownPast={knownPastIds} knownChapters={knownChapterNames} knownIds={backupAnswers} status={canBackup?backupStatus:!storesReady?text('Loading saved progress…','সেভ করা পড়ার হিসাব খুলছে…'):t('Finish your round or go back to the main menu to use backup.')} commit={restoreBackup}/>}</section>{platformDark!==null&&<CloudPanel visible={settings&&features.backup} ready={canBackup} sync={()=>saveStates.every(x=>x.status==='saved')} data={backupData} knownPast={knownPastIds} knownChapters={knownChapterNames} knownIds={backupAnswers} commit={restoreBackup} offerRestore={view==='modes'&&!hasLocalSnapshot}/>}<DangerZone/><Caption>{text('Version','সংস্করণ')} {APP_VERSION}</Caption></div></Screen>}
 {platformDark!==null&&!settings&&<aside className="em-drive-overlay"><CloudPanel visible={false} ready={canBackup} sync={()=>saveStates.every(x=>x.status==='saved')} data={backupData} knownPast={knownPastIds} knownChapters={knownChapterNames} knownIds={backupAnswers} commit={restoreBackup} offerRestore={view==='modes'&&!hasLocalSnapshot}/></aside>}
 {view==='automations'&&<Screen name="automations" title={text('Automations','অটোমেশন')} back={()=>move('settings')} bar={nav('settings')}><main className="em-main pad">{notice}<div className="pyq-shell" lang={lang} data-theme={mode}><AiAutomations automations={automations} setAutomations={setAutomations} chapters={allCh} levels={levelChoices} ready={autoState.ready} hasKey={keyStore.has()}/></div></main></Screen>}
 {view==='previous'&&<Screen name="previous" title={pastChapter?t(pastChapter):pastExam?pastExam:text('Previous year','আগের বছরের প্রশ্ন')} back={()=>{if(pastChapter)setPastChapter('');else if(pastExam)setPastExam('');else move('modes');}} accent="a-past" bar={nav('previous')}><main className={pastExam||pastChapter?'em-main':'em-main em-empty'}>{notice}
  {!pastExam&&<>{allExams.length?<div className="plist">{allExams.map((ex,j)=>{const rows=papers.filter(q=>examOf(q)===ex);return <ChapterRow key={ex} i={j} title={ex} detail={`${qr(rows.length)} · ${num(new Set(rows.map(q=>q.chapter)).size)} ${text('chapters','অধ্যায়')}`} icon="history" accent="a-past" onClick={()=>{setPastExam(ex);setPastChapter('');}}/>})}</div>:<><p>{text('No previous-year sets yet','এখনও আগের বছরের সেট নেই')}</p><small>{text('Verified past-year papers appear here once they are added. Our own practice questions are never shown as previous-year.','যাচাই করা আগের বছরের প্রশ্ন এখানে আসবে। নিজের তৈরি প্রশ্ন কখনও আগের বছরের প্রশ্ন হিসেবে দেখানো হয় না।')}</small></>}</>}
  {pastExam&&!pastChapter&&<div className="plist">{[...new Set(papers.filter(q=>examOf(q)===pastExam).map(q=>q.chapter))].map((c,j)=>{const rows=papers.filter(q=>examOf(q)===pastExam&&q.chapter===c);return <ChapterRow key={c} i={j} title={t(c)} detail={qr(rows.length)} icon={chapterIcon(c)} accent={colour(c)} onClick={()=>setPastChapter(c)}/>})}</div>}
  {pastExam&&pastChapter&&<>{(()=>{const rows=papers.filter(q=>examOf(q)===pastExam&&q.chapter===pastChapter).sort((x,y)=>(x.number??0)-(y.number??0));return rows.length?<><p>{qr(rows.length)} · {text('Numbered as printed in the paper','কাগজে যে নম্বরে ছাপা, সেই নম্বরে')}</p><div className="plist">{rows.map((r,j)=><button type="button" className="prow" key={r.id} onClick={()=>start([r],true)}><span className="key"/><span className="ic" aria-hidden="true">{num(r.number??j+1)}</span><span><h3><MathText text={r.q}/></h3><p>{text('Tap to open this question','খুলে দেখতে ট্যাপ করো')}</p></span><span className="chev" aria-hidden="true">›</span></button>)}</div></>:<p>{text('No questions in this chapter yet','এই অধ্যায়ে এখনও প্রশ্ন নেই')}</p>;})()}</>}
 </main></Screen>}


 {pendingDaily&&features.widget!==false&&view!=='modes'&&<div className="pyq-feedback" role="status"><strong>{t('The daily question is ready.')}</strong><div className="pyq-actions">{view!=='test'&&!(view==='practice'&&stage==='quiz')&&<FileButton disabled={!mistakeState.ready||!scoreState.ready} onClick={openDaily}>{t('Open daily question')}</FileButton>}<FileButton variant="secondary" onClick={()=>setPendingDaily(null)}>{t('Keep studying')}</FileButton></div></div>}
 {tagRestoreError&&<p role="alert">{text('Study data restored, but mistake tags could not be copied. Existing tags were kept.','পড়ার হিসাব ফিরেছে, কিন্তু ভুলের ধরন কপি হয়নি। আগের ট্যাগ রাখা হয়েছে।')}</p>}{restored&&!settings&&<Caption>{t('Backup loaded. Check the storage status before you close this page.')} {t(backupStatus)}</Caption>}
 {view==='modes'&&<Screen name="home" title={text('ExamMath','অঙ্কপথ')} bar={nav('modes')}><main className="em-main home">
 {notice}<div className="hello anim" style={stagger(0)}><p>{date}</p><h1>{text('What will you do today?','আজ কী করবে?')}</h1></div>
 {!dailyState.ready||!chapterProgressState.ready?loading:hasHistory?<div className="stats a-practice anim" style={stagger(1)}>{[[answered,text('answered','প্রশ্ন হয়েছে')],[answered?Math.round(100*right/answered):0,text('correct','সঠিক')],[recent.length,text('chapters started','অধ্যায় শুরু')]].map(([n,label],j)=><div key={String(label)}><div className="n">{j<2?NumberText(Number(n)):<Count value={Number(n)} reduced={reduced}/>}{j===1?'%':''}</div><div className="l">{label}</div></div>)}<Meter kind="all" done={answeredUnique} total={practiceCount}/></div>:<button className="em-startline a-practice anim" style={stagger(1)} onClick={startNextQuestion}>{text('Start the next question','পরের প্রশ্ন শুরু করো')}</button>}
 {resume&&<button className={`go anim ${colour(resume.c)}`} style={stagger(2)} onClick={()=>startLevel(resume.c,resume.l)}><span className="key"/><span className="t"><b>{t(resume.c)} · {t(resume.l)}</b><h2>{text('Pick up where you left off','যেখানে থেমেছিলে')}</h2><p>{num(resume.p.marks.length)} / {num(resume.n)}</p></span><span className="btn">{text('Resume','চালিয়ে যাও')}</span></button>}
 {hasHistory&&<button className="em-startline a-practice anim" style={stagger(3)} onClick={startNextQuestion}>{text('Start the next question','পরের প্রশ্ন শুরু করো')}</button>}
 {(features.plan||features.drills)&&<div className="plan em-plan anim" style={stagger(4)}>{features.plan&&firstRunPlan.length>0&&<button className="em-planhead" disabled={!canPractice} onClick={()=>start(firstRunPlan,true)}><span className="ic" aria-hidden="true"><Icon name="checklist"/></span><span className="t"><b>{text('Today’s plan','আজকের পরিকল্পনা')}</b><p>{planNames.slice(0,2).join(' · ')}{planNames.length>2?text(` · +${planNames.length-2} more`,` · আরও ${num(planNames.length-2)}টি`):''}</p></span><span className="em-plan-qty">{qr(firstRunPlan.length)}</span></button>}{features.drills&&<div className="chips a-practice"><button className="mini" onClick={()=>drill('sprint')}><i aria-hidden="true"><Icon name="bolt" size={20}/></i>{text('30 seconds','৩০ সেকেন্ড')}</button><button className="mini" onClick={()=>drill('daily')}><i aria-hidden="true"><Icon name="speed" size={20}/></i>{text('Daily speed','আজকের স্পিড')}</button></div>}</div>}
 <div className="tiles"><button className="tile a-practice anim" style={stagger(2)} onClick={()=>openPractice()}><span className="ic" aria-hidden="true"><Icon name="edit_square"/></span><b>{text('Practice','প্র্যাকটিস')}</b><span>{bn?`${num(live.length)}টি অধ্যায়`:`${num(live.length)} chapters`} · {qr(practiceTotal)}</span></button><button className="tile a-test anim" style={stagger(3)} onClick={()=>drill('')}><span className="ic" aria-hidden="true"><Icon name="timer"/></span><b>{text('Mock test','মক টেস্ট')}</b><span>{text('Timed, like an exam','সময় ধরে, পরীক্ষার মতো')}</span></button></div>
 <StudyTarget log={daily} today={today} lang={lang} ready={dailyState.ready}/><FocusSession focus={focusSession} bn={bn}/>

 <button type="button" className="em-startline a-practice" onClick={()=>{setView('practice');setStage('skipped');}}>{text('Skipped questions','এড়িয়ে যাওয়া প্রশ্ন')} · {num(skippedGroups.reduce((sum,g)=>sum+g.rows.length,0))}</button>
 {recent.length>0&&<><div className="sec a-practice anim" style={stagger(7)}><h3>{text('Recent','সাম্প্রতিক')}</h3><button onClick={()=>openPractice()}>{text('All chapters','সব অধ্যায়')}</button></div><div className="recent anim" style={stagger(8)}>{recent.slice(0,3).map(c=><button className={`rchip ${colour(c)}`} key={c} onClick={()=>openPractice(c)}><i/>{t(c)}<s>{Math.round(100*chapterDone(c)/chapterCount(c))}%</s></button>)}</div></>}
 </main></Screen>}
 {view==='test'&&<div className="pyq-shell em-legacy" lang={lang} data-theme={mode} data-font={features.font?font:'regular'}><Timed launch={flowType} initialChapter={testChapter} bank={timedBank} restored={checkedTimed} persist={setTimedSession} persistence={timedState} reduced={reduced} registerBack={registerTestBack} back={()=>{setTestChapter('');setFlowType('');setView('modes')}} saveWrong={saveWrong} saveMockFlags={saveMockFlags} canSave={mistakeState.ready&&scoreState.ready} record={record} bookmarked={id=>isSaved(bookmarks,id)} toggleBookmark={toggleBookmark} bookmarkReady={bookmarkState.ready} addTime={accrue} track={track} chapters={bnChapters} flags={features} completeDue={ids=>changeLadder(ids,false)}/></div>}
 {view==='dashboard'&&features.dashboard&&<div className="pyq-shell em-legacy" lang={lang} data-theme={mode}><Dashboard log={daily} chapters={chapterTimeState.ready?chapterTime:undefined} answers={chapterProgressState.ready?Object.fromEntries(live.map(c=>[c,chapterDone(c)])):undefined} standing={Object.fromEntries(chapterStanding)} onOpenChapter={openPractice} back={()=>{if(dashFrom.current==='practice')backPractice();else setView('modes')}} ready={dailyState.ready} status={dailyState.message} calendar={features.calendar}/></div>}
 {features.weekly&&((view==='dashboard'&&features.dashboard)||(view==='modes'&&!features.dashboard))&&<div className="pyq-shell em-legacy" lang={lang} data-theme={mode}><Weekly log={chaptersLog} today={today} ready={chapterState.ready} status={chapterState.message} practice={chapter=>start(shuffled(generated.filter(q=>q.chapter===chapter&&['Easy','Medium'].includes(q.level??''))).slice(0,5),true)}/></div>}
 {view==='dashboard'&&features.dashboard&&features.distractors&&<DistractorView log={distractors} bank={bankIndex} start={q=>start([q],true)} status={distractorState.message}/>}
 {view==='modes'&&!features.dashboard&&features.distractors&&<div className="pyq-shell em-legacy" lang={lang} data-theme={mode}><DistractorView log={distractors} bank={bankIndex} start={q=>start([q],true)} status={distractorState.message}/></div>}
 {view==='history'&&features.scores&&<div className="pyq-shell em-legacy" lang={lang} data-theme={mode}><ScoreHistory scores={scores} status={t(scoreState.message)} back={backPractice}/></div>}
 {view==='practice'&&stage==='search'&&features.search&&<div className="pyq-shell em-legacy" lang={lang} data-theme={mode} data-font={features.font?font:'regular'}><section className="math-view"><FileButton variant="ghost" onClick={()=>setStage('home')}>{t('← Practice')}</FileButton><StudySearch entries={[...activeGenerated,...papers]} chapters={bnChapters} start={start} roundSize={size} source={source}/></section></div>}
 {view==='practice'&&stage==='revision'&&features.revision&&<div className="pyq-shell em-legacy" lang={lang} data-theme={mode}><section className="math-view"><FileButton variant="ghost" onClick={()=>setStage('home')}>{t('← Practice')}</FileButton><h1 ref={focus} tabIndex={-1}>{t('Revision')}</h1>{features.ladder&&<Group label={t('Spaced revision')} heading><p>{t('Wrong answers return after 1, 3, 7 and 21 days if you keep getting them right. Another mistake restarts the ladder.')}</p><p role="status">{due.length?`${t('Due in spaced revision')}: ${num(due.length)}`:(revList.length?t('Nothing due in spaced revision now. You can still practise from the list below.'):t('Nothing due in spaced revision now.'))}</p><FileButton disabled={!due.length||!ladderReady} onClick={()=>start(due)}>{t('Start due review')}</FileButton></Group>}<p className="pyq-muted">{t('Bookmark questions you want to return to. Revision combines bookmarks and saved mistakes without duplicates.')}</p><Caption>{t(bookmarkState.message)}</Caption><Group label={t('From bookmarks and mistakes')} heading><div role="group" aria-label={t('Revision filters')} className="pyq-actions">{['Both','Bookmarks','Mistakes'].map(s=><button key={s} type="button" className="pyq-study-chip" aria-pressed={revFilter===s} onClick={()=>setRevFilter(s)}>{t(s)}</button>)}</div><p role="status">{lang==='bn'?`${num(revList.length)}টি প্রশ্ন`:`${num(revList.length)} ${revList.length===1?'question':'questions'}`}</p><FileButton variant="primary" disabled={!revList.length} onClick={()=>start(revList)}>{t('Start revision round')}</FileButton>{!revList.length&&<EmptyStudy kind="revision"/>}</Group><SavedList key={revFilter} entries={revList} bookmarked={id=>isSaved(bookmarks,id)} toggleBookmark={toggleBookmark} isMistake={id=>isSaved(mistakes,id)} remove={id=>setMistakes(m=>updateMistakes(m,[id],false))}/></section></div>}
 {view==='practice'&&<Screen keepHidden={stage!=='home'} name="practice" title={text('Practice','প্র্যাকটিস')} back={()=>move('modes')} accent="a-practice" backward={backward} bar={nav('modes')}><main className="em-main">{notice}
 <div className="toolrow anim" style={stagger(0)}><button type="button" onClick={()=>setStage('slow')}><Icon name="speed" size={20}/><span>{text('Slow questions','ধীর প্রশ্ন')}</span></button><button type="button" onClick={()=>setStage('flags')}><Icon name="flag" size={20}/><span>{text('Flagged questions','চিহ্নিত প্রশ্ন')}</span></button>{features.search&&<button type="button" onClick={()=>setStage('search')}><Icon name="search" size={20}/><span>{t('Search questions')}</span></button>}{features.dashboard&&<button type="button" onClick={()=>{dashFrom.current='practice';setView('dashboard')}}><Icon name="bar_chart" size={20}/><span>{text('Progress','অগ্রগতি')}</span></button>}{features.revision&&<button type="button" onClick={()=>setStage('revision')}><Icon name="bookmark" size={20}/><span>{text('Mistakes and bookmarks','ভুল ও বুকমার্ক')}</span></button>}</div>
 {live.length?<div className="plist">{weakPool.length>=10&&<ChapterRow i={0} title={text('Weakest topics','দুর্বল অধ্যায়')} detail={`${weakChapters.map(w=>`${t(w.chapter)}\u00A0${num(Math.round(100*w.r/w.n))}%`).join(' · ')} · ${num(10)} ${text('questions','প্রশ্ন')}`} icon="bolt" accent="c1" featured onClick={()=>{roundFrom.current='home';start(balancedRound(weakPool,10),true);}}/>}{features.scores&&<ChapterRow i={1} title={t('Score history')} detail={!scoreState.ready?text('Loading…','লোড হচ্ছে…'):scores.length?text(`${num(scores.length)} completed ${scores.length===1?'round':'rounds'}`,`${num(scores.length)}টি শেষ করা রাউন্ড`):text('No completed rounds yet','এখনও কোনও রাউন্ড শেষ হয়নি')} icon="history" accent="c1" onClick={()=>setView('history')}/>}<ChapterRow i={1} title={text('Mixed practice','মিশ্র অনুশীলন')} detail={`${text('All chapters','সব অধ্যায় মিলিয়ে')} · ${qr(practiceTotal)}`} icon="checklist" accent="c1" featured onClick={()=>setStage('mixed')}/>{features.adaptive&&<ChapterRow i={2} title={t('Adaptive practice')} detail={!canPractice?text('Loading saved progress…','সেভ করা পড়ার হিসাব খুলছে…'):!adaptiveCount?text('No questions available yet','এখনও কোনও প্রশ্ন নেই'):adaptiveCount<size?qr(adaptiveCount):t('Starts at Medium. Difficulty shifts after each group of three answers.')} icon="checklist" accent="c1" disabled={!canPractice||!adaptiveCount} onClick={startAdaptive}/>} {live.map((c,j)=>{const n=chapterCount(c),d=chapterDone(c);return <ChapterRow key={c} i={j+2} title={t(c)} done={d} total={n} detail={(()=>{let base=d===n?text('Finished','শেষ করেছ'):d>0?`${num(d)}/${num(n)} ${text('done','শেষ')}`:qr(chapterTotal(c));const st=chapterStanding.get(c);if(st&&st[0]>=5){const pct=Math.round(100*st[1]/st[0]);base=`${base} · ${text(`${num(pct)}% correct in 14 days`,`১৪ দিনে ${num(pct)}% সঠিক`)}`;}const ms=chapterTimeState.ready?(chapterTime?.[c]??0):0;if(ms>=60000)base=`${base} · ${durationShort(ms,lang)}`;return base;})()} icon={chapterIcon(c)} accent={colour(c)} onClick={()=>openPractice(c)}/>})}</div>:<p>{text('Questions are coming','প্রশ্ন আসছে')}</p>}
 </main></Screen>}
 {view==='practice'&&stage==='flags'&&<Screen name="flags" title={text('Flagged questions','চিহ্নিত প্রশ্ন')} back={backPractice} accent="a-practice"><main className="em-main pad"><p>{text('These flags are saved on this device. They are not sent to anyone or included in backups.','চিহ্নগুলো শুধু এই ডিভাইসে থাকে। কাউকে পাঠানো হয় না, ব্যাকআপেও থাকে না।')}</p>{!flagState.ready?loading:flaggedItems.length===0?<p>{text('No flagged questions yet.','এখনও কোনও প্রশ্ন চিহ্নিত করোনি।')}</p>:<div className="plist">{flaggedItems.map(item=><div className="em-flag-row" key={item.id}><ChapterRow title={languageQuestion(item,lang).q} detail={t(item.chapter)} icon="flag" accent="c1" onClick={()=>start([item],true)}/><button className="ghost" type="button" onClick={()=>toggleQuestionFlag(item.id)}>{text('Remove flag','চিহ্ন সরাও')}</button></div>)}</div>}<section aria-labelledby="mock-flags-list-title"><h2 id="mock-flags-list-title">{text('Flagged in mocks','মক টেস্টে চিহ্নিত')}</h2><p>{text('Questions marked to revisit, not reported as wrong.','আবার দেখার জন্য চিহ্নিত প্রশ্ন। এগুলোকে ভুল বলে চিহ্নিত করা হয়নি।')}</p>{!mockFlagState.ready?loading:!mockFlagItems.length?<p>{text('Nothing flagged in a mock yet.','মক টেস্টে এখনও কোনও প্রশ্ন চিহ্নিত করোনি।')}</p>:<div className="plist">{mockFlagItems.map(item=><div className="em-flag-row" key={item.id}><ChapterRow title={languageQuestion(item,lang).q} detail={t(item.chapter)} icon="flag" accent="c1" onClick={()=>start([item],true)}/><button className="ghost" type="button" onClick={()=>setMockFlags(old=>(Array.isArray(old)?old:[]).filter(id=>id!==item.id))}>{text('Remove mock flag','মকের চিহ্ন সরাও')}</button></div>)}</div>}</section></main></Screen>}
 {view==='practice'&&stage==='slow'&&<Screen name="slow" title={text('Slow questions','ধীর প্রশ্ন')} back={backPractice} accent="a-practice"><main className="em-main pad"><p>{text('Practice questions that took more than 90 active seconds.','অনুশীলনে যে প্রশ্নে ৯০ সেকেন্ডের বেশি সময় লেগেছে।')}</p>{!slowState.ready?loading:!visibleSlow.length?<p>{text('No slow questions yet.','এখনও কোনও ধীর প্রশ্ন নেই।')}</p>:<div className="plist">{[...visibleSlow].reverse().map(row=>{const item=slowBank.get(row.id)!;return <ChapterRow key={item.id} title={languageQuestion(item,lang).q} detail={`${t(item.chapter)} · ${duration(row.ms,lang)}`} icon="timer" accent="c1" onClick={()=>start([item],true)}/>;})}</div>}</main></Screen>}
 {view==='practice'&&stage==='skipped'&&<Screen name="skipped" title={text('Skipped questions','এড়িয়ে যাওয়া প্রশ্ন')} back={()=>move('modes')} accent="a-practice"><main className="em-main pad">{!skippedState.ready?skeleton:skippedGroups.length===0?<p>{text('No skipped questions yet.','এখনও কোনও প্রশ্ন এড়াওনি।')}</p>:<><p>{text('Pick a chapter and level to try its skipped questions again.','এড়ানো প্রশ্নগুলো আবার করতে অধ্যায় ও স্তর বেছে নাও।')}</p><div className="plist">{skippedGroups.map(g=><ChapterRow key={JSON.stringify([g.chapter,g.level])} title={`${t(g.chapter)}${g.level?' · '+t(g.level):''}`} detail={qr(g.rows.length)} icon={chapterIcon(g.chapter)} accent={colour(g.chapter)} onClick={()=>{start(g.rows,true);setReplaying(true);}}/>)}</div></>}{skippedState.status!=='saved'&&<Caption>{t(skippedState.message)}</Caption>}</main></Screen>}
 {view==='practice'&&stage==='mixed'&&<Screen name="mixed" title={text('Mixed practice','মিশ্র অনুশীলন')} back={backPractice} accent="a-practice"><main className="em-main">{features.mixed?<div className="pyq-shell" lang={lang} data-theme={mode}><Mixed generated={mixedPool} past={papers} start={list=>{roundFrom.current='mixed';start(list,true);}} ready={canPractice}/></div>:<button className="primary" disabled={!canPractice} onClick={()=>start(mixedPool)}>{text('Start practice','অনুশীলন শুরু করো')}</button>}</main></Screen>}
 {view==='practice'&&stage==='formulas'&&formulaCard&&<Screen name="formulas" title={t(chapter)} back={closeFormulas} accent={colour(chapter)} bar={<div className="summary"><button className="primary" type="button" onClick={closeFormulas}>{text('Back to practice','অনুশীলনে ফিরে যাও')}</button></div>}><main className="em-main pad"><div className="hero anim" style={stagger(0)}><span className="ic" aria-hidden="true"><Icon name={chapterIcon(chapter)}/></span><span><h1>{text('Formula card','সূত্রের কার্ড')}</h1><p>{num(formulaCard.length)} {text('formulas','সূত্র')}</p></span></div>{formulaCard.map(row=><article className="em-formula-card" key={row.formula}><h2><MathText text={bn?row.formulaBn:row.formula}/></h2><p>{bn?row.bn:row.en}</p></article>)}</main></Screen>}
 {view==='practice'&&stage==='chapter'&&<Screen name="chapter" title={t(chapter)} back={backPractice} backward={backward} accent={colour(chapter)} bar={focused&&<div className="summary"><p>{t(focused.l)} · {qr(focused.n-focused.p.marks.length)} {text('left','বাকি')}</p><button className="primary" type="button" disabled={!canPractice} onClick={()=>startLevel(chapter,focused.l)}>{text('Continue','চালিয়ে যাও')}</button></div>}><main className="em-main pad">{notice}
 <div className="hero anim" style={stagger(0)}><span className="ic" aria-hidden="true"><Icon name={chapterIcon(chapter)}/></span><span><h1>{qr(chapterTotal(chapter))}</h1><p>{bn?`${num(highest(chapter).filter(x=>x.n).length)}টি স্তর`:`${num(highest(chapter).filter(x=>x.n).length)} levels`}{(bn?` · ${num(finishedLevels(chapter))}টি স্তর শেষ`:` · ${num(finishedLevels(chapter))} completed`)}</p>{(()=>{const ms=chapterTimeState.ready?(chapterTime?.[chapter]??0):0;const n=chapterDone(chapter);if(!ms||n<10)return null;const secs=Math.round(ms/1000/n);return <p className="pyq-muted">{bn?`প্রশ্নে ${num(secs)} সেকেন্ড · পরীক্ষায় ৫৪ সেকেন্ড`:`${num(secs)}s a question · the exam gives 54s`}</p>;})()}</span><Meter done={chapterDone(chapter)} total={chapterCount(chapter)}/></div>
 {formulaCard&&<button className="em-formula-link" type="button" onClick={()=>{setBackward(false);setStage('formulas')}}><span className="ic" aria-hidden="true"><Icon name="calculator" size={18}/></span>{text('Formulas and shortcuts','সূত্র ও শর্টকাট')}<span className="chev" aria-hidden="true"><Icon name="chevron_right" size={20}/></span></button>}
 <LevelMix key={chapter} levels={highest(chapter).map(({l,n})=>({id:l,size:n}))} bn={bn} t={t} ready={canPractice} start={(a,b)=>start(mixLevels((chapterSets.get(chapterKey(chapter,a))??[]).slice(0,5),(chapterSets.get(chapterKey(chapter,b))??[]).slice(0,5)),true)}/>
 {chapterConvention&&<aside className="em-convention"><b>{text('Rule','নিয়ম')}</b><span lang="bn">{chapterConvention.bn}</span><small lang="en">{chapterConvention.en}</small></aside>}
 {!chapterProgressState.ready?loading:<>{highest(chapter).map(({l,n,p},j)=><div className="lv-block" key={l}><div className="lv-pair"><button className={`lv anim ${p.done?'done':focused?.l===l?'cur':''}`} style={stagger(j+1)} disabled={!canPractice||n===0} onClick={()=>startLevel(chapter,l)}><b>{t(l)}</b><span className="st">{!n?text('Not yet open · Questions are coming','খোলা হয়নি · প্রশ্ন আসছে'):p.done||p.marks.length?`${num(p.marks.length)}/${num(n)} ${n>5&&!p.done?text('answered','উত্তর দিয়েছ'):text('finished','শেষ')}`:qr(n)}{features.ai&&aiRows(chapter,l).length>0&&` · +${num(aiRows(chapter,l).length)} AI`}</span><span className="dot" aria-hidden="true">{p.done?'✓':focused?.l===l?'▶':'›'}</span>{p.marks.length>0&&<Meter kind="pb" done={p.marks.length} total={n}/>}</button>{features.ai&&<button type="button" className="lv-ai" aria-label={`${text('AI question','AI প্রশ্ন')} · ${t(l)}`} title={text('AI question','AI প্রশ্ন')} disabled={!canPractice} onClick={()=>{setAiTarget({chapter,level:l});cacheAnchors(chapter,l,aiAnchors(chapter,l));setStage('ai');}}><span aria-hidden="true">+</span></button>}</div>{features.ai&&aiRows(chapter,l).length>0&&aiRow(chapter,l,j)}</div>)}{features.ai&&aiLevels(chapter).filter(l=>!highest(chapter).some(x=>x.l===l)).map((l,j)=>aiRow(chapter,l,j))}</>}
 </main></Screen>}
 {view==='practice'&&stage==='ai'&&aiTarget&&<Screen name="ai" title={text('AI question','AI প্রশ্ন')} back={()=>{setAiTarget(null);setStage('chapter')}} accent={colour(aiTarget.chapter)}><main className="em-main pad">{notice}<AiGenerate chapter={aiTarget.chapter} level={aiTarget.level} prefs={aiPrefs} anchors={aiAnchors(aiTarget.chapter,aiTarget.level)} bankValues={aiBankValues(aiTarget.chapter,aiTarget.level)} idFor={aiId(aiTarget.chapter,aiTarget.level)} onAdd={addAiQuestion} onClose={()=>{setAiTarget(null);setStage('chapter');}} openSettings={()=>{setAiTarget(null);move('settings');}}/></main></Screen>}
 {view==='practice'&&stage==='notebook'&&<div className="pyq-shell em-legacy" lang={lang} data-theme={mode}><section className="math-view pyq-notebook"><div className="pyq-print-controls"><FileButton variant="ghost" onClick={()=>setStage('home')}>{t('← Practice')}</FileButton><div className="pyq-actions"><button className="pyq-study-chip" aria-pressed={notebookAnswers} onClick={()=>showNotebookAnswers(true)}>{t('Questions and answers')}</button><button className="pyq-study-chip" aria-pressed={!notebookAnswers} onClick={()=>showNotebookAnswers(false)}>{t('Worksheet')}</button></div><p>{t('Print or save as PDF from your browser’s print menu.')} {t('Open in a browser if your in-app viewer has no print menu.')}</p></div><h1>{t('Practice notebook')}</h1><p>{stored.length} {t('Questions')}</p>{stored.length===0?<p>{t('Nothing saved to print yet.')}</p>:<ol>{stored.map(item=>{const q=languageQuestion(item,lang);return <li key={q.id}><small>{t(q.chapter)} · {source(q)}</small><p><MathText text={q.q}/></p><ul>{q.options.map((s,n)=><li key={s}>{letters[n]}. {s}</li>)}</ul>{notebookAnswers&&<div><strong>{t('Correct:')} {letters[q.answer]}. {q.options[q.answer]}</strong>{q.solution&&<p><MathText text={q.solution}/></p>}</div>}</li>})}</ol>}</section></div>}
 {view==='practice'&&stage==='saved' &&<div className="pyq-shell em-legacy" lang={lang} data-theme={mode}><section className="math-view"><FileButton variant="ghost" onClick={()=>setStage('home')}>{t('← Practice')}</FileButton><h2 ref={focus} tabIndex={-1}>{t('Saved mistakes')} · {stored.length}</h2><Caption><span role="status" data-save-status={mistakeState.status}>{t(mistakeState.message)}</span></Caption>{!stored.length?<p>{t('No saved mistakes.')}</p>:<><p>{t('A practice round uses your selected round size.')}</p><FileButton variant="secondary" onClick={()=>start(stored)}>{t('Practice saved mistakes')}</FileButton><SavedList entries={stored} remove={id=>setMistakes(m=>updateMistakes(m,[id],false))}/></>}</section></div>}
 {view==='practice'&&stage==='quiz'&&(q?<Screen name="question" title={t(q.chapter)} accent={colour(q.chapter)} back={()=>setExit(true)} right={<div className="em-qtools">{formulaCardForQ&&<button className="iconbtn" type="button" aria-label={text('Formulas','সূত্র')} aria-pressed={formulaSheet} onClick={()=>{const bar=document.querySelector('.em-bottombox');const h=bar?Math.round(bar.getBoundingClientRect().height):0;document.documentElement.style.setProperty('--em-sheet-lift',(h>0?h:0)+'px');setFormulaSheet(v=>!v);}}><Icon name="calculate" size={20}/></button>}<button className="iconbtn" type="button" aria-label={text('Hint','ইঙ্গিত')} aria-pressed={qTools.hint} onClick={()=>setQTools(s=>({...s,hint:!s.hint}))}><Icon name={qTools.hint?'lightbulb_fill':'lightbulb'} size={20}/></button><button className="iconbtn" type="button" aria-label={text('Flag this question as incorrect','প্রশ্নটি ভুল বলে চিহ্নিত করো')} aria-pressed={flaggedIds.has(q.id)} disabled={!flagState.ready} onClick={()=>toggleQuestionFlag(q.id)}><Icon name={flaggedIds.has(q.id)?'flag_fill':'flag'} size={20}/></button><button className={qTools.noteHas?'iconbtn em-qtools-dot':'iconbtn'} type="button" aria-label={text('My note','আমার নোট')} aria-pressed={qTools.note} onClick={()=>setQTools(s=>({...s,note:!s.note}))}><Icon name={qTools.note?'sticky_note_2_fill':'sticky_note_2'} size={20}/></button>{features.revision&&!isAiQ(q)&&<button className="iconbtn" type="button" aria-label={t('☆ Bookmark')} aria-pressed={isSaved(bookmarks,q.id)} disabled={!bookmarkState.ready} onClick={()=>toggleBookmark(q.id)}><Icon name={isSaved(bookmarks,q.id)?'bookmark_fill':'bookmark'} size={20}/></button>}{formulaSheet&&formulaCardForQ&&<div className="em-formula-sheet" role="dialog" aria-label={text('Formulas','সূত্র')}><div className="em-formula-sheet-head"><strong>{t(q.chapter)}</strong><button className="em-formula-close" type="button" onClick={()=>setFormulaSheet(false)}>{text('Close','বন্ধ করো')}</button></div><div className="em-formula-sheet-body">{formulaCardForQ.map(row=><article className="em-formula-card" key={row.formula}><h2><MathText text={bn?row.formulaBn:row.formula}/></h2><p>{bn?row.bn:row.en}</p></article>)}</div></div>}</div>} bar={<div className="summary">{[attemptState,skippedState].some(x=>x.status==='error'||x.status==='unavailable')&&<p role="status">{text("Practice changes couldn't be saved on this device.","এই ডিভাইসে অনুশীলনের পরিবর্তন সেভ হয়নি।")}</p>}{picked!==undefined&&<p>{picked===q.answer?text('Correct','সঠিক উত্তর'):text('Incorrect · Correct answer','উত্তর ভুল হয়েছে · সঠিক উত্তর')} · {q.options[q.answer]}</p>}<div className="em-practice-actions"><button className="pyq-study-chip" type="button" disabled={i===0} onClick={()=>{setSameConfirm(false);goPrevious();}}>{t('Previous')}</button><ScratchPadTrigger bn={bn} open={qTools.scratch} onToggle={()=>setQTools(s=>({...s,scratch:!s.scratch}))}/>{picked===undefined?<button className="primary" type="button" disabled={!skippedState.ready} onClick={()=>{setSameConfirm(false);advance(true);}}>{text('Skip','এড়িয়ে যাও')}</button>:<button className="primary" type="button" onClick={()=>{setSameConfirm(false);advance();}}>{t(i+1<total?'Next question':'See result')}</button>}</div></div>}><div className="qbar"><Meter kind="track" done={i+1} total={total}/><span className="n">{num(i+1)}/{num(total)}</span></div><main className="em-main pad" key={q.id}>{notice}
 {exit&&<div className="em-note" role="alert"><strong>{activeChapter?text('Leave this level?','এই স্তর থেকে বের হবে?'):t('Leave this round?')}</strong><div className="pyq-actions"><FileButton onClick={returning}>{t('Exit')}</FileButton><FileButton variant="secondary" onClick={()=>setExit(false)}>{text('Keep practising','অনুশীলন চালিয়ে যাও')}</FileButton></div></div>}
 {adaptive&&<p className="em-adaptive-target">{t('Target difficulty')}: {t(levels[adaptive.level])}</p>}{isAiQ(q)&&<p className="ai-badge">{text('AI-generated','AI তৈরি')}</p>}{flaggedIds.has(q.id)&&<p className="em-flag-note" role="status">{text('Saved here only. Nothing was sent.','শুধু এখানে সেভ হয়েছে। কাউকে পাঠানো হয়নি।')}</p>}<h2 className="q anim" style={stagger(1)} tabIndex={-1} ref={focus}><MathText text={q.q}/></h2><QuestionDiagram id={q.id} bn={bn}/>{previousMistake?.prior&&<p className="em-note em-past-mistake">{text('You got this question wrong before.','আগে এই প্রশ্নে ভুল করেছিলে।')}{picked!==undefined&&previousMistake.option!==undefined&&q.options[previousMistake.option]!==undefined&&<> {text('Previous wrong choice:','আগে ভুল করে বেছেছিলে:')} <MathText text={q.options[previousMistake.option]}/></>}</p>}{(picked===undefined||pace.ms>0)&&<p className="em-question-pace">{text('Question time','এই প্রশ্নে সময়')}: {duration(pace.ms,lang)}{picked!==undefined&&isSlow(pace.ms)?` · ${text('Slow','ধীর')}`:''}</p>}{!isSlot(marks[i])&&<ProgressiveHint key={`hint:${q.id}`} chapter={q.chapter} bn={bn} open={qTools.hint} onOpenChange={o=>setQTools(s=>({...s,hint:o}))}/>}<ScratchPadPanel bn={bn} open={qTools.scratch}/><QuestionNotes key={`note:${q.id}`} id={q.id} bn={bn} open={qTools.note} onOpenChange={o=>setQTools(s=>({...s,note:o}))} onNoteState={has=>setQTools(s=>s.noteHas===has?s:{...s,noteHas:has})}/>{!qTools.scratch&&<div className="opts">{q.options.map((o,j)=><button className="opt2 anim" style={stagger(2+j)} type="button" key={j} disabled={picked!==undefined} onClick={()=>{opt(j);setQTools(s=>s.scratch?{...s,scratch:false}:s)}} data-state={picked===undefined?'':j===q.answer?'right':j===picked?'wrong':''}><span className="k">{letters[j]}</span><span><MathText text={o} stacked={q.chapter==='Probability'}/></span><span aria-hidden="true">{picked!==undefined?(j===q.answer?'✓':j===picked?'×':''):''}</span></button>)}</div>}
 {picked!==undefined&&<div className="sol anim" data-practice-feedback={!reduced?(picked===q.answer?'right':'wrong'):undefined} role="status"><h3>{text('Solution','সমাধান')}</h3>{q&&reasonRow&&<ul className="em-option-reasons">{q.options.flatMap((option,j)=>j===q.answer?[]:[<li key={j}><b>{letters[j]} · <MathText text={option}/></b>: {reasonRow.reasons[j-(j>q.answer?1:0)][bn?1:0]}</li>])}</ul>}{q&&!reasonRow&&routeRow&&picked!==undefined&&picked!==q.answer&&typeof routeRow[picked]==='string'&&routeRow[picked]&&routeRow[picked]!=='correct'&&<p className="em-own-mistake">{text('What your pick means','তোমার বাছাইটি যা বোঝায়')}: <b>{letters[picked]} · <MathText text={q.options[picked]}/></b><span lang="en"> {routeRow[picked]}</span></p>}{questionConvention&&<p className="em-convention-inline">{questionConvention[lang]}</p>}{q.solution&&<p><MathText text={q.solution}/></p>}{secondMethod&&<details className="em-second-method"><summary>{text('Another method','আরেকভাবে সমাধান')}</summary><p><MathText text={bn?secondMethod.bn:secondMethod.en}/></p></details>}{picked!==q.answer&&errorAttempt&&<ErrorTagPick key={q.id} attempt={errorAttempt.id} when={errorAttempt.when} questionId={q.id} bn={bn}/>} {similarPool.length>0&&<><button type="button" className="em-similar-cta" aria-expanded={sameConfirm} onClick={()=>setSameConfirm(true)}>{text('More of this type','একই ধরনের আরও প্রশ্ন')}</button>{sameConfirm&&<div className="em-similar-confirm" role="group" aria-label={t('Start similar round')}><strong>{text(`Start a new round of ${similarPool.length} questions?`,`${similarPool.length}টি প্রশ্নের নতুন রাউন্ড শুরু করবে?`)}</strong><p>{text('This ends the current round without a score. Answers already saved to a chapter level stay saved.','এতে এই রাউন্ড শেষ হবে, স্কোর সেভ হবে না। অধ্যায়ের স্তরে সেভ হওয়া উত্তর থেকে যাবে।')}</p><div className="pyq-actions"><button type="button" className="em-similar-cta" onClick={()=>setSameConfirm(false)}>{t('Keep this round')}</button><button type="button" className="em-similar-cta" onClick={()=>start(similarPool,true)}>{t('Start similar round')}</button></div></div>}</>}{bn&&q.en?.[1]&&<details><summary>{text('English solution','ইংরেজি সমাধান')}</summary><p lang="en"><MathText text={q.en[1]}/></p></details>}{q.key&&<TextLink href={q.key}>{t('Official answer key')}</TextLink>}</div>}
 </main></Screen>:<Screen name="question" title={t('Practice')} back={backPractice}><main className="em-main"><p>{text('Question could not load. Try again.','প্রশ্ন লোড হয়নি · আবার চেষ্টা করো')}</p><button className="primary" onClick={returning}>{text('Try again','আবার চেষ্টা করো')}</button></main></Screen>)}
 {view==='practice'&&stage==='result'&&<Screen name="result" title={`${activeChapter?t(activeChapter.level)+' · ':''}${text('Result','ফল')}`} back={returning} accent={colour(activeChapter?.chapter??round[0]?.chapter??'')}><main className="em-main">
 {attempted?<div className="score anim"><div className="big"><Count value={score} reduced={reduced}/><small>/{num(attempted)}</small></div><p>{bn?`${num(score)}টি সঠিক · ${num(attempted-score)}টি ভুল`:`${num(score)} correct · ${num(attempted-score)} wrong`}</p><Meter done={score} total={attempted}/></div>:<p>{text('No questions answered','কোনও প্রশ্নের উত্তর দাওনি')}</p>}
 {attempted>0&&<ScoreImage right={score} total={attempted} bn={bn}/>}{activeChapter&&<BestLine ms={best.table.get(chapterBestKey)} improved={chapterBestBeat} bn={bn}/>}<div className="acts"><button type="button" className="primary" onClick={returning}>{activeChapter?text('Choose a level','স্তর বেছে নাও'):text('New round','নতুন অনুশীলন')}</button>{round.length>0&&<button className="ghost" onClick={()=>{if(activeChapter)restartChapter();else start(round,true)}}>{text('Try again','আবার করো')}</button>}{wrong.length>0&&<button className="ghost" onClick={()=>start(wrong,true)}>{t('Retry mistakes')}</button>}</div>
 {round.length>attempted&&<p role="status">{num(round.length-attempted)} · {text('Skipped or unanswered','এড়ানো বা উত্তর দাওনি')}</p>}{(()=>{const slowInRound=round.filter(r=>visibleSlow.some(s=>s.id===r.id)).length;if(!slowInRound)return null;return <p role="status">{text(`${num(slowInRound)} of these took over 90 seconds`,`এর মধ্যে ${num(slowInRound)}টি প্রশ্নে ৯০ সেকেন্ডের বেশি লেগেছে`)}</p>;})()}{(()=>{const slowInRound=round.filter(r=>visibleSlow.some(s=>s.id===r.id)).length;if(!slowInRound)return null;return <button type="button" className="em-formula-link" onClick={()=>setStage('slow')}>{text('See the slow questions','ধীর প্রশ্নগুলো দেখো')}</button>;})()}{round.length>1&&<p className="sec-h">{text('Questions','প্রশ্নগুলো')}</p>}<div className="rlist">{round.map((item,j)=>{const z=languageQuestion(item,lang);return <details key={item.id}><summary className={`rrow ${!isSlot(marks[j])?'':marks[j]===item.answer?'ok':'no'}`}><span className="n">{num(j+1)}</span><p><MathText text={z.q}/></p><span className="m">{!isSlot(marks[j])?'–':marks[j]===item.answer?'✓':'×'}</span></summary><div className="em-review">{isSlot(marks[j])?<><b>{text('Correct answer','সঠিক উত্তর')}: {z.options[z.answer]}</b><p><MathText text={z.solution}/></p></>:<p>{text('Unattempted. It is in Skipped questions if you chose Skip.','উত্তর দাওনি। এড়িয়ে গেলে প্রশ্নটি এড়ানো প্রশ্নে আছে।')}</p>}</div></details>})}</div>
 </main></Screen>}
 </div>;

}

function SavedList({entries,remove,bookmarked,toggleBookmark,isMistake}:{entries:Q[],remove:(id:string)=>void;bookmarked?:(id:string)=>boolean;toggleBookmark?:(id:string)=>void;isMistake?:(id:string)=>boolean}){
 const [limit,setLimit]=useState(25);
 const lang=useLocale(),t=useText();
 return <div className="pyq-saved">{entries.slice(0,limit).map(item=>{const q=languageQuestion(item,lang);return <details key={q.id} className="pyq-review"><summary lang={lang}><MathText text={q.q}/></summary><Caption>{q.paper?bankLabel(q.paper,lang):`${t(q.chapter)} · ${t(q.level??'')}`}</Caption><p>{t('Correct:')} <span lang={lang}><MathText text={q.options[q.answer]}/></span></p>{q.solution&&<p lang={lang}><MathText text={q.solution}/></p>}{(!isMistake||isMistake(q.id))&&<FileButton variant="ghost" onClick={()=>remove(q.id)}>{t('Remove from saved mistakes')}</FileButton>}{bookmarked?.(q.id)&&<FileButton variant="ghost" onClick={()=>toggleBookmark?.(q.id)}>{t('Remove bookmark')}</FileButton>}</details>})}{entries.length>limit&&<FileButton variant="secondary" onClick={()=>setLimit(n=>n+25)}>{t('Show more')}</FileButton>}</div>;
}
