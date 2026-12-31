import {LAB_LIMITS,workerMain,safeScriptJSON,workerSource,parseEvent} from './code-worker-core.mjs';
// This function is embedded in an opaque sandboxed frame with a hash-only script policy.
export function runnerMain(){
 if(window.parent===window||window.origin!=='null')return;
 let channel=null,worker=null,active=null,timer=null,token='',events=0,chars=0;
 const parentOrigin=new URL(location.href).origin;
 const send=m=>{try{channel?.postMessage(m)}catch{}};
 function finish(status,details={}){
  if(!active)return;const id=active;active=null;clearTimeout(timer);timer=null;if(worker){worker.terminate();worker=null}token='';send({kind:'finish',id,status,...details});
 }
 function run(m){
  if(active){send({kind:'finish',id:m.id,status:'busy'});return}
  if(typeof m.id!=='string'||!/^[A-Za-z0-9_-]{1,80}$/.test(m.id)||typeof m.code!=='string'||!m.code.trim()||m.code.length>LAB_LIMITS.code||typeof m.inputText!=='string'||m.inputText.length>LAB_LIMITS.input){send({kind:'finish',id:m.id,status:'invalid'});return}
  let input=null;try{if(m.inputText.trim())input=JSON.parse(m.inputText)}catch{send({kind:'finish',id:m.id,status:'invalid'});return}
  active=m.id;events=0;chars=0;token=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');let url;
  try{url=URL.createObjectURL(new Blob([workerSource(m.code,input,token)],{type:'text/javascript'}));worker=new Worker(url);URL.revokeObjectURL(url);
   worker.onmessage=e=>{if(!active||e.data?.token!==token)return;const v=parseEvent(e.data);if(!v)return;if(v.kind==='complete'){finish(v.error||v.failed?'failed':'done',{passed:v.passed,failed:v.failed});return}events++;chars+=v.text.length;if(events>LAB_LIMITS.events||chars>LAB_LIMITS.total){finish('outputLimit');return}send({kind:'output',id:active,event:v})};
   worker.onerror=e=>{e.preventDefault();finish('failed',{message:String(e.message||'JavaScript error').slice(0,400)})};worker.onmessageerror=()=>finish('failed',{message:'Message decode failure'});
   timer=setTimeout(()=>finish('timeout'),LAB_LIMITS.timeout);send({kind:'started',id:active});
  }catch(e){if(url)URL.revokeObjectURL(url);finish('unavailable',{message:String(e?.message||'Worker unavailable').slice(0,400)})}
 }
 function accept(event){
  if(channel||event.source!==parent||event.origin!==parentOrigin||event.data?.kind!=='nova-code-init'||event.ports?.length!==1)return;
  channel=event.ports[0];channel.onmessage=e=>{const m=e.data;if(m?.kind==='run')run(m);else if(m?.kind==='cancel'&&m.id===active)finish('cancelled')};channel.start();window.removeEventListener('message',accept);send({kind:'ready'});
 }
 window.addEventListener('message',accept);
}
export function runnerScript(){
 return ['"use strict";','const LAB_LIMITS='+JSON.stringify(LAB_LIMITS)+';','const workerMain='+workerMain.toString()+';','const safeScriptJSON='+safeScriptJSON.toString()+';','const workerSource='+workerSource.toString()+';','const parseEvent='+parseEvent.toString()+';','('+runnerMain.toString()+')();'].join('\n')
}
