let engine=null,ready=false,busy=false;
export function isQwenReady(){return ready;}
export function stopQwen(){engine?.terminate();engine=null;ready=false;busy=false;}
export async function qwenGenerate({prompt,approved=false,signal,onProgress=()=>{},onReady=()=>{}}){
 if(!ready&&!approved)throw Error('DOWNLOAD_NOT_APPROVED');if(busy)throw Error('BUSY');if(signal?.aborted)throw new DOMException('Aborted','AbortError');if(typeof Worker!=='function')throw Error('WORKER_UNAVAILABLE');
 if(!engine)engine=new Worker(new URL('./hub-worker-v5.mjs',import.meta.url),{type:'module'});
 const w=engine;busy=true;
 try{return await new Promise((resolve,reject)=>{
  const finish=()=>{clearTimeout(timer);w.removeEventListener('message',onMessage);w.removeEventListener('error',onError);signal?.removeEventListener('abort',onAbort)};
  const fail=(err)=>{finish();stopQwen();reject(err)};
  const onAbort=()=>fail(new DOMException('Aborted','AbortError'));
  const onError=()=>fail(Error('QWEN_ERROR'));
  const onMessage=({data})=>{if(data.type==='progress'){onProgress(data.value);return}if(data.type==='ready'){ready=true;onReady();w.postMessage({type:'generate',prompt});return}if(data.type==='result'){finish();resolve(data.answer);return}if(data.type==='error')fail(Error('QWEN_ERROR'))};
  const timer=setTimeout(()=>fail(Error('QWEN_TIMEOUT')),300000);
  w.addEventListener('message',onMessage);w.addEventListener('error',onError);signal?.addEventListener('abort',onAbort,{once:true});
  if(ready)w.postMessage({type:'generate',prompt});else w.postMessage({type:'load'});
 })}finally{busy=false}
}
