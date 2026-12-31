export const LAB_LIMITS=Object.freeze({code:20000,input:16000,timeout:2500,events:80,text:1600,total:30000,tests:30});
// The worker has no DOM, no account context, and inherits the opaque sandbox's CSP.
// These helpers provide useful test output, not adversarial proof of correctness.
export function workerMain(userFn,input,token){
 const send=self.postMessage.bind(self), limits={events:80,text:1600,total:30000,tests:30};
 let events=0,total=0,passed=0,failed=0;const jobs=[];
 function safe(v,depth=0,seen=new WeakSet()){
  if(v===null)return null;if(typeof v==='undefined')return '[undefined]';if(typeof v==='bigint')return String(v)+'n';if(typeof v==='string')return v.slice(0,800);if(typeof v==='number'||typeof v==='boolean')return v;if(typeof v==='symbol'||typeof v==='function')return '['+typeof v+']';
  if(depth>4)return '[depth limit]';if(seen.has(v))return '[circular]';seen.add(v);
  try{if(v instanceof Error)return {name:String(v.name).slice(0,80),message:String(v.message).slice(0,500)};if(Array.isArray(v))return v.slice(0,25).map(x=>safe(x,depth+1,seen));const o=Object.create(null);for(const k of Object.keys(v).slice(0,20)){try{o[k.slice(0,80)]=safe(v[k],depth+1,seen)}catch{o[k.slice(0,80)]='[unreadable]'}}return o}catch{return '[unserializable]'}
 }
 function format(v){try{if(typeof v==='string')return v.slice(0,limits.text);const s=JSON.stringify(safe(v));return String(s??'[undefined]').slice(0,limits.text)}catch{return '[unserializable]'}}
 function event(kind,text){text=String(text).slice(0,limits.text);if(events>=limits.events||total+text.length>limits.total)return;events++;total+=text.length;send({token,kind,text});}
 const logger=Object.freeze({log:(...v)=>event('log',v.map(format).join(' ')),info:(...v)=>event('log',v.map(format).join(' ')),warn:(...v)=>event('warn',v.map(format).join(' ')),error:(...v)=>event('error',v.map(format).join(' ')),table:v=>event('log',format(v))});
 function equal(a,b,depth=0,seen=new WeakMap()){
  if(Object.is(a,b))return true;if(depth>30||!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  if(seen.has(a))return seen.get(a)===b;seen.set(a,b);const ka=Object.keys(a).sort(),kb=Object.keys(b).sort();return ka.length===kb.length&&ka.every((k,i)=>k===kb[i]&&equal(a[k],b[k],depth+1,seen));
 }
 const fail=(m)=>{throw new Error(String(m||'Assertion failed').slice(0,500))};
 const assert=Object.freeze({ok:(v,m)=>{if(!v)fail(m||'Expected truthy value')},equal:(a,b,m)=>{if(!Object.is(a,b))fail(m||'Expected '+format(b)+', received '+format(a))},deepEqual:(a,b,m)=>{if(!equal(a,b))fail(m||'Expected '+format(b)+', received '+format(a))},throws:(fn,m)=>{let thrown=false;try{fn()}catch{thrown=true}if(!thrown)fail(m||'Expected function to throw')}});
 function test(name,fn){if(jobs.length>=limits.tests)throw new Error('Test limit reached');const title=String(name).slice(0,100);const p=Promise.resolve().then(()=>{if(typeof fn!=='function')throw new Error('Test callback required');return fn()}).then(()=>{passed++;event('pass',title)},e=>{failed++;event('fail',title+': '+format(e))});jobs.push(p);return p;}
 // Defense-in-depth: common high-risk APIs are hidden; the actual security boundary
 // is the opaque-origin iframe, worker isolation and its strict CSP.
 for(const k of ['Worker','SharedWorker','BroadcastChannel','WebSocket','EventSource','XMLHttpRequest','importScripts'])try{Object.defineProperty(self,k,{value:undefined,configurable:false,writable:false})}catch{}
 (async()=>{try{const result=await userFn(input,logger,assert,test);await Promise.all(jobs);if(result!==undefined)event('result',format(result));send({token,kind:'complete',passed,failed})}catch(e){event('error',format(e));send({token,kind:'complete',passed,failed,error:true})}})();
}
export function normalizeRun(code,inputText){
 if(typeof code!=='string'||!code.trim()||code.length>LAB_LIMITS.code)throw Error('CODE_LIMIT');
 if(typeof inputText!=='string'||inputText.length>LAB_LIMITS.input)throw Error('INPUT_LIMIT');
 let input=null;if(inputText.trim())try{input=JSON.parse(inputText)}catch{throw Error('INVALID_JSON')}
 return {code,input};
}
export function safeScriptJSON(value){return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));}
export function workerSource(code,input,token){
 if(typeof code!=='string'||code.length>LAB_LIMITS.code||typeof token!=='string'||!/^[a-f0-9]{32}$/.test(token))throw Error('INVALID_RUN');
 return '"use strict";\nconst __novaUserFn=async function(input,console,assert,test){\n'+code+'\n};\n('+workerMain.toString()+')(__novaUserFn,'+'JSON.parse('+safeScriptJSON(JSON.stringify(input))+')'+','+safeScriptJSON(token)+');';
}
export function parseEvent(event){
 if(!event||typeof event!=='object')return null;
 if(['log','warn','error','pass','fail','result'].includes(event.kind)&&typeof event.text==='string')return {kind:event.kind,text:event.text.slice(0,LAB_LIMITS.text)};
 if(event.kind==='complete'&&Number.isInteger(event.passed)&&Number.isInteger(event.failed)&&event.passed>=0&&event.failed>=0&&event.passed+event.failed<=LAB_LIMITS.tests)return {kind:'complete',passed:event.passed,failed:event.failed,error:event.error===true};
 return null;
}
