import {LANGS,TOOLS,AI_TOOLS,buildPrompt,localStats,extractSummary,formatJSON,cleanText,searchURL,modelStatus,invokeModel} from './hub-core-v4.mjs';
import {UI_LANGS,translations,uiLang,examples} from './hub-i18n-v4.mjs';
import {extra,localDraft,phraseExample} from './hub-local-v5.mjs?v=5.1';
import {cloudStatus,signIn,signUp,signOut,cloudGenerate} from './hub-cloud-v5.mjs';
import {isQwenReady,qwenGenerate,stopQwen,qwenPrompt,translationLooksLikeTarget} from './hub-qwen-v5.mjs?v=5.1';
import {m2mReady,translateM2M,stopM2M,supportsM2M} from './hub-m2m-v5.mjs';
const $=id=>document.getElementById(id);
const icon={chat:'✦',translate:'文',write:'✎',email:'✉',summary:'≡',study:'◇',plan:'▤',ideas:'✧',text:'Aa',json:'{ }',research:'⌕'};
let lang=uiLang(new URL(location.href).searchParams.get('lang')||navigator.language),tool='chat',status='unavailable',running=false,controller=null,checkID=0,history=[],mode='auto',cloud={configured:false,reachable:false},session=null,authBusy=false;
let T={...translations[lang],...extra[lang]},lastKind='',lastLang='';
const languageName=(code,locale)=>{try{return new Intl.DisplayNames([locale],{type:'language',fallback:'code'}).of(code)||code}catch{return code}};
function fill(select,codes,locale,value,native=false){select.replaceChildren();const entries=codes.map(c=>[c,native?languageName(c,c):languageName(c,locale)]);if(!native)entries.sort((a,b)=>a[1].localeCompare(b[1],locale));for(const [code,name] of entries){const opt=document.createElement('option');opt.value=code;opt.textContent=native?name:name+' ('+code+')';select.append(opt)}select.value=codes.includes(value)?value:'en'}
function message(key){$('message').textContent=key?T[key]||key:''}
function setOutput(value,kind='',source=''){$('output').value=value;lastKind=kind;lastLang=source;$('kind').textContent=kind?(T[kind]+(source?' · '+languageName(source,lang):'')):'';$('copy').disabled=!value;$('download').disabled=!value}
function selectedEngine(){if(!Object.hasOwn(AI_TOOLS,tool))return 'local';if(mode==='auto')return ['available','same'].includes(status)?'browser':'local';return mode}
function ui(){
 T={...translations[lang],...extra[lang]};document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';document.title='NOVA ROW AI Hub — '+T.title;
 for(const el of document.querySelectorAll('[data-t]'))el.textContent=T[el.dataset.t];
 const oldSource=$('source').value||lang,oldTarget=$('target').value||lang;
 fill($('ui'),UI_LANGS,lang,lang,true);fill($('source'),LANGS,lang,oldSource);fill($('target'),LANGS,lang,oldTarget);
 $('source').setAttribute('aria-label',T.source);$('target').setAttribute('aria-label',T.target);$('ui').setAttribute('aria-label',languageName(lang,lang)+' / Interface language');
 $('engine').replaceChildren();for(const [v,k] of [['auto','autoMode'],['local','localMode'],['browser','browserMode'],['qwen','qwenMode'],...(tool==='translate'?[['m2m','m2mMode']]:[]),['cloud','cloudMode']]){const opt=document.createElement('option');opt.value=v;opt.textContent=T[k];$('engine').append(opt)}$('engine').value=mode;$('engine').setAttribute('aria-label',T.engine);
 const nav=$('nav');nav.replaceChildren();for(const id of TOOLS){const b=document.createElement('button');b.type='button';b.className='nav-button';b.dataset.tool=id;b.disabled=running;b.setAttribute('aria-current',String(id===tool));const i=document.createElement('span');i.className='nav-icon';i.setAttribute('aria-hidden','true');i.textContent=icon[id];const label=document.createElement('span');label.textContent=T[id];b.append(i,label);b.addEventListener('click',()=>selectTool(id));nav.append(b)}
 $('languageCount').textContent='12 UI · '+LANGS.length+' BCP 47';document.querySelector('.top-actions>a').href='global-v3.html?lang='+(['ar','en','fr','de','es','tr'].includes(lang)?lang:'en');
 $('activeIcon').textContent=icon[tool];$('activeTitle').textContent=T[tool];$('input').placeholder=T.input;$('output').placeholder=T.output;
 $('kind').textContent=lastKind?T[lastKind]+(lastLang?' · '+languageName(lastLang,lang):''):'';
 updateControls();renderHistory();showStatus()
}
function updateCounter(){$('counter').textContent=new Intl.NumberFormat(lang).format($('input').value.length)+' / '+new Intl.NumberFormat(lang).format(12000)}
function showStatus(){const badge=$('status'),engine=selectedEngine();badge.className='availability';badge.hidden=tool==='research';let key='localResult',ready=true;
 if(engine==='browser'){key=status==='same'?'localResult':status==='available'?'ready':status==='checking'?'checking':['downloadable','downloading'].includes(status)?'downloadable':'unavailable';ready=['available','same'].includes(status)}
 if(engine==='cloud'){key=cloud.configured?'cloudReady':'cloudPending';ready=cloud.configured}
 if(engine==='qwen'){key=isQwenReady()?'qwenReady':'downloadable';ready=isQwenReady()}
 if(engine==='m2m'){const pair=supportsM2M($('source').value,$('target').value);key=!pair?'unavailable':m2mReady()?'m2mReady':'downloadable';ready=pair&&m2mReady()}
 badge.textContent=T[key];badge.classList.add(ready?'ready':'warn')
}
function accountUI(){const active=mode==='cloud';$('accountPanel').hidden=!active;$('accountForm').hidden=!!session;$('logout').hidden=!session;$('login').disabled=authBusy||running;$('signup').disabled=authBusy||running;$('logout').disabled=authBusy||running;$('email').disabled=authBusy||running;$('password').disabled=authBusy||running;if(session)$('accountMessage').textContent=T.loggedIn;else if(!authBusy&&$('accountMessage').textContent===T.loggedIn)$('accountMessage').textContent=''}
function updateControls(){
 const ai=Object.hasOwn(AI_TOOLS,tool),research=tool==='research',engine=selectedEngine(),nativeReady=['available','same'].includes(status)||['downloadable','downloading'].includes(status)&&$('consent').checked;
 $('targetWrap').hidden=!ai;$('selectors').hidden=research||tool==='json';$('enginePanel').hidden=!ai;$('engine').disabled=running;
 const consentNeeded=engine==='cloud'||engine==='qwen'&&!isQwenReady()||engine==='m2m'&&!m2mReady()||engine==='browser'&&['downloadable','downloading'].includes(status);
 $('consentWrap').hidden=!consentNeeded;$('consentText').textContent=engine==='cloud'?T.cloudConsent:engine==='qwen'?T.downloadModel:engine==='m2m'?T.m2mConsent:T.consent;
 $('manual').hidden=!ai;$('research').hidden=!research;
 $('run').hidden=research;$('run').disabled=running||engine==='browser'&&!nativeReady||engine==='qwen'&&!isQwenReady()&&!$('consent').checked||engine==='m2m'&&(!supportsM2M($('source').value,$('target').value)||!m2mReady()&&!$('consent').checked)||engine==='cloud'&&(!cloud.configured||!session||!$('consent').checked);
 $('run').textContent=T.run+' · '+T[engine==='local'?'localMode':engine==='cloud'?'cloudMode':engine==='qwen'?'qwenMode':engine==='m2m'?'m2mMode':'browserMode'];
 $('local').hidden=!(ai&&engine!=='local'||tool==='text');$('local').textContent=tool==='text'?T.cleanup:T.localMode;
 $('local').disabled=running;$('cancel').hidden=!running;
 $('engineHint').textContent=engine==='qwen'?T.modelWarn:engine==='m2m'?T.m2mNotice:engine==='cloud'?(cloud.configured?T.cloudNotice:T.cloudPending+' · '+T.cloudNotice):engine==='local'?(tool==='translate'?T.phraseOnly:T.localGuide):'';
 document.querySelector('.privacy p').textContent=engine==='cloud'?T.cloudNotice:T.modelPrivacy;
 $('input').disabled=running;$('example').disabled=running;$('clear').disabled=running;$('prompt').disabled=running;$('ui').disabled=running;$('source').disabled=running;$('target').disabled=running;$('consent').disabled=running;
 for(const b of $('nav').querySelectorAll('button'))b.disabled=running;
 $('historySection').hidden=tool!=='chat';$('clearHistory').disabled=running||!history.length;accountUI();showStatus()
}
async function refresh(){const id=++checkID;status='checking';updateControls();if(!Object.hasOwn(AI_TOOLS,tool)){status='local';updateControls();return}
 const isTranslation=tool==='translate';const result=await modelStatus(isTranslation?globalThis.Translator:globalThis.LanguageModel,$('source').value,$('target').value,isTranslation);
 if(id!==checkID)return;status=result;updateControls()}
