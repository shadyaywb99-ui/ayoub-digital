import {LANGS,TOOLS,AI_TOOLS,buildPrompt,localStats,extractSummary,formatJSON,cleanText,searchURL,modelStatus,invokeModel} from './hub-core-v4.mjs';
import {UI_LANGS,translations,uiLang,examples} from './hub-i18n-v4.mjs';
const $=id=>document.getElementById(id);
const icon={chat:'✦',translate:'文',write:'✎',email:'✉',summary:'≡',study:'◇',plan:'▤',ideas:'✧',text:'Aa',json:'{ }',research:'⌕'};
let lang=uiLang(new URL(location.href).searchParams.get('lang')||navigator.language),tool='chat',status='unavailable',running=false,controller=null,checkID=0,history=[];
let T=translations[lang],lastKind='',lastLang='';
const languageName=(code,locale)=>{try{return new Intl.DisplayNames([locale],{type:'language',fallback:'code'}).of(code)||code}catch{return code}};
function fill(select,codes,locale,value,native=false){select.replaceChildren();const entries=codes.map(c=>[c,native?languageName(c,c):languageName(c,locale)]);if(!native)entries.sort((a,b)=>a[1].localeCompare(b[1],locale));for(const [code,name] of entries){const opt=document.createElement('option');opt.value=code;opt.textContent=native?name:name+' ('+code+')';select.append(opt)}select.value=codes.includes(value)?value:'en';}
function message(key){$('message').textContent=key?T[key]||key:'';}
function setOutput(value,kind='',source=''){$('output').value=value;lastKind=kind;lastLang=source;$('kind').textContent=kind?(T[kind]+(source?' · '+languageName(source,lang):'')):'';$('copy').disabled=!value;$('download').disabled=!value;}
function ui(){
 T=translations[lang];document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';document.title='NOVA ROW AI Hub — '+T.title;
 for(const el of document.querySelectorAll('[data-t]'))el.textContent=T[el.dataset.t];
 const oldSource=$('source').value||lang,oldTarget=$('target').value||lang;
 fill($('ui'),UI_LANGS,lang,lang,true);fill($('source'),LANGS,lang,oldSource);fill($('target'),LANGS,lang,oldTarget);
 $('source').setAttribute('aria-label',T.source);$('target').setAttribute('aria-label',T.target);$('ui').setAttribute('aria-label',languageName(lang,lang)+' / Interface language');
 const nav=$('nav');nav.replaceChildren();for(const id of TOOLS){const b=document.createElement('button');b.type='button';b.className='nav-button';b.dataset.tool=id;b.disabled=running;b.setAttribute('aria-current',String(id===tool));const i=document.createElement('span');i.className='nav-icon';i.setAttribute('aria-hidden','true');i.textContent=icon[id];const label=document.createElement('span');label.textContent=T[id];b.append(i,label);b.addEventListener('click',()=>selectTool(id));nav.append(b)}
 $('languageCount').textContent='12 UI · '+LANGS.length+' BCP 47';
 document.querySelector('.top-actions>a').href='global-v3.html?lang='+(['ar','en','fr','de','es','tr'].includes(lang)?lang:'en');
 $('activeIcon').textContent=icon[tool];$('activeTitle').textContent=T[tool];$('input').placeholder=T.input;$('output').placeholder=T.output;
 $('kind').textContent=lastKind?T[lastKind]+(lastLang?' · '+languageName(lastLang,lang):''):'';
 updateControls();renderHistory();showStatus();
}
function updateCounter(){$('counter').textContent=new Intl.NumberFormat(lang).format($('input').value.length)+' / '+new Intl.NumberFormat(lang).format(12000);}
function showStatus(){const badge=$('status');badge.className='availability';badge.hidden=tool==='research';if(!Object.hasOwn(AI_TOOLS,tool)){badge.textContent=T.localResult;badge.classList.add('ready');return}
 if(status==='same'){badge.textContent=T.localResult;badge.classList.add('ready')}
 else if(status==='available'){badge.textContent=T.ready;badge.classList.add('ready')}
 else if(status==='downloadable'||status==='downloading'){badge.textContent=T.downloadable;badge.classList.add('warn')}
 else if(status==='checking'){badge.textContent=T.checking}
 else{badge.textContent=T.unavailable;badge.classList.add('warn')}}
function updateControls(){
 const ai=Object.hasOwn(AI_TOOLS,tool),research=tool==='research',modelReady=['available','same'].includes(status)||['downloadable','downloading'].includes(status)&&$('consent').checked;
 $('targetWrap').hidden=!ai;$('selectors').hidden=research||tool==='json';$('consentWrap').hidden=!ai||!['downloadable','downloading'].includes(status);$('manual').hidden=!ai;$('research').hidden=!research;
 $('run').hidden=research;$('run').disabled=running||(ai&&!modelReady);$('run').textContent=T.run;
 $('local').hidden=!['summary','text'].includes(tool);$('local').textContent=tool==='text'?T.cleanup:T.summary+' · '+T.localResult;
 $('local').disabled=running;$('cancel').hidden=!running;
 $('input').disabled=running;$('example').disabled=running;$('clear').disabled=running;$('prompt').disabled=running;$('ui').disabled=running;$('source').disabled=running;$('target').disabled=running;$('consent').disabled=running;
 for(const b of $('nav').querySelectorAll('button'))b.disabled=running;
 $('historySection').hidden=tool!=='chat';$('clearHistory').disabled=running||!history.length;
}
async function refresh(){const id=++checkID;status='checking';showStatus();updateControls();if(!Object.hasOwn(AI_TOOLS,tool)){status='local';showStatus();updateControls();return}
 const isTranslation=tool==='translate';const result=await modelStatus(isTranslation?globalThis.Translator:globalThis.LanguageModel,$('source').value,$('target').value,isTranslation);
 if(id!==checkID)return;status=result;showStatus();updateControls();}
