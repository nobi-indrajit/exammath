// Where the API key lives. In the Android app it is the shell's private encrypted storage, reached
// through the same console-command bridge the Drive panel already uses; the key is never written to
// localStorage there, because localStorage is what the Android shell can back up to Drive. In the
// browser build there is no Drive backup, so the key stays in this browser's localStorage.
export type AiProvider='gemini'|'openai'|'openrouter'|'custom';
export type AiPrefs={provider:AiProvider;model:string;base?:string;style?:'chat'|'responses'};
export type NativeAi={available?:boolean;getKey?:()=>string;setKey?:(key:string)=>void;clearKey?:()=>void;request?:(payload:string)=>void};

export const PROVIDERS:[AiProvider,string,string][]=[
 ['gemini','Gemini','Google AI Studio key (starts with AIza)'],
 ['openai','OpenAI','OpenAI key (starts with sk-)'],
 ['openrouter','OpenRouter','OpenRouter key (sk-or-), free models work'],
 ['custom','Custom','Any OpenAI-compatible URL you trust'],
];

const WINDOW_KEY='ai-key.v1';
const inAndroid=()=>document.documentElement.hasAttribute('data-ankapath-native');
export type ProviderOption={id:string;name:string;kind:'builtin'|'custom';models:string[];model:string;style:string;configured?:boolean;enabled?:boolean;offered?:boolean};
type ShellState={hasKey?:boolean;ready?:boolean;provider?:string;model?:string;customName?:string;customStyle?:string;
 providers?:ProviderOption[];activeProviderId?:string};
const shellState=():ShellState|undefined=>{
 if(typeof window==='undefined')return undefined;
 const s=(window as unknown as {atlasAiState?:ShellState}).atlasAiState;
 return s&&typeof s==='object'?s:undefined;
};
export const shellPresent=()=>!!shellState();
const native=():NativeAi|undefined=>{
 if(typeof window==='undefined')return undefined;
 const n=(window as unknown as {atlasAi?:NativeAi}).atlasAi;
 return n&&typeof n.getKey==='function'?n:undefined;
};
export const aiShell=()=>{
 if(typeof window==='undefined')return 'none' as const;
 if(shellPresent()||native())return 'native' as const;
 const android=typeof (window as unknown as {atlasPlatform?:unknown}).atlasPlatform==='object';
 return android||inAndroid()?'stale' as const:'browser' as const;
};
/**
 * The app shell holds the key in EncryptedSharedPreferences and never lets it into the page: it makes the
 * provider request itself. So `get()` is empty whenever the shell is present, and the page only ever hands
 * a key in, never reads one back.
 */
/**
 * The shell owns the key completely: it is typed into a native screen, kept in EncryptedSharedPreferences
 * and added to each request by Java. The page never sees it, cannot read it back and cannot set it. In the
 * browser build there is no shell, so the website keeps the key in this browser's localStorage.
 */
export const keyStore={
 has():boolean{
  const state=shellState();
  if(state)return !!state.hasKey;
  const n=native();
  if(n)return !!n.getKey?.();
  try{return !!localStorage.getItem(WINDOW_KEY);}catch{return false;}
 },
 get():string{
  if(shellState()||inAndroid())return '';
  const n=native();
  if(n)return n.getKey?.()??'';
  try{return localStorage.getItem(WINDOW_KEY)??'';}catch{return '';}
 },
 save(key:string){
  if(inAndroid())return;
  const n=native();
  if(n){n.setKey?.(key);return;}
  try{localStorage.setItem(WINDOW_KEY,key);}catch{/* storage full: the caller reports it */}
 },
 clear(){
  const n=native();
  if(n){n.clearKey?.();return;}
  try{localStorage.removeItem(WINDOW_KEY);}catch{/* nothing to clear */}
 },
};
/** Ask the shell to open its native key entry screen. The page gets back only a configured-or-not status. */
export const openKeyEntry=()=>{if(shellPresent())console.info('ATLAS_AI:OPEN_SETTINGS');};
export const shellProvider=()=>shellState()?.provider??'gemini';
/** The name he gave the custom provider in use, so the app shows "Pollinations" rather than a bare URL. */
export const shellCustomName=()=>shellState()?.customName??'';
export const shellCustomStyle=()=>shellState()?.customStyle==='responses'?'responses':'chat';
/** Everything he can point an automation at: the three built-ins and every custom profile. */
export const shellProviders=():ProviderOption[]=>shellState()?.providers??[];
export const shellActiveProviderId=()=>shellState()?.activeProviderId??shellState()?.provider??'gemini';
// A saved key is masked everywhere it is shown, and never logged.
export const maskKey=(key:string)=>!key?'':key.length<=8?'••••••••':key.slice(0,4)+'••••••••'+key.slice(-4);