async function refreshCloud(){cloud=await cloudStatus();updateControls()}
function selectTool(id){if(running||!TOOLS.includes(id))return;tool=id;if(tool!=='translate'&&mode==='m2m'){mode='auto';stopM2M()}lastKind='';lastLang='';setOutput('');message('');$('consent').checked=false;ui();refresh()}
function renderHistory(){const el=$('history');el.replaceChildren();for(const turn of history.slice(-6)){const item=document.createElement('div');item.className='turn';const user=document.createElement('strong');user.textContent=T.input;const p=document.createElement('p');p.dir='auto';p.textContent=turn.user;const reply=document.createElement('strong');reply.textContent=T.output;const a=document.createElement('p');a.dir='auto';a.textContent=turn.answer;item.append(user,p,reply,a);el.append(item)}$('clearHistory').disabled=running||!history.length}
async function copy(value,kind=lastKind,source=lastLang){try{await navigator.clipboard.writeText(value);message('copied')}catch{message('copyFail');setOutput(value,kind,source);$('output').select()}}
function inputValue(){const value=$('input').value;if(!value.trim()){message('noInput');$('input').focus();return ''}return value}
function getPrompt(value){return buildPrompt({tool,source:$('source').value,target:$('target').value,input:value,history})}
function storeTurn(value,answer){if(tool==='chat'){history.push({user:value,answer});history=history.slice(-6);renderHistory();$('input').value='';updateCounter()}}
function runLocal(clean=false){const value=inputValue();if(!value)return;message('');try{
 let answer,source='';
 if(Object.hasOwn(AI_TOOLS,tool)){source=tool==='summary'?$('source').value:tool==='translate'?$('target').value:'';answer=localDraft({tool,input:value,source:$('source').value,target:$('target').value,locale:lang});if(answer===null){setOutput('');message('phraseOnly');return}}
 else if(tool==='text'){const stats=localStats(value,$('source').value);answer=clean?cleanText(value):['words','characters','sentences','lines'].map(k=>T[k]+': '+new Intl.NumberFormat(lang).format(stats[k])).join('\n')}
 else if(tool==='json')answer=formatJSON(value);
 else return;
 setOutput(answer,'localResult',source);storeTurn(value,answer);message('done');
 }catch{message(tool==='json'?'jsonError':'error')}}
