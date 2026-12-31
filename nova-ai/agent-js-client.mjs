import {LAB_LIMITS,normalizeRun,parseEvent} from './code-worker-core.mjs';
// Reuse the existing hash-CSP runner on the same origin. Each run gets a new
// opaque-origin iframe and MessageChannel; never evaluate user code in Agent.
export async function runIsolatedJavaScript(code,inputText='',signal){
 normalizeRun(code,inputText);
 if(signal?.aborted)throw Error('CANCELLED');
 return new Promise(resolve=>{
  let frame=null,port=null,watchdog=null,settled=false,started=false,chars=0;
  const events=[],id=crypto.randomUUID?.()||'r'+Date.now();
  function finish(status,extra={}){
   if(settled)return;settled=true;clearTimeout(watchdog);signal?.removeEventListener('abort',cancel);
   try{port?.close()}catch{}frame?.remove();resolve({status,events,...extra});
  }
  function cancel(){finish('cancelled')}
  signal?.addEventListener('abort',cancel,{once:true});
  if(signal?.aborted){cancel();return}
  frame=document.createElement('iframe');frame.hidden=true;frame.title='Isolated JavaScript execution';frame.setAttribute('sandbox','allow-scripts');frame.referrerPolicy='no-referrer';frame.src='code-runner-v1.html';
  watchdog=setTimeout(()=>finish('unavailable'),6500);
  frame.onload=()=>{
   if(settled||port)return;
   try{
    const channel=new MessageChannel();port=channel.port1;
    port.onmessage=e=>{
     if(settled)return;const m=e.data;
     if(m?.kind==='ready'&&!started){started=true;clearTimeout(watchdog);watchdog=setTimeout(()=>finish('timeout'),5200);try{port.postMessage({kind:'run',id,code,inputText})}catch{finish('unavailable')}return}
     if(!started||m?.id!==id)return;
     if(m.kind==='output'){
      const v=parseEvent(m.event);if(!v||v.kind==='complete')return;
      chars+=v.text.length;if(events.length>=LAB_LIMITS.events||chars>LAB_LIMITS.total){finish('outputLimit');return}events.push(v);
     }else if(m.kind==='finish'){
      finish(m.status,{passed:m.passed,failed:m.failed,message:typeof m.message==='string'?m.message.slice(0,400):''});
     }
    };
    port.onmessageerror=()=>finish('unavailable');port.start();
    frame.contentWindow.postMessage({kind:'nova-code-init'},'*',[channel.port2]);
   }catch{finish('unavailable')}
  };
  frame.onerror=()=>finish('unavailable');
  try{document.body.append(frame)}catch{finish('unavailable')}
 });
}
