import {starterInput} from './hub-starter-v11.mjs';
import {productPath} from './product-discovery-v1.mjs';
import {LANGS,TOOLS,AI_TOOLS,buildPrompt,localStats,extractSummary,formatJSON,cleanText,searchURL,modelStatus,invokeModel} from './hub-core-v4.mjs';
import {UI_LANGS,translations,uiLang,examples} from './hub-i18n-v4.mjs';
import {extra,localDraft,phraseExample,phraseTranslate} from './hub-local-v5.mjs?v=6';
import {cloudStatus,signIn,signUp,signOut,cloudGenerate,cloudAccount,proInterest} from './hub-cloud-v5.mjs?v=9.1';
import {isQwenReady,qwenGenerate,stopQwen,qwenPrompt,translationLooksLikeTarget} from './hub-qwen-v5.mjs?v=9';
import {m2mReady,translateM2M,stopM2M,supportsM2M,M2M_LANGS} from './hub-m2m-v5.mjs';
import {companion,routeEngine,needsModelDownload,localVoice,chatExport,readTextFile} from './hub-companion-v6.mjs';
import {setupFloatingCompanion} from './hub-float-v7.mjs?v=9.1';
import {setupStudio,studioLabels} from './hub-studio-v9.mjs?v=9.2';
import {qualityLabels,findLanguages,cloudConnectionState} from './hub-quality-v10.mjs?v=1';
const $=id=>document.getElementById(id);
const icon={chat:'✦',translate:'文',write:'✎',email:'✉',summary:'≡',study:'◇',plan:'▤',ideas:'✧',text:'Aa',json:'{ }',research:'⌕'};
let lang=uiLang(new URL(location.href).searchParams.get('lang')||navigator.language),tool='chat',status='unavailable',running=false,controller=null,checkID=0,history=[],mode='auto',cloud={configured:false,reachable:false},session=null,authBusy=false;
let cloudChecking=false,cloudChecked=false,quotaChecking=false;
let T={...translations[lang],...extra[lang],...companion[lang]},lastKind='',lastLang='',pendingTurn='',catState='idle',speaking=false,floating=null,studio=null,accountState=null,accountBusy=false;
const displayNames=new Map(),numFormats=new Map();const languageName=(code,locale)=>{try{if(!displayNames.has(locale))displayNames.set(locale,new Intl.DisplayNames([locale],{type:'language',fallback:'code'}));return displayNames.get(locale).of(code)||code}catch{return code}};const number=n=>{if(!numFormats.has(lang))numFormats.set(lang,new Intl.NumberFormat(lang));return numFormats.get(lang).format(n)};
function fill(select,codes,locale,value,native=false){const key=locale+'|'+codes.join(',')+'|'+native;if(select.dataset.optionsKey===key){select.value=codes.includes(value)?value:'en';return}select.dataset.optionsKey=key;select.replaceChildren();const entries=codes.map(c=>[c,native?languageName(c,c):languageName(c,locale)]);if(!native)entries.sort((a,b)=>a[1].localeCompare(b[1],locale));for(const [code,name] of entries){const opt=document.createElement('option');opt.value=code;opt.textContent=native?name:name+' ('+code+')';select.append(opt)}select.value=codes.includes(value)?value:'en'}
function message(key){$('message').textContent=key?T[key]||key:'';floating?.sync()}
function setCat(state){catState=state;$('companion').dataset.state=state;$('catState').textContent=T[state==='thinking'?'thinking':state==='download'?'downloading':state==='done'?'fulfilled':'idle'];floating?.sync()}
function voiceUI(){ $('speak').disabled=!$('output').value||!globalThis.speechSynthesis||typeof globalThis.SpeechSynthesisUtterance!=='function';$('speak').textContent=T[speaking?'stopVoice':'listen'];}
function stopSpeech(){if(globalThis.speechSynthesis)globalThis.speechSynthesis.cancel();speaking=false;voiceUI()}
function readAloud(value,locale){if(speaking){stopSpeech();return}if(!value||!globalThis.speechSynthesis||typeof globalThis.SpeechSynthesisUtterance!=='function'){message('noVoice');return}
 const voice=localVoice(speechSynthesis.getVoices(),locale||lang);if(!voice){message('noVoice');return}const utterance=new SpeechSynthesisUtterance(value.slice(0,12000));utterance.voice=voice;utterance.lang=voice.lang;utterance.onend=utterance.onerror=()=>{speaking=false;voiceUI()};speechSynthesis.cancel();speaking=true;voiceUI();speechSynthesis.speak(utterance)}