async function run(){
 if(running)return;const engine=selectedEngine();if(engine==='local'){runLocal();return}
 const value=inputValue();if(!value)return;const translate=tool==='translate',source=$('source').value,target=$('target').value,was=status;
 if(engine==='m2m'&&value.length>1500){message('inputM2M');return}
 if(['qwen','cloud'].includes(engine)&&value.length>3000){message('inputTooLong');return}
 if(engine==='cloud'&&(!session||!cloud.configured||!$('consent').checked)){message(session?'cloudError':'authRequired');return}
 running=true;controller=new AbortController();const signal=controller.signal;message('checking');setOutput('');$('progress').hidden=engine==='cloud'||engine==='browser'&&['available','same'].includes(was);$('progress').value=0;updateControls();
 try{let answer,kind='aiResult';
 if(engine==='browser'){answer=await invokeModel({api:translate?globalThis.Translator:globalThis.LanguageModel,source,target,translator:translate,status:was,approved:$('consent').checked,input:translate?value:getPrompt(value),signal,onProgress:p=>{$('progress').value=p}});if(was==='same')kind='localResult'}
 else if(engine==='qwen'){answer=await qwenGenerate({prompt:qwenPrompt({tool,source,target,input:value,history}),approved:$('consent').checked,signal,onProgress:p=>{$('progress').value=p},onReady:()=>{$('progress').hidden=true;message('qwenReady')}})}
 else if(engine==='m2m'){answer=await translateM2M({input:value,source,target,approved:$('consent').checked,signal,onProgress:p=>{$('progress').value=p},onReady:()=>{$('progress').hidden=true;message('m2mReady')}});if(source===target)kind='localResult'}
 else if(engine==='cloud'){const result=await cloudGenerate({token:session.access_token,tool,source,target,input:value,history,signal});answer=result.answer;kind='cloudResult';$('quota').textContent=(result.tier||'free').toUpperCase()+' · '+result.remaining+' / '+(result.tier==='pro'?25:5)}
 if(signal.aborted)return;
 setOutput(answer,kind,target);storeTurn(value,answer);message(translate&&['qwen','m2m'].includes(engine)&&!translationLooksLikeTarget(answer,target)?'translationMismatch':'done');
 }catch(e){if(signal.aborted){message('cancel')}else if(engine==='cloud'){const key=['USER_LIMIT','GLOBAL_LIMIT','PROVIDER_LIMIT'].includes(e.message)?'limit':e.message==='AUTH_REQUIRED'?'authRequired':'cloudError';if(key==='authRequired'){session=null;accountUI()}message(key)}else message(engine==='qwen'?'qwenError':'error')}finally{running=false;controller=null;$('progress').hidden=true;$('consent').checked=false;updateControls();refresh()}
}
async function loginAction(register){if(authBusy||running)return;const email=$('email').value.trim(),password=$('password').value;if(!email||!email.includes('@')||password.length<12){$('accountMessage').textContent=T.authFail;return}authBusy=true;accountUI();$('accountMessage').textContent=T.checking;
 try{const response=await (register?signUp(email,password):signIn(email,password));if(response.access_token&&response.user?.email_confirmed_at){session={access_token:response.access_token};$('accountMessage').textContent=T.loggedIn;$('email').value=''}else if(register){$('accountMessage').textContent=T.verifyEmail}else{$('accountMessage').textContent=T.authFail}}catch{$('accountMessage').textContent=T.authFail}finally{$('password').value='';authBusy=false;updateControls();refreshCloud()}}