function selectTool(id){if(running||!TOOLS.includes(id))return;tool=id;lastKind='';lastLang='';setOutput('');message('');$('consent').checked=false;ui();refresh();}
function renderHistory(){const el=$('history');el.replaceChildren();for(const turn of history.slice(-6)){const item=document.createElement('div');item.className='turn';const user=document.createElement('strong');user.textContent=T.input;const p=document.createElement('p');p.dir='auto';p.textContent=turn.user;const reply=document.createElement('strong');reply.textContent=T.output;const a=document.createElement('p');a.dir='auto';a.textContent=turn.answer;item.append(user,p,reply,a);el.append(item)}$('clearHistory').disabled=running||!history.length;}
async function copy(value,kind=lastKind,source=lastLang){try{await navigator.clipboard.writeText(value);message('copied')}catch{message('copyFail');setOutput(value,kind,source);$('output').select()}}
function inputValue(){const value=$('input').value;if(!value.trim()){message('noInput');$('input').focus();return ''}return value}
function getPrompt(value){return buildPrompt({tool,source:$('source').value,target:$('target').value,input:value,history})}
function runLocal(clean=false){const value=inputValue();if(!value)return;message('');try{
 if(tool==='summary'){setOutput(extractSummary(value,$('source').value),'localResult',$('source').value)}
 else if(tool==='text'){const stats=localStats(value,$('source').value);setOutput(clean?cleanText(value):['words','characters','sentences','lines'].map(k=>T[k]+': '+new Intl.NumberFormat(lang).format(stats[k])).join('\n'),'localResult')}
 else if(tool==='json'){setOutput(formatJSON(value),'localResult')}
 message('done');
 }catch{message(tool==='json'?'jsonError':'error')}}
async function run(){
 if(running)return;if(!Object.hasOwn(AI_TOOLS,tool)){runLocal();return}
 const value=inputValue();if(!value)return;const translate=tool==='translate',source=$('source').value,target=$('target').value,was=status;
 const prompt=translate?value:getPrompt(value);
 running=true;controller=new AbortController();const signal=controller.signal;message('checking');setOutput('');$('progress').hidden=was==='available'||was==='same';$('progress').value=0;updateControls();
 try{const answer=await invokeModel({api:translate?globalThis.Translator:globalThis.LanguageModel,source,target,translator:translate,status:was,approved:$('consent').checked,input:prompt,signal,onProgress:p=>{$('progress').value=p}});
 if(signal.aborted)return;
 setOutput(answer,was==='same'?'localResult':'aiResult',target);
 if(tool==='chat'){history.push({user:value,answer});history=history.slice(-6);renderHistory();$('input').value='';updateCounter()}
 message('done');
 }catch(e){if(!signal.aborted)message('error');else message('cancel')}finally{running=false;controller=null;$('progress').hidden=true;$('consent').checked=false;updateControls();refresh();}
}
$('ui').addEventListener('change',()=>{if(running)return;lang=uiLang($('ui').value);const url=new URL(location.href);url.searchParams.set('lang',lang);historyReplace(url);ui();updateCounter();refresh()});
function historyReplace(url){try{window.history.replaceState(null,'',url)}catch{}}
for(const id of ['source','target'])$(id).addEventListener('change',()=>{$('consent').checked=false;refresh()});
$('consent').addEventListener('change',updateControls);
$('input').addEventListener('input',updateCounter);
$('input').addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!$('run').disabled&&!$('run').hidden){e.preventDefault();run()}});
$('clear').addEventListener('click',()=>{$('input').value='';setOutput('');updateCounter();message('');$('input').focus()});
$('example').addEventListener('click',()=>{$('input').value=tool==='json'?'{"project":"NOVA ROW","languages":12,"tools":11}':examples[lang];$('source').value=lang;updateCounter();$('consent').checked=false;refresh();$('input').focus()});
$('run').addEventListener('click',run);$('local').addEventListener('click',()=>runLocal(true));$('cancel').addEventListener('click',()=>controller?.abort());
$('copy').addEventListener('click',()=>copy($('output').value));
$('prompt').addEventListener('click',()=>{const value=inputValue();if(value){try{copy(getPrompt(value),'prompt','')}catch{message('error')}}});
$('download').addEventListener('click',()=>{const value=$('output').value;if(!value)return;const url=URL.createObjectURL(new Blob([value],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='nova-row-'+tool+'.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)});
$('clearHistory').addEventListener('click',()=>{history=[];renderHistory();setOutput('');message('done')});
$('search').addEventListener('click',()=>{const value=inputValue();if(value){try{window.open(searchURL(value),'_blank','noopener,noreferrer')}catch{message('error')}}});
ui();updateCounter();refresh();