function saveText(value,name){if(!value)return;const url=URL.createObjectURL(new Blob([value],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}
function changeEngine(next){mode=next;$('engine').value=mode;$('consent').checked=false;if($('imageConsent'))$('imageConsent').checked=false;message('');updateControls();if(mode==='cloud')refreshCloud()}

function setOutput(value,kind='',source=''){$('output').value=value;lastKind=kind;lastLang=source;$('kind').textContent=kind?(T[kind]+(source?' · '+languageName(source,lang):'')):'';$('copy').disabled=!value;$('download').disabled=!value;voiceUI()}
function selectedEngine(){const source=$('source').value,target=$('target').value,input=$('input').value;return routeEngine({tool,mode,status,qwenReady:isQwenReady(),m2mReady:m2mReady(),m2mSupported:supportsM2M(source,target),knownPhrase:tool==='translate'&&!!input.trim()&&phraseTranslate(input,source,target)!==null,hasInput:!!input.trim()})}
function downloading(engine){return needsModelDownload(engine,{qwenReady:isQwenReady(),m2mReady:m2mReady(),status})}

function ui(){
 T={...translations[lang],...extra[lang],...companion[lang],...studioLabels(lang)};document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';document.title='NOVA ROW AI Hub — '+T.title;
 for(const el of document.querySelectorAll('[data-t]'))el.textContent=T[el.dataset.t];
 const oldSource=$('source').value||lang,oldTarget=$('target').value||lang;
 fill($('ui'),UI_LANGS,lang,lang,true);fill($('source'),LANGS,lang,oldSource);fill($('target'),LANGS,lang,oldTarget);renderQualityLanguage();
 $('source').setAttribute('aria-label',T.source);$('target').setAttribute('aria-label',T.target);$('ui').setAttribute('aria-label',languageName(lang,lang)+' / Interface language');
 $('engine').replaceChildren();for(const [v,k] of [['auto','autoMode'],['local','localMode'],['browser','browserMode'],['qwen','qwenMode'],...(tool==='translate'?[['m2m','m2mMode']]:[]),['cloud','cloudMode']]){const opt=document.createElement('option');opt.value=v;opt.textContent=T[k];$('engine').append(opt)}$('engine').value=mode;$('engine').setAttribute('aria-label',T.engine);
 const nav=$('nav');nav.replaceChildren();for(const id of TOOLS){const b=document.createElement('button');b.type='button';b.className='nav-button';b.dataset.tool=id;b.disabled=running;b.setAttribute('aria-current',String(id===tool));const i=document.createElement('span');i.className='nav-icon';i.setAttribute('aria-hidden','true');i.textContent=icon[id];const label=document.createElement('span');label.textContent=T[id];b.append(i,label);b.addEventListener('click',()=>selectTool(id));nav.append(b)}
 $('languageCount').textContent='12 UI · '+LANGS.length+' BCP 47 · '+M2M_LANGS.length+' M2M';document.querySelector('.top-actions>a').href='global-v3.html?lang='+(['ar','en','fr','de','es','tr'].includes(lang)?lang:'en');
 if($('productHome'))$('productHome').href=productPath(lang);
 if($('studioHome')){$('studioHome').href='studio.html?lang='+(lang==='ar'?'ar':'en');$('studioHome').textContent=lang==='ar'?'الاستديو':'Studio';}
 if($('agentHome')){$('agentHome').href='agent.html?lang='+(lang==='ar'?'ar':'en');$('agentHome').textContent=lang==='ar'?'الوكيل الذكي':'Agent';}
 if($('productFeedback')){const labels={en:'Feedback',ar:'شاركنا رأيك',de:'Feedback',fr:'Donner un avis',es:'Enviar opinión',tr:'Geri bildirim',pt:'Enviar opinião',ru:'Обратная связь',zh:'反馈',ja:'フィードバック',hi:'प्रतिक्रिया',id:'Masukan'};$('productFeedback').textContent=labels[lang]||labels.en;$('productFeedback').href=productPath(lang)+'#feedback';}
 $('activeIcon').textContent=icon[tool];$('activeTitle').textContent=T[tool];$('input').placeholder=tool==='chat'?T.ask:T.input;$('output').placeholder=T.output;
 $('kind').textContent=lastKind?T[lastKind]+(lastLang?' · '+languageName(lastLang,lang):''):'';
 $('companion').setAttribute('aria-label',T.companionTitle);setCat(catState);updateControls();renderHistory();showStatus()
}
function renderQualityLanguage(){
 const search=$('qualityLanguage'),swap=$('qualitySwap'),count=$('qualityLanguageCount');if(!search||!swap||!count)return;
 const q=qualityLabels(lang);search.placeholder=q.languagePlaceholder;search.setAttribute('aria-label',q.findLanguage);swap.hidden=tool!=='translate';swap.disabled=running;search.disabled=running;
 const source=$('source').value||lang,target=$('target').value||lang,found=findLanguages(LANGS,search.value,lang,[source,target]);
 fill($('source'),found.options,lang,source);fill($('target'),found.options,lang,target);
 count.hidden=!search.value.trim();count.textContent=q.matches+': '+number(found.matches);
}
function qualityUI(){
 const bar=$('qualityCloud');if(!bar)return;const q=qualityLabels(lang),state=cloudConnectionState(cloud,cloudChecking,cloudChecked);
 for(const el of document.querySelectorAll('[data-quality]')){const value=q[el.dataset.quality];if(value&&el.textContent!==value)el.textContent=value}
 bar.setAttribute('aria-label',q.connection);bar.dataset.state=state;if($('qualityCloudState').textContent!==q[state])$('qualityCloudState').textContent=q[state];
 $('qualityCloudHint').textContent=state==='configured'?q[session?'approveHint':'loginHint']:state==='checking'?'':T.cloudUnavailable;
 $('qualityCloudUse').disabled=running||state!=='configured';$('qualityCloudRetry').disabled=running||cloudChecking;
 $('qualityQuotaRefresh').hidden=!session;$('qualityQuotaRefresh').disabled=running||authBusy||quotaChecking||accountBusy;
 const search=$('qualityLanguage'),swap=$('qualitySwap');if(search)search.disabled=running;if(swap)swap.disabled=running;
}
function updateCounter(){const engine=selectedEngine(),max=engine==='m2m'?1500:['qwen','cloud'].includes(engine)?3000:12000;const length=$('input').value.length;$('counter').textContent=number(length)+' / '+number(max);$('counter').className=length>max?'over-limit':''}
function showStatus(){const badge=$('status'),engine=selectedEngine();badge.className='availability';badge.hidden=tool==='research';let key='localResult',ready=true;
 if(engine==='browser'){key=status==='same'?'localResult':status==='available'?'ready':status==='checking'?'checking':['downloadable','downloading'].includes(status)?'downloadable':'unavailable';ready=['available','same'].includes(status)}
 if(engine==='cloud'){key=cloud.configured?'cloudReady':'cloudMode';ready=cloud.configured}
 if(engine==='qwen'){key=isQwenReady()?'qwenReady':'downloadable';ready=isQwenReady()}
 if(engine==='m2m'){const pair=supportsM2M($('source').value,$('target').value);key=!pair?'unavailable':m2mReady()?'m2mReady':'downloadable';ready=pair&&m2mReady()}
 badge.textContent=T[key];badge.classList.add(ready?'ready':'warn')
}
function accountUI(){const active=!!session||cloud.accountEnabled===true||mode==='cloud'&&cloud.configured;$('accountPanel').hidden=!active;$('accountForm').hidden=!!session;$('logout').hidden=!session;$('login').disabled=authBusy||running;$('signup').disabled=authBusy||running;$('logout').disabled=authBusy||running;$('email').disabled=authBusy||running;$('password').disabled=authBusy||running;if(!session&&!authBusy&&$('accountMessage').textContent===T.loggedIn)$('accountMessage').textContent='';if($('membershipHint'))$('membershipHint').textContent=active?(cloud.configured?'':T.cloudUnavailable):T.accountUnavailable;const p=$('proInterest');if(p){p.disabled=!session||!accountState||accountBusy||running;p.textContent=T[accountState?.proInterest?'leavePro':'joinPro'];if(session&&accountState){const q=qualityLabels(lang);$('quota').textContent=q[accountState.tier==='pro'?'pro':'free']+' · '+number(accountState.remaining)+' / '+number(accountState.daily)}else $('quota').textContent=''}}
function updateControls(){
 const ai=Object.hasOwn(AI_TOOLS,tool),research=tool==='research',engine=selectedEngine(),needsDownload=downloading(engine);
 $('toolPanel').className='tool-panel'+(tool==='chat'?' chat-mode':'');
 $('targetWrap').hidden=!ai;$('selectors').hidden=research||tool==='json';$('enginePanel').hidden=!ai;$('engine').disabled=running;
 const consentNeeded=engine==='cloud'&&cloud.configured;$('consentWrap').hidden=!consentNeeded;$('consentText').textContent=T.cloudConsent;
 $('downloadHint').hidden=!needsDownload||running;$('downloadHint').textContent=needsDownload?T.downloadNotice:'';
 $('manual').hidden=!ai;$('research').hidden=!research;
 // Never dead-end the user with a disabled send button: it can route to local mode,
 // request required consent/sign-in, or initiate the explicitly labeled model download.
 $('run').hidden=research;$('run').disabled=running;
 const cloudUnavailable=engine==='cloud'&&!cloud.configured;
 const unavailableBrowser=engine==='browser'&&!['available','same','downloadable','downloading','checking'].includes(status);
 const unsupportedPair=engine==='m2m'&&!supportsM2M($('source').value,$('target').value);
 const label=cloudUnavailable||unavailableBrowser||unsupportedPair?T.cancelReady:needsDownload?T.downloadSend:tool==='chat'?T.send:tool==='translate'?T.translateNow:T.run;
 $('run').textContent=label+(needsDownload&&!unsupportedPair?' · '+(engine==='qwen'?'Qwen ~512 MB':engine==='m2m'?'M2M100 ~650 MB':T.browserMode):'');
 $('local').hidden=!(ai&&engine!=='local'||tool==='text');$('local').textContent=tool==='text'?T.cleanup:tool==='chat'?T.localMode:engine==='cloud'?T.cancelReady:T.localMode;
 $('local').disabled=running;$('cancel').hidden=!running;
 $('engineHint').textContent=engine==='qwen'?T.modelWarn:engine==='m2m'?(unsupportedPair?T.noPair:T.m2mNotice):engine==='cloud'?(cloud.configured?T.cloudNotice:T.cloudUnavailable):engine==='local'?(tool==='translate'?T.phraseOnly:tool==='chat'?T.localChat:T.localGuide):unavailableBrowser?T.unavailable:'';
 document.querySelector('.privacy p').textContent=engine==='cloud'&&cloud.configured?T.cloudNotice:T.modelPrivacy;
 $('input').disabled=running;$('attach').disabled=running;$('example').disabled=running;$('clear').disabled=running;$('prompt').disabled=running;$('ui').disabled=running;$('source').disabled=running;$('target').disabled=running;$('consent').disabled=running;$('companion').disabled=false;
 for(const b of $('nav').querySelectorAll('button'))b.disabled=running;
 for(const b of $('quick').querySelectorAll('button'))b.disabled=running;
 $('historySection').hidden=tool!=='chat';$('clearHistory').disabled=running||!history.length;$('exportChat').disabled=running||!history.length;$('keyboard').hidden=tool!=='chat';accountUI();qualityUI();voiceUI();updateCounter();showStatus();studio?.sync();floating?.sync()
}
async function refresh(){const id=++checkID;status='checking';updateControls();if(!Object.hasOwn(AI_TOOLS,tool)){status='local';updateControls();return}
 const isTranslation=tool==='translate';const result=await modelStatus(isTranslation?globalThis.Translator:globalThis.LanguageModel,$('source').value,$('target').value,isTranslation);
 if(id!==checkID)return;status=result;updateControls()}
async function refreshCloud(){if(cloudChecking)return;cloudChecking=true;qualityUI();try{cloud=await cloudStatus();cloudChecked=true}finally{cloudChecking=false;updateControls()}}
async function refreshAccount(){if(!session||quotaChecking)return;const token=session.access_token;quotaChecking=true;qualityUI();try{const result=await cloudAccount(token);if(session?.access_token===token&&result?.tier)accountState=result}catch(e){if(session?.access_token===token){accountState=null;if(e.message==='AUTH_REQUIRED'){session=null;$('accountMessage').textContent=T.authRequired}else $('accountMessage').textContent=T.accountUnavailable}}finally{quotaChecking=false;accountUI();qualityUI()}}
async function interestAction(){if(!session||!accountState||accountBusy)return;accountBusy=true;accountUI();try{accountState=await proInterest(session.access_token,!accountState.proInterest);$('accountMessage').textContent=T.interestSaved}catch{$('accountMessage').textContent=T.accountUnavailable}finally{accountBusy=false;accountUI()}}
function selectTool(id){if(running||!TOOLS.includes(id))return;const changed=tool!==id;tool=id;if(changed)mode='auto';if(tool==='translate'&&changed&&$('source').value===$('target').value)$('target').value=$('source').value==='en'?'ar':'en';stopSpeech();lastKind='';lastLang='';setOutput('');message('');$('consent').checked=false;ui();refresh()}
function renderHistory(){const el=$('history');el.replaceChildren();$('welcome').hidden=!!(history.length||pendingTurn);
 const bubble=(role,text,kind='',locale='')=>{const b=document.createElement('div');b.className='chat-bubble '+role;const label=document.createElement('strong');label.textContent=role==='user'?T.input:'NOVA · '+(kind?T[kind]||kind:T.thinking);const p=document.createElement('p');p.dir='auto';p.textContent=text;b.append(label,p);if(role==='assistant'&&kind){const tools=document.createElement('div');tools.className='bubble-tools';const copyBtn=document.createElement('button');copyBtn.type='button';copyBtn.className='link-button';copyBtn.textContent=T.copy;copyBtn.addEventListener('click',()=>copy(text,kind,locale));tools.append(copyBtn);b.append(tools)}return b};
 for(const turn of history.slice(-12)){const item=document.createElement('div');item.className='turn';item.append(bubble('user',turn.user),bubble('assistant',turn.answer,turn.kind||'aiResult',turn.locale));el.append(item)}
 if(pendingTurn){const item=document.createElement('div');item.className='turn';item.append(bubble('user',pendingTurn),bubble('assistant pending',T[catState==='download'?'downloading':'thinking']));el.append(item)}
 $('clearHistory').disabled=running||!history.length;$('exportChat').disabled=running||!history.length;if(el.scrollHeight)el.scrollTop=el.scrollHeight;floating?.sync()
}
async function copy(value,kind=lastKind,source=lastLang){try{await navigator.clipboard.writeText(value);message('copied')}catch{message('copyFail');setOutput(value,kind,source);if(tool!=='chat')$('output').select()}}
function inputValue(){const value=$('input').value;if(!value.trim()){message('noInput');$('input').focus();return ''}return value}
function getPrompt(value){return buildPrompt({tool,source:$('source').value,target:$('target').value,input:value,history})}
function storeTurn(value,answer,kind=lastKind,locale=lastLang){if(tool==='chat'){pendingTurn='';history.push({user:value,answer,kind,locale});history=history.slice(-12);renderHistory();$('input').value='';updateCounter()}}
function runLocal(clean=false){const value=inputValue();if(!value)return;stopSpeech();message('');try{
 let answer,source='';
 if(Object.hasOwn(AI_TOOLS,tool)){source=tool==='summary'?$('source').value:tool==='translate'?$('target').value:'';answer=localDraft({tool,input:value,source:$('source').value,target:$('target').value,locale:lang});if(answer===null){setOutput('');changeEngine('auto');message('phraseOnly');return}}
 else if(tool==='text'){const stats=localStats(value,$('source').value);answer=clean?cleanText(value):['words','characters','sentences','lines'].map(k=>T[k]+': '+new Intl.NumberFormat(lang).format(stats[k])).join('\n')}
 else if(tool==='json')answer=formatJSON(value);
 else return;
 setOutput(answer,'localResult',source||lang);storeTurn(value,answer);setCat('done');if(studio?.autoRead())readAloud(answer,source||lang);message('done');updateControls();
 }catch{message(tool==='json'?'jsonError':'error')}}
async function run(){
 if(running)return;const engine=selectedEngine();
 if(engine==='cloud'&&!cloud.configured||engine==='browser'&&!['available','same','downloadable','downloading','checking'].includes(status)||engine==='m2m'&&!supportsM2M($('source').value,$('target').value)){changeEngine('auto');message(engine==='cloud'?'cloudUnavailable':'noPair');return}
 if(engine==='local'){runLocal();return}
 const value=inputValue();if(!value)return;const translate=tool==='translate',source=$('source').value,target=$('target').value,was=status;
 if(engine==='m2m'&&value.length>1500){message('inputM2M');return}
 if(['qwen','cloud'].includes(engine)&&value.length>3000){message('inputTooLong');return}
 if(engine==='cloud'&&(!session||!cloud.configured||!$('consent').checked)){message(!session?'signInCloud':'consentCloud');if(!session){$('membership').open=true;$('email').focus()}else $('consent').focus();return}
 // Clicking the explicitly labeled download/action button is affirmative local download consent.
 const approved=engine==='cloud'?$('consent').checked:downloading(engine);const requestImage=engine==='cloud'&&approved?studio?.image():null;studio?.stop();
 if(engine==='qwen')stopM2M();else if(engine==='m2m')stopQwen();
 stopSpeech();running=true;controller=new AbortController();const signal=controller.signal;setCat(approved&&engine!=='cloud'?'download':'thinking');if(tool==='chat')pendingTurn=value;
 message(approved&&engine!=='cloud'?'downloading':'thinking');setOutput('');$('progress').hidden=!approved||engine==='cloud';$('progress').value=0;updateControls();renderHistory();
 try{let answer,kind='aiResult';
 if(engine==='browser'){answer=await invokeModel({api:translate?globalThis.Translator:globalThis.LanguageModel,source,target,translator:translate,status:was,approved,input:translate?value:getPrompt(value),signal,onProgress:p=>{$('progress').value=p}});if(was==='same')kind='localResult'}
 else if(engine==='qwen'){answer=await qwenGenerate({prompt:qwenPrompt({tool,source,target,input:value,history}),approved,signal,onProgress:p=>{$('progress').value=p},onReady:()=>{$('progress').hidden=true;setCat('thinking');message('thinking');renderHistory()}})}
 else if(engine==='m2m'){answer=await translateM2M({input:value,source,target,approved,signal,onProgress:p=>{$('progress').value=p},onReady:()=>{$('progress').hidden=true;setCat('thinking');message('thinking');renderHistory()}});if(source===target)kind='localResult'}
 else if(engine==='cloud'){const result=await cloudGenerate({token:session.access_token,tool,source,target,input:value,history,signal,image:requestImage,imageConsent:!!requestImage});answer=result.answer;kind='cloudResult';$('quota').textContent=(result.tier||'free').toUpperCase()+' · '+result.remaining+' / '+(result.tier==='pro'?25:5);if(accountState)accountState={...accountState,remaining:result.remaining,tier:result.tier};}
 if(signal.aborted)return;
 setOutput(answer,kind,target);storeTurn(value,answer);setCat('done');if(studio?.autoRead())readAloud(answer,target);message(['qwen','m2m'].includes(engine)&&!translationLooksLikeTarget(answer,target)?(translate?'translationMismatch':'unsupportedLanguage'):'done');
 }catch(e){setCat('idle');if(signal.aborted){message('cancel')}else if(engine==='cloud'){const key=['USER_LIMIT','GLOBAL_LIMIT','PROVIDER_LIMIT'].includes(e.message)?'limit':e.message==='AUTH_REQUIRED'?'authRequired':'cloudError';if(key==='authRequired'){session=null;accountState=null;$('accountMessage').textContent=T.authRequired;accountUI()}else refreshAccount();message(key)}else message(engine==='qwen'?'qwenError':'error')}finally{running=false;controller=null;pendingTurn='';$('progress').hidden=true;$('consent').checked=false;if($('imageConsent'))$('imageConsent').checked=false;updateControls();renderHistory();refresh()}
}
async function loginAction(register){if(authBusy||running)return;const email=$('email').value.trim(),password=$('password').value;if(!email||!email.includes('@')||password.length<12){$('accountMessage').textContent=T.authFail;return}authBusy=true;accountUI();$('accountMessage').textContent=T.checking;
 try{const response=await (register?signUp(email,password):signIn(email,password));if(response.access_token&&response.user?.email_confirmed_at){session={access_token:response.access_token};accountState=null;await refreshAccount();if(session&&accountState)$('accountMessage').textContent=T.loggedIn;$('email').value=''}else if(register){$('accountMessage').textContent=T.verifyEmail}else{$('accountMessage').textContent=T.authFail}}catch{$('accountMessage').textContent=T.authFail}finally{$('password').value='';authBusy=false;updateControls();refreshCloud()}}
$('ui').addEventListener('change',()=>{if(running)return;lang=uiLang($('ui').value);const url=new URL(location.href);url.searchParams.set('lang',lang);try{window.history.replaceState(null,'',url)}catch{}ui();updateCounter();refresh()});
$('engine').addEventListener('change',()=>changeEngine($('engine').value));
for(const id of ['source','target'])$(id).addEventListener('change',()=>{$('consent').checked=false;if($('imageConsent'))$('imageConsent').checked=false;renderQualityLanguage();refresh()});
$('qualityLanguage')?.addEventListener('input',()=>{if(!running)renderQualityLanguage()});
$('qualitySwap')?.addEventListener('click',()=>{if(running||tool!=='translate')return;const src=$('source').value,dst=$('target').value;$('source').value=dst;$('target').value=src;$('consent').checked=false;$('imageConsent').checked=false;renderQualityLanguage();refresh()});
$('qualityCloudUse')?.addEventListener('click',()=>{if(running||!cloud.configured)return;if(!Object.hasOwn(AI_TOOLS,tool))selectTool('chat');changeEngine('cloud');if(!session){$('membership').open=true;$('email').focus()}else $('input').focus()});
$('qualityCloudRetry')?.addEventListener('click',async()=>{if(!running){await refreshCloud();if(session)await refreshAccount()}});
$('qualityQuotaRefresh')?.addEventListener('click',refreshAccount);
$('consent').addEventListener('change',updateControls);
$('input').addEventListener('input',()=>{$('consent').checked=false;updateControls()});
$('input').addEventListener('keydown',e=>{if(!e.isComposing&&((tool==='chat'&&!e.shiftKey)||e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!$('run').disabled&&!$('run').hidden){e.preventDefault();if(downloading(selectedEngine())){message('downloadNotice');$('run').focus();return}run()}});
$('clear').addEventListener('click',()=>{stopSpeech();studio?.clear();$('input').value='';setOutput('');updateCounter();message('');updateControls();$('input').focus()});
$('example').addEventListener('click',()=>{$('input').value=tool==='json'?'{"project":"NOVA ROW","languages":12,"tools":11}':tool==='translate'?phraseExample(lang):examples[lang];$('source').value=lang;if(tool==='translate')$('target').value=lang==='en'?'ar':'en';updateCounter();$('consent').checked=false;refresh();$('input').focus()});
$('run').addEventListener('click',run);$('local').addEventListener('click',()=>{if(mode==='cloud'){changeEngine('auto');return}if(Object.hasOwn(AI_TOOLS,tool))changeEngine('local');runLocal(true)});$('cancel').addEventListener('click',()=>controller?.abort());
$('copy').addEventListener('click',()=>copy($('output').value));$('prompt').addEventListener('click',()=>{const value=inputValue();if(value){try{copy(getPrompt(value),'prompt','')}catch{message('error')}}});
$('download').addEventListener('click',()=>saveText($('output').value,'nova-row-'+tool+'.txt'));
$('speak').addEventListener('click',()=>readAloud($('output').value,lastLang||lang));
$('exportChat').addEventListener('click',()=>saveText(chatExport(history),'nova-row-conversation.txt'));
$('clearHistory').addEventListener('click',()=>{stopSpeech();history=[];pendingTurn='';renderHistory();setOutput('');$('input').value='';updateCounter();setCat('idle');message('');updateControls();$('input').focus()});
$('companion').addEventListener('click',()=>{if(running)return;selectTool('chat');changeEngine('auto');$('input').focus()});
for(const button of $('quick').querySelectorAll('button'))button.addEventListener('click',()=>{selectTool(button.dataset.quick);changeEngine('auto');$('input').focus()});
$('attach').addEventListener('click',()=>$('file').click());
$('search').addEventListener('click',()=>{const value=inputValue();if(value){try{window.open(searchURL(value),'_blank','noopener,noreferrer')}catch{message('error')}}});
$('proInterest').addEventListener('click',interestAction);$('login').addEventListener('click',()=>loginAction(false));$('signup').addEventListener('click',()=>loginAction(true));
$('logout').addEventListener('click',async()=>{if(!session||authBusy)return;const token=session.access_token;session=null;accountState=null;$('accountMessage').textContent='';$('quota').textContent='';$('consent').checked=false;history=[];renderHistory();setOutput('');updateControls();try{await signOut(token)}catch{}});
// Never retain auth credentials in browser storage or URL fragments.
if(location.hash.includes('access_token=')||location.hash.includes('refresh_token=')){const url=new URL(location.href);url.hash='';try{window.history.replaceState(null,'',url)}catch{}}
ui();updateCounter();refresh();refreshCloud();
studio=setupStudio({getState:()=>({lang,source:$('source').value,running,cloudMode:mode==='cloud',cloudConfigured:cloud.configured,hasDraft:!!$('input').value.trim()}),onText:(value,append=false)=>{if(running)return;$('input').value=(append?($('input').value+' '+value).trim():value).slice(0,12000);$('consent').checked=false;updateControls();$('input').focus()},onMessage:text=>{$('message').textContent=text;floating?.sync()},onUpdate:()=>{$('consent').checked=false;updateControls()}});
floating=setupFloatingCompanion({
 getState:()=>({lang,T,running,catState,catText:$('catState').textContent,qwenReady:isQwenReady(),cloudReady:cloud.configured&&!!session,voiceSupported:!!(globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition),listening:!!studio?.listening?.(),lastAnswer:history.at(-1)?.answer||'',message:$('message').textContent}),
 send:async(value,local)=>{if(running)return false;selectTool('chat');changeEngine(local?'local':'qwen');$('source').value=lang;$('target').value=lang;$('input').value=value;updateControls();if(local)runLocal();else await run();return history.at(-1)?.user===value&&!!history.at(-1)?.answer},
 cancel:()=>controller?.abort(),dictate:fn=>studio?.dictate(fn),speak:()=>readAloud(history.at(-1)?.answer||'',lastLang||lang),openCloud:(draft='')=>{if(running)return false;if(draft.trim()&&$('input').value.trim()&&draft.trim()!==$('input').value.trim()&&!window.confirm(qualityLabels(lang).replace))return false;selectTool('chat');changeEngine('cloud');if(draft.trim()){$('input').value=draft.slice(0,3000);$('consent').checked=false;$('imageConsent').checked=false;updateControls()}if(!session){$('membership').open=true;if(cloud.accountEnabled)$('email').focus();else $('input').focus()}else $('input').focus();return true}
});

// A homepage draft is a local, one-use handoff. No request is submitted automatically.
(()=>{
 const url=new URL(location.href);
 const requested=url.searchParams.get('tool');
 if(url.searchParams.get('account')==='1')$('membership').open=true;
 if(!TOOLS.includes(requested))return;
 if(requested!==tool)selectTool(requested);
 if(requested==='translate'){
  const source=url.searchParams.get('source'),target=url.searchParams.get('target');
  if(LANGS.includes(source))$('source').value=source;
  if(LANGS.includes(target))$('target').value=target;
  updateControls();
 }
 if(url.searchParams.get('starter')==='1'&&url.searchParams.get('handoff')!=='1'){
  const sample=starterInput(requested,lang);
  if(sample!==null&&!$('input').value.trim()){
   changeEngine('local');$('source').value=lang;$('target').value=lang;
   $('input').value=sample;$('consent').checked=false;$('imageConsent').checked=false;
   updateCounter();updateControls();
  }
  url.searchParams.delete('starter');try{window.history.replaceState(null,'',url)}catch{}
  return;
 }
 if(url.searchParams.get('handoff')!=='1')return;
 let draft=null;
 try{
  const key='nova-row:homepage-draft:v1',raw=sessionStorage.getItem(key);
  sessionStorage.removeItem(key);
  if(raw)draft=JSON.parse(raw);
 }catch{}
 url.searchParams.delete('handoff');
 try{window.history.replaceState(null,'',url)}catch{}
 const now=Date.now();
 if(draft&&draft.tool===requested&&Number.isFinite(draft.expires)&&draft.expires>=now&&draft.expires<=now+120000&&typeof draft.text==='string'&&draft.text.trim()){
  $('input').value=draft.text.slice(0,3000);
  $('consent').checked=false;
  $('input').dispatchEvent(new Event('input',{bubbles:true}));
 }
})();