$('ui').addEventListener('change',()=>{if(running)return;lang=uiLang($('ui').value);const url=new URL(location.href);url.searchParams.set('lang',lang);try{window.history.replaceState(null,'',url)}catch{}ui();updateCounter();refresh()});
$('engine').addEventListener('change',()=>{mode=$('engine').value;if(mode==='m2m')stopQwen();else if(mode==='qwen')stopM2M();$('consent').checked=false;message('');updateControls();if(mode==='cloud')refreshCloud()});
for(const id of ['source','target'])$(id).addEventListener('change',()=>{$('consent').checked=false;refresh()});
$('consent').addEventListener('change',updateControls);
$('input').addEventListener('input',updateCounter);
$('input').addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!$('run').disabled&&!$('run').hidden){e.preventDefault();run()}});
$('clear').addEventListener('click',()=>{$('input').value='';setOutput('');updateCounter();message('');$('input').focus()});
$('example').addEventListener('click',()=>{$('input').value=tool==='json'?'{"project":"NOVA ROW","languages":12,"tools":11}':tool==='translate'?phraseExample(lang):examples[lang];$('source').value=lang;if(tool==='translate')$('target').value=lang==='en'?'ar':'en';updateCounter();$('consent').checked=false;refresh();$('input').focus()});
$('run').addEventListener('click',run);$('local').addEventListener('click',()=>runLocal(true));$('cancel').addEventListener('click',()=>controller?.abort());
$('copy').addEventListener('click',()=>copy($('output').value));$('prompt').addEventListener('click',()=>{const value=inputValue();if(value){try{copy(getPrompt(value),'prompt','')}catch{message('error')}}});
$('download').addEventListener('click',()=>{const value=$('output').value;if(!value)return;const url=URL.createObjectURL(new Blob([value],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='nova-row-'+tool+'.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)});
$('clearHistory').addEventListener('click',()=>{history=[];renderHistory();setOutput('');message('done')});
$('search').addEventListener('click',()=>{const value=inputValue();if(value){try{window.open(searchURL(value),'_blank','noopener,noreferrer')}catch{message('error')}}});
$('login').addEventListener('click',()=>loginAction(false));$('signup').addEventListener('click',()=>loginAction(true));
$('logout').addEventListener('click',async()=>{if(!session||authBusy)return;const token=session.access_token;session=null;$('accountMessage').textContent='';$('quota').textContent='';$('consent').checked=false;history=[];renderHistory();setOutput('');updateControls();try{await signOut(token)}catch{}});
// Never retain auth credentials in browser storage or URL fragments.
if(location.hash.includes('access_token=')||location.hash.includes('refresh_token=')){const url=new URL(location.href);url.hash='';try{window.history.replaceState(null,'',url)}catch{}}
ui();updateCounter();refresh();refreshCloud();
